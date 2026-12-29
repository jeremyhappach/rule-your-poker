import { memo } from 'react';
import type {Rank, Suit} from '@/lib/cardUtils';

const fontFamily = '"Times New Roman", Times, serif';
export type ClassicLayout = 'standard' | 'large-suit';
// The large layout uses the same 100 × 140 face, with 9 units of outer space and an 8-unit gap.
const layouts = {
  standard: {rankTop:19.5, rankHeight:58, suitTop:85.5, suitHeight:35, fallback:'translate(50 77.5) scale(.85)'},
  'large-suit': {rankTop:9, rankHeight:56, suitTop:73, suitHeight:58, fallback:'translate(50 59) scale(.76)'},
};
const rankTransforms = new Map<string, string>();
let context: CanvasRenderingContext2D | null = null;

// Center the visible ink for each rank, including a numeric pair and letters with descenders.
function rankTransform(rank: string, layout: ClassicLayout) {
  const key = layout + ':' + rank;
  const saved = rankTransforms.get(key);
  if (saved) return saved;
  const {rankTop,rankHeight,fallback} = layouts[layout];
  context ??= typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  if (!context) return fallback;

  context.font = 'bold 100px ' + fontFamily;
  context.textAlign = 'center';
  const ink = context.measureText(rank);
  const height = ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent;
  const width = ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight;
  if (!(height > 0 && width > 0)) return fallback;

  const sy = rankHeight / height;
  const sx = Math.min(sy, 81 / width);
  const x = 50 - (ink.actualBoundingBoxRight - ink.actualBoundingBoxLeft) * sx / 2;
  const y = rankTop + ink.actualBoundingBoxAscent * sy;
  const transform = `translate(${x} ${y}) scale(${sx} ${sy})`;
  rankTransforms.set(key, transform);
  return transform;
}

const suits: Record<Suit, {width: number; path: string}> = {
 '♥':{width:37,path:'M50 99 C42 88 1 59 1 32 C1 5 31 -8 50 18 C69 -8 99 5 99 32 C99 59 58 88 50 99Z'},
 '♦':{width:29,path:'M50 0 L98 50 L50 100 L2 50Z'},
 '♠':{width:36,path:'M50 0 C39 17 1 41 1 61 C1 80 23 91 44 73 C43 83 39 91 32 99 L68 99 C61 90 57 82 56 73 C77 91 99 80 99 61 C99 41 61 17 50 0Z'},
 '♣':{width:37,path:'M45 69 C28 93 1 82 1 61 C1 42 20 31 35 39 C16 24 29 0 50 0 C71 0 84 24 65 39 C80 31 99 42 99 61 C99 82 72 93 55 69 C56 81 60 91 68 100 H32 C40 91 44 81 45 69Z'},
};

const largeSuits: typeof suits = {
 '♥':{width:62.06,path:'M50 99 C42 87 1 61 1 30 C1 1 36 -11 50 19 C64 -11 99 1 99 30 C99 61 58 87 50 99Z'},
 '♦':{width:53.36,path:suits['♦'].path},
 '♠':{width:59.16,path:'M50 0 C40 15 1 38 1 56 C1 77 24 85 44 68 Q42 86 30 99 H70 Q58 86 56 68 C76 85 99 77 99 56 C99 38 60 15 50 0Z'},
 '♣':{width:60.9,path:suits['♣'].path},
};

export const ArcadeClassicFace = memo(function ArcadeClassicFace({rank, suit, layout='standard'}: {rank: Rank; suit: Suit; layout?: ClassicLayout}) {
  const symbol = (layout === 'large-suit' ? largeSuits : suits)[suit];
  const {suitTop,suitHeight} = layouts[layout];
  return <svg aria-hidden="true" data-arcade-classic-face={rank} className="absolute inset-0"
    viewBox="0 0 100 140" width="100%" height="100%" fill={suit === '♥' || suit === '♦' ? '#c21f2d' : '#111315'}>
    <text textAnchor="middle" fontFamily={fontFamily} fontSize="100" fontWeight="bold" transform={rankTransform(rank,layout)}>{rank}</text>
    <svg data-arcade-classic-suit={suit} x={50 - symbol.width / 2} y={suitTop} width={symbol.width} height={suitHeight}
      viewBox="0 0 100 100" preserveAspectRatio="none"><path d={symbol.path}/></svg>
  </svg>;
});
