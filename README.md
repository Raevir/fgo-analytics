# FGO

My Fate/Grand Order servants and how far I've raised them, with the game's data from
[Atlas Academy](https://atlasacademy.io). A module of [Rae Hub](https://gitlab.com/Reavir/rae-hub):
it runs only inside the hub, at `/m/fgo`, signed in through the hub.

Rebuilt from an older app (React + Express + SQLite, data scraped from the Fandom wiki and
appmedia.jp; in git history, before the rebuild). Plan and what's next: rae-hub's `TODO.md`,
"Plan: FGO as a module".

What it does:

- **Servants**: every servant as a face icon; search (English, Japanese, number), class, rarity,
  owned, trait (all / any of) and "Effective against" filters, sort. A servant's sheet: my progress
  (level, ascension, NP, bond and its points, skill and append levels), skills, Noble Phantasm,
  what it's effective against, its bond CE, traits. English or Japanese with furigana (F1).
- **Effective against**: servants with something against an enemy's trait or state, from their
  Noble Phantasm, skills, append skills, passives or bond CE: more damage (special attack, damage,
  attack, critical, instant death, lowering the enemy's resistance) or protection (defence,
  immunity, resistance), narrowed by kind if wanted.
- **Bond CEs**: my bond CEs (added by number from Atlas, conditions as groups of traits) against
  my servants still worth farming (bond 16 and those waiting for a material hidden).

## Structure

```
src/manifest.tsx        what the hub shows before opening the module (name, icon)
src/index.tsx           the module's screen (ModuleProps: host services, path, the signed-in account)
src/api/                reading the game data and my progress through the hub's Supabase client
src/servants/           the servant list (icon grid, search, filters, traits, sort; filter.ts is
                        tested) and a servant's sheet (details, my progress, bond points)
src/i18n/               English / Japanese (F1), furigana from src/data/furigana.json
src/bond/               the bond CE check: my bond CEs (from Atlas by number) × my servants
src/assets/class/       class icons
src/ui/                 shared pieces (bottom sheet for phones, dialog for desktop, stepper)
src/data/furigana.json  hand-made readings and meanings for the Japanese text (744 terms)
scripts/sync-atlas.mjs  brings the game data in from Atlas Academy (run by hand)
scripts/atlas.mjs       how Atlas's data maps onto the tables (tested: scripts/atlas.test.mjs)
```

The database tables and the image bucket are in the hub: `supabase/migrations/*_fgo.sql`.

## Running it

From the hub's folder, with this repository in `modules/fgo` (a submodule):

```bash
npm install
npm run dev          # the hub, with FGO in its navigation
```

Tests (the Atlas mapping): `npm test` in `modules/fgo`.

It runs only inside the hub: besides the module contract, it uses the components shared by the hub's
modules (`@reavir/ui`, the hub's `packages/ui`: bottom sheet, edit button, scroll lock).

On another machine: after `git submodule update --init` in the hub, `git switch main` here
(submodules check out without a branch). For the sync, also this folder's `.env` (below); it
isn't in git.

## Game data (Atlas Academy)

Atlas Academy publishes the game's own data, read from the game's files: the same ids in the
Japanese (JP) and English (NA) versions. The sync script copies what the module needs into the
hub's Supabase project, so the app never calls Atlas itself:

- servants, their skills (active, passive, append, with rank-ups), Noble Phantasms and traits;
- Japanese text from JP; English from NA (official) where released, otherwise Atlas's community
  translations of names; JP-only effect text stays Japanese for now;
- faces, portraits and skill icons, shrunk to WebP and stored in the `fgo-art` bucket.

Set-up, once: copy `.env.example` to `.env` and fill in the project's **secret** key (it writes the
game data, which signed-in users can only read); the project's URL comes from the hub's `.env`.
Then, in `modules/fgo`:

```bash
npm run sync dry-run            # what would change; needs no keys
npm run sync                    # new servants, and ones newly released in NA
npm run sync only=2,487         # these again (numbers from the game's list)
npm run sync all                # everything again, e.g. after an update changed old servants
```

Options have no dashes: in PowerShell, `npm run sync -- --only=2,487` loses its `--`, and npm
takes `--only` as one of its own settings.

Run it when the game adds servants. It's polite to Atlas: one request at a time with a pause,
responses kept in `.cache/` (re-runs fetch nothing new), and the bulk export files when many
servants are needed. Running it twice changes nothing.
