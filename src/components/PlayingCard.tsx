import { Card as CardType } from "@/lib/cardUtils";
import { resolveCardFace } from '@/lib/cardGames/resolvedCardFace';
import { isResolvedJoker, type JokerFace } from '@/lib/cardGames/physicalCard';
import { JokerCardFace } from '@/components/canonicalShell/JokerCardFace';
import { Card } from "@/components/ui/card";
import { useVisualPreferences, FOUR_COLOR_SUITS } from "@/hooks/useVisualPreferences";
import { useDeviceSize } from "@/hooks/useDeviceSize";
import { CanonicalCardBack } from "@/components/canonicalShell/CanonicalCardBack";
import { ArcadeClassicFace, type ClassicLayout } from './arcade/ArcadeClassicFace';
import { CartoonCardFace } from './CartoonCardFace';
import { MegatouchCardFace } from './canonicalShell/MegatouchCardFace';
import {
  useCardFrontDesign,
  resolveCardFrontStyle,
  type CardFrontTierKey,
  type DeckFaceMode,
} from "@/lib/cardFrontDesign/config";
import bullsLogo from '@/assets/bulls-logo.png';
import bearsLogo from '@/assets/bears-logo.png';
import cubsLogo from '@/assets/cubs-logo.png';
import hawksLogo from '@/assets/hawks-logo.png';

const TEAM_LOGOS: Record<string, string> = {
  bulls: bullsLogo,
  bears: bearsLogo,
  cubs: cubsLogo,
  hawks: hawksLogo,
};

export type CardSize = 'sm' | 'md' | 'lg' | 'xl';

interface PlayingCardProps {
  alwaysShowMegatouchSuit?: boolean;
  frontStyle?: 'canonical' | 'cartoon' | 'megatouch' | 'arcade-classic';
  classicLayout?: ClassicLayout;
  cartoonLayout?: 'standard' | 'tableau' | 'royal';
  card?: CardType;
  jokerFace?: JokerFace;
  physicalId?: string;
  isHidden?: boolean;
  size?: CardSize;
  showFront?: boolean;
  isFlipping?: boolean;
  className?: string;
  style?: React.CSSProperties;
  borderColor?: string;
  isHighlighted?: boolean;  // Card is part of winning hand
  isKicker?: boolean;       // Card is a kicker
  isDimmed?: boolean;       // Card is not part of winning hand (dim it)
  isWild?: boolean;         // Card is a wild card (3-5-7 games)
  /**
   * Face-density tier (Card Front Design domain). Defaults to 'medium'
   * for ordinary inline/tabled cards. Callers select explicitly:
   *   - small  → opponent seat-cluster exposed cards, 3-5-7 opponent showdown
   *   - large  → active-player hand, community cards, primary-focus cards
   *   - medium → everything else
   * The tier is a visual face-density policy ONLY. It does not change
   * card width, height, aspect, overlap, fan, or placement.
   */
  tier?: CardFrontTierKey;
  /**
   * When the caller drives the card container dimensions dynamically
   * (e.g. opponent-showdown v4 paths), it MUST also pass the resolved
   * card width here so the Card Front Design resolver receives the
   * true face area. The legacy 0.62/0.70 face-art constants are gone —
   * face typography always flows through the tier/deck-mode resolver.
   */
  faceFillPx?: number;
  /**
   * Canonical Active Player Hand physical shell (Holm parity):
   * shared corner radius, border, inner highlight, drop shadow, and
   * material surface. Applied whenever the card is rendered inside a
   * shared `<ActiveHandFan/>` regardless of game. Face-content sizing
   * (`small`/`medium`/`large`) is unaffected.
   */
  activeHandShell?: boolean;
  /**
   * Canonical face-level highlight. The highlight is rendered as an
   * absolute inset layer INSIDE the card-face element (the shadcn
   * `<Card>` that owns the visible white background). The layer uses
   * `border-radius: inherit` so its corners always match the card
   * face's own radius (`rounded-lg` by default, `rounded-[10%]` when
   * `activeHandShell`) — regardless of any external wrapper's box.
   *
   * Semantic tokens:
   *   - 'gold' — selected/scored/winning treatment (crisp gold edge +
   *     soft outer glow). Used by Cribbage discard selection, scoring
   *     hand/crib/cut highlights, and the high-card winner rail.
   *
   * Do NOT approximate this with a Tailwind `ring` on an outer wrapper
   * — those never match the true face corner curve.
   */
  highlight?: 'gold' | null;
}

