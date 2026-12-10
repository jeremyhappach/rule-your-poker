// @vitest-environment node
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Run21Authority, AuthorityError, type StoredMatch, type Store} from '../../../server/run21/authority';
import {fixtureDeck, IDENTITY, PLAYERS, uuid} from './fixtures';
import {chooseAction} from './bot';
import {project, deckForPlayer} from './engine';
import type {Command, Intent} from './model';

const workers: Run21Authority[] = [];
afterEach(() => workers.splice(0).forEach(w => w.dispose()));
function fixture(botFirst = false, harness = 'none', twoHumans = false, production = false) {
  let now = 1000;
  const journal: import('./model').Event[] = [];
  let row: StoredMatch = {dealer_game_id: IDENTITY.dealerGameId, game_id: IDENTITY.sessionId, first_round_id: uuid(20), dealer_user_id:uuid(botFirst?30:31),
    participants: PLAYERS.map((p, i) => ({...p, userId: uuid(30 + i), chips: 0})), stake: 5, balances: {[PLAYERS[0].id]: 0, [PLAYERS[1].id]: 0},
    revision: 0, state: null, bot_due_at: null, finished: false, debug_harness:harness, deck_version:2};
  if(production){row.financial_version=2;row.first_placement_seconds=30;}
  if (twoHumans) row.participants.forEach(p => {p.kind = 'human';});
  // Deliberately opposite seat order: the persisted dealer identity must decide.
  if (!botFirst) row.participants.reverse();
  const store: Store = {load: async (_game, history, afterSequence) => [structuredClone(row.state && (history||afterSequence!==undefined)
    ? {...row,state:{...row.state,events:journal.filter(e=>history||e.sequence>afterSequence!)}} : row)], commit: async (old, state, due) => {
    if (old.revision !== row.revision) throw new AuthorityError('run21:concurrent_commit');
    const events=state.events.filter(e=>e.sequence>journal.length);
    journal.push(...structuredClone(events));
    row = {...row, state: {...structuredClone(state),events:[]}, revision: row.revision + 1, bot_due_at: due};
    // Real persistence yields to I/O. Keep long three-round proofs from starving
    // the worker heartbeat while the in-memory fixture resolves only microtasks.
    const committed={...structuredClone(row),state:{...structuredClone(row.state!),events:structuredClone(events)}};
    await new Promise<void>(resolve=>setImmediate(resolve));return committed;
  }, confirm: async old => {if(old.revision!==row.revision)throw Error('CAS conflict');return structuredClone(row);}, close: async () => {row.finished = true;}};
  const shuffle = vi.fn(async (_identity: typeof IDENTITY, _round: string, playerId?: string) => fixtureDeck([], playerId === PLAYERS[0].id ? 17 : 29));
  const make = () => {const w = new Run21Authority(store, () => now, shuffle); workers.push(w); return w;};
  return {make, shuffle, get row() {return row.state?{...row,state:{...row.state,events:journal}}:row;},
    staleBotDue: () => {row.bot_due_at = 1;}, tick: (ms: number) => {now += ms;}};
}
const game = IDENTITY.sessionId, user = uuid(30), human = PLAYERS[0].id;
let sequence = 100;
function command(row: StoredMatch, intent: Intent, playerId = human): Command {
  const state = row.state!, round = state.rounds.at(-1)!;
  return {identity: state.identity, roundId: round.id, playerId, requestId: uuid(sequence++), revision: round.boards[playerId].revision, intent};
}
describe('persisted local Run21 authority', () => {
  it('persists the new human release across workers and rejects early authenticated play',async()=>{
    const f=fixture(false,'none',true,true);let a=f.make();await a.read(game,user);
    const initial=f.row.state!.rounds[0].boards[human];
    expect(initial.firstPlacementDeadline).toBe(33500);
    await expect(a.act(game,user,command(f.row,{type:'place',column:0}))).rejects.toThrow('round_intro');
    f.tick(2499);a.dispose();a=f.make();await a.read(game,user);
    expect(f.row.state!.rounds[0].boards[human].firstPlacementDeadline).toBe(33500);
    await expect(a.act(game,user,command(f.row,{type:'place',column:0}))).rejects.toThrow('round_intro');
    f.tick(1);await a.act(game,user,command(f.row,{type:'place',column:0}));
    expect(f.row.state!.rounds[0].boards[human]).toMatchObject({startedAt:3500,deadline:253500});
  });
  it('holds the bot through the intro without postponing its due action on repeated reads',async()=>{
    const f=fixture(true,'none',false,true),a=f.make();await a.read(game,user);
    expect(f.row.bot_due_at).toBe(4250);
    f.tick(2000);await a.read(game,user);expect(f.row.bot_due_at).toBe(4250);
    f.tick(1250);await a.recoverOne(game);
    expect(f.row.state!.rounds[0].boards[PLAYERS[1].id].cardIndex).toBe(1);
  });
  it('serializes competing perfect placements and survives disconnect during the score hold',async()=>{
    const f=fixture(false,'always_105',true);let a=f.make();await a.read(game,user);
    for(const column of [0,1,2,3,0,1,2,3,4,4])await a.act(game,user,command(f.row,{type:'place',column}));
    const final=command(f.row,{type:'place',column:4});
    const outcomes=await Promise.allSettled([a.act(game,user,final),a.act(game,user,{...final,requestId:uuid(99001)})]);
    expect(outcomes.map(x=>x.status)).toEqual(['fulfilled','rejected']);
    expect((await a.act(game,user,final)).status).toBe('duplicate');
    const score=f.row.state!.cumulative[human];
    expect(f.row.state!.events.filter(e=>e.type==='collect'&&e.actorId===human)).toHaveLength(1);
    a.dispose();a=f.make();await a.read(game,user);
    expect(f.row.state!.rounds[0].scorePresentation?.playerId).toBe(human);
    f.tick(5000);await a.recoverOne(game);
    expect(f.row.state!.rounds[0].active_player_id).toBe(PLAYERS[1].id);
    expect(f.row.state!.cumulative[human]).toBe(score);
  });
  it.each([104,105])('lets both authenticated humans earn %i through a tie, recovery, settlement and replay',async score=>{
    const f=fixture(false,`always_${score}`,true);let a=f.make();await a.read(game,user);
    let late: Command | undefined;
    for(let number=1;number<=4;number++){
      expect(f.row.state!.rounds.at(-1)!.number).toBe(number);
      for(let turn=0;turn<2;turn++){
        const id=f.row.state!.rounds.at(-1)!.active_player_id!;
        const actor=f.row.participants.find(p=>p.id===id)!;
        const other=f.row.participants.find(p=>p.id!==id)!;
        await expect(a.act(game,other.userId,command(f.row,{type:'place',column:0},id))).rejects.toThrow('unauthorized');
        await expect(a.act(game,other.userId,command(f.row,{type:'place',column:0},other.id))).rejects.toThrow('not_your_turn');
        // Even a persisted stale bot wake-up may not automate either human.
        a.dispose();f.staleBotDue();f.tick(1000);a=f.make();await a.read(game,actor.userId);
        expect(f.row.bot_due_at).toBeNull();
        expect(f.row.state!.rounds.at(-1)!.boards[id].presented).toHaveLength(1);
        const stale=command(f.row,{type:'place',column:0},id);
        let collect!: Command;
        for(const [index,column] of [0,1,2,3,0,1,2,3,4,4,4].entries()){
          if(number===4&&turn===1&&index===10)f.tick(1000);
          collect=command(f.row,{type:'place',column},id);await a.act(game,actor.userId,collect);
        }
        await expect(a.act(game,actor.userId,stale)).rejects.toThrow(score===105?'not_your_turn':'stale_revision');
        if(score===104){collect=command(f.row,{type:'collect'},id);await a.act(game,actor.userId,collect);}
        expect((await a.act(game,actor.userId,collect)).status).toBe('duplicate');
        if(!late)late=collect;
        const r=f.row.state!.rounds.at(-1)!;
        expect(r.boards[id].result).toMatchObject({aggregate:score,totals:[21,21,21,21,score-84]});
        expect(r.scorePresentation!.endsAt-r.scorePresentation!.startedAt).toBe(5000);
        f.tick(5000);await a.read(game,actor.userId);
      }
      if(number===3)expect(f.row.state!.settlement).toBeNull();
    }
    const settled=f.row.state!;
    expect(settled.settlement).toMatchObject({amount:5,winnerId:settled.winnerId});
    expect(settled.settlement!.loserId).not.toBe(settled.winnerId);
    const lateActor=f.row.participants.find(p=>p.id===late!.playerId)!;
    expect((await a.act(game,lateActor.userId,late!)).status).toBe('duplicate');
    for(const p of f.row.participants){
      const history=(await a.history(game,p.userId))[0];expect(history.replay).toBeTruthy();
      expect(history.events.filter(e=>e.type==='settlement_recorded')).toHaveLength(1);
    }
    expect(f.shuffle).not.toHaveBeenCalled();
    await expect(a.close(game,uuid(99))).rejects.toThrow('participant_required');
    await a.close(game,user);expect(f.row.finished).toBe(true);
    const before=structuredClone(f.row);
    expect((await a.receipt(game,lateActor.userId,late!)).status).toBe('duplicate');
    expect(f.row).toEqual(before);
    await expect(a.receipt(game,lateActor.userId,{...late!,intent:{type:'pass'}})).rejects.toThrow('request_conflict');
    await expect(a.receipt(game,lateActor.userId,{...late!,requestId:uuid(99882)})).rejects.toThrow('receipt_pending');
    await expect(a.receipt(game,uuid(99),late!)).rejects.toThrow('participant_required');
    await expect(a.act(game,user,command(f.row,{type:'collect'}))).rejects.toThrow('finished');
  });
  it('invokes the supplied shuffle once per player for harness-off two-human matches',async()=>{
    const a=fixture(false,'none',true),b=fixture(false,'none',true);
    await a.make().read(game,user);await b.make().read(game,user);
    for (const f of [a,b]) {
      expect(f.shuffle).toHaveBeenCalledTimes(2);
      for (const p of PLAYERS) expect(f.shuffle).toHaveBeenCalledWith(IDENTITY,uuid(20),p.id);
      for (const p of PLAYERS) expect(deckForPlayer(f.row.state!,f.row.state!.rounds[0],p.id).cards).toEqual(fixtureDeck([],p.id===human?17:29).cards);
    }
    expect(a.row.bot_due_at).toBeNull();expect(b.row.bot_due_at).toBeNull();
  });
  it('retains the winning deck commit across competing initializers and restarts in both human turns',async()=>{
    const f=fixture(false,'none',true),a=f.make(),b=f.make();
    await Promise.all([a.read(game,user),b.read(game,user)]);
    const evidence=JSON.stringify(f.row.state!.rounds[0].secret),calls=f.shuffle.mock.calls.length;
    expect(f.row.revision).toBe(1);
    for(const id of PLAYERS.map(p=>p.id)){
      a.dispose();b.dispose();const restarted=f.make();
      const actor=f.row.participants.find(p=>p.id===id)!;
      const before=structuredClone(f.row.state!.rounds[0].boards[id]);
      await restarted.recoverOne(game);await restarted.read(game,actor.userId);
      expect(f.row.state!.rounds[0].boards[id]).toEqual(before);
      expect(JSON.stringify(f.row.state!.rounds[0].secret)).toBe(evidence);
      expect(f.shuffle).toHaveBeenCalledTimes(calls);
      await restarted.act(game,actor.userId,command(f.row,{type:'collect'},id));
      if(id===human){f.tick(5000);await restarted.recoverOne(game);}
    }
  });
  it.each([104,105])('retains the frozen %i deck for both players through recovery and every normal round',async score=>{
    const f=fixture(false,`always_${score}`);let a=f.make();await a.read(game,user);
    for(let roundNumber=1;roundNumber<=3;roundNumber++){
      expect(f.row.state!.rounds.at(-1)!.number).toBe(roundNumber);
      let collect!: Command;
      for(const column of [0,1,2,3,0,1,2,3,4,4,4]){collect=command(f.row,{type:'place',column});await a.act(game,user,collect);}
      if(score===104){collect=command(f.row,{type:'collect'});await a.act(game,user,collect);}
      expect((await a.act(game,user,collect)).status).toBe('duplicate');
      const phase=f.row.state!.rounds.at(-1)!.scorePresentation!;expect(phase.endsAt-phase.startedAt).toBe(5000);
      a.dispose();a=f.make();await a.read(game,user);
      f.tick(5000);await a.read(game,user);
      for(let i=0;i<60&&!f.row.state!.rounds.at(-1)!.boards[PLAYERS[1].id].result;i++){
        f.tick(750);await a.read(game,user);
      }
      const round=f.row.state!.rounds.at(-1)!;
      for(const p of PLAYERS)expect(round.boards[p.id].result?.aggregate).toBe(score);
      for (const p of PLAYERS) expect(round.boards[p.id].presented.slice(0,11)).toEqual(deckForPlayer(f.row.state!,round,p.id).cards.slice(0,11));
      f.tick(5000);await a.read(game,user);
    }
    expect(f.row.state!.settlement).toBeTruthy();
    const history=(await a.history(game,user))[0];expect(history.replay).toBeTruthy();
    expect(JSON.stringify(await a.read(game,user))).not.toContain('debug_harness');
  });
  it('retains the requested journal prefix when reconnect also recovers an expired deadline',async()=>{
    const f=fixture(),a=f.make();await a.read(game,user);
    await a.act(game,user,command(f.row,{type:'pass'}));
    await a.act(game,user,command(f.row,{type:'place',column:0}));
    f.tick(250001);
    const recovered=await a.read(game,user,0),history=(await a.history(game,user))[0];
    expect(recovered.events.map(e=>e.sequence)).toEqual(history.events.map(e=>e.sequence));
    expect(recovered.events.some(e=>e.type==='timeout')).toBe(true);
  });
  it('does not queue an action behind a blocked passive notification read',async()=>{
    const f=fixture(),a=f.make();await a.read(game,user);
    const load=a.store.load.bind(a.store);let unblock!:()=>void,started!:()=>void;
    const held=new Promise<void>(resolve=>{unblock=resolve;}),entered=new Promise<void>(resolve=>{started=resolve;});
    let first=true;a.store.load=async id=>{if(first){first=false;started();await held;}return load(id);};
    const observer=a.observe(game,user);await entered;
    const accepted=await a.act(game,user,command(f.row,{type:'place',column:0}));
    expect(accepted.status).toBe('accepted');expect(accepted.view.boards[human]?.current).toBeTruthy();
    unblock();await observer;
  });
  it('admits only the human starter without a clock; rejects outsiders and an impersonated actor', async () => {
    const f = fixture(), a = f.make();
    await expect(a.read(game, uuid(99))).rejects.toThrow('participant_required'); expect(f.row.state).toBeNull();
    const result = await a.read(game, user);
    expect(result.view.active_player_id).toBe(human);
    expect(result.view.boards[human]?.current).toBeTruthy(); expect(result.view.boards[human]?.deadline).toBeNull();
    expect(f.row.state!.rounds[0].boards[PLAYERS[1].id]).toMatchObject({current:null,startedAt:null,deadline:null,presented:[]});
    expect(f.row.bot_due_at).toBeNull();
    expect(result.view.boards[PLAYERS[1].id]).toBeNull();
    expect(JSON.stringify(result)).not.toContain('secret'); expect(JSON.stringify(result)).not.toContain('salt');
    await expect(a.act(game, user, {...command(f.row, {type: 'place', column: 0}), playerId: PLAYERS[1].id})).rejects.toThrow('unauthorized');
  });
  it('persists exactly one pass under duplicate requests without starting the clock, including reconnect', async () => {
    const f = fixture(), a = f.make(); await a.read(game, user);
    const cmd = command(f.row, {type: 'pass'});
    const outcomes = await Promise.all([a.act(game, user, cmd), a.act(game, user, cmd)]);
    expect(outcomes.map(r => r.status)).toEqual(['accepted', 'duplicate']);
    expect(f.row.state!.rounds[0].boards[human].passesUsed).toBe(1);
    expect(f.row.state!.rounds[0].boards[human].deadline).toBeNull();
    a.dispose(); f.tick(10000);
    const reconnect=f.make();
    expect((await reconnect.read(game,user)).view.boards[human]).toMatchObject({passesUsed:1,startedAt:null,deadline:null});
    await expect(a.act(game, user, command(f.row, {type: 'pass'}))).rejects.toThrow('pass_used');
    await a.act(game, user, command(f.row, {type: 'place', column: 0}));
    expect(f.row.state!.rounds[0].boards[human].deadline).toBe(261000);
    expect((await a.history(game, user))[0].events.filter(e => e.actorId === PLAYERS[1].id).length).toBe(0);
  });
  it('persists Give Up through the existing collect receipt with zero points and deduplication', async()=>{
    const f=fixture(),a=f.make();await a.read(game,user);const cmd=command(f.row,{type:'collect'});
    const result=await a.act(game,user,cmd);expect(result.status).toBe('accepted');
    expect(result.view.boards[human]?.result).toMatchObject({reason:'collect',score:0,multiplier:0});
    expect((await a.act(game,user,cmd)).status).toBe('duplicate');
    expect(result.view.cumulative[human]).toBe(0);a.dispose();
  });
  it('recovers a missed deadline from persisted state with zero score and no forged clock', async () => {
    const f = fixture(), a = f.make(); await a.read(game, user); await a.act(game, user, command(f.row, {type: 'place', column: 0}));
    const deadline = f.row.state!.rounds[0].boards[human].deadline; a.dispose(); f.tick(251000);
    const restarted = f.make(); await restarted.recover();
    expect(f.row.state!.rounds[0].boards[human].result).toMatchObject({reason: 'timeout', at: deadline, score: 0});
    expect((await restarted.read(game, user)).view.boards[human]?.result?.reason).toBe('timeout');
    expect(f.row.state!.rounds[0].active_player_id).toBeNull();
    expect(f.row.state!.rounds[0].scorePresentation).toMatchObject({startedAt:252000,endsAt:257000});
    expect(f.row.state!.rounds[0].boards[PLAYERS[1].id]).toMatchObject({startedAt:null,deadline:null,current:null});
    expect(f.row.state!.rounds[0].revealed).toBe(false);
    const frozen = JSON.stringify(f.row.state!.rounds[0].boards[human]);
    f.tick(1000); await restarted.read(game, user);
    expect(JSON.stringify(f.row.state!.rounds[0].boards[human])).toBe(frozen);
    f.tick(4000); await restarted.read(game,user);
    expect(f.row.state!.rounds[0].active_player_id).toBe(PLAYERS[1].id);
    expect(f.row.state!.rounds[0].boards[PLAYERS[1].id]).toMatchObject({startedAt:null,deadline:null});
  });
  it('finishes the starting bot before admitting the human, rejects inactive commands, then reveals both frozen boards', async () => {
    const f = fixture(true), a = f.make(), bot = PLAYERS[1].id;
    const opening = await a.read(game, user);
    expect(opening.view.active_player_id).toBe(bot);
    expect(opening.view.boards[human]).toMatchObject({current:null,deadline:null,startedAt:null,presented:[]});
    expect(opening.view.boards[bot]?.current).toBeTruthy();
    expect(opening.view.boards[bot]?.deadline).toBeNull();
    expect(f.row.bot_due_at).toBe(1750);
    f.tick(749); await a.read(game,user); expect(f.row.state!.rounds[0].boards[bot].startedAt).toBeNull();
    f.tick(1); await Promise.all([a.read(game,user),a.read(game,user)]);
    expect(f.row.state!.events.filter(e=>e.type==='card_placed'&&e.actorId===bot)).toHaveLength(1);
    expect(f.row.bot_due_at).toBe(2500);
    const resumed=await a.read(game,user,opening.eventSequence);
    expect(resumed.events.every(e=>e.sequence>opening.eventSequence)).toBe(true);
    expect(resumed.events.filter(e=>e.type==='card_placed')).toHaveLength(1);
    for (const intent of [{type:'place',column:0},{type:'pass'},{type:'collect'}] as Intent[])
      await expect(a.act(game,user,command(f.row,intent))).rejects.toThrow('not_your_turn');
    expect(f.row.state!.rounds[0].boards[human].revision).toBe(0);
    for(let i=0;i<100 && !f.row.state!.rounds[0].boards[bot].result;i++) {
      f.tick(450); await a.read(game,user);
    }
    const round=f.row.state!.rounds[0], completed=JSON.stringify(round.boards[bot]);
    expect(round.boards[bot].result).toBeTruthy();
    expect(round.active_player_id).toBeNull();
    expect(round.boards[human]).toMatchObject({current:null,startedAt:null,deadline:null});
    expect(round.revealed).toBe(false); expect(f.row.bot_due_at).toBeNull();
    expect((await a.read(game,user)).view.boards[bot]?.result).toBeTruthy();
    f.tick(5000); const humanTurn=await a.read(game,user);
    expect(humanTurn.view.active_player_id).toBe(human);
    expect(humanTurn.view.boards[human]).toMatchObject({current:deckForPlayer(f.row.state!,round,human).cards[0],startedAt:null,deadline:null});
    await a.act(game,user,command(f.row,{type:'place',column:0}));
    expect(JSON.stringify(f.row.state!.rounds[0].boards[bot])).toBe(completed);
    f.tick(250000); expect((await a.read(game,user)).view.revealed).toBe(false);
    f.tick(5000); const nextRound=await a.read(game,user);
    expect(f.row.state!.rounds[0].revealed).toBe(true);
    expect(nextRound.view.roundNumber).toBe(2);expect(nextRound.view.active_player_id).toBe(bot);
    expect(nextRound.view.boards[human]).toMatchObject({startedAt:null,deadline:null,columns:[[],[],[],[],[]]});
    expect(JSON.stringify(f.row.state!.rounds[0].boards[bot])).toBe(completed);
    expect(f.row.state!.events.filter(e=>e.type==='round_revealed')).toHaveLength(1);
    expect(f.row.state!.rounds[1].active_player_id).toBe(bot);
    expect(JSON.stringify(f.row.state!.rounds[0].boards[bot])).toBe(completed);
  });
  it.each([false,true])('preserves non-dealer order through three rounds, receipt and replay (human dealer: %s)', async (botFirst) => {
    const f = fixture(botFirst), a = f.make(); await a.read(game, user);
    let i = 0;
    while (!f.row.state?.settlement && i++ < 2000) {
      f.tick(450); await a.read(game, user);
      const state = f.row.state!, round = state.rounds.at(-1)!;
      if (round.revealed && !state.winnerId) await a.act(game, user, command(f.row, {type: 'acknowledge'}));
      else if (!round.boards[human].result) {
        const action = chooseAction(project(state, human), state.updatedAt, {seed: 123, minActionMs: 220, maxActionMs: 420});
        if (action) await a.act(game, user, command(f.row, action.intent));
      }
    }
    expect(f.row.state?.events.filter(e=>e.type==='turn_started').slice(0,6).map(e=>e.frame.active_player_id)).toEqual(Array.from({length:3},()=>botFirst?[PLAYERS[1].id,human]:[human,PLAYERS[1].id]).flat());
    expect(f.row.state?.rounds.length).toBeGreaterThanOrEqual(3); expect(f.row.state?.settlement).toBeTruthy();
    expect(f.row.state?.events.filter(e => e.type === 'settlement_recorded')).toHaveLength(1);
    const receipt = f.row.state!.settlement;
    await a.read(game, user); await a.read(game, user); expect(f.row.state!.settlement).toEqual(receipt);
    const history = (await a.history(game, user))[0]; expect(history.replay?.steps.length).toBe(history.events.length);
    expect(history.events.at(-1)?.frame.settlement).toEqual(receipt);
  }, 60000);
});
