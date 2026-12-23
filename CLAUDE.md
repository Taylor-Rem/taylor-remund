# taylorremund.com — Operating Manual (the workshop: `main` of `Taylor-Rem/taylor-remund`)

**This branch is the rewrite: the workshop.** An interactive miniature
factory on a workbench that happens to contain Taylor's résumé. The live
plain-HTML site is another repository (`Taylor-Rem/rem-portfolio`, the
remote `live` here) and stays untouched until the cutover; its manual is
that repository's `CLAUDE.md`. `REWRITE.md` is the specification and the
plan this branch executes: read it before doing anything here. Where this
file and `REWRITE.md` disagree, `REWRITE.md` wins and this file gets fixed
in the same commit.

- **Where the build is:** `REWRITE.md` § Approval log says which gates have
  passed. Every gate is a stop. A gate marked Taylor is passed only by his
  dated line in that log.
- **What comes next (Taylor, 2026-12-07; `REWRITE.md` § G, the direction,
  part 18):** the bench is done for now. The work is the world round it:
  the house (the workshop's hall, the Relaxation Area, the Vibe Corner, the
  loft), the canyon outside, and the hour and the weather over both, as one
  place to move through, on the development page `/dev/world/`.
- **The cabin is the direction (Taylor, 2026-12-23; `REWRITE.md` § G, part
  20).** `/dev/cabin/` (`src/dev-pages/cabin/`): that same world with Patch
  living in it, to be carried, thrown, texted and watched. Taylor calls it
  the foundation of the actual portfolio experience; work goes there first.
  It is study code on a development page, and nothing ships it yet.
  `studies/cabin/GUIDE.md` says how to visit it and what its address takes;
  `RECOMMENDATIONS.md` beside it holds what is proposed and not settled.
- **Build first, then show him.** "Rather than seeking my approval before
  implementing each design decision, I'd like you to simply build things,
  let me experience them, and allow me to give feedback afterward." The
  look and the making of the world need no sheet first. Still his before
  they are called his: words a visitor reads, anything personal about him,
  a claim, a price, a gate.
- **The point** (`REWRITE.md` § The point): people who arrive start playing
  without being told to, find things that surprise them, and want to keep
  looking. Then they want to know who made it. A phase that passes its
  checks and is not a pleasure to use has not succeeded.

## Branch and deploy rules

