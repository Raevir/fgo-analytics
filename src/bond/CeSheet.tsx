// One bond CE, laid out as a servant's sheet: its portrait (beside it on desktop; on phones its icon,
// a tap showing the portrait), what it gives and who it's for. The edit button in the top bar turns
// it into the form: its number looked up on Atlas (name, images, bonus, and the conditions when
// Atlas lists them), where its portrait is cropped on the Party page, and who it's for as groups of
// traits; "Done editing" saves. A new CE opens as the form. A dialog on desktop, a bottom sheet on phones.
import { useMemo, useState, type ReactNode } from "react";
import { thumbHashUrl } from "@reavir/thumbhash";
import { BottomSheet, CustomSelect, EditButton, Switch, ThumbHashImage } from "@reavir/ui";
import { lookUpCe, type BondCe, type BondCeDraft, type CeBonusType, type ConditionGroup } from "../api/bondCes";
import type { Trait } from "../api/traits";
import { TraitPicker } from "../servants/TraitPicker";
import { CeIcon } from "../ui/CeIcon";
import { CePortrait } from "../ui/CePortrait";
import { Dialog } from "../ui/Dialog";
import { PortraitViewer } from "../ui/PortraitViewer";
import { fits } from "./check";
import { findPortraitFocus } from "./findFace";

interface CeSheetProps {
  /** The CE; null to add one. */
  ce: BondCe | null;
  /** Where a new one goes in the list. */
  nextPosition: number;
  traits: Trait[] | null;
  traitError: string | null;
  /** Each servant's traits, and which servants are mine: for "fits N of your servants". */
  byServant: Map<number, Set<number>> | null;
  ownedIds: number[];
  phone: boolean;
  /** Saves it; the CE as saved, or null when it couldn't be (the sheet stays in edit mode). */
  onSave: (draft: BondCeDraft, id: number | null) => Promise<BondCe | null>;
  onDelete?: (ce: BondCe) => void;
  onClose: () => void;
}

const HEADING = "text-xs font-semibold tracking-wide text-gray-400 uppercase sm:text-sm";

const EMPTY: Omit<BondCeDraft, "position"> = {
  collection_no: null, name_en: "", name_jp: null, face_url: null, face_thumbhash: null,
  portrait_url: null, portrait_thumbhash: null, portrait_focus: null, conditions: [], cost: null,
  bonus: 20, bonus_type: "percent", support_bonus: null, for_all: false,
};

const draftOf = (ce: BondCe | null, nextPosition: number): BondCeDraft => {
  if (!ce) return { ...EMPTY, position: nextPosition };
  const { id: _, ...draft } = ce;
  return draft;
};

/** A CE's bonus as it's shown: "+20%" or "+50 pts". */
export const bonusText = (amount: number, type: CeBonusType) => `+${amount}${type === "points" ? " pts" : "%"}`;