/**
 * Extra classes applied when `activeHandShell` is true.
 *
 * The physical shell (radius / border / ring / shadow) is deck-mode
 * agnostic. The white→slate gradient is a TWO-COLOR-ONLY surface: it is
 * a `background-image`, which paints ON TOP of the inline
 * `background-color`, so applying it in four-color mode hid the suit
 * background entirely and left white `text-white` ranks on a white
 * face. Four-color faces therefore keep the shell geometry but let the
 * canonical suit background color show through.
 */
const ACTIVE_HAND_SHELL_BASE_CLASS =
  'rounded-[10%] ring-1 ring-black/10 shadow-[0_2px_6px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.55)]';
const ACTIVE_HAND_SHELL_TWO_COLOR_CLASS =
  'border border-white/70 bg-gradient-to-b from-white to-slate-100';
const ACTIVE_HAND_SHELL_FOUR_COLOR_CLASS = 'border border-black/10';


// Card sizing: proper playing card aspect ratio (~2.5:3.5 or ~0.71)
// Taller/narrower cards with larger face content
// TABLET: Tighter padding between rank/suit, slightly bigger text
const SIZE_CLASSES: Record<CardSize, { container: string }> = {
  sm: { container: 'w-6 h-9 sm:w-7 sm:h-10' },
  md: { container: 'w-7 h-10 sm:w-8 sm:h-12' },
  lg: { container: 'w-8 h-12 sm:w-9 sm:h-14' },
  xl: { container: 'w-9 h-14 sm:w-10 sm:h-16' },
};

const TABLET_SIZE_CLASSES: Record<CardSize, { container: string }> = {
  sm: { container: 'w-8 h-12' },
  md: { container: 'w-10 h-14' },
  lg: { container: 'w-12 h-16' },
  xl: { container: 'w-14 h-20' },
};

// Representative pixel widths used by the face resolver when the caller
// did not supply explicit card dimensions via faceFillPx or style.width.
// These mirror the Tailwind container widths above (mobile breakpoint).
// Tier still drives proportions — these only set the absolute base.
const SIZE_CLASS_PX_FALLBACK: Record<CardSize, { w: number; h: number }> = {
  sm: { w: 24, h: 36 },
  md: { w: 28, h: 40 },
  lg: { w: 32, h: 48 },
  xl: { w: 36, h: 56 },
};
const TABLET_SIZE_CLASS_PX_FALLBACK: Record<CardSize, { w: number; h: number }> = {
  sm: { w: 32, h: 48 },
  md: { w: 40, h: 56 },
  lg: { w: 48, h: 64 },
  xl: { w: 56, h: 80 },
};

