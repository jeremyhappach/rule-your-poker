export const GAME = 'charlies-challenge';
export const LEGACY_VERSION = 'charlies-challenge/1';
export const VERTICAL_VERSION = 'charlies-challenge/2';
export const CHASE_VERSION = 'charlies-challenge/3';
export const VERSION = 'charlies-challenge/4';
export type Ruleset = typeof VERSION | typeof CHASE_VERSION | typeof VERTICAL_VERSION | typeof LEGACY_VERSION;
export const isVerticalRuleset = (value: unknown) => value === VERSION || value === CHASE_VERSION || value === VERTICAL_VERSION;
export const isRuleset = (value: unknown): value is Ruleset => isVerticalRuleset(value) || value === LEGACY_VERSION;
export const HEROES = [
  {id:'blue',name:'Blue',gear:'Twin swords',color:'#62bcff',position:91},
  {id:'red',name:'Red',gear:'Paired sai',color:'#ff7973',position:36},
  {id:'purple',name:'Purple',gear:'Staff & belt gadget',color:'#bd9cff',position:8},
  {id:'orange',name:'Orange',gear:'Nunchucks',color:'#ffb768',position:65},
] as const;
export type Hero = typeof HEROES[number]['id'];
export const LEGACY_DIFFICULTIES = {
  simple:{label:'Simple',range:10,multiply:false,chaseMs:8000,obstacles:2,warningMs:1800,openMs:1800,defenseMs:1900,hits:3},
  standard:{label:'Standard',range:20,multiply:false,chaseMs:8000,obstacles:3,warningMs:1400,openMs:1500,defenseMs:1500,hits:4},
  challenge:{label:'Challenge',range:50,multiply:true,chaseMs:9000,obstacles:4,warningMs:1100,openMs:1300,defenseMs:1200,hits:5},
} as const;
export const V2_DIFFICULTIES = {
 simple:{...LEGACY_DIFFICULTIES.simple,warningMs:2400,openMs:2600,defenseMs:2400,recoveryMs:1200},
 standard:{...LEGACY_DIFFICULTIES.standard,warningMs:2000,openMs:2200,defenseMs:2000,recoveryMs:1000},
 challenge:{...LEGACY_DIFFICULTIES.challenge,warningMs:1600,openMs:1800,defenseMs:1600,recoveryMs:800},
} as const;
export const DIFFICULTIES = {
 simple:{...V2_DIFFICULTIES.simple,chaseMs:16000},
 standard:{...V2_DIFFICULTIES.standard,chaseMs:16000},
 challenge:{...V2_DIFFICULTIES.challenge,chaseMs:18000},
} as const;
export type Difficulty = keyof typeof DIFFICULTIES;
export const DEFAULT_DIFFICULTY:Difficulty='standard';
export const isDifficulty=(value:unknown):value is Difficulty=>typeof value==='string'&&Object.prototype.hasOwnProperty.call(DIFFICULTIES,value);
export const MATH_RULES = {
 simple:{limits:[15,20,25],missing:false,groups:false},
 standard:{limits:[25,35,45],missing:true,groups:false},
 challenge:{limits:[50,75,100],missing:true,groups:true},
} as const;
export const GAMEPLAY_RULES = {
 simple:{...DIFFICULTIES.simple,chaseMs:22000,obstacles:4,warningMs:2400,openMs:1800,defenseMs:1000,hits:6,recoveryMs:1200,attackGapMs:350,postureMs:1100,pizzaRewards:[12,20,28]},
 standard:{...DIFFICULTIES.standard,chaseMs:26000,obstacles:6,warningMs:2200,openMs:1450,defenseMs:750,hits:8,recoveryMs:1000,attackGapMs:350,postureMs:900,pizzaRewards:[8,16,24]},
 challenge:{...DIFFICULTIES.challenge,chaseMs:30000,obstacles:8,warningMs:2000,openMs:1150,defenseMs:550,hits:10,recoveryMs:900,attackGapMs:350,postureMs:750,pizzaRewards:[5,12,20]},
} as const;
export const VALUES = {energy:100,lives:3,obstacleDamage:10,enemyDamage:20,pizza:10,entranceMs:2400,defeatMs:2200,retryMs:2500,bossPoints:1000,firstAnswerPoints:250,lifePoints:100} as const;
export const STAGES = [
 {name:'Midnight Downtown',boss:'Rooftop Fighter',line:'Quick feet. Sharp mind. Show me both.',hint:'Jump the barriers. Duck beneath the pipes.'},
 {name:'The Waterfront Passage',boss:'Armored Warlord',line:'You made it this far. Can you stand your ground?',hint:'Follow the steam toward the waterfront.'},
 {name:'Jack’s Dock',boss:'Jack',line:'I see you, little hero. This dock is mine!',hint:'One last stretch. The city is counting on you.'},
] as const;
export type Config = {version:Ruleset;hero:Hero;difficulty:Difficulty;mathDifficulty?:Difficulty;gameplayDifficulty?:Difficulty;mathRules?:typeof MATH_RULES[Difficulty];rules:(typeof LEGACY_DIFFICULTIES[Difficulty] | typeof V2_DIFFICULTIES[Difficulty] | typeof DIFFICULTIES[Difficulty] | typeof GAMEPLAY_RULES[Difficulty]) & {recoveryMs?:number;attackGapMs?:number;postureMs?:number; pizzaRewards?:readonly number[]};values:typeof VALUES};
export function configuration(hero:Hero,difficulty:Difficulty,version:Ruleset=VERSION,mathDifficulty:Difficulty=difficulty):Config {
 if(!isRuleset(version))throw Error('arcade:invalid_ruleset');
 if(!HEROES.some(h=>h.id===hero)||!Object.prototype.hasOwnProperty.call(DIFFICULTIES,difficulty))throw Error('arcade:invalid_settings');
 if(version===VERSION&&!isDifficulty(mathDifficulty))throw Error('arcade:invalid_settings');
 return {version,hero,difficulty,...(version===VERSION?{mathDifficulty,gameplayDifficulty:difficulty,mathRules:{...MATH_RULES[mathDifficulty]}}:{}),rules:{...(version===LEGACY_VERSION?LEGACY_DIFFICULTIES:version===VERTICAL_VERSION?V2_DIFFICULTIES:version===CHASE_VERSION?DIFFICULTIES:GAMEPLAY_RULES)[difficulty]},values:{...VALUES}};
}
