// From Atlas Academy's servant data to the FGO tables (rae-hub: supabase/migrations/*_fgo.sql).
// Only plain functions, no network: the sync script (sync-atlas.mjs) fetches, these map, and the
// tests (atlas.test.mjs) check them on a saved servant.
//
// Each servant comes from two responses:
// - JP, with Atlas's community English names (`/nice/JP/servant/{id}?lang=en`): everything, the
//   Japanese text (`originalName`, `detail`), and English names where the community has them;
// - NA (`/nice/NA/servant/{id}`), when released there: the official English names and text.
// Skill and Noble Phantasm ids are the same in both, so the English is found by id.

/** Atlas's card numbers (`cards`, a Noble Phantasm's `card`). Newer responses may use names. */
const CARDS = { 1: "arts", 2: "buster", 3: "quick", 4: "extra" };

export function cardName(card) {
  return CARDS[card] ?? String(card);
}

/** 'genderFemale' -> 'Gender Female', 'weakToEnumaElish' -> 'Weak To Enuma Elish'. */
export function traitName(key) {
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The English name: official if NA has it, else the community's if it differs from the JP one. */
function english(jpEn, na) {
  if (na?.name) return { name_en: na.name, name_en_source: "official" };
  const jpName = jpEn.originalName ?? jpEn.name;
  if (jpEn.name && jpEn.name !== jpName) return { name_en: jpEn.name, name_en_source: "community" };
  return { name_en: null, name_en_source: null };
}

/** The highest ascension's image, e.g. faces.ascension["4"]. */
function lastAscension(images) {
  const byAscension = images?.ascension ?? {};
  const keys = Object.keys(byAscension).sort((a, b) => Number(a) - Number(b));
  return keys.length ? byAscension[keys[keys.length - 1]] : null;
}

/** The file name of an Atlas image URL, without its extension: 'skill_00300'. */
function baseName(url) {
  return url.split("/").pop().replace(/\.[a-z]+$/i, "");
}

export function skillIconPath(iconUrl) {
  return iconUrl ? `skills/${baseName(iconUrl)}.webp` : null;
}

/**
 * One servant's rows, and the images it needs.
 * @param jp   the JP response with community English (`?lang=en`)
 * @param na   the NA response, or null when not released there
 * @param namedTraits  Atlas's trait names by id (`export/JP/nice_trait.json`); others are skipped
 */
export function mapServant(jp, na, namedTraits) {
  const naSkills = new Map();
  for (const skill of [...(na?.skills ?? []), ...(na?.classPassive ?? []), ...(na?.appendPassive ?? []).map(a => a.skill)]) {
    naSkills.set(skill.id, skill);
  }
  const naNps = new Map((na?.noblePhantasms ?? []).map(np => [np.id, np]));

  const facePath = `servants/${jp.id}/face.webp`;
  const portraitPath = `servants/${jp.id}/portrait.webp`;
  const faceUrl = lastAscension(jp.extraAssets?.faces);
  const portraitUrl = lastAscension(jp.extraAssets?.charaGraph);

  const servant = {
    id: jp.id,
    collection_no: jp.collectionNo,
    name_jp: jp.originalName ?? jp.name,
    ...english(jp, na),
    class_name: jp.className,
    rarity: jp.rarity,
    attribute: jp.attribute,
    gender: jp.gender,
    cards: jp.cards.map(cardName),
    lv_max: jp.lvMax,
    bond_growth: jp.bondGrowth ?? [],
    face_path: faceUrl ? facePath : null,
    portrait_path: portraitUrl ? portraitPath : null,
    na_released: !!na,
  };

  const skills = new Map();
  const servantSkills = [];
  const images = [];
  if (faceUrl) images.push({ url: faceUrl, path: facePath, kind: "face" });
  if (portraitUrl) images.push({ url: portraitUrl, path: portraitPath, kind: "portrait" });

  const addSkill = (skill, kind, slot, priority) => {
    const naSkill = naSkills.get(skill.id);
    const iconPath = skillIconPath(skill.icon);
    if (!skills.has(skill.id)) {
      skills.set(skill.id, {
        id: skill.id,
        name_jp: skill.originalName ?? skill.name,
        ...english(skill, naSkill),
        ruby: skill.ruby || null,
        detail_jp: skill.detail || null,
        detail_en: naSkill?.detail?.trim() || null,
        cooldown: kind === "passive" ? [] : (skill.coolDown ?? []),
        icon_path: iconPath,
      });
      // Icons are shared (Charisma and its rank-up use the same one): each listed once.
      if (iconPath && !images.some(i => i.path === iconPath)) images.push({ url: skill.icon, path: iconPath, kind: "skill" });
    }
    // A skill in two places of one kind (shouldn't happen) is kept once: the table's key.
    if (servantSkills.some(s => s.skill_id === skill.id && s.kind === kind)) return;
    servantSkills.push({
      servant_id: jp.id,
      skill_id: skill.id,
      kind,
      slot,
      priority,
      cond_ascension: skill.condLimitCount ?? 0,
      cond_quest_id: skill.condQuestId ?? 0,
    });
  };

  for (const skill of jp.skills ?? []) addSkill(skill, "active", skill.num, skill.priority ?? 1);
  (jp.classPassive ?? []).forEach((skill, i) => addSkill(skill, "passive", i + 1, 1));
  // Append skills are numbered 100-104 by Atlas: slots 1-5.
  for (const append of jp.appendPassive ?? []) addSkill(append.skill, "append", append.num - 99, append.priority ?? 1);

  const noblePhantasms = [];
  for (const np of jp.noblePhantasms ?? []) {
    if (noblePhantasms.some(n => n.id === np.id)) continue;
    const naNp = naNps.get(np.id);
    noblePhantasms.push({
      id: np.id,
      servant_id: jp.id,
      priority: np.priority ?? 1,
      cond_quest_id: np.condQuestId ?? 0,
      name_jp: np.originalName ?? np.name,
      ...english(np, naNp),
      ruby: np.ruby || null,
      rank: np.rank || null,
      type_jp: np.type || null,
      type_en: naNp?.type || null,
      card: cardName(np.card),
      detail_jp: np.detail || null,
      detail_en: naNp?.detail?.trim() || null,
      effect_flags: np.effectFlags ?? [],
    });
  }

  const traits = [];
  const servantTraits = [];
  for (const trait of jp.traits ?? []) {
    const key = namedTraits[trait.id];
    if (!key || key === "unknown" || servantTraits.some(t => t.trait_id === trait.id)) continue;
    traits.push({ id: trait.id, key, name_en: traitName(key) });
    servantTraits.push({ servant_id: jp.id, trait_id: trait.id });
  }

  return { servant, skills: [...skills.values()], servantSkills, noblePhantasms, traits, servantTraits, images };
}

// ---- Effects against traits --------------------------------------------------------------------
//
// Read from Atlas's structured functions, not the effect text. A Noble Phantasm's special attack
// names its target trait in its values (which key depends on the function); a buff names, in
// `ckOpIndv`, the enemy traits or states it works against, or for protection, the kinds of debuff
// it guards against (Charm, Burn, all debuffs...). Both count: "effective against" a Charm user
// means dealing more to charmed enemies as much as not getting charmed.

/** NP damage functions with a special attack, and where each keeps its target traits. */
const NP_SPECIAL = {
  damageNpIndividual: sv => [sv.Target],
  damageNpStateIndividualFix: sv => [sv.Target], // against a state, e.g. Poison
  damageNpIndividualSum: sv => sv.TargetList ?? [], // more damage per matching trait
  damageNpAndOrCheckIndividuality: sv => sv.AndCheckIndividualityList ?? [],
};

/**
 * Buffs that count, and on whom: "us" given to the servant or its allies, "enemy" put on enemies
 * (the same buff on oneself is a drawback, e.g. a passive that lowers one's own debuff resistance).
 */
const BUFF_KINDS = {
  upDamage: ["damage_up", "us"],
  upDamageIndividuality: ["damage_up", "us"], // against enemies in a state, e.g. charmed
  upDamageIndividualityActiveonly: ["damage_up", "us"],
  upAtk: ["atk_up", "us"],
  upCriticaldamage: ["crit_up", "us"],
  upGrantInstantdeath: ["death_up", "us"],
  upDefence: ["def_up", "us"],
  avoidState: ["immune", "us"],
  upTolerance: ["resist_up", "us"],
  upToleranceSubstate: ["removal_resist", "us"],
  downTolerance: ["enemy_resist_down", "enemy"],
};

/**
 * The effects against traits in a list of Atlas functions.
 * @returns rows without servant_id: { source, source_id, kind, trait_id, for_allies }
 */
export function effectsOf(functions, source, sourceId, namedTraits) {
  const rows = [];
  const add = (kind, traitId, forAllies) => {
    const key = namedTraits[traitId];
    if (!traitId || !key || key === "unknown") return;
    const existing = rows.find(r => r.kind === kind && r.trait_id === traitId);
    if (existing) existing.for_allies ||= forAllies;
    else rows.push({ source, source_id: sourceId, kind, trait_id: traitId, for_allies: forAllies });
  };
  for (const fn of functions ?? []) {
    const targets = NP_SPECIAL[fn.funcType];
    if (targets) for (const id of targets(fn.svals?.[0] ?? {})) add("np_special", id, false);
    const onEnemy = /^enemy/.test(fn.funcTargetType ?? "");
    const forAllies = /^pt/.test(fn.funcTargetType ?? "");
    for (const buff of fn.buffs ?? []) {
      const [kind, on] = BUFF_KINDS[buff.type] ?? [];
      if (!kind || (on === "enemy") !== onEnemy) continue;
      // Resisting buff removal lists every kind of buff; the first ("all buffs") says it.
      const traits = kind === "removal_resist" ? (buff.ckOpIndv ?? []).slice(0, 1) : (buff.ckOpIndv ?? []);
      for (const trait of traits) add(kind, trait.id, on === "us" && forAllies);
    }
  }
  return rows;
}

/** A CE's row and its icon. `jp` from the JP export with community English, `na` from NA's. */
export function mapCe(jp, na) {
  const faceUrl = jp.extraAssets?.faces?.equip ? Object.values(jp.extraAssets.faces.equip)[0] : null;
  const facePath = `ces/${jp.id}.webp`;
  return {
    ce: {
      id: jp.id,
      collection_no: jp.collectionNo,
      name_jp: jp.originalName ?? jp.name,
      ...english(jp, na),
      detail_jp: jp.skills?.[0]?.detail || null,
      detail_en: na?.skills?.[0]?.detail?.trim() || null,
      face_path: faceUrl ? facePath : null,
    },
    image: faceUrl ? { url: faceUrl, path: facePath, kind: "face" } : null,
  };
}

/**
 * Everything a servant is effective against: its Noble Phantasms (every version), skills (rank-ups
 * too), passives, append skills and its bond CE (`bondCe`: the CE's JP data, or null).
 */
export function mapEffects(jp, bondCe, namedTraits) {
  const rows = [
    ...(jp.noblePhantasms ?? []).flatMap(np => effectsOf(np.functions, "np", np.id, namedTraits)),
    ...(jp.skills ?? []).flatMap(s => effectsOf(s.functions, "skill", s.id, namedTraits)),
    ...(jp.classPassive ?? []).flatMap(s => effectsOf(s.functions, "passive", s.id, namedTraits)),
    ...(jp.appendPassive ?? []).flatMap(a => effectsOf(a.skill.functions, "append", a.skill.id, namedTraits)),
    ...(bondCe?.skills ?? []).flatMap(s => effectsOf(s.functions, "bond_ce", bondCe.id, namedTraits)),
  ];
  // One row per (source, kind, trait): the table's key.
  const unique = new Map();
  for (const row of rows) {
    const key = `${row.source}/${row.source_id}/${row.kind}/${row.trait_id}`;
    const existing = unique.get(key);
    if (existing) existing.for_allies ||= row.for_allies;
    else unique.set(key, { servant_id: jp.id, ...row });
  }
  return [...unique.values()];
}

/** Servants that can be summoned (the game's list), from `basic_servant` exports. */
export function playable(basicServants) {
  return basicServants.filter(s => s.collectionNo > 0 && (s.type === "normal" || s.type === "heroine"));
}
