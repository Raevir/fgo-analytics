// A skill's values at its highest level, as the sync stores them (fgo_skills.effect_values, made by
// skillValues in scripts/atlas.mjs), and how they read. Plain TypeScript with erasable types only,
// so the Node scripts can import it too.

/** How a value reads: "permille" 180 -> 18%, "percent100" 3000 -> 30%, "raw" as is, "none" not shown. */
export type ValueUnit = "permille" | "percent100" | "raw" | "none";

export interface SkillValue {
  /** Who gets it: "self", "party", "one ally", "all enemies"… */
  target: string | null;
  /** Atlas's English name for the buff or effect, e.g. "ATK Up". */
  label: string;
  value: number | null;
  unit: ValueUnit;
  turns: number | null;
  times: number | null;
  /** A chance below 100%, in percent (or one that grows from 100%: see `maxChance`). */
  chance: number | null;
  /** Only for allies with these traits, e.g. ["Knights Of The Round"]. */
  only: string[];
  /** Works against enemies with these traits or states. */
  against: string[];
  /** A function or trigger the mapping doesn't know: shown with its raw value. */
  unknown: boolean;
  /** What a trigger does (a buff that runs another skill, e.g. NP on each Buster attack). */
  from: SkillValue[];
  /**
   * Noble Phantasms: the most it reaches, at NP level 5 ("np") or at 500% overcharge ("oc"), when
   * it grows with either; `value` is then at NP level 1 and 100%. Absent for skills.
   */
  max?: number | null;
  scales?: "np" | "oc" | null;
  /** Noble Phantasms: how many times it works at 500% overcharge, when that grows (`times` is at 100%). */
  maxTimes?: number;
  /** Noble Phantasms: the chance at its most, when it grows, and with what; can pass 100%. */
  maxChance?: number;
  chanceScales?: "np" | "oc";
  /** For a skill that makes you pick an ally: which pick this is for ("If you choose yourself"). */
  branch?: string;
}

function numberText(value: number, unit: ValueUnit): string {
  if (unit === "permille") return `${value / 10}%`;
  if (unit === "percent100") return `${value / 100}%`;
  return String(value);
}

/** The number with its unit: "18%", "15", a range "400%~600%", or "" when it has none. */
export function amountText(row: Pick<SkillValue, "value" | "unit" | "max">): string {
  if (row.value === null || row.unit === "none") return "";
  const low = numberText(row.value, row.unit);
  return row.max != null && row.max !== row.value ? `${low}~${numberText(row.max, row.unit)}` : low;
}

const SCALES_TEXT = { np: "by NP level", oc: "by overcharge" };

/** What a range grows with, for the list: "by NP level", "by overcharge". */
export function scalesText(row: Pick<SkillValue, "max" | "scales">): string {
  if (row.max == null || !row.scales) return "";
  return SCALES_TEXT[row.scales];
}

/** How many times it works: "1", a range "1~5", or "" when it isn't counted. */
export function timesText(row: Pick<SkillValue, "times" | "maxTimes">): string {
  if (!row.times) return "";
  return row.maxTimes ? `${row.times}~${row.maxTimes}` : String(row.times);
}

/** Its chance: "60% chance", a range "60%~100% chance", or "" when it's certain. */
function chanceText(row: Pick<SkillValue, "chance" | "maxChance">): string {
  if (!row.chance) return "";
  return `${row.chance}%${row.maxChance ? `~${row.maxChance}%` : ""} chance`;
}

/** Turns, times, chance and conditions: "3 turns, only Knights Of The Round". */
export function notesText(row: SkillValue): string {
  const scales = scalesText(row);
  // What the chance grows with, unless the amount's range just said the same.
  const chanceScales = row.chanceScales ? SCALES_TEXT[row.chanceScales] : "";
  return [
    scales,
    row.chance && `${chanceText(row)}${chanceScales && chanceScales !== scales ? ` ${chanceScales}` : ""}`,
    row.turns && `${row.turns} turn${row.turns > 1 ? "s" : ""}`,
    row.times && `${timesText(row)} time${(row.maxTimes ?? row.times) > 1 ? "s" : ""}${row.maxTimes ? " by overcharge" : ""}`,
    row.only.length > 0 && `only ${row.only.join(", ")}`,
    row.against.length > 0 && `against ${row.against.slice(0, 3).join(", ")}${row.against.length > 3 ? "…" : ""}`,
  ].filter(Boolean).join(", ");
}

