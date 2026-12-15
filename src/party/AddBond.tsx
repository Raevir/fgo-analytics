// Adding a quest's bond to the party: the quest's base bond, a teapot, an event bonus per servant;
// each servant's points worked out from them and the party (bondGain.ts) as they're typed, and mine
// to change before they're added. A dialog on desktop, a bottom sheet on phones.
import { useState } from "react";
import { BottomSheet, IconToggle, ThumbHashImage } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import type { OwnedServant } from "../api/catalog";
import lantern from "../assets/items/lantern.png";
import teapotIcon from "../assets/items/teapot.png";
import { isCapped, isMaxBond, MAX_BOND } from "../bond/check";
import { displayName, type Lang } from "../servants/filter";
import { BondGem } from "../ui/BondCrystal";
import { CeIcon } from "../ui/CeIcon";
import { Dialog } from "../ui/Dialog";
import { NumberField } from "../ui/Stepper";
import { applyBond, bondGain, FORMULA, type BondResult, type Gain, type GainMember } from "./bondGain";
import { Bond15Icon, Bonus, EventIcon, LineIcon, SupportIcon } from "./BonusIcons";
import type { CeShare, Member } from "./member";

/** Remembered on the device between quests: the quest's base bond, and my event bonus per servant. */
const BASE_KEY = "fgo:bond-base";
const EVENT_KEY = "fgo:bond-event";

function readJson<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? "null") as T) ?? fallback; } catch { return fallback; }
}

interface AddBondProps {
  phone: boolean;
  members: Member[];
  /** The support's place (0-5), whether or not a servant is picked for it; null: the party has none. */
  supportSlot: number | null;
  /** The party's bond CEs, always in the same order, with what each gives this member. */
  cesFor: (m: Member) => CeShare[];
  faceUrl: (path: string) => string;
  lang: Lang;
  onApply: (changes: { servantId: number; before: OwnedServant; after: BondResult }[]) => void;
  onClose: () => void;
}

