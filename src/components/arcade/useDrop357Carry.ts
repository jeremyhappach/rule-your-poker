import {useEffect, useRef, useState, type PointerEvent} from 'react';
import type {DropBoardGame} from './Drop357Board';

type Stage = {target: number; source: number};
const DOUBLE_TAP_MS = 350;

function readStage(key: string, identity: string, cards: (number | null)[]): Stage | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (saved?.identity === identity && [0, 1].includes(saved.target) &&
        Number.isInteger(saved.source) && cards[saved.source] != null) return saved;
  } catch { /* A tab without storage can still stage in memory. */ }
  return null;
}

/** Mounted per authoritative carry opportunity. Only an unfinished choice is saved locally. */
export function useDrop357Carry(game: DropBoardGame, userId: string, lane: number | null, locked: boolean) {
  const board = game.snapshot!;
  const cards = lane === null ? [] : board.lanes[lane];
  const key = '357-carry:' + userId + ':' + board.id;
  const identity = JSON.stringify([board.roundId, board.ruleset, lane, cards]);
  const [staged, setStaged] = useState(() => lane === 1 ? readStage(key, identity, cards) : null);
  const [selected, setSelected] = useState<number | null>(null);
  const [landing, setLanding] = useState<{revision: number; sources: number[]} | null>(null);
  const [drag, setDrag] = useState<{source: number; x: number; y: number} | null>(null);
  const pointer = useRef<{id: number; source: number; x: number; y: number} | null>(null);
  const targetTap = useRef<{id: number; x: number; y: number} | null>(null);
  const skipClick = useRef(false);
  const lastTap = useRef<{source: number; touchAt?: number; revision: number} | null>(null);
  const submitted = useRef(false);
  useEffect(() => {
    if (game.error || (landing && !game.pending && landing.revision !== board.revision)) {
      submitted.current = false;
      setLanding(null);
    }
  }, [game.error, game.pending, board.revision, landing]);
  useEffect(() => {
    if (locked) lastTap.current = null;
    if (lane === null && !locked) {
      try { sessionStorage.removeItem(key); } catch { /* Optional draft. */ }
    }
  }, [key, lane, locked]);

  function stage(value: Stage | null) {
    lastTap.current = null;
    setStaged(value);
    try {
      if (value) sessionStorage.setItem(key, JSON.stringify({...value, identity}));
      else sessionStorage.removeItem(key);
    } catch { /* Only the transport owner persists committed commands. */ }
  }
  function choose(source: number, touchAt?: number, clickCount = 0) {
    if (locked || submitted.current) return;
    const previous = lastTap.current;
    lastTap.current = null;
    if (source === staged?.source) { stage(null); setSelected(null); return; }
    const sameCard = previous?.source === source && previous.revision === board.revision;
    // A mouse reports the OS double-click on its second click. Touch uses
    // pointer releases only. Neither path delays the first tap's selection.
    if (sameCard && (touchAt === undefined
      ? previous.touchAt === undefined && clickCount === 2
      : previous.touchAt !== undefined && touchAt - previous.touchAt <= DOUBLE_TAP_MS)) {
      drop(source, staged?.target === 0 ? 1 : 0);
      return;
    }
    if (touchAt !== undefined || clickCount === 1) lastTap.current = {source, touchAt, revision: board.revision};
    setSelected(current => current === source ? null : source);
  }
  function drop(source: number | null, target: number) {
    lastTap.current = null;
    if (locked || submitted.current || lane === null || source === null || cards[source] == null ||
        target < 0 || target > lane || board.lanes[lane + 1][target] != null) return;
    if (staged && (staged.source === source || staged.target === target)) return;
    setSelected(null);
    if (lane === 1 && !staged) { stage({source, target}); return; }
    submitted.current = true;
    const sources = staged ? [staged.source, source].sort((a, b) => a - b) : [source];
    setLanding({revision: board.revision, sources});
    game.act('carry', [lane, ...sources], board.revision);
  }
  function endPointer() { pointer.current = null; setDrag(null); }
  function sourceProps(source: number) {
    return {
      disabled: locked || !!landing, 'aria-pressed': staged?.source === source || selected === source,
      onDragStart: (e: React.DragEvent) => e.preventDefault(),
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (locked || submitted.current || pointer.current || e.button !== 0 || e.isPrimary === false) return;
        skipClick.current = false;
        pointer.current = {id: e.pointerId, source, x: e.clientX, y: e.clientY};
        e.currentTarget.setPointerCapture?.(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const start = pointer.current;
        if (!start || start.id !== e.pointerId) return;
        const x = e.clientX - start.x, y = e.clientY - start.y;
        if (Math.hypot(x, y) > 4) { lastTap.current = null; skipClick.current = true; setDrag({source, x, y}); }
      },
      onPointerUp: (e: PointerEvent<HTMLElement>) => {
        if (pointer.current?.id !== e.pointerId) return;
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-drop357-target]');
        if (hit && e.currentTarget.closest('.drop357-board')?.contains(hit)) {
          skipClick.current = true;
          drop(source, Number(hit.dataset.drop357Target));
        } else if (e.pointerType === 'touch' && !skipClick.current &&
            e.currentTarget.contains(document.elementFromPoint(e.clientX, e.clientY))) {
          skipClick.current = true;
          choose(source, e.timeStamp);
        }
        endPointer();
      },
      onPointerCancel: () => { lastTap.current = null; skipClick.current = true; endPointer(); },
      onLostPointerCapture: endPointer,
      onKeyDown: () => { skipClick.current = false; },
      onClick: (e: React.MouseEvent) => {
        if (!skipClick.current && e.detail <= 2) choose(source, undefined, e.detail);
        skipClick.current = false;
      },
    };
  }
  function targetProps(target: number) {
    const activate = () => {
      if (locked || submitted.current) return;
      if (staged?.target === target) { stage(null); setSelected(null); }
      else drop(selected, target);
    };
    return {
      disabled: locked || !!landing, 'data-drop357-target': target,
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        lastTap.current = null;
        skipClick.current = false;
        if (e.pointerType === 'touch' && e.isPrimary)
          targetTap.current = {id:e.pointerId, x:e.clientX, y:e.clientY};
      },
      onPointerCancel: () => { targetTap.current = null; },
      onPointerUp: (e: PointerEvent<HTMLElement>) => {
        const tap = targetTap.current;
        targetTap.current = null;
        if (!tap || tap.id !== e.pointerId) return;
        skipClick.current = true;
        if (Math.hypot(e.clientX-tap.x,e.clientY-tap.y) <= 8 &&
            e.currentTarget.contains(document.elementFromPoint(e.clientX,e.clientY))) activate();
      },
      onKeyDown: () => { skipClick.current = false; },
      onClick: () => {
        if (!skipClick.current) activate();
        skipClick.current = false;
      },
    };
  }
  return {staged, landing, selected, drag, sourceProps, targetProps};
}
