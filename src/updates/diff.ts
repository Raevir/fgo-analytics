// Two versions of a text, and what differs between them: by word, or by character in Japanese.

export interface Part {
  text: string;
  /** Not in the other version. */
  changed: boolean;
}

/** Japanese characters one by one; other words, numbers and signs whole. */
const TOKENS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]|[\p{L}\p{N}.%~']+|\s+|./gsu;

const joined = (tokens: string[], kept: Set<number>): Part[] => {
  const parts: Part[] = [];
  tokens.forEach((text, i) => {
    const changed = !kept.has(i);
    const last = parts.at(-1);
    if (last && last.changed === changed) last.text += text;
    else parts.push({ text, changed });
  });
  return parts;
};

/** Both texts in parts, the longest common run of words kept unmarked. */
export function diffTexts(before: string, after: string): { before: Part[]; after: Part[] } {
  const a = before.match(TOKENS) ?? [];
  const b = after.match(TOKENS) ?? [];
  // length[i][j]: the longest common subsequence of a from i and b from j.
  const length = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      length[i][j] = a[i] === b[j] ? length[i + 1][j + 1] + 1 : Math.max(length[i + 1][j], length[i][j + 1]);
    }
  }
  const keptA = new Set<number>();
  const keptB = new Set<number>();
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) { keptA.add(i++); keptB.add(j++); }
    else if (length[i + 1][j] >= length[i][j + 1]) i++;
    else j++;
  }
  return { before: joined(a, keptA), after: joined(b, keptB) };
}