- **Where this work lives (since 2026-11-25, Taylor's doing).** Branch
  `main` of `Taylor-Rem/taylor-remund`, the remote `origin`, a public
  repository. Until that day the branch was called `rewrite` and was never
  pushed; notes, briefs and `REWRITE.md` that say `rewrite` mean this
  branch. Small commits, plain messages. Push to `origin` without
  asking once the work is verified (Taylor, 2026-11-30: "You can always push
  to main without my go ahead. I value your autonomy and ability to act
  independently of me. It's only on creative direction you should consult
  me."). That is this repository's `main`, never `live`.
- **Production is a different repository:** `Taylor-Rem/rem-portfolio`,
  branch `main`, the remote `live` here. It deploys on push (GitHub Pages,
  legacy build from the branch root). **Never push to `live`:** its push
  address is disabled in this checkout on purpose
  (`git remote get-url --push live`). Nothing on this branch changes
  production.
- `git fetch live` at the start of a session and merge `live/main` into
  this branch; the career workspace lands résumé changes there without
  notice, and they arrive here as changes under `legacy/`.
- The cutover is after gate G6, by the list in `REWRITE.md` § Cutover.
  That list was written when there was one repository; how it changes is
  Taylor's to decide.
- `CNAME` stays at the repo root, never edited or deleted. The build copies
  it into the output.

## Stack

Astro (static output, directory URLs) · TypeScript · Three.js used
directly (`WebGLRenderer`) · Rapier for loose parts only (the crew are loose parts while
held or thrown) · Vitest ·
Playwright · `shot` for page audits. Runtime dependencies are exactly two:
`three` and `@dimforge/rapier3d` (the plain package: Vite serves its
`.wasm` as a separate file that loads in parallel, § E6). Versions are
pinned exactly and the lockfile is committed; Node is pinned in `.nvmrc`.
TypeScript is held at 6.x because `@astrojs/check` does not yet accept 7.
Read the current documentation for Astro, Three.js and Rapier before using
them; they are newer than anyone's memory (three r187 removed
`PCFSoftShadowMap`, Astro 7 changed `compressHTML`'s default, and so on).

```
npm run dev            # the site, plus dev-only pages under /dev/
npm run build          # static site into dist/
npm run verify         # THE gate: typecheck, unit tests, build, every check below
npm run test           # vitest (unit + headless simulation)
npm run test:browser   # playwright
npm run perf           # frame-time session on the reference laptop (gates G1, G2, G5)
```

`node scripts/budget.ts --list` (after a build) prints what the page's loading
budget is made of, file by file at wire size. After any upgrade of Vite,
Astro or the physics engine, run `tests/browser/home.spec.ts` and
`smoke.spec.ts` on a build: `integrations/wasm-glue.ts` links the engine's
wasm with one of Vite's own helpers, and steps aside when it does not know
the shape.

`npm run verify` before every commit that claims a milestone. It runs
everything that needs no graphics card (`--only a,b`, `--skip a,b`,
`--keep-going`).

- Astro 7's `dev` and `preview` put themselves in the background when they
  detect an agent and leave a lock in `.astro/`. Pass `--ignore-lock` to
  keep one in the foreground on a port of your own
  (`npm run dev -- --port 4330 --ignore-lock`); stop strays with
  `npx astro dev stop` / `npx astro preview stop`.
- Dev-only pages (`src/dev-pages/*.astro`, served at `/dev/<name>/`) exist
  in `astro dev`, and in a build only with `WORKSHOP_DEV_PAGES=1`. A normal
  build never contains them.
- WebGL in headless Chrome is SwiftShader unless you ask for the GPU:
  system Chrome (`channel: 'chrome'`) with `--use-angle=vulkan
  --enable-features=Vulkan --ignore-gpu-blocklist` (`gpuArgs` in
  `playwright.config.ts`). Frame-time numbers mean nothing without it.
- `compressHTML` is off on purpose: the compliance pages carry their text
  of record byte for byte.
- Agent worktrees live in `.claude/worktrees/` (git-ignored). A new
  worktree starts from this branch; reset it onto the commit its brief
  names before working.
- A project crate opens by being set down on the stand at the front of
  centre (`sim/machines/opening-stand.ts`), not by a click or its latch.
  The stand is a placeholder for the project workstation
  (`REWRITE.md` § G, the direction).
- The workstation, with the ledger as its first fixture, is behind
  `withWorkstation(scene)` (`sim/scenes/bench.ts`), which is off. On a
  development server `/dev/bench/?work=1` (and `/?work=1`) draws it and
  lets it be played; the switch is inside `import.meta.env.DEV`, so no
  build shows it, and its views (`view/workstation/`) come by a
  development-only import, so nothing of it ships. Its names and slips in
  `src/content/world.json` are provisional (`REWRITE.md` § G, the
  direction, parts 7, 10, 11, 12 and 14). A second fixture is a new file
  against `sim/machines/shared/fixture.ts`. The ledger's arrangement is
  data (`LEDGER_MIX`, the default; `&ledger=lanes` beside `?work=1` gives
  the older one for comparison until Taylor chooses, and the other is then
  deleted).
- With the workstation the bench has another layout: the machine stands
  against the belt, Fetch's tape runs behind it, there is no opening stand,
  and an ejected crate waits on the machine's collar. The bench is built
  from one value of places (`BenchPlaces`, `sim/scenes/bench.ts`): the
  default's is `AT`, the workstation's is `workPlaces()`. The default scene
  is held value for value by `tests/unit/sim/bench-scene-unchanged.test.ts`;
  if it fails, the shipped bench has changed.
- A crew member can arrive after the bench is usable (`shell/late.ts`,
  `view/late/`, `World.join`; `REWRITE.md` § E6 step 5). Pitch is the only
  one and is off (`PITCH_ON` false): `?pitch=1` switches him on in
  development, `WORKSHOP_PITCH=1` makes a build with him on, never one to
  deploy. The budget check counts what loads before the bench is usable
  and what loads after as two rows (§ E7).
- **The world round the bench** (the house, the canyon, the hour and the
  weather) lives in one tree, `src/workshop/view/world/`, and is drawn only
  by development pages (`/dev/world/`; `/dev/sky/`, `/dev/things/` and
  `/dev/world-sound/` for its parts; `/dev/sound/` is the bench's own
  audition page). `contract.ts` there is the seam between its makers. The tree
  keeps the look's three rules in folders of its own (`kit/`, `materials/`,
  `palette/`). Nothing outside the tree imports it, which a test holds, so
  it is left out of the pictures' and the bake table's hashes
  (`scripts/lib/world-only.ts`) and no build ships it. `/dev/world/` is the
  place whole (`src/dev-pages/world/`): five views to travel between (keys
  1 to 5; `?view=`, `&hour=`, `&weather=`), looking round by a drag or the
  arrows, a free-roam camera for inspecting it (6; W A S D; its pose is in
  the address as `&free=`, so a link shows where one was looking), the
  hour's slider and the weather, a switch for the northern lights (key L;
  `&aurora=off|strong`), the sound's switch. The bench in it plays
  as on its own page in the bench's view and takes no input in the others.
  Nothing in the night may flicker and lightning may not strobe
  (`REWRITE.md` § G, the direction, part 19): after any change to the
  lights, the heavens or what the rooms take from them, measure the real
  picture with the probe in `shots/wd/lead-fast/`.
  The page checks for itself that no control is covered
  (`__world.covered()`, and an error in the console): after moving a copy
  someone else will open, restart its server and click a view button in a
  real browser. The bench is heard there by where one stands, through
  `Mixer.setHeard` (`src/workshop/audio/mixer.ts`): the one thing the world
  needed outside its own tree, shipped code that nothing shipped calls. Its sound
  (`view/world/sound/`) is made without sample files and nobody building
  it can hear it: after any change to its graph (`engine.ts`) run the
  browser check that file's header names, which measures what really
  plays; `npm run verify` holds only a model of it.
