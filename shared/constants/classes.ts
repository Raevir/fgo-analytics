export enum ServantClass {
  SABER = "SABER",
  ARCHER = "ARCHER",
  LANCER = "LANCER",
  RIDER = "RIDER",
  CASTER = "CASTER",
  ASSASSIN = "ASSASSIN",
  BERSERKER = "BERSERKER",
  RULER = "RULER",
  AVENGER = "AVENGER",
  ALTER_EGO = "ALTER_EGO",
  FOREIGNER = "FOREIGNER",
  PRETENDER = "PRETENDER",
  MOON_CANCER = "MOON_CANCER",
  BEAST = "BEAST",
  SHIELDER = "SHIELDER",
}

export interface ServantClassInfo {
  key: ServantClass
  name: string;
  icon: string;
  grandIcon: string;
}

const getIconPath = (baseClass: string): string => 
  `/media/icons/class/${baseClass.toLowerCase()}.webp`;

const getGrandIconPath = (baseClass: string): string => 
  `/media/icons/class/grand_${baseClass.toLowerCase()}.webp`;

export const SERVANT_CLASSES: Record<ServantClass, ServantClassInfo> = {
  [ServantClass.SABER]: {
    key: ServantClass.SABER,
    name: "Saber",
    icon: getIconPath("saber"),
    grandIcon: getGrandIconPath("saber")
  },
  [ServantClass.ARCHER]: {
    key: ServantClass.ARCHER,
    name: "Archer",
    icon: getIconPath("archer"),
    grandIcon: getGrandIconPath("archer")
  },
  [ServantClass.LANCER]: {
    key: ServantClass.LANCER,
    name: "Lancer",
    icon: getIconPath("lancer"),
    grandIcon: getGrandIconPath("lancer")
  },
  [ServantClass.RIDER]: {
    key: ServantClass.RIDER,
    name: "Rider",
    icon: getIconPath("rider"),
    grandIcon: getGrandIconPath("rider")
  },
  [ServantClass.CASTER]: {
    key: ServantClass.CASTER,
    name: "Caster",
    icon: getIconPath("caster"),
    grandIcon: getGrandIconPath("caster")
  },
  [ServantClass.ASSASSIN]: {
    key: ServantClass.ASSASSIN,
    name: "Assassin",
    icon: getIconPath("assassin"),
    grandIcon: getGrandIconPath("assassin")
  },
  [ServantClass.BERSERKER]: {
    key: ServantClass.BERSERKER,
    name: "Berserker",
    icon: getIconPath("berserker"),
    grandIcon: getGrandIconPath("berserker")
  },
  [ServantClass.RULER]: {
    key: ServantClass.RULER,
    name: "Ruler",
    icon: getIconPath("ruler"),
    grandIcon: getGrandIconPath("ruler")
  },
  [ServantClass.AVENGER]: {
    key: ServantClass.AVENGER,
    name: "Avenger",
    icon: getIconPath("avenger"),
    grandIcon: getGrandIconPath("avenger")
  },
  [ServantClass.ALTER_EGO]: {
    key: ServantClass.ALTER_EGO,
    name: "Alter Ego",
    icon: getIconPath("alter_ego"),
    grandIcon: getGrandIconPath("alter_ego")
  },
  [ServantClass.FOREIGNER]: {
    key: ServantClass.FOREIGNER,
    name: "Foreigner",
    icon: getIconPath("foreigner"),
    grandIcon: getGrandIconPath("foreigner")
  },
  [ServantClass.PRETENDER]: {
    key: ServantClass.PRETENDER,
    name: "Pretender",
    icon: getIconPath("pretender"),
    grandIcon: getGrandIconPath("pretender")
  },
  [ServantClass.MOON_CANCER]: {
    key: ServantClass.MOON_CANCER,
    name: "Moon Cancer",
    icon: getIconPath("moon_cancer"),
    grandIcon: getGrandIconPath("moon_cancer")
  },
  [ServantClass.BEAST]: {
    key: ServantClass.BEAST,
    name: "Beast",
    icon: getIconPath("beast"),
    grandIcon: getGrandIconPath("beast")
  },
  [ServantClass.SHIELDER]: {
    key: ServantClass.SHIELDER,
    name: "Shielder",
    icon: getIconPath("shielder"),
    grandIcon: getGrandIconPath("shielder")
  },
};

export const SERVANT_CLASS_LIST: ServantClassInfo[] =
  Object.values(SERVANT_CLASSES);
