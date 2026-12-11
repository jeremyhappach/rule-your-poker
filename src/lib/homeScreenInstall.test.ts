// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let media: EventTarget & { matches: boolean };
let listeners: Array<[string, EventListenerOrEventListenerObject]>;

beforeEach(() => {
  vi.resetModules();
  media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', vi.fn(() => media));
  listeners = [];
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((name, listener, options) => {
    listeners.push([name, listener]);
    add(name, listener, options);
  });
});

afterEach(() => {
  listeners.forEach(([name, listener]) => window.removeEventListener(name, listener));
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function capturePrompt(prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>) {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
  window.dispatchEvent(event);
  return event;
}

it('uses the retained browser event once, on selection, and falls back only on the next request after dismissal', async () => {
  const install = await import('./homeScreenInstall');
  let dismiss: (result: { outcome: 'dismissed' }) => void;
  const prompt = vi.fn(() => new Promise<{ outcome: 'dismissed' }>(resolve => { dismiss = resolve; }));
  expect(capturePrompt(prompt).defaultPrevented).toBe(true);
  expect(prompt).not.toHaveBeenCalled();

  const choice = install.installOrShowInstructions();
  expect(prompt).toHaveBeenCalledOnce();
  expect(install.canOfferInstall()).toBe(false);
  expect(await install.installOrShowInstructions()).toBe(false);
  dismiss({ outcome: 'dismissed' });
  expect(await choice).toBe(false);
  expect(install.canOfferInstall()).toBe(true);
  expect(await install.installOrShowInstructions()).toBe(true);
  expect(prompt).toHaveBeenCalledOnce();
});

it('shows manual help if the retained browser prompt fails', async () => {
  const install = await import('./homeScreenInstall');
  capturePrompt(vi.fn().mockRejectedValue(new Error('Prompt unavailable')));
  expect(await install.installOrShowInstructions()).toBe(true);
  expect(install.canOfferInstall()).toBe(true);
});

it('waits for reliable installation evidence after accepting a native prompt', async () => {
  const install = await import('./homeScreenInstall');
  capturePrompt(vi.fn().mockResolvedValue({ outcome: 'accepted' }));
  expect(await install.installOrShowInstructions()).toBe(false);
  expect(install.canOfferInstall()).toBe(true);
  window.dispatchEvent(new Event('appinstalled'));
  expect(install.canOfferInstall()).toBe(false);
});

it('drops the retained event when the browser installs from its own UI', async () => {
  const install = await import('./homeScreenInstall');
  const listener = vi.fn();
  const unsubscribe = install.subscribeToInstallAvailability(listener);
  const prompt = vi.fn();
  capturePrompt(prompt);
  listener.mockClear();
  window.dispatchEvent(new Event('appinstalled'));
  expect(listener).toHaveBeenCalledOnce();
  expect(install.canOfferInstall()).toBe(false);
  expect(await install.installOrShowInstructions()).toBe(false);
  expect(prompt).not.toHaveBeenCalled();
  unsubscribe();
});

it('hides in standalone mode at launch and responds to display-mode changes', async () => {
  media.matches = true;
  const install = await import('./homeScreenInstall');
  expect(install.canOfferInstall()).toBe(false);
  const listener = vi.fn();
  const unsubscribe = install.subscribeToInstallAvailability(listener);
  media.matches = false;
  media.dispatchEvent(new Event('change'));
  expect(listener).toHaveBeenCalledOnce();
  expect(install.canOfferInstall()).toBe(true);
  unsubscribe();
});

it('hides for the legacy iOS standalone signal', async () => {
  vi.stubGlobal('navigator', { standalone: true });
  const install = await import('./homeScreenInstall');
  expect(install.canOfferInstall()).toBe(false);
  expect(await install.installOrShowInstructions()).toBe(false);
});

it('excludes insecure and embedded browser contexts from automatic suggestions', async () => {
  const install = await import('./homeScreenInstall');
  const android = 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0.0.0 Mobile Safari/537.36';
  vi.stubGlobal('navigator', { userAgent: android, platform: 'Linux', maxTouchPoints: 5 });
  vi.stubGlobal('isSecureContext', false);
  expect(install.canSuggestInstall()).toBe(false);
  vi.stubGlobal('isSecureContext', true);
  expect(install.canSuggestInstall()).toBe(true);
  vi.stubGlobal('navigator', { userAgent: android + ' Instagram', platform: 'Linux', maxTouchPoints: 5 });
  expect(install.canSuggestInstall()).toBe(false);
  expect(install.canOfferInstall()).toBe(true);
});

it.each([
  ['Windows Chrome', 'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0.0.0 Safari/537.36', 'Win32', 0],
  ['Windows touch laptop', 'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0.0.0 Safari/537.36', 'Win32', 10],
  ['Mac Chrome with touch input', 'Mozilla/5.0 (Macintosh) Chrome/131.0.0.0 Safari/537.36', 'MacIntel', 5],
  ['ordinary Mac Safari', 'Mozilla/5.0 (Macintosh) Version/26.0 Safari/605.1.15', 'MacIntel', 0],
])('keeps a native prompt manual on %s', async (_name, userAgent, platform, maxTouchPoints) => {
  vi.stubGlobal('navigator', { userAgent, platform, maxTouchPoints });
  const install = await import('./homeScreenInstall');
  const prompt = vi.fn().mockResolvedValue({ outcome: 'dismissed' });
  expect(capturePrompt(prompt).defaultPrevented).toBe(true);
  expect(install.canSuggestInstall()).toBe(false);
  expect(install.canOfferInstall()).toBe(true);
  expect(await install.installOrShowInstructions()).toBe(false);
  expect(prompt).toHaveBeenCalledOnce();
});

it('offers automatically on iPad Safari with a desktop user agent and multitouch', async () => {
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15',
    platform: 'MacIntel',
    maxTouchPoints: 5,
  });
  const install = await import('./homeScreenInstall');
  expect(install.canSuggestInstall()).toBe(true);
  expect(await install.installOrShowInstructions()).toBe(true);
});

