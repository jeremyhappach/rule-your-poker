import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { getInstallInstructions } from '@/lib/homeScreenInstall';

export function HomeScreenInstallGuide({ onClose, restoreFocus }: {
  onClose: () => void;
  restoreFocus: () => void;
}) {
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent
        className="dark w-[calc(100%-2rem)] max-w-sm max-h-[calc(100%-2rem)] overflow-y-auto rounded-lg p-4"
        showCloseButton={false}
        onCloseAutoFocus={event => { event.preventDefault(); restoreFocus(); }}
      >
        <DialogTitle>Install P-Town Poker</DialogTitle>
        <DialogDescription asChild>
          <ol className="list-decimal space-y-2 pl-5">
            {getInstallInstructions(navigator).map(step => <li key={step}>{step}</li>)}
          </ol>
        </DialogDescription>
        <DialogClose asChild>
          <Button variant="outline" className="min-h-11 justify-self-end">Close</Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