/** What a trigger does, each part once (Oberon's Ending of Dreams repeats some per condition). */
export function triggeredText(row: SkillValue): string {
  return [...new Set(row.from.map(r => valueText({ ...r, target: null })))].join(", ");
}

/** One row in words: "party: ATK Up 20% (3 turns, only Knights Of The Round)". */
export function valueText(row: SkillValue): string {
  const amount = amountText(row);
  const inner = row.from.length ? ` → ${triggeredText(row)}` : "";
  const notes = notesText(row);
  return `${row.target ? `${row.target}: ` : ""}${row.label}${amount ? ` ${amount}` : ""}${inner}${notes ? ` (${notes})` : ""}${row.unknown ? " [?]" : ""}`;
}

/** "(1x/3T/60% chance/20%)": times, turns, chance and amount, as appmedia writes them ("(1回/3T/確率60%)"). */
function bracket(row: SkillValue): string {
  const parts = [
    row.times && `${timesText(row)}x`,
    row.turns && `${row.turns}T`,
    chanceText(row),
    amountText(row),
  ].filter(Boolean);
  return parts.length ? ` (${parts.join("/")})` : "";
}

/** One effect without its target: "[Knights Of The Round] ATK Up (3T/20%)", "Damage Up vs Dragon (3T/50%)". */
function effectText(row: SkillValue): string {
  const only = row.only.length ? `[${row.only.join(", ")}] ` : "";
  const against = row.against.length ? ` vs ${row.against.slice(0, 3).join(", ")}${row.against.length > 3 ? "…" : ""}` : "";
  const inner = row.from.length
    ? ` (${[row.times && `${timesText(row)}x`, row.turns && `${row.turns}T`].filter(Boolean).join("/")}${row.times || row.turns ? ": " : ""}${[...new Set(row.from.map(r => effectText({ ...r, only: [] })))].join(" & ")})`
    : bracket(row);
  return `${only}${row.label}${against}${inner}${row.unknown ? " (?)" : ""}`;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A skill's values as one line, as appmedia's descriptions read: effects on the same target joined
 * by "&", a new target after "+". "Party: ATK Up (3T/18%) & NP (30%) + Self: Stars (15)". Used for
 * the effects the official text has no place for.
 */
export function skillText(values: SkillValue[]): string {
  let text = "";
  let target: string | null | undefined;
  for (const row of values) {
    if (text && row.target === target) text += ` & ${effectText(row)}`;
    else text += `${text ? " + " : ""}${row.target ? `${capital(row.target)}: ` : ""}${effectText(row)}`;
    target = row.target;
  }
  return text;
}

// ---- Numbers in the official text -----------------------------------------------------------------
//
// Atlas's effect text has no numbers ("味方全体の攻撃力をアップ(3ターン)"). Its parts, split at ＋ ＆
// (+ & in English), mostly follow the skill's effects in order: when there are as many parts as
// effects, each part gets its effect's number, as appmedia writes them ("(3ターン/30%)").
//
// When they don't line up:
// - the crit-rate buff newer JP data adds to star skills, which the text doesn't mention, is taken
//   out and shown apart; often the rest then lines up;
// - a placement written by hand (src/data/skillTextPlacement.json) says which part each effect goes
//   in, for the skills no rule fits (two effects in one phrase, "or" choices…);
// - otherwise the text stays as it is, with the numbers shown apart.

/** ＋ ＆ + & between parts, or a new line. Kept, so the text is put back together as it was. */
export const PART_SEPARATOR = /(\s*[＋＆&+]\s*|\n+)/;
/** A bracket with a duration or count: "(3ターン)", "(1回・3ターン)", "(3 turns)". */
const DURATION = /[(（][^()（）]*(?:ターン|回|turns?|times?)[^()（）]*[)）]/g;
/** Atlas's value placeholder in some texts (append skills): "性能を{{1:Value:m}}%アップする". */
const PLACEHOLDER = /\{\{[^}]*\}\}%?/;
/** How the text names critical rate, when it does. */
const MENTIONS_CRIT_RATE = /クリティカル発生率|Critical (Hit )?Rate|Critical Star Rate/i;

/** For each effect, the part of the text (from 0) its number goes in, or null to show it apart. */
export type Placement = (number | null)[];