- The loading pictures and the bake table are recorded from the real scene
  and go stale when it changes: `node scripts/bake.ts` first, then
  `node scripts/poster.ts` for each set (`node scripts/check-pictures.ts`
  names the commands). Both need the real GPU.
- The lead session's running notes, briefs and review-page sources are
  under `shots/` (git-ignored, this machine only); `shots/feel/HANDOVER.md`
  is the way in.

## File map

```
src/content/        every fact and every sentence a visitor can read, as JSON, each fact with a source
src/pages/          index (the stage + the paperwork), legal pages, 404
src/layouts/        Paper (conventional pages), Stage (the home page)
src/dev-pages/      development-only pages (parts catalogue, look tests, and cabin/, the present direction); never in a normal build
src/workshop/
  sim/              world, parts, history, machines/, crew/, physics/, clock, rng   (runs in Node)
  view/             palette, kit/, materials/, light, camera, labels, effects, stations/
  input/            pointer, touch, keyboard, picking, the controls list
  audio/            notes, samples, mixer
  ui/               strip, panels, settings
  shell/            boot, tiers, picture-to-stage handoff, fallback, saved state
tests/              unit/, scenario/ (headless simulation), browser/ (Playwright)
scripts/            verify and the checks it runs; capture and perf tools
integrations/       local Astro integrations: CNAME into the output, dev-only pages, legacy passthrough (temporary), the bake table, the physics engine's wasm glue
legal-reference/    the approved text of record for the four compliance pages (byte-exact)
studies/            Patch's studies: which are here and which only on the laptop (README.md), the cabin's guide and recommendations
reference/          the pictures Taylor has approved: g1/ is the standard for the look, p2-room/ the room round the bench (never regenerated)
legacy/             the old plain-HTML site, kept for migration; /resume/ and /ai/ are served from it until P3
public/             assets/ at their old URLs, fonts/, robots.txt
```

## The layers (the rule that keeps this maintainable)

**The simulation does not know it is being drawn.** `scripts/check-layers.ts`
enforces the table in `REWRITE.md` § E2:

| layer | owns | must not |
|---|---|---|
| `content` | every fact and visible sentence, each with a source | contain layout or behaviour |
| `sim` | parts, machines, crew, history, physics | import Three.js, touch the DOM, use wall-clock time or `Math.random` |
| `view` | turning simulation state into a picture | change simulation state |
| `input` | pointer, touch, keys → intents | know what any machine does |
| `audio` | sound for simulation events | decide when things happen |
| `ui` | the HTML around and over the stage | hold facts |
| `shell` | starting, tiers, fallback, saving | know about any particular station |

- Durable state changes only through effects (`REWRITE.md` § E5). Undo
  restores recorded values; no machine has inverse code.
- Machines do not call each other. They meet through parts, instructions
  and events.
- No visible sentence is written in `sim`, `view` or `ui`. Text lives in
  `src/content/` and the simulation speaks in ids.

## The look

`REWRITE.md` § A is the direction; the pictures approved at gate G1
(2026-11-18) are in `reference/g1/` and are the standard everything later
is compared against.

- Every mesh comes from a kit function (`src/workshop/view/kit/`); nothing
  is built from raw primitives at the point of use. Materials are made only
  in `view/materials/`. Colour literals exist only in `view/palette.ts`.
  `scripts/check-look.ts` enforces all three. (The world's tree has its own
  `kit/`, `materials/` and `palette/` under `view/world/`, same rules.)
- No visible primitive. Three scales of detail on every hero object.
  Nothing is perfect, and the imperfection is seeded. One warm lamp, a cool
  fill, soft shadows under everything. Five materials that read as
  different: painted steel, brass, wood, rubber, paper.
