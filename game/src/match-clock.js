// match-clock.js — the 90-minute clock scaled onto a short arcade match,
// plus the running match statistics shown at full time.
export function formatMatchClock(elapsedSeconds, totalSeconds) {
  const share = Math.min(1, elapsedSeconds / Math.max(1, totalSeconds));
  const matchSeconds = Math.floor(share * 90 * 60);
  const minutes = Math.floor(matchSeconds / 60);
  const seconds = matchSeconds % 60;
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

export function makeMatchStats() {
  return {
    shots: [0, 0],
    passes: [0, 0],
    tackles: [0, 0],
    possessionSeconds: [0, 0],
    possessionShare: [0.5, 0.5],
  };
}

export function recordPossession(stats, ownerTeam, dt) {
  if (ownerTeam === null || ownerTeam === undefined) return;
  stats.possessionSeconds[ownerTeam] += dt;
  const total = stats.possessionSeconds[0] + stats.possessionSeconds[1];
  if (total > 0) {
    stats.possessionShare[0] = stats.possessionSeconds[0] / total;
    stats.possessionShare[1] = stats.possessionSeconds[1] / total;
  }
}
