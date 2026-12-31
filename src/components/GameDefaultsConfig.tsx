import {DIFFICULTIES,isDifficulty} from '@/lib/charliesChallenge/rules';
import {TriTowersPlaySettings} from '@/components/admin/TriTowersPlaySettings';
import {WORDS_TURN_SECONDS,validWordsTurnSeconds} from '@/lib/ptownWords/timerSettings';
import {GOLF_HOLE_COUNTS,isGolfHoleCount} from '@/lib/golf/matchLength';
import {isQuintzeeRoundSeconds,QUINTZEE_ROUND_SECONDS} from '@/lib/quintzee/defaults';
import {MegaDefaultsConnected} from '@/components/megaCardGolf/MegaDefaultsConnected';
import {canastaConfig,type CanastaMode} from '@/lib/canasta/config';
import {lazy,Suspense} from 'react';
import {GAME_CATALOG,findGame,type Category} from '@/lib/gameCatalog';
import {ASYNC_RULES_GAMES} from '@/lib/gameCatalog/rulesModes';
import {CategoryNavigation} from '@/components/catalog/CategoryNavigation';
import '@/components/catalog/catalog.css';
const FarkleDefaultsEditor=lazy(()=>import('@/components/farkle/FarkleDefaultsEditor').then(m=>({default:m.FarkleDefaultsEditor})));
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { Settings, Bot, DollarSign, Timer, Spade, Dice5, Anchor, Crown, FlaskConical } from 'lucide-react';
import { getHarnessProfiles } from '@/lib/debugHarness/profiles';
import { setHarnessCacheValue } from '@/lib/debugHarness/runtimeCache';
import { useHarnessesMode } from '@/lib/debugHarness/useGlobalDebugMode';



interface GameDefaults {
  darts_meter_speed?: number;
  frolf_difficulty?: string;
  chess_timer_enabled?: boolean;
  chess_turn_seconds?: number;
  charlie_math_difficulty?:string;
  charlie_gameplay_difficulty?:string;
  backgammon_bot_difficulty?: 'easy' | 'medium' | 'expert';
  chess_bot_difficulty?: 'easy' | 'medium' | 'expert';
  quintzee_theme?: 'classic'|'modern';
  crib_lab_round_seconds?: number;
  quintzee_round_seconds?: number;
  canasta_mode?:CanastaMode;
  golf_holes?: number;
  golf_scoring_delay_ms?: number;
  golf_results_duration_ms?: number;
  id: string;
  game_type: string;
  chucky_selection_seconds?:number;
  chucky_max_folds?:number;
  chucky_max_cracks?:number;
  decision_timer_seconds: number;
  words_timer_enabled?: boolean;
  words_turn_seconds?: number;
  chucky_second_to_last_delay_seconds: number;
  chucky_last_card_delay_seconds: number;
  holm_after_tabled_delay_ms: number;
  holm_pre_chucky_delay_ms: number;
  holm_multi_showdown_delay_ms: number;
  holm_rabbit_hunt_post_reveal_delay_ms: number;
  three_five_seven_showdown_delay_ms: number;
  bot_fold_probability: number;
  bot_decision_delay_seconds: number;
  bot_use_hand_strength: boolean;
  ante_amount: number;
  rollover_amount: number;
  pot_max_enabled: boolean;
  pot_max_value: number;
  chucky_cards: number;
  leg_value: number;
  legs_to_win: number;
  pussy_tax_enabled: boolean;
  pussy_tax_value: number;
  rabbit_hunt: boolean;
  reveal_at_showdown: boolean;
  // Cribbage-specific
  points_to_win?: number;
  skunk_enabled?: boolean;
  skunk_threshold?: number;
  double_skunk_enabled?: boolean;
  double_skunk_threshold?: number;
  // Debug Harness — permanent QA selector. 'none' = no-op runtime.
  debug_harness?: string;
}

interface GameDefaultsConfigProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface SessionDealerDrawTieHarnessStatus {
  outcome?: string;
  armed?: boolean;
  expiresAt?: string | null;
  consumedAt?: string | null;
  consumedGameId?: string | null;
}

