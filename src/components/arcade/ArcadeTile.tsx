import {useEffect, useState, type ComponentProps} from 'react';
import {Link} from 'react-router-dom';
import {FrolfMark} from '@/components/frolf/FrolfMark';
import {FiveAliveLogo} from '@/components/fiveAlive/FiveAliveLogo';
import {APPROVED_TILE_ARTWORK, bannerImage, hasNewerTileArtwork} from '@/lib/arcade/tileArtwork';
import {downloadArtwork, type ArcadeGame, type Artwork} from '@/lib/arcade/artwork';
import {ArcadeInfo} from './ArcadeInfo';
import '@/components/midnight/midnight.css';

// Keep the shipped artwork and its matching rules target until a replacement is available.
function useArtworkOverride(artwork?:Artwork) {
  const path = hasNewerTileArtwork(artwork) ? artwork?.object_path : null;
  const [image, setImage] = useState<{path:string; url:string} | null>(null);
  useEffect(() => {
    setImage(null);
    if (!path) return;
    let alive = true, url:string | undefined;
    void downloadArtwork(path).then(blob => {
      if (!alive) return;
      url = URL.createObjectURL(blob);
      setImage({path, url});
    }).catch(() => {});
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);
  return path && image?.path === path ? image.url : null;
}

// These releases have game artwork but no approved wide banner yet.
function GameMark({game, name}:{game:ArcadeGame; name:string}) {
  if(game==='frolf')return <FrolfMark/>;
  return <div className="arcade-game-mark">
    {game === 'five-alive' ? <FiveAliveLogo/> : <>
      <span>{name}</span>
      {game === 'charlies-challenge' && <img alt="" src="/charlies-challenge/Turtle_Hero_Lineup.jpg"/>}
    </>}
  </div>;
}

export function ArcadeTile({original=false, compact=false, artwork, ...props}: ComponentProps<typeof ArcadeInfo> & {original?:boolean; compact?:boolean; artwork?:Artwork}) {
  const {game, name} = props;
  const override = useArtworkOverride(artwork);
  const banner = override ? undefined : APPROVED_TILE_ARTWORK[game];
  const image = override ? {src:override} : banner && bannerImage(banner);
  const frame = compact ? 'midnight-tile midnight-arcade-tile' : 'arcade-tile arcade-banner-tile';

  return <article data-original={original || undefined} className={frame + (banner?.embeddedInfo ? ' arcade-tile--embedded-info' : '')}>
    <Link className="arcade-banner-link" to={'/arcade/' + game} aria-label={game==='shootin-stick'?name+' practice':name+' leaderboard'}>
      {!compact && <h2 className="sr-only">{name}</h2>}
      {image ? <img className="arcade-banner-art" alt="" decoding="async" {...image}/>
        : <GameMark game={game} name={name}/>}
    </Link>
    <div className="arcade-card-target"><ArcadeInfo {...props} banner/></div>
  </article>;
}
