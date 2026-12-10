// Bond points. Atlas's `bond_growth` holds the total points needed for each bond level, from level
// 1: growth[0] reaches level 1, growth[14] level 15. The game shows "Next": points still needed for
// the next level, which is what's stored (`bond_points_left`).

/** Points between this level and the next; null at the last level there's data for. */
export function pointsForNext(growth: number[], level: number): number | null {
  if (level < 0 || level >= growth.length) return null;
  return growth[level] - (level > 0 ? growth[level - 1] : 0);
}

/** Total bond points so far, from the level and "Next"; null when unknown. */
export function totalPoints(growth: number[], level: number, left: number): number | null {
  if (level >= growth.length) return growth.at(-1) ?? null;
  if (level < 0) return null;
  return Math.max(0, growth[level] - left);
}
