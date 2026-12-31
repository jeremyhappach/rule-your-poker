import type {GameDescriptor} from '../types';

const solo = {
  category:'other', family:'megatouch', modes:['arcade'], arcadeSection:'originals',
  players:{min:1,max:1,selection:'solo'}, bots:'unsupported', development:'integrated',
  ownerSmoke:'pending', defaultsEditor:'stake',
} as const;

export const bowling = {
  ...solo, id:'bowling', defaultsKey:'bowling', availability:'bowling', name:'P-Town Roll', order:31,
  rules:{kind:'versioned',key:'bowling',fixedVersion:'bowling/3',supportedVersions:['bowling/1','bowling/2','bowling/3'],load:()=>import('@/components/rules/BowlingRules')},
  artwork:'bowling',
} satisfies GameDescriptor;

export const stick = {
  ...solo, modes:['multiplayer','arcade'], moneyModes:['real'], players:{min:2,max:2,selection:'active-roster'},
  id:'shootin-stick', defaultsKey:'shootin-stick', availability:'shootin-stick', name:'Shootin’ Stick', order:33,
  rules:{kind:'versioned',key:'shootin-stick',fixedVersion:'shootin-stick/2',supportedVersions:['shootin-stick/1','shootin-stick/2'],load:()=>import('@/components/rules/StickRules')},
  artwork:'shootin-stick',
} satisfies GameDescriptor;

export const darts = {
  ...solo, modes:['multiplayer','arcade'], moneyModes:['real'], players:{min:2,max:2,selection:'active-roster'},
  id:'darts', defaultsKey:'darts', availability:'darts', name:'Bullseye', order:32,
  rules:{kind:'versioned',key:'darts',fixedVersion:'darts/3',supportedVersions:['darts/1','darts/2','darts/3'],load:()=>import('@/components/rules/DartsRules')},
  artwork:'darts',
} satisfies GameDescriptor;