export function CeSheet({ ce, nextPosition, traits, traitError, byServant, ownedIds, phone, onSave, onDelete, onClose }: CeSheetProps) {
  /** The CE as saved (null: a new one, not saved yet). */
  const [saved, setSaved] = useState(ce);
  const [editMode, setEditMode] = useState(ce === null);
  const [draft, setDraft] = useState(() => draftOf(ce, nextPosition));
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState(false);
  const change = (patch: Partial<BondCeDraft>) => setDraft(d => ({ ...d, ...patch }));

  const shown = editMode ? draft : (saved ?? draft);
  const fitting = useMemo(
    () => (byServant ? ownedIds.filter(id => fits(byServant.get(id), shown.conditions, shown.for_all)).length : null),
    [byServant, ownedIds, shown.conditions, shown.for_all],
  );

  const save = async () => {
    const name = draft.name_en.trim();
    if (!name || saving) return;
    setSaving(true);
    const made = await onSave({ ...draft, name_en: name, conditions: draft.conditions.filter(g => g.traits.length > 0) }, saved?.id ?? null);
    setSaving(false);
    if (!made) return;
    setSaved(made);
    setDraft(draftOf(made, nextPosition));
    setEditMode(false);
  };
  const cancel = () => {
    if (!saved) { onClose(); return; }
    setDraft(draftOf(saved, nextPosition));
    setEditMode(false);
  };
  const toggleEdit = () => {
    if (editMode) void save();
    else { setDraft(draftOf(saved, nextPosition)); setEditMode(true); }
  };

  const title = saved ? saved.name_en : "Add a bond CE";
  const body = editMode ? (
    <CeForm
      draft={draft}
      onChange={change}
      fitting={fitting}
      ownedCount={ownedIds.length}
      traits={traits}
      traitError={traitError}
      saving={saving}
      onSave={() => void save()}
      onCancel={cancel}
      onDelete={saved && onDelete ? () => onDelete(saved) : undefined}
    />
  ) : (
    <CeView ce={shown} fitting={fitting} ownedCount={ownedIds.length} traits={traits} />
  );

  const portrait = shown.portrait_url
    ? <ThumbHashImage src={shown.portrait_url} placeholderUrl={thumbHashUrl(shown.portrait_thumbhash)} alt="" className="block w-full rounded-xl bg-white/[0.03]" imageClassName="w-full" />
    : <CeIcon ce={shown} className="aspect-square w-full rounded-xl" />;

  const content = phone ? (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        {shown.portrait_url ? (
          <button type="button" onClick={() => setViewing(true)} aria-label="Show the portrait" className="shrink-0">
            <CeIcon ce={shown} className="size-16 rounded-xl" />
          </button>
        ) : <CeIcon ce={shown} className="size-16 rounded-xl" />}
        <Identity ce={shown} />
      </div>
      {body}
      {viewing && shown.portrait_url && <PortraitViewer src={shown.portrait_url} placeholderUrl={thumbHashUrl(shown.portrait_thumbhash)} onClose={() => setViewing(false)} />}
    </div>
  ) : (
    <div className="grid grid-cols-[14rem_minmax(0,1fr)] gap-6 p-6 min-[80rem]:grid-cols-[18rem_minmax(0,1fr)]">
      <aside className="sticky top-6 space-y-3 self-start">
        {portrait}
        <Identity ce={shown} />
      </aside>
      <div className="min-w-0">{body}</div>
    </div>
  );

  const editSwitch = (saved || !editMode) && (
    <EditButton look="square" pressed={editMode} onClick={toggleEdit} label={editMode ? "Done editing" : "Edit"} />
  );
  return phone
    ? <BottomSheet title={title} onClose={onClose} headerAction={editSwitch || undefined} tall>{content}</BottomSheet>
    : <Dialog title={title} onClose={onClose} headerAction={editSwitch || undefined} tall>{content}</Dialog>;
}

/** Its Japanese name, number and cost. */
function Identity({ ce }: { ce: BondCeDraft }) {
  return (
    <div className="min-w-0 space-y-0.5">
      {ce.name_jp && <p className="text-sm text-gray-300 sm:text-base" lang="ja">{ce.name_jp}</p>}
      <p className="text-xs text-gray-500 tabular-nums sm:text-base">
        {[ce.collection_no !== null && `#${ce.collection_no}`, ce.cost !== null && `Cost ${ce.cost}`].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}

/** One of its numbers, in a tile. */
function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg bg-white/[0.04] px-3 py-2">
      <dt className={`truncate ${HEADING}`}>{label}</dt>
      <dd className="truncate text-xl font-semibold text-gray-100 tabular-nums sm:text-2xl">{children}</dd>
    </div>
  );
}

