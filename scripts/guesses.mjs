// The machine translations that are guesses (src/data/translations.json), to check: wordplay, rare
// words, names with no official English to follow. Each says which field is a guess ("guess") and
// what to check ("note"); buff names and Noble Phantasm types have theirs under "guesses".
//
//   npm run guesses
//
// Once one is checked, take its "guess" and "note" out of the file (or its line under "guesses"),
// fixing the English first if it's wrong. A better English can also go in by the sheet's
// correction form, which comes over the file's.
import { readFile } from "node:fs/promises";

const t = JSON.parse(await readFile(new URL("../src/data/translations.json", import.meta.url), "utf8"));
const SECTIONS = { skills: "Skills", nps: "Noble Phantasms", servants: "Servants", ces: "CEs" };
let count = 0;
const line = (jp, en, note) => { count++; console.log(`  ${jp}  →  ${en}${note ? `   (${note})` : ""}`); };

for (const [section, title] of Object.entries(SECTIONS)) {
  const guessed = Object.entries(t[section]).filter(([, e]) => e.guess?.length);
  if (!guessed.length) continue;
  console.log(`\n${title}`);
  for (const [id, e] of guessed) {
    for (const field of e.guess) line(`${id} ${e[`${field}_jp`]}`, e[`${field}_en`], e.note);
  }
}
for (const [section, title] of [["buffs", "Buff names"], ["npTypes", "Noble Phantasm types"]]) {
  const guessed = Object.entries(t.guesses?.[section] ?? {});
  if (!guessed.length) continue;
  console.log(`\n${title}`);
  for (const [jp, note] of guessed) line(jp, t[section][jp], note);
}
console.log(`\n${count} guesses to check.`);
