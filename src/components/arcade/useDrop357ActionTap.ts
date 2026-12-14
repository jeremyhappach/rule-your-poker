import { useRef, type TouchEvent } from 'react';

// Chromium can omit the compatibility click for the first tap after a drag.
// Complete a stationary touch on its original button through the native click
// handler. Cancelling touchend prevents a second compatibility click.
export function useDrop357ActionTap(roundId: string, card: number | null) {
  const start = useRef<{
    button: HTMLButtonElement;
    roundId: string;
    card: number | null;
    id: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);

  return {
    onTouchStart(event: TouchEvent<HTMLElement>) {
      start.current = null;
      if (event.touches.length !== 1 || !(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLButtonElement>('button[data-drop357-place], button.drop357-pass');
      if (!button || button.disabled) return;
      const touch = event.touches[0];
      start.current = { button, roundId, card, id: touch.identifier, x: touch.clientX, y: touch.clientY, moved: false };
    },
    onTouchMove(event: TouchEvent<HTMLElement>) {
      const tap = start.current;
      const touch = event.touches[0];
      if (tap && touch && Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) > 8) tap.moved = true;
    },
    onTouchCancel() {
      start.current = null;
    },
    onTouchEnd(event: TouchEvent<HTMLElement>) {
      const tap = start.current;
      start.current = null;
      if (!tap || !event.cancelable) return;
      event.preventDefault();
      const touch = event.changedTouches[0];
      if (tap.moved || tap.button.disabled || tap.roundId !== roundId || tap.card !== card || touch?.identifier !== tap.id ||
          Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) > 8) return;
      if (tap.button.contains(document.elementFromPoint(touch.clientX, touch.clientY))) tap.button.click();
    },
  };
}