export function AddBond({ phone, members, supportSlot, cesFor, faceUrl, lang, onApply, onClose }: AddBondProps) {
  const [base, setBase] = useState(() => readJson<number>(BASE_KEY, 0));
  const [teapot, setTeapot] = useState(false);
  const [events, setEvents] = useState<Record<number, number>>(() => readJson(EVENT_KEY, {}));
  /** Points I've typed over the worked out ones, by servant, as typed; gone when what they come from changes. */
  const [typed, setTyped] = useState<Record<number, string>>({});

  const mine = members.filter(m => !m.support && m.owned).map(m => {
    const ces = cesFor(m);
    const gains: GainMember = {
      slot: m.slot, servantId: m.servant.id, support: false, bondLevel: m.owned!.bond_level,
      ce: ces.reduce((n, c) => n + c.percent, 0), event: events[m.servant.id] ?? 0,
    };
    return { m, ces, gains };
  });
  const party: GainMember[] = mine.map(r => r.gains);
  if (supportSlot !== null) party.push({ slot: supportSlot, servantId: 0, support: true, bondLevel: 0, ce: 0, event: 0 });
  const rows = mine.map(({ m, ces, gains }) => {
    const gain = bondGain(base, gains, party, teapot)!;
    const own = typed[m.servant.id];
    // Points typed for one waiting for a Lantern: it has been used.
    const result = applyBond(m.owned!, m.servant.bond_growth, own === undefined ? gain.points : Number(own) || 0, own !== undefined);
    return { m, ces, gain, own, result };
  });

  const type = (id: number, value: string | null) => setTyped(({ [id]: _, ...rest }) => (value === null ? rest : { ...rest, [id]: value }));

  const apply = () => {
    localStorage.setItem(BASE_KEY, JSON.stringify(base));
    localStorage.setItem(EVENT_KEY, JSON.stringify(events));
    onApply(rows.map(r => ({ servantId: r.m.servant.id, before: r.m.owned!, after: r.result })));
  };

  const body = (
    <div className={`space-y-4 ${phone ? "" : "p-6"}`}>
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1 sm:max-w-xs">
          <NumberField label="Quest bond" value={base} min={0} max={99999} live onChange={v => { setBase(v); setTyped({}); }} />
        </div>
        <IconToggle label="Teapot ×2" pressed={teapot} onChange={on => { setTeapot(on); setTyped({}); }}>
          <img src={teapotIcon} alt="" className="size-8" />
        </IconToggle>
      </div>

      <ul className="@container divide-y divide-white/[0.06]">
        {rows.map(({ m, ces, gain, own, result }) => (
          <GainRow
            key={m.servant.id}
            member={m}
            ces={ces}
            gain={gain}
            result={result}
            typed={own}
            onType={value => type(m.servant.id, value)}
            event={events[m.servant.id] ?? 0}
            onEvent={v => { setEvents(e => ({ ...e, [m.servant.id]: v })); type(m.servant.id, null); }}
            faceUrl={faceUrl}
            lang={lang}
          />
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-3 border-t border-white/[0.06] pt-4">
        <p className="min-w-0 flex-1 basis-72 text-xs text-gray-400 sm:text-sm">{FORMULA}</p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClose} className="h-11 rounded-xl px-4 text-sm text-gray-300 hover:bg-white/[0.06] sm:h-10 sm:text-base">Cancel</button>
          <button
            type="button"
            onClick={apply}
            disabled={!rows.some(r => r.result.added > 0)}
            className="h-11 rounded-xl bg-amber-400/20 px-5 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/60 hover:bg-amber-400/30 disabled:opacity-40 sm:h-10 sm:text-base"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
  return phone
    ? <BottomSheet title="Add bond" onClose={onClose} tall>{body}</BottomSheet>
    : <Dialog title="Add bond" onClose={onClose} wide>{body}</Dialog>;
}

const FIELD = "h-11 rounded-xl bg-white/[0.04] px-2 text-right text-base font-semibold tabular-nums focus:ring-1 focus:ring-amber-300/60 focus:outline-none sm:h-9";

function GainRow({ member, ces, gain, result, typed, onType, event, onEvent, faceUrl, lang }: {
  member: Member;
  ces: CeShare[];
  gain: Gain;
  result: BondResult;
  /** What I've typed over the worked out points, if anything. */
  typed: string | undefined;
  onType: (value: string | null) => void;
  event: number;
  onEvent: (value: number) => void;
  faceUrl: (path: string) => string;
  lang: Lang;
}) {
  const { servant } = member;
  const before = member.owned!;
  const name = displayName(servant, lang);
  const max = isMaxBond(before);
  const capped = isCapped(before, servant.bond_growth);
  // Reached a level that needs a Lantern: what's left over doesn't count.
  const reachesLantern = result.levels > 0 && result.bond_level < MAX_BOND && isCapped({ ...before, ...result }, servant.bond_growth);
  return (
    // The name, the fields and where the bond ends up (with less room: that beside the name, the fields
    // under them), then the bonuses: every part as wide in every row, so they line up.
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 @3xl:grid @3xl:grid-cols-[minmax(0,1fr)_auto_auto_12rem]">
        <span className="flex min-w-0 flex-1 items-center gap-3">
          {servant.face_path && <ThumbHashImage src={faceUrl(servant.face_path)} placeholderUrl={thumbHashUrl(servant.face_thumbhash)} alt="" className="size-11 shrink-0 rounded-lg sm:size-12" />}
          <span className="truncate text-sm text-gray-100 sm:text-base">{name}</span>
        </span>
        <span className="order-1 basis-full @3xl:hidden" aria-hidden />
        <label className="order-2 flex items-center gap-1.5 text-sm text-gray-400 sm:text-base @3xl:order-none">
          Event
          <input inputMode="numeric" value={event} onChange={e => onEvent(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)} className={`${FIELD} w-14 text-white`} />
          %
        </label>
        <label className="order-3 ml-auto flex items-center gap-1 text-base font-semibold text-emerald-300 @3xl:order-none @3xl:ml-0">
          +
          <input
            inputMode="numeric"
            aria-label={`Bond for ${name}`}
            disabled={max}
            value={typed ?? (max || capped ? "" : String(result.added))}
            // Waiting for a Lantern: none count, unless typed.
            placeholder={max ? "–" : String(gain.points)}
            onFocus={e => e.target.select()}
            onChange={e => onType(e.target.value.replace(/\D/g, ""))}
            // Emptied: the worked out ones again. More than counts: what does.
            onBlur={() => { if (typed !== undefined) onType(typed === "" ? null : String(result.added)); }}
            onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
            className={`${FIELD} w-24 placeholder:text-gray-600 ${typed !== undefined ? "text-amber-200" : "text-emerald-300"}`}
          />
        </label>
        <span className="flex h-11 shrink-0 items-center justify-end gap-2 text-right text-xs whitespace-nowrap text-gray-400 tabular-nums sm:h-12 sm:text-sm">
          {max ? (
            <span title="Bond 16"><BondGem level={11} fill={100} prismatic className="size-7" /><span className="sr-only">Bond 16</span></span>
          ) : capped && !result.added ? (
            <img src={lantern} alt="Needs a Lantern" title="Needs a Lantern" className="size-8" />
          ) : result.blocked === "no data" ? "No bond data" : (
            <>
              <span>
                <span className="block text-gray-200">Bond {before.bond_level}{result.levels ? ` → ${result.bond_level}` : ""}</span>
                <span className="block">{result.bond_points_left.toLocaleString()} to go</span>
              </span>
              {reachesLantern && <img src={lantern} alt="Needs a Lantern" title="Needs a Lantern" className="size-8 shrink-0" />}
            </>
          )}
        </span>
      </div>
      <div className="flex flex-wrap gap-x-1 gap-y-1.5 sm:pl-15">
        <Bonus label="Bond 15" percent={gain.terms.bond15}><Bond15Icon /></Bonus>
        <Bonus label={member.slot < 3 ? "Front" : "Back"} percent={gain.terms.front} lit><LineIcon front={member.slot < 3} /></Bonus>
        <Bonus label={gain.terms.supportFront ? "Support in front" : "Support in the back"} percent={gain.terms.supportFront}><SupportIcon /></Bonus>
        <Bonus label="Event" percent={event}><EventIcon /></Bonus>
        {ces.map(({ ce, percent }) => <Bonus key={ce.id} label={ce.name_en} percent={percent}><CeIcon ce={ce} className="size-6 sm:size-7" /></Bonus>)}
      </div>
    </li>
  );
}
