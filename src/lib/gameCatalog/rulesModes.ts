import type {ChildSummary} from '@/lib/delayed/client';
import type {GameDescriptor,RulesMode} from './types';

// Exhaustive against the Async client's supported game contract. This describes
// help, never admission: the server's capabilities still govern invitations.
export const ASYNC_RULES_GAMES = {
 'shootin-stick':true,darts:true,'hill-country':true,backgammon:true,chess:true,'ptown-words':true,run21:true,'tri-towers':true,quintzee:true,boxdrop:true,'mega-card-golf':true,'take-two':true,'crib-lab':true,'chucky-showdown':true,'five-alive':true,'357-drop':true,
} as const;
export const ALL_ASYNC_RULES_GAMES = ASYNC_RULES_GAMES satisfies Record<ChildSummary['game'],true>;
export const RULES_MODE_LABELS:Record<RulesMode,string>={multiplayer:'Live multiplayer',arcade:'Arcade',async:'Async'};
export function rulesModes(game:GameDescriptor):RulesMode[]{
 return [...game.modes,...(Object.prototype.hasOwnProperty.call(ASYNC_RULES_GAMES,game.id)?['async' as const]:[])];
}