const chuckySettings=[
  ['decision_timer_seconds','Fold / Stay timer (seconds)',5,60],
  ['chucky_selection_seconds','Chucky selection timer (seconds)',5,60],
  ['chucky_max_folds','Folds per round',1,7],
  ['chucky_max_cracks','Cracks per round',1,7],
] as const;
export function GameDefaultsConfig({ open, onOpenChange }: GameDefaultsConfigProps) {
  const { enabled: harnessesModeEnabled, loading: harnessesModeLoading, toggle: toggleHarnessesMode } = useHarnessesMode();
  const editedGames=useRef(new Set<string>());
  const [defaults, setDefaults] = useState<GameDefaults[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedGameType, setSelectedGameType] = useState<string>('holm');
  const [farkleVisited,setFarkleVisited]=useState(false);
  useEffect(()=>{if(!open)setFarkleVisited(false);else if(selectedGameType==='farkle')setFarkleVisited(true);},[open,selectedGameType]);
  const [dealerDrawTieHarness, setDealerDrawTieHarness] = useState<SessionDealerDrawTieHarnessStatus>({ armed: false });
  const [dealerDrawTieHarnessLoading, setDealerDrawTieHarnessLoading] = useState(false);

  useEffect(() => {
    if (open) {
      fetchDefaults();
      void fetchDealerDrawTieHarness();
    }
  }, [open]);

  const fetchDealerDrawTieHarness = async () => {
    const { data, error } = await supabase.rpc(
      'get_session_dealer_draw_tie_harness' as any,
    );
    if (error) {
      console.error('Failed to read session dealer-draw tie harness:', error);
      return;
    }
    setDealerDrawTieHarness((data ?? { armed: false }) as SessionDealerDrawTieHarnessStatus);
  };

  const armDealerDrawTieHarness = async () => {
    setDealerDrawTieHarnessLoading(true);
    try {
      const { data, error } = await supabase.rpc(
        'arm_session_dealer_draw_tie_harness' as any,
        { p_ttl_seconds: 600 } as any,
      );
      if (error) throw error;
      const result = (data ?? {}) as SessionDealerDrawTieHarnessStatus;
      if (result.outcome !== 'armed') {
        throw new Error(result.outcome ?? 'arm_failed');
      }
      setDealerDrawTieHarness(result);
      toast.success('Your next session dealer draw will tie once');
    } catch (error) {
      console.error('Failed to arm session dealer-draw tie harness:', error);
      toast.error('Failed to arm the tied dealer draw');
    } finally {
      setDealerDrawTieHarnessLoading(false);
    }
  };

  const cancelDealerDrawTieHarness = async () => {
    setDealerDrawTieHarnessLoading(true);
    try {
      const { data, error } = await supabase.rpc(
        'cancel_session_dealer_draw_tie_harness' as any,
      );
      if (error) throw error;
      const result = (data ?? {}) as SessionDealerDrawTieHarnessStatus;
      if (result.outcome !== 'cancelled') {
        throw new Error(result.outcome ?? 'cancel_failed');
      }
      setDealerDrawTieHarness(result);
      toast.success('Tied dealer draw cancelled');
    } catch (error) {
      console.error('Failed to cancel session dealer-draw tie harness:', error);
      toast.error('Failed to cancel the tied dealer draw');
    } finally {
      setDealerDrawTieHarnessLoading(false);
    }
  };

  const fetchDefaults = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('game_defaults')
      .select('*')
      .order('game_type');

    if (error) {
      console.error('Error fetching defaults:', error);
      toast.error('Failed to load defaults');
    } else {
      editedGames.current.clear();
      setDefaults(data || []);
    }
    setLoading(false);
  };

  const updateDefault = (gameType: string, field: keyof GameDefaults, value: number | boolean | string) => {
    editedGames.current.add(gameType);
    setDefaults(prev =>
      prev.map(d =>
        d.game_type === gameType ? { ...d, [field]: value } : d
      )
    );
  };

  const validateAndSave = async () => {
    // Validate all numeric fields before saving
    const validationErrors: string[] = [];

    const soloTimers = ['chucky-showdown','crib-lab','charlies-challenge','backgammon','darts','frolf'];
    const rowsToSave = defaults.filter(d => editedGames.current.has(d.game_type) ||
      (soloTimers.includes(selectedGameType) ? d.game_type===selectedGameType : !soloTimers.includes(d.game_type)));
    for (const defaultConfig of rowsToSave) {
      const gameType = defaultConfig.game_type;
      if(gameType==='frolf'){
        if(!['easy','medium','hard'].includes(defaultConfig.frolf_difficulty??''))validationErrors.push('Choose a Frolf difficulty.');
        continue;
      }
      if(gameType==='charlies-challenge'){if(!isDifficulty(defaultConfig.charlie_math_difficulty)||!isDifficulty(defaultConfig.charlie_gameplay_difficulty))validationErrors.push('Charlie: choose both difficulty levels.');continue;}
      // Originals share these defaults with multiplayer; their timing-only
      // branches below must not bypass validation of the visible stake field.
      const ante = Number(defaultConfig.ante_amount);
      if (!Number.isFinite(ante) || ante < 1) {
        validationErrors.push(`${gameType}: Ante must be at least $1`);
      }
      if(gameType==='darts'){
        const speed=Number(defaultConfig.darts_meter_speed??100);
        if(!Number.isInteger(speed)||speed<50||speed>200)validationErrors.push('Bullseye meter speed must be a whole percentage from 50 to 200.');
        continue;
      }
      if(gameType==='ptown-words'){
        if(!validWordsTurnSeconds(Number(defaultConfig.words_turn_seconds??300)))validationErrors.push('Words turn duration must be a whole number from 30 to 3600 seconds.');
        continue;
      }
      if(gameType==='backgammon'){
        if(!Number.isInteger(ante)||ante>9999)validationErrors.push('Backgammon stakes must be whole numbers from $1 to $9,999.');
        continue;
      }
      if(gameType==='chess'){
        if(!Number.isInteger(Number(defaultConfig.chess_turn_seconds??300))||Number(defaultConfig.chess_turn_seconds??300)<30||Number(defaultConfig.chess_turn_seconds??300)>3600)validationErrors.push('Chess turn duration must be a whole number from 30 to 3600 seconds.');
        continue;
      }
      if(gameType==='chucky-showdown'){
        const seconds=Number(defaultConfig.decision_timer_seconds);
        if(!Number.isInteger(seconds)||seconds<5||seconds>60)validationErrors.push('Chucky Showdown needs a whole number from 5 to 60 seconds.');
        for(const [field,label,min,max] of chuckySettings.slice(1)){
          const value=Number(defaultConfig[field]??(min===5?30:3));
          if(!Number.isInteger(value)||value<min||value>max)validationErrors.push(label+' must be a whole number from '+min+' to '+max+'.');
        }
        continue;
      }
      if(gameType==='crib-lab'){
        const seconds=Number(defaultConfig.crib_lab_round_seconds);
        if(!Number.isInteger(seconds)||seconds<60||seconds>600)validationErrors.push('Crib Lab round duration must be a whole number from 60 to 600 seconds.');
        continue;
      }
      if(gameType==='quintzee'&&!isQuintzeeRoundSeconds(Number(defaultConfig.quintzee_round_seconds??QUINTZEE_ROUND_SECONDS.initial)))validationErrors.push('Quintzee: Round duration must be a whole number from 60-600 seconds');

      // Decision timer: 5-60 seconds
      const timer = Number(defaultConfig.decision_timer_seconds);
      if (gameType === 'canasta') {
        try { canastaConfig({canasta_mode:defaultConfig.canasta_mode??'beginner',decision_timer_seconds:timer}); } catch { validationErrors.push('Canasta: choose Beginner/Expert and a whole-number Expert timer from 30–300 seconds'); }
      } else if (isNaN(timer) || timer < 5 || timer > 60) {
        validationErrors.push(`${gameType}: Decision timer must be 5-60 seconds`);
      }

      // Pot max: minimum 1, no max
      if (defaultConfig.pot_max_enabled) {
        const potMax = Number(defaultConfig.pot_max_value);
        if (isNaN(potMax) || potMax < 1) {
          validationErrors.push(`${gameType}: Pot max must be at least $1`);
        }
      }

      // Pussy tax: minimum 1, no max
      if (defaultConfig.pussy_tax_enabled) {
        const pussyTax = Number(defaultConfig.pussy_tax_value);
        if (isNaN(pussyTax) || pussyTax < 1) {
          validationErrors.push(`${gameType}: Pussy tax must be at least $1`);
        }
      }

      // Bot delay: 0.1-10
      const botDelay = Number(defaultConfig.bot_decision_delay_seconds);
      if (isNaN(botDelay) || botDelay < 0.1 || botDelay > 10) {
        validationErrors.push(`${gameType}: Bot delay must be 0.1-10 seconds`);
      }

      if(gameType==='six-card-golf'&&!isGolfHoleCount(Number(defaultConfig.golf_holes??9)))validationErrors.push('Match length: choose 3, 6, 9 or 18 holes');
      if(gameType==='six-card-golf')for(const [label,value,min,max] of [['Scoring Delay',defaultConfig.golf_scoring_delay_ms??1200,200,5000],['Hole Results Duration',defaultConfig.golf_results_duration_ms??5000,1000,30000]] as const){if(!Number.isInteger(Number(value))||Number(value)<min||Number(value)>max)validationErrors.push(label+': enter whole milliseconds from '+min+' to '+max);}
      // Game-specific validations
      if (gameType === 'holm') {
        const chucky2nd = Number(defaultConfig.chucky_second_to_last_delay_seconds);
        if (isNaN(chucky2nd) || chucky2nd < 0.5 || chucky2nd > 10) {
          validationErrors.push(`Holm: Chucky 2nd-to-last delay must be 0.5-10 seconds`);
        }

        const chuckyLast = Number(defaultConfig.chucky_last_card_delay_seconds);
        if (isNaN(chuckyLast) || chuckyLast < 0.5 || chuckyLast > 10) {
          validationErrors.push(`Holm: Chucky last card delay must be 0.5-10 seconds`);
        }

        const afterTabledDelay = Number(defaultConfig.holm_after_tabled_delay_ms);
        if (!Number.isInteger(afterTabledDelay) || afterTabledDelay < 0 || afterTabledDelay > 10000) {
          validationErrors.push(`Holm: After tabled cards delay must be a whole number from 0-10000 ms`);
        }

        const preChuckyDelay = Number(defaultConfig.holm_pre_chucky_delay_ms);
        if (!Number.isInteger(preChuckyDelay) || preChuckyDelay < 0 || preChuckyDelay > 10000) {
          validationErrors.push(`Holm: Pre-Chucky delay must be a whole number from 0-10000 ms`);
        }

        const multiShowdownDelay = Number(defaultConfig.holm_multi_showdown_delay_ms);
        if (!Number.isInteger(multiShowdownDelay) || multiShowdownDelay < 0 || multiShowdownDelay > 10000) {
          validationErrors.push(`Holm: Multi-player showdown delay must be a whole number from 0-10000 ms`);
        }

        const rabbitHuntPostRevealDelay = Number(defaultConfig.holm_rabbit_hunt_post_reveal_delay_ms);
        if (!Number.isInteger(rabbitHuntPostRevealDelay) || rabbitHuntPostRevealDelay < 0 || rabbitHuntPostRevealDelay > 10000) {
          validationErrors.push(`Holm: Rabbit Hunt post-reveal delay must be a whole number from 0-10000 ms`);
        }

        const chuckyCards = Number(defaultConfig.chucky_cards);
        if (isNaN(chuckyCards) || chuckyCards < 1 || chuckyCards > 7) {
          validationErrors.push(`Holm: Chucky cards must be 1-7`);
        }
      }

      if (gameType === '3-5-7') {
        const rollover = Number(defaultConfig.rollover_amount);
        if (isNaN(rollover) || rollover < 1) {
          validationErrors.push(`3-5-7: Rollover must be at least $1`);
        }

        const legValue = Number(defaultConfig.leg_value);
        if (isNaN(legValue) || legValue < 1) {
          validationErrors.push(`3-5-7: Leg value must be at least $1`);
        }

        const legsToWin = Number(defaultConfig.legs_to_win);
        if (isNaN(legsToWin) || legsToWin < 1 || legsToWin > 10) {
          validationErrors.push(`3-5-7: Legs to win must be 1-10`);
        }

        const showdownDelay = Number(defaultConfig.three_five_seven_showdown_delay_ms);
        if (!Number.isInteger(showdownDelay) || showdownDelay < 0 || showdownDelay > 10000) {
          validationErrors.push(`3-5-7: Secret Reveal reading delay must be a whole number from 0-10000 ms`);
        }
      }

      // Cribbage validations
      if (gameType === 'cribbage') {
        const pointsToWin = Number(defaultConfig.points_to_win);
        if (isNaN(pointsToWin) || pointsToWin < 31 || pointsToWin > 200) {
          validationErrors.push(`Cribbage: Points to win must be 31-200`);
        }

        if (defaultConfig.skunk_enabled) {
          const skunkThreshold = Number(defaultConfig.skunk_threshold);
          if (isNaN(skunkThreshold) || skunkThreshold < 1 || skunkThreshold >= pointsToWin) {
            validationErrors.push(`Cribbage: Skunk threshold must be between 1 and points to win`);
          }
        }

        if (defaultConfig.double_skunk_enabled) {
          const doubleSkunkThreshold = Number(defaultConfig.double_skunk_threshold);
          const skunkThreshold = Number(defaultConfig.skunk_threshold);
          if (isNaN(doubleSkunkThreshold) || doubleSkunkThreshold < 1 || doubleSkunkThreshold >= skunkThreshold) {
            validationErrors.push(`Cribbage: Double skunk threshold must be between 1 and skunk threshold`);
          }
        }
      }
    }

    if (validationErrors.length > 0) {
      toast.error(validationErrors[0]);
      return;
    }

    // Convert string values to numbers before saving
    const normalizedDefaults = rowsToSave.map(d => ({
      ...d,
      decision_timer_seconds: Number(d.decision_timer_seconds),
      ante_amount: Number(d.ante_amount),
      rollover_amount: Number(d.rollover_amount ?? 1),
      pot_max_value: Number(d.pot_max_value),
      pussy_tax_value: Number(d.pussy_tax_value),
      bot_decision_delay_seconds: Number(d.bot_decision_delay_seconds),
      chucky_second_to_last_delay_seconds: Number(d.chucky_second_to_last_delay_seconds),
      chucky_last_card_delay_seconds: Number(d.chucky_last_card_delay_seconds),
      holm_after_tabled_delay_ms: Number(d.holm_after_tabled_delay_ms),
      holm_pre_chucky_delay_ms: Number(d.holm_pre_chucky_delay_ms),
      holm_multi_showdown_delay_ms: Number(d.holm_multi_showdown_delay_ms),
      holm_rabbit_hunt_post_reveal_delay_ms: Number(d.holm_rabbit_hunt_post_reveal_delay_ms),
      three_five_seven_showdown_delay_ms: Number(d.three_five_seven_showdown_delay_ms),
      chucky_cards: Number(d.chucky_cards),
      leg_value: Number(d.leg_value),
      legs_to_win: Number(d.legs_to_win),
      points_to_win: Number(d.points_to_win ?? 121),
      skunk_threshold: Number(d.skunk_threshold ?? 91),
      double_skunk_threshold: Number(d.double_skunk_threshold ?? 61),
      per_point_value: Number((d as any).per_point_value ?? 0),
      gin_bonus: Number((d as any).gin_bonus ?? 0),
      undercut_bonus: Number((d as any).undercut_bonus ?? 0),
    }));

    setSaving(true);
    try {
      for (const defaultConfig of normalizedDefaults) {
        if(defaultConfig.game_type==='frolf'){
          const {error}=await supabase.from('game_defaults').update({frolf_difficulty:defaultConfig.frolf_difficulty})
            .eq('game_type','frolf').select('id').single();
          if(error)throw error;
          continue;
        }
        if(defaultConfig.game_type==='darts'){
          const {error}=await supabase.from('game_defaults').update({
            ante_amount:defaultConfig.ante_amount,darts_meter_speed:Number(defaultConfig.darts_meter_speed??100),
          }).eq('game_type','darts').select('id').single();
          if(error)throw error;
          continue;
        }
        if(defaultConfig.game_type==='charlies-challenge'){
          const {error}=await supabase.from('game_defaults').update({charlie_math_difficulty:defaultConfig.charlie_math_difficulty,charlie_gameplay_difficulty:defaultConfig.charlie_gameplay_difficulty}).eq('game_type','charlies-challenge').select('id').single();
          if(error)throw error;continue;
        }
        if(defaultConfig.game_type==='ptown-words'){
          const {error}=await supabase.from('game_defaults').update({ante_amount:defaultConfig.ante_amount,words_timer_enabled:defaultConfig.words_timer_enabled??true,words_turn_seconds:Number(defaultConfig.words_turn_seconds??300)}).eq('game_type','ptown-words');
          if(error)throw error;
          continue;
        }
        if(defaultConfig.game_type==='backgammon'){
          const {error}=await supabase.from('game_defaults').update({
            ante_amount:defaultConfig.ante_amount,
            backgammon_bot_difficulty:defaultConfig.backgammon_bot_difficulty??'medium',
          }).eq('game_type','backgammon').select('id').single();
          if(error)throw error;
          continue;
        }
        if(defaultConfig.game_type==='chess'){
          const {error}=await supabase.from('game_defaults').update({ante_amount:defaultConfig.ante_amount,chess_bot_difficulty:defaultConfig.chess_bot_difficulty??'medium',chess_timer_enabled:defaultConfig.chess_timer_enabled??false,chess_turn_seconds:Number(defaultConfig.chess_turn_seconds??300)}).eq('game_type','chess').select('id').single();
          if(error)throw error;
          continue;
        }
        if(defaultConfig.game_type==='chucky-showdown'){
          const {error}=await supabase.from('game_defaults').update({ante_amount:defaultConfig.ante_amount,decision_timer_seconds:defaultConfig.decision_timer_seconds,chucky_selection_seconds:Number(defaultConfig.chucky_selection_seconds??30),chucky_max_folds:Number(defaultConfig.chucky_max_folds??3),chucky_max_cracks:Number(defaultConfig.chucky_max_cracks??3)}).eq('game_type','chucky-showdown');
          if(error)throw error;
          continue;
        }
        if(defaultConfig.game_type==='crib-lab'){
          const {error}=await supabase.from('game_defaults').update({ante_amount:defaultConfig.ante_amount,crib_lab_round_seconds:Number(defaultConfig.crib_lab_round_seconds)}).eq('game_type','crib-lab');
          if(error)throw error;
          continue;
        }
        const { error } = await supabase
          .from('game_defaults')
          .update({
            ...(defaultConfig.game_type==='six-card-golf'?{golf_holes:Number(defaultConfig.golf_holes??9),golf_scoring_delay_ms:Number(defaultConfig.golf_scoring_delay_ms??1200),golf_results_duration_ms:Number(defaultConfig.golf_results_duration_ms??5000)}:{}),
            decision_timer_seconds: defaultConfig.decision_timer_seconds,
            ...(defaultConfig.game_type==='quintzee'?{quintzee_theme:defaultConfig.quintzee_theme??'classic',quintzee_round_seconds:Number(defaultConfig.quintzee_round_seconds??QUINTZEE_ROUND_SECONDS.initial)}:{}),
            ...(defaultConfig.game_type==='canasta'?{canasta_mode:defaultConfig.canasta_mode??'beginner'}:{}),
            ...(defaultConfig.game_type==='chess'?{chess_bot_difficulty:defaultConfig.chess_bot_difficulty??'medium'}:{}),
            chucky_second_to_last_delay_seconds: defaultConfig.chucky_second_to_last_delay_seconds,
            chucky_last_card_delay_seconds: defaultConfig.chucky_last_card_delay_seconds,
            holm_after_tabled_delay_ms: defaultConfig.holm_after_tabled_delay_ms,
            holm_pre_chucky_delay_ms: defaultConfig.holm_pre_chucky_delay_ms,
            holm_multi_showdown_delay_ms: defaultConfig.holm_multi_showdown_delay_ms,
            holm_rabbit_hunt_post_reveal_delay_ms: defaultConfig.holm_rabbit_hunt_post_reveal_delay_ms,
            three_five_seven_showdown_delay_ms: defaultConfig.three_five_seven_showdown_delay_ms,
            bot_fold_probability: defaultConfig.bot_fold_probability,
            bot_decision_delay_seconds: defaultConfig.bot_decision_delay_seconds,
            bot_use_hand_strength: defaultConfig.bot_use_hand_strength,
            ante_amount: defaultConfig.ante_amount,
            rollover_amount: defaultConfig.rollover_amount,
            pot_max_enabled: defaultConfig.pot_max_enabled,
            pot_max_value: defaultConfig.pot_max_value,
            chucky_cards: defaultConfig.chucky_cards,
            leg_value: defaultConfig.leg_value,
            legs_to_win: defaultConfig.legs_to_win,
            pussy_tax_enabled: defaultConfig.pussy_tax_enabled,
            pussy_tax_value: defaultConfig.pussy_tax_value,
            rabbit_hunt: defaultConfig.rabbit_hunt,
            reveal_at_showdown: defaultConfig.reveal_at_showdown,
            points_to_win: defaultConfig.points_to_win,
            skunk_enabled: defaultConfig.skunk_enabled,
            skunk_threshold: defaultConfig.skunk_threshold,
            double_skunk_enabled: defaultConfig.double_skunk_enabled,
            double_skunk_threshold: defaultConfig.double_skunk_threshold,
            per_point_value: defaultConfig.per_point_value,
            gin_bonus: defaultConfig.gin_bonus,
            undercut_bonus: defaultConfig.undercut_bonus,
            debug_harness: defaultConfig.debug_harness ?? 'none',
          })
          .eq('game_type', defaultConfig.game_type);

        if (error) throw error;

        // Reconcile the in-tab harness cache immediately on the
        // initiating client. Realtime echo (now that game_defaults
        // is in supabase_realtime) handles every other connected tab.
        setHarnessCacheValue(
          defaultConfig.game_type,
          defaultConfig.debug_harness ?? 'none',
        );
      }
      toast.success('Defaults saved successfully');
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving defaults:', error);
      toast.error('Failed to save defaults');
    }
    setSaving(false);
  };

  const getDefaultByType = (gameType: string) =>
    defaults.find(d => d.game_type === gameType);

  const renderGameSettings = (gameType: string, options: { includeAnte?: boolean } = {}) => {
    const gameDefaults = getDefaultByType(gameType);
    if (!gameDefaults) return null;

    // Cribbage doesn't use pot/pussy tax
    if (gameType === 'cribbage') return null;

    return (
      <div className="space-y-4 pt-4 border-t border-border">
        <div className="flex items-center gap-2 text-sm font-medium">
          <DollarSign className="h-4 w-4" />
          Game Settings
        </div>

        <div className="space-y-3">
          {options.includeAnte !== false && (
            <div className="space-y-2">
              <Label htmlFor={`${gameType}-ante`}>Ante Amount ($)</Label>
              <Input
                id={`${gameType}-ante`}
                type="text"
                inputMode="numeric"
                value={gameDefaults.ante_amount}
                onChange={(e) => updateDefault(gameType, 'ante_amount', e.target.value)}
              />
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Pot Max Enabled</Label>
              <p className="text-xs text-muted-foreground">Limit pot matching</p>
            </div>
            <Switch
              checked={gameDefaults.pot_max_enabled}
              onCheckedChange={(checked) => updateDefault(gameType, 'pot_max_enabled', checked)}
            />
          </div>

          {gameDefaults.pot_max_enabled && (
            <div className="space-y-2">
              <Label htmlFor={`${gameType}-pot-max`}>Pot Max Value ($)</Label>
              <Input
                id={`${gameType}-pot-max`}
                type="text"
                inputMode="numeric"
                value={gameDefaults.pot_max_value}
                onChange={(e) => updateDefault(gameType, 'pot_max_value', e.target.value)}
              />
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Pussy Tax Enabled</Label>
              <p className="text-xs text-muted-foreground">Fee for folding</p>
            </div>
            <Switch
              checked={gameDefaults.pussy_tax_enabled}
              onCheckedChange={(checked) => updateDefault(gameType, 'pussy_tax_enabled', checked)}
            />
          </div>

          {gameDefaults.pussy_tax_enabled && (
            <div className="space-y-2">
              <Label htmlFor={`${gameType}-pussy-tax`}>Pussy Tax Value ($)</Label>
              <Input
                id={`${gameType}-pussy-tax`}
                type="text"
                inputMode="numeric"
                value={gameDefaults.pussy_tax_value}
                onChange={(e) => updateDefault(gameType, 'pussy_tax_value', e.target.value)}
              />
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderBotSettings = (gameType: string) => {
    const gameDefaults = getDefaultByType(gameType);
    if (!gameDefaults) return null;

    return (
      <div className="space-y-4 pt-4 border-t border-border">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Bot className="h-4 w-4" />
          Bot Behavior
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Use Hand Strength Logic</Label>
              <p className="text-xs text-muted-foreground">Bots decide based on hand quality</p>
            </div>
            <Switch
              checked={gameDefaults.bot_use_hand_strength}
              onCheckedChange={(checked) => updateDefault(gameType, 'bot_use_hand_strength', checked)}
            />
          </div>

          {!gameDefaults.bot_use_hand_strength && (
            <div className="space-y-2">
              <div className="flex justify-between">
                <Label htmlFor={`${gameType}-fold-prob`}>Fold Probability</Label>
                <span className="text-sm font-mono">{gameDefaults.bot_fold_probability}%</span>
              </div>
              <Slider
                id={`${gameType}-fold-prob`}
                min={0}
                max={100}
                step={5}
                value={[gameDefaults.bot_fold_probability]}
                onValueChange={([value]) => updateDefault(gameType, 'bot_fold_probability', value)}
              />
              <p className="text-xs text-muted-foreground">Universal fold chance (0% = always stay, 100% = always fold)</p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor={`${gameType}-bot-delay`}>Bot Decision Delay (seconds)</Label>
            <Input
              id={`${gameType}-bot-delay`}
              type="text"
              inputMode="decimal"
              value={gameDefaults.bot_decision_delay_seconds}
              onChange={(e) => updateDefault(gameType, 'bot_decision_delay_seconds', e.target.value)}
            />
            <p className="text-xs text-muted-foreground">How long bots wait before making their decision</p>
          </div>
        </div>
      </div>
    );
  };

  const renderHolmSettings = () => {
    const holmDefaults = getDefaultByType('holm');
    if (!holmDefaults) return <div className="text-muted-foreground text-center py-4">No defaults found for Holm</div>;

    return (
      <>
<details className="catalog-settings-group"><summary>Game Options</summary><div className="space-y-3"><div className="flex items-center gap-2 text-sm font-medium">
          <Timer className="h-4 w-4" />
          Timing Settings
        </div>
<div className="space-y-4 pt-4 border-t border-border">
          <div className="flex items-center gap-2 text-sm font-medium">
            Chucky Settings
          </div>
          <div className="space-y-2">
            <Label htmlFor="holm-chucky-cards">Chucky Cards</Label>
            <Input
              id="holm-chucky-cards"
              type="text"
              inputMode="numeric"
              value={holmDefaults.chucky_cards}
              onChange={(e) => updateDefault('holm', 'chucky_cards', e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Number of cards Chucky receives</p>
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Rabbit Hunt</Label>
              <p className="text-xs text-muted-foreground">Show hidden cards when everyone folds</p>
            </div>
            <Switch
              checked={holmDefaults.rabbit_hunt ?? false}
              onCheckedChange={(checked) => updateDefault('holm', 'rabbit_hunt', checked)}
            />
          </div>
        </div>
{renderGameSettings('holm', { includeAnte: false })}</div></details>
<details className="catalog-settings-group"><summary>Timing</summary><div className="space-y-3"><div className="space-y-2">
          <Label htmlFor="holm-timer">Decision Timer (seconds)</Label>
          <Input
            id="holm-timer"
            type="text"
            inputMode="numeric"
            value={holmDefaults.decision_timer_seconds}
            onChange={(e) => updateDefault('holm', 'decision_timer_seconds', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Time each player has to make a stay/fold decision</p>
        </div>
<div className="space-y-2">
          <Label htmlFor="holm-second-last">Chucky 2nd-to-Last Card Delay (seconds)</Label>
          <Input
            id="holm-second-last"
            type="text"
            inputMode="decimal"
            value={holmDefaults.chucky_second_to_last_delay_seconds}
            onChange={(e) => updateDefault('holm', 'chucky_second_to_last_delay_seconds', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Delay before revealing Chucky's 2nd-to-last card</p>
        </div>
<div className="space-y-2">
          <Label htmlFor="holm-last">Chucky Last Card Delay (seconds)</Label>
          <Input
            id="holm-last"
            type="text"
            inputMode="decimal"
            value={holmDefaults.chucky_last_card_delay_seconds}
            onChange={(e) => updateDefault('holm', 'chucky_last_card_delay_seconds', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Delay before revealing Chucky's final card</p>
        </div>
<div className="space-y-2">
          <Label htmlFor="holm-after-tabled-delay">After Tabled Cards Delay (ms)</Label>
          <Input
            id="holm-after-tabled-delay"
            type="text"
            inputMode="numeric"
            value={holmDefaults.holm_after_tabled_delay_ms}
            onChange={(e) => updateDefault('holm', 'holm_after_tabled_delay_ms', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Pause after solo tabled cards land before community cards 3 and 4 begin to flip</p>
        </div>
<div className="space-y-2">
          <Label htmlFor="holm-pre-chucky-delay">Pre-Chucky Delay (ms)</Label>
          <Input
            id="holm-pre-chucky-delay"
            type="text"
            inputMode="numeric"
            value={holmDefaults.holm_pre_chucky_delay_ms}
            onChange={(e) => updateDefault('holm', 'holm_pre_chucky_delay_ms', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Time the solo player hand announcement remains visible before Chucky appears</p>
        </div>
<div className="space-y-2">
          <Label htmlFor="holm-multi-showdown-delay">Multi-player Showdown Delay (ms)</Label>
          <Input
            id="holm-multi-showdown-delay"
            type="text"
            inputMode="numeric"
            value={holmDefaults.holm_multi_showdown_delay_ms}
            onChange={(e) => updateDefault('holm', 'holm_multi_showdown_delay_ms', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Reading time after players expose their hands before community cards 3 and 4 begin to flip</p>
        </div>
<div className="space-y-2">
          <Label htmlFor="holm-rabbit-hunt-post-reveal-delay">Rabbit Hunt Post-Reveal Delay (ms)</Label>
          <Input
            id="holm-rabbit-hunt-post-reveal-delay"
            type="text"
            inputMode="numeric"
            value={holmDefaults.holm_rabbit_hunt_post_reveal_delay_ms}
            onChange={(e) => updateDefault('holm', 'holm_rabbit_hunt_post_reveal_delay_ms', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Pause after the final Rabbit Hunt card lands before the next hand</p>
        </div></div></details>
<details className="catalog-settings-group"><summary>Bots</summary><div className="space-y-3">{renderBotSettings('holm')}</div></details>
</>
    );
  };

  const render357Settings = () => {
    const defaults357 = getDefaultByType('3-5-7');
    if (!defaults357) return <div className="text-muted-foreground text-center py-4">No defaults found for 3-5-7</div>;

    return (
      <>
<details className="catalog-settings-group"><summary>Game Options</summary><div className="space-y-3"><div className="flex items-center gap-2 text-sm font-medium">
          <Timer className="h-4 w-4" />
          Timing Settings
        </div>
<div className="grid grid-cols-2 gap-2 pt-4 border-t border-border">

          <div className="space-y-2">
            <Label htmlFor="357-leg-value">Leg Value ($)</Label>
            <Input
              id="357-leg-value"
              type="text"
              inputMode="numeric"
              value={defaults357.leg_value}
              onChange={(e) => updateDefault('3-5-7', 'leg_value', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="357-rollover">Rollover ($)</Label>
            <Input
              id="357-rollover"
              type="text"
              inputMode="numeric"
              value={defaults357.rollover_amount}
              onChange={(e) => updateDefault('3-5-7', 'rollover_amount', e.target.value)}
            />
          </div>
        </div>
{renderGameSettings('3-5-7', { includeAnte: false })}</div></details>
<details className="catalog-settings-group"><summary>Timing</summary><div className="space-y-3"><div className="space-y-2">
          <Label htmlFor="357-timer">Decision Timer (seconds)</Label>
          <Input
            id="357-timer"
            type="text"
            inputMode="numeric"
            value={defaults357.decision_timer_seconds}
            onChange={(e) => updateDefault('3-5-7', 'decision_timer_seconds', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Time players have to make stay/drop decisions</p>
        </div>
<div className="space-y-4 pt-4 border-t border-border">
          <div className="flex items-center gap-2 text-sm font-medium">
            Legs Settings
          </div>
          <div className="space-y-2">
            <Label htmlFor="357-legs-to-win">Legs to Win</Label>
            <Input
              id="357-legs-to-win"
              type="text"
              inputMode="numeric"
              value={defaults357.legs_to_win}
              onChange={(e) => updateDefault('3-5-7', 'legs_to_win', e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Number of legs required to win</p>
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Secret Reveal at Showdown</Label>
              <p className="text-xs text-muted-foreground">In rounds 1-2, players who stay can see each other's cards</p>
            </div>
            <Switch
              checked={defaults357.reveal_at_showdown ?? false}
              onCheckedChange={(checked) => updateDefault('3-5-7', 'reveal_at_showdown', checked)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="357-showdown-delay">Secret Reveal Reading Delay (ms)</Label>
            <Input
              id="357-showdown-delay"
              type="text"
              inputMode="numeric"
              value={defaults357.three_five_seven_showdown_delay_ms}
              onChange={(e) => updateDefault('3-5-7', 'three_five_seven_showdown_delay_ms', e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Applied after opponent cards reveal; Secret Reveal off remains immediate</p>
          </div>
        </div></div></details>
<details className="catalog-settings-group"><summary>Bots</summary><div className="space-y-3">{renderBotSettings('3-5-7')}</div></details>
</>
    );
  };

  const renderCribbageSettings = () => {
    const cribbageDefaults = getDefaultByType('cribbage');
    if (!cribbageDefaults) return <div className="text-muted-foreground text-center py-4">No defaults found for Cribbage</div>;

    return (
      <>
<details className="catalog-settings-group"><summary>Game Options</summary><div className="space-y-3"><div className="flex items-center gap-2 text-sm font-medium">
          <Crown className="h-4 w-4" />
          Game Rules
        </div>
<div className="space-y-2">
          <Label htmlFor="cribbage-points">Points to Win</Label>
          <Input
            id="cribbage-points"
            type="text"
            inputMode="numeric"
            value={cribbageDefaults.points_to_win ?? 121}
            onChange={(e) => updateDefault('cribbage', 'points_to_win', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Standard game is 121, short game is 61</p>
        </div>
<div className="space-y-4 pt-4 border-t border-border">
          <div className="flex items-center gap-2 text-sm font-medium">
            Skunk Rules
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Skunk Enabled</Label>
              <p className="text-xs text-muted-foreground">2x payout if loser below threshold</p>
            </div>
            <Switch
              checked={cribbageDefaults.skunk_enabled ?? true}
              onCheckedChange={(checked) => updateDefault('cribbage', 'skunk_enabled', checked)}
            />
          </div>

          {cribbageDefaults.skunk_enabled && (
            <div className="space-y-2">
              <Label htmlFor="cribbage-skunk-threshold">Skunk Threshold</Label>
              <Input
                id="cribbage-skunk-threshold"
                type="text"
                inputMode="numeric"
                value={cribbageDefaults.skunk_threshold ?? 91}
                onChange={(e) => updateDefault('cribbage', 'skunk_threshold', e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Loser must be below this score for skunk</p>
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Double Skunk Enabled</Label>
              <p className="text-xs text-muted-foreground">3x payout if loser below threshold</p>
            </div>
            <Switch
              checked={cribbageDefaults.double_skunk_enabled ?? true}
              onCheckedChange={(checked) => updateDefault('cribbage', 'double_skunk_enabled', checked)}
            />
          </div>

          {cribbageDefaults.double_skunk_enabled && (
            <div className="space-y-2">
              <Label htmlFor="cribbage-double-skunk-threshold">Double Skunk Threshold</Label>
              <Input
                id="cribbage-double-skunk-threshold"
                type="text"
                inputMode="numeric"
                value={cribbageDefaults.double_skunk_threshold ?? 61}
                onChange={(e) => updateDefault('cribbage', 'double_skunk_threshold', e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Loser must be below this score for double skunk</p>
            </div>
          )}
        </div></div></details>
<details className="catalog-settings-group"><summary>Bots</summary><div className="space-y-3">{renderBotSettings('cribbage')}</div></details>
</>
    );
  };

  const renderGinRummySettings = () => {
    const ginDefaults = getDefaultByType('gin-rummy');
    if (!ginDefaults) return <div className="text-muted-foreground text-center py-4">No defaults found for Gin Rummy</div>;

    return (
      <>
<details className="catalog-settings-group"><summary>Game Options</summary><div className="space-y-3"><div className="flex items-center gap-2 text-sm font-medium">
          <Spade className="h-4 w-4" />
          Match Settings
        </div>
<div className="space-y-2">
          <Label htmlFor="gin-points">Points to Win</Label>
          <Input
            id="gin-points"
            type="text"
            inputMode="numeric"
            value={ginDefaults.points_to_win ?? 100}
            onChange={(e) => updateDefault('gin-rummy', 'points_to_win', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Standard is 100, short is 50</p>
        </div>
<div className="space-y-4 pt-4 border-t border-border">
          <div className="flex items-center gap-2 text-sm font-medium">
            <DollarSign className="h-4 w-4" />
            Payout Settings
          </div>



          <div className="space-y-2">
            <Label htmlFor="gin-per-point">Per-Point Value ($)</Label>
            <Input
              id="gin-per-point"
              type="text"
              inputMode="numeric"
              value={(ginDefaults as any).per_point_value ?? 0}
              onChange={(e) => updateDefault('gin-rummy', 'per_point_value' as any, e.target.value)}
            />
            <p className="text-xs text-muted-foreground">0 = disabled. Extra chips per point of score difference at match end</p>
          </div>

           <div className="space-y-2">
             <Label htmlFor="gin-gin-bonus">Gin Bonus (pts)</Label>
             <Input
               id="gin-gin-bonus"
               type="text"
               inputMode="numeric"
               value={(ginDefaults as any).gin_bonus ?? 25}
               onChange={(e) => updateDefault('gin-rummy', 'gin_bonus' as any, e.target.value)}
             />
             <p className="text-xs text-muted-foreground">Extra points awarded for going gin (0 = disabled)</p>
           </div>

           <div className="space-y-2">
             <Label htmlFor="gin-undercut-bonus">Undercut Bonus (pts)</Label>
             <Input
               id="gin-undercut-bonus"
               type="text"
               inputMode="numeric"
               value={(ginDefaults as any).undercut_bonus ?? 25}
               onChange={(e) => updateDefault('gin-rummy', 'undercut_bonus' as any, e.target.value)}
             />
             <p className="text-xs text-muted-foreground">Extra points awarded for undercutting (0 = disabled)</p>
           </div>
        </div></div></details>
<details className="catalog-settings-group"><summary>Bots</summary><div className="space-y-3">{renderBotSettings('gin-rummy')}</div></details>
</>
    );
  };

  const renderHorsesSettings = () => {
    const horsesDefaults = getDefaultByType('horses');
    if (!horsesDefaults) return <div className="text-muted-foreground text-center py-4">No defaults found for Horses</div>;

    return (
      <>
<details className="catalog-settings-group"><summary>Game Options</summary><div className="space-y-3"><div className="flex items-center gap-2 text-sm font-medium">
          <Timer className="h-4 w-4" />
          Timing Settings
        </div></div></details>
<details className="catalog-settings-group"><summary>Timing</summary><div className="space-y-3"><div className="space-y-2">
          <Label htmlFor="horses-timer">Decision Timer (seconds)</Label>
          <Input
            id="horses-timer"
            type="text"
            inputMode="numeric"
            value={horsesDefaults.decision_timer_seconds}
            onChange={(e) => updateDefault('horses', 'decision_timer_seconds', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Time each player has per turn before auto-roll</p>
        </div></div></details>
</>
    );
  };

  const renderSCCSettings = () => {
    const sccDefaults = getDefaultByType('ship-captain-crew');
    if (!sccDefaults) return <div className="text-muted-foreground text-center py-4">No defaults found for Ship Captain Crew</div>;

    return (
      <>
<details className="catalog-settings-group"><summary>Game Options</summary><div className="space-y-3"><div className="flex items-center gap-2 text-sm font-medium">
          <Timer className="h-4 w-4" />
          Timing Settings
        </div></div></details>
<details className="catalog-settings-group"><summary>Timing</summary><div className="space-y-3"><div className="space-y-2">
          <Label htmlFor="scc-timer">Decision Timer (seconds)</Label>
          <Input
            id="scc-timer"
            type="text"
            inputMode="numeric"
            value={sccDefaults.decision_timer_seconds}
            onChange={(e) => updateDefault('ship-captain-crew', 'decision_timer_seconds', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Time each player has per turn before auto-roll</p>
        </div></div></details>
</>
    );
  };

  const renderYahtzeeSettings = () => {
    const yahtzeeDefaults = getDefaultByType('yahtzee');
    if (!yahtzeeDefaults) return <div className="text-muted-foreground text-center py-4">No defaults found for Yahtzee</div>;

    return (
      <>
<details className="catalog-settings-group"><summary>Game Options</summary><div className="space-y-3"><div className="flex items-center gap-2 text-sm font-medium">
          <Timer className="h-4 w-4" />
          Timing Settings
        </div></div></details>
<details className="catalog-settings-group"><summary>Timing</summary><div className="space-y-3"><div className="space-y-2">
          <Label htmlFor="yahtzee-timer">Decision Timer (seconds)</Label>
          <Input
            id="yahtzee-timer"
            type="text"
            inputMode="numeric"
            value={yahtzeeDefaults.decision_timer_seconds}
            onChange={(e) => updateDefault('yahtzee', 'decision_timer_seconds', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Time each player has per turn</p>
        </div></div></details>
</>
    );
  };

  const renderDebugHarness = (gameType: string) => {
    const gameDefaults = getDefaultByType(gameType);
    if (!gameDefaults) return null;
    const profiles = getHarnessProfiles(gameType);
    if (profiles.length <= 1) return null;
    const current = gameDefaults.debug_harness ?? 'none';
    const currentProfile = profiles.find((p) => p.id === current) ?? profiles[0];
    return (
      <div className="space-y-4 pt-4 border-t border-border">
        <div className="flex items-center gap-2 text-sm font-medium">
          <FlaskConical className="h-4 w-4" />
          Debug Harness
        </div>
        <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
          <div className="space-y-0.5">
            <Label htmlFor="harnesses-mode-gate">Game Harnesses (master gate)</Label>
            <p className="text-xs text-muted-foreground">
              Game-rule harness profiles only execute while this is on. Network simulation is independent.
            </p>
          </div>
          <Switch
            id="harnesses-mode-gate"
            checked={harnessesModeEnabled}
            disabled={harnessesModeLoading}
            onCheckedChange={async (next) => {
              const ok = await toggleHarnessesMode(next);
              toast[ok ? 'success' : 'error'](
                ok ? `Harnesses Mode ${next ? 'enabled' : 'disabled'}` : 'Failed to update Harnesses Mode',
              );
            }}
          />
        </div>
        {!harnessesModeLoading && !harnessesModeEnabled && current !== 'none' && (
          <p className="text-xs text-destructive">
            "{currentProfile.label}" is selected but Harnesses Mode is OFF — it will not run. Turn the gate on above.
          </p>
        )}
        <div className="space-y-2">
          <Label htmlFor={`${gameType}-harness`}>Harness Profile</Label>
          <Select
            value={current}
            onValueChange={(value) => updateDefault(gameType, 'debug_harness', value)}
          >
            <SelectTrigger id={`${gameType}-harness`} className="w-full">
              <SelectValue>{currentProfile.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {profiles.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  <div className="flex flex-col">
                    <span>{p.label}</span>
                    <span className="text-xs text-muted-foreground">{p.description}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Internal QA tool. "None" = normal runtime. Other profiles deterministically alter bootstrap/setup for testing overlays, terminal flows, and announcement ownership. Not exposed to end users.
          </p>
        </div>
      </div>
    );
  };

  const renderSettingsForGameType = () => {
    if(selectedGameType==='charlies-challenge'){
      const d=getDefaultByType(selectedGameType);return d?<div className="space-y-3">{([['charlie_math_difficulty','Math Difficulty'],['charlie_gameplay_difficulty','Gameplay Difficulty']] as const).map(([field,label])=><label key={field} className="grid gap-1">{label}<select className="catalog-select" value={d[field]??'standard'} onChange={e=>updateDefault(selectedGameType,field,e.target.value)}>{Object.entries(DIFFICULTIES).map(([id,value])=><option key={id} value={id}>{value.label}</option>)}</select></label>)}<p className="text-xs">Independent settings for new adventures. Standard is the default. Math changes numbers and question types; gameplay changes route length, obstacles, rewards and boss timing. Games in progress keep their settings.</p></div>:<p role="alert">Charlie’s defaults are unavailable. Reload after the game update.</p>;
    }
    if(selectedGameType==='chucky-showdown'){
      const d=getDefaultByType(selectedGameType);
      return d&&<div className="space-y-2">{chuckySettings.map(([field,label,min,max])=><div key={field}>
        <Label htmlFor={field}>{label}</Label><Input id={field} type="number" inputMode="numeric" min={min} max={max} step={1}
          value={d[field]??(min===5?30:3)} onChange={e=>updateDefault(selectedGameType,field,e.target.value)}/></div>)}
        <p className="text-xs text-muted-foreground">New runs freeze these four settings. Matching configurations share a leaderboard.</p></div>;
    }
      if(selectedGameType==='crib-lab'){
        const d=getDefaultByType('crib-lab');
        return d&&<div className="space-y-2"><Label htmlFor="crib-lab-duration">Round duration (seconds)</Label>
          <Input id="crib-lab-duration" type="number" inputMode="numeric" min={60} max={600} step={1} value={d.crib_lab_round_seconds??240} onChange={e=>updateDefault('crib-lab','crib_lab_round_seconds',e.target.value)}/>
          <p className="text-xs text-muted-foreground">New games use this duration for all three rounds. Each duration has its own leaderboard.</p></div>;
      }
      if(selectedGameType==='quintzee'){const d=getDefaultByType('quintzee');return d?<div className="space-y-2"><Label className="block" htmlFor="quintzee-theme">Theme</Label><select className="block h-10 w-full rounded-md border border-input bg-background px-3 text-sm" id="quintzee-theme" value={d.quintzee_theme??'classic'} onChange={e=>updateDefault('quintzee','quintzee_theme',e.target.value)}><option value="classic">Classic</option><option value="modern">Modern</option></select>
        <Label className="block" htmlFor="quintzee-duration">Round duration (seconds)</Label><Input id="quintzee-duration" type="number" inputMode="numeric" min={QUINTZEE_ROUND_SECONDS.min} max={QUINTZEE_ROUND_SECONDS.max} step={1} value={d.quintzee_round_seconds??QUINTZEE_ROUND_SECONDS.initial} onChange={e=>updateDefault('quintzee','quintzee_round_seconds',e.target.value)}/>
        <p className="text-xs">60–600 seconds per round. Applies to new Arcade runs and multiplayer matches in both themes. Active games keep their original duration. Scoring remains ×100–×300 with an 80,000-point bonus-round threshold.</p>
        <p className="text-xs">Arcade scores are compared at the same round duration. Previous leaderboard versions remain available.</p></div>:null;}

    const inner = (() => {
      if(selectedGameType==='frolf'){
        const d=getDefaultByType('frolf');
        return d?<div className="space-y-1">
          <Label htmlFor="frolf-level">Difficulty</Label>
          <select id="frolf-level" className="catalog-select" value={d.frolf_difficulty??'medium'}
            onChange={e=>updateDefault('frolf','frolf_difficulty',e.target.value)}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select>
          <p className="text-xs">Sets the throw meter speed for all new Frolf rounds.</p>
        </div>:null;
      }
      if(selectedGameType==='darts'){
        const d=getDefaultByType('darts');
        return d?<div className="space-y-2">
          <Label htmlFor="darts-meter-speed">Meter Speed (%)</Label>
          <Input id="darts-meter-speed" type="number" min={50} max={200} step={1}
            value={d.darts_meter_speed??100} onChange={e=>updateDefault('darts','darts_meter_speed',e.target.value)}/>
          <p className="text-xs text-muted-foreground">50–200%. At 100%, height takes 2.08 seconds and aim takes 1.88 seconds for one round trip. Higher values move faster. Only new games use this setting.</p>
        </div>:null;
      }
      const entry=findGame(selectedGameType);
      if(selectedGameType==='ptown-words'){const d=getDefaultByType('ptown-words');return d?<div className="space-y-2">
        <Label htmlFor="words-timer">Live turn timer</Label><Switch id="words-timer" checked={d.words_timer_enabled??true} onCheckedChange={checked=>updateDefault('ptown-words','words_timer_enabled',checked)}/>
        {(d.words_timer_enabled??true)&&<><Label htmlFor="words-duration">Turn duration (seconds)</Label><Input id="words-duration" type="number" min={WORDS_TURN_SECONDS.min} max={WORDS_TURN_SECONDS.max} step={1} value={d.words_turn_seconds??300} onChange={e=>updateDefault('ptown-words','words_turn_seconds',e.target.value)}/></>}
        <p className="text-xs text-muted-foreground">Applies to new Live games. Async timing stays unchanged.</p></div>:null;}
      if(selectedGameType==='backgammon'){
        const d=getDefaultByType('backgammon');
        return d?<div className="space-y-2">
          <Label htmlFor="backgammon-bot-difficulty">Bot difficulty</Label>
          <select className="block h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            id="backgammon-bot-difficulty" value={d.backgammon_bot_difficulty??'medium'}
            onChange={e=>updateDefault('backgammon','backgammon_bot_difficulty',e.target.value)}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="expert">Expert</option>
          </select>
          <p className="text-xs text-muted-foreground">Applies to new play-money Multiplayer games with one bot.</p>
        </div>:null;
      }
      if(selectedGameType==='chess') {const d=getDefaultByType('chess');return d?<div className="space-y-2">
        <Label htmlFor="chess-timer">Real-money turn timer</Label><Switch id="chess-timer" checked={d.chess_timer_enabled??false} onCheckedChange={checked=>updateDefault('chess','chess_timer_enabled',checked)}/>
        {(d.chess_timer_enabled??false)&&<><Label htmlFor="chess-duration">Turn duration (seconds)</Label><Input id="chess-duration" type="number" min={30} max={3600} step={1} value={d.chess_turn_seconds??300} onChange={e=>updateDefault('chess','chess_turn_seconds',e.target.value)}/></>}
        <p className="text-xs text-muted-foreground">Applies to new real-money Live and Async games. Play-money games remain untimed. Async allows 72 hours to open each turn; with this timer off, an opened turn has no time limit.</p>
        <Label className="block" htmlFor="chess-bot-difficulty">Bot difficulty</Label><select className="block h-10 w-full rounded-md border border-input bg-background px-3 text-sm" id="chess-bot-difficulty" value={d.chess_bot_difficulty??'medium'} onChange={e=>updateDefault('chess','chess_bot_difficulty',e.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="expert">Expert</option></select>
        <p className="text-xs text-muted-foreground">Default: Medium. New bot games use this level; games in progress keep their starting difficulty.</p></div>:null;}
      if(selectedGameType==='battle-31') {const d=getDefaultByType('battle-31');return d?<details className="catalog-settings-group" open><summary>Timing</summary><div className="space-y-2">
        <Label htmlFor="battle31-turn-timer">Turn duration (seconds)</Label><Input id="battle31-turn-timer" type="number" min={5} max={60} step={1} value={d.decision_timer_seconds} onChange={e=>updateDefault('battle-31','decision_timer_seconds',e.target.value)}/>
        <p className="text-xs text-muted-foreground">Default 30 seconds. New matches freeze this setting; active matches keep their timer.</p></div></details>:null;}
      if(selectedGameType==='canasta') {const d=getDefaultByType('canasta');return d?<div className="space-y-2">
        <Label htmlFor="canasta-mode">Match pacing</Label><select id="canasta-mode" value={d.canasta_mode??'beginner'} onChange={e=>updateDefault('canasta','canasta_mode',e.target.value)}><option value="beginner">Beginner · 180 seconds</option><option value="expert">Expert · configured timer</option></select>
        <Label htmlFor="canasta-expert-timer">Expert turn timer (seconds)</Label><Input id="canasta-expert-timer" type="number" min={30} max={300} step={1} value={d.decision_timer_seconds} onChange={e=>updateDefault('canasta','decision_timer_seconds',e.target.value)}/>
        <p className="text-xs">Frozen for each new match. Each player can independently toggle Beginner help at the table. Rules and stake are identical.</p></div>:null;}

      if(entry?.defaultsEditor!=='legacy')return null;
      const editors:Record<string,()=>React.ReactNode>={'holm':renderHolmSettings,'3-5-7':render357Settings,'cribbage':renderCribbageSettings,'gin-rummy':renderGinRummySettings,'horses':renderHorsesSettings,'ship-captain-crew':renderSCCSettings,'yahtzee':renderYahtzeeSettings};
      if(editors[selectedGameType])return editors[selectedGameType]();
      switch(selectedGameType){
        case 'six-card-golf': {const d=getDefaultByType('six-card-golf');return d?<details className="catalog-settings-group" open><summary>Match and timing</summary><div className="space-y-3">
          <Label htmlFor="golf-holes">Match length</Label><select id="golf-holes" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={d.golf_holes??9} onChange={e=>updateDefault('six-card-golf','golf_holes',Number(e.target.value))}>{GOLF_HOLE_COUNTS.map(n=><option key={n} value={n}>{n} holes</option>)}</select>
          <Label htmlFor="golf-scoring-delay">Scoring Delay (ms)</Label><Input id="golf-scoring-delay" type="number" min={200} max={5000} step={100} value={d.golf_scoring_delay_ms??1200} onChange={e=>updateDefault('six-card-golf','golf_scoring_delay_ms',e.target.value)}/>
          <Label htmlFor="golf-results-duration">Hole Results Duration (ms)</Label><Input id="golf-results-duration" type="number" min={1000} max={30000} step={100} value={d.golf_results_duration_ms??5000} onChange={e=>updateDefault('six-card-golf','golf_results_duration_ms',e.target.value)}/>
          <p className="text-xs text-muted-foreground">Applies to new matches. Scoring Delay controls each card, cancelled pair and face-down reveal. Results appears after every hand is scored.</p></div></details>:null;}
        case 'run21': {
          const run21Defaults = defaults.find(d => d.game_type === 'run21');
          return run21Defaults ? <details className="catalog-settings-group"><summary>Timing</summary><div className="space-y-2">
            <Label htmlFor="run21-first-placement">First placement deadline (seconds)</Label>
            <Input id="run21-first-placement" type="number" min={5} max={60}
              value={run21Defaults.decision_timer_seconds}
              onChange={e => updateDefault('run21', 'decision_timer_seconds', e.target.value)}/>
            <p className="text-xs text-muted-foreground">Default 30 seconds. Applies to each new turn in new matches. Real-money timeouts pause the session; fake-money timeouts enable automatic play.</p>
          </div></details> : null;
        }
        default:
          return null;
      }
    })();
    return (
      <>
        {inner}
        {renderDebugHarness(selectedGameType) && <details className="catalog-settings-group"><summary>Advanced / QA</summary>{renderDebugHarness(selectedGameType)}</details>}
      </>
    );
  };

  const selectedGameInfo = findGame(selectedGameType)!;
  const selectedDefaults = getDefaultByType(selectedGameType);
  const changeCategory=(category:Category)=>setSelectedGameType(GAME_CATALOG.find(g=>g.category===category)!.defaultsKey);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="catalog-dialog sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Game Defaults Configuration
          </DialogTitle>
          <DialogDescription>Defaults for future games. Existing games retain their configuration.</DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-8 text-center text-muted-foreground">Loading...</div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <CategoryNavigation value={selectedGameInfo.category} onChange={changeCategory}/>
            <label className="grid gap-1 text-sm font-medium">Game<select className="catalog-select" value={selectedGameType} onChange={e=>setSelectedGameType(e.target.value)}>{GAME_CATALOG.map(game=>game.category===selectedGameInfo.category&&<option key={game.id} value={game.defaultsKey}>{game.name}</option>)}</select></label>
            {/* Settings for selected game */}
            <div className="catalog-scroll space-y-3">
              {(selectedGameInfo.modes.includes('multiplayer') || selectedGameInfo.id in ASYNC_RULES_GAMES) && selectedGameType!=='farkle' && selectedDefaults && <div className="space-y-1"><Label htmlFor="catalog-stake">Default stake / ante ($)</Label><Input id="catalog-stake" inputMode="numeric" value={selectedDefaults.ante_amount} onChange={e=>updateDefault(selectedGameType,'ante_amount',e.target.value)}/></div>}
              {selectedGameType==='mega-card-golf'?<MegaDefaultsConnected/>:renderSettingsForGameType()}
              {selectedGameType==='357-drop'&&<TriTowersPlaySettings game="357-drop"/>}
              {selectedGameType==='tri-towers'&&<TriTowersPlaySettings/>}
              {selectedGameType==='run21'&&<TriTowersPlaySettings game="run21"/>}
              {open&&(farkleVisited||selectedGameType==='farkle')&&<div hidden={selectedGameType!=='farkle'}><Suspense fallback={<p role="status">Loading Farkle defaults…</p>}><FarkleDefaultsEditor onSaved={value=>setDefaults(rows=>rows.map(row=>row.game_type==='farkle'?{...row,...value}:row))}/></Suspense></div>}
              {selectedGameInfo.modes.includes('multiplayer') && <details className="catalog-settings-group"><summary>Advanced / QA · Session fixture</summary>            <div className="space-y-3 rounded-md border border-border p-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <FlaskConical className="h-4 w-4" />
                Session Dealer Draw Smoke Fixture
              </div>
              <p className="text-xs text-muted-foreground">
                Arms one real high-card tie for the next session dealer draw you host. It is scoped to your account,
                consumed after one draw, and expires after 10 minutes. It does not enable saved game harnesses.
              </p>
              {dealerDrawTieHarness.armed ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-destructive">
                    Armed: your next hosted session will draw tied aces, then a K/Q tiebreaker.
                  </p>
                  {dealerDrawTieHarness.expiresAt && (
                    <p className="text-xs text-muted-foreground">
                      Expires {new Date(dealerDrawTieHarness.expiresAt).toLocaleTimeString()}
                    </p>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={dealerDrawTieHarnessLoading}
                    onClick={() => void cancelDealerDrawTieHarness()}
                  >
                    Cancel Forced Tie
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={dealerDrawTieHarnessLoading}
                  onClick={() => void armDealerDrawTieHarness()}
                >
                  Force My Next Dealer Draw to Tie
                </Button>
              )}
            </div>

</details>}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {!['farkle','mega-card-golf'].includes(selectedGameType) && <Button onClick={validateAndSave} disabled={saving || loading}>
            {saving ? 'Saving...' : 'Save Defaults'}
          </Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
