import type { BondCe } from "../api/bondCes";
import type { OwnedServant, ServantSummary } from "../api/catalog";

/** A party's slot with a servant in it, and what it holds. */
export interface Member {
  slot: number;
  servant: ServantSummary;
  owned: OwnedServant | undefined;
  ce: BondCe | null;
  support: boolean;
}

/** One of the party's bond CEs, and what it gives a member (0: it doesn't fit): a percent, or points. */
export interface CeShare {
  ce: BondCe;
  percent: number;
  points: number;
}
