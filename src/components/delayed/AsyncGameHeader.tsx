import {useState,type CSSProperties,type ReactNode} from 'react';
import {ChevronDown} from 'lucide-react';
import {ASYNC_GAME_BRANDING} from '@/lib/delayed/gameBranding';
import {pickerBanner} from '@/lib/arcade/tileArtwork';
import {findGame} from '@/lib/gameCatalog';
import {FiveAliveLogo} from '@/components/fiveAlive/FiveAliveLogo';
import {FrolfMark} from '@/components/frolf/FrolfMark';
import {GameArtwork} from '@/components/midnight/GameArtwork';
import {AsyncWordsLogo} from './AsyncWordsLogo';
import './asyncGameHeader.css';

export function AsyncGameHeader({game,name,ordinal,stake,realMoney,disclosure}:{realMoney?:boolean;game:string;name:string;ordinal?:number;stake?:number;
 disclosure?:{expanded:boolean;controls:string;onToggle:()=>void;summary:ReactNode}}){
  const brand=ASYNC_GAME_BRANDING[game];
  const title=name===game?findGame(game)?.name??name:name;
  const titleContent=<AsyncGameTitle key={game} game={game} name={title}/>;
  return <div className="delayed-game-heading async-brand-heading async-brand-surface" data-brand={game} data-collapsible={!!disclosure||undefined}
    style={{'--async-brand-theme':brand?.theme??'#1a2a39'} as CSSProperties}>
    <AsyncGameArtwork game={game}/>
    <h3>{disclosure?<button type="button" className="async-completed-toggle" aria-expanded={disclosure.expanded} aria-controls={disclosure.controls} onClick={disclosure.onToggle}>
      {titleContent}{disclosure.summary}<ChevronDown aria-hidden="true" size={18}/>
    </button>:<>{ordinal!==undefined&&<span className="async-brand-ordinal">{ordinal}.</span>}{titleContent}</>}</h3>
    {stake!==undefined&&<span className="async-brand-stake">Stake <strong>{(game==='hill-country'||game==='frolf')&&!realMoney?stake+' chips':'$'+stake}</strong></span>}
  </div>;
}

export function AsyncPickerArtwork({game,name}:{game:string;name:string}){
  const banner=pickerBanner(game);
  const [loadedSrc,setLoadedSrc]=useState<string>();
  if(banner||game==='frolf'){
    return <span className="async-brand-title async-picker-banner" data-loaded={!banner||loadedSrc===banner.src||undefined}>
      <span className="async-brand-name">{name}</span>
      {banner?<img className="async-brand-logo" {...banner} alt=""
        onLoad={()=>setLoadedSrc(banner.src)} onError={()=>setLoadedSrc(undefined)}/>:<FrolfMark/>}
    </span>;
  }
  return <><AsyncGameTitle game={game} name={name} placement="picker"/><AsyncGameArtwork game={game}/></>;
}

/** Decorative art for headers, review and picker tiles with separate titles. */
export function AsyncGameArtwork({game}:{game:string}){
  if(game==='frolf')return <span className="async-brand-motif"><FrolfMark/></span>;
  if(game==='five-alive'||game==='ptown-words'||!ASYNC_GAME_BRANDING[game])return null;
  return <GameArtwork game={game} surface={['crib-lab','chess'].includes(game)?'picker':'motif'}/>;
}

export function AsyncGameTitle({game,name,placement='header'}:{game:string;name:string;placement?:'picker'|'header'}){
  const {logo}=ASYNC_GAME_BRANDING[game]??{};
  const [loaded,setLoaded]=useState(false);
  if(game==='five-alive')return <span className="async-brand-title" data-game={game}><FiveAliveLogo stacked={placement==='picker'}/></span>;
  if(game==='ptown-words')return <span className="async-brand-title" data-game={game}><AsyncWordsLogo/></span>;
  return <span className="async-brand-title" data-game={game} data-loaded={loaded||undefined}>
    <span className="async-brand-name">{game==='chess'?<><span className="async-chess-title-line">P-Town</span>{' '}<span className="async-chess-title-line">Chess</span></>:name}</span>
    {logo&&<img className="async-brand-logo" src={logo} alt="" aria-hidden="true"
      onLoad={()=>setLoaded(true)} onError={()=>setLoaded(false)}/>}
  </span>;
}