it('admits an Android tablet without a Mobile token and excludes non-touch Android', async () => {
  const userAgent = 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0.0.0 Safari/537.36';
  vi.stubGlobal('navigator', { userAgent, platform: 'Linux', maxTouchPoints: 5 });
  const install = await import('./homeScreenInstall');
  expect(install.canSuggestInstall()).toBe(true);
  vi.stubGlobal('navigator', { userAgent, platform: 'Linux', maxTouchPoints: 0 });
  expect(install.canSuggestInstall()).toBe(false);
});

it.each([
  ['iPhone Safari', 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1', 'iPhone', 5, 'Add to Home Screen'],
  ['iPhone Chrome', 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 CriOS/131.0.0.0 Mobile/15E148 Safari/604.1', 'iPhone', 5, 'Share beside the address bar'],
  ['iPad desktop UA', 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15', 'MacIntel', 5, 'Add to Home Screen'],
  ['Android Chrome', 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0.0.0 Mobile Safari/537.36', 'Linux', 5, 'Install and create shortcut'],
  ['Android Firefox', 'Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0', 'Linux', 5, 'Firefox menu'],
  ['macOS Safari', 'Mozilla/5.0 (Macintosh) Version/18.5 Safari/605.1.15', 'MacIntel', 0, 'Add to Dock'],
  ['desktop Edge', 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0', 'Win32', 0, 'Install this site as an app'],
  ['desktop Chrome', 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36', 'Win32', 0, 'Install page as app'],
])('gives %s browser-specific instructions', async (_name, userAgent, platform, maxTouchPoints, instruction) => {
  const { getInstallInstructions } = await import('./homeScreenInstall');
  expect(getInstallInstructions({ userAgent, platform, maxTouchPoints }).join(' ')).toContain(instruction);
});
