// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { AccountAccessContext } from '@/lib/accountAccessContext';
import { LobbyOnboarding } from './LobbyOnboarding';
import type { OnboardingPreference } from '@/lib/mobileOnboarding';

const mock = vi.hoisted(() => ({
  rpc: vi.fn(), claim: vi.fn(), consume: vi.fn(), session: vi.fn(),
  choice: vi.fn(), snooze: vi.fn(),
}));
vi.mock('@/lib/mobileOnboarding', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/mobileOnboarding')>(),
  claimOnboardingEntry: mock.claim,
  consumeOnboardingEntry: mock.consume,
  onboardingPreference: mock.rpc,
  rememberInstallPromptChoice: mock.choice,
  confirmInstallPromptSnooze: mock.snooze,
  onboardingEntryOpen: () => true,
  subscribeOnboardingEntry: () => () => {},
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: mock.session } } }));
vi.mock('./MobileOnboardingTutorial', () => ({
  MobileOnboardingTutorial: ({ onClose, onOpenSettings }: {
    onClose: (decision: 'complete') => void;
    onOpenSettings: () => void;
  }) => <div role="dialog" aria-label="Mobile setup tutorial">
    <button onClick={() => onClose('complete')}>Done</button>
    <button onClick={onOpenSettings}>Settings</button>
  </div>,
}));

const access = { userId: 'a', enabled: true, kid: false, status: 'enabled' as const, revision: 1, email: 'a@example.invalid', verified: true, admin: false };
const eligible = { userId: 'a', version: 1, eligible: true, completed: false, dismissed: false, snoozedUntil: null };
const promptName = /Install an app icon on your home screen/;
const settings = vi.fn();
const login = vi.fn();
const noop = () => {};

function Lobby({ reminderOpen = false, blocked = false, signedIn = true, ready = true }: {
  reminderOpen?: boolean; blocked?: boolean; signedIn?: boolean; ready?: boolean;
}) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  return <AccountAccessContext.Provider value={{ access, reminderOpen }}>
    <LobbyOnboarding userId={signedIn ? 'a' : null} ready={ready} blocked={blocked}
      installPromptTarget={target} onRules={noop} onHistory={noop} onLogin={login}
      onLogout={noop} onOpenSettings={settings} />
    <div ref={setTarget} />
  </AccountAccessContext.Provider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1',
  );
  mock.claim.mockReturnValue(true);
  mock.consume.mockImplementation(() => mock.claim.mockReturnValue(false));
  mock.rpc.mockResolvedValue(eligible);
  mock.session.mockResolvedValue({ data: { session: { user: { id: 'a' } } } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function delayedPreference() {
  let resolve: (value: OnboardingPreference) => void;
  mock.rpc.mockReturnValue(new Promise<OnboardingPreference>(callback => { resolve = callback; }));
  return () => act(async () => resolve(eligible));
}

async function openHelp() {
  fireEvent.keyDown(screen.getByRole('button', { name: 'More options' }), { key: 'Enter' });
  fireEvent.keyDown(await screen.findByRole('menuitem', { name: 'Help' }), { key: 'ArrowRight' });
}

it('waits for the verification reminder and displays one inline prompt without taking focus', async () => {
  const view = render(<Lobby reminderOpen />);
  const menu = screen.getByRole('button', { name: 'More options' });
  menu.focus();
  expect(mock.rpc).not.toHaveBeenCalled();
  view.rerender(<Lobby />);
  expect(await screen.findByRole('region', { name: promptName })).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(menu);
  expect(mock.rpc).toHaveBeenCalledExactlyOnceWith('a');
});

it.each([{ blocked: true }, { ready: false }, { signedIn: false }])('excludes a blocked, unready or signed-out lobby %o', props => {
  render(<Lobby {...props} />);
  expect(mock.rpc).not.toHaveBeenCalled();
  expect(screen.queryByRole('region', { name: promptName })).toBeNull();
});

it.each([{ eligible: false, completed: true }, { eligible: false, dismissed: true }])('honors prior onboarding preferences %o', preference => {
  mock.rpc.mockResolvedValue({ ...eligible, ...preference });
  return (async () => {
    render(<Lobby />);
    await act(async () => {});
    expect(mock.rpc).toHaveBeenCalledOnce();
    expect(screen.queryByRole('region', { name: promptName })).toBeNull();
    await openHelp();
    expect(screen.getByRole('menuitem', { name: 'Install' })).toBeTruthy();
  })();
});

it.each([
  ['Maybe Later', 'snooze'],
  ['No – Don’t show me this again', 'dismiss'],
])('closes immediately and saves %s', async (label, action) => {
  render(<Lobby />);
  await screen.findByRole('region', { name: promptName });
  fireEvent.click(screen.getByRole('button', { name: label }));
  expect(screen.queryByRole('region', { name: promptName })).toBeNull();
  expect(mock.choice).toHaveBeenCalledWith('a', action);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'More options' }));
  await waitFor(() => expect(mock.rpc).toHaveBeenCalledWith('a', action, expect.any(String)));
});

