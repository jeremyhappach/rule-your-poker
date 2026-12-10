type InstallOutcome = { outcome: 'accepted' | 'dismissed' };

interface BrowserInstallPrompt extends Event {
  prompt(): Promise<InstallOutcome>;
}

const standaloneMode = typeof window === 'undefined'
  ? undefined
  : window.matchMedia?.('(display-mode: standalone)');
const listeners = new Set<() => void>();
let deferredPrompt: BrowserInstallPrompt | undefined;
let installed = false;
let prompting = false;

function isInstalled() {
  return installed || standaloneMode?.matches === true ||
    (typeof navigator !== 'undefined' && (navigator as Navigator & { standalone?: boolean }).standalone === true);
}

export function canOfferInstall() {
  return !isInstalled() && !prompting;
}

export function subscribeToInstallAvailability(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function notify() {
  listeners.forEach(listener => listener());
}

// Capture the document-level event before the lobby mounts, including before login.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    const candidate = event as BrowserInstallPrompt;
    if (typeof candidate.prompt !== 'function' || isInstalled()) return;
    candidate.preventDefault();
    deferredPrompt = candidate;
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = undefined;
    installed = true;
    notify();
  });
  standaloneMode?.addEventListener?.('change', () => {
    if (standaloneMode.matches) deferredPrompt = undefined;
    notify();
  });
}

/** Returns true only when the caller should open manual instructions. */
export async function installOrShowInstructions() {
  if (!canOfferInstall()) return false;
  const prompt = deferredPrompt;
  if (!prompt) return true;

  deferredPrompt = undefined;
  prompting = true;
  notify();
  try {
    // Call within the menu selection gesture. A prompt event can only be used once.
    const result = await prompt.prompt();
    if (result.outcome === 'accepted') installed = true;
    return false;
  } catch {
    return !isInstalled();
  } finally {
    prompting = false;
    notify();
  }
}

export function getInstallInstructions({ userAgent, platform, maxTouchPoints }: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'>) {
  const embedded = /; wv\)|FBAN|FBAV|Instagram|Line\/|GSA\//i.test(userAgent);
  const appleMobile = /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);

  if (appleMobile) {
    if (!embedded && /CriOS/.test(userAgent)) {
      return ['Tap Share beside the address bar, choose Add to Home Screen, then tap Add.'];
    }
    const safari = !embedded && /Safari/.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
    return [
      ...(!safari ? ['Open this site in Safari.'] : []),
      'Tap Share. If it’s tucked away, open the Page Menu first.',
      'Choose Add to Home Screen. Turn on Open as Web App if shown, then tap Add.',
    ];
  }

  if (/Android/.test(userAgent)) {
    if (!embedded && /Firefox/.test(userAgent)) {
      return ['Open the Firefox menu, tap Install, then tap Add automatically.'];
    }
    const chrome = !embedded && /Chrome\//.test(userAgent) && !/EdgA|SamsungBrowser|OPR/.test(userAgent);
    return [
      ...(!chrome ? ['Open this site in Chrome.'] : []),
      'Open the three-dot menu. Choose Install and create shortcut (or Add to Home screen), then confirm Install or Add.',
    ];
  }

  if (/Edg\//.test(userAgent)) {
    return ['Open the Edge menu, then More tools → Apps → Install this site as an app.'];
  }
  if (/Macintosh.*Version\/.*Safari/.test(userAgent)) {
    return ['In Safari on macOS 14 or later, choose File → Add to Dock, then click Add.'];
  }
  const chrome = /Chrome\//.test(userAgent) && !/OPR|Vivaldi/.test(userAgent);
  return [
    ...(!chrome ? ['Open this site in Chrome.'] : []),
    'Open the Chrome menu, then Cast, save, and share → Install page as app.',
  ];
}
