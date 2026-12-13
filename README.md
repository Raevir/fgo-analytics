# FGO

My Fate/Grand Order servants and how far I've raised them, with the game's data from
[Atlas Academy](https://atlasacademy.io). A module of [Rae Hub](https://gitlab.com/Reavir/rae-hub):
it runs only inside the hub, at `/m/fgo`, signed in through the hub.

Rebuilt from an older app (React + Express + SQLite, data scraped from the Fandom wiki and
appmedia.jp; in git history, before the rebuild). Decisions and what's next: rae-hub's `TODO.md`.

What it does:

- **Servants**: every servant as a face icon (on desktop, its portrait and names on hover);
  search (English, Japanese, number), class, rarity, owned, trait and "Effective against" filters
  (traits typed and picked), sort. English or Japanese with furigana (F1).
- **A servant's sheet**: my bond (the game's gems) and progress (level, ascension, NP level), then
  skills with my levels, Noble Phantasms, append and passive skills, what it's effective against,
  its bond CE and traits. Each skill and Noble Phantasm with its numbers: in the game's text where
  they fit, and every value listed under it (skills at level 10, Noble Phantasms from NP level 1 to
  what they reach). One edit button in the header: in edit mode the bond, progress and skill
  levels change, and names and texts can be corrected (servant names too, e.g. "Artoria").
- **Effective against**: servants with something against an enemy's trait or state, from their
  Noble Phantasm, skills, append skills, passives or bond CE: more damage (special attack, damage,
  attack, critical, instant death, lowering the enemy's resistance) or protection (defence,
  immunity, resistance), narrowed by kind if wanted.
- **Bond CEs**: my bond CEs (added by number from Atlas, conditions as groups of traits) against
  my servants still worth farming (bond 16 and those waiting for a material hidden), with the
  list's filters.

## Structure

```
src/manifest.tsx        what the hub shows before opening the module (name, icon)
src/index.tsx           the module's screen (ModuleProps: host services, path, the signed-in account)
src/api/                reading the game data and my progress through the hub's Supabase client;
                        skillValues.ts reads a skill's values and puts them into its text,
                        textEdits.ts my corrections to names and texts (both tested)
src/servants/           the servant list (icon grid, hover card, search, filters, traits, sort;
                        filter.ts is tested) and a servant's sheet (ServantSheet.tsx)
src/i18n/               English / Japanese (F1), furigana from src/data/furigana.json
src/bond/               the bond CE check: my bond CEs (from Atlas by number) × my servants
src/party/              the party manager: named parties of six, their synergies, adding a quest's
                        bond (bondGain.ts: the formula as I set it on the page)
src/assets/class/       class icons
src/ui/                 the dialog for desktop, steppers, the bond gems (the bottom sheet, edit
                        button and loading line are the hub's shared @reavir/ui)
src/data/furigana.json  hand-made readings and meanings for the Japanese text (744 terms)
src/data/skillTextPlacement.json  where a skill's numbers go in its text, for skills no rule fits
scripts/sync-atlas.mjs  brings the game data in from Atlas Academy (run by hand)
scripts/atlas.mjs       how Atlas's data maps onto the tables, values included (tested:
                        scripts/atlas.test.mjs)
scripts/furigana.mjs    servant names' furigana split per kanji, by the EDRDG's dictionaries
                        (tested: scripts/furigana.test.mjs); my corrections in NAME_FURIGANA_FIXES
scripts/furigana-report.mjs  every name's furigana on one page, the ones to check first:
                        `npm run furigana-report` (writes .cache/furigana-report.html)
scripts/preview-skills.mjs  a servant's skills and Noble Phantasms with their values, straight from
                        Atlas (nothing written): `node scripts/preview-skills.mjs <number>`
```

The database tables and the image bucket are in the hub: `supabase/migrations/*_fgo.sql`.

## Running it

From the hub's folder, with this repository in `modules/fgo` (a submodule):

```bash
npm install
npm run dev          # the hub, with FGO in its navigation
```

Tests (the Atlas mapping, values, filters, corrections): `npm test` in `modules/fgo`.

It runs only inside the hub: besides the module contract, it uses the pieces shared by the hub's
modules (`@reavir/ui`, the hub's `packages/ui`).

On another machine: after `git submodule update --init` in the hub, `git switch main` here
(submodules check out without a branch). For the sync, also this folder's `.env` (below); it
isn't in git.

## Game data (Atlas Academy)

Atlas Academy publishes the game's own data, read from the game's files: the same ids in the
Japanese (JP) and English (NA) versions. The sync script copies what the module needs into the
hub's Supabase project, so the app never calls Atlas itself:

- servants, their skills (active, passive, append, with rank-ups), Noble Phantasms and traits,
  with each skill's and Noble Phantasm's values, read from Atlas's structured data (the skills
  that triggers and pick-an-ally choices lead to are fetched too); "Effective against" and each
  servant's bond CE;
- Japanese text from JP, Atlas's number placeholders filled in; English from NA (official) where
  released, otherwise Atlas's community translations of names; JP-only effect text stays
  Japanese (my corrections can give it English: they're mine, and a sync never touches them);
- faces, portraits and skill icons, shrunk to WebP and stored in the `fgo-art` bucket;
- each Japanese name's reading (Atlas's `ruby`), split over its kanji for furigana with the
  dictionaries of the [EDRDG](https://www.edrdg.org) (JMdict, JMnedict and KANJIDIC2, under
  [their licence](https://www.edrdg.org/edrdg/licence.html), CC BY-SA 4.0), as split by
  [JmdictFurigana](https://github.com/Doublevil/JmdictFurigana); downloaded once into `.cache/dict/`.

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

Run it when the game adds servants, and `all` after a game update changed old ones (a new
rank-up, a fix). It's polite to Atlas: one request at a time with a pause, responses kept in
`.cache/<region>-<Atlas data version>/` (re-runs fetch nothing new; folders of older versions can
be deleted), and the bulk export files when many servants are needed. A servant's rows are replaced
with what Atlas has now; images already stored are skipped. Running it twice changes nothing.