it('opens Safari steps with Yes and leaves installation and preferences untouched', async () => {
  render(<Lobby />);
  fireEvent.click(await screen.findByRole('button', { name: 'Yes' }));
  const guide = await screen.findByRole('dialog', { name: 'Install P-Town Poker' });
  expect(guide.textContent).toContain('Add to Home Screen');
  expect(screen.getByText(/Tap Share/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.queryByRole('region', { name: promptName })).toBeNull();
  expect(mock.rpc).toHaveBeenCalledExactlyOnceWith('a');
  expect(mock.choice).not.toHaveBeenCalled();
});

it('calls the native prompt directly on Yes, and a native dismissal leaves manual Help available', async () => {
  const nativePrompt = vi.fn().mockResolvedValue({ outcome: 'dismissed' });
  window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: nativePrompt }));
  render(<Lobby />);
  const yes = await screen.findByRole('button', { name: 'Yes' });
  expect(nativePrompt).not.toHaveBeenCalled();
  fireEvent.click(yes);
  expect(nativePrompt).toHaveBeenCalledOnce();
  await act(async () => {});
  expect(screen.queryByRole('dialog')).toBeNull();
  await openHelp();
  expect(screen.getByRole('menuitem', { name: 'Install' })).toBeTruthy();
  expect(mock.rpc).toHaveBeenCalledExactlyOnceWith('a');
});

it('never opens both the new prompt and the manual walkthrough', async () => {
  render(<Lobby />);
  await screen.findByRole('region', { name: promptName });
  await openHelp();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Mobile setup tutorial' }));
  expect(await screen.findByRole('dialog', { name: 'Mobile setup tutorial' })).toBeTruthy();
  expect(screen.queryByRole('region', { name: promptName })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  expect(settings).toHaveBeenCalledOnce();
  expect(mock.rpc).toHaveBeenCalledExactlyOnceWith('a');
});

it('drops stale automatic reads after a gameplay transition', async () => {
  const resolve = delayedPreference();
  const view = render(<Lobby />);
  view.rerender(<Lobby blocked />);
  await resolve();
  expect(screen.queryByRole('region', { name: promptName })).toBeNull();
  expect(mock.consume).not.toHaveBeenCalled();
});

it('does not save a closing decision under a different account', async () => {
  render(<Lobby />);
  mock.session.mockResolvedValue({ data: { session: { user: { id: 'b' } } } });
  fireEvent.click(await screen.findByRole('button', { name: 'Maybe Later' }));
  await act(async () => {});
  expect(mock.rpc).toHaveBeenCalledTimes(1);
});

it('keeps one pending eligibility read through temporary startup blockers', async () => {
  const resolve = delayedPreference();
  const view = render(<Lobby />);
  view.rerender(<Lobby reminderOpen />);
  await resolve();
  expect(mock.consume).not.toHaveBeenCalled();
  view.rerender(<Lobby />);
  expect(await screen.findByRole('region', { name: promptName })).toBeTruthy();
  expect(mock.rpc).toHaveBeenCalledOnce();
  expect(mock.consume).toHaveBeenCalledOnce();
  view.rerender(<Lobby blocked />);
  view.rerender(<Lobby />);
  expect(screen.queryByRole('region', { name: promptName })).toBeNull();
});

it('does not consume eligibility when the preference read fails', async () => {
  mock.rpc.mockRejectedValue(Error('Offline'));
  render(<Lobby />);
  await act(async () => {});
  expect(mock.rpc).toHaveBeenCalledOnce();
  expect(mock.consume).not.toHaveBeenCalled();
  expect(screen.queryByRole('region', { name: promptName })).toBeNull();
});

it('offers Login from the unaffected menu when signed out', async () => {
  render(<Lobby signedIn={false} />);
  fireEvent.keyDown(screen.getByRole('button', { name: 'More options' }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Login' }));
  expect(login).toHaveBeenCalledOnce();
  expect(mock.rpc).not.toHaveBeenCalled();
});
it('still opens manual Safari help when automatic admission is blocked', async () => {
  render(<Lobby blocked />);
  await openHelp();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Install' }));
  expect(await screen.findByRole('dialog', { name: 'Install P-Town Poker' })).toBeTruthy();
  expect(screen.getByText(/Add to Home Screen.*Open as Web App/)).toBeTruthy();
  expect(mock.rpc).not.toHaveBeenCalled();
});
