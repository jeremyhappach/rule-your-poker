import {audioTrace} from './audioTrace';
const cueType = /^(run21-[a-z-]+|tri-[a-z-]+|quintzee-hold|palette|chess|hill|cribbage-[a-z-]+):/;
export type TrackAudioNode = <T extends AudioNode>(node: T) => T;
export interface AudioCue {
  durationMs: number;
  policy?: {priority: number; group: string; intervalMs: number};
  schedule: (context: AudioContext, destination: AudioNode, track: TrackAudioNode) => boolean;
}

interface AudioEvent {
  userId: string;
  /** Full authoritative event identity, scoped by cue and user. */
  id: string;
  expiresAt: number;
  cue: AudioCue;
}

export interface AudioTimeline {
  userId: string;
  id: string;
  startedAt: number;
  expiresAt: number;
  cueAt: (elapsedMs: number, remainingMs: number) => AudioCue;
}
interface TimelineOwner {
  event: AudioTimeline;
  owners: Set<object>;
  timer: ReturnType<typeof setTimeout>;
  stop?: () => void;
}

interface AudioEnvironment {
  createContext: () => AudioContext;
  loadPreference: (userId: string) => Promise<boolean | null>;
  now: () => number;
  storage: () => Storage;
  document: () => Document;
  savePreference?: (userId: string, enabled: boolean) => Promise<void>;
  playbackSession?: { activate: () => void; release: () => void; interrupted?: () => boolean | undefined;
    observe?: (interrupted: () => void, recovered: () => void) => () => void };
}

/** One application owner. Games supply cues and presentation deadlines, never contexts. */
export class AudioManager {
  private context: AudioContext | null = null;
  private userId: string | null = null;
  private enabled: boolean | null = null;
  private preferenceVersion = 0;
  private played = new Set<string>();
  private pending = new Map<string, { event: AudioEvent; owners: Set<object>; timer: ReturnType<typeof setTimeout> }>();
  private active = new Set<() => void>();
  private voices = new Map<() => void, NonNullable<AudioCue['policy']>>();
  private lastGroup = new Map<string, number>();
  private timelines = new Map<string, TimelineOwner>();
  private uninstall: (() => void) | null = null;
  private primedContext: AudioContext | null = null;
  private listeners = new Set<() => void>();
  private gameplayOwners = new Set<object>();
  private saving = false;
  private saveOwner: object | null = null;
  private snapshot: {userId: string | null; enabled: boolean | null; saving: boolean} = {userId: null, enabled: null, saving: false};
  private resuming: { trusted: boolean } | null = null;
  private clock: { at: number; time: number } | null = null;
  private replaced = false; // One fallback per activation, even if the replacement is blocked.
  private outputFailed = false;
  private preferenceLoading = false;
  private retryPreferenceOnTap = false;
  private pageAway = false;
  private sessionInterrupted = false;
  private contextSerial = 0;

  constructor(private env: AudioEnvironment) {}

  private trace(event:string,id?:string,expiresAt?:number,fields:Record<string,string|number|boolean|null>={}) {
    const transition = /^(context-|resume-|unlock-failed|preference-|foreground|schedule-failed|schedule-threw|schedule-not-ready)/.test(event);
    if (!transition && !audioTrace.enabled()) return;
    // Only report the type of sound. Event keys can contain account or game IDs.
    const cue = id ? cueType.exec(id)?.[1] ?? 'other' : undefined;
    try {audioTrace.record(event,{...fields,cue,remainingMs:expiresAt===undefined?undefined:expiresAt-this.env.now(),
      context:this.contextSerial,contextState:this.context?.state??'absent',audioTime:this.context?.currentTime??null,
      enabled:this.enabled,hidden:this.env.document().hidden,pageAway:this.pageAway,interrupted:this.sessionInterrupted,owners:this.gameplayOwners.size},transition);}catch{/* Diagnostics never affect playback. */}
  }

  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  getSnapshot = () => this.snapshot;
  private publish() {
    this.snapshot = {userId: this.userId, enabled: this.enabled, saving: this.saving};
    this.listeners.forEach(listener => listener());
  }
  private updateSession() {
    if (this.gameplayOwners.size && this.enabled === true && !this.pageAway && !this.sessionInterrupted && !this.env.document().hidden) this.env.playbackSession?.activate();
    else this.env.playbackSession?.release();
  }
  acquireGameplay = () => {
    const owner = {};
    this.gameplayOwners.add(owner); this.updateSession(); this.unlock();
    return () => {
      this.gameplayOwners.delete(owner);
      // A header handoff / React effect rehearsal may reacquire synchronously.
      // A real exit retires the engine so the next game cannot inherit a silent one.
      queueMicrotask(() => {
        if (!this.gameplayOwners.size) { this.retireContext('gameplay-exit'); this.updateSession(); }
      });
    };
  };

