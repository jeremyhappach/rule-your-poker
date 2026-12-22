import type {GameDescriptor} from '../types';

// The Arcade route has its own catalog identity. Live and Async admission
// still belongs to the existing course selection on the Links transport.
export default {
  id:'frolf',defaultsKey:'frolf',name:'P-Town Frolf',category:'other',order:30,
  family:'megatouch',modes:['arcade'],arcadeSection:'originals',
  players:{min:1,max:1,selection:'solo'},bots:'unsupported',
  availability:'hill-country',development:'integrated',ownerSmoke:'pending',
  rules:{kind:'versioned',key:'frolf',fixedVersion:'ptown-frolf/1',load:()=>import('@/components/rules/FrolfRules')},
  defaultsEditor:'stake',artwork:'frolf'
} satisfies GameDescriptor;
