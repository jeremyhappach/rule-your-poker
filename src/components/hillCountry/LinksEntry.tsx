import {Link} from 'react-router-dom';
import {AsyncGameHeader} from '@/components/delayed/AsyncGameHeader';
import {findGame} from '@/lib/gameCatalog';

// One simultaneous, sealed card per player. Keep this invitation out of the
// alternating-turn lineup and its configurable stakes.
export function LinksEntry({mode}:{mode:'live'|'async'}){
  return <Link className="links-entry midnight-config-card" to={'/arcade/hill-country?matches=1&mode='+mode}
    aria-label={'P-Town Links · '+(mode==='async'?'Async':'Live')+' · 1 hole · 5 play chips'}>
    <AsyncGameHeader game="hill-country" name={findGame('hill-country')!.name} ordinal={1} stake={5}/>
    <span>{mode==='async'?'Sealed hole · 48 hours':'Live · Shot by shot'} <strong>Play &amp; invites ›</strong></span>
  </Link>;
}
