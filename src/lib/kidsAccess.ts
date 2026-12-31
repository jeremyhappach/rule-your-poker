/** Explicit product allowlist. Database proof checks this against the SQL policy. */
export const KIDS_GAMES = ['charlies-challenge', 'river-city-run', 'hill-country', 'frolf', 'bowling', 'darts'] as const;
export const KIDS_LOBBY = '/kids';
export function isKidsGame(game: unknown): game is typeof KIDS_GAMES[number] {
  return typeof game === 'string' && (KIDS_GAMES as readonly string[]).includes(game);
}
export function isKidsPath(path: string): boolean {
  if (path === KIDS_LOBBY || path === KIDS_LOBBY + '/') return true;
  if (path === '/kids/river-city-run' || path === '/kids/hill-country') return true;
  return /^\/kids\/(?:charlies-challenge|frolf|bowling|darts)(?:\/run\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})?$/.test(path);
}
