// The party's buffs (synergy.ts): each once, with its total and who gives how much of it. Offensive
// (damage, NP, stars) and defensive ones (what keeps the party alive) are groups that fold, the
// defensive folded at first; each has three lists: for everyone, for some, for one ally. A tap on a
// buff shows the skills it comes from.
import { useMemo, useState } from "react";
import { ThumbHashImage } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import type { ServantSummary } from "../api/catalog";
import type { ServantDetail } from "../api/servant";
import { amountText, notesText, timesText, triggeredText } from "../api/skillValues";
import { displayName, type Lang } from "../servants/filter";
import { addAmounts, buffsGiven, partyBuffs, type PartyBuff } from "./synergy";

/** A filled slot. */
interface BuffedMember {
  slot: number;
  servant: ServantSummary;
}

interface PartyBuffsProps {
  members: BuffedMember[];
  /** Each member in full, as they load; null: couldn't be, its buffs are left out. */
  details: Map<number, ServantDetail | null>;
  lang: Lang;
  faceUrl: (path: string) => string;
}

const HEADING = "text-xs font-semibold tracking-wide text-gray-400 uppercase sm:text-sm";
const SCOPES: [PartyBuff["scope"], string][] = [["everyone", "Everyone"], ["some", "Some"], ["one", "One ally"]];

export function PartyBuffs({ members, details, lang, faceUrl }: PartyBuffsProps) {
  const loaded = members.every(m => details.has(m.servant.id));
  const buffs = useMemo(() => partyBuffs(members.flatMap(m => {
    const d = details.get(m.servant.id);
    return d ? [{ slot: m.slot, traits: d.traits.map(t => t.name), gives: buffsGiven(d, m.slot) }] : [];
  })), [members, details]);
  if (!members.length) return null;

  const bySlot = new Map(members.map(m => [m.slot, m.servant]));
  const shared = { bySlot, lang, faceUrl };
  return (
    <section className="@container space-y-2" aria-label="Buffs">
      <h2 className={HEADING}>Buffs</h2>
      {!loaded ? <p className="text-sm text-gray-500 sm:text-base">Loading…</p>
        : !buffs.length ? <p className="text-sm text-gray-500 sm:text-base">None</p>
        : (
          <>
            <Group title="Offensive" startOpen buffs={buffs.filter(b => !b.defensive)} {...shared} />
            <Group title="Defensive" buffs={buffs.filter(b => b.defensive)} {...shared} />
          </>
        )}
    </section>
  );
}

/** Offensive or defensive: a heading that folds its lists. */
function Group({ title, startOpen = false, buffs, ...shared }: Shared & { title: string; startOpen?: boolean; buffs: PartyBuff[] }) {
  const [open, setOpen] = useState(startOpen);
  if (!buffs.length) return null;
  return (
    <div className="space-y-1">
      <h3>
        <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="flex min-h-11 items-center gap-2 text-base font-semibold text-gray-100 hover:text-white sm:min-h-10 sm:text-lg">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={`h-3.5 w-3.5 text-gray-400 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>
            <path d="m9 6 6 6-6 6" />
          </svg>
          <span>{title}<span className="font-normal text-gray-500 tabular-nums"> · {buffs.length}</span></span>
        </button>
      </h3>
      {open && <Scopes buffs={buffs} {...shared} />}
    </div>
  );
}

interface Shared {
  bySlot: Map<number, ServantSummary>;
  lang: Lang;
  faceUrl: (path: string) => string;
}

/** The three lists, side by side where there's room; only the ones with something in them. */
function Scopes({ buffs, ...shared }: Shared & { buffs: PartyBuff[] }) {
  return (
    <div className="grid items-start gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
      {SCOPES.map(([scope, title]) => {
        const list = buffs.filter(b => b.scope === scope);
        return list.length > 0 && (
          <section key={scope} className="min-w-0 rounded-xl bg-white/[0.03] px-1 pt-3 pb-1" aria-label={title}>
            <h4 className="px-2 pb-1 text-sm font-medium text-gray-400 sm:text-base">{title}</h4>
            <ul className="divide-y divide-white/[0.05]">
              {list.map(b => <BuffRow key={b.key} buff={b} {...shared} />)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function BuffRow({ buff, bySlot, lang, faceUrl }: Shared & { buff: PartyBuff }) {
  const [open, setOpen] = useState(false);
  const { given, total, turns, receivers, scope } = buff;
  const first = given[0].row;
  const nameOf = (slot: number) => { const s = bySlot.get(slot); return s ? displayName(s, lang) : ""; };
  const face = (slot: number, size: string) => {
    const servant = bySlot.get(slot);
    return servant?.face_path
      ? <ThumbHashImage src={faceUrl(servant.face_path)} placeholderUrl={thumbHashUrl(servant.face_thumbhash)} alt={nameOf(slot)} title={nameOf(slot)} loading="lazy" className={`${size} shrink-0 rounded-md`} />
      : <span className={`${size} shrink-0 rounded-md bg-white/[0.06]`} />;
  };
  const givers = [...new Set(given.map(g => g.giver))];
  // One with no amount of its own says what it does instead ("NP 10%" on each attack).
  const amount = total ? amountText(total) : given.length === 1 && first.from.length ? triggeredText(first) : "";
  const chance = first.chance ? `${first.chance}%${first.maxChance ? `~${first.maxChance}%` : ""} chance` : "";
  // How many times it works, when they all say the same ("1~5 times").
  const counts = new Set(given.map(g => timesText(g.row)));
  const count = counts.size === 1 ? [...counts][0] : "";
  const times = count && `${count} time${count === "1" ? "" : "s"}`;
  const lasts = turns ? `${turns[0]}${turns[1] > turns[0] ? `~${turns[1]}` : ""} turn${turns[1] > 1 ? "s" : ""}` : "";
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="block w-full min-w-0 rounded-lg px-2 py-2 text-left hover:bg-white/[0.04]">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 text-sm text-gray-100 sm:text-base">
            {buff.label}{amount && <span className="font-semibold text-white tabular-nums"> {amount}</span>}
          </span>
          <span className="ml-auto shrink-0 text-xs text-gray-500 tabular-nums sm:text-sm">{[chance, times, lasts].filter(Boolean).join(" · ")}</span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          {givers.map(slot => {
            // How much of it is this one's, when several give it.
            const own = addAmounts(given.filter(g => g.giver === slot).map(g => g.row));
            return (
              <span key={slot} className="flex items-center gap-1.5 text-xs text-gray-300 tabular-nums sm:text-sm">
                {face(slot, "size-7 sm:size-8")}
                {givers.length > 1 && own && amountText(own)}
              </span>
            );
          })}
          {scope === "some" && (
            <span className="flex flex-wrap items-center gap-1">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-gray-500" aria-label="for"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              {receivers.map(slot => <span key={slot} className="flex">{face(slot, "size-6 sm:size-7")}</span>)}
            </span>
          )}
        </span>
      </button>
      {open && (
        <ul className="space-y-1.5 px-2 pt-1 pb-3">
          {given.map((g, i) => {
            const own = amountText(g.row);
            const notes = notesText(g.row);
            return (
              <li key={i} className="text-xs leading-snug text-gray-400 sm:text-sm">
                <span className="text-gray-200">{nameOf(g.giver)}</span> · {g.source}
                {own && <span className="font-semibold text-gray-100 tabular-nums"> {own}</span>}
                {g.row.from.length > 0 && <span> → {triggeredText(g.row)}</span>}
                {notes && <span className="text-gray-500"> ({notes})</span>}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
