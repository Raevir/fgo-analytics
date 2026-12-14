// What a sync has to write: Atlas's data as atlas.mjs maps it, compared with what's stored, and what
// of that is worth looking over (texts and values that say something else, new rank-ups).
import { createHash } from "node:crypto";
import { mapCe, mapEffects, mapServant, branchSkillIds, triggeredSkillIds } from "./atlas.mjs";

/** The value as text that's the same however the database orders an object's keys; null and missing alike. */
export function canonical(value) {
  if (value === null || value === undefined) return "null";
  if (Array.isArray(value)) return `[${value.map(canonical).join()}]`;
  if (typeof value !== "object") return JSON.stringify(value);
  const keys = Object.keys(value).filter(k => value[k] !== null && value[k] !== undefined).sort();
  return `{${keys.map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join()}}`;
}

export const same = (a, b) => canonical(a) === canonical(b);

/** Whether the stored row has everything the new one says (it may have more: ids, synced_at). */
export const sameRow = (stored, row) => !!stored && Object.keys(row).every(k => same(stored[k], row[k]));

/** Each table's key, for comparing and for upserts. */
export const KEYS = {
  servants: ["id"],
  skills: ["id"],
  ces: ["id"],
  servantSkills: ["servant_id", "kind", "skill_id"],
  noblePhantasms: ["servant_id", "id"],
  servantTraits: ["servant_id", "trait_id"],
  effects: ["servant_id", "source", "source_id", "kind", "trait_id"],
};
const keyOf = (table, row) => KEYS[table].map(k => row[k]).join("/");
/** Tables whose rows belong to a servant: ones Atlas no longer has are deleted. */
export const OF_SERVANT = ["servantSkills", "noblePhantasms", "servantTraits", "effects"];

/**
 * Everything about a servant that would be stored, without the skills it triggers (each a request of
 * its own): the same for two data versions, nothing of it changed between them.
 */
export function sketch(jp, na, jpCe, naCe, namedTraits) {
  const { images: _, ...mapped } = mapServant(jp, na, namedTraits);
  const skills = [...(jp.skills ?? []), ...(jp.classPassive ?? []), ...(jp.appendPassive ?? []).map(a => a.skill), ...(jp.noblePhantasms ?? [])];
  return canonical({
    ...mapped,
    ce: jpCe ? mapCe(jpCe, naCe).ce : null,
    effects: mapEffects(jp, jpCe, namedTraits),
    triggers: skills.map(s => [...triggeredSkillIds(s.functions), ...branchSkillIds(s)]),
  });
}

/**
 * The rows to write and to delete, by table.
 * @param stored  each table's rows, at least those of the servants in `next`
 * @param next    the same tables as Atlas has them now
 */
export function compare(stored, next) {
  const write = {};
  const remove = {};
  const servantIds = new Set(next.servants.map(s => s.id));
  for (const table of Object.keys(KEYS)) {
    const had = new Map(stored[table].map(row => [keyOf(table, row), row]));
    write[table] = next[table].filter(row => !sameRow(had.get(keyOf(table, row)), row));
    if (!OF_SERVANT.includes(table)) continue;
    const has = new Set(next[table].map(row => keyOf(table, row)));
    remove[table] = stored[table].filter(row => servantIds.has(row.servant_id) && !has.has(keyOf(table, row)));
  }
  return { write, remove };
}

// ---- What to look over ----------------------------------------------------------------------------

const NAMES = ["name_jp", "name_en"];
const TEXTS = [...NAMES, "detail_jp", "detail_en"];
const TEXTS_AND_VALUES = [...TEXTS, "effect_values"];
const pick = (row, fields, place) => ({ ...Object.fromEntries(fields.map(f => [f, row[f] ?? null])), ...(place ? { place } : {}) });

const PLACE = { active: "Skill", append: "Append", passive: "Passive" };
const placeOf = link => `${PLACE[link.kind]} ${link.slot}`;

/** The version a new one follows: of the others, the one with the highest priority not above its own. */
const previous = (row, others) => others
  .filter(o => o.priority <= row.priority)
  .sort((a, b) => b.priority - a.priority || b.cond_quest_id - a.cond_quest_id)[0] ?? null;

/**
 * The changes worth looking over: { kind, source_id, servant_id, what, before, after }. A new servant is
 * one change, not one for each of its skills; one skill several servants share is one too.
 */
