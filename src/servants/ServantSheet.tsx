// One servant: my progress on it (editable, saved as I go), then its skills, append skills, Noble
// Phantasm and traits. A dialog on desktop, a bottom sheet on phones; its address is
// /m/fgo/servant/<number>, so Back closes it and it can be linked to.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Account, HostServices } from "@reavir/module-contract";
import { artUrl, type OwnedServant } from "../api/catalog";
import {
  DEFAULT_SKILLS, effectText, loadServant, loadSkillLevels, removeOwned, saveOwned,
  type NoblePhantasm, type ServantDetail, type Skill, type SkillLevels, type SkillSlot,
} from "../api/servant";
import { BottomSheet } from "../ui/BottomSheet";
import { Dialog } from "../ui/Dialog";
import { NumberField, Stepper } from "../ui/Stepper";
import { L, useLang } from "../i18n/lang";
import { pointsForNext, totalPoints } from "./bond";
import { MAX_BOND } from "../bond/check";
import { classInfo } from "./classes";
import { displayName } from "./filter";
import { loadServantBondCe, loadServantEffects, type BondCeInfo, type Effect } from "../api/effects";
import { groupEffects, KIND_LABEL, SOURCE_LABEL } from "./effects";

interface ServantSheetProps {
  collectionNo: number;
  account: Account;
  host: HostServices;
  phone: boolean;
  /** My progress on this servant, from the list (undefined: not mine). */
  owned: OwnedServant | undefined;
  /** Tells the list, so its level badges stay right. */
  onOwnedChange: (servantId: number, owned: OwnedServant | null) => void;
  onClose: () => void;
}

/** Edits are saved this long after the last change, so a run of + taps is one save. */
const SAVE_DELAY_MS = 600;

