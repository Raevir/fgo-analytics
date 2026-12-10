// FGO as a Rae Hub module: the hub draws this inside its frame, signed in already (`account`).
// The start screen is the servant list: every servant as a face icon, like the game's own list,
// with search, filters and sort (rae-hub/TODO.md, "Plan: FGO as a module", Phase 2).
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import type { ModuleProps } from "@reavir/module-contract";
import { artUrl, isMissingTable, listOwned, listServants, type OwnedServant, type ServantSummary } from "./api/catalog";
import { DEFAULT_OPTIONS, listServants as arrange, type ListOptions } from "./servants/filter";
import { ServantGrid } from "./servants/ServantGrid";
import { DesktopControls, PhoneControls } from "./servants/ListControls";
import { useIsPhone } from "./ui/useIsPhone";

type State =
  | { status: "loading" }
  | { status: "ready"; servants: ServantSummary[]; owned: Map<number, OwnedServant> }
  | { status: "no-tables" }
  | { status: "error"; message: string };

/** Filters and sort are remembered on this device (not the search). Prefixed: the hub's modules share one origin. */
const OPTIONS_KEY = "fgo:servant-list";

function loadOptions(): ListOptions {
  try {
    const saved = JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? "null");
    return saved ? { ...DEFAULT_OPTIONS, ...saved, search: "" } : DEFAULT_OPTIONS;
  } catch {
    return DEFAULT_OPTIONS;
  }
}

function saveOptions({ search: _, ...rest }: ListOptions) {
  try { localStorage.setItem(OPTIONS_KEY, JSON.stringify(rest)); } catch { /* private mode: not remembered */ }
}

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
  const [options, setOptions] = useState(loadOptions);
  const phone = useIsPhone();

  useEffect(() => {
    let active = true;
    Promise.all([listServants(account.supabase), listOwned(account.supabase)])
      .then(([servants, owned]) => active && setState({
        status: "ready",
        servants,
        owned: new Map(owned.map(o => [o.servant_id, o])),
      }))
      .catch(error => active && setState(
        isMissingTable(error) ? { status: "no-tables" } : { status: "error", message: error.message },
      ));
    return () => { active = false; };
  }, [account]);

  const changeOptions = useCallback((next: ListOptions) => {
    setOptions(next);
    saveOptions(next);
  }, []);

  // Typing stays quick while the grid catches up.
  const deferred = useDeferredValue(options);
  const shown = useMemo(
    () => (state.status === "ready" ? arrange(state.servants, state.owned, deferred) : []),
    [state, deferred],
  );
  const faceUrl = useCallback((path: string) => artUrl(account.supabase, path), [account]);

  const Controls = phone ? PhoneControls : DesktopControls;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-[calc(var(--safe-bottom)+2rem)]">
      {state.status !== "ready" && (
        <h1 className="pt-6 text-[28px] font-semibold tracking-tight text-white sm:pt-10">FGO</h1>
      )}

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
          {/* Stays in view while scrolling, below the hub's bar on phones. */}
          <div className="sticky top-(--hub-top) z-10 -mx-4 border-b border-white/[0.06] bg-[#020618]/90 px-4 pt-3 pb-3 backdrop-blur sm:pt-6">
            <h1 className="sr-only">FGO servants</h1>
            <Controls options={options} onChange={changeOptions} count={shown.length} />
          </div>
          <div className="pt-4">
            {shown.length > 0 ? (
              <ServantGrid
                servants={shown}
                owned={state.owned}
                dimMissing={state.owned.size > 0}
                faceUrl={faceUrl}
              />
            ) : (
              <p className="py-10 text-center text-sm text-gray-400">No servants match.</p>
            )}
          </div>
        </>
      )}
    </main>
  );
}
