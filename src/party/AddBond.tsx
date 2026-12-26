// Adding bond to the party, in one of two ways. Per quest: the quest's base bond, a teapot, an event
// bonus per servant, and how many quests; each servant's points are worked out from them and the
// party (bondGain.ts). The number of quests is typed, or comes from one servant's points left to its
// next level as the game shows them (questsFor), which so fills in the others'. Points left: every
// servant's are typed, for a session of different quests or parties; one left empty stays as it is.
// It stays open after Add, for the next. Each servant is a column where it stands in the party (the
// front line and the back, as on the Party page; the support's and empty places left blank), or on
// phones a row. The quest's bond is one of my bond settings, the Bond CEs page's too. A dialog on
// desktop, a bottom sheet on phones.
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { BottomSheet, Dialog, IconToggle, PLAIN_BUTTON, PRIMARY_BUTTON, Segmented, ThumbHashImage } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import type { OwnedServant } from "../api/catalog";
import lantern from "../assets/items/lantern.png";
import teapotIcon from "../assets/items/teapot.png";
import { MAX_QUEST_BOND } from "../api/bondCes";
import { isCapped, isMaxBond } from "../bond/check";
import { displayName, type Lang } from "../servants/filter";
import { BondBar, BondLevel, bondProgress } from "../ui/BondLevel";
import { CeIcon } from "../ui/CeIcon";
import { NumberField } from "../ui/Stepper";
import { applyBond, bondAt, bondGain, FORMULA, MAX_QUESTS, playQuests, questsFor, type BondResult, type Gain, type GainMember } from "./bondGain";
import { Bond15Icon, Bonus, EventBonus, LineIcon, SupportIcon } from "./BonusIcons";
import type { CeShare, Member } from "./member";

/** Remembered on the device between quests: my event bonus per servant. */
const EVENT_KEY = "fgo:bond-event";
/** And the way of adding it. */
const MODE_KEY = "fgo:bond-mode";

/** By the points left to each servant's next level, or by a quest's bond. */
type Mode = "left" | "quest";

/** What I've typed for a servant by its points left; undefined: nothing. */
interface Shown { left?: string; level?: string }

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
  /** The quest's base bond, one of my bond settings. */
  questBond: number;
  onQuestBond: (value: number) => void;
  onApply: (changes: { servantId: number; before: OwnedServant; after: BondResult }[]) => void;
  /** How many times bond was added since it was opened, and taking the last one back. */
  added: number;
  onUndo: () => void;
  onClose: () => void;
}

