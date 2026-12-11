// Servant classes: the order the game lists them in, their names and icons. Atlas's class names
// (`fgo_servants.class_name`) are camelCase, e.g. 'alterEgo'; the Beasts each have their own
// ('beastEresh', 'unBeastOlgaMarie', ...), so every name starting with "beast" or "unBeast" counts
// as Beast here.
import saber from "../assets/class/saber.webp";
import archer from "../assets/class/archer.webp";
import lancer from "../assets/class/lancer.webp";
import rider from "../assets/class/rider.webp";
import caster from "../assets/class/caster.webp";
import assassin from "../assets/class/assassin.webp";
import berserker from "../assets/class/berserker.webp";
import shielder from "../assets/class/shielder.webp";
import ruler from "../assets/class/ruler.webp";
import avenger from "../assets/class/avenger.webp";
import alterEgo from "../assets/class/alter_ego.webp";
import moonCancer from "../assets/class/moon_cancer.webp";
import foreigner from "../assets/class/foreigner.webp";
import pretender from "../assets/class/pretender.webp";
import beast from "../assets/class/beast.webp";
// A Grand Servant's class icon (from the old app).
import grandSaber from "../assets/class/grand_saber.webp";
import grandArcher from "../assets/class/grand_archer.webp";
import grandLancer from "../assets/class/grand_lancer.webp";
import grandRider from "../assets/class/grand_rider.webp";
import grandCaster from "../assets/class/grand_caster.webp";
import grandAssassin from "../assets/class/grand_assassin.webp";
import grandBerserker from "../assets/class/grand_berserker.webp";
import grandShielder from "../assets/class/grand_shielder.webp";
import grandRuler from "../assets/class/grand_ruler.webp";
import grandAvenger from "../assets/class/grand_avenger.webp";
import grandAlterEgo from "../assets/class/grand_alter_ego.webp";
import grandMoonCancer from "../assets/class/grand_moon_cancer.webp";
import grandForeigner from "../assets/class/grand_foreigner.webp";
import grandPretender from "../assets/class/grand_pretender.webp";
import grandBeast from "../assets/class/grand_beast.webp";

export interface ServantClass {
  /** The class as the filter uses it: Atlas's name, with every Beast as 'beast'. */
  key: string;
  name: string;
  icon: string;
  /** The icon for my Grand Servant of the class. */
  grandIcon: string;
}

/** In the game's order. */
export const CLASSES: ServantClass[] = [
  { key: "saber", name: "Saber", icon: saber, grandIcon: grandSaber },
  { key: "archer", name: "Archer", icon: archer, grandIcon: grandArcher },
  { key: "lancer", name: "Lancer", icon: lancer, grandIcon: grandLancer },
  { key: "rider", name: "Rider", icon: rider, grandIcon: grandRider },
  { key: "caster", name: "Caster", icon: caster, grandIcon: grandCaster },
  { key: "assassin", name: "Assassin", icon: assassin, grandIcon: grandAssassin },
  { key: "berserker", name: "Berserker", icon: berserker, grandIcon: grandBerserker },
  { key: "shielder", name: "Shielder", icon: shielder, grandIcon: grandShielder },
  { key: "ruler", name: "Ruler", icon: ruler, grandIcon: grandRuler },
  { key: "avenger", name: "Avenger", icon: avenger, grandIcon: grandAvenger },
  { key: "alterEgo", name: "Alter Ego", icon: alterEgo, grandIcon: grandAlterEgo },
  { key: "moonCancer", name: "Moon Cancer", icon: moonCancer, grandIcon: grandMoonCancer },
  { key: "foreigner", name: "Foreigner", icon: foreigner, grandIcon: grandForeigner },
  { key: "pretender", name: "Pretender", icon: pretender, grandIcon: grandPretender },
  { key: "beast", name: "Beast", icon: beast, grandIcon: grandBeast },
];

const BY_KEY = new Map(CLASSES.map((c, i) => [c.key, { ...c, order: i }]));

/** The filter's key for one of Atlas's class names. */
export function classKey(className: string): string {
  return /^(un)?beast/i.test(className) ? "beast" : className;
}

/** A class's name, icon and place in the game's order; unknown (new) classes go last. */
export function classInfo(className: string): ServantClass & { order: number } {
  const key = classKey(className);
  return BY_KEY.get(key) ?? {
    key,
    name: key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, c => c.toUpperCase()),
    icon: beast,
    grandIcon: grandBeast,
    order: CLASSES.length,
  };
}