  /** The existing profiles.play_sounds field is the only persisted preference. */
  private speakerReadyAt = -Infinity;
  togglePreference = async (userId: string) => {
    if (userId !== this.userId || this.enabled === null || this.saving || this.env.now() < this.speakerReadyAt) return;
    this.speakerReadyAt = this.env.now() + 1000;
    await this.savePreference(userId, !this.enabled);
  };

  savePreference = async (userId: string, enabled: boolean) => {
    if (userId !== this.userId || this.saving || this.enabled === null || !this.env.savePreference) return;
    const previous = this.enabled;
    const owner = {};
    this.saveOwner = owner;
    this.saving = true;
    this.setPreference(userId, enabled);
    const version = this.preferenceVersion;
    if (enabled) this.unlock(true); // Stay in the initiating gesture, before network I/O.
    try { await this.env.savePreference(userId, enabled); }
    catch (error) {
      if (this.userId === userId && this.preferenceVersion === version) this.setPreference(userId, previous);
      throw error;
    } finally {
      if (this.saveOwner === owner) { this.saveOwner = null; this.saving = false; this.publish(); }
    }
  };

  install() {
    if (this.uninstall) return this.uninstall;
    const doc = this.env.document();
    // Touch/pointer release matters on Safari; capture runs before route-changing handlers.
    const gestures = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'click', 'keydown'];
    const gesture = (event: Event) => {
      if (!event.isTrusted || doc.hidden) return;
      // A real tap on this visible document also proves a missed pageshow.
      this.pageAway = false;
      // Recheck the native session in wake. A live interruption still wins,
      // but a missed return with an unavailable session API cannot latch forever.
      if (this.sessionInterrupted && this.env.playbackSession?.interrupted?.() === undefined) {
        this.sessionInterrupted = false;
      }
      const start = event.type === 'pointerdown' || event.type === 'keydown'
        || (event.type === 'touchstart' && !doc.defaultView?.PointerEvent);
      if (start) this.replaced = false;
      this.wake(true, start || event.type === 'touchend' || event.type === 'pointerup');
    };
    const leave = () => {
      this.pageAway = true;
      this.retireContext('page-away');
      this.updateSession();
    };
    const retryPreference = () => this.readPreference();
    const foreground = (event?: Event) => {
      if (doc.hidden) return;
      this.pageAway = false;
      this.trace('foreground',undefined,undefined,{signal:event?.type ?? 'session'});
      retryPreference();
      this.wake(false, true);
    };
    const visibility = (event: Event) => {
      if (doc.hidden) leave();
      else foreground(event);
    };
    const unobserve = this.env.playbackSession?.observe?.(() => {
      this.sessionInterrupted = true;
      this.retireContext('session-interrupted');
      this.updateSession();
    }, () => { this.sessionInterrupted = false; foreground(); });
    gestures.forEach(name => doc.addEventListener(name, gesture, { capture: true, passive: true }));
    doc.addEventListener('visibilitychange', visibility);
    doc.defaultView?.addEventListener('focus', foreground);
    doc.defaultView?.addEventListener('pageshow', foreground);
    doc.defaultView?.addEventListener('pagehide', leave);
    doc.defaultView?.addEventListener('app:page-resumed', foreground);
    doc.defaultView?.addEventListener('online', retryPreference);
    doc.defaultView?.addEventListener('app:connectivity-restored', retryPreference);
    this.uninstall = () => {
      gestures.forEach(name => doc.removeEventListener(name, gesture, true));
      doc.removeEventListener('visibilitychange', visibility);
      doc.defaultView?.removeEventListener('focus', foreground);
      doc.defaultView?.removeEventListener('pageshow', foreground);
      doc.defaultView?.removeEventListener('pagehide', leave);
      doc.defaultView?.removeEventListener('app:page-resumed', foreground);
      doc.defaultView?.removeEventListener('online', retryPreference);
      doc.defaultView?.removeEventListener('app:connectivity-restored', retryPreference);
      unobserve?.();
      this.env.playbackSession?.release();
      this.retireContext('uninstall');
      this.preferenceVersion++;
      this.uninstall = null;
    };
    return this.uninstall;
  }

  setUser(userId: string | null) {
    if (this.userId === userId) return;
    this.trace('user-change');
    this.stopActive();
    this.clearPending();
    this.userId = userId;
    this.speakerReadyAt = -Infinity;
    this.enabled = null; // Unknown preferences must never briefly unmute a user.
    this.saving = false;
    this.saveOwner = null;
    this.publish(); this.updateSession();
    this.preferenceVersion++;
    this.preferenceLoading = false;
    this.readPreference();
  }

  private readPreference(fromTap = false) {
    const userId = this.userId;
    if (!userId || this.enabled !== null || this.preferenceLoading) return;
    this.preferenceLoading = true;
    this.retryPreferenceOnTap = !fromTap;
    const version = this.preferenceVersion;
    // Defer profile I/O outside the synchronous auth notification callback.
    const loaded = (enabled: boolean | null) => {
      if (this.preferenceVersion !== version) return;
      this.preferenceLoading = false;
      if (enabled === null) { this.trace('preference-unavailable'); return; }
      this.enabled = enabled;
      this.trace('preference-loaded');
      if (enabled === false) this.retireContext('preference-muted');
      this.publish(); this.updateSession();
      this.flush();
    };
    void Promise.resolve().then(() => this.env.loadPreference(userId)).then(loaded, () => loaded(null));
  }

  setPreference(userId: string, enabled: boolean) {
    if (userId !== this.userId) return;
    this.preferenceVersion++; // A late initial fetch cannot overwrite a successful preference save.
    this.preferenceLoading = false;
    // Explicit unmute is also a recovery request if the OS omitted its session
    // recovery notification. A genuine interruption still blocks native playback.
    if (enabled && this.enabled === false) this.sessionInterrupted = false;
    this.enabled = enabled;
    this.trace('preference-changed');
    // Mute also closes a running-but-silent engine. Unmute creates and primes a
    // fresh one in the user's gesture instead of trusting the old state flag.
    if (!enabled) this.retireContext('muted');
    this.publish(); this.updateSession();
    if (enabled) this.unlock();
  }

  /** Call synchronously in a trusted gesture: do not await preference or auth I/O first. */
  unlock = (trustedGesture = false) => {
    if (trustedGesture) this.replaced = false;
    this.wake(trustedGesture, trustedGesture);
  };

  private wake(trusted: boolean, checkHealth: boolean) {
    try {
      if (trusted && this.enabled === null && this.retryPreferenceOnTap) this.readPreference(true);
      const interrupted = this.env.playbackSession?.interrupted?.();
      if (interrupted === true && !this.sessionInterrupted) this.retireContext('session-interrupted');
      this.sessionInterrupted = interrupted ?? this.sessionInterrupted;
      this.updateSession();
      if (this.enabled === false || this.pageAway || this.sessionInterrupted || this.env.document().hidden) return;
      const ctx = this.context;
      if (ctx) {
        if (this.outputFailed) {
          this.dropGraph('output-failed');
        } else if (ctx.state === 'closed' || (ctx.state as string) === 'interrupted') {
          this.dropGraph('unusable-' + ctx.state);
        } else if (checkHealth && ctx.state === 'running' && this.clock
          && ctx.currentTime === this.clock.time && this.env.now() - this.clock.at >= 1000) {
          // Compare independent lifecycle/input observations, never poll. Allow for
          // coarse browser clocks and render quanta before declaring a frozen clock.
          this.dropGraph('clock-stalled');
        } else if (trusted && checkHealth && !this.replaced && ctx.state !== 'running'
          && this.resuming && (this.resuming.trusted || this.clock)) {
          // The foreground retry of a previously running graph, or a trusted
          // resume, still hasn't started by the next activation edge.
          this.replaced = true;
          this.dropGraph('resume-stuck');
        }
      }
      if (!this.context) {
        this.context = this.env.createContext();
        this.contextSerial++;
        this.trace('context-created');
        this.context.addEventListener('statechange', this.stateChanged);
      }
      const current = this.context;
      if (current.state !== 'running') {
        this.stopActive(false);
        // Autoplay can leave a pre-gesture promise pending indefinitely. Only
        // the trusted attempt may supersede it. Its predecessor loses ownership.
        if (!this.resuming || (trusted && !this.resuming.trusted)) this.resume(current, trusted);
      }
      if (current !== this.context) return;
      if (trusted && this.primedContext !== current) {
        const source = current.createBufferSource();
        source.buffer = current.createBuffer(1, 1, current.sampleRate);
        source.connect(current.destination);
        source.onended = () => source.disconnect();
        source.start(0);
        this.primedContext = current;
      }
      this.flush();
    } catch (error) {
      this.trace('unlock-failed',undefined,undefined,{error:error instanceof Error ? error.name : 'unknown'});
    }
  }

  private resume(ctx: AudioContext, trusted: boolean) {
    const attempt = this.resuming = {trusted};
    this.trace('resume-request',undefined,undefined,{trustedGesture:trusted});
    const complete = (error?: unknown) => {
      if (this.context !== ctx || this.resuming !== attempt) return;
      if (ctx.state === 'running') {
        this.trace('resume-resolved');
        this.flush();
        return;
      }
      this.trace(error ? 'resume-rejected' : 'resume-inactive',undefined,undefined,
        {error:error instanceof Error ? error.name : null});
      // Initial autoplay may legitimately need a tap. Never recurse through
      // failing replacements or treat a resolved promise as proof of playback.
      if (this.replaced || (!trusted && !this.clock)) return;
      this.replaced = true;
      this.dropGraph('resume-failed');
      this.wake(trusted, false);
    };
    try { void ctx.resume().then(() => complete(), complete); }
    catch (error) { complete(error); }
  }

  /** Existing instantaneous platform sounds retain their call sites; never catch them up. */
  play(cue: AudioCue) {
    this.unlock();
    return this.schedule(cue, this.env.now() + cue.durationMs + 50);
  }

  /** Consume a discrete visual edge immediately, even while muted or unloaded. */
  present(event: {userId: string; id: string; cue?: AudioCue}, scheduled?: (stop: () => void) => void) {
    const key = `ptown-audio:${event.userId}:${event.id}`;
    if (event.userId !== this.userId || this.hasPlayed(key)) return false;
    this.remember(key);
    if (!event.cue || this.enabled !== true) return false;
    const expiresAt = this.env.now() + event.cue.durationMs + 25;
    this.unlock();
    if (this.schedule(event.cue, expiresAt, scheduled, event.id)) return true;
    // Allow only a live, non-cancellable edge to finish unlocking inside its
    // original 25 ms admission window. Never replay or defer callback owners.
    if (!scheduled && this.resuming?.trusted && !this.pageAway && !this.sessionInterrupted && !this.env.document().hidden) {
      this.pending.set(key, {event:{...event,cue:event.cue,expiresAt}, owners:new Set(),
        timer:setTimeout(() => this.removePending(key), 25)});
    }
    return false;
  }

  request(event: AudioEvent) {
    const key = `ptown-audio:${event.userId}:${event.id}`;
    if (event.userId !== this.userId || this.hasPlayed(key) || event.expiresAt <= this.env.now()) return () => {};
    if (this.enabled === false || this.pageAway || this.sessionInterrupted || this.env.document().hidden) { this.remember(key); return () => {}; }
    const token = {};
    let entry = this.pending.get(key);
    if (!entry) {
      entry = { event, owners: new Set(), timer: setTimeout(() => this.removePending(key), event.expiresAt - this.env.now()) };
      this.pending.set(key, entry);
    }
    entry.owners.add(token);
    this.unlock();
    // Withdrawing a component removes only unscheduled work. A scheduled cue survives remounts.
    return () => {
      entry.owners.delete(token);
      if (!entry.owners.size && this.pending.get(key) === entry) this.removePending(key);
    };
  }

  /** Cancellable presentation audio. Unlock skips elapsed ticks; interruption retires the event. */
  follow(event: AudioTimeline) {
    const key = `ptown-audio:${event.userId}:${event.id}`;
    this.trace('timeline-request',event.id,event.expiresAt);
    if (event.userId !== this.userId || event.expiresAt <= this.env.now()) {this.trace('timeline-rejected',event.id,event.expiresAt,{reason:event.userId!==this.userId?'identity':'expired'});return () => {};}
    if (this.enabled === false || this.pageAway || this.sessionInterrupted || this.env.document().hidden) { this.trace('timeline-inactive',event.id,event.expiresAt);this.remember(key); return () => {}; }
    let entry = this.timelines.get(key);
    if (!entry) {
      if (this.hasPlayed(key)) {this.trace('timeline-duplicate',event.id,event.expiresAt);return () => {};}
      this.unlock();
      entry = {event, owners: new Set(), timer: setTimeout(() => this.retireTimeline(key,'expired'), event.expiresAt - this.env.now())};
      this.timelines.set(key, entry);
    }
    const owner = {};
    entry.owners.add(owner);
    this.flush();
    return () => {
      entry.owners.delete(owner);
      // React's effect rehearsal may reacquire the same event in this microtask.
      queueMicrotask(() => { if (!entry.owners.size && this.timelines.get(key) === entry) this.retireTimeline(key,'owner-released'); });
    };
  }

  private remember(key: string) {
    this.played.add(key);
    try { this.env.storage().setItem(key, '1'); } catch { /* In-memory receipt remains. */ }
  }
  private retireTimeline(key: string,reason='interrupted') {
    const entry = this.timelines.get(key);
    if (!entry) return;
    this.trace('timeline-retired',entry.event.id,entry.event.expiresAt,{reason,scheduled:!!entry.stop});
    this.timelines.delete(key);
    clearTimeout(entry.timer);
    entry.stop?.();
    this.remember(key);
  }

  private stateChanged = () => {
    this.trace('context-state');
    if (this.context?.state !== 'running') {
      this.stopActive(false);
      this.primedContext = null;
      // Initial autoplay suspension may wait for a gesture; an actual interruption may not replay.
      if ((this.context?.state as string) === 'interrupted') this.retireContext('context-interrupted');
      else if (this.context?.state === 'closed') this.dropGraph('context-closed');
    }
    else this.flush();
  };

  private flush() {
    if (this.context?.state === 'running') {
      this.resuming = null;
      this.replaced = false;
      const time = this.context.currentTime;
      if (this.clock?.time !== time) this.clock = {at:this.env.now(), time};
    }
    for (const [key, entry] of this.timelines) {
      const now = this.env.now();
      const remaining = entry.event.expiresAt - now;
      if (remaining <= 0) { this.retireTimeline(key,'expired'); continue; }
      if (entry.stop || !entry.owners.size || now < entry.event.startedAt) continue;
      const cue = entry.event.cueAt(now - entry.event.startedAt, remaining);
      this.schedule(cue, entry.event.expiresAt, stop => { entry.stop = stop; this.remember(key); },entry.event.id,now);
    }
    for (const [key, { event }] of this.pending) {
      if (event.expiresAt - this.env.now() < event.cue.durationMs) {
        this.removePending(key);
      } else if (this.schedule(event.cue, event.expiresAt,undefined,event.id)) {
        // Success means every source was scheduled in a running context, not merely attempted.
        this.played.add(key);
        try { this.env.storage().setItem(key, '1'); } catch { /* In-memory dedupe remains. */ }
        this.removePending(key);
      }
    }
  }

  private schedule(cue: AudioCue, expiresAt: number, scheduled?: (stop: () => void) => void,eventId?:string,now=this.env.now()) {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || this.enabled !== true || this.pageAway || this.sessionInterrupted || this.env.document().hidden) {this.trace('schedule-not-ready',eventId,expiresAt);return false;}
    if (expiresAt - now < cue.durationMs) {this.trace('schedule-window-short',eventId,expiresAt,{durationMs:cue.durationMs});return false;}
    const policy = cue.policy;
    if (policy) {
      const recent = this.env.now() - (this.lastGroup.get(policy.group) ?? -Infinity) < policy.intervalMs;
      const stronger = [...this.voices.values()].some(voice => voice.priority > policy.priority);
      // Suppressed effects must not queue up behind the meaningful sound.
      if (recent || stronger || (this.voices.size >= 3 && ![...this.voices.values()].some(v => v.priority < policy.priority))) {
        this.trace('schedule-suppressed',eventId,expiresAt);
        scheduled?.(() => {});
        return true;
      }
    }
    const nodes: AudioNode[] = [];
    const track: TrackAudioNode = node => { nodes.push(node); return node; };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = (reason='cancelled') => {
      this.trace('sources-stopped',eventId,expiresAt,{reason});
      clearTimeout(timer);
      for (const node of nodes) {
        if ('stop' in node) { try { (node as AudioScheduledSourceNode).stop(); } catch { /* Already ended. */ } }
        try { node.disconnect(); } catch { /* Already disconnected. */ }
      }
      this.active.delete(stop);
      this.voices.delete(stop);
    };
    let buildingOutput = true;
    try {
      // Connect only after the complete cue schedules, so a partial failure stays silent.
      const output = track(ctx.createGain());
      buildingOutput = false;
      if (!cue.schedule(ctx, output, track) || ctx.state !== 'running' || this.env.now() >= expiresAt) {
        this.trace('schedule-failed',eventId,expiresAt);
        stop();
        return false;
      }
      buildingOutput = true;
      output.connect(ctx.destination);
      buildingOutput = false;
      this.trace('sources-scheduled',eventId,expiresAt,{durationMs:cue.durationMs,nodes:nodes.length});
      // Existing bell/scoring/notification cues remain unchanged, but their
      // active presence keeps new routine table sounds from masking them.
      this.voices.set(stop, policy ?? {priority: 50, group: 'existing', intervalMs: 0});
      if (policy) {
        for (const [end, voice] of this.voices) if (end !== stop && voice.priority < policy.priority) end();
        this.lastGroup.set(policy.group, this.env.now());
      }
      this.active.add(stop);
      timer = setTimeout(()=>stop('finished'), Math.min(cue.durationMs, expiresAt - this.env.now()));
      scheduled?.(stop);
      return true;
    } catch (error) {
      // A broken output needs a new graph. A bad individual cue does not.
      if (buildingOutput && ctx === this.context) this.outputFailed = true;
      this.trace('schedule-threw',eventId,expiresAt,{error:error instanceof Error ? error.name : 'unknown'});
      stop();
      return false;
    }
  }

  private hasPlayed(key: string) {
    if (this.played.has(key)) return true;
    try { return this.env.storage().getItem(key) === '1'; } catch { return false; }
  }
  /** Dispose the complete old graph, including misleadingly 'running' contexts.
   * Receipts survive replacement; old resume promises/listeners cannot revive it. */
  private retireContext(reason='retired') {
    this.stopActive();
    this.clearPending(true);
    this.replaced = false;
    this.dropGraph(reason);
  }

  // Rebuilding the device must preserve still-live, unscheduled cues. Mute,
  // background and real interruptions retire those separately above.
  private dropGraph(reason: string) {
    this.trace('context-retired',undefined,undefined,{reason});
    this.stopActive(false);
    this.lastGroup.clear();
    const context = this.context;
    this.context = null;
    this.clock = null;
    this.outputFailed = false;
    this.primedContext = null;
    this.resuming = null;
    if (!context) return;
    context.removeEventListener('statechange', this.stateChanged);
    if (context.state === 'closed') return;
    try { void context.close().catch(() => {}); }
    catch { /* A broken browser context must not prevent creating its replacement. */ }
  }
  private stopActive(includeWaiting = true) {
    for (const [key, entry] of this.timelines) if (includeWaiting || entry.stop) this.retireTimeline(key);
    for (const stop of this.active) stop();
  }
  private removePending(key: string) {
    clearTimeout(this.pending.get(key)?.timer);
    this.pending.delete(key);
  }
  private clearPending(consume = false) { for (const key of this.pending.keys()) { if (consume) this.remember(key); this.removePending(key); } }
}
