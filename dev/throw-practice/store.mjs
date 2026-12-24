// Disposable local playtest. The browser has an opaque grant, never a player selector.
// Each game owns its versioned rules and computed shot trace. No production adapters.
import {DatabaseSync} from 'node:sqlite'
import {randomBytes, randomUUID} from 'node:crypto'

function check(ok) {
  if (!ok) throw Error('Invalid or stale play')
}
const token = () => randomBytes(24).toString('hex')

export function practiceStore(game, file = ':memory:') {
  const db = new DatabaseSync(file)
  db.exec(`CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY, version TEXT NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS deliveries (
    game TEXT REFERENCES games(id), player TEXT, ordinal INTEGER,
    receipt TEXT UNIQUE NOT NULL, input TEXT NOT NULL, result TEXT NOT NULL,
    PRIMARY KEY(game, player, ordinal));`)
  const save = db.prepare('UPDATE games SET data=? WHERE id=?')
  const get = db.prepare('SELECT * FROM games WHERE id=?')
  const insert = db.prepare('INSERT INTO deliveries VALUES (?,?,?,?,?,?)')
  const receipt = db.prepare('SELECT * FROM deliveries WHERE receipt=?')

  function start({variant, mode}) {
    check(game.variants.includes(variant) && ['solo','sealed','live'].includes(mode))
    const players = Array.from({length:mode === 'solo' ? 1 : 2}, () => ({
      id:randomUUID(), grant:token(), seq:0, open:[], published:game.start(variant),
      card:game.start(variant), last:null, sealed:false,
    }))
    const run = {id:randomUUID(), mode, variant, players, turn:0, winner:null}
    db.prepare('INSERT INTO games VALUES(?,?,?)').run(run.id, game.version, JSON.stringify(run))
    return {id:run.id, grant:players[0].grant, invite:players[1]?.grant}
  }

  function read(run, side) {
    const me = run.players[side], other = run.players[1-side]
    return {
      id:run.id, version:game.version, mode:run.mode, variant:run.variant, seq:me.seq,
      card:me.card, open:me.open, last:me.last, sealed:me.sealed,
      rival:other?.published, review:other?.last,
      waiting:!run.winner && (me.sealed || (run.mode === 'live' && run.turn !== side)),
      result:run.winner && (run.winner === 'tie' ? 'Tie' : run.winner === me.id ?
        (other ? 'You won' : 'Complete') : 'Opponent won'),
    }
  }

  function play(run, side, cmd) {
    const me = run.players[side], other = run.players[1-side]
    check(typeof cmd.key === 'string' && /^[a-f0-9]{32}$/.test(cmd.key))
    const previous = receipt.get(cmd.key)
    const input = JSON.stringify(cmd.input)
    if (previous) {
      check(previous.game === run.id && previous.player === me.id &&
        previous.ordinal === cmd.seq + 1 && previous.input === input)
      return read(run, side)
    }
    check(!run.winner && !me.sealed && me.seq === cmd.seq)
    check(run.mode !== 'live' || run.turn === side)
    const result = game.deliver(run.variant, me.card, other?.published, cmd.input)
    const event = {...result.shot, seq:++me.seq, key:cmd.key, input:cmd.input}
    insert.run(run.id, me.id, me.seq, cmd.key, input, JSON.stringify({...result, shot:event}))
    me.card = result.card
    me.open.push(event)
    if (result.end) {
      me.sealed = true
      // A paired turn scores both sides against the same last published checkpoint.
      if (run.mode !== 'sealed' || other.sealed) {
        for (const p of run.players) {
          if (!p.sealed) continue
          p.published = p.card
          p.last = p.open
          p.open = []
          p.sealed = false
        }
        const winner = game.winner(run.variant, run.players.map(p => p.published))
        if (winner !== null) run.winner = winner === 'tie' ? 'tie' : run.players[winner].id
        if (run.mode === 'live') run.turn = 1-side
      }
    }
    save.run(JSON.stringify(run), run.id)
    return read(run, side)
  }

  function execute(cmd) {
    if (cmd.op === 'new') return start(cmd)
    check(typeof cmd.id === 'string' && typeof cmd.grant === 'string')
    const row = get.get(cmd.id)
    check(row?.version === game.version)
    const run = JSON.parse(row.data)
    const side = run.players.findIndex(p => p.grant === cmd.grant)
    check(side >= 0)
    if (cmd.op === 'read') return read(run, side)
    check(cmd.op === 'throw')
    return play(run, side, cmd)
  }

  return {
    request(cmd) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const result = execute(cmd)
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
    close:() => db.close(),
  }
}
