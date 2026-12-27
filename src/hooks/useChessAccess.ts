import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/** New-game discovery only; existing matches use their separate gameplay authority. */
export function useChessAccess(sessionId: string | null = null) {
  return useBoardGameAccess('chess_capabilities',sessionId);
}

export function useBackgammonAccess(sessionId: string | null = null) {
  return useBoardGameAccess('backgammon_capabilities',sessionId);
}

export function useLinksAccess(sessionId:string){
  return useBoardGameAccess('links_capabilities',sessionId);
}

export function useDartsAccess(sessionId:string){
  return useBoardGameAccess('darts_capabilities',sessionId);
}

export function useStickAccess(sessionId:string|null){
  return useBoardGameAccess('stick_capabilities',sessionId);
}

function useBoardGameAccess(rpc:'stick_capabilities'|'darts_capabilities'|'links_capabilities'|'chess_capabilities'|'backgammon_capabilities',sessionId: string | null): boolean {
  const [access, setAccess] = useState<{ sessionId: string | null; allowed: boolean } | null>(null);
  useEffect(() => {
    let disposed = false;
    let generation = 0;
    const refresh = async (userId: string | null) => {
      const requestGeneration = ++generation;
      setAccess(null);
      if (!userId) return;
      try {
        const { data, error } = await supabase.rpc(rpc as never, { p_session_id: sessionId } as never);
        if (disposed || generation !== requestGeneration) return;
        const capability = data as Record<string, unknown> | null;
        const supportedMode = capability?.version === 1;
        setAccess({ sessionId, allowed: !error && supportedMode && capability?.enabled === true &&
          capability.user_id === userId && capability.session_id === sessionId });
      } catch {
        if (!disposed && generation === requestGeneration) setAccess(null);
      }
    };
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      ++generation;
      setAccess(null);
      queueMicrotask(() => { if (!disposed) void refresh(session?.user.id ?? null); });
    });
    const initialGeneration = generation;
    void supabase.auth.getSession().then(({ data }) => {
      if (!disposed && generation === initialGeneration) void refresh(data.session?.user.id ?? null);
    }).catch(() => { if (!disposed) setAccess(null); });
    return () => { disposed = true; ++generation; listener.subscription.unsubscribe(); };
  }, [sessionId,rpc]);
  return access?.sessionId === sessionId && access.allowed;
}
