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
src/i18n/               English / Japanese (F1), furigana and meanings (lang.tsx), the machine
                        English (translations.ts)
src/bond/               the bond CE check: my bond CEs (from Atlas by number) × my servants
src/party/              the party manager: named parties of six (one place the support's), the buffs in them, adding bond by quests played or points left
                        (bondGain.ts: the formula and its sources)
src/assets/class/       class icons
src/ui/                 the dialog for desktop, steppers, the bond gems (the bottom sheet, edit
                        button and loading line are the hub's shared @reavir/ui)
src/data/furigana.json  hand-made readings and meanings for the Japanese text (744 terms)
src/data/furigana-words.json  every word of the texts with its reading and meaning
                        (npm run furigana-texts); furigana.json wins over it
src/data/translations.json  the machine English for what's Japan-only, the Japanese each was
                        made from beside it, guesses marked (tested: src/i18n/translations.test.ts)
src/data/skillTextPlacement.json  where a skill's numbers go in its text, for skills no rule fits
scripts/sync-atlas.mjs  brings the game data in from Atlas Academy (run by hand)
scripts/atlas.mjs       how Atlas's data maps onto the tables, values included (tested:
                        scripts/atlas.test.mjs)
scripts/changes.mjs     what a sync has to write, and what of it is worth looking over (tested:
                        scripts/changes.test.mjs)
scripts/furigana.mjs    servant names' furigana split per kanji, by the EDRDG's dictionaries
                        (tested: scripts/furigana.test.mjs); my corrections in NAME_FURIGANA_FIXES
scripts/furigana-report.mjs  every name's furigana on one page, the ones to check first:
                        `npm run furigana-report` (writes .cache/furigana-report.html)
scripts/furigana-texts.mjs  the texts' words, read and split, with their meanings:
                        `npm run furigana-texts` (writes furigana-words.json and a report)
scripts/untranslated.mjs  what has no English yet: `npm run untranslated`
scripts/guesses.mjs     the machine translations that are guesses: `npm run guesses`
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
  released, otherwise Atlas's community translations of names; what has neither gets the machine
  English of `src/data/translations.json` (below), and my corrections come over both (they're
  mine, and a sync never touches them);
- faces, portraits and skill icons, shrunk to WebP and stored in the `fgo-art` bucket;
- each Japanese name's reading (Atlas's `ruby`), split over its kanji for furigana with the
  dictionaries of the [EDRDG](https://www.edrdg.org) (JMdict, JMnedict and KANJIDIC2, under
  [their licence](https://www.edrdg.org/edrdg/licence.html), CC BY-SA 4.0), as split by
  [JmdictFurigana](https://github.com/Doublevil/JmdictFurigana); downloaded once into `.cache/dict/`
  (about 120 MB), and only for a name that's new or changed: a stored one keeps its furigana (`all`
  works every name out again).

Set-up, once: copy `.env.example` to `.env` and fill in the project's **secret** key (it writes the
game data, which signed-in users can only read); the project's URL comes from the hub's `.env`.
Then, in `modules/fgo`:

```bash
npm run sync                    # what changed since the last one: new servants, rank-ups, English releases, fixes
npm run sync dry-run            # what that would change, nothing written
npm run sync only=2,487         # only these (numbers from the game's list), compared again
npm run sync all                # every servant compared with the database, e.g. after atlas.mjs changed
```

Options have no dashes: in PowerShell, `npm run sync -- --only=2,487` loses its `--`, and npm
takes `--only` as one of its own settings.

Run it after a game update. It compares Atlas's new data with the version it last looked at (kept in
`.cache/`; without it, with the database), writes only the rows that differ, and ends with a summary,
servant by servant. With nothing new at Atlas it's done at once. What's worth looking over (texts and
values that say something else, rank-ups beside the version they follow, new servants) is kept in
`fgo_sync_changes` before anything is overwritten, and listed on the app's Updates page
(`src/updates/`): keep the new text, or the old one or your own, which are saved as corrections and
never touched by a sync.

