// Adding or changing a bond CE: look it up on Atlas by its number (name, icon, and the conditions
// when Atlas lists them), then set who it's for as groups of traits. A dialog on desktop, a bottom
// sheet on phones.
import { useMemo, useState } from "react";
import { thumbHashUrl } from "@reavir/thumbhash";
import { ceFaceUrl } from "../api/catalog";
import { lookUpCe, type BondCe, type BondCeDraft, type CeBonusType, type CePortraitPosition, type ConditionGroup } from "../api/bondCes";
import type { Trait } from "../api/traits";
import { BottomSheet, CustomSelect, Switch, ThumbHashImage } from "@reavir/ui";
import { Dialog } from "../ui/Dialog";
import { TraitPicker } from "../servants/TraitPicker";
import { fits } from "./check";
import { CePortrait } from "../ui/CePortrait";

interface CeEditorProps {
  /** The CE to change; null to add one. */
  ce: BondCe | null;
  /** Where a new one goes in the list. */
  nextPosition: number;
  traits: Trait[] | null;
  traitError: string | null;
  /** Each servant's traits, and which servants are mine: for "fits N of your servants". */
  byServant: Map<number, Set<number>> | null;
  ownedIds: number[];
  phone: boolean;
  onSave: (draft: BondCeDraft, id: number | null) => void;
  onDelete?: (ce: BondCe) => void;
  onClose: () => void;
}

type Lookup = { status: "idle" | "loading" | "missing" } | { status: "found"; detail: string | null } | { status: "error"; message: string };

const input = "h-11 sm:h-10 w-full min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-base text-gray-100 placeholder:text-gray-500 focus:border-amber-300/60 sm:text-sm focus:outline-none";

