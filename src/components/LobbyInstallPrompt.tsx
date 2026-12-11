import { useId } from 'react';
import { Button } from '@/components/ui/button';
import type { InstallPromptDecision } from '@/lib/mobileOnboarding';

export function LobbyInstallPrompt({ onAccept, onDecide }: {
  onAccept: () => void;
  onDecide: (decision: InstallPromptDecision) => void;
}) {
  const label = useId();
  return (
    <section aria-labelledby={label} className="space-y-3 rounded-lg border bg-card px-3 py-3 text-card-foreground shadow-sm">
      <p id={label} className="text-sm">
        Install an app icon on your home screen? This is recommended as the best way to experience P-Town Poker.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" className="min-h-11" onClick={onAccept}>Yes</Button>
        <Button size="sm" variant="outline" className="min-h-11" onClick={() => onDecide('snooze')}>Maybe Later</Button>
        <Button size="sm" variant="ghost" className="h-auto min-h-11 whitespace-normal" onClick={() => onDecide('dismiss')}>
          No – Don’t show me this again
        </Button>
      </div>
    </section>
  );
}
