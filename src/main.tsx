import {preloadApprovedSounds} from '@/lib/audio/approvedSounds';
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
// Release-integrity — MUST load before any other module so window.__APP_BUILD_SHA__
// and the <meta name="app-build-sha"> tag are installed before any diagnostic fires.
import "@/lib/buildIdentity";
import { install357RuntimeGlobalErrorHandlers } from "@/lib/threeFiveSeven/runtimeDiag";
// Wartime instrumentation — Phase 1 foundation. Side-effect import
// bootstraps the session envelope, sink, and coverage manifest. Later
// phases hook behavioral instrumentation into this scaffold.
import "@/lib/threeFiveSeven/wartime";
import { supabase } from "@/integrations/supabase/client";
import { setActivityUser } from '@/lib/appActivity';
import { platformAudio } from '@/lib/audio/platformAudio';
import { persistSyncDebugEvent } from "@/lib/persistSyncDebugEvent";
import { bootstrapCanonicalShellLayout } from "@/lib/canonicalShell/canonicalShellLayoutConfig";
import { bootstrapDealTiming } from "@/lib/geometryLab/dealTimingStore";
import { bootstrapTableDemo } from "@/lib/geometryLab/tableDemoStore";
// Side-effect import: registers the `no_timers` domain with the Geometry Lab
// defaults registry before <GeometryLabDefaultsLoader /> performs its initial
// fetch. No bootstrap fn — registration runs at module load.
import "@/lib/geometryLab/noTimersStore";
import "@/lib/gameFreezeTraceSetting";
// Side-effect import: registers `shell_nameplate` domain (global
// Shell → Seat Cluster → Nameplate). Applies CSS-var defaults at
// import time; the Geometry Lab loader fetches the committed row.
import "@/lib/canonicalShell/shellNameplateConfig";
import {
  installAuthEjectionHistoryListener,
  recordAuthStateChange,
} from "@/lib/authEjectionLedger";
import {
  installSessionLifecycleListeners,
  recordSessionLifecycleEvent,
} from "@/lib/sessionLifecycleLedger";
import { bootRuntimeTracer, recordRuntimeEvent, runEarlyBootPipelineProof, setRuntimeAmbient } from "@/lib/runtimeInstrumentation/runtimeTracer";
// Side-effect import: registers the durable voice-operation id getter
// with the runtime tracer so voice-family event correlation enforcement
// can resolve the active operation without a circular import.
import "@/lib/runtimeInstrumentation/voiceOperation";
import { startVoicePresenceHeartbeat } from "@/lib/runtimeInstrumentation/voicePresenceHeartbeat";

// Server-first: start the presence heartbeat as soon as the app boots.
// Every tab visible to the server publishes route + active voice op every ~4s.
startVoicePresenceHeartbeat();
const disposeAudio = platformAudio.install();
void preloadApprovedSounds();
if (import.meta.hot) import.meta.hot.dispose(disposeAudio);

// PIPELINE PROOF: fire the earliest observable events BEFORE any other
// module boots. RUNTIME_BOOT_EARLY + CAPSULE_SCAN_COMPLETE land via
// keepalive fetch and do not depend on React, auth, or normal routing.
void runEarlyBootPipelineProof();

// Wartime: install the auth-ejection ledger history listener BEFORE any
// route mounts so a redirect to /auth is captured with pre-teardown context.
installAuthEjectionHistoryListener();
// P0: install the session lifecycle ledger listeners BEFORE any route
// mount so BOOT, ROUTE_HISTORY_*, error, unhandledrejection, pageshow,
// pagehide, visibilitychange, and online/offline are all captured from
// the very first frame — including when the app boots directly onto
// /auth or a legacy Join fallback screen.
installSessionLifecycleListeners();
bootRuntimeTracer();

// Rehydrate global Geometry Lab config before first render. Applies
// baked defaults synchronously, fetches DB-backed authoritative values,
// and subscribes to realtime updates so every device stays in sync.
bootstrapCanonicalShellLayout();
bootstrapDealTiming();
bootstrapTableDemo();


// ── Token refresh failure tracing ────────────────────────────
// Listen for auth errors that indicate a refresh failure
supabase.auth.onAuthStateChange((event, session) => {
  if ((event === "TOKEN_REFRESHED" || event === "SIGNED_IN") && session) window.dispatchEvent(new Event("app:connectivity-restored"));
  platformAudio.setUser(session?.user?.id ?? null);
  setActivityUser(session?.user?.id ?? null);
  try {
    recordAuthStateChange({
      previousState: null,
      nextState: event,
      supabaseEvent: event,
      sessionBefore: false,
      sessionAfter: !!session,
      accessTokenExpiresAt: session?.expires_at ?? null,
      refreshTokenPresent: !!session?.refresh_token,
      userId: session?.user?.id ?? null,
      callerLabel: "main.tsx#global-onAuthStateChange",
    });
  } catch {
    /* noop */
  }
  try {
    recordSessionLifecycleEvent(
      event === "TOKEN_REFRESHED" && !session
        ? "AUTH_TOKEN_REFRESH_FAILED"
        : "AUTH_STATE_CHANGE",
      {
        supabaseEvent: event,
        sessionAfter: !!session,
        userId: session?.user?.id ?? null,
        accessTokenExpiresAt: session?.expires_at ?? null,
      },
      { userId: session?.user?.id ?? null },
    );
  } catch {
    /* noop */
  }
  try {
    setRuntimeAmbient({ user_id: session?.user?.id ?? null });
    recordRuntimeEvent({
      event_family: "auth",
      event_name: event === "TOKEN_REFRESHED" && !session ? "TOKEN_REFRESH_FAILED" : "AUTH_STATE_CHANGE",
      severity: event === "TOKEN_REFRESHED" && !session ? "error" : "info",
      payload: { supabaseEvent: event, hasSession: !!session, expiresAt: session?.expires_at ?? null },
    });
  } catch {
    /* noop */
  }
  if (event === "TOKEN_REFRESHED" && !session) {
    persistSyncDebugEvent({
      gameId: "00000000-0000-0000-0000-000000000000",
      gameType: "auth",
      handNumber: 0,
      eventType: "invariant",
      severity: "error",
      eventName: "app-supabase-refresh-failure",
      payload: {
        event,
        route: window.location.pathname,
        online: navigator.onLine,
        visibilityState: document.visibilityState,
        ts: Date.now(),
      },
    });
  }
});


import { installPageShowHandler } from "@/lib/pageResumeHandler";
installPageShowHandler();

// Release-integrity: install 357.runtime.global_error listeners before render.
install357RuntimeGlobalErrorHandlers();

createRoot(document.getElementById("root")!).render(<App />);
