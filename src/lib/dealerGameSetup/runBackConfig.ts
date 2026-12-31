import {golfTees} from '../hillCountry/rounds.mjs';
import {isGolfHoleCount} from '../golf/matchLength';
import { resolveExactGinRummyRunBackConfig } from '../ginRummyRunBackConfig';

/** Validate the committed snapshot; never fill missing values from form defaults. */
export function resolveExactRunBackConfig(gameType: string, value: unknown, dealerGameId?: string): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const config = value as Record<string, unknown>;
  const integer = (key: string, min: number) => Number.isInteger(config[key]) && Number(config[key]) >= min;
  const bool = (key: string) => typeof config[key] === 'boolean';
  if (!integer('ante_amount', 1)) return null;
  if (gameType === 'farkle' || gameType === 'canasta') {
    // The server reads the immutable snapshot. Never resubmit scoring values.
    const id = dealerGameId ?? config.runBackDealerGameId;
    if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
    return { ante_amount: config.ante_amount, runBackDealerGameId: id };
  }
  if (gameType === 'quintzee') return config.theme === 'classic' || config.theme === 'modern' ? { ante_amount: config.ante_amount, theme: config.theme } : null;
  if(gameType==='shootin-stick'){
    const rules=config.rules as Record<string,unknown>|undefined;
    return (rules?.version==='shootin-stick/1'||rules?.version==='shootin-stick/2')&&rules.bindingRoutes===true&&config.realMoney===true?{ante_amount:config.ante_amount}:null;
  }
  if(gameType==='darts'){
    const rules=config.rules as Record<string,unknown>|undefined;
    return (rules?.version==='darts/2'||rules?.version==='darts/3')&&['501','301','Cricket'].includes(String(rules.variant))
      ?{ante_amount:config.ante_amount,variant:rules.variant}:null;
  }
  if (gameType === 'hill-country') {
    const frozen=(config.rules??config) as Record<string,unknown>;
    const {tee,pin,course,rounds,side}=frozen;
    if(frozen.version==='ptown-golf/1'&&typeof course==='string'&&[3,6,9,18].includes(Number(rounds))&&
      (side==='front'||side==='back')&&golfTees(course)[Number(tee)]&&pin===0)
      return {ante_amount:config.ante_amount,course,tee,pin,rounds,side};
    return (tee===0||tee===1)&&(pin===0||pin===1)?{ante_amount:config.ante_amount,tee,pin}:null;
  }
  if (gameType === 'six-card-golf') {
    const rules=config.rules as Record<string,unknown>|undefined;
    const holes=config.holes??rules?.holes??9;
    return isGolfHoleCount(holes)?{ante_amount:config.ante_amount,holes}:null;
  }
  if (gameType === 'mega-card-golf') {
    const rules=config.rules as Record<string,unknown>|undefined;
    const course=rules?.course as Record<string,unknown>|undefined;
    return rules?.version==='mega-card-golf/4'&&course&&[3,6,9,18].includes(Number(course.holes))
      ? {ante_amount:config.ante_amount,mega:{version:rules.version,course}} : null;
  }
  if(gameType==='ptown-words'){
    const rules=config.rules as Record<string,unknown>|undefined;
    const enabled=config.words_timer_enabled??rules?.timerEnabled??true,seconds=config.words_turn_seconds??(typeof rules?.turnMs==='number'?rules.turnMs/1000:300);
    return typeof enabled==='boolean'&&Number.isInteger(seconds)&&Number(seconds)>=30&&Number(seconds)<=3600?{ante_amount:config.ante_amount,words_timer_enabled:enabled,words_turn_seconds:seconds}:null;
  }
  if (gameType === 'gin-rummy') return resolveExactGinRummyRunBackConfig(config);
  if (['crib-lab','chucky-showdown','horses', 'ship-captain-crew', 'yahtzee', 'run21', 'tri-towers','race-poker','battle-31','ptown-words','boxdrop','trip-flip','take-two', 'royal-flash', 'eleven-up'].includes(gameType)) return { ante_amount: config.ante_amount };
  if (gameType === 'cribbage') {
    if (!integer('points_to_win', 1) || !bool('skunk_enabled') || !bool('double_skunk_enabled')
      || !integer('skunk_threshold', 0) || !integer('double_skunk_threshold', 0)
      || !['full', 'half', 'super_quick', 'sprint', 'custom'].includes(String(config.game_mode))) return null;
    if (config.game_mode === 'custom' && config.custom_points_to_win !== config.points_to_win) return null;
    return { ...config };
  }
  if (gameType !== 'holm-game' && gameType !== '3-5-7') return null;
  if (!integer('leg_value', 1) || !integer('legs_to_win', 1)
    || !bool('pussy_tax_enabled') || !bool('pot_max_enabled')
    || !integer('pussy_tax_value', config.pussy_tax_enabled ? 1 : 0)
    || !integer('pot_max_value', config.pot_max_enabled ? 1 : 0)) return null;
  if (gameType === '3-5-7' && (!integer('rollover_amount', 1) || !bool('reveal_at_showdown'))) return null;
  if (gameType === 'holm-game' && (!integer('chucky_cards', 2) || Number(config.chucky_cards) > 7 || !bool('rabbit_hunt'))) return null;
  return { ...config };
}
