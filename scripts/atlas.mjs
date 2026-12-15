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

/**
 * Name readings (katakana) where Atlas's doesn't fit the name, so its furigana can't be placed: none,
 * just part of it, or more than it (scripts/furigana.mjs). By collection number.
 */
export const RUBY_FIXES = {
  37: "ショカツコウメイ・エルメロイニセイ",
  140: "ヴラドサンセイ",
  241: "シバイ・ライネス",
  289: "アビゲイル・ウィリアムズ・ナツ",
  385: "アメノマジョトネリコ",
};

/** The Japanese name's reading, for its furigana: only for a name with kanji in it. */
function nameRuby(jp) {
  const name = jp.originalName ?? jp.name;
  if (!/[\u3400-\u9fff\u3005]/.test(name)) return null;
  return RUBY_FIXES[jp.collectionNo] ?? (jp.ruby && jp.ruby !== name ? jp.ruby : null);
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

/** Atlas's number formats in effect text placeholders: "m" per mille (500 -> 50), "y" per hundred. */
const PLACEHOLDER_FORMAT = { m: v => v / 10, y: v => v / 100 };

/**
 * Effect text with Atlas's number placeholders filled in: "性能を{{1:Value:m}}%アップする" ->
 * "性能を50%アップする". `{{n:Key:format}}` is the n-th function's value (`svalOf`: a skill's
 * highest level, a Noble Phantasm's NP level 1). One that can't be read is left for the app (X).
 */
export function fillPlaceholders(text, functions, svalOf = fn => fn.svals?.at(-1)) {
  if (!text) return text;
  return text.replace(/\{\{(\d+):(\w+):?(\w*)\}\}/g, (whole, n, key, format) => {
    const fn = functions?.[Number(n) - 1];
    const value = fn ? svalOf(fn)?.[key] : undefined;
    if (typeof value !== "number") return whole;
    return String((PLACEHOLDER_FORMAT[format] ?? (v => v))(value));
  });
}

export function skillIconPath(iconUrl) {
  return iconUrl ? `skills/${baseName(iconUrl)}.webp` : null;
}

/**
 * One servant's rows, and the images it needs.
 * @param jp   the JP response with community English (`?lang=en`)
 * @param na   the NA response, or null when not released there
 * @param namedTraits  Atlas's trait names by id (`export/JP/nice_trait.json`); others are skipped
 * @param triggered  skills that its skills' buffs trigger, by id (`triggeredSkillIds`), for their values
 */
export function mapServant(jp, na, namedTraits, triggered = {}) {
  const naSkills = new Map();
  for (const skill of [...(na?.skills ?? []), ...(na?.classPassive ?? []), ...(na?.appendPassive ?? []).map(a => a.skill)]) {
    naSkills.set(skill.id, skill);
  }
  const naNps = new Map((na?.noblePhantasms ?? []).map(np => [np.id, np]));

  const facePath = `servants/${jp.id}/face.webp`;
  // Full size (512 × 724): a new name, so nothing keeps showing the smaller one from its cache.
  const portraitPath = `servants/${jp.id}/portrait-512.webp`;
  const faceUrl = lastAscension(jp.extraAssets?.faces);
  const portraitUrl = lastAscension(jp.extraAssets?.charaGraph);

  const servant = {
    id: jp.id,
    collection_no: jp.collectionNo,
    name_jp: jp.originalName ?? jp.name,
    ruby: nameRuby(jp),
    ...english(jp, na),
    class_name: jp.className,
    rarity: jp.rarity,
    attribute: jp.attribute,
    gender: jp.gender,
    cards: jp.cards.map(cardName),
    lv_max: jp.lvMax,
    // Its cost in a party (16 for 5 stars, 12 for 4... Mash 0).
    cost: jp.cost ?? 0,
    bond_growth: jp.bondGrowth ?? [],
    face_path: faceUrl ? facePath : null,
    portrait_path: portraitUrl ? portraitPath : null,
    face_thumbhash: null,
    portrait_thumbhash: null,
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
        // The functions are the same in JP and NA (same ids): JP's fill both texts.
        detail_jp: fillPlaceholders(skill.detail, skill.functions) || null,
        detail_en: fillPlaceholders(naSkill?.detail?.trim(), skill.functions) || null,
        cooldown: kind === "passive" ? [] : (skill.coolDown ?? []),
        icon_path: iconPath,
        icon_thumbhash: null,
        effect_values: skillWithBranchesValues(skill, triggered, namedTraits),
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
      detail_jp: fillPlaceholders(np.detail, np.functions, fn => fn.svals?.[0]) || null,
      detail_en: fillPlaceholders(naNp?.detail?.trim(), np.functions, fn => fn.svals?.[0]) || null,
      effect_flags: np.effectFlags ?? [],
      effect_values: npValues(np.functions, triggered, namedTraits),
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
  const portraitUrl = jp.extraAssets?.charaGraph?.equip ? Object.values(jp.extraAssets.charaGraph.equip)[0] : null;
  const facePath = `ces/${jp.id}.webp`;
  const portraitPath = `ces/${jp.id}-portrait-512.webp`;
  return {
    ce: {
      id: jp.id,
      collection_no: jp.collectionNo,
      name_jp: jp.originalName ?? jp.name,
      ...english(jp, na),
      detail_jp: fillPlaceholders(jp.skills?.[0]?.detail, jp.skills?.[0]?.functions) || null,
      detail_en: fillPlaceholders(na?.skills?.[0]?.detail?.trim(), jp.skills?.[0]?.functions) || null,
      face_path: faceUrl ? facePath : null,
      face_thumbhash: null,
      portrait_path: portraitUrl ? portraitPath : null,
      portrait_thumbhash: null,
    },
    image: faceUrl ? { url: faceUrl, path: facePath, kind: "face" } : null,
    portraitImage: portraitUrl ? { url: portraitUrl, path: portraitPath, kind: "portrait" } : null,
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

// ---- Skill values ------------------------------------------------------------------------------
//
// What a skill does, with its numbers, at its highest level (the last of `svals`: level 10 for
// active and append skills, the only one for passives). Read from the structured functions, as the
// effects above; the effect text has no numbers. Each Atlas value has its own unit, set by the
// function or buff type: most buffs are per mille (180 = 18%), NP gains per hundred (3000 = 30%),
// stars, HP and flat damage are plain numbers, and some (Invincible, card type change) have none.

/** How a value reads: "permille" -> %, "percent100" -> %, "raw" as is, "none" not shown. */
const BUFF_UNITS = {
  regainNp: "percent100",
  regainStar: "raw",
  regainHp: "raw",
  addDamage: "raw",
  subSelfdamage: "raw",
  upChagetd: "raw",
  shortenSkillAfterUseSkill: "raw",
  guts: "raw",
  addMaxhp: "raw",
  subMaxhp: "raw",
  reduceHp: "raw",
  multiattack: "raw", // hits times this
  downNpturnval: "raw", // enemies' NP charge per turn
  // Their value is a trait, field or card id, not an amount.
  addIndividuality: "none",
  fieldIndividuality: "none",
  subFieldIndividuality: "none",
  toFieldChangeField: "none",
  changeCommandCardType: "none",
  overwriteSvtCardType: "none",
  tdTypeChange: "none",
  tdTypeChangeArts: "none",
  tdTypeChangeBuster: "none",
  tdTypeChangeQuick: "none",
  overwriteClassRelation: "none",
  overwriteBattleclass: "none",
  buffConvert: "none",
  fixCommandcard: "none",
  avoidance: "none",
  invincible: "none",
  pierceInvincible: "none",
  breakAvoidance: "none",
  specialInvincible: "none",
  avoidState: "none",
  donotAct: "none",
  donotSkill: "none",
  donotNoble: "none",
  donotActCommandtype: "none",
  donotRecovery: "none",
  avoidInstantdeath: "none",
  avoidanceAttackDeathDamage: "none",
  avoidFunctionExecuteSelf: "none",
  pierceDefence: "none",
  pierceSpecialInvincible: "none",
};

/**
 * Buffs that run another skill when something happens (attackAfterFunction, delayFunction,
 * npattackPrevBuff…): their value is that skill's id, and that skill's values are shown instead.
 */
const NOT_TRIGGERS = new Set(["avoidFunctionExecuteSelf"]); // a state (Aoko's Plot Armor), not a trigger
const isTrigger = type => /Function|PrevBuff/.test(type ?? "") && !NOT_TRIGGERS.has(type);

/**
 * Counters (Bazett's Fragarach): run a Noble Phantasm when hit; its id in `CounterId`, at NP level
 * `CounterLv`. Kept with the triggered skills under "np/<id>".
 */
const COUNTER_BUFF = "counterFunction";

/** The skill a trigger runs, and at what level: in SkillID / SkillLV (npattackPrevBuff), else Value / Value2. */
const triggeredSkill = sv => ({ id: sv.SkillID ?? sv.Value, level: sv.SkillLV ?? sv.Value2 ?? 1 });

/** Functions that aren't buffs: their label and unit. Others are kept with their raw value, flagged. */
const FUNCS = {
  gainNp: ["NP", "percent100"],
  lossNp: ["NP loss", "percent100"],
  gainNpFromTargets: ["NP drain", "percent100"],
  gainStar: ["Stars", "raw"],
  lossStar: ["Star loss", "raw"],
  gainHp: ["Restore HP", "raw"],
  gainHpPer: ["Restore HP", "permille"],
  lossHp: ["HP loss", "raw"],
  lossHpSafe: ["HP loss", "raw"],
  shortenSkill: ["Cooldowns", "raw"],
  extendSkill: ["Enemy cooldowns", "raw"],
  subState: ["Remove effects", "none"],
  instantDeath: ["Instant death", "none"],
  forceInstantDeath: ["Instant death", "none"],
  gainNpBuffIndividualSum: ["NP per enemy with the effect", "percent100"],
  gainNpIndividualSum: ["NP per target with the trait", "percent100"],
  gainNpTargetSum: ["NP per target", "percent100"],
  gainMultiplyNp: ["Multiply NP", "permille"],
  gainHpFromTargets: ["HP drain", "raw"],
  lossHpPerSafe: ["HP loss", "permille"],
  delayNpturn: ["Enemy NP charge down", "raw"],
  extendBuffturn: ["Extend buffs (turns)", "raw"],
  shortenBuffcount: ["Shorten buffs (times)", "raw"],
  transformServant: ["Transform", "none"],
  moveState: ["Move effects", "none"],
  moveToLastSubmember: ["Move to the back line", "none"],
  absorbNpturn: ["Absorb NP from other allies", "none"],
  // A servant's own gauge (Beni-Enma's fullness): its amount in BattlePointValue.
  addBattlePoint: ["Gauge up", "raw", "BattlePointValue"],
  subBattlePoint: ["Gauge down", "raw", "BattlePointValue"],
  fixCommandcard: ["Lock the party's cards", "none"],
  damageNpCounter: ["Counter damage", "permille"],
  gainNpFromOtherUsedNpValue: ["NP from the NP allies use", "permille"],
  hastenNpturnFromOtherUsedNpturn: ["NP charge from allies' NP use", "permille"],
  extendUserEquipSkill: ["Mystic Code cooldowns", "raw"],
  cardReset: ["Shuffle cards", "none"],
};

/** Functions with no effect on a player's servant (an enemy's own NP turns, bookkeeping, event drops): left out. */
const SKIPPED_FUNCS = new Set(["hastenNpturn", "none", "displayBuffstring", "eventDropUp", "eventPointUp", "friendPointUp", "qpDropUp", "servantFriendshipUp", "userEquipExpUp", "expUp", "qpUp"]);

const TARGETS = {
  self: "self",
  ptOne: "one ally",
  ptAll: "party",
  ptOther: "other allies",
  ptOneOther: "one other ally",
  ptFull: "party incl. sub",
  ptselectOneSub: "one ally",
  enemy: "one enemy",
  enemyAll: "all enemies",
  enemyOtherFull: "other enemies",
};

/**
 * Noble Phantasm damage, as a "Damage" effect; the special attack part (against a trait or a
 * state) is an effect of its own, its multiplier in `Correction`. Values per mille (4000 = 400%).
 */
const NP_DAMAGE = {
  damageNp: "Damage",
  damageNpPierce: "Damage (ignores DEF)",
  damageNpIndividual: "Damage",
  damageNpIndividualSum: "Damage",
  damageNpStateIndividualFix: "Damage",
  damageNpAndOrCheckIndividuality: "Damage",
  damageNpHpratioLow: "Damage (more at low HP)",
  damageNpRare: "Damage",
  damageNpBattlePointPhase: "Damage",
};

/** The traits a special attack aims at, by function (as NP_SPECIAL above). */
const specialTargets = (fn, sv) => (NP_SPECIAL[fn.funcType]?.(sv) ?? []).filter(Boolean);

/**
 * The rows one function gives at one set of values (`sv`): usually one, two for a Noble
 * Phantasm's special attack (damage, then the special attack's multiplier).
 */
function functionRows(fn, sv, triggered, traitNames) {
  const base = {
    target: TARGETS[fn.funcTargetType] ?? fn.funcTargetType,
    turns: sv.Turn > 0 ? sv.Turn : null,
    times: sv.Count > 0 ? sv.Count : null,
    chance: sv.Rate > 0 && sv.Rate < 1000 ? sv.Rate / 10 : null,
    // Only for allies with these traits (Knight of Utopia: Knights of the Round).
    only: (fn.functvals ?? []).map(t => traitName(t.name)),
    max: null,
    scales: null,
  };
  const buff = fn.buffs?.[0];
  if (buff) {
    // Traits Atlas hasn't named ("unknown") say nothing: left out.
    const against = (buff.ckOpIndv ?? []).filter(t => t.name && t.name !== "unknown").map(t => traitName(t.name));
    if (buff.type === COUNTER_BUFF) {
      const np = triggered[`np/${sv.CounterId}`];
      const level = (sv.CounterLv ?? 1) - 1;
      const inner = np ? skillValues(np.functions.map(f => ({ ...f, svals: f.svals.slice(0, level + 1) })), triggered, traitNames) : [];
      return [{ ...base, label: buff.name, value: null, unit: "none", against, unknown: !np, from: inner }];
    }
    if (isTrigger(buff.type)) {
      const { id, level: lv } = triggeredSkill(sv);
      const skill = triggered[id];
      const level = lv - 1;
      const inner = skill ? skillValues(skill.functions.map(f => ({ ...f, svals: f.svals.slice(0, level + 1) })), triggered) : [];
      return [{ ...base, label: buff.name, value: null, unit: "none", against, unknown: !skill, from: inner }];
    }
    const unit = BUFF_UNITS[buff.type] ?? "permille";
    return [{ ...base, label: buff.name, value: unit === "none" ? null : (sv.Value ?? null), unit, against, unknown: false, from: [] }];
  }
  const plain = { ...base, turns: null, times: null, against: [], unknown: false, from: [] };
  const damage = NP_DAMAGE[fn.funcType];
  if (damage) {
    const rows = [{ ...plain, label: damage, value: sv.Value ?? null, unit: "permille" }];
    if (sv.Correction) {
      const traits = specialTargets(fn, sv).map(id => traitName(traitNames[id] ?? String(id)));
      const label = fn.funcType === "damageNpIndividualSum" ? "Special attack per trait" : "Special attack";
      rows.push({ ...plain, label, value: sv.Correction, unit: "permille", against: traits });
    }
    return rows;
  }
  const [label, unit, key = "Value"] = FUNCS[fn.funcType] ?? [fn.funcType, "raw"];
  return [{ ...plain, label, value: unit === "none" ? null : (sv[key] ?? null), unit, unknown: !FUNCS[fn.funcType] }];
}

/** The functions that count: not skipped, not hidden (no name), each once. */
function shownFunctions(functions) {
  const seen = new Set();
  return (functions ?? []).filter(fn => {
    if (SKIPPED_FUNCS.has(fn.funcType)) return false;
    // Hidden parts (no name) are bookkeeping, e.g. a counter inside a triggered skill.
    if (fn.buffs?.[0] && !fn.buffs[0].name) return false;
    // Some skills repeat a function word for word (Scapegoat's Target Focused): listed once.
    const key = JSON.stringify([fn.funcType, fn.funcTargetType, fn.functvals, fn.buffs?.[0]?.id ?? fn.buffs?.[0]?.type, fn.svals?.at(-1)]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * The values of a skill's functions at its highest level (level 10; a passive's only one).
 * @param triggered  skills that buffs trigger, by id (Atlas's `/nice/JP/skill/{id}`); a trigger
 *                   whose skill isn't given is shown without its values.
 * @returns rows: { target, label, value, unit, turns, times, chance, only, against, unknown, from,
 *          max, scales } (`max`, `scales`, `maxTimes`, `maxChance` and `chanceScales` only for Noble Phantasms: see npValues)
 */
export function skillValues(functions, triggered = {}, traitNames = {}) {
  return shownFunctions(functions).flatMap(fn => functionRows(fn, fn.svals?.at(-1) ?? {}, triggered, traitNames));
}

/** A Noble Phantasm function's chance as a range, when it grows with the NP level or overcharge. */
function chanceRange(fn) {
  const from = fn.svals?.[0]?.Rate;
  // From 0: it doesn't happen at all at 100% overcharge, rather than by chance.
  if (!(from > 0)) return {};
  for (const [chanceScales, to] of [["np", fn.svals.at(-1).Rate], ["oc", fn.svals5?.[0]?.Rate]]) {
    if (to > from) return { chance: from / 10, maxChance: to / 10, chanceScales };
  }
  return {};
}

/**
 * The values of a Noble Phantasm's functions, from NP level 1 at 100% overcharge to the most they
 * reach: `max` is the value at NP level 5 when it grows with the level (damage, mostly), else at
 * 500% overcharge when it grows with that (`scales`: "np" or "oc"; null when it's fixed).
 * `maxTimes` is how many times it works at 500% overcharge, only when that grows (Castoria's
 * Anti-Enforcement DEF: 1 to 5). `maxChance` is the same for its chance, with what that grows with
 * (`chanceScales`); it can pass 100% (a Stun at 80% to 160%: the rest works against resistance).
 */
export function npValues(functions, triggered = {}, traitNames = {}) {
  return shownFunctions(functions).flatMap(fn => {
    const first = functionRows(fn, fn.svals?.[0] ?? {}, triggered, traitNames);
    // Each value on its own: a special attack's damage grows with the level, its bonus with overcharge.
    const tops = [
      ["np", fn.svals?.at(-1)],
      ["oc", fn.svals5?.[0]],
    ].map(([scales, sv]) => [scales, sv ? functionRows(fn, sv, triggered, traitNames) : []]);
    const overcharged = tops[1][1];
    const chance = chanceRange(fn);
    return first.map((one, i) => {
      const times = overcharged.length === first.length ? overcharged[i].times : null;
      const row = { ...one, ...chance, ...(one.times && times > one.times ? { maxTimes: times } : {}) };
      for (const [scales, top] of tops) {
        const value = top.length === first.length ? top[i].value : row.value;
        if (value !== row.value && row.value !== null && value !== null) return { ...row, max: value, scales };
      }
      return row;
    });
  });
}

/** Skill ids that a list of functions' buffs trigger, to fetch before calling skillValues. */
export function triggeredSkillIds(functions) {
  const ids = new Set();
  for (const fn of functions ?? []) {
    const type = fn.buffs?.[0]?.type;
    // Every level and overcharge: a Noble Phantasm's trigger can point at a different skill for
    // each (read at NP level 1 and at its most), so all of them are fetched.
    const svals = [fn.svals, fn.svals2, fn.svals3, fn.svals4, fn.svals5].flatMap(list => list ?? []);
    for (const sv of svals) {
      if (type === COUNTER_BUFF && Number.isInteger(sv.CounterId)) ids.add(`np/${sv.CounterId}`);
      else if (isTrigger(type)) {
        const { id } = triggeredSkill(sv);
        if (Number.isInteger(id) && id > 0) ids.add(id);
      }
    }
  }
  return [...ids];
}

/** What a skill that makes you pick an ally does for each pick (Passionlip's Princess Order). */
const BRANCH_LABEL = {
  "isSelfTarget:0": "If another ally is chosen",
  "isSelfTarget:1": "If you choose yourself",
};

/** The skills a skill's branches run (`script.condBranchSkillInfo`), to fetch with the triggered ones. */
export function branchSkillIds(skill) {
  return (skill?.script?.condBranchSkillInfo ?? []).map(b => b.skillId).filter(id => Number.isInteger(id) && id > 0);
}

/**
 * A skill's values, its branches' too: a skill that makes you pick an ally has no functions of its
 * own, but one skill per pick; each of their values says which pick it's for (`branch`).
 */
export function skillWithBranchesValues(skill, triggered = {}, traitNames = {}) {
  const own = skillValues(skill.functions, triggered, traitNames);
  const branches = skill.script?.condBranchSkillInfo ?? [];
  if (branches.length === 0) return own;
  return [
    ...own,
    ...branches.flatMap(b => {
      const branchSkill = triggered[b.skillId];
      const branch = BRANCH_LABEL[`${b.condType}:${(b.condValue ?? []).join(",")}`] ?? b.detailText ?? b.condType;
      if (!branchSkill) return [{ target: null, label: branch, value: null, unit: "none", turns: null, times: null, chance: null, only: [], against: [], unknown: true, from: [], max: null, scales: null, branch }];
      return skillValues(branchSkill.functions, triggered, traitNames).map(row => ({ ...row, branch }));
    }),
  ];
}
