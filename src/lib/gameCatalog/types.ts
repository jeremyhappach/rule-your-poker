import type {ComponentType} from 'react';
export type RulesMode = 'multiplayer' | 'arcade' | 'async';
export interface RuleRendererProps {config?:unknown;version?:string;solo?:boolean;mode?:RulesMode}
export type Category = 'cards' | 'dice' | 'other';
export type Capability = 'shootin-stick' | 'bowling' | 'darts' | 'hill-country' | 'charlies-challenge' | 'five-alive' | 'backgammon'|'chess' | 'river-city-run' | 'ship-cap-voyage' | 'horses-blitz' | '357-drop' | 'crib-lab' | 'chucky-showdown' | 'run21' | 'tri-towers' | 'eleven-up' | 'royal-flash' | 'take-two' | 'trip-flip' | 'battle-31' | 'quintzee' | 'ptown-words' | 'boxdrop' | 'canasta' | 'six-card-golf' | 'race-poker' | 'mega-card-golf';
export type GameDescriptor = {
 id: string; defaultsKey: string; name: string; category: Category; order: number;
 family: 'traditional' | 'megatouch'; modes: readonly ('multiplayer' | 'arcade')[];
 /** Default placement only; saved Arcade layout may override it. */
 arcadeSection?: 'originals' | 'other';
 players: {min: number; max: number; selection: 'active-roster' | 'solo'};
 bots: 'supported' | 'fake-money-only' | 'unsupported';
 moneyModes?: readonly ('fake' | 'real')[];
 availability: 'existing-setup' | Capability;
 development: 'integrated'; ownerSmoke: 'existing-release' | 'pending';
 rules: {kind: 'traditional' | 'versioned'; key: string; fixedVersion?:string; supportedVersions?:readonly string[]; load?:()=>Promise<{default:ComponentType<RuleRendererProps>}>};
 defaultsEditor: 'crib-lab' | 'chucky-showdown' | 'legacy' | 'farkle' | 'stake' | 'mega-card-golf'; geometry?: string; artwork?: string;
};
