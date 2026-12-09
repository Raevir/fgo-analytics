// FGO as a Rae Hub module: the hub draws this inside its frame, signed in already (`account`).
// Phase 1 of the rebuild (rae-hub/TODO.md, "Plan: FGO as a module"): shows what the sync has
// brought in, to check the whole way through: tables, the hub's client, art in Storage, the image
// cache. The servant list proper comes next.
import { useEffect, useState } from "react";
import type { ModuleProps } from "@reavir/module-contract";
import { artUrl, isMissingTable, listServants, type ServantSummary } from "./api/catalog";

type State =
  | { status: "loading" }
  | { status: "ready"; servants: ServantSummary[] }
  | { status: "no-tables" }
  | { status: "error"; message: string };

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
      <h2 className="font-semibold text-white">{title}</h2>
      <div className="mt-1 text-sm leading-relaxed text-gray-400">{children}</div>
    </div>
  );
}

const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[13px] text-amber-200">{children}</code>
);

export default function FgoModule({ account }: ModuleProps) {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let active = true;
    listServants(account.supabase)
      .then(servants => active && setState({ status: "ready", servants }))
      .catch(error => active && setState(
        isMissingTable(error) ? { status: "no-tables" } : { status: "error", message: error.message },
      ));
    return () => { active = false; };
  }, [account]);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-[calc(var(--safe-bottom)+2rem)] sm:pt-10">
      <h1 className="text-[28px] font-semibold tracking-tight text-white">FGO</h1>

      {state.status === "loading" && <p className="mt-2 text-sm text-gray-400">Loading servants…</p>}

      {state.status === "error" && <Notice title="Couldn't load the servants">{state.message}</Notice>}

      {state.status === "no-tables" && (
        <Notice title="The database isn't set up yet">
          Apply the FGO migration in the hub (<Code>npx supabase db push</Code>), then bring the game data in from
          Atlas Academy: <Code>npm run sync</Code> in <Code>modules/fgo</Code>.
        </Notice>
      )}

      {state.status === "ready" && state.servants.length === 0 && (
        <Notice title="No servants yet">
          Bring the game data in from Atlas Academy: <Code>npm run sync</Code> in <Code>modules/fgo</Code>.
        </Notice>
      )}

      {state.status === "ready" && state.servants.length > 0 && (
        <>
          <p className="mt-1 text-sm text-gray-400">
            {state.servants.length} servants, {state.servants.filter(s => !s.na_released).length} of them JP only.
            The full list comes next.
          </p>
          <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-2">
            {state.servants.map(servant => (
              <li key={servant.id} title={`#${servant.collection_no} ${servant.name_en ?? servant.name_jp}`}>
                {servant.face_path ? (
                  <img
                    src={artUrl(account.supabase, servant.face_path)}
                    alt={servant.name_en ?? servant.name_jp}
                    loading="lazy"
                    className="aspect-square w-full rounded-xl bg-white/[0.04] object-cover"
                  />
                ) : (
                  <div className="flex aspect-square items-center justify-center rounded-xl bg-white/[0.04] text-xs text-gray-500">
                    #{servant.collection_no}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
