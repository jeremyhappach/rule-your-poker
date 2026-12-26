/** Explicit product allowlist. Database proof checks this against the SQL policy. */
export const KIDS_GAMES = ['charlies-challenge', 'river-city-run', 'hill-country'] as const;
export const KIDS_LOBBY = '/kids';
export function isKidsGame(game: unknown): game is typeof KIDS_GAMES[number] {
  return typeof game === 'string' && (KIDS_GAMES as readonly string[]).includes(game);
}
export function isKidsPath(path: string): boolean {
  if (path === KIDS_LOBBY || path === KIDS_LOBBY + '/') return true;
  if (path === '/kids/river-city-run' || path === '/kids/hill-country') return true;
  return /^\/kids\/charlies-challenge(?:\/run\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?$/i.test(path);
}
