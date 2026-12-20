import type {GameDescriptor} from '../types';

// Matches have their own invitation route. They never enter dealer setup or a mixed lineup.
export default {
  id:'hill-country',defaultsKey:'hill-country',name:'P-Town Links',category:'other',order:29,
  family:'megatouch',modes:['multiplayer','arcade'],arcadeSection:'originals',
  players:{min:2,max:2,selection:'active-roster'},bots:'unsupported',moneyModes:['fake'],
  availability:'hill-country',development:'integrated',ownerSmoke:'pending',
  rules:{kind:'versioned',key:'hill-country',fixedVersion:'ptown-golf/1',load:()=>import('@/components/rules/LinksRules')},
  defaultsEditor:'stake',artwork:'hill-country'
} satisfies GameDescriptor;