export function reviewable(stored, next, write) {
  const changes = [];
  const add = (kind, source_id, servant_id, what, before, after) => changes.push({ kind, source_id, servant_id, what, before, after });
  const servants = new Map(stored.servants.map(s => [s.id, s]));
  const skills = new Map(stored.skills.map(s => [s.id, s]));
  const nextSkills = new Map(next.skills.map(s => [s.id, s]));
  const isNew = id => !servants.has(id);

  for (const row of write.servants) {
    if (isNew(row.id)) add("servant", row.id, row.id, "new", null, pick(row, NAMES));
    else if (!same(pick(servants.get(row.id), NAMES), pick(row, NAMES))) add("servant", row.id, row.id, "changed", pick(servants.get(row.id), NAMES), pick(row, NAMES));
  }

  // Skills that say something else. Whose: the servant that has it, or no one's when several do.
  const owners = new Map();
  for (const link of [...stored.servantSkills, ...next.servantSkills]) {
    if (!owners.has(link.skill_id)) owners.set(link.skill_id, new Map());
    owners.get(link.skill_id).set(link.servant_id, link);
  }
  for (const row of write.skills) {
    const had = skills.get(row.id);
    if (!had || same(pick(had, TEXTS_AND_VALUES), pick(row, TEXTS_AND_VALUES))) continue;
    const links = [...(owners.get(row.id)?.values() ?? [])];
    const place = links[0] && placeOf(links[0]);
    add("skill", row.id, links.length === 1 ? links[0].servant_id : null, "changed", pick(had, TEXTS_AND_VALUES, place), pick(row, TEXTS_AND_VALUES, place));
  }
  // Skills a servant didn't have: mostly rank-ups.
  const hadLinks = new Set(stored.servantSkills.map(l => keyOf("servantSkills", l)));
  for (const link of write.servantSkills) {
    if (isNew(link.servant_id) || hadLinks.has(keyOf("servantSkills", link))) continue;
    const slot = stored.servantSkills.filter(l => l.servant_id === link.servant_id && l.kind === link.kind && l.slot === link.slot && l.kind !== "passive");
    const before = previous(link, slot);
    const beforeSkill = before && skills.get(before.skill_id);
    const skill = nextSkills.get(link.skill_id);
    if (skill) add("skill", link.skill_id, link.servant_id, "new", beforeSkill ? pick(beforeSkill, TEXTS_AND_VALUES, placeOf(link)) : null, pick(skill, TEXTS_AND_VALUES, placeOf(link)));
  }

  const hadNps = new Map(stored.noblePhantasms.map(np => [keyOf("noblePhantasms", np), np]));
  for (const np of write.noblePhantasms) {
    if (isNew(np.servant_id)) continue;
    const had = hadNps.get(keyOf("noblePhantasms", np));
    const after = pick(np, TEXTS_AND_VALUES, "Noble Phantasm");
    if (had) {
      const before = pick(had, TEXTS_AND_VALUES, "Noble Phantasm");
      if (!same(before, after)) add("np", np.id, np.servant_id, "changed", before, after);
      continue;
    }
    const before = previous(np, stored.noblePhantasms.filter(n => n.servant_id === np.servant_id && n.card === np.card));
    add("np", np.id, np.servant_id, "new", before && pick(before, TEXTS_AND_VALUES, "Noble Phantasm"), after);
  }

  const ces = new Map(stored.ces.map(ce => [ce.id, ce]));
  for (const ce of write.ces) {
    const had = ces.get(ce.id);
    if (!had || same(pick(had, TEXTS), pick(ce, TEXTS))) continue;
    const servant = next.servants.find(s => s.bond_ce_id === ce.id);
    add("ce", ce.id, servant?.id ?? null, "changed", pick(had, TEXTS, "Bond CE"), pick(ce, TEXTS, "Bond CE"));
  }
  return changes.map(c => ({ ...c, key: `${c.kind}/${c.source_id}/${c.servant_id ?? "shared"}/${createHash("sha1").update(canonical([c.before, c.after])).digest("hex").slice(0, 16)}` }));
}

// ---- The summary ----------------------------------------------------------------------------------

const FIELD = { name_jp: "Japanese name", name_en: "English name", detail_jp: "Japanese text", detail_en: "English text", effect_values: "values" };

/** A change in words: "Skill 2 has a new version: Charisma of Hope B+", "Noble Phantasm: English text added". */
export function describe({ kind, what, before, after }) {
  const name = after.name_en ?? after.name_jp;
  if (kind === "servant" && what === "new") return "new servant";
  const place = after.place ?? "Name";
  if (what === "new") return `${place} ${before ? "has a new version" : "is new"}: ${name}`;
  const fields = Object.keys(FIELD).filter(f => !same(before[f], after[f]));
  const said = fields.map(f => `${FIELD[f]} ${before[f] === null || before[f] === undefined ? "added" : "changed"}`).join(", ");
  return kind === "servant" ? said : `${place} (${name}): ${said}`;
}

/** What else is written, that there's nothing to look over in: "icon", "traits"… by servant id. */
export function otherData({ write, remove }, changes) {
  const out = new Map();
  const listed = new Set(changes.map(c => `${c.kind}/${c.source_id}`));
  const note = (id, what) => out.set(id, (out.get(id) ?? new Set()).add(what));
  for (const s of write.servants) if (!listed.has(`servant/${s.id}`)) note(s.id, "servant data");
  for (const table of OF_SERVANT) {
    const label = { servantSkills: "skill slots", noblePhantasms: "Noble Phantasm data", servantTraits: "traits", effects: "\"effective against\"" }[table];
    for (const row of [...write[table], ...remove[table]]) {
      if (table === "servantSkills" && listed.has(`skill/${row.skill_id}`)) continue;
      if (table === "noblePhantasms" && listed.has(`np/${row.id}`)) continue;
      note(row.servant_id, label);
    }
  }
  return out;
}