export function CeEditor({ ce, nextPosition, traits, traitError, byServant, ownedIds, phone, onSave, onDelete, onClose }: CeEditorProps) {
  const [number, setNumber] = useState(ce?.collection_no ? String(ce.collection_no) : "");
  const [collectionNo, setCollectionNo] = useState<number | null>(ce?.collection_no ?? null);
  const [nameEn, setNameEn] = useState(ce?.name_en ?? "");
  const [nameJp, setNameJp] = useState<string | null>(ce?.name_jp ?? null);
  const [faceUrl, setFaceUrl] = useState<string | null>(ce?.face_url ?? null);
  const [faceThumbhash, setFaceThumbhash] = useState<string | null>(ce?.face_thumbhash ?? null);
  const [portraitUrl, setPortraitUrl] = useState<string | null>(ce?.portrait_url ?? null);
  const [portraitThumbhash, setPortraitThumbhash] = useState<string | null>(ce?.portrait_thumbhash ?? null);
  const [portraitPosition, setPortraitPosition] = useState<CePortraitPosition>(ce?.portrait_position ?? "center");
  const [cost, setCost] = useState<number | null>(ce?.cost ?? null);
  const [bonus, setBonus] = useState(ce?.bonus ?? 20);
  const [bonusType, setBonusType] = useState<CeBonusType>(ce?.bonus_type ?? "percent");
  /** On a support; null: the same as `bonus`. */
  const [supportBonus, setSupportBonus] = useState<number | null>(ce?.support_bonus ?? null);
  const [forAll, setForAll] = useState(ce?.for_all ?? false);
  const [groups, setGroups] = useState<ConditionGroup[]>(ce?.conditions ?? []);
  const [lookup, setLookup] = useState<Lookup>({ status: "idle" });
  const shownFaceUrl = ceFaceUrl(faceUrl);
  const shownPortraitUrl = ceFaceUrl(portraitUrl);

  const look = async () => {
    const n = Number.parseInt(number, 10);
    if (!Number.isFinite(n) || n <= 0) return;
    setLookup({ status: "loading" });
    try {
      const found = await lookUpCe(n);
      if (!found) { setLookup({ status: "missing" }); return; }
      setCollectionNo(found.collection_no);
      setNameEn(found.name_en);
      setNameJp(found.name_jp);
      setFaceUrl(found.face_url);
      setFaceThumbhash(found.face_thumbhash);
      setPortraitUrl(found.portrait_url);
      setPortraitThumbhash(found.portrait_thumbhash);
      setPortraitPosition(found.portrait_position);
      setCost(found.cost);
      setBonus(found.bonus);
      setBonusType(found.bonus_type);
      setSupportBonus(found.support_bonus);
      setForAll(found.for_all);
      // Atlas's conditions only where none are set yet: never over mine.
      if (groups.every(g => g.traits.length === 0) && found.conditions.length > 0) {
        setGroups(found.conditions);
      }
      setLookup({ status: "found", detail: found.detail });
    } catch (error) {
      setLookup({ status: "error", message: error instanceof Error ? error.message : String(error) });
    }
  };

  const shownGroups = groups.length > 0 ? groups : [{ mode: "any" as const, traits: [] }];
  const setGroup = (i: number, group: ConditionGroup) => setGroups(shownGroups.map((g, j) => (j === i ? group : g)));
  const removeGroup = (i: number) => setGroups(shownGroups.filter((_, j) => j !== i));
  const addGroup = () => setGroups([...shownGroups, { mode: "any", traits: [] }]);

  const conditions = shownGroups.filter(g => g.traits.length > 0);
  const fitting = useMemo(
    () => (byServant ? ownedIds.filter(id => fits(byServant.get(id), conditions, forAll)).length : null),
    [byServant, ownedIds, conditions, forAll],
  );

  const save = () => {
    if (!nameEn.trim()) return;
    onSave({
      collection_no: collectionNo,
      name_en: nameEn.trim(),
      name_jp: nameJp,
      face_url: faceUrl,
      face_thumbhash: faceThumbhash,
      portrait_url: portraitUrl,
      portrait_thumbhash: portraitThumbhash,
      portrait_position: portraitPosition,
      conditions,
      position: ce?.position ?? nextPosition,
      cost,
      bonus,
      bonus_type: bonusType,
      support_bonus: supportBonus,
      for_all: forAll,
    }, ce?.id ?? null);
  };

  const title = ce ? `Change ${ce.name_en}` : "Add a bond CE";
  const body = (
    <div className={`space-y-5 ${phone ? "" : "p-6"}`}>
      <section className="space-y-2">
        <label className="text-xs sm:text-sm font-semibold tracking-wide text-gray-400 uppercase" htmlFor="ce-number">CE number</label>
        <div className="flex gap-2">
          <input
            id="ce-number"
            inputMode="numeric"
            value={number}
            onChange={e => setNumber(e.target.value.replace(/\D/g, ""))}
            onKeyDown={e => { if (e.key === "Enter") look(); }}
            className={`${input} max-w-36`}
          />
          <button
            type="button"
            onClick={look}
            disabled={!number || lookup.status === "loading"}
            className="h-11 shrink-0 rounded-xl bg-white/[0.08] sm:h-10 px-4 text-sm sm:text-base text-gray-100 hover:bg-white/[0.12] disabled:opacity-40"
          >
            {lookup.status === "loading" ? "Looking up…" : "Look up on Atlas"}
          </button>
        </div>
        {lookup.status === "missing" && <p className="text-sm sm:text-base text-rose-300">Atlas has no CE {number}.</p>}
        {lookup.status === "error" && <p className="text-sm sm:text-base text-rose-300">Couldn't reach Atlas: {lookup.message}</p>}
        {lookup.status === "found" && lookup.detail && <p className="text-sm sm:text-base text-gray-400" lang="ja">{lookup.detail}</p>}
      </section>

      {portraitUrl && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold tracking-wide text-gray-400 uppercase sm:text-sm">Portrait</span>
            <CustomSelect<CePortraitPosition>
              label="Portrait crop"
              value={portraitPosition}
              onChange={value => typeof value === "string" && setPortraitPosition(value as CePortraitPosition)}
              options={[
                { key: "top", name: "Top" },
                { key: "center", name: "Center" },
                { key: "bottom", name: "Bottom" },
              ]}
              className="w-32"
            />
          </div>
          <ThumbHashImage
            src={shownPortraitUrl ?? portraitUrl}
            placeholderUrl={thumbHashUrl(portraitThumbhash)}
            alt=""
            className="w-full rounded-xl bg-white/[0.04]"
            imageClassName="max-h-64 w-full object-contain"
            placeholderImageClassName="max-h-64 w-full object-contain"
          />
          <CePortrait
            ce={{
              face_url: faceUrl,
              face_thumbhash: faceThumbhash,
              portrait_url: shownPortraitUrl,
              portrait_thumbhash: portraitThumbhash,
              portrait_position: portraitPosition,
              name_en: nameEn,
            }}
            className="aspect-[512/160] w-full rounded-xl"
          />
        </section>
      )}

      <section className="flex items-center gap-3">
        {shownFaceUrl
          ? <ThumbHashImage src={shownFaceUrl} placeholderUrl={thumbHashUrl(faceThumbhash)} alt="" className="h-14 w-14 shrink-0 rounded-lg bg-white/[0.04]" />
          : <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-lg text-gray-400">{nameEn.trim()[0] ?? "?"}</div>}
        <div className="min-w-0 flex-1 space-y-1">
          <label className="sr-only" htmlFor="ce-name">Name</label>
          <input id="ce-name" value={nameEn} onChange={e => setNameEn(e.target.value)} placeholder="Name" className={input} />
          {nameJp && <p className="truncate text-xs sm:text-sm text-gray-500" lang="ja">{nameJp}</p>}
        </div>
      </section>

      <section className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <label className="space-y-1">
          <span className="block text-xs sm:text-sm font-semibold tracking-wide text-gray-400 uppercase">Cost</span>
          <input
            inputMode="numeric"
            value={cost ?? ""}
            onChange={e => { const v = e.target.value.replace(/\D/g, ""); setCost(v === "" ? null : Number(v)); }}
            className="h-10 w-20 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-right text-base text-gray-100 tabular-nums sm:text-sm focus:border-amber-300/60 focus:outline-none"
          />
        </label>
        <CustomSelect<CeBonusType>
          label="Bonus type"
          value={bonusType}
          onChange={value => typeof value === "string" && setBonusType(value)}
          options={[{ key: "percent", name: "Percent" }, { key: "points", name: "Points" }]}
          className="w-32"
        />
        <label className="space-y-1">
          <span className="block text-xs sm:text-sm font-semibold tracking-wide text-gray-400 uppercase">{bonusType === "percent" ? "Bond" : "Bond points"}</span>
          <span className="flex items-center gap-1.5">
            <input inputMode="numeric" value={bonus} onChange={e => setBonus(Number(e.target.value.replace(/\D/g, "")) || 0)} className="h-10 w-20 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-right text-base text-gray-100 tabular-nums sm:text-sm placeholder:text-gray-500 focus:border-amber-300/60 focus:outline-none" />
            <span className="text-sm sm:text-base text-gray-400">{bonusType === "percent" ? "%" : "pts"}</span>
          </span>
        </label>
        <label className="space-y-1">
          <span className="block text-xs sm:text-sm font-semibold tracking-wide text-gray-400 uppercase">On a support</span>
          <span className="flex items-center gap-1.5">
            <input
              inputMode="numeric"
              value={supportBonus ?? ""}
              placeholder={String(bonus)}
              onChange={e => { const v = e.target.value.replace(/\D/g, ""); setSupportBonus(v === "" ? null : Number(v)); }}
              className="h-10 w-20 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-right text-base text-gray-100 tabular-nums sm:text-sm placeholder:text-gray-500 focus:border-amber-300/60 focus:outline-none"
            />
            <span className="text-sm sm:text-base text-gray-400">{bonusType === "percent" ? "%" : "pts"}</span>
          </span>
        </label>
        <Switch checked={forAll} onChange={setForAll}>Every servant</Switch>
      </section>

      {forAll ? (
        <p className="text-sm sm:text-base text-gray-400">{fitting === null ? "Counting…" : `Fits all ${fitting} of your servants.`}</p>
      ) : (
      <section className="space-y-2">
        <h3 className="text-xs sm:text-sm font-semibold tracking-wide text-gray-400 uppercase">For servants with</h3>
        {shownGroups.map((group, i) => (
          <div key={i}>
            {i > 0 && <p className="py-1 text-center text-xs sm:text-sm font-semibold text-gray-500 uppercase">and</p>}
            <div className="space-y-2 rounded-xl bg-white/[0.03] p-3">
              {/* Type and pick the group's traits; all or any of them. */}
              <TraitPicker
                selected={group.traits}
                onToggle={id => setGroup(i, {
                  ...group,
                  traits: group.traits.includes(id) ? group.traits.filter(t => t !== id) : [...group.traits, id],
                })}
                mode={group.mode}
                onMode={mode => setGroup(i, { ...group, mode })}
                traits={traits}
                error={traitError}
              />
              {shownGroups.length > 1 && (
                <div className="flex justify-end">
                  <button type="button" onClick={() => removeGroup(i)} className="h-11 rounded-lg px-3 text-sm sm:text-base text-rose-300 sm:h-8 hover:bg-rose-500/10">
                    Remove group
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
        <button type="button" onClick={addGroup} className="h-11 rounded-lg px-3 text-sm sm:text-base text-amber-200 sm:h-9 hover:bg-white/[0.06]">
          + And another group
        </button>
        <p className="text-sm sm:text-base text-gray-400">
          {conditions.length > 0 && (fitting === null ? "Counting…" : `Fits ${fitting} of your ${ownedIds.length} servants.`)}
        </p>
      </section>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
        {ce && onDelete && (
          <button type="button" onClick={() => onDelete(ce)} className="h-10 rounded-xl px-3 text-sm sm:text-base text-rose-300 hover:bg-rose-500/10">
            Delete
          </button>
        )}
        <button type="button" onClick={onClose} className="ml-auto h-10 rounded-xl px-4 text-sm sm:text-base text-gray-300 hover:bg-white/[0.06]">
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          disabled={!nameEn.trim()}
          className="h-10 rounded-xl bg-amber-400/20 px-5 text-sm sm:text-base font-semibold text-amber-100 ring-1 ring-amber-300/60 hover:bg-amber-400/30 disabled:opacity-40"
        >
          Save
        </button>
      </div>
    </div>
  );

  return phone
    ? <BottomSheet title={title} onClose={onClose} tall>{body}</BottomSheet>
    : <Dialog title={title} onClose={onClose} tall>{body}</Dialog>;
}
