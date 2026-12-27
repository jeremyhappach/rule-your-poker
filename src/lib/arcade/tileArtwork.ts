import type {ArcadeGame} from './artwork';
import {throwURL} from './throwMedia.mjs';

// A slug selects the responsive WebP pair. Standalone releases supply their final file.
// Only the artwork determines whether the rules button needs a visible face.
type Banner = ({slug:string} | {source:string; width:number; height:number}) & {embeddedInfo?:boolean};
export const APPROVED_TILE_ARTWORK: Readonly<Partial<Record<ArcadeGame, Banner>>> = {
  'shootin-stick': {source:throwURL('shootin-stick'),width:1921,height:819},
  bowling: {slug:'ptown-roll'},
  darts: {slug:'bullseye'},
  'hill-country': {slug:'ptown-links', embeddedInfo:true},
  'river-city-run': {source:'/river-city-run/river-city-run.png',width:1466,height:564},
  'ship-cap-voyage': {source:'/arcade/approved-v1/ship-cap-voyage-final.png',width:1466,height:564},
  'horses-blitz': {source:'/arcade/approved-v1/horses-blitz-final.png',width:1466,height:564},
  '357-drop': {source:'/arcade/approved-v1/357-drop-final.png',width:1466,height:564},
  run21: {slug:'run21', embeddedInfo:true},
  'tri-towers': {slug:'tri-towers', embeddedInfo:true},
  'eleven-up': {slug:'eleven-up', embeddedInfo:true},
  boxdrop: {slug:'boxdrop', embeddedInfo:true},
  'trip-flip': {slug:'trip-flip', embeddedInfo:true},
  'take-two': {slug:'take-two', embeddedInfo:true},
  'royal-flash': {slug:'royal-flash', embeddedInfo:true},
  'mega-card-golf': {slug:'mega-card-golf', embeddedInfo:true},
  'chucky-showdown': {source:'/arcade/approved-v1/chucky-showdown-clean.png',width:2024,height:777},
  'crib-lab': {source:'/arcade/approved-v1/crib-lab-clean.png',width:2024,height:777},
  quintzee: {slug:'quintzee', embeddedInfo:true},
};

export function bannerImage(banner:Banner) {
  if ('source' in banner) return {src:banner.source, width:banner.width, height:banner.height};
  const cached=banner.slug==='ptown-roll'||banner.slug==='bullseye';
  const file=(width:number)=>cached?throwURL(banner.slug+'-'+width):'/arcade/approved-v1/'+banner.slug+'-'+width+'.webp';
  return {
    src:file(480),
    srcSet:file(480)+' 480w, '+file(960)+' 960w',
    sizes:'(min-width: 832px) 387px, 48vw',
    width:960, height:cached?400:369,
  };
}

// The Async picker has no Rules target. Keep its standalone logos for
// banners with a printed info icon, and share every other approved banner.
export function pickerBanner(game:string) {
  if (!Object.prototype.hasOwnProperty.call(APPROVED_TILE_ARTWORK,game)) return;
  const banner=APPROVED_TILE_ARTWORK[game as ArcadeGame];
  if (banner && !banner.embeddedInfo) return bannerImage(banner);
}

// Supersede old uploads without rewriting Storage. Subsequent admin replacements
// retain the existing upload/refresh behavior and take precedence over this set.
export const APPROVED_TILE_ARTWORK_AT = '2026-11-01T18:30:00Z';
export function hasNewerTileArtwork(row?: {object_path:string|null; updated_at:string}) {
  return !!row?.object_path && Date.parse(row.updated_at) > Date.parse(APPROVED_TILE_ARTWORK_AT);
}
