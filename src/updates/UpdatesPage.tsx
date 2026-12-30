// What the last syncs changed (/m/fgo/updates), under the sync's status (SyncStatus.tsx), servant by servant: each text before and now, side by side,
// what differs marked. Keep the new one, or the old one or my own wording: those are saved as my
// corrections (fgo_text_edits), which a sync never overwrites. Looked over, a change is no longer listed.
import { useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { Account, HostServices } from "@reavir/module-contract";
import { LIT_FLOOR, ThumbHashImage } from "@reavir/ui";
import { thumbHashUrl } from "@reavir/thumbhash";
import type { ServantSummary } from "../api/catalog";
import { valueText } from "../api/skillValues";
import { saveTextEdit, TEXT_FIELDS, textEditKey, withEdit, type TextEdit, type TextFields, type TextKind } from "../api/textEdits";
import { markReviewed, unmarkReviewed, type Update, type Version } from "../api/updates";
import { useLang } from "../i18n/lang";
import { loadTranslations, translated, type Machine, type Translations } from "../i18n/translations";
import { displayName } from "../servants/filter";
import { MachineBadge } from "../servants/ServantSheet";
import { atlasTexts, EditForm, FIELD_LABEL, TextEditingContext, type TextItem } from "../servants/textForm";
import { diffTexts, type Part } from "./diff";
import { SyncStatus } from "./SyncStatus";

const NO_FIELDS: TextFields = { name_jp: null, name_en: null, detail_jp: null, detail_en: null };
type Field = (typeof TEXT_FIELDS)[number];

interface UpdatesPageProps {
  account: Account;
  host: HostServices;
  updates: Update[];
  onUpdatesChange: Dispatch<SetStateAction<Update[]>>;
  servants: ServantSummary[];
  textEdits: Map<string, TextEdit>;
  onTextEditsChange: Dispatch<SetStateAction<Map<string, TextEdit>>>;
  faceUrl: (path: string) => string;
  onSelect: (servant: ServantSummary) => void;
  /** A sync started on the page is done: the servants and updates are read again. */
  onSynced: () => void;
}

const itemOf = (u: Update, v: Version): TextItem => ({
  id: u.source_id,
  name_jp: v.name_jp ?? "",
  name_en: v.name_en ?? null,
  detail_jp: v.detail_jp ?? null,
  detail_en: v.detail_en ?? null,
  effect_values: v.effect_values ?? [],
});

/** A version's texts as the app shows them: with the numbers in them. */
/** Where each kind's machine translations are (i18n/translations.ts). */
const TRANSLATED = { servant: "servants", skill: "skills", np: "nps", ce: "ces" } as const satisfies Record<Update["kind"], keyof Translations>;

/**
 * A version as the sheet shows it: with the machine English where it has none of its own (so a
 * Japan-only text that gets its official English is compared with the machine one I've been reading),
 * which of its fields are machine-made, and its values as text.
 */
function shown(u: Update, v: Version, translations: Translations | null): { fields: TextFields; machine?: Machine; values: string | null } {
  const plain = itemOf(u, v);
  const item = translations ? translated(plain, translations[TRANSLATED[u.kind]][u.source_id], translations) : plain;
  const texts = u.kind === "ce" ? { jp: item.detail_jp, en: item.detail_en } : atlasTexts(u.kind, item);
  return {
    fields: { name_jp: item.name_jp || null, name_en: item.name_en, detail_jp: texts.jp, detail_en: texts.en },
    machine: item.machine,
    values: item.effect_values.map(valueText).join("\n") || null,
  };
}

/** Whether a field of a version is machine-made. */
const isMachine = (machine: Machine | undefined, field: Field) => (field === "name_en" ? !!machine?.name : field === "detail_en" ? !!machine?.detail : false);

export function UpdatesPage({ account, host, updates, onUpdatesChange, servants, textEdits, onTextEditsChange, faceUrl, onSelect, onSynced }: UpdatesPageProps) {
  const { supabase, user } = account;
  const { lang } = useLang();
  const byId = useMemo(() => new Map(servants.map(s => [s.id, s])), [servants]);
  // The machine translations, as the sheet shows them; the changes without them until they load.
  const [translations, setTranslations] = useState<Translations | null>(null);
  useEffect(() => { loadTranslations().then(setTranslations, () => {}); }, []);

  // By servant, in the order they were found; the shared ones together.
  const groups = useMemo(() => {
    const map = new Map<number | null, Update[]>();
    for (const u of updates) map.set(u.servant_id, [...(map.get(u.servant_id) ?? []), u]);
    return [...map];
  }, [updates]);

  const setEdit = (kind: TextKind, id: number, edit: TextEdit | undefined) => onTextEditsChange(edits => {
    const next = new Map(edits);
    if (edit && TEXT_FIELDS.some(f => edit[f])) next.set(textEditKey(kind, id), edit);
    else next.delete(textEditKey(kind, id));
    return next;
  });

  /** Looked over: off the list, with Undo. `edit`: my correction saved with it (or taken away). */
  const review = async (list: Update[], said: string, edit?: { kind: TextKind; id: number; fields: TextFields; before: TextEdit | undefined; saved?: boolean }) => {
    const ids = new Set(list.map(u => u.id));
    const asEdit = (fields: TextFields): TextEdit => ({ ...fields, kind: edit!.kind, source_id: edit!.id });
    try {
      if (edit && !edit.saved) {
        await saveTextEdit(supabase, user.id, asEdit(edit.fields));
        setEdit(edit.kind, edit.id, asEdit(edit.fields));
      }
      await markReviewed(supabase, user.id, [...ids]);
    } catch (error) {
      host.toast(`Couldn't save: ${(error as Error).message}`, "error");
      return;
    }
    onUpdatesChange(all => all.filter(u => !ids.has(u.id)));
    host.toast(said, {
      action: {
        label: "Undo",
        onClick: () => {
          const back = async () => {
            if (edit) {
              const { kind: _, source_id: __, ...fields } = edit.before ?? { ...NO_FIELDS, kind: edit.kind, source_id: edit.id };
              await saveTextEdit(supabase, user.id, asEdit(fields));
              setEdit(edit.kind, edit.id, edit.before);
            }
            await unmarkReviewed(supabase, [...ids]);
            onUpdatesChange(all => [...all, ...list].sort((a, b) => a.id - b.id));
          };
          back().catch(error => host.toast(`Couldn't undo: ${error.message}`, "error"));
        },
      },
    });
  };

  const editing = useMemo(() => ({
    save: async (kind: TextKind, item: TextItem, fields: TextFields) => {
      const edit: TextEdit = { kind, source_id: item.id, ...fields };
      try {
        await saveTextEdit(supabase, user.id, edit);
      } catch (error) {
        host.toast(`Couldn't save the correction: ${(error as Error).message}`, "error");
        throw error;
      }
      setEdit(kind, item.id, edit);
    },
  // setEdit only uses onTextEditsChange.
  }), [supabase, user.id, host, onTextEditsChange]);

  const status = <SyncStatus supabase={supabase} servants={servants} faceUrl={faceUrl} onSynced={onSynced} desktop={host.desktop} />;
  if (!updates.length) {
    return (
      <div className="space-y-6 pt-4 pb-8">
        {status}
        <p className="py-6 text-center text-sm text-gray-400 sm:text-base">Nothing new.</p>
      </div>
    );
  }
  return (
    <TextEditingContext.Provider value={editing}>
      <div className="space-y-6 pt-4 pb-8">
        {status}
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-base font-semibold text-white sm:text-lg">Game updates<span className="font-normal text-gray-500 tabular-nums"> · {updates.length}</span></h1>
          {groups.length > 1 && <Action onClick={() => void review(updates, `${updates.length} updates kept`)}>Keep all</Action>}
        </div>
        {groups.map(([id, list]) => {
          const servant = id === null ? undefined : byId.get(id);
          return (
            <section key={id ?? "shared"} className="space-y-2">
              <div className="flex min-h-12 items-center gap-3">
                {servant ? (
                  <button type="button" onClick={() => onSelect(servant)} className="flex min-w-0 items-center gap-3 text-left hover:underline">
                    {servant.face_path && <ThumbHashImage src={faceUrl(servant.face_path)} placeholderUrl={thumbHashUrl(servant.face_thumbhash)} alt="" loading="lazy" className="size-11 shrink-0 rounded-lg sm:size-12" />}
                    <span className="truncate text-sm font-medium text-white sm:text-base">{displayName(servant, lang)}</span>
                  </button>
                ) : <span className="text-sm font-medium text-white sm:text-base">Shared by several servants</span>}
                {list.length > 1 && <span className="ml-auto shrink-0"><Action onClick={() => void review(list, `${list.length} updates kept`)}>Keep all {list.length}</Action></span>}
              </div>
              <ul className="space-y-2">
                {list.map(u => <UpdateCard key={u.id} update={u} translations={translations} edit={u.kind === "ce" ? undefined : textEdits.get(textEditKey(u.kind, u.source_id))} onReview={(said, edit) => review([u], said, edit)} />)}
              </ul>
            </section>
          );
        })}
      </div>
    </TextEditingContext.Provider>
  );
}

function Action({ onClick, strong = false, children }: { onClick: () => void; strong?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-11 rounded-xl px-4 text-sm font-medium sm:h-10 sm:text-base ${strong ? "bg-sky-400/20 text-sky-100 ring-1 ring-sky-300/40 hover:bg-sky-400/30" : "bg-white/[0.06] text-gray-200 hover:bg-white/[0.1]"}`}
    >
      {children}
    </button>
  );
}

function UpdateCard({ update: u, translations, edit, onReview }: {
  update: Update;
  translations: Translations | null;
  /** My correction of it, shown in the app instead of either. */
  edit: TextEdit | undefined;
  onReview: (said: string, edit?: { kind: TextKind; id: number; fields: TextFields; before: TextEdit | undefined; saved?: boolean }) => void;
}) {
  const [open, setOpen] = useState(false);
  /** My correction as it was when I opened the form, for Undo. */
  const [was, setWas] = useState<TextEdit | undefined>(undefined);
  const after = shown(u, u.after, translations);
  const before = u.before ? shown(u, u.before, translations) : null;
  const now = after.fields;
  const old = before?.fields ?? NO_FIELDS;
  const differs = TEXT_FIELDS.filter(f => now[f] !== old[f] && (now[f] || old[f]));
  const values = { before: before?.values ?? null, after: after.values };
  const name = u.after.name_en ?? u.after.name_jp ?? "";
  const kind = u.kind === "ce" ? null : u.kind;
  const mine = edit ? differs.filter(f => edit[f] !== null) : [];
  // The old wording can only be kept where there was some, and of the same thing: not over a rank-up.
  const canKeepOld = kind !== null && u.what === "changed" && differs.some(f => old[f]);

  const { kind: _, source_id: __, ...editFields } = edit ?? { ...NO_FIELDS, kind: "skill", source_id: 0 };
  const save = (said: string, fields: TextFields) => onReview(said, { kind: kind!, id: u.source_id, fields, before: edit });
  const keepOld = () => save(`Kept the old text of ${name}`, { ...editFields, ...Object.fromEntries(differs.filter(f => old[f]).map(f => [f, old[f]])) });
  const useNew = () => save(`${name} uses the new text`, { ...editFields, ...Object.fromEntries(mine.map(f => [f, null])) });

  return (
    <li {...LIT_FLOOR} className="@container space-y-3 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/[0.06] sm:p-4">
      <p className="text-sm text-gray-400 sm:text-base">
        {[u.after.place ?? (u.what === "new" ? "New servant" : "Name"), u.after.place && (u.what === "changed" ? "Changed" : u.before ? "New version" : "New")].filter(Boolean).join(" · ")}
        {/* The name, unless it's one of the rows below. */}
        {!differs.includes("name_en") && !differs.includes("name_jp") && <span className="font-medium text-gray-100"> · {name}</span>}
      </p>
      <div className="space-y-3">
        {differs.map(f => (
          <Compare
            key={f}
            label={FIELD_LABEL[f]}
            field={f}
            before={old[f]}
            after={now[f]}
            machine={{ before: isMachine(before?.machine, f), after: isMachine(after.machine, f) }}
            only={!u.before}
            mine={mine.includes(f) ? edit![f] : null}
          />
        ))}
        {values.before !== values.after && <Compare label="Values" before={values.before} after={values.after} only={!u.before} mine={null} />}
      </div>
      {open && kind ? (
        <EditForm
          kind={kind}
          item={withEdit(itemOf(u, u.after), edit)}
          fields={kind === "servant" ? (["name_en", "name_jp"] as Field[]) : TEXT_FIELDS}
          onDone={saved => {
            setOpen(false);
            if (saved) onReview(`Saved your text of ${name}`, { kind, id: u.source_id, fields: NO_FIELDS, before: was, saved: true });
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Action strong onClick={() => onReview(mine.length ? `Kept your text of ${name}` : `${name} kept`)}>{mine.length ? "Keep mine" : canKeepOld ? "Keep new" : "OK"}</Action>
          {mine.length > 0 ? <Action onClick={useNew}>Use new</Action> : canKeepOld && <Action onClick={keepOld}>Keep old</Action>}
          {kind && <Action onClick={() => { setWas(edit); setOpen(true); }}>Edit</Action>}
        </div>
      )}
    </li>
  );
}

/** One text before and now: side by side with the room for it, one above the other without. */
function Compare({ label, field, before, after, machine, only, mine }: {
  label: string;
  field?: Field;
  before: string | null;
  after: string | null;
  /** Which of the two is a machine translation (marked "MT", as the sheet marks it). */
  machine?: { before: boolean; after: boolean };
  /** Nothing to compare with: just the new one. */
  only: boolean;
  mine: string | null;
}) {
  const parts = diffTexts(before ?? "", after ?? "");
  const lang = field?.endsWith("jp") ? "ja" : undefined;
  const cell = "min-w-0 rounded-lg bg-black/25 px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-line text-gray-200 sm:text-base";
  const text = (list: Part[], mark: string) => (list.length ? list.map((p, i) => (p.changed && !only && before && after ? <mark key={i} className={`rounded-sm ${mark}`}>{p.text}</mark> : p.text)) : <span className="text-gray-500">–</span>);
  return (
    <div className="space-y-1">
      <p className="text-xs text-gray-400 sm:text-sm">{label}</p>
      <div className={`grid gap-1.5 ${only ? "" : "@2xl:grid-cols-2"}`} lang={lang}>
        {!only && <p className={`${cell} ring-1 ring-rose-400/20`}><span className="sr-only">Before: </span>{machine?.before && <><MachineBadge /> </>}{text(parts.before, "bg-rose-400/30 text-rose-50")}</p>}
        <p className={`${cell} ring-1 ring-emerald-400/25`}><span className="sr-only">Now: </span>{machine?.after && <><MachineBadge /> </>}{text(parts.after, "bg-emerald-400/30 text-emerald-50")}</p>
        {mine !== null && <p className={`${cell} ring-1 ring-sky-400/40 ${only ? "" : "@2xl:col-span-2"}`}><span className="text-sky-300">Mine </span>{mine}</p>}
      </div>
    </div>
  );
}
