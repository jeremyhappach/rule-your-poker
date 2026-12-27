import { useEffect, useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { setSessionPlayerIntent } from "@/lib/sessionPlayerIntent";
import { logDebugEvent } from "@/lib/debugEventLogger";
import { isNoTimersEnabledCached } from "@/lib/geometryLab/noTimersStore";
import { submitAnteDecision } from "@/lib/gameTimerAuthority";

interface AnteUpDialogProps {
  gameId: string;
  dealerGameId: string;
  playerId: string;
  gameType: string | null;
  matchDetails?: string;
  realMoney?: boolean;
  anteAmount: number;
  legValue: number;
  pussyTaxEnabled: boolean;
  pussyTaxValue: number;
  legsToWin: number;
  potMaxEnabled: boolean;
  potMaxValue: number;
  chuckyCards: number | null;
  isRunningItBack?: boolean;
  autoAnte?: boolean;
  autoAnteRunback?: boolean;
  anteDecisionDeadline: string;
  onDecisionMade: (decision?: 'ante_up' | 'sit_out') => void;
  onDecisionRejected: (outcome: string, error?: unknown) => Promise<void> | void;
}

export const AnteUpDialog = ({
  gameId,
  dealerGameId,
  playerId,
  gameType,
  matchDetails,
  realMoney,
  anteAmount,
  legValue,
  pussyTaxEnabled,
  pussyTaxValue,
  legsToWin,
  potMaxEnabled,
  potMaxValue,
  chuckyCards,
  isRunningItBack = false,
  autoAnte = false,
  autoAnteRunback = false,
  anteDecisionDeadline,
  onDecisionMade,
  onDecisionRejected,
}: AnteUpDialogProps) => {
  const isHolmGame = gameType === 'holm-game' || gameType === 'holm';
  const isHorsesGame = gameType === 'horses';
  const isSCCGame = gameType === 'ship-captain-crew';
  const isCribbageGame = gameType === 'cribbage';
  const isGinRummyGame = gameType === 'gin-rummy' || gameType === 'ginrummy';
  const isYahtzeeGame = gameType === 'yahtzee';
  const isMegatouch = gameType === 'shootin-stick' || gameType === 'darts' || gameType === 'hill-country' || gameType === 'backgammon' || ['six-card-golf','race-poker','battle-31','quintzee','ptown-words','boxdrop','trip-flip','take-two', 'royal-flash', 'eleven-up', 'tri-towers', 'run21'].includes(gameType ?? '');
  const isFarkleGame = gameType === 'farkle';
  
  const getGameDisplayName = () => {
    if (isHolmGame) return 'Holm Game';
    if (isHorsesGame) return 'Horses';
    if (isSCCGame) return 'Ship Captain Crew';
    if (isCribbageGame) return 'Cribbage';
    if (isGinRummyGame) return 'Gin Rummy';
    if (isYahtzeeGame) return 'Yahtzee';
    if (isFarkleGame) return 'Farkle';
    if (gameType === 'shootin-stick') return 'Shootin’ Stick';
    if (gameType === 'darts') return 'Bullseye';
    if (gameType === 'hill-country') return 'P-Town Links';
    if (gameType === 'backgammon') return 'Backgammon';
    if (gameType === 'six-card-golf') return 'Six-Card Golf';
    if (gameType === 'race-poker') return 'Race Poker';
    if (gameType === 'battle-31') return 'Battle 31';
    if (gameType === 'quintzee') return 'Quintzee';
    if (gameType === 'ptown-words') return 'Ptown Words';
    if (gameType === 'boxdrop') return 'Boxdrop';
    if (gameType === 'trip-flip') return 'Trip Flip';
    if (gameType === 'take-two') return 'Take 2';
    if (gameType === 'royal-flash') return 'Royal Flash';
    if (gameType === 'eleven-up') return '11 Up';
    if (gameType === 'tri-towers') return 'TriTowers';
    if (gameType === 'canasta') return 'Canasta';
    if (gameType === 'run21') return 'Run21';
    return '3-5-7';
  };
  const gameDisplayName = getGameDisplayName();
  const secondsUntilDeadline = () => Math.max(
    0,
    Math.ceil((new Date(anteDecisionDeadline).getTime() - Date.now()) / 1000),
  );
  const [timeLeft, setTimeLeft] = useState(secondsUntilDeadline);
  const [hasDecided, setHasDecided] = useState(false);
  const [submittingDecision, setSubmittingDecision] = useState<'ante_up' | 'sit_out' | null>(null);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [savingPreference, setSavingPreference] = useState(false);
  const [localAutoAnteRunback, setLocalAutoAnteRunback] = useState(autoAnteRunback);
  const [localAutoAnte, setLocalAutoAnte] = useState(autoAnte);

  // ── Trace: instanceId to detect remounts ──
  const instanceId = useRef(`ante_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const mountSeqRef = useRef(0);

  // ── Trace: mount / unmount ──
  useEffect(() => {
    mountSeqRef.current += 1;
    const seq = mountSeqRef.current;
    logDebugEvent({
      gameId,
      userId: playerId,
      eventType: 'ante_modal_rendered',
      payload: {
        instanceId: instanceId.current,
        seq,
        hasDecided,
        gameType,
        anteAmount,
        playerId,
      },
    });
    return () => {
      logDebugEvent({
        gameId,
        userId: playerId,
        eventType: 'ante_modal_hidden',
        payload: {
          instanceId: instanceId.current,
          seq,
          hasDecided,
          reason: 'unmount',
        },
      });
    };
  }, []); // empty deps = true mount/unmount

  useEffect(() => {
    if (isNoTimersEnabledCached()) return;
    const timer = setInterval(() => {
      setTimeLeft(secondsUntilDeadline());
    }, 1000);

    return () => clearInterval(timer);
  }, [anteDecisionDeadline]);

  const reconcileRejectedDecision = async (outcome: string, error?: unknown) => {
    try {
      await onDecisionRejected(outcome, error);
    } catch (reconcileError) {
      console.error('Failed to reconcile rejected ante decision:', reconcileError);
      setSubmissionError('The ante decision was not accepted and table state could not be refreshed. Please try again.');
    } finally {
      setSubmittingDecision(null);
    }
  };

  const handleAnteUp = async () => {
    if (hasDecided || submittingDecision || savingPreference) return;
    logDebugEvent({
      gameId,
      userId: playerId,
      eventType: 'ante_modal_confirm_click',
      payload: {
        instanceId: instanceId.current,
        action: 'ante_up',
        timeLeft,
      },
    });
    setSubmittingDecision('ante_up');
    setSubmissionError(null);

    try {
      const result = await submitAnteDecision({
        gameId,
        dealerGameId,
        playerId,
        decision: 'ante_up',
        autoAnte: localAutoAnte,
        autoAnteRunback: localAutoAnteRunback,
      });
      if (!['accepted', 'already_decided'].includes(result.outcome ?? '')) {
        const outcome = result.outcome ?? 'unknown';
        setSubmissionError(getSubmissionError(outcome));
        await reconcileRejectedDecision(outcome);
        return;
      }
    } catch (error) {
      console.error('Failed to ante up:', error);
      setSubmissionError('Your ante decision could not be submitted. Table state was refreshed; please try again.');
      await reconcileRejectedDecision('rpc_error', error);
      return;
    }

    setHasDecided(true);
    onDecisionMade('ante_up');

  };

  const saveAntePreference = async (option: 'auto_ante' | 'auto_ante_runback', checked: boolean) => {
    if (savingPreference || submittingDecision) return;
    setSavingPreference(true);
    try {
      const saved = await setSessionPlayerIntent(playerId, option, checked);
      setLocalAutoAnte(saved.auto_ante);
      setLocalAutoAnteRunback(saved.auto_ante_runback);
      setSubmissionError(null);
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : 'Could not save ante preference. Please try again.');
    } finally {
      setSavingPreference(false);
    }
  };
  const toggleAutoAnteRunback = (checked: boolean) => saveAntePreference('auto_ante_runback', checked);
  const toggleAutoAnteAll = (checked: boolean) => saveAntePreference('auto_ante', checked);

  const handleSitOut = async () => {
    if (hasDecided || submittingDecision || savingPreference) return;
    logDebugEvent({
      gameId,
      userId: playerId,
      eventType: 'ante_modal_confirm_click',
      payload: {
        instanceId: instanceId.current,
        action: 'sit_out',
        timeLeft,
        wasAutoTimeout: timeLeft <= 0,
      },
    });
    setSubmittingDecision('sit_out');
    setSubmissionError(null);

    try {
      const result = await submitAnteDecision({
        gameId,
        dealerGameId,
        playerId,
        decision: 'sit_out',
        autoAnte: localAutoAnte,
        autoAnteRunback: localAutoAnteRunback,
      });
      if (!['accepted', 'already_decided'].includes(result.outcome ?? '')) {
        const outcome = result.outcome ?? 'unknown';
        setSubmissionError(getSubmissionError(outcome));
        await reconcileRejectedDecision(outcome);
        return;
      }
    } catch (error) {
      console.error('Failed to sit out:', error);
      setSubmissionError('Sit Out could not be submitted. Table state was refreshed; please try again.');
      await reconcileRejectedDecision('rpc_error', error);
      return;
    }

    setHasDecided(true);
    console.log('Sitting out this game');
    onDecisionMade('sit_out');

  };

  return (
    <Dialog open={!hasDecided && timeLeft > 0} onOpenChange={() => {}}>
      <DialogContent
        data-authoritative-action-surface="ante-decision"
        data-ante-decision-game-id={gameId}
        data-ante-decision-dealer-game-id={dealerGameId}
        data-ante-decision-game-type={gameType ?? undefined}
        className="sm:max-w-md"
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-center text-2xl">
            {isRunningItBack ? "🔥 Running it Back!" : "Game Configuration Set!"}
          </DialogTitle>
          <DialogDescription className="text-center">
            {isRunningItBack 
              ? "Same game, same rules - let's go!" 
              : "The dealer has configured the game rules"}
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-3 py-4">
          <div className="text-center mb-4">
            <span className="text-xl font-bold text-primary">{gameDisplayName}</span>
            {matchDetails&&<p>{matchDetails}</p>}
          </div>
          
          <div className="grid grid-cols-2 gap-2 text-sm">
            {gameType==='backgammon'&&<div className="col-span-2">Up to 4× on the cube · Maximum loss ${12*anteAmount}</div>}
            <div className="font-semibold">{isMegatouch ? 'Match stake:' : 'Ante Amount:'}</div>
            <div className="text-right">{gameType==='hill-country'&&!realMoney?anteAmount+' play chips':'$'+anteAmount}</div>
            
            {isHolmGame && (
              <>
                <div className="font-semibold">Chucky Cards:</div>
                <div className="text-right">{chuckyCards || 4}</div>
              </>
            )}
            
            {!isHolmGame && !isHorsesGame && !isSCCGame && !isCribbageGame && !isGinRummyGame && !isYahtzeeGame && !isFarkleGame && !isMegatouch && (
              <>
                <div className="font-semibold">Leg Value:</div>
                <div className="text-right">${legValue}</div>
                
                <div className="font-semibold">Legs to Win:</div>
                <div className="text-right">{legsToWin}</div>
                
                <div className="font-semibold">Pussy Tax:</div>
                <div className="text-right">{pussyTaxEnabled ? `$${pussyTaxValue}` : 'Disabled'}</div>
                
                <div className="font-semibold">Pot Maximum:</div>
                <div className="text-right">{potMaxEnabled ? `$${potMaxValue}` : 'Unlimited'}</div>
              </>
            )}
            
          </div>
        </div>

        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <Badge 
              variant={timeLeft <= 3 ? "destructive" : "default"} 
              className={`text-lg px-4 py-2 ${timeLeft <= 3 ? 'animate-pulse' : ''}`}
            >
              {timeLeft}s
            </Badge>
          </div>
          
          {/* Main action buttons */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              onClick={handleAnteUp}
              disabled={submittingDecision !== null || savingPreference}
              size="lg"
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
            >
              {submittingDecision === 'ante_up' ? 'Submitting…' : 'Ante Up! 💰'}
            </Button>
            <Button
              onClick={handleSitOut}
              disabled={submittingDecision !== null || savingPreference}
              size="lg"
              variant="destructive"
              className="font-bold"
            >
              {submittingDecision === 'sit_out' ? 'Submitting…' : 'Sit Out 🪑'}
            </Button>
          </div>

          {submissionError && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {submissionError}
            </p>
          )}
          
          {/* Auto-ante options */}
          {!isMegatouch && <div className="flex flex-col gap-3 pt-2 border-t border-border">
            <p className="text-xs text-muted-foreground font-medium">For future ante decisions:</p>
            <div className="flex items-center space-x-2">
              <Checkbox
                disabled={savingPreference || submittingDecision !== null}
                id="auto-ante-runback"
                checked={localAutoAnteRunback}
                onCheckedChange={(checked) => toggleAutoAnteRunback(checked === true)}
              />
              <Label htmlFor="auto-ante-runback" className="text-sm cursor-pointer">
                Auto-Ante (Run it Back)
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                disabled={savingPreference || submittingDecision !== null}
                id="auto-ante-all"
                checked={localAutoAnte}
                onCheckedChange={(checked) => toggleAutoAnteAll(checked === true)}
              />
              <Label htmlFor="auto-ante-all" className="text-sm cursor-pointer">
                Auto-Ante (All Games)
              </Label>
            </div>
          </div>}
          
          <p className="text-xs text-muted-foreground">
            Choose within {timeLeft} seconds or you'll automatically sit out
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

function getSubmissionError(outcome: string): string {
  switch (outcome) {
    case 'deadline_expired':
      return 'The ante window closed before the decision arrived. Table state was refreshed.';
    case 'stale_identity':
      return 'The game changed before the decision arrived. Table state was refreshed.';
    case 'player_ineligible':
      return 'Your seat status changed before the decision arrived. Table state was refreshed.';
    case 'paused':
      return 'The game is paused. Try again when play resumes.';
    case 'not_authorized':
      return 'Your player identity could not be verified. Table state was refreshed.';
    default:
      return 'The ante decision was not accepted. Table state was refreshed; please try again.';
  }
}
