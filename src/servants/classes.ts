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

export interface ServantClass {
  /** The class as the filter uses it: Atlas's name, with every Beast as 'beast'. */
  key: string;
  name: string;
  icon: string;
}

/** In the game's order. */
export const CLASSES: ServantClass[] = [
  { key: "saber", name: "Saber", icon: saber },
  { key: "archer", name: "Archer", icon: archer },
  { key: "lancer", name: "Lancer", icon: lancer },
  { key: "rider", name: "Rider", icon: rider },
  { key: "caster", name: "Caster", icon: caster },
  { key: "assassin", name: "Assassin", icon: assassin },
  { key: "berserker", name: "Berserker", icon: berserker },
  { key: "shielder", name: "Shielder", icon: shielder },
  { key: "ruler", name: "Ruler", icon: ruler },
  { key: "avenger", name: "Avenger", icon: avenger },
  { key: "alterEgo", name: "Alter Ego", icon: alterEgo },
  { key: "moonCancer", name: "Moon Cancer", icon: moonCancer },
  { key: "foreigner", name: "Foreigner", icon: foreigner },
  { key: "pretender", name: "Pretender", icon: pretender },
  { key: "beast", name: "Beast", icon: beast },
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
    order: CLASSES.length,
  };
}