export function AddBond({ phone, members, supportSlot, cesFor, faceUrl, lang, questBond: base, onQuestBond, onApply, added, onUndo, onClose }: AddBondProps) {
  const [mode, setMode] = useState<Mode>(() => readJson<Mode>(MODE_KEY, "quest"));
  const [teapot, setTeapot] = useState(false);
  const [events, setEvents] = useState<Record<number, number>>(() => readJson(EVENT_KEY, {}));
  /** Points I've typed over the worked out ones, by servant, as typed; gone when what they come from changes. */
  const [typed, setTyped] = useState<Record<number, string>>({});
  const [shown, setShown] = useState<Record<number, Shown>>({});
  /** The servant whose points left the quests are counted by: the first I typed them for. */
  const [source, setSource] = useState<number | null>(null);
  /** The quests as typed; undefined: counted by a servant's points left, or one. */
  const [questsTyped, setQuestsTyped] = useState<string | undefined>();

  const mine = members.filter(m => !m.support && m.owned).map(m => {
    const ces = cesFor(m);
    const gains: GainMember = {
      slot: m.slot, servantId: m.servant.id, support: false, bondLevel: m.owned!.bond_level,
      ce: ces.reduce((n, c) => n + c.percent, 0), cePoints: ces.reduce((n, c) => n + c.points, 0), event: events[m.servant.id] ?? 0,
    };
    return { m, ces, gains };
  });
  const support: GainMember | null = supportSlot === null ? null : { slot: supportSlot, servantId: 0, support: true, bondLevel: 0, ce: 0, event: 0 };
  const party: GainMember[] = [...mine.map(r => r.gains), ...(support ? [support] : [])];
  const lefts = mine.map(({ m }) => {
    const { left, level } = shown[m.servant.id] ?? {};
    const at = (l: number | null) => bondAt(m.owned!, m.servant.bond_growth, left ? Number(left) : null, l);
    return { m, shown: { left, level }, result: at(level ? Number(level) : null), auto: at(null) };
  });

  const players = mine.map(({ m, gains }) => ({ gains, owned: m.owned!, growth: m.servant.bond_growth }));
  // By the first typed; by another where that one can't tell (it stopped at a Lantern).
  const typedLefts = lefts.filter(r => r.shown.left).sort((a, b) => Number(b.m.servant.id === source) - Number(a.m.servant.id === source));
  let counted: { count: number; off: number } | null = null;
  if (!questsTyped) for (const r of typedLefts) counted ??= r.result && questsFor(base, players, support, teapot, r.m.servant.id, r.result);
  // Points left that can't tell how many quests: none, so nobody gets a number I didn't mean.
  const quests = questsTyped ? Math.min(MAX_QUESTS, Number(questsTyped)) : counted ? counted.count : typedLefts.length ? 0 : 1;
  const played = playQuests(base, players, support, teapot, quests);
  const rows = mine.map(({ m, ces, gains }, i) => {
    const gain = bondGain(base, gains, party, teapot)!;
    const own = typed[m.servant.id];
    const at = lefts[i];
    // Points typed for one waiting for a Lantern: it has been used.
    const result = own !== undefined ? applyBond(m.owned!, m.servant.bond_growth, Number(own) || 0, true)
      : at.shown.left || at.shown.level ? at.result : played[i];
    return { m, ces, gain, own, shown: at.shown, result, auto: at.shown.left ? at.auto : played[i] };
  });

  const type = (id: number, value: string | null) => setTyped(({ [id]: _, ...rest }) => (value === null ? rest : { ...rest, [id]: value }));

  const show = (id: number, patch: Shown) => {
    setShown(s => ({ ...s, [id]: { ...s[id], ...patch } }));
    if (patch.left && (source === null || !shown[source]?.left)) setSource(id);
    type(id, null);
  };

  const byLeft = mode === "left";
  const entries: { m: Member; shown: Shown; result: BondResult | null; auto: BondResult | null }[] = byLeft ? lefts : rows;
  const ready = entries.every(r => r.result) && entries.some(r => r.result!.added !== 0);

  // Desktop: the first servant's points, ready to type. (On phones the keyboard would come up.)
  const form = useRef<HTMLDivElement>(null);
  const focusFirst = () => { if (!phone) form.current?.querySelector<HTMLElement>("input[data-tab-cycle=left]:enabled")?.focus(); };
  useEffect(focusFirst, [mode]);

  const apply = () => {
    onApply(entries.map(r => ({ servantId: r.m.servant.id, before: r.m.owned!, after: r.result! })));
    if (!byLeft) localStorage.setItem(EVENT_KEY, JSON.stringify(events));
    // What was typed was for these quests: the next ones start anew. (Add keeps the focus when
    // nothing was typed, to add one quest after another.)
    if (byLeft || typedLefts.length) focusFirst();
    setShown({});
    setTyped({});
    setSource(null);
    setQuestsTyped(undefined);
  };

  const body = (
    // Tab goes round the servants' points and the Add button only (the rest is clicked when wanted).
    <div ref={form} className={`space-y-4 ${phone ? "" : "p-6"}`} onKeyDown={cycleTab}>
      <Segmented<Mode>
        label="Add by"
        value={mode}
        options={[["left", "Points left"], ["quest", "Per quest"]]}
        onChange={m => { setMode(m); localStorage.setItem(MODE_KEY, JSON.stringify(m)); }}
      />
      {!byLeft && <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0">
          <NumberField label="Quest bond" value={base} min={1} max={MAX_QUEST_BOND} live onChange={v => { onQuestBond(v); setTyped({}); }} />
        </div>
        <IconToggle label="Teapot ×2" pressed={teapot} onChange={on => { setTeapot(on); setTyped({}); }}>
          <img src={teapotIcon} alt="" className="size-8" />
        </IconToggle>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-gray-300 sm:text-base">
            Quests
            <input
              inputMode="numeric"
              value={questsTyped ?? (quests ? String(quests) : "")}
              placeholder="–"
              onFocus={e => e.target.select()}
              onChange={e => { setQuestsTyped(e.target.value.replace(/\D/g, "").slice(0, String(MAX_QUESTS).length)); setTyped({}); }}
              onBlur={() => { if (!Number(questsTyped)) setQuestsTyped(undefined); }}
              onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
              className={`${FIELD} w-16 ${questsTyped ? TYPED : counted ? "text-emerald-300" : "text-white"}`}
            />
          </label>
          {/* The servant's points aren't a whole number of these quests. Its room is kept. */}
          <span role="status" className="w-28 truncate text-sm text-amber-200 tabular-nums sm:w-36 sm:text-base">{counted && counted.off !== 0 && `Off by ${Math.abs(counted.off).toLocaleString()}`}</span>
        </div>
      </div>}

      {/* The front line and the back: side by side where there's room, as on the Party page. */}
      <div className="@container">
        <div className="grid gap-4 @5xl:grid-cols-2 @5xl:gap-6">
          {[0, 3].map(start => (
            <section key={start} aria-label={start === 0 ? "Front line" : "Back line"} className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-gray-400 uppercase sm:text-sm">{start === 0 ? "Front" : "Back"}</h3>
              <ul className={`grid gap-2 sm:gap-3 ${phone ? "" : "grid-cols-3"}`}>
                {[start, start + 1, start + 2].map(slot => {
                  const row = rows.find(r => r.m.slot === slot);
                  if (!row) {
                    // Phones have a row each: the empty places aren't needed to show who stands where.
                    if (phone) return slot === supportSlot ? <li key={slot} className="rounded-xl px-3 py-2 text-sm font-semibold text-sky-200 ring-1 ring-white/[0.05]">Support</li> : null;
                    return (
                      <li key={slot} className="flex min-h-24 items-start justify-center rounded-xl ring-1 ring-white/[0.05]">
                        {slot === supportSlot && <span className="mt-3 rounded-md bg-sky-500/20 px-1.5 text-xs font-semibold text-sky-200 sm:text-sm">Support</span>}
                      </li>
                    );
                  }
                  const { m, ces, gain, own } = row;
                  const id = m.servant.id;
                  const entry = entries.find(r => r.m.slot === slot)!;
                  return (
                    <ServantColumn
                      key={slot}
                      phone={phone}
                      member={m}
                      shown={entry.shown}
                      result={entry.result}
                      // The level it'd have anyway: not one I set.
                      onLevel={n => show(id, { level: n === entry.auto?.bond_level ? undefined : String(n) })}
                      onLeft={left => show(id, { left })}
                      quest={byLeft ? null : {
                        ces, gain,
                        typed: own,
                        onType: value => { if (value !== null) setShown(({ [id]: _, ...rest }) => rest); type(id, value); },
                        event: events[id] ?? 0,
                        onEvent: v => { setEvents(e => ({ ...e, [id]: v })); type(id, null); },
                      }}
                      faceUrl={faceUrl}
                      lang={lang}
                    />
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>

      {!byLeft && <p className="border-t border-white/[0.06] pt-4 text-xs text-gray-400 sm:text-sm">{FORMULA}</p>}
    </div>
  );
  const buttons = (close: () => void) => (
    <div className="flex min-w-0 flex-1 items-center gap-2" onKeyDown={cycleTab}>
      <button type="button" onClick={onUndo} disabled={added === 0} className={`${PLAIN_BUTTON} disabled:opacity-40`}>Undo</button>
      <span role="status" className="min-w-0 flex-1 truncate text-sm text-gray-400 tabular-nums sm:text-base">{added > 0 && `Added ×${added}`}</span>
      <button type="button" onClick={close} className={PLAIN_BUTTON}>Close</button>
      <button type="button" onClick={apply} data-tab-cycle="add" disabled={!ready} className={PRIMARY_BUTTON}>Add</button>
    </div>
  );
  return phone
    ? <BottomSheet title="Add bond" onClose={onClose} tall footer={buttons}>{body}</BottomSheet>
    : <Dialog title="Add bond" onClose={onClose} wide tall footer={buttons(onClose)}>{body}</Dialog>;
}

/**
 * Tab and Shift+Tab: from a servant's points to the next or previous one's, then Add (in the bar at
 * the bottom), round and round: the points left, or from the points it gets, those. Enter too, from
 * the points left.
 */
function cycleTab(e: KeyboardEvent<HTMLElement>) {
  const kind = (e.target as HTMLElement).dataset.tabCycle;
  if (e.key !== "Tab" && !(e.key === "Enter" && kind === "left")) return;
  const stops = [...e.currentTarget.closest("[role=dialog]")!.querySelectorAll<HTMLElement>(`[data-tab-cycle=${kind === "points" ? "points" : "left"}], [data-tab-cycle=add]`)]
    .filter(el => !(el as HTMLInputElement).disabled);
  if (stops.length === 0) return;
  e.preventDefault();
  const at = stops.indexOf(document.activeElement as HTMLElement);
  const next = at < 0 ? (e.shiftKey ? stops.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length;
  stops[next].focus();
}

const FIELD = "h-11 rounded-xl bg-white/[0.04] px-2 text-right text-base font-semibold tabular-nums focus:ring-1 focus:ring-amber-300/60 focus:outline-none sm:h-9";
/** A field with what I typed, over what was worked out. */
const TYPED = "bg-amber-400/10 text-amber-200 ring-1 ring-amber-300/50";

/** What a servant gets by the quest's bond: the points, and the bonuses behind them. */
interface QuestGain {
  ces: CeShare[];
  gain: Gain;
  /** What I've typed over the worked out points, if anything. */
  typed: string | undefined;
  onType: (value: string | null) => void;
  event: number;
  onEvent: (value: number) => void;
}

/**
 * A servant, top to bottom: its bond as on its sheet (where it ends up; tap a gem to correct the
 * level), the points it gets, the points left to the next level, then the bonuses. Every part is as
 * tall in every column, so they line up. On phones a row of its own, as wide as the sheet's.
 */
function ServantColumn({ phone, member, shown, result, onLevel, onLeft, quest, faceUrl, lang }: {
  phone: boolean;
  member: Member;
  /** What I've typed: its level (a gem tapped) and points left. */
  shown: Shown;
  /** Null: no level has that many points left. */
  result: BondResult | null;
  onLevel: (level: number) => void;
  onLeft: (left: string | undefined) => void;
  /** Null: by points left alone. */
  quest: QuestGain | null;
  faceUrl: (path: string) => string;
  lang: Lang;
}) {
  const { servant } = member;
  const before = member.owned!;
  const name = displayName(servant, lang);
  const off = isMaxBond(before) || result?.blocked === "no data";
  const level = result?.bond_level ?? (shown.level ? Number(shown.level) : before.bond_level);
  const left = (result ?? before).bond_points_left;
  const progress = bondProgress(servant.bond_growth, level, left);
  // Waiting for a Lantern, before or once these points are in: what's over doesn't count.
  const waiting = !!result && !off && isCapped({ ...before, bond_level: level, bond_points_left: left }, servant.bond_growth);

  const face = servant.face_path
    ? <ThumbHashImage src={faceUrl(servant.face_path)} placeholderUrl={thumbHashUrl(servant.face_thumbhash)} alt="" className={`block aspect-square shrink-0 rounded-lg ${phone ? "w-12" : "w-full max-w-28"}`} />
    : <span className={`block aspect-square shrink-0 rounded-lg bg-white/[0.05] ${phone ? "w-12" : "w-full max-w-28"}`} />;
  const bond = (
    <div role="group" aria-label={`Bond of ${name}`} className="space-y-1">
      <BondLevel column={!phone} level={level} progress={progress} onPick={off ? undefined : onLevel} tone={shown.level ? "text-amber-200" : result?.levels ? "text-emerald-300" : "text-white"} />
      <BondBar progress={progress} />
    </div>
  );
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/[0.06]">
      {phone ? (
        <div className="flex gap-3">
          {face}
          <div className="min-w-0 flex-1 space-y-1">
            <span className="block truncate text-sm font-medium text-gray-100">{name}</span>
            {bond}
          </div>
        </div>
      ) : (
        <>
          {face}
          <span className="truncate text-base font-medium text-gray-100">{name}</span>
          {bond}
        </>
      )}
      <div className={`grid gap-2 ${phone ? "grid-cols-2" : ""}`}>
        <Increase name={name} result={result} waiting={waiting} max={isMaxBond(before)} quest={quest} />
        <label className="flex min-w-0 items-center gap-2 text-sm text-gray-400 sm:text-base">
          Next
          <input
            inputMode="numeric"
            aria-label={`Points left for ${name}`}
            data-tab-cycle="left"
            disabled={off}
            value={shown.left ?? ""}
            placeholder={off ? "–" : String(left)}
            onChange={e => onLeft(e.target.value.replace(/\D/g, "") || undefined)}
            onFocus={e => e.target.select()}
            className={`${FIELD} w-full min-w-0 ${result?.added ? "placeholder:text-emerald-300" : "placeholder:text-gray-500"} ${!result ? "bg-rose-400/10 text-rose-200 ring-1 ring-rose-300/60" : shown.left ? TYPED : "text-white"} disabled:opacity-40`}
          />
        </label>
      </div>
      {quest && (
        <div className={`flex gap-1.5 border-t border-white/[0.06] pt-2 ${phone ? "flex-wrap items-center gap-x-3" : "flex-col"}`}>
          <Bonus label="Bond 15" percent={quest.gain.terms.bond15}><Bond15Icon /></Bonus>
          <Bonus label={member.slot < 3 ? "Front" : "Back"} percent={quest.gain.terms.front} lit><LineIcon front={member.slot < 3} /></Bonus>
          <Bonus label={quest.gain.terms.supportFront ? "Support in front" : "Support in the back"} percent={quest.gain.terms.supportFront}><SupportIcon /></Bonus>
          <EventBonus name={name} value={quest.event} onChange={quest.onEvent} />
          {quest.ces.map(({ ce, percent, points }) => <Bonus key={ce.id} label={ce.name_en} percent={ce.bonus_type === "points" ? points : percent} points={ce.bonus_type === "points"}><CeIcon ce={ce} className="size-6 sm:size-7" /></Bonus>)}
        </div>
      )}
    </li>
  );
}

/** The points a servant gets: worked out (green); by a quest's bond, typed over them too (amber). */
function Increase({ name, result, waiting, max, quest }: { name: string; result: BondResult | null; waiting: boolean; max: boolean; quest: QuestGain | null }) {
  const typed = quest?.typed;
  const added = result?.added ?? 0;
  const tone = !result ? "bg-rose-400/10 text-rose-200 ring-rose-300/40"
    : typed !== undefined || added < 0 ? "bg-amber-400/10 text-amber-200 ring-amber-300/50"
      : "bg-emerald-400/10 text-emerald-300 ring-emerald-300/40";
  const text = "h-full w-full min-w-0 px-2 text-right text-base font-semibold tabular-nums";
  return (
    <label className={`flex h-11 min-w-0 items-center rounded-xl pl-2 ring-1 focus-within:ring-2 sm:h-10 ${tone} ${max ? "opacity-40" : ""}`}>
      {waiting ? <img src={lantern} alt="Needs a Lantern" title="Needs a Lantern" className="-ml-1 size-6 shrink-0" /> : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="mr-1 size-4 shrink-0" aria-hidden>
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      )}
      {!quest ? (
        <span className={`${text} flex items-center justify-end`}>
          <span className="truncate">{!result ? "Too many" : result.blocked === "no data" ? "No data" : max ? "–" : added.toLocaleString()}</span>
        </span>
      ) : (
        <input
          inputMode="numeric"
          aria-label={`Bond for ${name}`}
          data-tab-cycle="points"
          disabled={max}
          value={typed ?? (!result || (!added && (max || waiting)) ? "" : String(added))}
          // Waiting for a Lantern: none count, unless typed.
          placeholder={max ? "–" : String(quest.gain.points)}
          onFocus={e => e.target.select()}
          onChange={e => quest.onType(e.target.value.replace(/\D/g, ""))}
          // Emptied: the worked out ones again. More than counts: what does.
          onBlur={() => { if (typed !== undefined) quest.onType(typed === "" ? null : String(added)); }}
          onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
          className={`${text} rounded-xl bg-transparent placeholder:text-gray-600 focus:outline-none`}
        />
      )}
    </label>
  );
}