function CeView({ ce, fitting, ownedCount, traits }: { ce: BondCeDraft; fitting: number | null; ownedCount: number; traits: Trait[] | null }) {
  const names = useMemo(() => new Map((traits ?? []).map(t => [t.id, t.name])), [traits]);
  const groups = ce.conditions.filter(g => g.traits.length > 0);
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Bond"><span className="text-emerald-300">{bonusText(ce.bonus, ce.bonus_type)}</span></Stat>
        <Stat label="On a support">{bonusText(ce.support_bonus ?? ce.bonus, ce.bonus_type)}</Stat>
        <Stat label="Fits">{fitting ?? "…"}<span className="text-base font-normal text-gray-500">/{ownedCount}</span></Stat>
      </dl>

      {ce.portrait_url && (
        <section className="space-y-2">
          <h3 className={HEADING}>Party page</h3>
          <CePortrait ce={ce} className="rounded-xl" />
        </section>
      )}

      <section className="space-y-2">
        <h3 className={HEADING}>For servants with</h3>
        {ce.for_all ? (
          <p className="text-sm text-gray-300 sm:text-base">Every servant</p>
        ) : groups.length === 0 ? (
          <p className="text-sm text-gray-500 sm:text-base">None</p>
        ) : (
          groups.map((group, i) => (
            <div key={i}>
              {i > 0 && <p className="py-1 text-center text-xs font-semibold text-gray-500 uppercase sm:text-sm">and</p>}
              <div className="space-y-1.5 rounded-xl bg-white/[0.03] p-3">
                {group.traits.length > 1 && <p className="text-xs text-gray-500 sm:text-sm">{group.mode === "all" ? "All of" : "Any of"}</p>}
                <div className="flex flex-wrap gap-1.5">
                  {group.traits.map(id => (
                    <span key={id} className="rounded-md bg-white/[0.06] px-2 py-0.5 text-xs text-gray-200 sm:text-sm">{names.get(id) ?? "…"}</span>
                  ))}
                </div>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

type Lookup = { status: "idle" | "loading" | "missing" } | { status: "found"; detail: string | null } | { status: "error"; message: string };

const input = "h-11 sm:h-10 w-full min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-base text-gray-100 placeholder:text-gray-500 focus:border-amber-300/60 sm:text-sm focus:outline-none";
const numberInput = "h-11 w-20 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-right text-base text-gray-100 tabular-nums placeholder:text-gray-500 focus:border-amber-300/60 focus:outline-none sm:h-10 sm:text-sm";

function CeForm({ draft, onChange, fitting, ownedCount, traits, traitError, saving, onSave, onCancel, onDelete }: {
  draft: BondCeDraft;
  onChange: (patch: Partial<BondCeDraft>) => void;
  fitting: number | null;
  ownedCount: number;
  traits: Trait[] | null;
  traitError: string | null;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const [number, setNumber] = useState(draft.collection_no ? String(draft.collection_no) : "");
  const [lookup, setLookup] = useState<Lookup>({ status: "idle" });
  const [finding, setFinding] = useState(false);
  const unit = draft.bonus_type === "points" ? "pts" : "%";

  const look = async () => {
    const n = Number.parseInt(number, 10);
    if (!Number.isFinite(n) || n <= 0) return;
    setLookup({ status: "loading" });
    try {
      const found = await lookUpCe(n);
      if (!found) { setLookup({ status: "missing" }); return; }
      const { detail, conditions, ...fields } = found;
      // Atlas's conditions only where none are set yet: never over mine.
      const mine = draft.conditions.some(g => g.traits.length > 0);
      onChange({ ...fields, ...(mine || conditions.length === 0 ? {} : { conditions }) });
      setLookup({ status: "found", detail });
    } catch (error) {
      setLookup({ status: "error", message: error instanceof Error ? error.message : String(error) });
    }
  };

  const findFocus = async () => {
    if (!draft.face_url || !draft.portrait_url) return;
    setFinding(true);
    const focus = await findPortraitFocus(draft.face_url, draft.portrait_url);
    setFinding(false);
    if (focus !== null) onChange({ portrait_focus: focus });
  };

  const groups = draft.conditions.length > 0 ? draft.conditions : [{ mode: "any" as const, traits: [] }];
  const setGroups = (conditions: ConditionGroup[]) => onChange({ conditions });
  const setGroup = (i: number, group: ConditionGroup) => setGroups(groups.map((g, j) => (j === i ? group : g)));
  const counted = groups.some(g => g.traits.length > 0);

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <label className={HEADING} htmlFor="ce-number">CE number</label>
        <div className="flex gap-2">
          <input
            id="ce-number"
            inputMode="numeric"
            value={number}
            onChange={e => setNumber(e.target.value.replace(/\D/g, ""))}
            onKeyDown={e => { if (e.key === "Enter") void look(); }}
            className={`${input} max-w-36`}
          />
          <button
            type="button"
            onClick={() => void look()}
            disabled={!number || lookup.status === "loading"}
            className="h-11 shrink-0 rounded-xl bg-white/[0.08] px-4 text-sm text-gray-100 hover:bg-white/[0.12] disabled:opacity-40 sm:h-10 sm:text-base"
          >
            {lookup.status === "loading" ? "Looking up…" : "Look up on Atlas"}
          </button>
        </div>
        {lookup.status === "missing" && <p className="text-sm text-rose-300 sm:text-base">Atlas has no CE {number}.</p>}
        {lookup.status === "error" && <p className="text-sm text-rose-300 sm:text-base">Couldn't reach Atlas: {lookup.message}</p>}
        {lookup.status === "found" && lookup.detail && <p className="text-sm text-gray-400 sm:text-base" lang="ja">{lookup.detail}</p>}
      </section>

      <section className="space-y-1">
        <label className={HEADING} htmlFor="ce-name">Name</label>
        <input id="ce-name" value={draft.name_en} onChange={e => onChange({ name_en: e.target.value })} className={input} />
      </section>

      {draft.portrait_url && (
        <section className="space-y-2">
          <h3 className={HEADING}>Party page</h3>
          <CePortrait ce={draft} className="rounded-xl" />
          <div className="flex items-center gap-3">
            <label className="sr-only" htmlFor="ce-crop">Crop</label>
            <input
              id="ce-crop"
              type="range"
              min={0}
              max={100}
              value={Math.round((draft.portrait_focus ?? 0.5) * 100)}
              onChange={e => onChange({ portrait_focus: Number(e.target.value) / 100 })}
              className="h-11 min-w-0 flex-1 cursor-pointer accent-amber-300"
            />
            <button
              type="button"
              onClick={() => void findFocus()}
              disabled={finding || !draft.face_url}
              className="h-11 shrink-0 rounded-xl bg-white/[0.08] px-4 text-sm text-gray-100 hover:bg-white/[0.12] disabled:opacity-40 sm:h-10 sm:text-base"
            >
              Auto
            </button>
          </div>
        </section>
      )}

      <section className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <label className="space-y-1">
          <span className={`block ${HEADING}`}>Cost</span>
          <input
            inputMode="numeric"
            value={draft.cost ?? ""}
            onChange={e => { const v = e.target.value.replace(/\D/g, ""); onChange({ cost: v === "" ? null : Number(v) }); }}
            className={numberInput}
          />
        </label>
        <div className="space-y-1">
          <span className={`block ${HEADING}`}>Bonus</span>
          <CustomSelect<CeBonusType>
            label="Bonus"
            value={draft.bonus_type}
            onChange={value => typeof value === "string" && onChange({ bonus_type: value })}
            options={[{ key: "percent", name: "Percent" }, { key: "points", name: "Points" }]}
            className="w-32"
          />
        </div>
        <label className="space-y-1">
          <span className={`block ${HEADING}`}>Bond</span>
          <span className="flex items-center gap-1.5">
            <input inputMode="numeric" value={draft.bonus} onChange={e => onChange({ bonus: Number(e.target.value.replace(/\D/g, "")) || 0 })} className={numberInput} />
            <span className="w-7 text-sm text-gray-400 sm:text-base">{unit}</span>
          </span>
        </label>
        <label className="space-y-1">
          <span className={`block ${HEADING}`}>On a support</span>
          <span className="flex items-center gap-1.5">
            <input
              inputMode="numeric"
              value={draft.support_bonus ?? ""}
              placeholder={String(draft.bonus)}
              onChange={e => { const v = e.target.value.replace(/\D/g, ""); onChange({ support_bonus: v === "" ? null : Number(v) }); }}
              className={numberInput}
            />
            <span className="w-7 text-sm text-gray-400 sm:text-base">{unit}</span>
          </span>
        </label>
        <Switch checked={draft.for_all} onChange={for_all => onChange({ for_all })}>Every servant</Switch>
      </section>

      {draft.for_all ? (
        <p className="text-sm text-gray-400 sm:text-base">{fitting === null ? "Counting…" : `Fits all ${fitting} of your servants.`}</p>
      ) : (
        <section className="space-y-2">
          <h3 className={HEADING}>For servants with</h3>
          {groups.map((group, i) => (
            <div key={i}>
              {i > 0 && <p className="py-1 text-center text-xs font-semibold text-gray-500 uppercase sm:text-sm">and</p>}
              <div className="space-y-2 rounded-xl bg-white/[0.03] p-3">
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
                {groups.length > 1 && (
                  <div className="flex justify-end">
                    <button type="button" onClick={() => setGroups(groups.filter((_, j) => j !== i))} className="h-11 rounded-lg px-3 text-sm text-rose-300 hover:bg-rose-500/10 sm:h-8 sm:text-base">
                      Remove group
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setGroups([...groups, { mode: "any", traits: [] }])} className="h-11 rounded-lg px-3 text-sm text-amber-200 hover:bg-white/[0.06] sm:h-9 sm:text-base">
            + And another group
          </button>
          <p className="min-h-6 text-sm text-gray-400 sm:text-base">
            {counted && (fitting === null ? "Counting…" : `Fits ${fitting} of your ${ownedCount} servants.`)}
          </p>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
        {onDelete && (
          <button type="button" onClick={onDelete} className="h-11 rounded-xl px-3 text-sm text-rose-300 hover:bg-rose-500/10 sm:h-10 sm:text-base">
            Delete
          </button>
        )}
        <button type="button" onClick={onCancel} className="ml-auto h-11 rounded-xl px-4 text-sm text-gray-300 hover:bg-white/[0.06] sm:h-10 sm:text-base">
          Cancel
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={!draft.name_en.trim() || saving}
          className="h-11 rounded-xl bg-amber-400/20 px-5 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/60 hover:bg-amber-400/30 disabled:opacity-40 sm:h-10 sm:text-base"
        >
          Save
        </button>
      </div>
    </div>
  );
}
