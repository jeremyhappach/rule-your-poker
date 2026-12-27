import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { fetchLobbyGames, LobbyFetchAbortedError, type LobbyGame, type LobbyTab } from '@/lib/lobbyFetch';
import { PerfSession } from '@/lib/perf';
import { useToast } from '@/hooks/use-toast';

const FETCH_TIMEOUT_MS = 12_000;
const HEALTHY_REFRESH_MS = 60_000;
const RECOVERY_REFRESH_MS = 10_000;

/** One mounted lobby owns its reads; realtime only invalidates the DB projection. */
export function useLobbyGames(userId: string, tab: LobbyTab = 'active') {
  const [result, setResult] = useState<{
    userId: string; tab: LobbyTab; games: LobbyGame[]; succeeded: boolean;
  } | null>(null);
  const { toast } = useToast();
  const refreshRef = useRef<() => void>(() => {});
  const refresh = useCallback(() => refreshRef.current(), []);

  useEffect(() => {
    let disposed = false;
    let subscribed = false;
    let readFailed = false;
    let active: AbortController | null = null;
    let queued = false;
    let scheduled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastErrorKey: string | null = null;
    const visible = () => document.visibilityState !== 'hidden';
    setResult(null);

    const scheduleReconciliation = () => {
      clearTimeout(timer);
      if (disposed || !visible()) return;
      // Keep a bounded reconciliation for missed events. Fast retries remain
      // available during subscription or HTTP failures, with no hidden polling.
      timer = setTimeout(requestRefresh,
        subscribed && !readFailed ? HEALTHY_REFRESH_MS : RECOVERY_REFRESH_MS);
    };

    const fetchGames = async () => {
      if (disposed || !visible()) return;
      if (active) {
        queued = true;
        return;
      }
      clearTimeout(timer);
      if (readFailed) setResult(previous => previous?.succeeded ? previous : null);
      const controller = new AbortController();
      active = controller;
      let timedOut = false;
      const timeout = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, FETCH_TIMEOUT_MS);
      const perf = new PerfSession('GameLobby.fetchGames', 300);
      try {
        const rows = await perf.step('lobby.fetch', () =>
          fetchLobbyGames({ userId, tab, signal: controller.signal }));
        if (disposed) return;
        setResult({ userId, tab, games: rows, succeeded: true });
        readFailed = false;
        lastErrorKey = null;
        perf.done({ gameCount: rows.length });
      } catch (error) {
        if (disposed) return;
        if (!timedOut && (error instanceof LobbyFetchAbortedError || controller.signal.aborted)) return;
        readFailed = true;
        setResult(previous => previous ?? { userId, tab, games: [], succeeded: false });
        const detail = error as { code?: string; message?: string };
        const key = timedOut ? 'lobby-fetch-timeout' : detail?.code || detail?.message || 'unknown';
        if (lastErrorKey !== key) {
          lastErrorKey = key;
          toast({
            title: timedOut ? 'Lobby connection timed out' : 'Error',
            description: timedOut ? 'Trying to refresh games again shortly.' : 'Failed to fetch games',
            variant: 'destructive',
          });
        }
        perf.done({ error: String(detail?.message ?? error), timedOut });
      } finally {
        clearTimeout(timeout);
        if (disposed) return;
        active = null;
        if (queued) {
          queued = false;
          requestRefresh();
        } else {
          scheduleReconciliation();
        }
      }
    };

    function requestRefresh() {
      if (disposed || !visible() || scheduled) return;
      // Collapse synchronous signals, but preserve one follow-up if a write
      // arrives during a read. Never cancel an initial read to start another.
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        void fetchGames();
      });
    }
    refreshRef.current = requestRefresh;
    requestRefresh();

    // Only completed sessions use snapshots. Subscribe concurrently with the read.
    const channel = supabase.channel('games-lobby-channel:' + tab)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'games' }, requestRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, requestRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, requestRefresh);
    if (tab === 'historical') {
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'session_player_snapshots' }, requestRefresh);
    }
    channel.subscribe(status => {
      if (disposed) return;
      subscribed = status === 'SUBSCRIBED';
      // Includes cold subscribe and rejoin: close the fetch/subscribe gap.
      if (subscribed) requestRefresh();
      else scheduleReconciliation();
    });
    const handleVisibility = () => {
      if (visible()) requestRefresh();
      else clearTimeout(timer);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', requestRefresh);
    window.addEventListener('online', requestRefresh);

    return () => {
      disposed = true;
      refreshRef.current = () => {};
      clearTimeout(timer);
      active?.abort();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', requestRefresh);
      window.removeEventListener('online', requestRefresh);
      void supabase.removeChannel(channel);
    };
  }, [userId, tab, toast]);

  // A route or account switch can render before the old effect is disposed.
  const current = result?.userId === userId && result.tab === tab ? result : null;
  return { games: current?.games ?? [], loading: !current, refresh, initialLoadSucceeded: !!current?.succeeded };
}
