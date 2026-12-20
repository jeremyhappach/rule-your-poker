import {Link} from 'react-router-dom';
import {AsyncGameHeader} from '@/components/delayed/AsyncGameHeader';
import {findGame} from '@/lib/gameCatalog';

export function LinksEntry({mode}:{mode:'live'}){
  return <Link className="links-entry midnight-config-card" to={'/arcade/hill-country?matches=1&mode='+mode}
    aria-label="P-Town Links · Live · 1 hole · 5 play chips">
    <AsyncGameHeader game="hill-country" name={findGame('hill-country')!.name} ordinal={1} stake={5}/>
    <span>Live · Shot by shot <strong>Play &amp; invites ›</strong></span>
  </Link>;
}