/** The text with numbers in it, and the effects whose numbers didn't find a place in it. */
export interface NumberedText {
  text: string;
  apart: SkillValue[];
}

/** An effect's number as it goes into the text: "30%", "15", or a trigger's "NP 10%". */
function partAmount(row: SkillValue): string {
  if (row.from.length) {
    // Only what has a number ("NP 10%"): a bare name (Stun) adds nothing the text doesn't say.
    const withNumbers = row.from.filter(r => amountText(r));
    return [...new Set(withNumbers.map(r => `${r.label} ${amountText(r)}`))].join(", ");
  }
  return amountText(row);
}

/** Whether a part already has the number, as a whole number: "1" in "チャージを1進める", not in "10". */
function saysAlready(part: string, amount: string): boolean {
  const number = amount.replace(/%$/, "");
  if (!/^\d+(\.\d+)?$/.test(number)) return false;
  return new RegExp(`(^|[^0-9.])${number.replace(".", "\\.")}(?![0-9.])`).test(part);
}

/** A count that grows, as a range in the part's bracket: "(1回・3ターン)" -> "(1~5回・3ターン)". */
function withTimes(part: string, row: SkillValue): string {
  if (!row.maxTimes) return part;
  const count = new RegExp(`(?<![0-9.])${row.times}(\\s*)(回|times?)`);
  return part.replace(DURATION, duration => duration.replace(count, (_, gap: string, unit: string) =>
    `${timesText(row)}${gap}${unit === "time" ? "times" : unit}`));
}

/** Puts a number in a part: in its duration bracket ("(3ターン/30%)"), else after it ("(30%)"). */
function withAmount(text: string, row: SkillValue): string {
  const part = withTimes(text, row);
  const amount = partAmount(row);
  // Nothing to add when the text says it already ("スキルのチャージを1進める").
  if (!amount || saysAlready(part, amount)) return part;
  if (PLACEHOLDER.test(part)) return part.replace(PLACEHOLDER, amount);
  const last = [...part.matchAll(DURATION)].at(-1);
  if (last?.index !== undefined) {
    const close = last.index + last[0].length - 1;
    return `${part.slice(0, close)}/${amount}${part.slice(close)}`;
  }
  // No bracket: after the text, before a closing note or full stop
  // ("…リチャージ (20%~50%)<オーバーチャージで効果アップ>", "…for 3 turns (18%).").
  const end = part.match(/\s*(<[^<>]*>|[.。])\s*$/)?.index ?? part.length;
  return `${part.slice(0, end)} (${amount})${part.slice(end)}`;
}

/** The text with each effect put in its part; null when the placement doesn't fit the text. */
function place(text: string, values: SkillValue[], placement: Placement): NumberedText | null {
  const pieces = text.split(PART_SEPARATOR);
  const partCount = Math.ceil(pieces.length / 2);
  if (placement.length !== values.length) return null;
  if (placement.some(p => p !== null && (!Number.isInteger(p) || p < 0 || p >= partCount))) return null;
  const apart: SkillValue[] = [];
  values.forEach((row, i) => {
    const part = placement[i];
    if (part === null) apart.push(row);
    else pieces[part * 2] = withAmount(pieces[part * 2], row);
  });
  return { text: pieces.join(""), apart };
}

/**
 * The official text with each effect's number in it, or null when its parts don't line up.
 * @param placement  written by hand for a skill no rule fits; used when it fits the text
 */
export function textWithNumbers(text: string | null, values: SkillValue[], placement?: Placement): NumberedText | null {
  if (!text || values.length === 0) return null;
  if (placement) {
    const placed = place(text, values, placement);
    if (placed) return placed;
  }
  const parts = text.split(PART_SEPARATOR).filter((_, i) => i % 2 === 0);
  if (parts.some(p => !p.trim())) return null;
  const inOrder = (shown: boolean[]) => {
    let next = 0;
    return place(text, values, shown.map(s => (s ? next++ : null)));
  };
  if (parts.length === values.length) return inOrder(values.map(() => true));
  // The crit-rate buff the text doesn't mention: apart, and the rest in order.
  if (!MENTIONS_CRIT_RATE.test(text)) {
    const shown = values.map(r => r.label !== "Critical Hit Rate Up");
    if (shown.filter(Boolean).length === parts.length) return inOrder(shown);
  }
  return null;
}
