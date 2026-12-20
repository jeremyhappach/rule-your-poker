import {GameArtwork} from '@/components/midnight/GameArtwork';
import type {CSSProperties, ComponentProps} from 'react';
import {Link} from 'react-router-dom';
import {ArcadeArtwork, ArcadeInfo} from './ArcadeInfo';
import {APPROVED_TILE_ARTWORK, hasNewerTileArtwork} from '@/lib/arcade/tileArtwork';
import type {Artwork} from '@/lib/arcade/artwork';

export function ArcadeTile({original=false,compact=false,artwork,...props}: ComponentProps<typeof ArcadeInfo>&{original?:boolean;compact?:boolean;artwork?:Artwork}) {
  const {game, name} = props;
  const approved = APPROVED_TILE_ARTWORK[game];
  const useApproved = !!approved && !hasNewerTileArtwork(artwork);
  const source = approved ? '/arcade/approved-v1/' + approved.slug : '';
  if(compact&&useApproved&&approved.embeddedInfo)return <article className="midnight-tile midnight-arcade-tile arcade-tile--embedded-info">
    <Link to={'/arcade/'+game} aria-label={name+' leaderboard'}>
      <img alt={name} src={source+'-480.webp'} srcSet={source+'-480.webp 480w, '+source+'-960.webp 960w'}
        sizes="(min-width: 832px) 387px, 48vw" width="960" height="369"/>
    </Link>
    <div className="arcade-card-target"><ArcadeInfo {...props} banner/></div>
  </article>;
  if(compact)return <article className="midnight-tile midnight-arcade-tile"><Link to={'/arcade/'+game} aria-label={name+' leaderboard'}><h2>{name}</h2></Link>{hasNewerTileArtwork(artwork)?<ArcadeArtwork path={artwork?.object_path??null}/>:<GameArtwork game={game}/>}<ArcadeInfo {...props}/></article>;
  return <article data-original={original||undefined} className={"arcade-tile arcade-banner-tile"+(useApproved&&approved.embeddedInfo?' arcade-tile--embedded-info':'')}
    style={{'--embedded-info-right':approved?.embeddedInfo?.right,'--embedded-info-bottom':approved?.embeddedInfo?.bottom,'--embedded-info-width':approved?.embeddedInfo?.width,'--embedded-info-height':approved?.embeddedInfo?.height,'--arcade-info-bottom':useApproved ? approved.infoBottom : undefined} as CSSProperties}>
    <div className="arcade-banner-frame" style={{width:useApproved&&approved.width&&approved.height?`${Math.min(1,approved.width/approved.height/(1466/564))*100}%`:undefined}}>
    <Link className="arcade-banner-link" to={'/arcade/'+game} aria-label={name+' leaderboard'}>
      <h2 className={useApproved ? 'sr-only' : 'arcade-banner-title'}>{name}</h2>
      {useApproved ? <img className="arcade-banner-art" alt="" width={approved.width??1466} height={approved.height??564}
        src={approved.source??source+'-480.webp'} srcSet={approved.source?undefined:`${source}-480.webp 480w, ${source}-960.webp 960w`}
        sizes="(min-width: 832px) 387px, calc((100vw - 36px) / 2)" decoding="async"/>
        : <ArcadeArtwork path={artwork?.object_path??null}/>}
    </Link>
    <ArcadeInfo {...props} banner/>
    </div>
  </article>;
}
