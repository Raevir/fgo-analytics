// Prints a servant's skills and Noble Phantasms with their values (skills at their highest level,
// Noble Phantasms from NP level 1 to what they reach), straight from Atlas (nothing is written
// anywhere): to check skillValues and npValues on any servant before syncing.
//   node scripts/preview-skills.mjs 2        a servant by its number in the game's list
import { branchSkillIds, npValues, skillWithBranchesValues, triggeredSkillIds } from "./atlas.mjs";
import { textWithNumbers, valueText } from "../src/api/skillValues.ts";

const API = "https://api.atlasacademy.io";
const number = Number(process.argv[2] ?? 2);

async function json(path) {
  const response = await fetch(`${API}${path}`, { headers: { "User-Agent": "rae-hub-fgo-preview" } });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

const servant = await json(`/nice/JP/servant/${number}?lang=en`);
const traitNames = await json("/export/JP/nice_trait.json");
const groups = [
  ["Skills", servant.skills ?? [], (item, t, n) => skillWithBranchesValues(item, t, n)],
  ["Passive skills", servant.classPassive ?? [], (item, t, n) => skillWithBranchesValues(item, t, n)],
  ["Append skills", (servant.appendPassive ?? []).map(a => a.skill), (item, t, n) => skillWithBranchesValues(item, t, n)],
  ["Noble Phantasms", servant.noblePhantasms ?? [], (item, t, n) => npValues(item.functions, t, n)],
];

// What triggers and branches lead to, a few levels deep, as the sync fetches them.
const triggered = {};
let ids = groups.flatMap(([, items]) => items.flatMap(s => [...triggeredSkillIds(s.functions), ...branchSkillIds(s)]));
for (let depth = 0; depth < 3 && ids.length; depth++) {
  const next = [];
  for (const id of new Set(ids)) {
    if (triggered[id]) continue;
    triggered[id] = await json(String(id).startsWith("np/") ? `/nice/JP/NP/${String(id).slice(3)}?lang=en` : `/nice/JP/skill/${id}?lang=en`);
    next.push(...triggeredSkillIds(triggered[id].functions), ...branchSkillIds(triggered[id]));
  }
  ids = next;
}

console.log(`#${number} ${servant.name}`);
for (const [title, items, values] of groups) {
  console.log(`\n${title}`);
  for (const item of items) {
    const cd = item.coolDown?.at(-1) ? ` (CD ${item.coolDown.at(-1)})` : "";
    const rows = values(item, triggered, traitNames);
    console.log(`  ${item.name}${cd}`);
    const numbered = textWithNumbers(item.detail ?? null, rows);
    console.log(`    text: ${numbered ? numbered.text : `(parts don't line up) ${item.detail}`}`);
    for (const row of rows) console.log(`    ${row.branch ? `[${row.branch}] ` : ""}${valueText(row)}`);
  }
}