It's polite to Atlas: one request at a time with a pause, responses kept in `.cache/<region>-<Atlas
data version>/` (re-runs fetch nothing new; older versions are deleted after a sync), and
the bulk export files when many servants are needed. Images already stored are skipped. Running it twice changes nothing.

What a run downloads (December 2026): `only=` one servant about 0.3 MB from Atlas and about 20 kB from
the database (only that servant's rows, and up to two other owners of each skill that changed, to
tell a shared skill), plus its images if it's new (1 to 1.5 MB). Above 40 servants, Atlas's bulk
files (about 11 MB compressed, 110 MB on disk) and the whole game tables (about 5 MB).

The Updates page shows the sync's status: when the last full sync ran, Atlas's JP and NA data
against the versions synced, Atlas's newest servant, the numbers it lists that aren't stored yet and the stored Japan-only ones
out on NA now (`src/updates/SyncStatus.tsx`). In the desktop app, each column's **Sync** runs the sync on this PC for the
servants picked (a tap on a number puts it in), then the machine English for what it brought with
the Claude installed here (`scripts/translate.mjs`), committed here; **Push** sends it (rae-hub's
README, "FGO's sync from the desktop app"; `scripts/sync-run.mjs`). `npm run translate [dry-run]`
does the translation step alone. A change's old English, where there was only the machine
translation, is shown as that (marked MT), beside the official one.

### Every week by itself

On a Windows PC that is on now and then (needs Node 22.9 or newer, this repository inside the hub, `npm install`
in the hub, and `modules/fgo/.env` with the secret key and `SUPABASE_URL`), once, in PowerShell:

```powershell
$repo = "C:\path\to\rae-hub"
$action = New-ScheduledTaskAction -Execute "`"$repo\modules\fgo\scripts\weekly-sync.cmd`""
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Thursday -At 9am
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2)
Register-ScheduledTask -TaskName "FGO weekly sync" -Action $action -Trigger $trigger -Settings $settings
```

What it did is in `.cache/sync.log`. After changes to the sync scripts, pull them there too: an old copy would
write its older idea of the data.

## After a game update

In order, once Atlas has the update (the weekly task above does step 1 by itself):

1. **Sync**: `npm run sync`. Its summary says what changed, servant by servant, and ends with the
   names whose furigana to review.
2. **Updates page** (`/m/fgo/updates`): look over the texts and values that say something else and
   the rank-ups; keep the new one, the old one or your own.
3. **Names' furigana**, after new servants or when the sync listed some: `npm run furigana-report`
   and open `.cache/furigana-report.html`. A wrong split goes into `NAME_FURIGANA_FIXES`
   (`scripts/furigana.mjs`), then `npm run sync only=<number>`.
4. **Texts' furigana**, after new skills, Noble Phantasms or bond CEs: `npm run furigana-texts`,
   then check the words its report (`.cache/furigana-texts-report.html`) puts first. A fix goes
   into `src/data/furigana.json`, as a whole word.
5. **Machine English** for what's Japan-only (a sync from the desktop app does this, and steps 4 and 8's
   commit, by itself; Push sends it): `npm run translate` makes it with the Claude installed on this
   PC, checked as the tests check it. By hand: `npm run untranslated` lists it
   (`.cache/translate/todo.json`, with NA's official pairs beside it in `pairs.json`). Ask Claude
   Code to translate what it lists into `src/data/translations.json`, the way the file already
   is: NA's official wording; each text's parts (`＋`, `＆`) and duration brackets kept, so the
   numbers go in; a CE text's `[servantName …]` kept; guesses marked with `guess` and a `note`.
   Run `npm run untranslated` again: nothing left. A text an update changed counts as new (it
   shows in Japanese until translated again); one NA has released needs nothing, the official
   English comes first.
6. **Guesses**: `npm run guesses` lists them with what to check. Fix the English if it's wrong,
   then take out its `guess` and `note` (or its line under `guesses`).
7. **Tests**: `npm test` (the translations' test checks the parts, brackets, servant names and
   guesses).
8. **Commit and push** what changed (`src/data/*.json`, `scripts/furigana.mjs`) here on `main`,
   then the hub's pointer (rae-hub's README, "Pulling a module in from its repository"; with a
   version bump, "The version"). The synced data is live at once (it's in Supabase); the furigana
   and translations are part of the app, so they arrive with the hub's next deploy (Cloudflare
   builds it on each push).