function parsePxLike(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v;
  if (typeof v === 'string') {
    const m = v.match(/^(-?\d+(?:\.\d+)?)\s*px$/i) || v.match(/^(-?\d+(?:\.\d+)?)$/);
    if (m) {
      const n = parseFloat(m[1]);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return null;
}

const CARD_ASPECT_FALLBACK = 1.4; // height = width * aspect

export const PlayingCard = ({
  frontStyle = 'canonical',
  classicLayout,
  cartoonLayout = 'standard',
  card,
  jokerFace,
  physicalId,
  isHidden = false,
  size = 'lg',
  showFront = true,
  isFlipping = false,
  className = '',
  style = {},
  borderColor = 'border-gray-300',
  isHighlighted = false,
  isKicker = false,
  isDimmed = false,
  isWild = false,
  tier = 'medium',
  faceFillPx,
  alwaysShowMegatouchSuit = false,
  activeHandShell = false,
  highlight = null,
}: PlayingCardProps) => {
  // Canonical face-level highlight overlay. Rendered as an absolute
  // child of the card-face element so it inherits the face's real
  // border-radius exactly — no wrapper approximation, no ring class.
  const highlightOverlay = highlight === 'gold' ? (
    <span
      aria-hidden="true"
      data-playing-card-highlight="gold"
      style={{
        position: 'absolute',
        inset: 0,
        borderRadius: 'inherit',
        pointerEvents: 'none',
        boxSizing: 'border-box',
        boxShadow: 'inset 0 0 0 2px hsl(var(--poker-gold))',
      }}
    />
  ) : null;
  const highlightOuterGlowClass =
    highlight === 'gold' ? 'shadow-[0_0_10px_2px_hsl(var(--poker-gold)/0.55)]' : '';
  const { getCardBackColors, getCardBackId, getEffectiveDeckColorMode } = useVisualPreferences();
  const { isTablet } = useDeviceSize();
  const cardBackColors = getCardBackColors();
  const cardBackId = getCardBackId();
  const teamLogo = TEAM_LOGOS[cardBackId] || null;
  const cardFrontDesign = useCardFrontDesign();

  // TABLET: Use enhanced size classes with tighter padding
  const sizeClasses = isTablet ? TABLET_SIZE_CLASSES[size] : SIZE_CLASSES[size];
  const sizePxFallback = (isTablet ? TABLET_SIZE_CLASS_PX_FALLBACK : SIZE_CLASS_PX_FALLBACK)[size];

  // Resolve effective card dimensions used by the face resolver.
  // Precedence: faceFillPx → style.width → tier-class fallback.
  const styleWidthPx = parsePxLike((style as { width?: unknown })?.width);
  const styleHeightPx = parsePxLike((style as { height?: unknown })?.height);
  const effectiveCardWidthPx =
    (typeof faceFillPx === 'number' && faceFillPx > 0 ? faceFillPx : null) ??
    styleWidthPx ??
    sizePxFallback.w;
  const effectiveCardHeightPx =
    styleHeightPx ??
    (typeof faceFillPx === 'number' && faceFillPx > 0
      ? Math.round(faceFillPx * CARD_ASPECT_FALLBACK)
      : sizePxFallback.h);

  // Normalize suit to handle corrupted data with text suit names
  const resolvedFace = resolveCardFace(card);
  const normalizedSuit = resolvedFace?.suit ?? null;

  // Determine card styling based on effective deck color mode
  const effectiveDeckColorMode = getEffectiveDeckColorMode();
  const isFourColor = frontStyle !== 'arcade-classic' && effectiveDeckColorMode === 'four_color';
  const deckFaceMode: DeckFaceMode = isFourColor ? 'four-color' : 'two-color';
  const fourColorConfig = normalizedSuit ? FOUR_COLOR_SUITS[normalizedSuit] : null;

  // Face-density resolved styles (Card Front Design domain).
  const face = resolveCardFrontStyle(
    cardFrontDesign,
    tier,
    deckFaceMode,
    effectiveCardWidthPx,
    effectiveCardHeightPx,
  );

  // For 4-color deck: colored background with white text, no suit symbol
  // For 2-color deck: white background with red/black text and suit symbol
  const getCardFaceStyle = () => {
    if (isFourColor && fourColorConfig) {
      return {
        backgroundColor: fourColorConfig.bg,
        textColor: 'text-white',
      };
    }
    return {
      backgroundColor: 'white',
      textColor: normalizedSuit && (normalizedSuit === '♥' || normalizedSuit === '♦') ? 'text-red-600' : 'text-black',
    };
  };

  const cardFaceStyle = getCardFaceStyle();

  // If hidden or no card, show CANONICAL card back.
  if (isHidden || (!!jokerFace && !!card) || ((!resolvedFace || !card) && !isResolvedJoker(jokerFace))) {
    return (
      <div className={`${sizeClasses.container} ${className}`} style={style} data-playing-card-hidden="1">
        <CanonicalCardBack
          widthPx={40}
          heightPx={60}
          variant="raised"
          radiusPx={4}
          style={{ width: '100%', height: '100%' }}
        />

      </div>
    );
  }

  if (isResolvedJoker(jokerFace)) {
    return <Card data-playing-card-root="" data-card-id={physicalId} data-playing-card-face={showFront ? '' : undefined}
      className={`${sizeClasses.container} relative overflow-hidden ${ACTIVE_HAND_SHELL_BASE_CLASS} ${className}`}
      style={{ ...style, fontSize: effectiveCardWidthPx * .4 }}>
      {showFront ? <JokerCardFace /> : <CanonicalCardBack widthPx={40} heightPx={60} style={{width:'100%',height:'100%'}} />}
      {showFront && highlightOverlay}
    </Card>;
  }

  let illustratedFace: React.ReactNode = null;
  if (frontStyle === 'arcade-classic') {
    illustratedFace = <ArcadeClassicFace rank={card.rank} suit={normalizedSuit!} layout={classicLayout}/>;
  } else if (frontStyle === 'megatouch') {
    illustratedFace = <span className="absolute inset-0" style={{color:isFourColor?'white':undefined}}>
      <MegatouchCardFace rank={card.rank} suit={normalizedSuit!} tier={tier} showSuit={alwaysShowMegatouchSuit||!isFourColor}/>
    </span>;
  } else if (frontStyle === 'cartoon') {
    illustratedFace = <span className="absolute inset-0" style={{color:isFourColor?'white':undefined}}>
      <CartoonCardFace layout={cartoonLayout} rank={card.rank} suit={normalizedSuit!}/>
    </span>;
  }

  // For flip animation support
  if (isFlipping !== undefined && !showFront) {
    return (
      <div
        data-playing-card-root=""
        data-playing-card-flip=""
        data-card-id={physicalId ?? (card ? `${card.rank}-${card.suit}` : undefined)}
        className={`${sizeClasses.container} relative ${className}`}
        style={{
          transformStyle: 'preserve-3d',
          transition: isFlipping ? 'transform 1.2s ease-in-out' : 'none',
          transform: isFlipping ? 'rotateY(180deg)' : 'rotateY(0deg)',
          ...style,
        }}
      >
        {/* Card Back — CANONICAL renderer */}
        <div
          className="absolute inset-0 w-full h-full"
          style={{
            backfaceVisibility: 'hidden',
            transform: showFront ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
        >
          <CanonicalCardBack
            widthPx={40}
            heightPx={60}
            variant="raised"
            radiusPx={4}
            style={{ width: '100%', height: '100%' }}
          />
        </div>

        {/* Card Front */}
        <Card
          className={`absolute inset-0 w-full h-full flex flex-col items-center justify-center p-0 ${borderColor} shadow-lg ${highlightOuterGlowClass}`}
          style={{
            backgroundColor: cardFaceStyle.backgroundColor,
            backfaceVisibility: 'hidden',
            transform: showFront ? 'rotateY(0deg)' : 'rotateY(-180deg)',
            ...(!isFourColor ? { color: normalizedSuit && (normalizedSuit === '♥' || normalizedSuit === '♦') ? '#dc2626' : '#000000' } : {}),
          }}
        >
          {illustratedFace ?? <><span
            className={isFourColor ? cardFaceStyle.textColor : ''}
            style={face.rankStyle}
          >
            {card.rank}
          </span>
          {face.renderSuit && !isFourColor && face.suitStyle && (
            <span style={face.suitStyle}>{normalizedSuit}</span>
          )}</>}
          {highlightOverlay}
        </Card>
      </div>
    );
  }

  // Standard face-up card
  const textColorStyle = !isFourColor
    ? { color: normalizedSuit && (normalizedSuit === '♥' || normalizedSuit === '♦') ? '#dc2626' : '#000000' }
    : {};

  // Dim treatment is filter-only. NEVER lower ancestor opacity on a
  // card face — overlapping siblings would bleed through and rank/suit
  // from the underlying card would become visible. Grayscale +
  // brightness communicates dimmed/inactive state without alpha.
  const dimStyle = isDimmed ? { filter: 'grayscale(70%) brightness(0.7)' } : {};
  const liftTransform = (isHighlighted || isKicker) ? 'translateY(-25%)' : '';
  const combinedTransform = [liftTransform, style?.transform].filter(Boolean).join(' ') || undefined;

  const wildCardStyles = isWild ? {
    border: '3px solid #fbbf24',
    boxShadow: '0 0 8px 2px rgba(251, 191, 36, 0.6), inset 0 0 4px rgba(251, 191, 36, 0.3)',
  } : {};

  // Face typography is resolved exclusively by the Card Front Design
  // tier. The container always uses justify-center with no padding so
  // the configured rank↔suit gap (marginTop on the suit span) is the
  // SOLE spacing between rank and suit. Any fixed py-* / justify-between
  // would re-introduce a hidden minimum gap.

  return (
    <Card
      data-playing-card-root=""
      data-playing-card-face=""
      data-card-front-style={frontStyle}
      data-card-id={physicalId ?? `${card.rank}-${card.suit}`}
      className={`${sizeClasses.container} relative flex flex-col items-center justify-center p-0 ${activeHandShell ? `${ACTIVE_HAND_SHELL_BASE_CLASS} ${isFourColor && fourColorConfig ? ACTIVE_HAND_SHELL_FOUR_COLOR_CLASS : ACTIVE_HAND_SHELL_TWO_COLOR_CLASS}` : `shadow-xl ${isWild ? '' : borderColor}`} ${highlightOuterGlowClass} ${className} transition-transform duration-200 overflow-hidden`}
      style={{ backgroundColor: cardFaceStyle.backgroundColor, ...textColorStyle, ...dimStyle, ...wildCardStyles, ...style, transform: combinedTransform }}
    >

      {illustratedFace ?? <><span
        className={isFourColor ? cardFaceStyle.textColor : ''}
        style={face.rankStyle}
      >
        {card.rank}
      </span>
      {face.renderSuit && !isFourColor && face.suitStyle && (
        <span style={face.suitStyle}>{normalizedSuit}</span>
      )}</>}
      {highlightOverlay}
    </Card>
  );
};

// Helper to determine size based on card count
export const getCardSize = (cardCount: number): CardSize => {
  if (cardCount >= 7) return 'sm';
  if (cardCount >= 5) return 'md';
  if (cardCount >= 4) return 'lg';
  return 'xl';
};