const CARD_STYLE: Record<string, string> = {
  quick: "bg-emerald-500/20 text-emerald-200 ring-emerald-400/40",
  arts: "bg-sky-500/20 text-sky-200 ring-sky-400/40",
  buster: "bg-rose-500/20 text-rose-200 ring-rose-400/40",
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Load =
  | { status: "loading" }
  | { status: "ready"; servant: ServantDetail }
  | { status: "missing" }
  | { status: "error"; message: string };

export function ServantSheet({ collectionNo, account, host, phone, owned, onOwnedChange, onClose }: ServantSheetProps) {
  const { supabase } = account;
  const { lang } = useLang();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [skills, setSkills] = useState<SkillLevels | null>(null);

  useEffect(() => {
    let active = true;
    setLoad({ status: "loading" });
    loadServant(supabase, collectionNo)
      .then(servant => active && setLoad(servant ? { status: "ready", servant } : { status: "missing" }))
      .catch(error => active && setLoad({ status: "error", message: error.message }));
    return () => { active = false; };
  }, [supabase, collectionNo]);

  const servantId = load.status === "ready" ? load.servant.id : null;

  // What it's effective against, and its bond CE: shown once they arrive (empty before the sync
  // has filled them).
  const [extras, setExtras] = useState<{ effects: (Effect & { trait: string })[]; bondCe: BondCeInfo | null } | null>(null);
  useEffect(() => {
    if (servantId === null) return;
    let active = true;
    Promise.all([loadServantEffects(supabase, servantId), loadServantBondCe(supabase, servantId)])
      .then(([effects, bondCe]) => active && setExtras({ effects, bondCe }))
      .catch(() => active && setExtras({ effects: [], bondCe: null }));
    return () => { active = false; };
  }, [supabase, servantId]);
  const isOwned = owned !== undefined;

  // My skill levels, once the servant is known and is mine. Not when they were set here (adding it,
  // or an edit made before they arrived): the database would only have older ones.
  const skillsSetHere = useRef(false);
  useEffect(() => {
    if (servantId === null || !isOwned) { setSkills(null); skillsSetHere.current = false; return; }
    if (skillsSetHere.current) return;
    let active = true;
    loadSkillLevels(supabase, servantId)
      .then(levels => active && !skillsSetHere.current && setSkills(levels))
      .catch(error => active && host.toast(`Couldn't load the skill levels: ${error.message}`, "error"));
    return () => { active = false; };
  }, [supabase, servantId, isOwned, host]);

  // Saving: the latest edit waits SAVE_DELAY_MS, and goes at once when the sheet closes.
  const pending = useRef<{ owned: OwnedServant; skills: SkillLevels } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const edit = pending.current;
    pending.current = null;
    if (!edit) return;
    saveOwned(supabase, account.user.id, edit.owned, edit.skills)
      .catch(error => host.toast(`Couldn't save: ${error.message}`, "error"));
  }, [supabase, account, host]);

  useEffect(() => flush, [flush]);

  const edit = (nextOwned: OwnedServant, nextSkills: SkillLevels) => {
    onOwnedChange(nextOwned.servant_id, nextOwned);
    skillsSetHere.current = true;
    setSkills(nextSkills);
    pending.current = { owned: nextOwned, skills: nextSkills };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  };

  const add = (servant: ServantDetail) => {
    const fresh: OwnedServant = {
      servant_id: servant.id, level: 1, ascension: 0, np_level: 1, bond_level: 0,
      bond_points_left: pointsForNext(servant.bond_growth, 0) ?? 0,
    };
    skillsSetHere.current = true;
    setSkills(DEFAULT_SKILLS);
    onOwnedChange(servant.id, fresh);
    saveOwned(supabase, account.user.id, fresh, DEFAULT_SKILLS).catch(error => {
      onOwnedChange(servant.id, null);
      host.toast(`Couldn't add ${servant.name_en ?? servant.name_jp}: ${error.message}`, "error");
    });
  };

  const remove = (servant: ServantDetail) => {
    if (!owned) return;
    const before = { owned, skills: skills ?? DEFAULT_SKILLS };
    pending.current = null;
    if (timer.current) clearTimeout(timer.current);
    const name = servant.name_en ?? servant.name_jp;
    onOwnedChange(servant.id, null);
    removeOwned(supabase, servant.id)
      .then(() => host.toast(`${name} removed from your servants`, {
        action: {
          label: "Undo",
          onClick: () => {
            onOwnedChange(servant.id, before.owned);
            saveOwned(supabase, account.user.id, before.owned, before.skills)
              .catch(error => {
                onOwnedChange(servant.id, null);
                host.toast(`Couldn't put ${name} back: ${error.message}`, "error");
              });
          },
        },
      }))
      .catch(error => {
        onOwnedChange(servant.id, before.owned);
        host.toast(`Couldn't remove ${name}: ${error.message}`, "error");
      });
  };

  const title = load.status === "ready" ? displayName(load.servant, lang) : `Servant #${collectionNo}`;

  const body = (
    <>
      {load.status === "loading" && <p className="p-6 text-sm text-gray-400">Loading…</p>}
      {load.status === "missing" && <p className="p-6 text-sm text-gray-400">There's no servant #{collectionNo}.</p>}
      {load.status === "error" && <p className="p-6 text-sm text-rose-300">Couldn't load this servant: {load.message}</p>}
      {load.status === "ready" && (
        <ServantBody
          servant={load.servant}
          phone={phone}
          art={path => artUrl(supabase, path)}
          extras={extras}
          progress={
            owned ? (
              <Progress
                servant={load.servant}
                owned={owned}
                skills={skills}
                onChange={edit}
                onRemove={() => remove(load.servant)}
              />
            ) : (
              <button
                type="button"
                onClick={() => add(load.servant)}
                className="w-full rounded-xl bg-amber-400/15 py-3 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/50 hover:bg-amber-400/25"
              >
                Add to my servants
              </button>
            )
          }
        />
      )}
    </>
  );

  return phone
    ? <BottomSheet title={title} onClose={onClose}>{body}</BottomSheet>
    : <Dialog title={title} onClose={onClose}>{body}</Dialog>;
}

function ServantBody({ servant, phone, art, progress, extras }: {
  servant: ServantDetail;
  phone: boolean;
  art: (path: string) => string;
  progress: ReactNode;
  extras: { effects: (Effect & { trait: string })[]; bondCe: BondCeInfo | null } | null;
}) {
  const { lang } = useLang();
  const cls = classInfo(servant.class_name);
  const np = servant.noblePhantasms.at(-1);
  return (
    <div className={phone ? "space-y-6" : "grid grid-cols-[15rem_1fr] gap-6 p-6"}>
      {/* Who: portrait on desktop, face on phones (the sheet's title already names them). */}
      <div className={phone ? "flex items-center gap-3" : "space-y-4"}>
        {phone ? (
          servant.face_path && <img src={art(servant.face_path)} alt="" className="h-16 w-16 rounded-xl" />
        ) : (
          servant.portrait_path && <img src={art(servant.portrait_path)} alt="" className="w-full rounded-xl bg-white/[0.03]" />
        )}
        <div className="min-w-0 space-y-1">
          {!phone && <h2 className="pr-10 text-xl font-semibold text-white"><L en={servant.name_en} jp={servant.name_jp} /></h2>}
          {/* The other language's name under it. */}
          {lang === "jp"
            ? servant.name_en && <p className="text-sm text-gray-400">{servant.name_en}</p>
            : servant.name_en && <p className="text-sm text-gray-400" lang="ja">{servant.name_jp}</p>}
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-gray-300">
            <img src={cls.icon} alt="" className="h-5 w-5" />
            <span>{cls.name}</span>
            <span className="text-amber-300">{"★".repeat(servant.rarity) || "0★"}</span>
            <span className="text-gray-500">#{servant.collection_no}</span>
          </p>
          <p className="text-xs text-gray-500">
            {capitalize(servant.attribute)} · {capitalize(servant.gender)}{servant.na_released ? "" : " · JP only"}
          </p>
          <div className="flex gap-1 pt-1">
            {servant.cards.map((card, i) => (
              <span key={i} className={`rounded px-1.5 text-[11px] leading-5 font-semibold uppercase ring-1 ${CARD_STYLE[card] ?? "bg-white/10"}`}>
                {card[0]}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="min-w-0 space-y-6">
        <Section title="My progress">{progress}</Section>

        {extras && extras.effects.length > 0 && (
          <Section title="Effective against">
            <EffectsView servant={servant} effects={extras.effects} bondCe={extras.bondCe} />
          </Section>
        )}

        <Section title="Skills">
          <div className="space-y-3">{servant.active.map(slot => <SlotView key={slot.slot} slot={slot} art={art} />)}</div>
        </Section>

        {np && (
          <Section title="Noble Phantasm">
            <NpView np={np} upgraded={servant.noblePhantasms.length > 1} />
          </Section>
        )}

        {servant.append.length > 0 && (
          <Section title="Append skills">
            <div className="space-y-3">{servant.append.map(slot => <SlotView key={slot.slot} slot={slot} art={art} />)}</div>
          </Section>
        )}

        {servant.passive.length > 0 && (
          <Section title="Passive skills">
            <div className="space-y-3">{servant.passive.map(skill => <SkillView key={skill.id} skill={skill} art={art} />)}</div>
          </Section>
        )}

        {extras?.bondCe && (
          <Section title="Bond CE">
            <BondCeView ce={extras.bondCe} art={art} servantName={displayName(servant, lang)} />
          </Section>
        )}

        <Section title="Traits">
          <div className="flex flex-wrap gap-1.5">
            {servant.traits.map(t => (
              <span key={t.id} className="rounded-md bg-white/[0.05] px-2 py-0.5 text-xs text-gray-300">{t.name}</span>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold tracking-wide text-gray-400 uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Progress({ servant, owned, skills, onChange, onRemove }: {
  servant: ServantDetail;
  owned: OwnedServant;
  skills: SkillLevels | null;
  onChange: (owned: OwnedServant, skills: SkillLevels) => void;
  onRemove: () => void;
}) {
  const levels = skills ?? DEFAULT_SKILLS;
  const set = (patch: Partial<OwnedServant>) => onChange({ ...owned, ...patch }, levels);
  const nextFor = (level: number) => (level >= MAX_BOND ? null : pointsForNext(servant.bond_growth, level));
  const next = nextFor(owned.bond_level);
  const total = totalPoints(servant.bond_growth, owned.bond_level, next === null ? 0 : owned.bond_points_left);
  const setSkill = (kind: keyof SkillLevels, i: number, level: number) =>
    onChange(owned, { ...levels, [kind]: levels[kind].map((l, j) => (j === i ? level : l)) });
  const name = (slot: SkillSlot | undefined, fallback: string) => {
    const skill = slot?.versions.at(-1);
    return skill ? (skill.name_en ?? skill.name_jp) : fallback;
  };

  return (
    <div className="space-y-4 rounded-xl bg-white/[0.03] p-3">
      <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        <Stepper label="Level" hint={`Max ${servant.lv_max}`} value={owned.level} min={1} max={120} onChange={level => set({ level })} />
        <Stepper label="Ascension" value={owned.ascension} min={0} max={4} onChange={ascension => set({ ascension })} />
        <Stepper label="NP level" value={owned.np_level} min={1} max={5} onChange={np_level => set({ np_level })} />
        <Stepper
          label="Bond"
          hint={total !== null ? `${total.toLocaleString()} points` : undefined}
          value={owned.bond_level}
          min={0}
          max={MAX_BOND}
          // A new level starts with all its points to go, as in the game.
          onChange={bond_level => set({ bond_level, bond_points_left: nextFor(bond_level) ?? 0 })}
        />
        {next !== null && (
          <NumberField
            label="Next"
            hint={`of ${next.toLocaleString()}`}
            value={owned.bond_points_left}
            min={0}
            max={next}
            onChange={bond_points_left => set({ bond_points_left })}
          />
        )}
      </div>
      {skills === null ? (
        <p className="text-sm text-gray-500">Loading skill levels…</p>
      ) : (
        <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {levels.active.map((level, i) => (
            <Stepper key={`a${i}`} label={`Skill ${i + 1}`} hint={name(servant.active[i], "")} value={level} min={1} max={10} onChange={l => setSkill("active", i, l)} />
          ))}
          {levels.append.map((level, i) => (
            <Stepper
              key={`p${i}`}
              label={`Append ${i + 1}`}
              hint={name(servant.append[i], "")}
              value={level}
              min={0}
              max={10}
              format={l => (l === 0 ? "–" : String(l))}
              onChange={l => setSkill("append", i, l)}
            />
          ))}
        </div>
      )}
      <div className="flex justify-end">
        <button type="button" onClick={onRemove} className="rounded-lg px-3 py-1.5 text-sm text-rose-300 hover:bg-rose-500/10">
          Remove from my servants
        </button>
      </div>
    </div>
  );
}

/** "7 → 5": the cooldown at level 1 and 10. */
function cooldownText(cooldown: number[]) {
  if (cooldown.length === 0 || cooldown.every(c => c === 0)) return null;
  const first = cooldown[0];
  const last = cooldown.at(-1)!;
  return first === last ? `CD ${first}` : `CD ${first}→${last}`;
}

function SkillView({ skill, art, badge }: { skill: Skill; art: (path: string) => string; badge?: ReactNode }) {
  const detailEn = effectText(skill.detail_en);
  const detailJp = effectText(skill.detail_jp);
  const cd = cooldownText(skill.cooldown);
  return (
    <div className="flex gap-3">
      {skill.icon_path
        ? <img src={art(skill.icon_path)} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg" />
        : <div className="h-10 w-10 shrink-0 rounded-lg bg-white/[0.05]" />}
      <div className="min-w-0 space-y-0.5">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-medium text-white"><L en={skill.name_en} jp={skill.name_jp} /></span>
          {badge}
          {cd && <span className="text-xs text-gray-500">{cd}</span>}
        </p>
        {(detailEn || detailJp) && <p className="text-sm leading-snug text-gray-400"><L en={detailEn} jp={detailJp} /></p>}
      </div>
    </div>
  );
}

function SlotView({ slot, art }: { slot: SkillSlot; art: (path: string) => string }) {
  const latest = slot.versions.at(-1)!;
  const earlier = slot.versions.slice(0, -1);
  return (
    <div className="space-y-1">
      <SkillView
        skill={latest}
        art={art}
        badge={earlier.length > 0 && <span className="rounded bg-amber-400/15 px-1.5 text-[11px] text-amber-200">Rank-up</span>}
      />
      {earlier.length > 0 && (
        <p className="pl-13 text-xs text-gray-500">
          Before: {earlier.map((s, i) => <span key={s.id}>{i > 0 && " → "}<L en={s.name_en} jp={s.name_jp} /></span>)}
        </p>
      )}
    </div>
  );
}

function NpView({ np, upgraded }: { np: NoblePhantasm; upgraded: boolean }) {
  const { lang } = useLang();
  return (
    <div className="space-y-1">
      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className={`rounded px-1.5 text-[11px] leading-5 font-semibold uppercase ring-1 ${CARD_STYLE[np.card] ?? "bg-white/10"}`}>{np.card}</span>
        <span className="font-medium text-white"><L en={np.name_en} jp={np.name_jp} /></span>
        {np.rank && <span className="text-xs text-gray-400">{np.rank}</span>}
        {upgraded && <span className="rounded bg-amber-400/15 px-1.5 text-[11px] text-amber-200">Upgraded</span>}
      </p>
      {/* Its reading (the game's ruby, e.g. エクスカリバー), and the Japanese name in English mode. */}
      {(np.ruby || np.name_en) && (
        <p className="text-xs text-gray-500" lang="ja">
          {lang === "en" && np.name_en ? np.name_jp : ""}
          {np.ruby && np.ruby !== np.name_jp ? `${lang === "en" && np.name_en ? " " : ""}(${np.ruby})` : ""}
        </p>
      )}
      {(np.type_en || np.type_jp) && <p className="text-xs text-gray-400"><L en={np.type_en} jp={np.type_jp} /></p>}
      {(np.detail_en || np.detail_jp) && <p className="text-sm leading-snug text-gray-400"><L en={np.detail_en} jp={np.detail_jp} /></p>}
    </div>
  );
}

/** Per enemy trait, what works against it and where it comes from. */
function EffectsView({ servant, effects, bondCe }: { servant: ServantDetail; effects: (Effect & { trait: string })[]; bondCe: BondCeInfo | null }) {
  const { lang } = useLang();
  const pick = (x: { name_en: string | null; name_jp: string } | undefined) => (x ? displayName(x, lang) : null);
  const allSkills = (slots: SkillSlot[]) => slots.flatMap(s => s.versions);
  const nameOf = (source: Effect["source"], id: number): string => {
    const name = source === "np" ? pick(servant.noblePhantasms.find(n => n.id === id))
      : source === "skill" ? pick(allSkills(servant.active).find(s => s.id === id))
        : source === "append" ? pick(allSkills(servant.append).find(s => s.id === id))
          : source === "passive" ? pick(servant.passive.find(s => s.id === id))
            : bondCe ? pick(bondCe) : null;
    return name ?? SOURCE_LABEL[source];
  };
  const groups = groupEffects(effects, nameOf);
  return (
    <ul className="space-y-2">
      {groups.map(g => (
        <li key={g.traitId} className="text-sm">
          <span className="mr-2 rounded-md bg-rose-400/15 px-2 py-0.5 font-medium text-rose-100">{g.trait}</span>
          <span className="text-gray-300">
            {g.lines.map((line, i) => (
              <span key={i}>
                {i > 0 && <span className="text-gray-600"> · </span>}
                <span className="text-gray-500">{SOURCE_LABEL[line.source]}</span> {line.name}:{" "}
                {line.kinds.map(k => KIND_LABEL[k]).join(", ")}
                {line.forAllies && <span className="text-gray-500"> (allies too)</span>}
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

function BondCeView({ ce, art, servantName }: { ce: BondCeInfo; art: (path: string) => string; servantName: string }) {
  // Atlas writes the servant's name as a placeholder: "[servantName 103700]".
  const text = (t: string | null) => effectText(t)?.replace(/\[servantName \d+\]/g, servantName) ?? null;
  return (
    <div className="flex gap-3">
      {ce.face_path
        ? <img src={art(ce.face_path)} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-lg bg-white/[0.04]" />
        : <div className="h-14 w-14 shrink-0 rounded-lg bg-white/[0.05]" />}
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm font-medium text-white"><L en={ce.name_en} jp={ce.name_jp} /> <span className="text-xs font-normal text-gray-500">#{ce.collection_no}</span></p>
        {(ce.detail_en || ce.detail_jp) && <p className="text-sm leading-snug text-gray-400"><L en={text(ce.detail_en)} jp={text(ce.detail_jp)} /></p>}
      </div>
    </div>
  );
}