- Text in the world is label tape (Taylor's voice), crate stencil (facts)
  or paper cards (the crew). Never floating UI.
- Judge renders, not code: capture stills under the real light and look at
  them before calling anything done.

## What must survive (`REWRITE.md` § 2)

`/`, `/resume/` (and `/resume`), `/ai/`, `/privacy/`, `/terms/`, `/sms/`,
`/career-send/`, `/assets/og.png`, `/assets/taylor.jpg`,
`/assets/exchange-room-*`, and their anchors. `scripts/check-urls.ts`
holds the list.

- **The compliance pages change by nothing but an approved edit.** Each
  page's `.legal` wrapper in the built output equals `legal-reference/`
  byte for byte, and every `legal-callout` block equals the copy frozen
  from the live site's `main` at `fa99b13` (`scripts/check-legal.ts`, two independent
  checks). A wording change is made by editing `legal-reference/` in a
  commit of its own that names Taylor's approval and its date. A callout
  never changes at all.
- `/sms/` is the public opt-in page Twilio's 10DLC reviewer checks: the
  service number, the consent/STOP/HELP/rates language, links to privacy
  and terms. Every page's footer links all three.
- `/career-send/` stays unlinked, out of the sitemap, `noindex`.
- `/resume/` never depends on WebGL.

## Content rules (carried over unchanged; they bind every page and every toy)

- **Every claim is true and has a source.** No invented testimonial, client
  name or metric. **A toy is a claim:** a machine that imitates a real
  system says something about that system, so each has a row in the toy
  truth table (`REWRITE.md` § F3) before it ships. Facts come from
  `~/career/facts/` and the published `/resume/`; a fact that is not there
  gets a source or does not appear.
- **Nothing personal is invented.** An object, hobby or detail about Taylor
  enters the world only when he names it.
- **Plateful is retired (2026-09-24).** Past tense, no links, nothing that
  sells it. "Plateful LLC" is the legal entity (dba Patchlamp) and appears
  only as that.
- **Patchlamp is retired (Taylor, 2026-12-07): "retired, not paused. That
  doesn't mean Patch is dead, though. He's transitioned from being my
  product to being my personal agent and representative."** New text
  presents Patchlamp as a product he built and ran, in the past tense, and
  Patch as his agent. The pages still carry the live site's wording
  ("not taking new customers") until the pass that rewrites them, whose
  words he reads first. The compliance pages are not part of that pass.
- **Prices on `/ai/` are real commitments:** session $150 ($250 for 2h),
  computer install $500–$1,500 (+$79/mo care plan). Never changed without
  Taylor saying so. Website plans are **Patchlamp's**: their prices live in
  `~/projects/patchlamp/app/Support/Prices.php` and they move. New text on
  this site types no Patchlamp price. **Patchlamp is not taking new
  customers** (the live site, 2026-12-07): `/` and `/ai/` say so in the live
  site's words, and nothing here links its pricing or a sign-up page.
  The "4% of store sales, capped at $500/mo" line was retracted 2026-09-15
  and must not come back.
- **Every Patchlamp sentence is true of `~/projects/patchlamp/CLAIMS.md`**
  and stays inside Patchlamp's disclosure line. The client owns the site
  and code; the texting service is Taylor's and ends when the engagement
  ends: never let copy blur that. Patch is "it"; asked what it is, Patch
  says: Claude wearing a name tag that says Patch.
- **His employer's code is described, never quoted or linked** beyond the
  two repositories he keeps public.
- A change in how his experience is represented waits for his yes. A
  correction of a wrong fact does not.
- The legal pages carry language carriers check during 10DLC review. Don't
  claim anything about Anthropic's training or retention practices unless
  Taylor has verified it for his account.
- **AI-assisted building is told confidently and never overstated.** How
  this site itself was built is said on the site in words Taylor approves.
- **Nothing a visitor types or does leaves their browser.** No analytics,
  no cookie, no tracker, no third-party request.
- Contact email is `remundtaylor3@gmail.com` until a domain email exists;
  update everywhere at once when it changes.

## Out of scope whatever seems convenient (`REWRITE.md` § J)

Any arrival. Any server. Any analytics. Editing a `legal-callout`. Editing
the rest of a legal wrapper without the approved-edit commit. Editing
`CNAME`. Pushing to `live`. Changing a price. Writing a personal detail
about Taylor that he has not supplied.

## The products behind the pages

`~/projects/VISION.md` is the product picture; the Patchlamp site itself is
`~/projects/patchlamp` (`BRAND.md` for the brand and who Patch is,
`CLAIMS.md` for what may be said). The code that makes each Patchlamp claim
true is in `sms-relay/`.
