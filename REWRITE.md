# REWRITE — taylorremund.com, the workshop

For the character direction agreed on 2026-12-22, see [Patch's workshop](PATCH.md) and the [Hold This development study](studies/hold-this/README.md).

**Status: draft 3, approved at G0 on 2026-11-17 (§ Approval log). P0 and
P1 are built and G1 passed on 2026-11-18 (§ Approval log); P2, the
playable bench, is built and G2 passed on 2026-11-20 (§ Approval log).
The notes Taylor gave that day are finished on the bench (2026-11-20:
built, filmed on the real page and re-checked by the lead; he has not
yet tried them himself).** (§ G P2 lists what Taylor added on
2026-11-18; the gate's numbers are in the packet, last revised
2026-11-20.)

**As of 2026-11-25: P3 is built and G3's four checks were run; P4 is being
built as Taylor amended it on 2026-11-21 and again on 2026-11-24 and 25
(§ G, both blocks). The second block changes the bench's layout, how a
crate opens and what the download budget means, and § G ends with the
direction he set on 2026-11-25 for what follows: a project workstation,
demonstrations that are systems to play with, and the bench as one area
of a whole workshop. That last part is a direction, not yet a
specification.**

**As of 2026-11-30:** two undo faults at the opening stand are fixed and
merged (§ E5, the amendment of 2026-11-26). The hybrid workstation was
drawn whole and Taylor sent it back: as drawn it was built for the ledger
alone. It is being drawn again as a machine for every crate (§ G, the
direction, part 5).

**Later on 2026-11-30:** a third undo fix is merged (§ E5, rule 9). The
machine for every crate, three buildings and the live-room proof were put
to Taylor, and he set the room's purpose: three areas for three states of
mind, and every fixed view a painting (§ G, the direction, part 6).

**Afternoon of 2026-11-30:** the workstation exists in the simulation, with
the ledger as its first fixture, behind a scene switch that is off: the
bench is unchanged and nothing of it is drawn yet. The three areas were
drawn as pictures in two buildings, and the land outside the glass was
made seven ways as a painting; both are with Taylor (§ G, the direction,
part 7). The three undo fixes were read by an independent reviewer (§ E5,
"Reviewed 2026-11-30").

**Later that afternoon:** Taylor chose the wheel for the workstation's
outline, the enclosed glass Relaxation Area with the hearth in it, and set
the geography of the world outside: up on a mountain, a stream winding
down to a lake, a town below and a gondola to it, as scenery (§ G, the
direction, part 8).

**About four that afternoon:** the world was drawn as one map with each
window's view worked out from it, and he asked for one change to the
geography: the workshop on a shelf inside a broad mountain canyon, the
town across it, the gondola spanning it (§ G, the direction, part 9).

**Late that afternoon:** he played the ledger's prototype and asked that
tokens could not be lost and that the machine be smaller; he agreed to
stand the workstation against the belt with Fetch passing behind it; and
he settled the canyon's shape: the trough, with the lake brought nearer
(§ G, the direction, part 10).

**That evening:** the workstation and the ledger are drawn and can be
played on a development server (`/dev/bench/?work=1`), merged behind that
switch; the shipped bench is unchanged (§ G, the direction, part 11).

**As of 2026-12-07:** Taylor is satisfied with the bench as it stands, with
the workstation against the belt and the ledger on it, and gives it no more
time for now. The work is the world round it: the house with its areas, the
canyon outside, and the hour and the weather changing over both, built
first and judged by him afterwards in a living page (§ G, the direction,
part 18). Patchlamp is retired; Patch is his own agent. Where release 1
ends is not settled.

**Where this lives since 2026-11-25.** Taylor made a second repository that
day and renamed the branch. In this file "the `rewrite` branch" now means
branch `main` of `Taylor-Rem/taylor-remund` (the remote `origin`, public),
and "`main`, the live site" means branch `main` of
`Taylor-Rem/rem-portfolio` (the remote `live`), which still deploys
taylorremund.com and stays untouched until the cutover. `CLAUDE.md` has
the rules: never push to `live`.

Taylor, 2026-11-17: "I don't want a better résumé website. I want an
unforgettable interactive experience that happens to contain my résumé."

This file is the plan a session executes, as `REDESIGN.md` was for the last
one. § 0 records how it got here and what each draft changed. `CLAUDE.md`
still describes the live site and is rewritten on this branch in phase P0,
after approval. Until then: about the *future* site this file wins; about
the *live* site `CLAUDE.md` does.

**How to read it.** Taylor: § The point, § What is fixed, § G (the release
and the gates), § E5 (undo), § Decisions. A building session: all of it,
then start at § J.

| Part | Sections |
|---|---|
| 1. Ground | § 0 Record · § 1 What exists · § 2 What must survive · § 3 Rules that hold · § 4 Raw material and the other writers |
| 2. Specification | The point · What is fixed · A Creative direction · B Experience design · C World layout · D Interaction inventory · E Technical architecture · F Content migration · G Releases, phases and gates · H Risks and tradeoffs · I Definition of done · J Builder handoff |
| 3. Closing | Decisions · Cutover · Approval log |

**Words used in this file.**

- **Bench**: the tabletop the whole workshop stands on. **Stage**: the
  full-window 3D view of it on `/`.
- **Station**: a named area of the bench with one machine and one camera
  framing.
- **Part**: any loose object a visitor can pick up (a crate, a tool, a
  robot).
- **Mouth**: where a machine takes parts in (a tray, a belt, a door).
  **Verb**: the one thing a machine does to whatever is in its mouth.
- **Handle**: anything fixed that is worked in place (a button, lever, dial,
  plug). **Setting**: the value a handle leaves behind (the belt's speed,
  which jack the cord is in).
- **Jack**: a socket on the switchboard; one per station that can be
  instructed.
- **Hatch**: a brass plate on a machine that opens the real project's facts.
- **Tell**: a small idle motion that hints an untouched thing can be used.
- **Rung**: one step of the Big Red Button's escalation.
- **Attract mode**: the time before a visitor's first action, when the crew
  demonstrates. **Play mode**: everything after.
- **Effect**: one recorded change to the world. **Transaction**: one
  visitor action and every effect it caused (§ E5).
- **Paperwork**: the plain HTML document on `/`. **Strip**: the always
  visible HTML bar with the name and the four links.
- **Release 1**: what is live at the cutover. **Arrival**: a machine or
  feature added after it.

---

# Part 1 — Ground

## 0. Record: how this plan got here

**Draft 1** (`caf9c95`, 2026-11-17) planned a bigger conventional site:
Astro, one case study per project, a section on working with agents.
**Draft 2** (`fc80b61`, the same day) reconciled it with Taylor's workshop
brief. **Draft 3** (this one) answers his review of draft 2.

What became of draft 1:

| Draft 1 | Now |
|---|---|
| § What exists, § What must survive, § Raw material, § The other writers, § Cutover | Kept, corrected where later reading found more (§ 1 to § 4, § Cutover). |
| Decision 1, the site is about Taylor as an engineer | Confirmed by the brief: "The homepage should primarily sell the person and his capabilities, not lead with a price list." |
| Decision 2, Astro with static output | Kept. Taylor: "I'm approving the change to a proper build system as part of the proposed architecture, but not authorizing implementation yet." |
| Decision 3, launch with case studies and a section on how he works with agents | Superseded. The workshop is the centrepiece. A Patchlamp case study is still wanted (the gap "no page goes deeper than a card" is real) and is an early arrival, not part of release 1; until then the Patchlamp hatch carries its core. |
| Decision 4, cookieless measurement, recommended yes | Answered no for release 1. Taylor: "Unprompted playtesting is sufficient ... We can revisit telemetry later." |
| Decision 5, `/ai/` stays with its prices, restyled, out of the main navigation | Unchanged. |
| Decision 6, the branch stays local | Unchanged. |

Rulings by Taylor on 2026-11-17 that this spec is built on:

- One central interaction mechanic, not a set of minigames, and
  experimentation has to be rewarding: "If most combinations simply return
  REJECTED, the novelty will wear off quickly." (§ B1, § B2)
- Robots as his agents, and work orders, inspection and undo as the
  workshop's personality. (§ B5)
- The Big Red Button "should be prominent and irresistible, but its
  sequence shouldn't overwhelm the visitor or reveal everything
  immediately." (§ B4)
- Code-built geometry is the first approach, and "visual quality is
  nonnegotiable." (gate G1)
- No analytics in the initial release.
- The synthetic ledger toy is "approved conceptually, provided it exposes no
  confidential employer information."
- "Patch the raccoon can absolutely make an appearance."
- The desk's objects are chosen separately. "Don't invent personal details."

What draft 3 changed, at his review of draft 2:

1. **Release 1 is small by design**, not by fallback: "I'd rather launch a
   smaller, exceptionally polished workshop ... Our standard is the quality
   of the experience, not the number of implemented interactions." The
   inspector, the jukebox and everything else in the larger picture are
   arrivals in the reserved bays (§ G).
2. **The undo model is designed here**, before any code: § E5.
3. **Contradictions removed.** The list is at the end of this section.
4. **Fixed and flexible are separated** (§ What is fixed): "The artistic
   goal is fixed. The precise means of achieving it can evolve through the
   approval gates."
5. **The look comes first.** G1 is harder to pass, has an early check
   before it, a limit of two attempts, and the standard it sets is checked
   again at every later gate (§ A, § G).
6. **Every engineering decision is tied to what the visitor feels** (§ E0).

**Amendment to draft 3** (2026-11-17, at Taylor's request before G0;
§ E5 and its test row in § E8 only): consecutive transactions writing the
same field restore the previous writer as well as the previous value;
"undo that" is all or nothing; an older pending change never commits over
a newer one; a moving part has one owner when throws overlap; being held
is no longer a recorded location; named deterministic tests for each.

Contradictions found in draft 2 and how each was settled:

| draft 2 said | settled as |
|---|---|
| A tune of "five sizes"; parts have three sizes | Three sizes give three notes; material sets octave and timbre. The house tune is five notes long, not five sizes (§ B1, § B2). |
| A test that "a crate fed to the belt ships"; a dock that ships only stamped parts | In release 1 the dock ships anything and the test says so. The stamp requirement and its test arrive together with the inspector (§ E8, § G). |
| Legal pages preserved byte for byte; a privacy edit recommended | "Byte for byte" is against an approved text of record, which only Taylor's approved edits change; the callout blocks never change (§ 2, § E8). |
| One lamp per station used for six different meanings | Board lamps mean a line is connected. Station lamps have three states. Tool links use the tool's colour (§ B1). |
| Pallets by employer role; four personal projects with no role | A fourth pallet for his own projects (§ C). |
| "No post-processing"; visual quality first | Allowed when it earns its frame time (§ E3). |
| The crew texts Patch and moves the cord; undo must not tangle with background events | The crew demonstrates only in attract mode. In play mode it never touches a setting (§ B3, § E5). |
| `#services` and `#about` must keep working; no station by those names in the smaller release | An address with no station opens the paperwork at that section (§ B6). |
| "Whatever a handle did can be taken back"; the Button cannot | Undo covers changes to parts and settings. The Button rewinds itself (§ B1, § E5). |
| No Patchlamp price on this site; `/ai/` carried whole, with one | New text types no Patchlamp price. `/ai/`'s published panel is kept if still true on the day, corrected from `Prices.php` if not (§ 3). |
| First paint within 150 KB, with a picture, two fonts and CSS | 200 KB (§ E7). |

## 1. What exists (measured 2026-11-17, at `fa99b13`)

- 7 pages, 1,985 lines of hand-written HTML/CSS/JS, 760 KB with images. The
  nav and footer are duplicated by hand in every page.
- `/` (151 lines) sells Patchlamp and the services. `/ai/` (213) is the
  services page with published prices. `/resume/` (380) is the only
  engineer-facing page: 4 skill groups, 11 project cards of one paragraph
  each, 3 roles. `/privacy/`, `/terms/`, `/sms/`, `/career-send/` are
  compliance pages.
- No page goes deeper than a card on any project.
- Hosting: GitHub Pages, legacy build from `main` root, HTTPS enforced, the
  certificate covers the apex and `www` (checked through the API:
  `build_type` legacy, no custom 404). DNS is at Porkbun. Pages cannot
  redirect: every URL in § 2 has to exist as a real file in what is served.
- `origin/main` has not moved since `fa99b13` (fetched 2026-11-17).
- Baseline, `shot design .`: 165 KB, LCP 108 ms, CLS 0, and 12 failures the
  rewrite should not carry over: fonts fetched from Google's CDN, accent
  text at 1.46:1 contrast, no `:focus-visible` rule, scroll reveals that
  start invisible and ignore reduced motion. `shot check . --all`: no
  console errors, no failed requests, small tap targets on the legal pages
  on a phone.
- Baseline screenshots, every page at desktop and phone:
  `shots/taylorremund.com-site-20261117-175156/` (ignored by git).
- `/resume/` also makes third-party requests: its skill icons load from
  `cdn.simpleicons.org` (`resume/index.html:75-118`).
- `/resume/`'s first section is never closed before the skills section
  opens (`resume/index.html:64-67`). The migration fixes it.
- `/privacy/` says of this website: "does not use analytics, advertising,
  cookies, or tracking of any kind. There is no login and no form." It also
  says the typefaces load from Google Fonts, and that a changed policy gets
  a new effective date. All three bind the rewrite (§ Decisions).
- `/privacy/`, `/terms/` and `/career-send/` carry
  `<meta name="robots" content="noindex, follow">`; `/sms/` does not.
- patchlamp.com links to this site three times, always to the bare
  `https://taylorremund.com` (grep of `~/projects/patchlamp`).
- This machine is a fair performance reference: integrated AMD Radeon
  (Cezanne), Chrome, Playwright's Chromium, and `shot`.
- Three sentences on the live site that could not be squared with the
  sourced facts; they are for Taylor to rule on (§ Decisions), and the
  rewrite carries the corrected wording:
  - `resume/index.html:161` calls Artificer's `define_agents!` a "procedural
    macro"; `~/career/facts/projects/artificer.md` records `macro_rules!`.
  - `resume/index.html:62` says "Full-time role eliminated by automation I
    built"; `~/career/facts/work-kingsley.md` says "eliminated a full-time
    manual workload".
  - `index.html:72` names "Starter $99/mo"; `Prices.php` has published that
    tier as "Patch Pro" since 2026-11-09, and "Standard ... with a built
    site" needs re-reading against the terms of that date.

## 2. What must survive

| path | who depends on it | what has to stay true |
|---|---|---|
| `/` | patchlamp.com's footer ("a Taylor Remund product"), its home and how pages; the GitHub repo's homepage; the Career Send Google app's homepage | A small-business owner arriving from patchlamp.com still learns in one screen who is behind it, before any JavaScript runs. The anchors `#patchlamp`, `#services`, `#about` and `#contact` keep working. |
| `/resume/` | the GitHub profile and its README (as `/resume`, no slash), LinkedIn, anything he has sent a person | The most-linked page. Stays at this path, as a directory, so both spellings resolve. Never depends on WebGL. The anchors `#about`, `#skills`, `#projects`, `#patchlamp`, `#experience`, `#contact` keep working. |
| `/ai/` | the homepage; anyone holding a quoted price; `/terms/` ("the services described at taylorremund.com/ai") | The prices are commitments (`CLAUDE.md` § Content rules). Not changed or removed without his word. The `mailto:` subjects and the anchors `#how`, `#packages`, `#patchlamp`, `#why`, `#faq`, `#contact` keep working. |
| `/privacy/` `/terms/` `/sms/` | Twilio's 10DLC campaign lists these URLs | **Nothing changes by accident.** Each page's `.legal` wrapper equals its approved text of record (`legal-reference/`) byte for byte. That record starts as an exact copy of `main`'s and changes only by an edit Taylor approves, in a commit of its own. The `legal-callout` blocks never change at all. `/sms/` shows the service number, the consent/STOP/HELP/rates language, and links the other two. Every page's footer links all three, the stage on `/` included. Each page keeps the robots meta it has today. |
| `/career-send/` | the Career Send Google app lists it as its privacy policy; no page links to it, on purpose | The same record-and-check as the legal pages; the Limited Use wording. It stays unlinked, out of the sitemap, with its `noindex`. |
| `/assets/og.png`, `/assets/taylor.jpg`, `/assets/exchange-room-*` | link previews already cached elsewhere; Patchlamp's brand | The paths keep answering. The share card's picture changes at the cutover, with his word. |
| `CNAME` | the domain | Never edited or deleted; with a build step it is emitted at the root of the output. |

## 3. Rules that hold whatever is built

- Every claim is true and has a source. No invented testimonial, client
  name or metric. **A toy is a claim:** a machine that imitates a real
  system says something about that system, so each one has a row in the toy
  truth table (§ F3) before it ships.
- AI-assisted building is told confidently and never overstated. How this
  site itself was built is said on the site, in words Taylor approves and
  that are true on the day.
- Every Patchlamp sentence is true of `~/projects/patchlamp/CLAIMS.md` and
  stays inside Patchlamp's disclosure line (`~/career/facts/projects/patchlamp.md`).
  Patch is "it". Asked what it is, Patch says: Claude wearing a name tag
  that says Patch (`BRAND.md` § The name).
- His employer's code is described, never quoted or linked beyond the two
  repositories he keeps public. The ledger toy, when it arrives, uses
  invented tokens and shows nothing the résumé page does not already say.
- A change in how his experience is represented waits for his yes. A
  correction of a wrong fact does not.
- Plateful is retired: past tense, no links, nothing that sells it.
  "Plateful LLC" appears only as the legal entity.
- New text on this site types no Patchlamp price; it links to
  patchlamp.com/pricing. `/ai/`'s existing Patchlamp panel is kept as
  published if it is still true on the day of the cutover, and corrected
  from `Prices.php` if it is not. The `/ai/` service prices are not
  touched. *(2026-12-07.)* The live site now says "Patchlamp is not taking
  new customers" and has dropped its plan price, its pricing link and its
  sign-up link (`live/main` `c7cce27`). This branch carries that across
  word for word on `/` and `/ai/`, and the paperwork and the hatch no
  longer link patchlamp.com/pricing. Whether the workshop's own Patchlamp
  words (the strip's line, the page title, the hatch, the phone) should
  change with it is Taylor's to say.
- Nothing personal is invented. An object, hobby or detail about Taylor
  enters the world only when he names it.
- Nothing a visitor types or does leaves their browser in release 1.

## 4. Raw material and the other writers

- **Sourced facts** (use them, don't re-derive; a fact that is not there
  gets a source before it is published): `~/career/facts/profile.md`,
  `~/career/facts/projects/*.md` (13 projects),
  `~/career/facts/work-kingsley.md`.
- **The current `/resume/`**: Patchlamp, Plateful (retired, past tense),
  Artificer, Sharewire, Ledger Management System, Support Desk Rewrite,
  Clean & Green Inspections, t-components, Report Generation Framework,
  Support Automation Suite, DalleBoard.
- **Public repositories** a page can link: `patchlamp` (the overview),
  `artificer`, `db`, `sharewire`, `share-or-steal`, `destiny-vault`,
  `support_tool`, `utilities-master`, `specs-capstone`, `fullstack-piano`.
- **Patchlamp's brand**: `~/projects/patchlamp/BRAND.md` (the position
  sentence, the rules, who Patch is), `assets/exchange-room-*` (Patch at
  the switchboard under one lamp: the palette and the mood of § A come from
  this picture).
- **Images: thin.** One headshot (`assets/taylor.jpg`), the share card, the
  Patchlamp brand image.
- **3D assets: none.** No models, no Blender on this machine. Gate G1
  exists because of this.

The other writers:

- The career workspace (`~/career`) lands fact corrections and résumé
  changes on `main`, fast-forward only, without notice. Until the cutover
  they keep landing on the old files. Before the cutover:
  `git log fa99b13..origin/main` and carry every content change across.
- `~/projects/rem-portfolio` is a second checkout that other sessions read
  for reference. Nothing to do there until the cutover.
- `git pull --ff-only` on `main` before every session; rebase or merge
  `rewrite` onto it as it moves. (Since 2026-11-25: `git fetch live` and
  merge `live/main` into this branch.)

---

# Part 2 — The specification

## The point

**People who arrive start playing without being told to, find things that
surprise them, and want to keep looking.** Then they want to know who made
it.

Everything below serves that sentence. When two good things compete, this
is the order:

1. What the visitor feels in the first minute.
2. How it looks.
3. That every claim is true and nothing that must survive is lost. (These
   are not traded away; they are the conditions the first two work inside.)
4. How much there is. This always loses. A thing that is not at the
   standard does not ship; the release gets smaller instead.

## What is fixed, and what may change

"The artistic goal is fixed. The precise means of achieving it can evolve
through the approval gates."

| fixed: changes only by Taylor's edit to this file | a starting point: may be bettered on the way |
|---|---|
| The point, and how it is tested (§ I) | The crew's names; every line anyone prints |
| The three laws (§ B1) | Which gags; what each rung does; which words Patch understands |
| Every toy is true (§ 3, § F3) | Exact layout, sizes and colours, until G1 fixes the look |
| What must survive (§ 2) | How a character moves and reacts |
| The gates, and what passes them | The kit's pieces; the shape of the code |
| The list of what is in release 1 (§ G) | The house tune; the cards; the tells |
| The rules of the history model (§ E5) | How those rules are implemented |
| The budgets, as floors (§ E7) | Which techniques meet them |

How a better idea gets in:

- **A swap** needs no approval: inside one station, an idea of about the
  same size that serves the same purpose and passes the same tests may
  replace what is written here. It is listed at the next gate.
- **Growth** waits for a gate: anything that adds a station, a character, a
  dependency or a claim is proposed at the next gate and built only if
  Taylor says so.
- Every gate's packet includes a short list: *found on the way* (kept,
  changed, proposed).
- The character sheets and interaction descriptions below are sketches of
  intent. They say what a thing is for and how it should feel. They are not
  scripts.

## A. Creative direction

**In one sentence.** A working miniature factory on a workbench, lit by one
lamp and staffed by a small crew of robots and a raccoon, where anything
loose can be picked up and every machine does something to whatever it is
fed.

**The fiction.** The workshop ships software. Things get built in the
middle of the bench and leave by the dock on the right. That is how Taylor
works: he decides what gets built, agents build inside marked lanes, and
anything can be undone. The visitor is the foreman for as long as they
stay. (The inspector, who makes "nothing ships unchecked" part of the
world, is the first arrival after release 1.)

**What makes it his, and not a tribute or a template.**

1. **The toys are true.** Each machine is a miniature of something he
   built and behaves the way the real thing behaves, quirks included (§ F3).
2. **The crew is his method.** Robots that do the work, lanes they cannot
   leave, a lever that takes back the last change. No other 3D portfolio
   can show this, because it is a fact about him.
3. **The lamp and the switchboard are already his.** Patchlamp is named for
   the lamp that lights on a switchboard when a line is connected and an
   operator is on it.
4. **A workbench, not a room.** The cut-away isometric bedroom is the most
   copied shape in 3D portfolios. This is a bench seen from the front and a
   little above, like a model railway layout, with the dark of the room
   beyond its edge.
5. **It talks in label tape.** No floating cards in the 3D world.

**The standard, and what keeps code-built geometry from looking primitive.**
Visual quality is the highest priority of the build. The risk is specific:
boxes and cylinders under flat light look like a tutorial. These are the
means expected to prevent it; G1 judges the result, not the means.

- **No visible primitive.** Every object is a compound of forms, with
  bevelled edges, turned profiles, and shapes swept along curves.
- **Three scales of detail on every hero object:** its large form; its
  mid-size parts (panels, hinges, feet, handles); its small ones (bolts,
  seams, vents, wear).
- **Nothing is perfect.** Crates sit a degree or two askew, tape is a
  little crooked, paint is worn at the edges, the bench is scuffed. The
  variation is seeded so it is the same on every visit.
- **Light does the work.** Soft shadows under everything, darkness gathered
  in creases, warm lamp against cool window, a rim of light on the
  characters, brass and paint that catch the lamp. Lighting is a task of
  its own, not a default.
- **Five materials that read as different** under the same lamp: painted
  steel, brass, wood, rubber, paper.
- **Characters with appeal:** a silhouette that reads at thumbnail size,
  eyes that look at things, weight in every move.

**Palette.** Taken from the exchange-room picture. Fixed at G1
(2026-11-18), the four paints at the foot of the table included; a
material uses no other colour.

| token | value | used for |
|---|---|---|
| `teal-deep` | `#12292c` | the room beyond the bench, deepest shadow |
| `teal-panel` | `#1f4a4f` | machine bodies, the switchboard |
| `teal-light` | `#3a7c7a` | machine highlights, trim |
| `amber` | `#f2a93b` | the lamp, lit indicators |
| `amber-glow` | `#ffd27a` | bulbs, the only things that glow |
| `brass` | `#b08d4a` | plates, hatches, fittings, jacks |
| `wood` | `#6b4a2f` | the bench top, crates (darker) |
| `wood-light` | `#a67c52` | crates, pallets, pegboard |
| `paper` | `#efe6d2` | cards, labels' text, the paperwork pages |
| `ink` | `#1a1c1e` | text, rubber, the belt |
| `cable-red` | `#8f2f2a` | the patch cord |
| `button-red` | `#d6322b` | the Button and nothing else |
| `tape-yellow` | `#e3b21c` | lane tape on the bench |
| `steel` | `#7d8790` | rollers, rails, tools |
| `paint-orange` | `#c2622d` | a paint; the RUST tool |
| `paint-green` | `#5d8a4e` | a paint; the VUE tool |
| `paint-blue` | `#3d6c9e` | a paint; the PYTHON tool; "make it blue" |
| `paint-violet` | `#6b5290` | a paint; the PHP tool |

**Light.** One key light, the lamp, warm, from the upper back left. A dim
cool fill from the window. The bench is bright; the room falls away into
`teal-deep`, never pure black. Only bulbs and indicator lamps glow.

**The dark has something in it** (put to Taylor 2026-11-18, who had noted
that outside the workshop "is just dark"). The bench is an object: a front
apron, legs going down into shadow, a floor below that catches a faint
pool of the lamp's spill. The back wall runs on past the bench ends and
fades. A few dim, generic workshop shapes stand at the room's edge
(shelving, pipes), barely lit and not usable; nothing among them says
anything personal about Taylor. The camera's limits never frame plain
nothing. It stays a workbench, not a room. He approved its picture in P2:
Taylor, 2026-11-18, "the room picture looks great" (`reference/p2-room/`).

**Text in the world, three registers.**

- *Label tape* (embossed white capitals on black, red or blue tape):
  Taylor's voice. `DO NOT TOUCH`. (`RESERVED: INSPECTION` was the other
  example until the reserved bays were removed on 2026-11-25, § C.)
- *Crate stencil*: facts. Project names, employers, dates.
- *Paper cards and slips* in a monospaced face: the crew's voice.

**Type on the HTML pages.** Recommended: IBM Plex Sans for reading, IBM
Plex Mono for labels and data, one stencil display face for the name only;
all open licences. This drops Inter and Space Grotesk, the most common
pairing on generated sites. Not shown at G1 (no conventional page existed
yet); shown with the first page built in P3 and confirmed at G4.

**Type in the world**, fixed at G1 (2026-11-18): Alfa Slab One (the sign),
Barlow Semi Condensed (label tape and plates), Stardos Stencil (crates),
Iosevka Fixed Slab (cards and slips); self-hosted, 34.6 KB together.

**Motion.** Mechanical and weighted. Things anticipate, overshoot a little
and settle. Nothing fades or floats in the way an interface does.

**Sound.** Thunks, clicks, a bell, the belt's hum. Every part has its own
note (§ B1), so the workshop is quietly musical.

**Voice.** Dry and short. No exclamation marks, no "welcome to my
portfolio". The crew says at most six words at a time.

**What it must never look like.** Gradient backgrounds, glowing spheres,
glass panels, neon, floating holograms, template project cards, a robot
mascot that waves and says hello.

## B. Experience design

### B1. The universal interaction model

Three laws. A visitor never reads them; the world behaves by them
everywhere, which is what lets someone guess right the first time.

1. **If it is loose, you can pick it up.** Drag it, or tap it and then tap
   where it should go. Let go and it falls with weight. Let go with the
   hand moving and it is thrown: it keeps the hand's speed and direction
   (Taylor, 2026-11-19: "I want them to retain their momentum better after
   you let go, so you can throw boxes and Fetch and Patch and stuff. They
   should still always be able to recover"). Raise the pointer and the
   thing is lifted: over the bench it is carried level, and toward the
   back the carry curves up, as high as the room (Taylor, 2026-11-20:
   "once the cursor reaches a certain height, it starts lifting them up
   rather than trying to continue lifting them backwards"). A flick up
   throws up, and what is in the air can be caught and thrown again
   (his test: "throwing them up then catching them and back up again like
   juggling").
   What is thrown is the motion the thing itself had in the hand: it
   trails the pointer by its weight and leaves with what it was doing, so
   a hand that has stopped before letting go throws nothing, and a harder
   flick throws harder, up to a soft ceiling. Pushed into a machine or a
   stack, a carried thing goes up its face and onto its top; pushed from
   behind, over it; carried along behind one, it stays on the bench
   behind it (the hand was rebuilt on these rules on 2026-11-20 and 21,
   after a review whose direction he gave: "Don't just address the
   individual symptoms. Fix the underlying interaction model").
2. **If it has a mouth, it takes anything loose.** Every machine has one
   verb and applies it to whatever arrives. A machine never answers with a
   bare refusal: it either does its verb, or says specifically what it
   wanted instead.
3. **If it has a handle, it does what it looks like it does, at once.**
   Any change made to a part or a setting can be taken back at the UNDO
   lever.

**Why experiments keep paying off.** Machines do not know about kinds of
part. They read and write a small set of properties that every part has.
So any part in any machine produces a real result with no pair-by-pair
scripting, and the order in which machines are visited matters. The
written surprises of § B2 sit on top of that floor.

| property | values | seen or heard as |
|---|---|---|
| kind | crate, tool, robot (more kinds arrive later) | its shape |
| colour | the 8 paint colours | its paint |
| label | up to 16 characters | label tape on its side |
| size | S, M, L | its bulk, its weight, and its note: three sizes, three notes, large is low |
| material | wood, metal, paper, rubber | its timbre and its octave when struck (metal rings an octave above wood); its bounce |
| marks | shipping marks; stamps when the inspector arrives | ink on it |
| contents | none, or one of the shipped systems | a latch on the lid |

Machines and their verbs in release 1:

| station | mouth | verb on any part | reads | writes |
|---|---|---|---|---|
| Patchlamp platen | the tray under the nozzle | changes it by text | the instruction | colour, label |
| The belt | its whole surface | carries it, at the speed and direction set | size | where it is |
| The striker | under the arm at the end of the belt | strikes it; it sounds | size, material | nothing |
| The dock | the roll-up door | ships it: out, with a bell (the bell also rings when the visitor presses it; that changes nothing) | nothing | marks; where it is |
| The bench edge | anything that falls off | sends it back up the return chute; the crew save themselves instead (Patch, going over low and slowly, catches the edge, hangs, hauls itself up and walks back to its stool; thrown hard over it, it comes back up the chute; Fetch falls out of sight and flies back to its tape on a little jetpack). They are bodies while they are held or thrown, and the save takes over from the motion they really had (Taylor, 2026-11-20; until then neither was ever carried by physics, his ruling of 2026-11-19) | nothing | where it is |

**The feedback grammar**, the same everywhere:

| event | what happens |
|---|---|
| pointer over something usable | it lifts a hair and the cursor becomes a hand: over the stage the cursor is a small work glove (resting, open, closed while holding, one finger on a button or handle); the paper pages, links, and visitors who ask for more contrast or reduced motion keep the system cursor |
| picked up | it rises, its shadow separates, it sounds its own note |
| handle worked | visible travel, a click, the consequence inside 100 ms |
| verb done | a bell |
| verb cannot apply | a paper slip naming what it wanted; never a red cross |
| undone | a tape-rewind sound and the motion run backwards |

**Lamps mean three things and no more.**

- A lamp beside a jack on the switchboard is lit when the cord is in that
  jack: someone is on the line.
- A station's own lamp is dark when idle, steady while its verb is running,
  and blinks slowly as a tell.
- When a tool is lifted, everything built with it pulses twice in *that
  tool's colour*, which is never amber.

### B2. Cross-machine interactions

Three in release 1. Each is one mechanism that works on everything, which
is what makes it worth building well.

**X1. Re-patch the cord (switchboard × every station with a jack).**
The phone talks to whatever the cord is plugged into. Drag the plug to
another jack and the same phone now instructs that station:

| jack | what a text can change |
|---|---|
| STOREFRONT | sign colour, sign words, awning colour, open or closed, a photo in the window |
| PLATEN | colour and label of whatever part is on the tray, a robot included |
| BELT | faster, slower, stop, go, reverse |
| LAMP | brighter, dimmer, a colour, off, on |

"Make it blue" into LAMP turns the light of the whole workshop blue. "The
lamp's off" leaves the bench lit only by the board's lamps and the robots'
eyes. Every jack answers "undo that", "help" (it lists what it can change
here) and "who are you". An instruction for something the cord is not
plugged into gets the true answer: "That's outside this folder. Plug me
into it first." That is Patchlamp's boundary, felt in the hand. Anything
Patch cannot parse gets: "That one's for Taylor. His mailbox is over
there," and the mailbox flag goes up. The toy never claims a message was
sent. Two more jacks are capped with tape that reads RESERVED.

**X2. The belt is a music box (belt × striker × any part).**
Every part that passes under the striker sounds: its note by size, its
octave and timbre by material. The belt's speed dial is the tempo and its
direction lever plays the line backwards. Three crates small to large play
a falling or rising run; add tools and there are six pitches to arrange.
Fetch bobs in time. A card pinned by the striker shows five shapes in a
row, each small, medium or large: the house tune. Play it and the lamp
answers and the crew takes a bow.

**X3. Undo reaches everything (UNDO lever × every station).**
One pull takes back the visitor's last action and what it caused, wherever
that was: paint drains back up the nozzle, a label peels off, a toppled
stack un-topples, a shipped crate comes back in through the dock door with
a reversing beep, the light returns to amber. Pull again to go further
back. § E5 is the model that makes this reliable.

**Arriving later** (§ G): the inspector, who checks parts against order
slips and says exactly what was wrong (X4); the Claude Code lamp clipped to
a robot, which doubles its speed but not the inspector's (X5); the sorter
feeding the belt in size order; a gate that keeps an order out of the wrong
restaurant's window; hold-to-rewind.

**What a visitor can discover in release 1.** Sixteen things, from fourteen
interactions:

1. Things can be picked up and thrown, and each has a note.
2. The Button answers, and answers differently four times.
3. A text changes the storefront.
4. "Undo that", and the lever, run it backwards.
5. The cord moves, and then the phone talks to something else.
6. The lamp: the whole room changes colour. Lamp off is night.
7. Anything on the platen can be changed, a robot included.
8. The belt carries whatever is put on it; the striker plays it.
9. Order makes a tune; the dial is its tempo; the lever reverses it.
10. Things leave by the dock. Undo brings them back through the door. Fetch
    can be shipped.
11. Lifting a tool makes everything built with it answer.
12. Shipped crates open.
13. Hatches show the real thing.
14. The house tune.
15. The crew has opinions: pick Fetch up, pull Patch's cord mid-job, leave
    Revert in peace, lift Patch off its stool, throw a crate at either.
16. The lamp's arm moves, and the shadows with it.

### B3. The first thirty seconds

No instruction text appears at any point. Every cue is something in the
world.

| time | what the visitor sees | what makes it happen |
|---|---|---|
| before JavaScript | The strip (name, role, four links) and a still picture of the bench, dim. | Plain HTML and one image. This is also the whole experience for a browser that cannot run the stage. |
| loading | The picture brightens as the lamp "warms up". No spinner, no bar. | Brightness follows load progress. |
| 0 s | The picture becomes the live bench with no jump. The belt is moving, Fetch is carrying a crate, Patch is at the board, the sign reads TAYLOR REMUND. | The still is rendered from the same camera and the same starting state the live scene begins in. |
| 0 to 3 s | Whatever the pointer passes lifts a hair. Fetch's head follows the pointer. | § B1. On touch, the things nearest the first touch wobble. |
| about 4 s without input | Fetch fumbles its crate. It tumbles forward and stops, rocking, beside the Big Red Button. Fetch looks at the crate, then out at the visitor, and holds out its hands. | Triggered by inactivity, not by the clock. Two obvious things to do are now side by side: hand the crate back, or press the button. |
| first touch | The crate lifts and sounds its note. Dropped on the belt, it rides to the striker, sounds again, and leaves by the dock with a bell. Or the Button's first rung plays (§ B4). | Either choice gives a chain of consequences inside fifteen seconds with no intent to find one. |
| after the first consequence | The lamp of the nearest untouched station blinks slowly; later its lid rattles. | A tell. One at a time, nearest first, every twelve seconds of inactivity, never while the visitor is busy, and none after six discoveries. |

**Attract mode.** Until the visitor's first action, the crew demonstrates
the whole loop, about thirty seconds a lap: Fetch takes a crate from the
stack to the platen and taps the phone ("Make it blue."); Patch moves the
cord, does the job, replies; the crate rides the belt, sounds, and ships.
The phone's screen keeps that conversation, so a visitor who opens it sees
what a text looks like. Anything can be taken out of a robot's hands.

**Play mode.** At the visitor's first action, attract mode ends for the
visit. From then on the crew never works a handle or changes a setting:
those are the visitor's. Fetch goes on carrying fresh crates down the belt
(each one arrives up the return chute onto a taped pad at the left end of
its tape, § D 7, and it waits there for the next)
and Patch waits for texts. This is a rule of the history model (§ E5) as
much as of manners.

Rules that protect this sequence:

- **The centre cluster.** The Button, the loose crate, the phone and Patch
  sit inside the middle 40% of the bench, so a phone held upright shows all
  four without panning.
- **Never nag.** If the fumbled crate is ignored for five seconds Fetch
  picks it up, shrugs and carries on at once (twelve was the first
  figure; Taylor, playing it on 2026-11-19: "He pauses for too long after
  he drops it"). While the visitor's pointer rests on the crate the offer
  holds, to twelve seconds at most, so the crate is never taken from under
  a reaching hand. The fumble repeats at most every
  forty seconds and stops for good after the visitor's first action.
- **Nothing is hidden behind the first action.** The strip's links work
  from the first paint.

### B4. The Big Red Button

Front and centre, under label tape that reads DO NOT TOUCH. It is the most
obvious thing on the bench and it does not show everything at once: it
escalates one rung per press, and each rung reveals at most one thing the
visitor has not found.

*Moved and made smaller, 2026-11-24 and 25 (Taylor).* The Button's console
stands in the back-left corner under the tool wall, drawn at 0.85 of its
size, its cap lit from inside and breathing slowly (steady with reduced
motion). It is a find now, not the opener: "the button can be a little
smaller. I don't think it was ever meant to take center stage." "I prefer
the illuminated button cap to the additional lamp." The centre belongs to
the project crates (§ C, § G). The rungs are unchanged; a rung's "nearest
unused station" is measured from the corner. On a phone it is not on the
first screen.

| rung | what happens | Revert's card |
|---|---|---|
| 1. The flinch (3 s) | The lamp dips, the belt lurches back, one crate slides off the stack, Fetch takes fright and Patch facepalms. Revert comes up and winds it back. | WELL, THAT WAS UNNECESSARY. |
| 2. The hiccup (4 s) | As rung 1, and the nearest station the visitor has not used misfires once: one beat of its verb. | AGAIN. |
| 3. The cover | A different unused station misfires. Then Revert screws a flip-up cover over the button. | IT SAYS DO NOT. |
| 4. The works (7 s) | Every station the visitor *has already used* misfires together: sparks, a turning warning lamp, the crate stack comes down. Then the whole bench runs backwards to how it was. | I JUST CLEANED THAT. |
| after | Further presses draw from rungs 2 to 4 with a deck of cards, so it never goes dead. A plate beside it counts the presses. | (a deck of six) |

The ladder continues in a later arrival: a padlock, a key that turns up in
Patch's drawer, and a last rung.

Constraints on every rung:

- The visitor's arrangement is never lost: the bench is put back exactly
  (§ E5, "The Button is bracketed").
- A rung is short. While it plays, the camera can still be moved but parts
  and handles do not respond.
- A rung is a show and the crew are its audience: for its whole length
  Fetch is frightened and Patch reacts (the facepalm is Patch's; it also
  facepalms when Fetch fumbles its crate), a different reaction each
  press, and nobody on the bench is a statue. The reactions are
  performances only: the bracket is unchanged (Taylor, 2026-11-19: "make
  the robot look scared and make patch facepalm or something rather than
  just freeze everything in place").
- Revert's card is read before anything else happens: Revert faces the
  visitor, raises the card and holds still for the time it takes to read
  it, and only then turns, moves or works.
- No flashing faster than three times a second, and no full-screen flash.
  With reduced motion, a rung is the card and the lamp dip only.
- The camera does not move by itself beyond a small shake, and not at all
  with reduced motion.
- The rung reached is remembered between visits. "Reset the workshop" in
  the settings starts over.

### B5. The crew

Fetch, Revert and Patch in release 1. Proof, the inspector, is the first
arrival. They share one rule: **the visitor always comes first.** A robot's
reaction lasts at most a second and a half, only one of them does anything
attention-seeking at a time, none repeats a line twice running, and none
uses or moves a part the visitor has touched (§ E5).

**Nobody is ever hurt.** Taylor, 2026-11-20: "it's meant to be good fun.
All our characters are indestructible and don't feel pain. If Patch acts
annoyed because you threw him or dropped him from up high, he has his fun
slapstick and plays along with it because he knows it's fun. The point
is, at most, Patch should act irritated. Never in pain. And he acts
irritated because he knows it's the character he's playing." And: "keep
it light fun, even if the user is being 'mean'". So every reaction to
being thrown, dropped, hit or shipped reads as irritated, unimpressed,
startled or theatrical, and as playing along. None reads as pain, as fear
of the visitor, or as distress: no wince, no limp, no cowering from the
hand, no pleading, no cry. That binds the picture, the motion and the
sound.

These are sketches of character, not scripts (§ What is fixed). The names
are working names (§ Decisions).

**Fetch, the runner.** One wheel, one round eye, a flag on an aerial. It
carries parts between stations inside lanes of yellow tape.

- *Temperament:* eager and too fast. It overshoots every stop and skids.
- *With the visitor:* watches the pointer. Holds its hands up when
  something is carried near it. If the visitor does its job for it, it
  looks at its empty hands and salutes.
- *Picked up:* its wheel spins in the air. Put down outside its lanes, it
  hurries back.
- *Thrown* (Taylor, 2026-11-19): it flies and tumbles like any part, then
  recovers wherever it ends. On its side or back it rights itself, shrugs
  and goes back to its tape; up on the stack, a crate or a tray, or
  wedged, it hops off on its jets; in a machine's mouth it is stood on its
  wheels and carried; off the bench, the jetpack. Set on the platen's tray
  on purpose it waits there three quarters of a minute, and for as long
  as the visitor is busy with the phone or the cord.
- *It never stands holding a crate it cannot place:* if the stack's seat
  is taken it feeds the belt, if the belt is shut it stocks the stack, and
  if neither it sets the crate down on its tape, still fresh.
- *Hit by a thrown part* (Taylor, 2026-11-18): it is shoved and spun, not
  merely bumped into; it wobbles, finds its balance and goes back to its
  lane. A thrown Patch knocks it the same way, by how fast Patch came in:
  it drops what it carries, looks at Patch, and goes back to work; the
  lever takes that back with the rest of the throw.
- *Its boundary:* it cannot cross the tape. Reaching for something outside
  it, it stretches, gives up, and prints a slip: "OUT OF MY LANE."

**Revert, the caretaker.** Low and wide on treads, with a broom, a dustpan
and a crank on its back. It lives in a cupboard under the bench.

- *Temperament:* deadpan. It answers with printed cards.
- *What it does:* comes out after the Button, and whenever the UNDO lever
  is pulled: it turns its crank and the change runs backwards.
- *It keeps the bench from running dry* (Taylor, 2026-11-19: "Revert
  should be able to come out and clean them up. That way the simulation
  will never get stuck because Fetch can't reach any boxes"; and
  2026-11-20: "I don't think we should be too conservative with it. If
  even one is out of reach of the fetch, just have the robot come out
  pretty quickly to clean it up. If the player picks up the box before
  revert can reach it, he just returns to his spot"). Any crate Fetch may
  not carry brings Revert out once it has lain still for eight seconds,
  even one, even while Fetch is busy: one short look at the crate and the
  visitor, then it sweeps the crate into its dustpan, carries it home,
  drops it down its hatch, and the dock sends that same crate back up the
  chute onto the pad, fresh, for Fetch. Taken from under its nose, it
  looks at the hand and goes home, with no card; it never chases. A pile
  the visitor has built is left alone until it has stood still for thirty
  seconds. Every put-away has this one picture; nothing hops across the
  bench by itself. A crate the visitor takes out of the pan is the
  visitor's again. (A put-away forgets the crate's history, § E5 rule 14,
  so ten seconds after a throw the lever no longer takes that throw
  back.)
- *Its hatch cannot be blocked.* When it has wanted to come up for three
  seconds (for the Button, the lever or a dry bench) and crates lie on its
  hatch, it knocks twice from below, the leaves open, the crates drop in
  and it comes up through; each is a put-away like any other and comes
  back up the chute. Fetch or Patch on the hatch are waited for: they
  leave by themselves.
- *Left in peace:* if the bench stays tidy for two minutes it parks in the
  light from the window and powers down, one eye still open.
- *Picked up:* it is heavy and goes limp. Let go anywhere, it gets itself
  home: it trundles off a low thing, and from anything higher, off the
  bench's edge, or refused by the dock, it comes back up through its own
  hatch on its lift, never the chute, with one long look and no card.

**Patch, the operator.** The raccoon in a cardigan and headset from
Patchlamp's brand picture, on a stool at the switchboard. The stool is
Patch's place: it never walks the bench.

- *What it does:* when a text arrives the line's lamp lights, Patch pulls
  open the drawer labelled for that jack (the folder), does the work, leans
  out to check the result is really there, and texts back.
- *With the visitor:* pull the cord out mid-job and Patch looks at the dead
  plug, then slowly at the visitor.
- *Picked up* (Taylor, 2026-11-18): Patch can be lifted off the stool. It
  flails, then hangs there unimpressed; put down anywhere, it goes back to
  the stool and climbs up. The way back is the only walking it does, and
  it is walked properly (a coworker of Taylor's, 2026-11-19: "Patch has a
  weird walking animation"): a look at the visitor, a turn to face its
  way, steps that plant, a scamper when the way is long; round the
  machines, the crates and Fetch, never through them; over the belt by
  climbing its rail and being carried a step or two.
- *Thrown* (Taylor, 2026-11-19; a real body since 2026-11-20): in the hand
  and in the air Patch is a body the physics engine carries, as a crate
  is. It hangs from the hand and trails it by its weight, leaves it with
  the motion it had, tumbles, and bounces, slides and stops by what it
  meets, limbs out and tail streaming; loose crates, tools and Fetch are
  shoved by the contact itself. (Until 2026-11-20 it flew on a
  hand-written arc of its own and was never carried by physics, his
  ruling of the 19th. On the 20th he asked for "a real physics body for
  Patch while he's being thrown, tumbling, and interacting with the
  environment, with scripted behavior taking over when appropriate for
  recovery", played it, and kept it: "I was worried when you switched him
  to being an actual physics body that it would lose the exaggerated
  physics and cartooniness but it feels great!") The script takes over
  only where it has come to rest, and from how it really lies: it gets up
  there if it can stand there and walk home, and otherwise hops to the
  nearest place it can, one the visitor can see when there is one near;
  it shakes its head when it came down hard enough to earn that, gives
  the visitor the look after a harder landing still, and walks home. The
  gags are its answers to what the engine did. Meeting, square and fast,
  a wall it can be flat against (something as tall as itself that faces
  the visitor: the back wall, the board's panel, the storefront, the
  dock, the UNDO lever's housing), it sticks flat for a third of a second
  and slides down; anything lower, slower or glancing is an honest
  bounce. Over the bench's edge low and slowly, it catches the ledge;
  thrown hard over it, it is out of sight for about a second and comes
  back up the chute. It always gets back on its stool: a crate that
  has come to rest at the stool's foot is nudged aside, and with one
  lying there its way home still goes round every other crate (it does
  not stand behind one waiting for the bench to be cleared). Let go still
  from up high it falls, knowing it, and however it comes down it ends
  flat in a flop, lies there a beat, and pushes itself up. Thrown up it
  rises, hangs a moment at the top with its arms folded, and falls; it
  can be caught in the air and thrown again. "Up" means very nearly
  straight up (all of the hang within about 10 degrees of it, none from
  30): a throw across the bench with lift in it goes over its top without
  a stop and tumbles on like any other throw (Taylor, 2026-11-20, of the
  hang on such a throw: "Patch freezes mid air for several frames"; and
  of what to keep: "I like the idea of a brief hang at the apex, but it
  shouldn't interrupt significant horizontal movement or feel like an
  accidental freeze"). Wherever it is, it can be
  taken hold of, and no part of it ever goes below the floor.
- *Hit by a thrown part* (Taylor, 2026-11-18): it answers in character (a
  duck, a catch, the look); it is never hurt.
- *Asked "who are you":* "CLAUDE, WEARING A NAME TAG THAT SAYS PATCH."
- *Brand rules apply:* Patch is "it", says "I" of itself, and names Taylor.

*Shelved, 2026-11-24 (Taylor):* "if he doesn't actually play a functional
role other than just going around inspecting things, I feel like we might
just be able to put him on the backburner." Proof is no longer the first
arrival and nothing on the bench promises it; what follows is kept as the
record of the idea.

**Proof, the inspector (first arrival).** Tall and narrow, fixed at a
bench beside the belt, with a loupe, a rubber stamp and a clipboard. Exact,
slow, impossible to hurry: the belt stops for it. It checks each part
against the open order slips, stamps what is right, and tags what is not
with exactly what was wrong ("EXPECTED BLUE. GOT RED."). From the day it
arrives, the dock stays shut for anything unstamped.

What each stands for, said once on the workshop's maker's plate, in words
Taylor approves:

| in the workshop | in his work |
|---|---|
| lanes of tape a robot cannot cross | an agent works inside one project's permissions |
| the UNDO lever and Revert | every change is versioned and can be reverted |
| Patch on the stool, one drawer per jack | Patchlamp's operator, one folder per client |
| Proof, and the dock that stays shut (on arrival) | review and tests before anything ships |

### B6. Camera and controls

The camera looks at the bench from the front and above, at a fixed angle,
through a long lens so it reads as a miniature. It pans along the bench and
zooms between the whole bench and one station. There is no free orbit: one
side of everything is the good side, and nobody gets lost.

| | mouse | touch | keyboard |
|---|---|---|---|
| look | move (things lift under the pointer) | (none) | Tab moves through the controls list |
| use a handle | click | tap | Enter or Space |
| carry a part | drag; or click it, then click a mouth | drag; or tap it, then tap a mouth | Enter to pick up, choose a destination, Enter |
| pan | drag on empty bench | one finger on empty bench, or two fingers anywhere | arrow keys |
| zoom | wheel, toward the pointer | pinch | `+` and `-` |
| frame one station | double-click it | double-tap it | Enter on its name |
| back out | Esc | pinch out or the back button | Esc |
| undo, mute, controls list | (the lever), strip, strip | same | `U`, `M`, `?` |

- Tap-then-tap carrying exists for touch and for anyone who cannot drag;
  while a part is held that way, every mouth that would take it pulses.
- Framing a station sets the address (`/#patchlamp`), so a station can be
  linked to and the browser's back button backs out.
- An address that names a section of the paperwork with no station of its
  own (`/#services`, `/#about`) opens the paperwork at that section.
- On the stage the page itself does not scroll. The strip offers **Read**,
  which swaps the stage for the paperwork (§ B7).

### B7. The conventional path

Nothing a recruiter or a customer needs is available only in 3D.

- **The strip**, on `/` at all times, in HTML: "Taylor Remund · software
  engineer · I build and run Patchlamp", then Résumé, GitHub, LinkedIn,
  Email, then Read, sound, and settings. On a phone the links fold into one
  menu. A slim line at the bottom carries Privacy, Terms and SMS.
- **The paperwork**: the same page's plain document: who he is, Patchlamp,
  the work, the services, about, contact (§ F1). It is what a search
  engine, a screen reader, a browser without WebGL and a visitor who
  presses Read all get. The first thing focus lands on is a link to it.
- **`/resume/`** stays a fast plain page and is one click from everywhere.
- **In the world**, second routes to the same places: a clipboard marked
  RÉSUMÉ hanging by the pallets, and the mailbox (contact).
- **Hatches**: a brass plate opens an HTML panel: what the real thing is,
  what the toy shows, what the toy simplifies, the facts with their dates,
  and links. Two in release 1: Patchlamp's, and the maker's plate under the
  sign for the workshop itself.

### B8. Taking control of a robot

**Recommendation: not in release 1; a lighter version as an arrival.**

- It is practical. Fetch on one wheel is easy to drive.
- It is expensive to do well: a second camera that behaves in tight
  spaces, collision for the whole bench at robot height, touch controls,
  and places worth driving to. That is a second game.
- It is the character control the design deliberately avoided, returning
  by a side door, and it adds little until there are hidden places to find.

The arrival **ride along** comes first: click Fetch, choose it, and the
camera sits on Fetch's shoulder while it does its rounds. Everything can
still be clicked from there. Full driving is built only if playtesters
keep trying to steer.

### B9. Sound

- Recommended: short mechanical sounds are on, quietly, from the visitor's
  first click or tap; the mute control is always in the strip and is
  remembered. What testers do at G2 settles the default.
- Part notes are synthesised in the browser. A handful of recorded sounds
  (lever, bell, beep) are original or CC0. No licensed music.

### B10. Reduced motion, small screens, weak hardware

- **Reduced motion:** the belt and crew start still, the camera cuts
  instead of easing, Button rungs are a card and a lamp dip. Whatever the
  visitor does still moves. The settings can turn full motion on.
- **A phone held upright:** the stage opens on the centre cluster. Hit
  areas are at least 44 px. Text entry on the in-world phone uses the
  ready-made texts first.
- **Weak or absent graphics:** the still picture and the paperwork. A weak
  machine that can run the stage gets it with fewer loose parts and without
  cast shadows (§ E7).

## C. World layout

The opening bench is compact: about 20 units wide and 10 deep, where a
robot is 1 unit tall. Everything usable is in view on a wide screen without
panning. It is built in bolted sections, so it can be lengthened at either
end when arrivals need room. Work flows left to right. Tall things stand at
the back. Nothing usable is hidden behind anything else from the fixed
camera.

```
                         BACK WALL
 ┌─────────────┬───────────────────────────┬──────────────┐
 │  TOOL WALL  │   sign: TAYLOR REMUND     │    WINDOW    │
 │  (pegboard) │   SWITCHBOARD + Patch     │  (mountains) │
 │             │   the LAMP, clamped here  │              │
 ├─────────────┴───────────────────────────┴──────────────┤
 │                                                         │
 │  ┌ tape ──┐     UNDO     PLATEN ─► storefront  ┌ tape ──┐
 │  │RESERVED│     lever                          │RESERVED│
 │  └────────┘     phone                          └────────┘
 │                                                         │
 │                    ( DO NOT TOUCH )                     │
 │                                                         │
 │  crate                                   striker        │
 │  stack ═════════════ belt ════════════════ arm ═══► DOCK│
 │                                                         │
 │  return chute    Revert's cupboard     pallets · clipboard
 │                  (under the bench)     · mailbox        │
 └─────────────────────────────────────────────────────────┘
                     FRONT EDGE (the visitor)
 strip:  Taylor Remund · software engineer · I build and run Patchlamp
         Résumé · GitHub · LinkedIn · Email      Read · sound · settings
```

| station | address | where | first seen as |
|---|---|---|---|
| The sign and the lamp | `#top` | back, centre | the name, lit |
| Patchlamp | `#patchlamp` | centre | Patch at the board, the phone, the storefront |
| The Button | `#button` | front of centre (since 2026-11-25: back left, in the corner) | the reddest thing on the bench |
| The belt | `#line` | along the front | motion, the striker, the dock |
| Shipped | `#work` | front right | pallets of stencilled crates |
| Tool wall | `#tools` | back left | tools on a shadow board |
| Mailbox | `#contact` | front right | a flag |

*As built in P2 (2026-11-18), settled by rendering the whole bench.* The
bench is 18 units wide and 10 deep, not 20: at 20 the camera pulls back
until the crew is too small to have character. The crew is drawn 1.5
times the size the sketch assumed (Fetch about 1.5 units tall), the
machines and crates at the size approved at G1. Both reserved bays are in
the left third, one behind the other; the right-centre of the bench is
kept for the shipped pallets of P4, with the mailbox and the clipboard at
the front right where nothing stands in front of them. Revert comes up
through a hatch in the bench top, on a lift, not out of a cupboard: the
camera sees the top of the bench far better than its front. The belt
feeds the dock by a short curved roller ramp, so the dock can stand
turned toward the visitor. The return chute rises from below the bench's
front-left corner. The home view shows the bench's whole front edge and
about a hundred pixels of what is under it; panned to an end, the
bench's corner, its legs and the room beyond.

*As changed in P4 (2026-11-24 and 25), chosen by Taylor from mock-ups he
played.* The Button's console stands in the back-left corner under the
tool wall, at 0.85 of its size, placed by rendering so that no tool and no
label of the wall is hidden at four screen shapes. The UNDO lever is where
it was. The front of centre, in the lamp's pool, is where a project crate
is set down to be opened: a plain pedestal today, a project workstation to
come (§ G, the direction). Both reserved bays are gone. Revert stands
behind the console as before, further back because it needs room to turn.
Fetch's lane did not move. The tells start from the centre, not from the
Button.

**How attention is guided without a path.** The lamp makes the centre the
brightest place. Motion draws the eye left to right along the belt. Tells
(§ B3) point at whatever is nearest and untouched.

*The reserved bays were removed on 2026-11-25* ("I would like to see what
the workbench looks like without the 'reserved' paint/tape"; then, of the
picture without them, "I like this one"). The paragraph is kept as the
record. What arrives later finds its place in the workshop's areas (§ G,
the direction).

**The reserved bays.** Two taped rectangles with label tape naming what is
coming. They are an honest roadmap and a reason to come back. When a
machine arrives, a returning visitor finds its crate in the bay and
watches Fetch open it; a new visitor simply finds the machine.

**The shipped pallets are the work history.** Four pallets. Three are
stencilled with role, employer and dates exactly as `/resume/` gives them:
Software Developer, Kingsley Management Corporation, Nov 2024 to present;
Automation Engineer, the same, Jun 2023 to Nov 2024; DevMountain, Nov 2022
to Apr 2023. The fourth is his own projects. On each, a crate for every
project card on `/resume/` that belongs there (Patchlamp has its station
instead). A crate opens to a standing card: the name, one line, the tools.
Crates, not years, carry the weight: `profile.md` lists "leading with years
of experience" under what must not be done.

**The window** shows cut-out mountains.

## D. Interaction inventory

Release 1 has fourteen. Every one is finished to the standard G1 sets, or
it is not in the release.

**1. Pick up and throw anything loose.** *Input:* drag, or tap then tap.
*Behaviour:* the part rises and follows on a spring; released, it falls
and tumbles with its weight and bounce. A flick throws: what leaves the
hand goes the way and as fast as the hand was going over its last
moments (a hand that has stopped sets down), up to fourteen units a second
for a small crate and less for heavier things; a firm flick carries a
small crate about half the bench and a hard one off its end. The crew are
thrown the same way (§ B5). Whatever is thrown, wherever, the bench is
itself again within seconds: nothing lost, nothing stuck in or under
anything, nobody left on their back. A throw up is at most twelve units a
second for a small crate (it rises about four and a half and is back in a
second and a half) and never carries anything past seven units; a hard
flick up from the middle of the bench leans back and meets the back wall
well up. Nothing goes over the back wall: its body stands above anything
a hand can lift or throw a thing to (the drawn wall runs on up out of the
picture, so "over" would be through the boards), and Patch meets it no
more than five units up, where the whole of it shows. What leaves the
bench, on its front or its ends, is thrown
back up the chute onto the pad or beside it; what comes to rest up high
where no hand reaches goes home the same way. *Feedback:* its note, its shadow,
the crew's eyes. *Reset:* what leaves the bench comes back up the chute;
UNDO puts a moved thing back. *Why it is fun:* weight and sound make moving
things satisfying before anything else is understood.

**2. The Big Red Button.** § B4, rungs 1 to 4. *Reset:* each rung rewinds
itself. *Why:* everyone presses it; it answers with a joke, and each press
gives back a little more.

**3. Text a change.** *Input:* tap the phone; choose a ready-made text or
type one. *Behaviour:* the line's lamp lights, Patch opens the folder
drawer, makes the change, checks it, replies. *Feedback:* the change, the
reply on the phone, the lamp. *Reset:* "undo that", or the lever. *Why:*
words turn into a physical change, the way the product works.

**4. Re-patch the cord.** X1. *Input:* drag the plug to another jack.
*Feedback:* the cord swings like a rope, the jack's lamp lights, the
phone's ready-made texts change to suit. From Taylor's notes of
2026-11-18: the lifted plug keeps the angle of a hand holding it and does
not drop to point straight down; while it is held the live jacks show
themselves and it seats in the nearest; and the station on the new line
answers at once when the plug goes in, so each jack is visibly a
different place. *Reset:* UNDO, or "Reset the
workshop". *Why:* one familiar action suddenly works on everything, the
lamp most of all.

**5. Run the belt.** *Input:* a speed dial, a direction lever.
*Behaviour:* everything on it moves accordingly. *Reset:* UNDO. *Why:* it
is the room's clock; changing it changes everything downstream.

**6. The striker.** X2. *Input:* anything passing under it. *Why:* an
arrangement of objects becomes a tune with no instruction.

**7. The dock.** *Input:* anything reaching the door. *Behaviour:* the
door rolls up, the part leaves, a bell rings. A plain crate's replacement
is thrown up the return chute onto the pad by the belt's feed (Taylor,
2026-11-19: "We could have the boxes shoot out of the chute"); Fetch keeps
the stack stocked from the pad and otherwise feeds the belt from it; a robot is refused a second and a half after the door shuts on it and is
thrown home up the chute, tumbling, to land on its wheels by the pad
(Taylor's coworkers, 2026-11-19: "he disappears completely. He should come
back somehow"; it had been away ten seconds); a tool comes back up the chute with a RETURN TO
SENDER mark. A crate Revert drops down its hatch (§ B5) comes back the
same way, the same crate. The dock's last resort: where Revert cannot
stand by a crate, or cannot come up, and Fetch has had nothing to carry
for a minute, the dock sends one spare up the chute, never to more than
six loose crates on the bench (crates it already owes back count). *Reset:* UNDO brings a shipment back through the door. *Why:*
things have somewhere to go, and coming back is funnier than leaving.

**8. UNDO.** X3. *Input:* pull the lever; or text "undo that". *Why:*
seeing a change run backwards is satisfying each time, and it makes
experimenting safe.

**9. The tool wall.** *Input:* lift a tool off its peg. *Behaviour:*
everything built with that tool pulses in the tool's colour: the Patchlamp
station, the crates on the pallets. Hung back, it snaps to its painted
shadow. A tool is a part like any other: it has a note, it can be painted
and shipped. *Tools:* Laravel, Vue, PHP, Python, Rust, SQL, Flutter, Claude
Code; a pinned sheet opens the full skills list from `/resume/`. *Why:*
skills shown as what they built.

**10. Open what was shipped.** *Input:* the latch on any crate on the
pallets. *Behaviour:* the lid opens and a card stands up. Its plate opens
the full card from `/resume/`. *Why:* the work history is something to
open, not to read.

**11. Hatches.** § B7.

**12. The mailbox and the clipboard.** § B7. *Why:* the practical things
are also pleasant to use.

**13. The crew.** § B5. Poke, pick up, paint, hand things to, throw
things at.

**14. The lamp's arm** (added by Taylor, 2026-11-18). *Input:* drag the
lamp by its shade. *Behaviour:* the arm swings within what its joints
allow and the one key light goes with it, so every shadow on the bench
moves. *Reset:* UNDO, or "Reset the workshop"; a new visit starts with the
lamp at home, so the opening picture stays true. *Why:* playing with the
shadows of a miniature is a pleasure of its own.

One written secret, the house tune (§ B2 X2). The other surprises are not
written at all; they fall out of the laws: a blue robot, a shipped Fetch,
night, a tune played on wrenches.

Everything else in the larger picture is an arrival, listed in § G.

## E. Technical architecture

Versions named here were current on npm on 2026-11-17. The building session
reads the current documentation for each before using it; it does not work
from memory.

### E0. What the engineering is for

Each decision below exists for something the visitor feels. A choice that
cannot be traced to a row here is questioned before it is built, and where
a technical goal conflicts with the feel, the feel wins, inside § 2 and
§ 3.

| decision | what the visitor gets |
|---|---|
| A still picture first, and the lamp warming up | Something to look at in the first second; curiosity, not a wait |
| Real physics for loose parts | Weight. Things feel like things. |
| Scripted machines on a fixed step | A press answers at once, the same way every time |
| Machines act on properties, not kinds | Every experiment does something |
| Recorded effects and the history model (§ E5) | It is safe to try anything, and undoing is a pleasure |
| The crew never touches the visitor's things | The visitor is in charge; nothing they made is spoiled |
| One registry of everything usable | Tells always have something next to point at; nothing is unreachable by keyboard |
| Frame-time budgets | Dragging stays tight; the toy never feels like software |
| Tiers and a fallback | Nobody meets a broken page |
| The soak test | Nothing gets stuck, lost or piled up after ten minutes of play |
| The strip in plain HTML | Someone who came for the résumé is never made to play for it |
| Simulation separate from drawing | Behaviour can be tested, so polish time goes to feel, not to bugs |

Feel targets, checked at G2 and G5: a hover answers in the next frame; a
grab within 50 ms; a handle's consequence within 100 ms; a chain of
consequences within 15 seconds of arriving; something new to find for at
least the first three minutes.

### E1. Choices

| area | choice | why, and what it costs |
|---|---|---|
| Site shell | **Astro**, static output, directory URLs | Shared layouts for eight pages, content files with a checked schema, no JavaScript on pages that need none. Cost: Pages moves from "serve the branch" to an Actions build. |
| 3D library | **Three.js** in TypeScript, used directly | One persistent scene driven by a simulation loop. React Three Fiber would add React to a stack that has none; the Vue equivalent is younger. Cost: the project writes its own small conventions for lifecycle and disposal. |
| Renderer | **`WebGLRenderer`** (WebGL 2) | Nothing in this look needs WebGPU, and it is the widest-supported and best-documented path. Reports on WebGPU in Firefox and on phones conflicted when checked. |
| Physics | **Rapier** for loose parts only (the crew are loose parts while they are held or thrown, since 2026-11-20) | Stable stacking, sensors, snapshots. Cost: its WebAssembly file is 3.08 MB before compression (measured from the package); compressed size is measured in P2. It loads after first paint and sits behind an adapter so it can be swapped. |
| Machines and crew | Scripted state machines on a fixed 60 Hz step | Predictable, testable, cheap. Physics is for things that tumble, not for things that perform: a crew member is a body while it tumbles and a script again from where it comes to rest. |
| Geometry | Built in code from a parts kit (§ E3) | No modelling tool is available; the look is designed to suit it. Proven or replaced at G1. |
| Animation | A small in-house timeline driven by the simulation clock | Lets reduced motion be honoured in one place and keeps behaviour testable. |
| Audio | Web Audio directly | Synthesised notes plus a few samples; no library needed. |
| Interface overlay | Plain HTML and TypeScript | A strip and three kinds of panel do not need a framework. |
| Tests | Vitest (unit and headless simulation), Playwright (browser), `shot` (page audits) | § E8 |
| Hosting | GitHub Pages through Actions | Same host, same domain, same certificate. |

Runtime dependencies are two: `three` and Rapier. Everything else is a
development dependency. Versions are pinned exactly and the lockfile is
committed; CI installs with `npm ci`.

### E2. Layers

The rule that makes this maintainable: **the simulation does not know it is
being drawn.**

```
src/content/     facts: projects, roles, skills, services, toy claims (JSON; each fact with a source)
src/pages/       index, resume, ai, privacy, terms, sms, career-send, 404
src/layouts/     Paper (the conventional pages), Stage (the home page)
src/dev-pages/   development-only pages (parts catalogue, look tests); absent from a normal build
src/workshop/
  sim/           world, parts, history, machines/, crew/, physics adapter, clock, rng
  view/          kit/, materials, light, camera, labels, effects, one view per station
  input/         pointer, touch, keyboard, picking, the controls list
  audio/         notes, samples, mixer
  ui/            strip, panels (hatch, phone, contact), settings
  shell/         boot, capability tiers, picture-to-stage handoff, fallback, saved state
tests/           unit/, scenario/ (headless simulation), browser/ (Playwright)
scripts/         verify, check-urls, check-legal, check-claims, budget, poster
integrations/    local Astro integrations: CNAME into the output, dev-only pages, the legacy passthrough
legal-reference/ the approved text of record for the four compliance pages
legacy/          the old site as it stood on `main`, kept for migration (P3)
public/          assets/ at their old paths, the still picture, fonts, robots.txt
```

As built in P0 (2026-11-17): `CNAME` stays at the repository root, untouched,
and an integration copies it into the output. Until P3 migrates them,
`/resume/` and `/ai/` are served byte for byte from `legacy/`; the budget
check prints them as exempt so the debt stays visible. TypeScript is pinned
at 6.x (`@astrojs/check` does not accept 7 yet). Rapier is the plain
`@dimforge/rapier3d` package; its wasm is a separate file of about 1.2 MB
gzipped.

| layer | owns | must not |
|---|---|---|
| `content` | every fact and every sentence a visitor can read, each with a source | contain layout or behaviour |
| `sim` | parts and their properties, machines, the crew, the history, physics | import Three.js or touch the DOM; it runs in Node for tests |
| `view` | turning simulation state into a picture | change simulation state |
| `input` | turning pointer, touch and keys into intents (hover, press, grab, drop, turn, plug, focus) | know what any machine does |
| `audio` | sound for simulation events | decide when things happen |
| `ui` | the HTML around and over the stage | hold facts; it reads them from `content` |
| `shell` | starting, choosing a tier, falling back, saving | know about any particular station |

### E3. The parts kit, and the tools of the look

Every mesh in the world comes from a kit function; nothing is built from
raw primitives at the point of use. That is what keeps the look consistent
and lets a build check enforce it.

- Kit pieces for release 1: rounded and bevelled solids, turned profiles,
  pipe along a path, lamp, lever, dial, push button, jack and plug, cord (a
  simple rope, not a chain of physics joints), belt with rollers, crate in
  three sizes, pallet, pegboard and peg, eight tools, label tape, paper
  card, hatch plate, the robot rig (one rig, two sets of proportions and
  fittings), Patch, storefront, phone, mailbox, clipboard, window with
  cut-out mountains, painted sign with bulbs.
- Every piece takes its colours from the palette tokens only.
- Repeated pieces are instanced; the fixed body of each station is merged
  into as few meshes as its materials allow.
- All text is drawn to textures from the content files at start-up.
- A development-only page shows each kit piece on a turntable: the parts
  catalogue for review and for picture-comparison tests.

Means the build may use to reach the standard of § A, each allowed when it
earns its frame time: shading baked into creases at build time; generated
surface variation (grain, wear, dust); a generated environment for brass
and paint to reflect; soft shadow filtering; a rim light on characters;
and post-processing (a little depth blur, bloom on bulbs) if G1 shows the
look needs it and § E7 still holds.

If G1 concludes that some or all geometry should be modelled instead, the
kit's interface stays and its insides change: a kit function may return a
loaded model. Nothing above the kit needs to know.

### E4. The contracts

Sketches, to fix responsibilities. The building session settles the exact
signatures.

```ts
// Anything a visitor can act on.
interface Interactable {
  id: string;                 // stable; used in addresses, saves and tests
  station: StationId;
  name: string;               // what a screen reader and the controls list call it
  affordances: Affordance[];  // 'press' | 'grab' | 'turn' | 'slide' | 'plug' | 'open'
  tell(): void;               // the idle hint
  misfire(level: 1 | 2): void; // what the Button makes it do; transient only
}

// Anything with a mouth.
interface Machine extends Interactable {
  accept(part: Part, cause: Cause): Outcome;         // does its verb, or says what it wanted
  instruct?(cmd: Instruction, cause: Cause): Outcome; // for stations with a jack
  abort(cause: Cause): void;                          // drop pending work for this cause
}

// The only way durable state changes.
interface Effect { target: Id; field: string; before: Value; after: Value; cause: Cause; }
type Cause = TransactionId | 'crew' | 'system';
```

Invariants the tests hold the code to:

1. Every `Interactable` is in one registry. The registry is the only source
   for picking, the controls list, tells, Button rungs, reset and saving.
   A test fails if an interactable lacks a name, a tell, or a misfire.
2. Machines do not call each other. They meet only through parts, through
   instructions from the switchboard, and through events on one bus.
3. Durable state changes only through `Effect`s (§ E5).
4. Given the same seed and the same recorded input, everything that is not
   physics ends in exactly the same state. Physics is asserted by outcome
   ("the crate reaches the dock within N steps"), not by exact position.
5. No visible sentence is written in `sim`, `view` or `ui`. A check fails
   the build on a string that reads like prose outside `content`.
6. Every content entry that states a fact has a `source`.

### E5. History and undo

The lever has to reverse a chain of consequences without touching anything
the visitor did not cause, and without ever leaving the world in a state it
could not have reached. This model is settled before any machine is
written. P2 builds it first and tests it alone.

**Undo restores recorded values. It does not run actions backwards.** No
machine has "inverse" code that could be wrong.

**Three kinds of state.**

| kind | what it is | examples | recorded |
|---|---|---|---|
| Durable | named values that say how the world *is* | a part's colour, label, marks and location; the belt's speed and direction; the lamp's colour and level; the storefront's sign, awning, hours and photo; which jack the cord is in | Yes. It changes only through effects. |
| Motion | a loose part on the move | position, rotation, velocity | No. Only where it comes to rest, as its location. |
| Transient | everything in flight | animations, where a robot is and what it intends, the belt's phase, timers, particles, sound | Never. It is rebuilt from durable state. |

A part's **location** is durable and is exactly one of: `rest` (with a
pose), `in` (a named station's mouth), `shipped`. Being held and being in
flight are motion, not locations: while a part is held or moving, its
durable location stays what it last was, and is written again only when
the part comes to rest, enters a mouth, or ships. So a recorded "before"
is always a place a part can be put back to.

**The rules.**

1. **Commit points.** Durable state changes in a single simulation step,
   all at once. An animation is the showing of a change, never the change.
   So the durable world is valid at every step, and an undo can run at any
   step.
2. **Effects.** Every durable change is recorded as an effect: what, which
   field, the value before, the value after, and its cause.
3. **Causes.** A visitor's action (a press, a release, a turn, a plug, a
   sent text) opens a **transaction**. A cause is a transaction, or `crew`
   (a robot acting on its own), or `system` (restocking, putting away).
   Only transactions go on the undo stack.
4. **Who is charged.** This is how a chain is followed.
   - An effect that comes from an instruction is charged to the transaction
     that sent it, however long Patch takes.
   - An effect a machine applies to a part is charged to the transaction
     that last placed that part, while that transaction is still on the
     stack. Put a crate on a stopped belt; a minute later start the belt;
     the crate ships. The shipment belongs to putting the crate down, and
     starting the belt is its own transaction.
   - When a visitor lets go of a part, a window stays open until everything
     it set moving is at rest again (six seconds at most). Any part that
     was at rest before and is at rest somewhere else when the window
     closes is charged to that transaction: the toppled stack belongs to
     the throw.
   - **A moving part has one owner.** If the visitor starts another action
     while a window is still open, the older window closes at that moment
     and records only what has already come to rest; everything still
     moving passes to the new transaction. If the visitor picks up a part
     that is still moving, that part passes to the new transaction and the
     older window goes on without it. Either way the part's recorded
     "before" is its last durable location, the place it rested before
     anything disturbed it, so undoing the newer action puts it back there
     and the older transaction holds no entry for it.
   - A part that falls off the bench and comes back up the chute is charged
     the same way as any machine effect.
5. **Single writers.** These keep histories from tangling.
   - In play mode the crew never works a handle or changes a setting.
     Settings have one writer: the visitor.
   - A part the visitor has touched or changed is the visitor's. The crew
     does not use it or move it. Fetch draws fresh crates from the stack.
   - In attract mode there is no history yet, so the crew may demonstrate
     anything.
6. **Writer and previous writer.** Every durable field carries, beside its
   value, the cause that last wrote it: its **writer**. The first time a
   transaction writes a field it records one **entry** for it: the value
   the field had at that moment (`before`) and the writer it had at that
   moment (`previous writer`). Later writes to the same field by the same
   transaction only update that entry's `after`. So a transaction holds one
   entry per field, and an undo never passes through the states in between.
7. **Writes arrive in order.** A field is never written by an older
   transaction after a newer one has written it. This holds by
   construction: instructions are carried out one at a time in the order
   they were sent; a machine's effect on a part is charged to whoever
   placed it last; a moving part has one owner. It is also enforced at the
   commit point: a pending change whose field a newer transaction has
   written since does not commit, and whoever was carrying it out says so
   (text "faster", then turn the dial by hand before Patch gets there, and
   Patch replies that it has been changed since and leaves it). So for
   any field, the chain of previous writers runs strictly back in time.
8. **The lever.** It takes the most recent transaction on the stack. For
   each of its entries: if the transaction is still the field's writer,
   the field gets its `before` value back **and its writer becomes the
   entry's previous writer**; if the crew or the system has written the
   field since, the field is left exactly as it is and Revert says so on a
   card. Then the transaction leaves the stack. No newer transaction can
   have written any of its fields, because there is none.

   *Consecutive writes to one field.* A crate starts in its original
   colour, writer W. T1 paints it blue: T1's entry is before = original,
   previous writer = W; the field is now blue, writer T1. T2 paints it red:
   T2's entry is before = blue, previous writer = T1; the field is now
   red, writer T2. Undoing T2 gives blue with writer T1. Undoing T1 then
   finds itself the writer and gives the original colour with writer W.
   Each undo restores exactly the state its own transaction found.
9. **Putting things back.** Restoring a location of `rest` hops the part
   back to its earlier pose along a short arc, without physics; if the
   place is taken, to the nearest free spot. Restoring from `shipped`
   brings it in through the dock door. Restoring `in` sets it back in that
   station's mouth.
10. **Unfinished business.** A transaction may still have work pending
    when it is undone: Patch mid-job, a crate still riding the belt.
    Undoing it first cancels everything pending under it (each machine
    drops that work and returns to idle; nothing more commits), then
    restores.
11. **One step.** All the restores of one undo are applied in the same
    simulation step. What the visitor sees (paint draining, the hop, the
    reversing beep) is transient and plays after.
12. **"Undo that" is all or nothing.** Texted to Patch, it picks the most
    recent instruction sent through the jack the cord is in that has not
    been undone, which may not be the newest transaction on the stack. It
    goes ahead **only if that transaction is still the writer of every
    field it wrote.** Then it is rule 8 applied to that transaction, and
    by rule 7 no newer transaction holds an entry for any of those fields,
    so taking it out of the middle of the stack leaves every other entry
    true. If anything has written any of those fields since (a newer
    transaction, the crew, the system), **nothing is changed and the
    transaction stays where it is**; Patch replies that something has
    changed it since, and that the lever takes things back in order. It
    never restores part of a transaction, and it never removes a
    transaction whose value a newer entry still holds as its `before`.
    That is what keeps a later pull of the lever from bringing back a
    value no surviving action set.
13. **Not in the history at all:** the camera, panels and hatches, sound,
    what has been discovered, and the Button. *(Amended in P4, 2026-11-22:
    a project crate's lid IS in the history. Since the crates became
    containers, opening one puts a thing on the bench, so it is one effect
    in the visitor's transaction like any other: the lever shuts it, "Reset
    the workshop" shuts them all, and the visit remembers which were open.
    `sim/machines/crates.ts`.)*
14. **Forgetting.** The stack holds thirty transactions. When the oldest
    drops off, its entries are deleted, and wherever it was a field's
    writer or an entry's previous writer, that becomes `settled`: a
    settled value is simply how the world is, and cannot be undone. When
    Revert puts a part away, every entry about that part is deleted from
    every transaction first, so no entry is left pointing at something
    that has gone. A transaction with no entries and nothing pending
    leaves the stack, so a pull of the lever never does nothing silently.

**The Button is bracketed.** At the press: a snapshot of all durable state
and every part's pose; parts and handles stop responding; the crew pauses;
the stack is frozen. During the rung: misfires are transient, physics runs
freely, and every step's poses are recorded. At the end: the recording
plays backwards, the snapshot is restored exactly, and everything resumes.
The world after a rung equals the world before it, except the rung and the
press count. So the Button cannot interfere with the history, and the
history cannot interfere with the Button.

**Worked examples.**

| the visitor | what is recorded | one pull of the lever |
|---|---|---|
| Texts "make it blue" with a crate on the platen, then at once drags a different crate away | T1: nothing yet (Patch is working). T2: the second crate's location. Two seconds later Patch commits: T1 gains the first crate's colour. | Undoes T2 (the later action): the second crate hops back. A second pull undoes T1: the paint drains. |
| Throws a crate into the stack; four crates end up on the floor of the bench | T: the thrown crate's location and the four others', gathered when everything is at rest. | All five hop back, last moved first. The stack is whole. |
| Puts a tool on the belt; it rides, sounds, ships | T: the tool's location, written twice (`in` the belt, then `shipped`), kept as one entry: before = on its peg. | The tool comes back in through the dock door and hangs itself up. It never stops halfway. |
| Texts "make it blue", then "make it red", at the same crate | T1: colour, before = original. T2: colour, before = blue, previous writer = T1. | First pull: blue, and the colour is T1's again. Second pull: the original colour. Two texts of "undo that" do the same. |
| Texts "faster" to the belt (speed 1 to 2), then turns the dial by hand (2 to 3), then texts "undo that" | T1: speed, before = 1. T2: speed, before = 2, previous writer = T1. | "Undo that" picks T1, finds the dial has written the speed since, and changes nothing; T1 stays on the stack and Patch says so. The lever then gives 2, then 1. Had T1 been removed, the next pull would have restored a 2 that no surviving action set. |
| Paints a crate blue by text, drags a different crate across the bench, then texts "undo that" | T1: the first crate's colour. T2: the second crate's location. | "Undo that" picks T1, which still owns the colour: the paint drains and T1 leaves the middle of the stack. T2 is untouched; the lever still undoes it. |
| Throws crate A at the stack; before things settle, throws crate B | T1 closes the moment B is let go, holding only what has already come to rest. Everything still moving, A included if it is, is T2's, with before = where it rested before either throw. | First pull: everything T2 holds returns to where it started. Second pull: the rest. |
| Throws a crate at the stack, then catches one of the falling crates and sets it down | T1: the thrown crate and the others, without the caught one. T2: the caught crate, before = its place in the stack. | First pull: the caught crate goes back to the stack. Second pull: the others follow. |
| Texts "make the sign red", then pulls the lever while Patch is still reaching for the drawer | T is open with nothing committed. | Patch's job is cancelled; Patch looks at the lever. Nothing changes, because nothing had. |
| Paints a crate, leaves it for five minutes; Revert puts it away | T's entry about that crate was deleted when Revert put it away; T, left empty, left the stack. | The lever undoes whatever came before it, or reports there is nothing left. |
| Ships Fetch | T: Fetch's location = `shipped`. Ten seconds later Fetch comes back up the chute by itself: written by `crew`. | Fetch's location is no longer T's to restore. Revert's card says someone has moved that since. |
| Presses the Button mid-experiment | Nothing. The rung is bracketed. | Undoes the action before the press, exactly as if the Button had not been pressed. |

*As built in P2 (2026-11-18, milestone M2). Where the rules above were
silent or in conflict, the model decides as follows; each is commented at
its place in `src/workshop/sim/history.ts`.*
- A transaction that writes a field again after the crew or the system
  wrote it in between re-bases its entry, so the lever never restores a
  value a surviving write had replaced.
- At most one release window is open at a time: any new action, a text or
  a turn included, takes over the parts still moving. After six seconds a
  part still moving rests as `system` and is not undoable. *(Amended
  2026-11-26, below: it rests charged to whoever last placed it.)*
- An undone or pruned transaction never commits again. Work still pending
  under a transaction that is forgotten finishes, charged to `system`.
- "Undo that" is not itself a transaction. There is no redo.
- A commit under an id no action opened is an error, not a no-op.
- The crew may write its own robot's fields in play mode (Fetch coming
  back "written by `crew`" needs it).
- Rule 9: a part is put back exactly where it was, not at "the nearest
  free spot": the replay check requires the restored value to equal the
  recorded one, and the physics separates anything that now overlaps.
  *(2026-11-30.)* Put back `in` a machine's mouth, a part is set at the
  mouth at once, wherever it lay. As first built, a part already in the
  world was left where it was for the machine to fetch, and the platen
  carried it home as a moving body through whatever stood between; or it
  stayed for a step on the very spot another part was being put back to.
  The opening stand's soak found both (2 sessions in 1,500): the crate the
  lever had just put back on the stand was struck and shut.
- When Revert puts a part away its "touched by the visitor" mark is
  cleared. Nothing else clears it but "Reset the workshop": not undo, not
  time, not a trip through the dock. That is why a bench where the visitor
  has handled every crate needs Revert to start again (§ B5). Undo is allowed while the visitor is holding something.
- Undo is published as data: one `undone` event listing what was
  restored, most recent first, with the pose each body was at, so every
  station draws its own part of the change running backwards.

*Amended 2026-11-26 (rule 4; `history.ts` D8).* A part that comes to rest
somewhere new with nobody charged for it (no window holds it and the world
gave it no cause: a crew member's body walked into it, it slid, its window
timed out, or a machine let it go with no cause of its own: the belt's and
the dock's drop when their work is cut short, a shipment the dock was
refused and set down at its door) is charged as a machine's effect on it is
and as the chute's return is: to the transaction that last placed it, while that transaction
is on the stack; otherwise to `system`. The machine a part comes to rest
*in* is still told `system`: a knock is nobody's placing, so the opening
stand still sets a crate knocked onto its deck down beside itself, shut.
Why: as built, such a rest was the system's whatever the part was, so a
placing could no longer be taken back once anything had pushed the part.
The opening stand's soak found it (one session in 200): a crate lifted off
the stand and set down in Fetch's lane, Fetch pushes it aside, the lever is
pulled; Revert's card said someone had moved that since, and the crate
opened where it lay and shut again in the same step, because its lid was
still the transaction's to restore and its place was not. Now the crate
goes back on the stand, open. What still says "someone has moved that
since": a part moved in the crew's or the system's own name (Fetch back up
the chute by himself; a crate the stand set aside to keep its deck clear).
A machine's move made as the effect of a placing is charged to that placing
(rule 4) and goes back with it.

*Reviewed 2026-11-30.* The three undo fixes of 2026-11-26 and 2026-11-30
(D8; the stand recording a squared-up crate's place; rule 9's put-back into
a machine's mouth) were written and merged by one session, then read by a
reviewer that had not written them: pass, nothing blocking. It ran the
whole suite and the stand's soak (600 sessions, none failing) and switched
each fix off in turn to see its test fail. What it found and what was done:
the two sentences above were corrected (D8 also covers a part a machine
lets go with no cause; a machine's move goes back with its placing); tests
were added for D8 inside the Button's bracket (refused like any write; the
placing is still the lever's afterwards) and for the lever pulled in the
one step between a crate coming to rest askew on the stand and the stand
squaring it (nothing is opened for a placing that is gone; a crate that
stood open there is back as it stood). Its worry that a crate put back at
the stand's record could be left a hair above the deck does not happen: it
is put back awake and settles, and a test holds that. Still open, under
rule 9: a part put back into the platen's mouth while the platen holds
another (one that reached it by a knock or the crew after the action being
undone) is left on the same drop point with its place still saying it is
in the platen. It is rare, and it waits for "the nearest free spot". In the
stand's soak, about one lift-off taken back in twenty-five finds another
crate on the deck and is checked only for "open, on the deck".

**What the tests hold** (§ E8). History tests run against stand-in
machines with scripted rest events in place of physics, so every one is
exact and repeats identically.

*The replay check*, after every action and every undo in a sequence
generated from a seed that mixes actions, lever pulls and "undo that":
the durable state equals what is obtained by starting from the initial
state and applying, in order, every recorded effect whose transaction has
not been undone. Any restored value that no surviving effect accounts for
fails it. That is the test for stale state.

*Invariants*, checked at every step of the same sequences: every field's
writer is a transaction on the stack, `crew`, `system` or `settled`; every
entry's previous writer is one of those too, and where it is a transaction
it is older than the entry's own; no field written by `crew` or `system`
since is changed by an undo; every part has exactly one location and the
cord is in exactly one jack; no entry points at a part that has been put
away; with the crew frozen and fewer actions than the stack holds, pulling
the lever until it is empty returns every field to its starting value and
writer.

*Named cases*, one deterministic test each:

| test | sequence | must hold |
|---|---|---|
| `consecutive-writes` | T1 original to blue; T2 blue to red; lever; lever | after the first pull: blue, writer T1; after the second: original, original writer |
| `consecutive-writes-forgotten` | the same, then T1 is forgotten; lever | blue, writer `settled`; a further pull does not touch the colour |
| `targeted-undo-clean` | T1 paints by text; T2 moves another part; "undo that" | colour restored; T1 gone from the middle; T2's entry and the part it moved unchanged; lever then undoes T2 |
| `targeted-undo-refused` | T1 "faster" by text; T2 dial by hand; "undo that"; lever; lever | "undo that" changes no value and no stack entry; then speed 2 with writer T1; then speed 1 |
| `targeted-undo-refused-by-crew` | T1 changes a field by text; a stand-in writes that field as `crew`; "undo that" | nothing changes; T1 stays. (Rule 5 keeps this from arising in play; the test pins rule 12 in case it ever does.) |
| `late-commit-dropped` | T1 "faster" by text, still pending; T2 dial by hand; Patch reaches the job | T1 commits nothing; speed and its writer are T2's; lever restores the speed from before both |
| `window-handover` | T1 throw; one part at rest; T2 throw while another still moves; all at rest; lever; lever | the moving part is in T2 alone with before = its place before either throw; after both pulls everything is where it started |
| `window-claim-by-grab` | T1 throw; a falling part is caught and set down as T2; lever; lever | T1 holds no entry for the caught part; after both pulls everything is where it started |
| `open-transaction-undo` | T sends a text; lever before the commit | the job is cancelled, nothing is written, T leaves the stack |
| `put-away-forgets` | T paints a crate; Revert puts it away; lever | no entry names the crate; the lever acts on the transaction before T or reports nothing left |
| `button-bracket` | actions; a Button rung; lever | durable state after the rung is identical to before it; the lever undoes the action before the press |
| `knocked-after-placing` (2026-11-26) | T1 sets a part down; long after its window has closed something knocks it elsewhere; lever. Then the same knock with no placing on the stack; lever | the new place is T1's, with before = where T1 found it; the lever puts it back there and keeps nothing; with no placing on the stack the knock is the system's and the lever has nothing |

### E6. Loading, in order

1. HTML, CSS, the still picture and the strip. This alone is a complete,
   useful page.
2. The stage script and, in parallel, the physics file.
3. The scene is built in the same state and from the same camera as the
   still picture, then swapped in.
4. Sound is heard from the first click or tap, and not before. It is made
   ready, silent, in the first idle time after the bench starts (never on
   the way to usable), so that the first gesture only switches it on:
   making it inside the gesture cost the first grab of a visit three and a
   half frames (found 2026-11-19).

5. *(Added 2026-11-25.)* The late crew. A crew member who is not in the
   still picture may arrive after the bench is usable, in a chunk of his
   own: fetched in the first idle time after the bench is live (never on
   the way to usable), built off the main thread, drawn only once his
   programs are linked, and joined to the world at the start of a step,
   like an intent. His first state is his entrance, in the simulation;
   with reduced motion he is simply there. The UNDO lever cannot take his
   arrival back, a reset does not replay it, and the saved state is as it
   was. Nothing waits for him; refused, he does not come and nothing
   errors. Pitch is the first.

The still picture is rendered from the real scene by a script and
committed; a check fails if the scene has changed since it was rendered.

Taylor, 2026-11-25, on the lead's recommendation to limit only what loads
before the bench is usable: "I like your recommendation. In fact, we could
even do it with others. We load the bench, then once that character loads
they have an entrance. For Fetch for example, he could fly in. Same with
Pitch. So yes. We can also raise the limit as well if we're gonna be clever
with how we load things in." Entrances for Fetch, Patch and Revert exist as
storyboards only; none is approved or built (§ G, the direction).

### E7. Budgets and tiers

Targets set by this spec; none is measured yet. "Reference laptop" is this
machine.

| what | budget |
|---|---|
| First paint of `/` (HTML, CSS, picture, fonts) | at most 200 KB transferred; LCP at most 1.5 s on the reference laptop with "Fast 4G" throttling; CLS 0 |
| Stage usable | at most 3 s on the reference laptop unthrottled; at most 6 s with "Fast 4G" |
| Stage transfer, physics included | at most 2.2 MB compressed. If Rapier alone makes this impossible, G2 decides between raising the number and swapping the engine. |
| Stage, to usable *(2026-11-25)* | everything `/` fetches up to the bench taking input, physics included: at most 2.2 MB at what the wire carries (measured that day: 2,192,143 B) |
| Stage, to usable plus after *(2026-11-25)* | with what the page fetches by itself once the bench is live (the late crew): at most 2.6 MB. The 2.6 is the lead's number; Taylor may move it. A late chunk reached eagerly fails the build's check. |
| Sound | at most 400 KB, after first gesture |
| Frame time, reference laptop, 1440×900, high tier | median at most 16.7 ms, 95th percentile at most 22 ms over a scripted 60 s session that includes Button rung 4 |
| Low tier under 4× CPU throttle | at least 30 frames a second |
| Scene | at most 180 draw calls, 250,000 triangles, 60 loose bodies awake |
| Conventional pages | no third-party request, at most 5 KB of JavaScript, `shot design` clean |

| tier | chosen when | what it gets |
|---|---|---|
| High | capable graphics and a short frame-time probe passes | cast shadows, full part count, device pixel ratio up to 2 |
| Low | the probe fails, or a small-memory device | soft blob shadows, 30 loose bodies, pixel ratio 1 |
| Still | no WebGL 2, software rendering, data-saver, a crash, or no JavaScript | the picture and the paperwork |

If frame time worsens during a visit the stage steps down by itself:
resolution first, then shadows, then part count. A lost graphics context
shows the picture and a button to restart the workshop. Any uncaught error
in the stage falls back to the Still tier. As built in P2 (2026-11-19,
after a coworker's bench froze for the rest of a visit): when the context
is lost the world stops and keeps its state and the picture shows; if the
context comes back within five seconds the stage is built again on the
same world and the visitor's bench carries on, otherwise the picture
stays (the restart button and its words are P3's). On a built page one
faulting machine or view is skipped and reported to the console, a second
fault within three seconds puts the bench back to its opening state, and
only repeated failure ends at the picture; in development and in every
test an error still throws. The stage stops drawing when its
tab is hidden.

### E8. Tests and checks

| kind | what it proves |
|---|---|
| Unit | part properties; each machine's states; the instruction parser, from a table of texts; the content schema |
| History | everything under "What the tests hold" in § E5: the replay check and the invariants on sequences generated from a seed, and each named case as a deterministic test |
| Scenario (headless) | recorded inputs lead to expected outcomes. Release 1: a crate put on the belt sounds at the striker and ships at the dock; each of X1, X2, X3 end to end; rung 4 leaves the bench as it was. When the inspector arrives, the shipping scenario changes with it: stamped parts ship, unstamped parts do not. |
| Soak | an hour of simulated random grabbing, throwing and pressing from a seed: no part outside the bench, no runaway part count, every machine back to idle after reset |
| Browser | the page loads in Chromium, Firefox and WebKit with no console error; the canvas is not blank; the Still tier appears when WebGL is refused; reduced motion is honoured; the keyboard path presses the Button and hears the result announced |
| Pictures | the approved frames from G1, re-rendered at a fixed simulation step and compared |
| Legal | two checks. (1) Each compliance page's `.legal` wrapper in the built output equals `legal-reference/` byte for byte. (2) Every `legal-callout` block equals the copy frozen from `main` at `fa99b13`, whatever else has been approved. A change of wording is made by editing `legal-reference/` in a commit of its own that names Taylor's approval and its date; check (2) cannot be satisfied by such an edit. |
| Site | every path in § 2 answers from the built output, `/resume` included; no page links to `/career-send/`; no broken link; `shot check . --all`; `shot design .`; the transfer budgets |
| Claims | every row of the toy truth table (§ F3) and every Patchlamp sentence has its source filled in |

One command, `npm run verify`, runs everything that needs no graphics card.
`npm run perf` runs the frame-time session on the reference laptop.

### E9. Accessibility

- The paperwork is a complete alternative and is the first thing in the
  focus order.
- Every interactable is also a button in an HTML controls list, grouped by
  station. Focusing one frames it on the stage.
- What happens is announced in a polite live region in short sentences
  ("Crate painted blue." "Shipped.").
- Carrying never requires a drag (§ B6).
- Text contrast on HTML is at least 4.5:1; focus is always visible; HTML
  targets and in-world hit areas on touch are at least 44 px.
- No flashing above three a second anywhere.

### E10. Saved state, privacy, observability

- Saved in the visitor's own browser only: settings (sound, motion,
  quality), what they have discovered, the Button's rung and count. The
  layout of loose parts is not saved.
- No analytics, no cookie, no network request carrying anything a visitor
  did or typed.
- For playtests, `?playtest=1` keeps a timestamped log of interactions in
  memory and offers it as a file at the end. It is never sent anywhere.
- `?debug` shows frame time, draw calls, body count, tier, and the undo
  stack.

### E11. Build and deployment

- `main` builds in GitHub Actions: install from the lockfile, build, run
  `verify`, upload, deploy to Pages. The Node version is pinned.
- `CNAME` is emitted at the root of the output.
- The `rewrite` branch is not pushed, so until the cutover the same script
  runs locally and is the gate. (Since 2026-11-25 the branch is `main` of
  `origin` and is pushed there when Taylor asks; that repository has no
  build or deployment, so the local script is still the gate.)
- Rollback is written in § Cutover before it is needed.

## F. Content migration

### F1. Page by page

| today | at the cutover |
|---|---|
| **`/` hero**: "Software that runs small businesses", two product cards | Replaced by the stage and the strip. The page's first lines of HTML say who he is and that he builds and runs Patchlamp. Title and description become person-first; wording is Taylor's. |
| **`/` Patchlamp band** (`#patchlamp`): lead, three bullets, a price line, two links, the exchange-room picture | In the world: the Patchlamp station and its hatch. In the paperwork: a `#patchlamp` section with the brand's position sentence (`Position::SENTENCE`), the three bullets if each still has its `CLAIMS.md` row, the picture, and links to patchlamp.com and patchlamp.com/pricing. No price typed. *(2026-12-07: the live page's line "Patchlamp is not taking new customers" is carried in place of the pricing link, § 3.)* |
| **`/` services teaser** (`#services`): two cards with prices | In the paperwork: the same two cards, text and prices read from the one file `/ai/` uses. Not in the 3D world in release 1. |
| **`/` about** (`#about`): two paragraphs, the photograph, the résumé link | In the paperwork: the two paragraphs and the real photograph, updated only where the site's description of itself changes. Not in the 3D world until the desk arrives. |
| **`/` contact** (`#contact`): GitHub, LinkedIn, email | The strip, the mailbox, and the paperwork's contact section. Email stays `mailto:`; there is still no form. |
| **Footers**: the "plain files, edited by asking Claude" line | The line stops being true at the cutover and is replaced with one Taylor approves about how this site is built. Footer links to Privacy, Terms and SMS stay on every page. |
| **`/resume/`** | Carried whole into the Paper layout: about, the three figures, four skill groups, eleven project cards, three roles, contact. Skill icons are served from this site. A print stylesheet is added. The corrections in § 1 are applied once ruled on. Its unclosed section is fixed. |
| **`/ai/`** | Carried whole into the Paper layout: every sentence, every price, every `mailto:` subject, every anchor. Out of the main navigation, linked from the paperwork and the footer. Its Patchlamp panel is re-read against `CLAIMS.md` and `Prices.php` at the cutover (§ 3). |
| **`/privacy/` `/terms/` `/sms/` `/career-send/`** | Each page's `.legal` wrapper is copied from `main` into `legal-reference/` and served unchanged inside the Paper layout; § E8's two checks guard it. The page furniture around the wrapper (nav, footer) is the site's shared one. Tap targets are fixed in the layout's CSS, not in the text. A change of wording follows § E8 and § Decisions. |
| **`assets/`** | Old paths keep answering. A new share card (the bench, with the name) replaces `og.png` at the cutover, with his word. |
| *(new)* **`/404.html`** | A plain page: a machine that is not there, and the four links. |
| *(new)* `sitemap.xml`, `robots.txt`, canonical links, `Person` structured data on `/` and `/resume/` | The sitemap lists only indexable pages. |

### F2. Where each kind of content lives in release 1

| content | in the workshop | in conventional HTML |
|---|---|---|
| His name and role | the sign | the strip, the paperwork, every page title |
| Patchlamp | a station played with; its hatch | paperwork section; `/resume/#patchlamp` |
| Other projects | crates that open | `/resume/#projects` |
| Work history | the shipped pallets | `/resume/#experience` |
| Skills | the tool wall (eight) | `/resume/#skills` (all) |
| How he works | the crew, the lanes, the lever; the maker's plate | the paperwork |
| Services and prices | (not in release 1) | `/ai/`; paperwork section |
| About him | (not in release 1) | paperwork section, with the photograph |
| Contact, résumé, GitHub, LinkedIn | mailbox, clipboard | the strip, on screen at all times |
| Legal | (none) | footer links on every page; the line under the stage |

### F3. The toy truth table

Each toy behaviour, the real behaviour it stands for, and where that is
recorded. A row with no source does not ship. Rows for arrivals are written
when those machines are specified.

| the toy | the real thing | source |
|---|---|---|
| A text changes the storefront and a reply comes back | The owner texts; Patch makes the change, checks it is live and texts back | `CLAIMS.md`, hero rows |
| The toy takes seconds | "Usually in a minute"; the hatch says the toy is sped up | `CLAIMS.md` "Usually in a minute" |
| "Undo that" puts it back | The same | `CLAIMS.md` "Undo that last change" |
| Patch opens one drawer per jack and refuses what is outside it | It works inside a walled-off folder that holds only that client's things | `CLAIMS.md` "Works inside a walled-off folder" |
| An unparsed text is pointed at Taylor's mailbox; nothing is claimed sent | Out-of-scope asks are passed to Taylor | `CLAIMS.md` "Out-of-scope asks" |
| Patch says it is Claude wearing a name tag | The same | `BRAND.md` § The name |
| The phone is scripted; no model is called | Said plainly in the hatch: this is a toy; the real Patch runs Claude Code | this file |
| Robots stay in their lanes; changes can be undone | How he builds with agents: permissions, versioning | `profile.md` § Positioning; wording for Taylor |
| Pallet labels (if the pallets are built: the lead has recommended against, Taylor has not ruled) | Roles, employers, dates as published | `/resume/` |
| (Not yet shippable: behind `withWorkstation`, off.) The ledger on the workstation: payments are loose tokens; the first two tiers are earmarked and pay only charges of their own kind, general payments pay the oldest unpaid charge of any kind (the mix; since 2026-12-01 the arrangement the prototype opens on); a bounce leaves later payments in the wrong cups; the lever clears a month and deals it again in order, month by month, and some charges are honestly left unpaid | The repair as published: clears the allocations of a target month and re-processes its transactions in order, month by month, unwinding and re-applying bounced payments. **Open, for Taylor, and it must be answered before this ships:** in his engine, when a designated credit or the rent-pool money does not cover its charge (it bounced, or never came), do general payments pay that charge, oldest first, even one from an earlier month, or does general money only ever pay general charges? His word so far (2026-12-01) is a leaning toward the mix as an arrangement to play, not a statement of how the engine works (§ G, the direction, parts 7, 13 and 14) | `/resume/` (Ledger Management System); `/case-studies/ledger-repair/`; `sim/machines/shared/ledger-rail.ts` |
| Crate stencils, cards and plates | Project names, their one line (subtitle) and tools (tags), the employer they were built for, as published; the plate opens the project's entry | `/resume/` #projects and #experience; `src/content/bench-projects.json` |

The belt, the striker and the dock claim nothing. They are there because
they are fun.

## G. Releases, phases and gates

### Release 1: a small workshop, finished

**The world.** The compact bench, the lamp, the sign, the window, two
reserved bays. *(The bays were removed on 2026-11-25, § C.)*

**The crew.** Fetch, Revert, Patch.

**What can be used.**

- The Big Red Button, rungs 1 to 4.
- Patchlamp: the switchboard with four live jacks (STOREFRONT, PLATEN,
  BELT, LAMP), the cord, the phone, the platen, the storefront.
- The belt with its dial and lever, the striker, the dock, the return
  chute.
- The UNDO lever.
- The lamp's arm (added 2026-11-18).
- The tool wall, eight tools.
- The shipped pallets; crates that open. *(Since 2026-11-24 a project
  crate opens by being set down on the stand at the centre, not by a
  double click or its latch: § G, P4 as amended again.)*
- The mailbox and the résumé clipboard.
- Two hatches: Patchlamp, and the maker's plate.

**What ties it together.** X1, X2, X3. The house tune.

**Around it.** The strip, the paperwork, the controls list, three tiers,
settings. Every conventional page of § F1, and the 404.

That is fourteen interactions and sixteen things to discover (§ B2). It is
the default, not a fallback. If G2's testers find it thin, the answer is
Taylor's to choose at that gate: pull the first arrival forward, or
deepen what is there.

**Not in release 1, on purpose.** Everything in the arrivals table.

### Arrivals, in the reserved bays

*(2026-11-25: there are no reserved bays any more, and the inspector, row
1, is shelved. Where an arrival goes is now a question for the workshop's
areas: § "The direction after P4's integration" below. Rows 3 and 8 have
small versions on the bench already, as project crates.)*

Each ships alone, when it is finished to the standard, through its own
small version of the gates: its truth-table rows approved, its tests, the
budgets still held, a look check against the approved frames, and two
people who try it cold. The order is a recommendation; Taylor sets it.

| | arrival | what it adds |
|---|---|---|
| 1 | **The inspector** | Proof, the order board and order slips, stamps and tags. The dock starts refusing unchecked work (X4). The Claude Code lamp on a robot (X5): Fetch doubles its speed, the queue forms at Proof, and Proof prints "FAST IS FINE. UNCHECKED IS NOT." Completes the statement about how he works. |
| 2 | **The Patchlamp case study** | A page: the problem, the three codebases, why every transport pulls, the permission boundary, the claims file, what was measured, how it was built. Independent of the bench; can ship at any time after release 1. |
| 3 | **The ledger sorter** | Tokens fall through three tiers of bins. One bounces, an error lamp lights, and a lever sucks the month back and replays it. Built only from what `/resume/` already says; Taylor checks the toy and its hatch for anything confidential before it ships. Its output can feed the belt in size order. |
| 4 | **More Button** | The padlock, the key in Patch's drawer (Patch pockets shiny things), the last rung, special orders and a trophy shelf. |
| 5 | **The desk** | Furniture, the framed photograph, and whatever objects Taylor chooses. |
| 6 | **The jukebox** | Sharewire: records in a shared crate, a shelf of your own, a turntable the striker's arm can swing to. |
| 7 | **Ride along, and the real time of day** | The camera on Fetch's shoulder; the window's light follows the clock in Utah; a blind with a cord. |
| 8 | **The Artificer bench** | Two slots, a foreman robot that delegates, and a second job refused with a BUSY lamp, because that is what the real one does. |
| 9 | **The machine under the sheet** | Plateful: three little shop windows, one machine, and a gate that will not let an order into the wrong one. Past tense, no links. |
| 10 | **Hold to rewind** | Hold the UNDO lever and the last twenty seconds of the whole bench run backwards. |
| 11 | **Small furniture** | A services window with a bell; a filing cabinet; a ticker tape that prints this repository's real commit subjects; a dial marked GRAVITY. |
| 12 | **Drive Fetch** | Only if people keep trying to. |
| 13 | **Anything with a server** | A worldwide count of Button presses; measurement. Each needs a decision and wording on `/privacy/`. |
| 14 | **A real model behind the phone** | Needs a server, a budget and abuse limits. A decision, not a default. |

### Phases

Gates are G0 to G6 and phases P0 to P6. Every gate is a stop: the session
presents the evidence listed, with its *found on the way* list, and waits.
Gates marked **Taylor** need his dated line in § Approval log.

**P0. Groundwork.** *Depends on:* G0.
- Scaffold the project; pin versions; the layer folders of § E2; `verify`
  running with the URL, legal, link and budget checks against a
  placeholder site.
- Freeze `legal-reference/` and the callout copies from `main`.
- Rewrite `CLAUDE.md` on this branch to describe the new site: one manual.
  Content rules carry over unchanged; the plain-files, no-build and
  no-library rules are replaced by § E.
- **Gate (objective):** `npm run verify` passes; the built output answers
  every path of § 2; both legal checks pass.

**P1. The vignette: is code-built geometry good enough?**
*Depends on:* P0. This phase builds one slice of the bench to finished
quality and nothing else. It is the most important phase in the plan.

*The early look, within the first days.* Three objects under the lamp, as
stills: the Button on its pedestal, one crate, Fetch standing. Shown to
Taylor before anything else is modelled. It is not a gate and needs no
score; it exists so that a wrong direction costs days, not weeks. If he
winces, the direction changes before the vignette is built.

*What the vignette contains.*
- The centre cluster: the Button with its tape and its cover, a length of
  belt with rollers, a stack of three crates and one loose crate, the
  phone, the lamp.
- Fetch, complete: rig, eye, idle, roll, carry, fumble, look at pointer.
- Patch on its stool at a board with two jacks and one cord.
- A slice of back wall: the first word of the sign with its bulbs, and six
  tools on the pegboard.
- The bench edge and the fall-off into the dark room.
- Working, because a look cannot be judged frozen: pick up and throw the
  crate; press the Button (rung 1); re-plug the cord; Fetch's fumble.

*What is handed over for review.*
- Six fixed pictures: the whole vignette at 1440×900; the same on a phone
  held upright at 390×844; close views of the Button, of Fetch, of Patch;
  one frame mid-action.
- A twenty-second screen recording, and the build itself to use.
- The whole-vignette picture at 320 pixels wide, to judge silhouettes.
- The whole-vignette picture beside `assets/exchange-room-1280.jpg`, to
  judge the palette, and beside a frame of bruno-simon.com, to judge the
  league.
- The parts catalogue page.

*Gate G1, part one (objective).*
- Reference laptop, 1440×900: median frame at most 16.7 ms, 95th
  percentile at most 22 ms, over thirty seconds of interaction.
- Every mesh comes from the kit; every colour is a palette token (a check
  proves both).
- At the default view, capital letters on the sign, the DO NOT TOUCH tape
  and the station plates are at least 12 px tall on a 1440-wide screen.
- No flicker between touching surfaces and no striped shadows in the six
  pictures.

*Gate G1, part two: the visual review (Taylor).* He scores six questions
from 1 to 5, from the pictures and from using it:

1. Does it look made by hand, by someone who cared?
2. Can you tell what can be touched without being told?
3. Is it one place: one palette, one light, one hand?
4. Do Fetch and Patch have character in a still picture?
5. Would you send someone a screenshot of this?
6. Beside Bruno Simon's site, is this a different style of the same
   quality?

And two or three people who have seen nothing are shown the whole-vignette
picture for five seconds and asked: what is this, whose is it, and what
would you click first?

**Pass:** every score is 4 or 5; at least two of the cold viewers say a
workshop or factory, name him, and point at something that can in fact be
used; nobody describes it as a template, as generated, or as made of
blocks. Taylor may also fail it on instinct, with no reason given.

**Not yet:** one more round on the named weaknesses, then the gate again.
There are two attempts in all. A method that has not passed in two is not
polished further.

**No:** code-built geometry is not the method. In order of preference:
model the characters and the hero pieces in a 3D tool and keep code for
the rest; commission a kit to this spec; or change the art style to one
code does naturally, such as flat cut paper. The choice is Taylor's and
this file is revised before any more is built.

Nothing of the wider environment is produced before G1 passes. **The six
approved pictures become the standard**: every later gate compares what is
new against them, and anything below them is finished or removed.

*As built in P1 (2026-11-17), and as it stands after G1 passed on
2026-11-18. Swaps and additions, each listed in the G1 packet's "found on
the way".*
- **The Button stands on a console** 2.1 units wide, not a slim pedestal,
  so DO NOT TOUCH measures 20 px capitals at the default view. Its cover
  is a wire guard, parked open.
- **Rung 1 without Revert** (he is P2): the rewind returns the crate, and
  the card rises on a spring-loaded brass stick (`card-arm`) beside the
  stack. The card is a large cue card so that it passes the 12 px rule.
- **Patch sits on a tall stool at the board's right end**, not in front of
  the board, and the jack tapes are above the jacks, so both tapes read
  whole whichever jack the plug is in. The two live jacks are STOREFRONT
  and LAMP. Patch does not yet reach a jack (P2 work).
- **Two designs each of Fetch and Patch** were built. `fetch-porter`
  (cream enamel) and `patch-felt` are the crew as passed at G1;
  `fetch-bulb` and `patch-toy` are taken out of the kit in P2.
- **Palette (§ A):** four paint tokens, `paint-orange`, `paint-green`,
  `paint-blue`, `paint-violet`, beside the fourteen of § A; fixed at G1.
  § B1 asks for eight paints and "make it blue"; § A had no blue.
- **Type in the world:** Alfa Slab One (sign), Barlow Semi Condensed (tape
  and plates), Stardos Stencil (crates), Iosevka Fixed Slab (cards);
  self-hosted, 34.6 KB. Fixed at G1.
- **Crate stencil:** two arrows and a size letter; no words.
- **Drawing:** a piece with moving parts is one skinned mesh per material
  (`realize`, backend `skinned`); the static set is merged per material.
- **Development page:** `/dev/vignette/` (`?patch=`, `?fetch=`, `?shot=`,
  `?manual=1`, `?hud=0`); `scripts/check-vignette.ts` measures labels,
  draw calls, triangles and still-frame identity on the real GPU.
- **Not started in P1:** M2 (history) and M5 (pages). The milestone table
  would allow them after M0; the phase list puts them after G1, and the
  stricter reading was taken. M5 waits for G2 on the same reading.
- **The reference pictures** are in `reference/g1/` with the address and
  simulation step each was taken at.

**P2. The playable bench: do people play with it?** *Depends on:* G1.
- First, alone: the history model of § E5 with its tests, against stand-in
  machines.
- Then: the whole belt, the striker, the dock, the platen and the
  storefront, the cord with four jacks, UNDO, Revert, Button rungs 1 to 4.
- Use the real contracts of § E4 from the start, so P3 hardens this code
  and does not rewrite it.
- Measure the compressed size of the physics file and time-to-usable.
  (First measurement, 2026-11-18, the vignette bundled: usable after about
  3 s on the reference laptop with nothing on screen meanwhile; about
  1.5 MB compressed, of which the physics file is 1.14 MB.)
- **From Taylor's notes on the vignette (2026-11-18), built in this
  phase:** the belt carries what is put on it; each jack is visibly a
  different place and the lifted plug behaves like a held thing (§ D 4);
  Patch can be lifted off the stool and answers a thrown crate, and Fetch
  is knocked about by one (§ B5); the lamp's arm can be dragged (§ D 14);
  the sign reads his full name; the room beyond the bench has something in
  it (§ A); and a visitor is never shown a blank page while it loads: the
  picture-first loading of § B3 and § E6 is brought forward from P3 in a
  plain form, in time for G2's testers.
- **From the lead's own list at G1:** it must be plainer what can be
  touched (the hover and tell grammar of § B1 on everything usable, and
  nothing that looks loose and is not); Fetch and Patch must be larger in
  the frame at the default view; and frame-time, triangle and draw-call
  headroom is won back before the bench is widened.
- Part notes, the bell and the handle clicks are synthesised in this
  phase, because X2 cannot be judged silent (§ B9); the fuller sound of P5
  is still P5.
- **Gate G2 (Taylor, with numbers).** Three people who have not seen it,
  using the protocol of § I: at least two act within twenty seconds
  unprompted and use three different things within two minutes. The feel
  targets of § E0 and the frame budget hold. The transfer budget holds or
  the engine question of § E7 is decided. The look check passes. He
  confirms release 1's list, or changes it here.

**P3. The foundation.** *Depends on:* G2.
- The registry and everything hung on it: controls list, tells, saving,
  reset, the playtest log.
- Tiers, the picture-to-stage handoff, fallback, reduced motion.
- The full test suite of § E8, the soak test included.
- The Paper layout and every conventional page of § F1, from content
  files, with the corrections ruled on.
- **Gate G3 (objective).** `verify` passes with every check enabled. The
  browser tests pass in three engines. `shot design .` is clean. Each
  conventional page's visible text matches `main`'s, apart from a written
  list of intended differences.

**P4. The rest of release 1.** *Depends on:* G3.
- The tool wall, the pallets and their crates, the mailbox and clipboard,
  the two hatches, the house tune, the paperwork's content, the 404.
- **Gate G4 (Taylor reads; the rest objective).** Every item of release
  1's list exists and has a test. The look check passes. He reads and
  approves: both hatches, the paperwork, the truth table, every line the
  crew prints.

**P4 as Taylor amended it, 2026-11-21** (before any of P4 was built; his
words are quoted, the rest is the lead's summary of what was agreed). G3's
four checks had been run on `16f34ad`: `verify` 13 of 13, the browser tests
in three engines, `check-text`, and `shot design` clean on every page but
the four compliance pages, whose findings are his to rule on.

- **The direction.** "I want the workshop to actually demonstrate my work
  wherever we can, not just provide creative ways to navigate to
  information." A crate that opens to a card is a menu item dressed as an
  object; where it can, the bench shows the work and the plain page tells
  it. "The traditional pages can remain available for anyone who just
  wants to read."
- **It stays a toy first.** "It's supposed to be fun. The portfolio
  integration should make it more interesting to explore, not turn it into
  a series of demonstrations people are obligated to sit through."
- **The crates on the belt are his projects** ("Absolutely. I love the idea
  that the workshop is literally shipping my work"): stencilled with a
  project's name as published; the pallets are his roles. Opening one
  gives something to use, not only a card.
- **Demonstrations.** A few projects get a thing the visitor can try, on a
  machine that is already there or on something new "if a different
  presentation would be better". Which projects is the lead's to evaluate
  ("rather than treating those selections as final"); candidates he liked:
  t-components, the ledger repair, the report framework, perhaps Support
  Automation. Each must be "faithful to the actual work", is a claim with a
  row in § F3, and **its concept is reviewed by him before it is built.**
- **Pitch, a fourth member of the crew**: "a pompous little businessman
  airship who takes his job very seriously". Primarily a courier (he
  brings the thing asked for to the middle of the bench, which is what a
  phone's narrow view needs); he may also show information "in a readable
  way when appropriate". A text Patch cannot act on inside its folder may
  be handed to him. He is in P4's design, his appearance is sketched early
  for Taylor's eye, and he is built "when it makes technical sense. If
  performance means he has to come afterward, that's fine."
  His look, chosen from three sketched takes the same evening: "I think I
  actually like the top hat the most. Black blimp, top hat, white
  handlebar mustache." (A plump blimp whose nose is his face, one
  heavy-lidded eye behind a monocle, a briefcase for a gondola.) The
  finished character still comes to his eye before G4.
- **The maker's plate** may show the bench's own workings live (the history
  the UNDO lever replays, the tests, the frame budget), in words he approves.
- **Order.** P4 begins with a performance pass: both budgets of § E7 were
  nearly spent at G3 (about 0.9 ms a frame to spare; usable in 2.93 s of 3).
- **Concepts he approved the same evening** (the builds come back to him
  at their approval points; `shots/p4/lead/DEMO-CONCEPTS.md` holds each in
  full). *The ledger repair* (a tray of tokens that deals itself again):
  "Yes", with this asked of it: "I'd like the machine to visibly handle the
  bounced payment correctly and rebuild the allocations, rather than just
  magically making the problem disappear"; what the repair did for the
  support department may be said, the "exact wording and figures" checked
  "against the résumé before publishing". *t-components* (one dial repaints
  every machine): "Yes", "provided the original approved appearance returns
  on a new visit"; "a few thoughtfully designed palettes rather than
  arbitrary colors"; he sees the options before they are final. *The report
  framework* (one blank on the platen, three outputs, the belt as the
  queue): "Absolutely. This might be my favorite"; "a satisfying little
  mechanical sequence". *Support Automation* (the key that does Fetch's
  chore): later; "I don't want to risk destabilizing Fetch for it."
- **Older work is memorabilia.** "Older work should feel celebrated, not
  abandoned": like "a retired professional baseball player hanging his old
  bat on the mantle". Plateful and its like are a displayed object with a
  story (a sign, something framed), which opens to what it was, perhaps a
  picture, and where to read more; not a crate under a sheet. "The
  workshop has a history of its own": machines working today, crates for
  what has shipped, memorabilia from what was built before. Not rigid
  categories, and "we shouldn't clutter the workshop just to represent
  every project".
- **Three demonstrations is not a ceiling**, and a project may get a new
  machine of its own "if a project inspires something genuinely new".
- **None of this is a specification.** "I don't want every good idea to
  become a rigid requirement." A better idea found on the way is brought to
  him (§ "What is fixed, and what may change" still holds). "Keep the
  content and visual approval gates intact": no new visible sentence without
  his wording, no new character or changed look without his eye, G4 as
  written.

**P4 as Taylor amended it again, 2026-11-24 and 25** (after playing the
bench and reading the review page; his words are quoted, the rest is the
lead's summary of what was agreed).

- **A crate opens where it is set down, not where it is clicked.** "having
  the way to open the crate be by clicking on the box can kinda ruin
  throwing it around. I wonder if a better way to do this would be to have
  a bench or table that once you set the crate down on it it then opens,
  then you can play the minigame, then you can take the box off the bench
  to zoom back out to view the whole workshop." Built as the opening stand:
  a project crate the visitor sets on it opens and the camera goes in; one
  crate at a time; a crate let go leaning is squared up; while the camera
  is in, only that crate, its thing's controls and its plate take a press
  ("I don't think that while you play the minigame contained within the
  box you should be able to grab and move anything around"); the camera
  stays in while a crate lifted off is in the hand and goes out when it
  leaves it; the lever undoes each step. The double click and the latch no
  longer open a crate.
- **The layout** (§ C, as changed in P4): the stand at the centre, the
  Button's console in the back-left corner and smaller, the UNDO lever
  where it was, no reserved bays, the inspector shelved, the lit cap.
- **The download budget and the late crew** (§ E6 step 5, § E7): the 2.2 MB
  is what loads before the bench is usable; the page may fetch more by
  itself afterwards under a second cap; who arrives late makes an entrance.
  Pitch is built that way, behind his switch: his look on the bench, where
  he moors and his entrance are still Taylor's to approve.
- **Where the work lives** (the status at the head of this file): Taylor's
  own doing on 2026-11-25.
- **From his review of 2026-11-25.** "I agree with relocating and reducing
  the size of the Do Not Touch Button, removing the reserved areas and
  giving the project crates the central position. I prefer the illuminated
  button cap to the additional lamp." Of the mantel and the keepsakes of
  retired work: he agrees with the direction; "I'd like the objects
  themselves to be interactive rather than limiting interaction to their
  nameplates. I'm not entirely sold on the furniture itself, particularly
  with how it occupies the bench and obstructs the storefront." Of the two
  small stand designs shown (a lifter arm, a lamp): rejected; see the
  direction below.
- **Still open from the review page** (none of it blocks the integration):
  the right-hand end of the bench; the palettes and the paint dial's shape;
  the press's colourway; the tool board, its tools and their list; Pitch's
  look on the bench, his mooring and his name; the marks on the project
  crates; a name for the stand; whether Fetch may stop and nudge things
  left on his tape.

### The direction after P4's integration (Taylor, 2026-11-25): not yet a specification

He asked for these to be thought through before more is built: "I think
we're reaching a point where we can make this considerably more
interesting by reconsidering how all these pieces fit together before we
continue adding more of them." "These are suggestions, not
specifications." "We don't need to build the whole room now. I just want us
to have a compelling vision to work toward, so the work we do now fits
naturally into it." Nothing in this section is approved to build except
where it says so. Concept pictures come to him first.

**1. The stand becomes a workstation: a machine that takes part.**

"The current stand designs leave a lot to be desired. This is the
centerpiece of the workbench, and I think it deserves to be considerably
more than a little wooden platform with a lamp or mechanical arm attached
to it." "What if the stand were an actual workstation that participated in
each demonstration? The crate contains the project-specific components,
while the workstation contains machinery and controls that interact with
them." "Placing a crate on the workstation could itself be a satisfying
mechanical interaction." "It should feel like the centerpiece of the
workshop."

Principles the lead proposed and he took up ("The workstation principles
are excellent, particularly the idea that the controls live on the machine
while the state lives in the loose parts from the crate. I also love the
mechanical sequence you've described for docking and ejecting a crate."):

- One bank of controls, the same for every crate: a dial (choose), a lever
  (run it for real), a hopper (things go in), a chute onto the belt (what
  it makes joins the queue and ships at the dock), lamps, a counter, and an
  eject. A visitor learns the machine once; each crate shows what its
  project is by how the same controls behave.
- Controls live on the machine; state lives in loose parts from the crate.
  The visitor changes the outcome by rearranging real things by hand, and
  the machine runs honestly on whatever it finds. So each demonstration is
  a small real system, not a scripted sequence.
- Docking is a mechanical act (a cradle, clamps, the crate's sides folding
  down, its parts rising into the machine, a drive engaging), and so is
  leaving: an eject control. In a phone's close view a crate cannot be
  dragged off sideways (measured 2026-11-25), so the way out is a control.
- "I'd also consider whether it could have some playful interactions even
  without a crate installed."
- The stand's behaviour is kept under it (set down opens, the press rule,
  the camera waiting for the hand, undo). The pedestal on the bench is a
  placeholder for the machine.

"I'd like to see multiple workstation designs. This is the centerpiece of
the bench, so let's give its design the attention it deserves." Being
sketched (2026-11-25): a lathe (the crate rides a carriage into a chuck); a
proving frame (upright, a crosshead that couples from above); an index
table (round; the table itself is the dial); a fourth of the builder's
own; and power by flat belt from a line shaft on the wall, engaging as the
crate docks. He chooses from the pictures.

**2. Demonstrations are systems to play with.**

"I like the underlying concepts of our demonstrations, but I think they're
currently too shallow. Almost every one of them amounts to pressing a
button and watching an animation." "The distinction I'm trying to make is
between triggering a demonstration and actually playing with a system. I'd
like visitors to be able to experiment and produce different outcomes,
rather than simply watching the same sequence every time." "I don't
necessarily want complicated games with scores, objectives or tutorials."
"I also don't want us to add complexity just for the sake of complexity.
The interactions should remain approachable, discoverable and satisfying."

**The ledger is first, as the proof of the workstation** (agreed). The
others follow once it has been judged. The lead's ideas, each resting on a
sentence `/resume/` already publishes (a toy is a claim, § F3; none has a
row yet):

- *Ledger.* ("wiping allocations from a target month and iteratively
  re-processing transactions — including NSF unwind/rewind logic";
  "dirty-flag async recalc that surfaces errors without runtime validation
  overhead"; "a 3-tier auto-allocation engine".) Tokens are payments; three
  ranks of cups are the tiers; the payments' true order is on a rail the
  visitor cannot scramble. He moves tokens, pulls one out, makes any payment
  bounce; a flag comes up over the month he touched and its lamp reddens a
  moment later. The dial picks a month; the lever wipes it and deals again
  from the rail. Whatever the mess, the right answer comes back, because
  the repair never trusted the cups. Taylor: "I'd love to be able to
  physically manipulate the tokens, introduce inconsistencies myself and
  see how the repair system responds to whatever I've done."
- *t-components.* ("one hex-color prop drives header/footer/button styling
  across the library"; "Debounced inline editing (default 500ms)".) Colour
  chips are loose parts: one carried or thrown at a single machine repaints
  that machine; one in the workstation's slot repaints the bench. His idea:
  the dial chooses and an Apply control applies. The lead's alternative,
  truer to the code: a debounce (spin freely; the bench repaints once the
  hand has been still half a second, and a counter shows one repaint sent,
  not six). The approved appearance still returns on a new visit.
- *Report framework.* (One data method; PDF and Excel rendering, storage
  and queued email inherited.) The data is whatever is put on the plate;
  the press prints a report of that thing, and the inherited outputs follow
  unasked; switches turn each output on or off; envelopes really queue on
  the belt. His thought: "configure what they're reporting on, select
  output formats or otherwise influence what the machine produces."
- *Artificer.* ("a GpuPool with explicit acquire/release semantics";
  "persistent task state in SQLite (WAL mode) so agents can run arbitrarily
  long".) The visitor is the workload: jobs go in the hopper, a few
  furnaces are the GPUs, a job takes one, runs long and gives it back, the
  rest wait; a job pulled out mid-run frees its furnace and, put back,
  resumes from its tape. He liked this one "particularly". Before it is
  designed further the lead needs from him what he finds most interesting
  in the real project and how its pool behaves when starved.
- While a crate is docked, only its parts and the workstation's controls
  take a press.

**3. The bench becomes one area of a workshop.**

"I've also been wondering whether we're naturally evolving from making a
workbench to making an entire workshop, with the workbench being the
central part of it. The bench is already becoming crowded." "Perhaps the
trophy display belongs in an actual cabinet elsewhere in the room. Perhaps
Pitch has an elevated docking station and flies across the room to retrieve
crates from shelves. Perhaps some of our future machinery and minigames
belong in entirely different areas." "I'm not proposing that we scrap our
current work or immediately begin building an entire room."

- **His creative direction brief, "The Workshop — Creative Direction"
  (2026-11-25).** A page he wrote for whoever designs the room:
  `Workshop_Creative_Direction_fixed.html` in the working copy's root. It
  is his file and is not committed (it embeds reference frames from other
  people's films, and this repository is public). "The creative retreat. A
  place to build serious things, collect the things that matter, and play.
  One coherent room, three distinct moods." "A studio, not an enlarged
  tabletop." The three moods: *the professional bench* ("Keep the
  established teal enamel, brass, timber, signage and precise mechanical
  interactions. Bright task lighting and legible controls. The new
  workstation is the centerpiece, not a decorative pedestal."); *the hobby
  corner* ("Amber pools of light, blue shadows, grain, imperfect surfaces
  and belongings that feel used … Not a résumé display: experiments and
  amusement are enough. Do not infer hobbies from the reference's guitar or
  car."); *the room around them* ("expansive glazing, layered mountain
  silhouettes, timber, globe lights, plants and warm refuge against a cool
  rainy landscape. Let architecture and negative space unify the different
  zones … The room should be worth looking at even when nothing is being
  clicked."). His spatial idea, "Illustrative concept only": "a
  mountain-side creative studio with a solid service wall for the bench
  and a glass corner for quiet personal space. Keep an open central floor
  so the composition breathes"; a working wall (bench, crate storage,
  Pitch's dock), a personal nook, and a quiet perimeter (the
  retired-project cabinet, plants, an optional stove). "The bench is an
  entire destination, not a tiny distant model to operate from the
  overview." "This is a direction brief, not an implementation
  authorization … Before building the room, explore alternatives and
  challenge the proposal." "Recommend a small visual mock and measurable
  proof before committing to a large room build." "Success: the overview
  is beautiful in its own right, the workbench remains immediately
  recognizable, and the hobby corner feels like someone's actual
  belongings rather than a curated exhibit." The rule on personal things
  (§ 3, § J) still binds the hobby corner: only what he has named may be
  drawn. Named so far: a piano, a bass guitar, a pickleball and paddle,
  golf clubs, skis, a 2019 Mazda3 hatchback and boxing gloves (2026-11-19);
  and, asked about this brief, "books and camera gear are confirmed
  hobbies. I forgot to mention them initially" (2026-11-25). Nothing is
  known beyond those words (no titles, no make of camera).
- **Views.** "I imagine the workbench being a fixed view. There should be a
  fixed view of the whole room, then each area of the room has a fixed
  view, and navigation buttons to navigate around them." "Visitors should
  be able to navigate directly between areas, with the room overview also
  being accessible whenever they want." So: a tree of fixed views (room,
  area, the close view of a docked crate) with one way back; direct links
  between areas; no walking and no orbiting. The lead's additions, not yet
  ruled on: every view has an address, so today's anchors keep working and
  the browser's Back steps back; the buttons are both signs in the world
  and controls in the strip; on a phone an area that does not fit one
  screen has a few fixed stops that a swipe snaps between.
- **Composition.** "we don't necessarily need to restrict the room's layout
  around the existing bench camera. I'd like each area to be composed
  independently while still feeling like part of a coherent physical
  space."
- **The opening is not decided.** "I'm also not entirely settled on whether
  we should open on the bench or the room. I'd like to see what the room
  looks like before deciding. A beautiful room overview followed by a
  camera movement toward the bench could make for a great introduction,
  provided we don't compromise the initial loading experience." The lead's
  proposal for doing it at no cost to loading: take the overview from the
  bench camera's own position with a wider lens, so that the move is
  exactly a zoom on a still picture and the wait for the bench is the
  opening shot. It spends first-paint bytes (196.7 of 200 KB are used), and
  it fixes the overview's angle; a freer overview needs a real camera move.
- **Alive, without simulating everything.** "I want the workshop to feel
  alive and persistent. However, that doesn't necessarily require
  continuous full-fidelity simulation of areas the visitor isn't looking
  at. I'd like us to distinguish between maintaining world state and
  actively simulating everything." The lead's proposal: loose things that
  can be thrown stay on the bench, the one place with free physics; every
  machine in another area is state plus a clock (it can say what it looks
  like after any time without having been stepped); the bench's own cost of
  stepping unseen is measured before choosing between that and a catch-up
  on return.
- **Performance, said plainly.** A larger place is not faster. The bench
  alone uses about 142 of 180 draw calls and leaves under 2 ms of a frame
  at laptop size. Areas do not speed anything up; they let more be added
  without slowing down, if one area at a time is drawn at full detail and
  simulated, the overview and the travel between areas use the pieces' low
  detail, and each area loads after the bench is usable (§ E6 step 5 is the
  mechanism) behind a still picture of its own. Each area needs light of
  its own (one extra live light cost about 0.4 ms in a test), and the move
  between two areas is the worst frame. To be measured on a mock before it
  is promised.
- **What survives.** The bench as built is the first area, unchanged, and
  the crew stay on it. The change is structural: named areas, each with its
  own camera framing, budget and load.
- **Decided now, so that today's work fits:** nothing new stands on the
  bench top; a new thing gets an area.
- "For the latter, I'd prefer some broader room concepts rather than just a
  mock of the wall cabinet. Let's establish what this workshop could
  eventually become before deciding where every individual addition
  belongs." Being sketched (2026-11-25), three compositions of the studio
  his brief describes, as lit block-outs with the real bench in each: his
  own (the corner cutaway: service wall, glass wall, the nook on the open
  floor) and two alternatives that challenge it. Each finds places for the crate store, Pitch's dock, the cabinet
  of keepsakes, shipped work, the arrivals of the table above, and the
  things of his own he has named (nothing else personal).

**4. His response to the first sketches (2026-11-25, the same evening).**

Four workstation designs and three compositions of the room were put to
him (the review page, sheets 9 and 10; § "what the sketches found" is in
the handover notes). His rulings and requests:

- **The workstation is a hybrid, to be seen whole before it is settled.**
  "I like the direction of combining the lathe's mechanical identity, the
  index table's iris docking mechanism and the sorting table's tilted
  interactive surface. I'd like to see that hybrid as a complete machine
  before settling on its design. It should feel like a coherent piece of
  machinery in its own right rather than simply three designs combined."
- **The way to the belt is the tube.** "I also prefer the visible brass
  tube over Fetch's lane. Watching things travel through the workshop is
  part of the fun."
- **The ledger first**, on that workstation: "I'm happy with Ledger being
  the first playable demonstration we develop against this workstation."
- **The room: another round, about architecture.** "I'd like another round
  of exploration that focuses more on the room as a beautiful piece of
  architecture. Think less about arranging our existing objects and more
  about designing a place someone would genuinely want to inhabit." "the
  current compositions capture the contents of our proposed room better
  than they capture the atmosphere of the reference. I'd like to see more
  warmth, intimacy, architectural depth, natural materials and a stronger
  relationship with the landscape outside. The hobby corner should
  eventually feel lived in rather than like a display of hobby-related
  objects." "The workbench's established aesthetic should remain, but the
  architecture surrounding it has considerable creative freedom."
- **His favourite of the three is the double-height studio**, with
  variations to come: "I really like the architectural possibilities
  introduced by the mezzanine and the verticality of the space." "My
  biggest criticism of the current design is the completely flat,
  windowless back wall, with nearly all the glazing concentrated on the
  right side. I'd like the architecture to have more character and a
  stronger relationship with the outside environment. Feel free to explore
  different window arrangements, rooflines, structural features, materials
  and exterior landscapes. I'm interested in seeing different
  interpretations of the setting, not just different arrangements of the
  furniture."
- **The overview is not settled as a still picture.** "I'm not ready to
  conclude that the room overview must be a still picture. I'd like us to
  explore baked lighting, simplified geometry, independent scene activation
  and other optimizations before settling on that approach. A hybrid of
  pre-rendered and live elements may ultimately be appropriate. What
  matters is that we preserve the feeling of a living, coherent environment
  without compromising usability. **I'm happy to authorize a technical
  proof of concept to investigate this.**"
- **The world may grow past the first room.** "the first room should not
  necessarily represent the eventual boundaries of the project. … I'm not
  asking for additional rooms or areas now, but I'd like the architecture
  to accommodate them naturally in the future. Let's limit the scope of the
  release, not the potential scope of the world."
- **A companion for the hobby corner, for the longer term.** "As a kid, I
  played a mobile game called Talking Tom … a little animated 3D character
  that responded to you tapping on him and interacting with objects around
  his room. I think something inspired by that interaction model could be
  wonderful in the hobby corner. Imagine a cute little low-poly character
  that inhabits the space, reacts to the visitor and interacts with the
  personal objects around it. Unlike Fetch, Patch and Pitch, this character
  wouldn't necessarily have a professional or functional responsibility."
  "There doesn't need to be an objective or a conventional game." "I'm not
  proposing that we build this character now, nor have I decided what it
  should look like. I just think it's an exciting direction for the hobby
  corner and worth considering when designing the space." The lead's notes
  on it: take the interaction model, not that game's character; the crew's
  rule holds for it (never hurt, at most put out); the same principle as
  the demonstrations (reactions that depend on what the visitor and the
  objects have done, not one animation per tap); the nook needs a clear
  patch of floor and perches at several heights in its fixed view; nothing
  it does may claim more about Taylor than that these are his hobbies.
- "Let's continue developing the workstation and Ledger while exploring the
  architectural identity and technical feasibility of the larger workshop."
  "Our immediate scope and existing priorities remain unchanged."

So the next three pieces of work, each his to judge from pictures or
numbers before anything is built into the bench: (a) the hybrid
workstation as one complete machine, with the tube and with the ledger
laid out on it, at laptop and phone size; (b) a second round of room
architecture, variations of the double-height studio with character in its
walls, roof and setting; (c) the technical proof of concept: can the whole
room be shown live, or part live and part pre-rendered, inside the frame
budget, with areas that wake and sleep independently and room for more
areas later.

**5. The hybrid drawn whole, and his response (2026-11-26 and 30).**

The hybrid was drawn as one machine (a sketch on a branch of its own; the
review page, sheet 11): a slant-bed lathe whose chuck is the iris, facing
up in the headstock; whose tilted bed carries the ledger's cups; whose
lead screw carries the payments in their order; and from whose tailstock
the brass tube rises over Fetch's lane. What it found: today's crate docks
in the iris as it is, so the crate with hinged walls is not needed; between
the UNDO lever and the lane's jog there are 2.1 units, too few for a
headstock that takes the large crate, so the machine stands behind the
lane's back run; a phone needs two steps, the machine and then the bed.

His response (2026-11-30): "It kinda looks like the new machine is built
specifically for the ledger crate/minigame. Would it work with the other
minigames? We had decided that the machine should have common controls on
it, but when you place the crate into it, anything that makes the crate
unique comes out of the crate." He was right, and the drawing had broken
the principle of part 1 (controls on the machine, state in the crate's
parts): with no crate docked, its bed already carried the ledger's cups,
pins, flags and lamps. "yes, let's brief a new pass to try redesigning the
machine again."

So the next drawing, a sketch again and his to judge (the lead's proposal,
which he took up):

- The machine is the same for every crate: the chuck, the funnel, the
  screw (the order things go in), the carriage with its handwheel (choose)
  and its lever (run), a counter and a lamp, eject, the tube. Its bed is
  bare.
- Whatever makes a crate that crate arrives inside it and comes out of it
  onto the bed: its fixture, as a machine shop's general machine takes each
  job's own tooling. The machine draws it out and puts it back.
- It is shown empty, with the ledger's fixture, and with a second crate's
  fixture on the same machine.

**6. One machine for every crate, three buildings, the proof; and his
response: three states of mind, every view a painting (2026-11-30).**

What was put to him that day (the review page, sheets 12 to 14):

- *The workstation drawn again* (sheet 12): the machine general, the crate
  particular. A lathe with two bare ways for a bed; each crate brings a
  fixture, a short train of folding trays that the carriage draws out of
  the headstock; the crate's own card stands in a brass frame. Drawn empty,
  with the ledger's fixture and with the report framework's, and as a fit
  check in plain shapes for t-components and Artificer.
- *The room as architecture* (sheet 13): three double-height studios drawn
  from inside, each in its own setting: a glazed gable over a lake in rain,
  a north-light workshop in snow at blue hour, a stepped hillside house
  above aspens.
- *The live-room proof* (sheet 14): on this laptop's card the whole room
  can be alive at once if every area but the one in use is drawn from a
  picture of itself, redrawn in turn. Then the bench's own view costs what
  the bench costs alone (15.4 ms against 15.2, in performance mode; the
  lead's own run agreed within 0.2 ms), and a further area adds about half
  a millisecond to the overview. Taken from it, as engineering: the area in
  use live; every other area a cached picture; the room's light baked; a
  dissolve between views; each area a module that loads after the bench is
  usable.

His response, in his words:

- **The workstation.** "I like how the workstation is evolving into a
  proper machine with a shared set of controls and interchangeable project
  fixtures. It feels much more purposeful than the original crate stand.
  I'd still encourage some experimentation with its silhouette and
  mechanical identity. This is the centerpiece of the workbench, and I'd
  love for it to be recognizable and memorable in its own right."
- **The art direction of what is outside.** "I think we could be
  considerably more ambitious with the art direction itself. Right now, the
  mountains, trees and other exterior elements are fairly primitive … I'd
  like us to explore more than simply refining the existing low-poly
  geometry." "Watercolor, painterly illustrations, retro graphics, graphic
  poster art, dreamlike colors and mixed-media approaches are all on the
  table. I'm interested in experimenting with fundamentally different ways
  of presenting the environment, not just different landscapes. The
  exterior doesn't necessarily need to use the same rendering techniques as
  the interior. Layered illustrations, custom textures, stylized geometry,
  atmospheric effects or some combination of these could produce something
  beautiful." "Don't feel constrained by conventional 3D environment
  design." (He meant to attach references; none had reached the lead when
  this was written.)
- **Three areas, three states of mind.** *The Workbench: engineering.* "The
  workbench retains its established aesthetic and identity … It's about
  logic, problem-solving, building systems and the satisfaction of making
  things work. It remains our primary focus for developing meaningful
  interactions and demonstrating my professional capabilities." *The Vibe
  Corner: creative expression* (the hobby corner's name from now on). "This
  is also a productive space, but in a fundamentally different way.
  Building an engineering system and writing a song are both productive
  activities." "It's where the environment becomes more experimental,
  eclectic, imperfect and personal. Music, creative equipment, real-world
  hobby objects and eventually our little interactive companion could
  belong here. The Doniboy video remains the aesthetic reference for this
  area." *The Relaxation Area: contentment* (new). "This could contain a
  hammock, rocking chair, comfortable sofa or even a little bed. Perhaps
  there are some books, a game controller, a television, a laptop, a
  blanket or other personal belongings. Unlike the other two areas, this
  space doesn't need to feel productive at all. It's somewhere you go
  simply because it's pleasant to be there." "I think this area should have
  the strongest relationship with the outside environment … in the
  relaxation area, the scenery itself should be one of the primary subjects
  of the composition. I'd like this view to be particularly beautiful and
  tranquil." "The satisfaction of making something work. The satisfaction
  of expressing yourself. The satisfaction of simply being somewhere."
- **Every view is a painting.** "From the wide, zoomed-out room view, we
  should be able to see most of these areas and understand their physical
  relationship to one another. However, when we navigate into an individual
  area, it should occupy the screen and become its own deliberately
  composed scene. I don't want the individual views to simply feel like
  closer camera angles of the room overview. Each should have its own
  visual identity, composition, focal points, lighting and atmosphere."
  "A good test might be whether a screenshot of any of these views, without
  the navigation controls, could make a desirable desktop wallpaper." "I'd
  like us to design the architecture and the individual camera views
  together, rather than designing the room first and finding suitable
  camera angles afterward. Ultimately, every view should double as a toy
  and as a painting."
- **Scope.** "I'm not asking us to develop the functionality of all these
  areas simultaneously. The workbench remains our primary functional
  development priority. For now, the Vibe Corner and relaxation area simply
  need to exist. They can be beautifully composed, furnished and atmospheric
  even if their objects aren't interactive yet." "I don't want our
  expanding creative vision to prevent us from completing and releasing
  what we already have." "We're limiting the scope of the release, not the
  potential scope of the world."
- **What he asked to see next,** as the lead's independent creative input,
  "before we bring in additional generated concept art": "more ambitious
  and contrasting artistic treatments of the exterior environment";
  "architectural concepts that accommodate these distinct areas within one
  coherent space"; "deliberately composed individual views of each area,
  alongside the overall room view"; "how lighting, materials, scenery and
  composition can give each area its own emotional identity"; and "how we
  can achieve the desired visual quality without compromising performance
  or unnecessarily expanding our immediate development scope".

A reference picture followed the same day (machine-generated, his file,
kept out of the repository: `shots/refs/`): a window at night in rain onto
a richly painted landscape, a moon, a high peak, violet ranges in mist, a
lake, a river, dark pines; inside, a sill with a lit lantern, books and a
blanket. "It mostly works … My only note is that any light that exists
should have a visible source. However the image does a good job
illustrating a desireable environment." So, as a rule for every view from
now on: **every light has a visible source.** The lead had told the
builders to leave out its steaming mug, a drink being a claim about him.
His answer, which adds to what may be drawn as his (source: Taylor, in
conversation, 2026-11-30): "the mug can stay. I love coffee and hot
chocolate. I also never mentioned what books you could include. I love
Bernard Cornwell. The Sharpe series, the Saxxon Chronicles, I have read
almost all of it. Just something to know. So you can have the official
claims about me". (The series' published name is to be checked before a
spine or a sentence carries it; no particular title is claimed as read;
no cover art is drawn.)

The things he named for the relaxation area with "perhaps" (a hammock, a
rocking chair, a sofa, a little bed, a game controller, a television, a
laptop, a blanket) may be drawn there on those words; nothing is known
about them beyond the words.

**7. The workstation in the simulation; the three areas and the outside
drawn (2026-11-30, later).** Three pieces of work, none of them yet
answered by Taylor.

*The workstation exists in the simulation, and is not drawn.* Behind a
scene switch, `withWorkstation(scene)` in `sim/scenes/bench.ts`, which is
off: with it off the bench is as it was, and with it on the opening stand
moves to its other place. It was built to a written plan by a builder,
failed once on an independent review, was fixed and passed on the second
read (the lead's notes hold the plan, the briefs and both reviews).

- The machine (`sim/machines/workstation.ts`) is the same for every crate.
  A project crate that has a fixture, set down in its chuck by the visitor,
  is docked under that placing. A handwheel moves a carriage along the
  bed; a lever runs the docked crate's fixture at the carriage's place, as
  work under that pull; eject cancels any run and sets the crate down in
  front, shut; a funnel offers a loose part to the fixture and gives back
  what it does not take. A refusal says what it wanted with a slip (§ B1
  law 2).
- The seam (`sim/machines/shared/fixture.ts`) is the one interface between
  the machine and a crate's fixture. A second fixture is a new file, one
  line in the scene and its view in `types.ts`; the workstation is not
  edited. **When a second crate gets a fixture, the chuck needs its
  "newest placing only" guard back** (its comment says why and how to
  prove it).
- The ledger's fixture (`ledger-fixture.ts`; pure rules in
  `shared/ledger-rail.ts`): nine payments as loose tokens, each with a
  fixed place in the true order and a tier; twelve cups, four months in
  three rows, and a cup for bounced payments. A hand may take any token,
  set it in any empty cup, set it in the bounced cup (that payment is then
  bounced), feed it back through the funnel, or leave it on the bench. The
  lever repairs from the carriage's month to the last: each month in turn
  is cleared and dealt again from the true order, a beat a token; bounced
  payments go to their cup. One pull of UNDO takes a whole repair back.
  Whatever was done to the board, a repair from month one with every token
  on the machine leaves it right (held as a property over 300 random
  sessions). It conjures nothing: a token that is not on the machine is
  not dealt. No token is lost for good: the belt and the chute bring one
  back to the bench, the crew take only crates, and an ejected crate
  gathers its tokens, those still out as soon as they come to rest.
- A month's flag ("being checked") is not saved state. It is a short timer
  that any change to the month restarts, an undo's included. The plan first
  made it a durable field, and an undo could then bring it back up for
  good; the review found that.
- **What it claims, and what is not yet confirmed** (§ F3). The published
  sentences are: an allocation engine in three tiers (the additional-rent
  pool, then designated credits, then general payments) with
  bounced-payment reversal; a one-click repair that clears the allocations
  of a target month and re-processes its transactions in order, month by
  month. The repair's order follows the second. The tiers are an open
  question for Taylor: as built each tier is a row of cups of its own (a
  payment only ever pays its own row, oldest month first); the board he
  approved on 2026-11-21 had one line of charges and the tiers were the
  order payments were dealt in. Which is nearer the real system is his to
  say, and the fixture's layout follows from it.
- Its eleven names and slips are in `src/content/world.json` marked
  provisional: the words are his to write.
- Not done: any picture of it (its look waits for his answers on the
  machine); the ejected crate's tokens flying home, which the picture must
  show or they will seem to vanish; saving it across a reload (nothing of
  it is saved, as with every loose part, § E10).

*The three areas, each composed as a picture, in two buildings* (review
sheet 16; sketches on a builder's branch, nothing merged). α, the sunroom:
the Vibe Corner a timber attic with a round window, the Relaxation Area a
glass bay with a hammock. β, the hearth and the porch: the Vibe Corner an
alcove by an open fire, the Relaxation Area a covered porch beyond doors
that fold open, with a rocking chair. The lead's picks, put to him: β's
building and porch, with α's attic as the Vibe Corner (a fire is the
Relaxation Area's ground; the Vibe Corner is where something is made), and
the room view taken from inside, from the attic's rail. Not right yet: the
two room views (neither holds the Vibe Corner, because the camera stands
in it) and the land outside, still a placeholder.

*What is outside the glass, as a painting* (review sheet 17; a study on a
builder's branch, nothing merged). One view of a lake made seven ways in
code, as flat layers standing one behind another that drift a little as
the view moves, with weather over them: screen print, watercolour,
gouache, a sixteen-colour screen, dream colour, cut paper and a painted
night. Every light has its source in the picture. The lead's position, put
to him: the world outside is cut paper, a shadow box, because it is one
more made thing, held up in all three weathers tried, and makes its
weather of the same stuff; keep what the night study found (mist between
the ranges, the moon's path on the water, one lit window across the lake,
drops on the glass) and make it in paper; one medium for the whole world.
Watercolour and dream colour failed his wallpaper test.

**8. His decisions on sheets 15 to 17, and the geography of the world
(Taylor, 2026-11-30, afternoon; his words).**

*The workstation.* "I agree with the Wheel silhouette. I think we're ready
to move forward with refining that machine and developing Ledger against
it."

*The room.* "I prefer the enclosed glass relaxation area over the open
porch. The feeling of being warm and sheltered while looking out at the
landscape is important to me." "I'd also consider the hearth/fireplace an
important architectural feature of this area, not merely optional
furniture." (So the Relaxation Area is glass, enclosed, with the hearth in
it. The lead reads from this that the Vibe Corner is the attic with the
round window, the hearth alcove being gone; he has not said so himself.)

*The outside world.* "I've realized that we've been treating the landscape
and its artistic presentation as one decision, when they could be largely
independent. What I care most about establishing is the actual geography
of our world."

"I want the workshop to genuinely feel like it's situated up on a
mountain. Looking out from the relaxation area, we should have an elevated
view overlooking a winding stream or river leading down into a beautiful
lake, surrounded by pine forests and distant mountains."

"However, I want the mountain to feel like an escape, not a prison.
Imagine looking out of a different window and seeing a small town further
down the mountain, with a gondola connecting our retreat to the town
below."

"I love the idea that the workshop exists within a larger world, even if
we can't explore that world yet. The town and gondola can simply be
scenery for now. I'm not asking us to build a town or a transportation
system. What I'd like us to establish is a coherent geography that exists
beyond the boundaries of the room. Different windows should offer
different perspectives on that same world."

*Geography versus artistic presentation.* "The geography should remain
consistent, but I don't necessarily see our choice of time of day, weather
or artistic medium as permanent. Eventually, it could be fun to let
visitors change the time of day, weather or even artistic treatment of the
landscape. A clock, slider or dial might allow them to experiment with
different presentations of the same world. I'm not asking us to implement
these features now. I simply think this distinction could inform how we
approach the environment."

"We still need to select an excellent default artistic treatment for the
initial release, and I'd like to continue experimenting with that. But I
don't want the choice between gouache, painted night, cut paper or other
mediums to unnecessarily define the limits of the world. The landscape
itself is more important."

*Scope.* "Our immediate priorities haven't changed. The workbench remains
our functional development focus. The other areas simply need to exist and
look beautiful. Please don't interpret the town, gondola, weather controls
or artistic customization as new implementation requirements. These are
creative direction and possible future opportunities."

What follows from it, as the lead put it back to him the same afternoon (a
proposal, not his words): the world is kept as three separate things. The
**geography** is one map, the reference every view is checked against: the
workshop on a shoulder of the mountain, the stream's course down to the
lake, the forest, the far ranges, the town on a lower shelf, the gondola's
line. A **view** is what one window sees of that map, composed as a
picture; landmarks are never moved to suit a picture, near things (a tree,
a bough) are the painter's. A **presentation** (medium, hour, weather) is
how a view is drawn, and can change without the world changing. Nothing of
a town, a gondola system, a clock or a dial is built.

**9. The world drawn as one map, and his response: a canyon (Taylor,
2026-11-30, about four in the afternoon; his words).**

The world was drawn as one map with each window's view worked out from it
(review sheet 18; a study on a builder's branch, nothing merged): the
workshop on an open shoulder of a mountain, a stream winding east down to a
lake 520 m below, a chain of mountains beyond, a town a kilometre to the
west and a gondola down to it; the Relaxation Area's glass taken to the
floor; gouache at dusk and cut paper in the morning.

"Sheet 18 is excellent. I'm really happy with the progress, particularly
the decision to establish one coherent geography and derive each window's
view from it. Separating the geography from the artistic medium, weather
and time of day is exactly the direction I wanted." "I also really like
the enclosed relaxation area with the hearth, the round window in the Vibe
Corner and the new room overview from the loft. I agree with the
shortcomings you've identified and the refinements you're already
pursuing." (So the Vibe Corner in the attic with the round window, and the
room view from the loft's rail, are his now.)

"My main piece of feedback is about the geography itself. **I'd like the
workshop to be situated within a mountain canyon rather than on an open
mountain shoulder.**" He attached a rough drawing, which did not reach the
lead, and asked that the original room reference be looked at again, "how
the surrounding mountains frame the landscape".

"The higher we place the workshop above the lake, the more disconnected we
begin to feel from the landscape below. But I also think that an open
mountainside can make us feel somewhat exposed. A canyon could give us the
best of both worlds. Imagine the workshop nestled into a shelf along one
side of a broad mountain canyon. We are surrounded by mountains, cliffs and
pine forests, while still overlooking a river that leads into a beautiful
lake, with distant mountain ranges beyond."

"We don't necessarily need to be extraordinarily high above the lake. The
surrounding terrain, nearby cliffs and overlapping mountain faces can
communicate scale, depth and elevation without sacrificing our connection
to the landscape."

"I'd also like the town to be situated across the canyon from us,
potentially at a lower elevation, with the gondola spanning the canyon to
connect us to it. I think this would make the relationship between the
workshop, the town and the gondola much more visually interesting and
immediately understandable."

"I don't envision a narrow, oppressive canyon. There should still be
plenty of sky, expansive views and distant scenery. The goal is to feel
simultaneously sheltered and surrounded by something enormous." "**I want
the workshop to feel embedded in the mountain, rather than merely placed on
top of it.**"

"Also, while I really appreciate the geographical consistency you've
established, don't let strict physical realism get in the way of creating
beautiful compositions. We're creating an artistic world, and I'm perfectly
happy with some geographical or perspectival trickery if it produces a more
compelling experience. The world should feel coherent, but it doesn't need
to withstand a geographical survey."

"I'd like to see how you interpret this idea. Feel free to experiment with
the canyon's shape, elevation, orientation, the placement of the lake and
town, and the relationship between the different window views." "I don't
think we need to fundamentally reconsider the direction we're taking. This
is a refinement of a foundation I already really like." "Our immediate
development scope remains unchanged. Let's establish a beautiful world
around the workshop without feeling obligated to make that world explorable
or functional yet."

So the rule of part 8 is loosened on his word: the map stays the shared
base that keeps the views one world, and a view may depart from it for the
picture's sake.

**10. The ledger played, the machine's place, and the trough (Taylor,
2026-11-30, late afternoon; his words).**

*He played the ledger's prototype* (plan L2, a development page; nothing
merged): "the game has made good progress. It definitely needs some
improvements though. The coins are extremely easy to lose and drop where
they can't be recovered." "As for the game, we need a solution for how
easily the tokens are lost." Of the machine: "the left hand part where you
set the box could be shorter and a bit narrower, as well as the wheel which
could also be smaller. My problem with it is it covers up the switch board
a bit. It can still cover it up, a little, but let's just make it a bit
less severe." (The lead's answer, in work as plan L3: a token that comes to
rest anywhere off the machine flies home to the rail; every let-go shows
its destination first, decided by one rule shared by the catch and the
ghost; tap, then tap; the camera moves in on docking; the headstock lower
and narrower, the wheel smaller and lower.)

*Where the machine stands.* Fetch often stood in front of the trays. His
idea: "what if we brought the machine up to hug the conveyor and Fetch
went behind the machine when doing his route? if not that, then one stupid
but maybe clever solution would be to literally just make fetch 'limbo'
when walking in front of the machine while the user is using it, or just
change his route while the user uses the machine". Measured and drawn to
scale (review sheet 19), it fits. His decision: "I agree with the proposed
workstation placement against the conveyor, with Fetch passing behind it.
Feel free to experiment with the phone's placement and show me how
everything fits in the updated opening view." So, on his word: the
workstation stands against the belt; Fetch's tape, the phone and the stack
may move for it; the opening view with it there goes to him before it is
built into the simulation's defaults. (The limbo is kept as a joke for
later.)

*The canyon.* Three shapes were put to him (review sheet 20). "I agree
that the trough with the lake brought closer is the strongest direction. I
think it captures the sense of scale, enclosure and elevation I was trying
to communicate." "I also really like the idea of a stream descending past
the workshop itself, and the gondola view through the round window is
particularly promising." "I think we're getting close to having the
geography settled. I'm happy to move forward with the trough rather than
continue exploring fundamentally different canyon shapes."

"My main concern with the current landscape screenshots is how dark the
surroundings are … I don't want to lose the moody atmosphere, but I want to
be able to appreciate the scenery. I'd like to see more tonal and
atmospheric separation between the nearby cliffs, forests, opposite canyon
wall and distant mountain ranges. The canyon walls themselves could also
have more interesting geological features, textures and irregularities."
"Let's focus on bringing this landscape to life and making the compositions
beautiful. Feel free to experiment with lighting, colors and artistic
techniques to accomplish that."

So the geography is the trough: a long glacial canyon, the workshop on a
shelf of one wall, the river winding along the floor to a lake about three
kilometres down it, the far ranges beyond, the town across the canyon and
lower, the gondola spanning it, a stream falling past the building. What
is left is the painting of it.

**11. The workstation drawn and playable in development (2026-11-30,
evening; plans L2 and L3, merged).**

- **Where.** On a development server, `/dev/bench/?work=1` (and `/?work=1`,
  which has the controls list). The switch is inside `import.meta.env.DEV`:
  a build, even one with the development pages on, shows the plain bench,
  so the prototype cannot be reached through the public funnel. The views
  are in `view/workstation/` and the kit pieces in
  `view/kit/pieces/workstation/`, fetched by a development-only import, so
  none of it is in the shipped page; one station registration of 126 bytes
  is, and it makes nothing on the shipped scene.
- **What can be done.** A crate with a fixture set into the chuck is
  docked and stands proud of it, its stencil in sight; its trays are drawn
  out along the bed and its tokens come out; the first deal plays a token
  at a time and one payment bounces. The handwheel moves the carriage, the
  lever repairs from that month a token at a time, UNDO takes each action
  back in sight, eject folds it all away. Docking asks the page to look at
  the trays, and ejecting to look back.
- **No token can be lost** (his first note after playing). While the crate
  is docked, a token that comes to rest anywhere that is not a cup, the
  bounced cup or the rail flies home to its place on the rail a moment
  later; with the crate away it goes into the crate. One writer does both
  (`goHome` in `ledger-fixture.ts`), charged to whatever wrote the token's
  place while that is on the stack, else the system. So L8 is narrowed:
  only a token in a hand is "not on the machine".
- **Every let-go has a destination, shown first.** One pure rule
  (`destination` in `shared/ledger-rail.ts`) says where a held token would
  go: over a tray, that tray's nearest empty cup; over the bounced tray,
  the bounced cup; otherwise home. The catch uses it at the moment of
  release and the ghost coin draws it, and tests hold the two together from
  both sides. A token let go over a full tray goes home.
- **Tap, then tap.** Each cup is a mouth of the scene that takes only its
  own fixture's tokens (`only` on a mouth: the keyboard offers it to nothing
  else, and it is no obstacle to Fetch).
- **The machine is smaller** (his second note): the headstock 1.24 by 1.28
  and 1.35 tall, the wheel's radius 0.5. From the opening view it covers
  none of the switchboard's jacks, cords or labels.
- **A guard removed, on purpose.** The catch once refused all but the
  visitor's newest action, after a soak put two tokens in one cup. The
  catch now runs only in the step after a hand lets go, inside the
  release's window, which is the newest action's (§ E5 D2), and a token
  lying still is never caught; nothing could reach that half or prove it,
  so it is gone, with a comment saying what would bring it back. The note
  of part 7 still stands: the chuck needs its own such guard when a second
  crate gets a fixture.
- **How it was checked.** Two independent reviews, each "pass with fixes",
  the fixes done: the shipped build compared byte for byte; the ghost
  against the catch over hundreds of points; about 1,500 releases each
  followed in the same step by an undo, the lever, eject, reset or the
  Button, with no token lost and no cup holding two.
- **Open.** Fetch stood in front of the trays (answered by plan L4: part
  12). The words: the eleven
  provisional names and slips, and fifteen destinations the keyboard list
  calls "Workstation 1" to "Workstation 15". The tiers question (§ F3). A
  slip pops at the Button's card stick, far from the machine. A wrong cup
  is not marked, only its month. Docked, the bench drew 194 calls a frame
  against a figure of 180 when last counted. In a browser, the Button's
  rung in the middle of a deal and "undo that" by text are not tested.

**12. The workstation against the belt, built (2026-12-01; plan L4,
merged; development only).**

- **His word.** "I agree with the proposed workstation placement against
  the conveyor, with Fetch passing behind it. Feel free to experiment with
  the phone's placement and show me how everything fits in the updated
  opening view." (2026-11-30.)
- **What `withWorkstation(scene)` now gives** (still off; `?work=1` on a
  development server). The machine 3.13 toward the visitor, its base's
  front 0.02 behind the belt's far rail. Fetch's tape from the pad back
  along the machine's left end, along behind it at z 1.23, and round to the
  platen's tray: he never passes between the machine and the visitor. No
  opening stand: a crate opens by docking. The phone behind his tape by the
  platen's left foot, at (1.95, -0.15): seen whole over the machine, and in
  the close view it stands behind the trays reading its line. The stack
  behind the bed at (0.3, 0.18).
- **The bench is built from one value of places** (`BenchPlaces`): the
  default bench's is `AT` and comes out value for value as before (a test
  holds it to a recording taken from `main`); the workstation's is
  `workPlaces()`. Every unit that reads a place reads that value.
- **Eject hands the crate back.** The machine's front is the belt, so
  nothing is set down there. An ejected crate comes up the well and stands
  on the collar, where it waits for the hand. A crate docks only by a
  visitor's placing of that crate: never by the eject's own rest, an undo's
  or a reset's restore, the crew or the system. A crate the chuck does not
  take stays where it was put, with its slip. A second crate let go on an
  occupied chuck, and what the funnel does not take, are set down on the
  open bench right of the machine, at (3.15, 2.0).
- **Three values are each one line:** the UNDO lever 0.28 back in this
  scene only (`UNDO_BACK`; without it Fetch cannot pass: the gap is 1.11 and
  he needs 1.38; his yes is in part 13), the phone's place (`PHONE`; by the
  platen, but not the place on sheet 21, which is beyond his reach from the
  tape as built), the stack's place (`STACK`).
- **Known, and held by tests so a fix is seen.** (1) Made to take from the
  stack, Fetch dragged the ledger's crate off it with the crate in his
  hands; on the default bench the same sweep happened when he carried a
  crate back to the stack, after a visitor had moved the pad's spare crate
  once. Cured the same day by plan L5 (part 15). (2) A crate let go over the collar while
  the visitor's next action begins before it rests is not docked: it waits,
  silently, and a hand docks it by setting it there again (§ E5 D2 hands
  the rest to the newer action). (3) With the pad emptied by a visitor and
  Fetch dry, Revert's heal sends a crate waiting on the collar home by the
  chute after about 77 seconds still; with the pad untouched nobody moves
  it. Whether a waiting crate should be tidied away is Taylor's to say.
- **Seen in the pictures and not yet right.** At phone width the opening
  view cuts the headstock at the frame's left edge. Fetch at the belt's
  feed stands in front of part of the UNDO plate, and he hides the phone
  while he taps it. The ledger's crate is the lower one of the stack, and
  taking it tosses the upper one to the back. Crates riding the belt pass
  in front of the apron's handwheel and lever. A second crate set aside
  jumps to its place with no flight drawn.

**13. His decisions of 2026-12-01 (late morning), after sheets 20 and 21.**
His words:

- **The machine at the belt.** "I'm happy with all three decisions from
  Sheet 21. Phone by the Platen, UNDO moved back and the eject mechanism
  lifting the crate into the opening." "The clearance behind the
  workstation looks very tight, so please make sure Fetch can reliably
  navigate it during actual play." (So the UNDO lever's 0.28 in the
  workstation's layout, and eject as built, are now on his word. The phone
  as built is by the platen but not at sheet 21's exact place, which was
  beyond Fetch's reach; sheet 22 shows where it is.)
- **The canyon.** "The canyon's lighting is moving in the right direction.
  I agree with an earlier dusk as our default. I'd love to retain some warm
  sunlight on the upper mountains while the canyon settles into cooler
  shadows and the town's lights begin to illuminate." "My remaining concern
  is that both the surroundings and parts of the interior still feel a
  little too dark. I want the atmosphere without sacrificing our ability to
  appreciate the scenery and the rooms themselves." "I'm happy with the
  geography and agree with your proposed two painting passes." (The
  geography is settled. The passes: the land and its light; then the rooms
  in front of it.)
- **The ledger's tiers.** "For Ledger, I'm leaning toward a mix, but I'd
  prefer to evaluate the arrangement through actual interaction. The
  important thing is that manipulating the tokens, introducing
  inconsistencies and watching the machine repair them feels satisfying and
  communicates the underlying system." (The mix: the first two tiers are
  earmarked money that pays only its own kind of charge; general payments
  pay whatever is left, oldest first. It is to be built so he can play it.
  It is still not a statement that his engine works so: § F3's row waits
  for that.)
- **Frame time.** "Let's keep the 60 FPS target in power saver for now. I'd
  like us to exhaust optimizations that preserve the visual and interactive
  experience before considering relaxing that target." (On the laptop as it
  now is: about 1.7 ms slower since its memory was changed on 2026-11-23,
  which he accepts. The bench's uncapped mean is 17.0 to 17.4 ms against
  16.7; the last pass was at 15.0.)
- **The words.** "We can revisit the names, slips and keyboard destinations
  once the workstation is functional and we've had a chance to play with
  it."
- **Where this leaves the work.** "I think we've settled enough of the
  major creative decisions that we can shift our attention toward execution
  and refinement."

**14. The ledger's mix, built to be played (2026-12-01; plan L7, merged;
development only).**

- **The rule.** Payments that have not bounced are taken in the rail's
  order, month by month, within a month by tier. An earmarked payment (the
  rent pool, tier 0; a designated credit, tier 1) pays the oldest unpaid
  charge of its own row. A general payment (tier 2) pays the oldest unpaid
  charge of any row, within a month the lowest row first. A bounced
  payment's place is the bounced cup, and the hole it leaves is filled by
  whichever later money the rule sends there. It is one pure function
  (`rightAnswer`, `sim/machines/shared/ledger-rail.ts`); the arrangement
  (its rail, and which tiers are general) is data, so yesterday's lanes
  are the same code with no general tier.
- **The rail** is `[[0,1,2],[0,2],[0,1,2],[0]]`: nine payments, twelve
  charges. After the first deal a general token already sits on month two's
  credit charge with nothing wrong, because no credit came that month. The
  first bounce is month two's rent, as in the lanes, so the two can be
  compared on the same bounce: here general money covers the rent and month
  three's credit moves back a month in its own row.
- **Read by eye, with no word.** Rent-pool tokens carry a blue enamel ring
  and designated credits a green one; their cups have a collar of the same
  colour; general tokens are pale nickel and general cups plain brass. A
  bounced token wears a black strap and still shows its ring. The green is
  one new palette entry and costs the shipped page 64 bytes to usable
  (colour literals may live only in the shipped palette); the lead accepted
  that for a green that reads.
- **Where.** `/dev/bench/?work=1` opens on the mix;
  `/dev/bench/?work=1&ledger=lanes` gives the lanes, for comparison only.
  Whichever he does not choose is deleted.
- **Held by tests.** The rule by hand-written expectation for every single
  bounce; the property that a repair from month one makes any board right,
  over 300 random sessions; both soaks; a repair started while general
  money sits in an earmarked cup a newer action then changes; a bounce
  during a repair; UNDO of a repair that moved tokens across rows.
- **Not right yet, for his play to judge.** In a repair each token goes
  back to the rail before it lands in its new cup, so "general money covers
  the rent" is seen as a round trip. There is no pause between the
  earmarked deal and the general one. At desktop size the rings are small.
- **His to say.** The truth question in § F3's row. The order within a
  month (rent pool, then credit, then general: assumed). Blue and green.
  Which arrangement stays.

**15. Fetch and the stack; Fetch in the gap (2026-12-01; plan L5, merged;
the gap measured).**

- **The fault.** He carried a crate at hand height, its bottom lower than
  the top of the stack's large crate. Whenever the crate in his hands swung
  over that crate (the corner by the stack on the bench as it ships, the
  about-face after a take on the workstation's, the turn to set a crate
  down), it shoved it off. One move of the pad's crate by a visitor was
  enough to bring it on.
- **The cure, one rule** (`crew/fetch.ts`, `liftFor`; the geometry in
  `crew/fetch-swing.ts`). The crate in his hands never swings into a part
  standing on the bench: where a turn, a run or a set-down would carry it
  into one, he lifts it over first, and a turn waits for the lift, at most
  0.6 s. What rests on his crate is his load, not something to lift over.
  The lift has a ceiling (it clears a two-high stack); a part that needs
  more is met as before. With a load riding on his crate the lift eases to
  a stop so the load is not thrown.
- **What did not change.** What he decides and how long it takes: plain
  play was compared with the code before, state by state for two minutes on
  two seeds, and is identical; the opening's recording is untouched. With
  nothing to meet he never lifts.
- **Held by tests.** Both benches made to take from the stack: no contact,
  the untaken crates unmoved. Forty seeded sessions a bench of a hand
  emptying the pad at random: 101 and 80 takes from the stack, 70 and 58
  set-downs onto it, no contact. A pass over a two-high stack. A crate set
  on the crate he carries, standing and riding through a lift (it hops
  0.09). Reset and UNDO in the middle of a lift.
- **Left, and pinned by a test titled KNOWN.** A part let go onto his crate
  in the instant an unloaded lift is rising (a window of three steps) is
  thrown and lands on the bench; before, it rode and slid off. The lift has
  two speeds and the throw is at the switch between them. One eased speed
  for every lift removes it (tried: no contact in the same tests and soaks,
  the throw gone) but brings one contact back after a reset beside the
  workstation's stack, so it is not in.
- **The debt.** The look-ahead predicts his own motion in four ways, three
  of which copy what his set-down does; the code says so at both ends.
  Whoever changes how he sets a crate down changes the look-ahead with it.
- **The gap behind the workstation, measured** because Taylor asked that he
  navigate it reliably "during actual play": sixty seeded sessions of a
  careless hand (crates thrown into the gap, Fetch picked up and dropped
  there, UNDO pulled as he passes, the Button, resets). In the gap he is
  reliable: 1,329 passes, never stuck, his body never nearer than 0.095 to
  the machine or 0.101 to the lever on his tape (the default bench's own
  tightest stretch: 0.105), nothing lost, nothing able to wedge. Three
  faults were found beside it, each pinned (the first and the third cured
  the same day by plan L8, part 16): set down or
  thrown onto the open bench right of the machine he finds no way back to
  his tape and stands there for good (the machine, the belt and the platen
  close that floor off; 41 of 279 mapped spots; the default bench has
  none); the crate in his hands is drawn through the machine's headstock
  and the UNDO lever's box at the corners either side of the gap (the
  default bench does the same through the phone); and, on both benches,
  thrown with the Button pressed while he is in the air, his body
  afterwards lies loose while he works on without it.

**16. Fetch always gets back, and keeps his body (2026-12-01; plan L8,
merged).**

- **Shut in.** Off his tape he asks once for a way back on wheels
  (`crew/fetch-route.ts`). Where there is none he no longer stands and asks
  again: he turns his eye to the visitor, hands up, for a second and a half
  (`shutInFor`), then hops back on his jets to the nearest free point of
  his tape, by the same hop he makes off a crate. The way depends only on
  where he stands and on bodies that do not move, so asking again could
  never have helped. On the bench as it ships no spot needs it (279 mapped
  spots, none); on the workstation's, the 41 spots right of the machine now
  bring him back within 8 seconds.
- **His body.** His unit is `held` exactly when his body is not his; one
  function takes the body back (`takeBody`) and refuses during a Button
  rung. Before, a throw with the Button pressed while he was in the air
  let his unit take the body during the rung, the rung's end freed it
  again, and it lay loose while he worked on.
- **Held by tests.** The soak of a careless hand round the workstation
  (`tests/scenario/workstation-gap.test.ts`; `GAP_SOAK=60` for the long
  one, `GAP_MAP=1` for the map): no stall, never off his tape at the end of
  a quiet minute, body and unit never apart, on both benches. His pace on
  the workstation's bench is 1.89 feeds a minute against 1.98 on the
  default (it was 1.62 against 1.91). The Button, UNDO and a reset while
  he is in the air; the hop cut by a grab, a rung and a reset.
- **Nothing else changed.** Set down on every one of the 517 mapped spots
  on both benches from which a way on wheels exists, he does step for step
  what he did before.
- **Still known and pinned:** the crate in his hands is drawn through the
  workstation's headstock and the UNDO lever's box at the corners either
  side of the gap, and on the default bench through the phone. It is seen
  only.

**17. Room in the loading budget (2026-12-01; plan B1, merged).**

- **Why.** The page may fetch 2,200,000 bytes on the wire before the bench
  takes input (§ E7; Taylor's number). After the day's merges it stood at
  2,198,670. He keeps the limit: "exhaust optimizations that preserve the
  visual and interactive experience before considering relaxing".
- **The account.** `node scripts/budget.ts --list`, after a build, prints
  the row file by file at wire size and by group, and with
  `WORKSHOP_SOURCEMAPS=1` what is carried twice. On 2026-12-01: the physics
  engine's wasm 1,175,669 (over half); the workshop's own code 584,740 in
  54 chunks; the 3D library 149,017; the bake table 130,071; fonts 78,616.
- **Found, with nothing a visitor sees or does changed: 21,116 bytes.**
  The engine's wasm is linked without a second list of its 902 exports
  (`integrations/wasm-glue.ts`, client builds only; the wasm, its imports,
  the helper that starts it and the moment it starts are the same; it
  steps aside to Vite's own glue when it does not know the shape). The
  catalogue's fallbacks from before the kit's registry, which never ran
  and still made 29 stub chunks, are gone. The row is 2,177,554.
- **Not free, so not done** (bytes on the wire): the `source` and `note`
  fields of the content shipped to the browser, about 11,200; the whole
  résumé in the stage bundle where only project titles are read, 6,767;
  the label painter's worker repeating the painter's code, 6,848; comments
  in shader strings, about 4,500; smaller ones.
- **For Taylor, a question about counting, not a saving.** The check counts
  64,744 bytes the page does not fetch before the bench is usable: the IBM
  Plex fonts (44,036; fetched only when the reading view opens), the
  sound's code (15,644; fetched in idle time), two debugging chunks (5,064;
  behind query flags). The row is his; whether it counts conservatively, as
  now, or what is fetched, is his to say.

**18. The bench is done for now; build the world round it, and build
first (Taylor, 2026-12-07; his words).** After sheets 22 to 25.

- **Patchlamp.** "Patchlamp is retired, not paused. That doesn't mean Patch
  is dead, though. He's transitioned from being my product to being my
  personal agent and representative. I think the portfolio should reflect
  that distinction. I'm open to a person-first page title, and you can take
  a stab at it." (So Patchlamp joins Plateful as a retired product: past
  tense, nothing that sells it. Patch stays, as his own agent. Every
  Patchlamp sentence on this branch is owed a pass on that footing, in
  words he reads before they are called his; the compliance pages are not
  touched by it.)
- **Release 1.** "I'm not ready to settle the release 1 boundary yet. I'd
  rather see how the larger environment comes together before making that
  decision."
- **The ledger.** "I played both ledgers, and they felt practically
  identical to me apart from the colors. Both were fun enough to play
  around with. I'll leave the choice of arrangement to you for now,
  although we should ensure the rules accurately represent my engine
  before presenting it as a demonstration of my work." (The lead keeps the
  mix as the default and keeps the lanes beside it until the rules have
  been checked against his engine, since that check may choose between
  them. § F3's row still waits for it.)
- **The bench.** "I'm satisfied with the workbench. I like the
  workstation's new placement, Fetch's changes, and the ledger game. There
  are undoubtedly things we could continue refining, but I don't want to
  dedicate more time to the workbench right now. The remaining minor issues
  can wait." (Sheets 22 and 25 are answered by that: the waiting crate, the
  hop's pause and the crate drawn through the lever stay as they are.)
- **What is next.** "**I want our attention to shift to building and
  incorporating the rest of the 3D environment.**" "I think the landscape
  you've crafted is excellent, and I really like the different times of day
  you've shown me. I want to retain the geography you've established and
  start bringing the actual workshop, relaxation area, vibe corner, loft
  and surrounding environment together into a cohesive, explorable space."
- **How, from now on.** "We've spent a lot of time reviewing proposals
  before building things. That's served us well, particularly with the
  workbench, but I think you have a sufficiently good understanding of my
  tastes and the vision for this project that we can afford to be more
  spontaneous now." "Rather than seeking my approval before implementing
  each design decision, I'd like you to simply build things, let me
  experience them, and allow me to give feedback afterward." "Wing it a
  little. Trust your own artistic judgment." "I'm confident you can make a
  beautiful sunset, an atmospheric rainstorm, a cozy interior at night, and
  a pleasant morning without asking me to approve each of those things
  individually. If I experience something I don't like, I'll tell you, and
  we can change it."
- **Time and weather.** "One thing I'd particularly like to experiment
  with is time and weather. Eventually, I want time to be capable of
  cycling naturally through the day, with changing weather conditions. It
  therefore matters that the environment looks good under a variety of
  conditions, rather than being optimized for one particular picture." "If
  it's reasonably achievable at this stage, I'd love to have a
  development-only control that lets me change the time of day and weather
  while actually exploring the environment. It doesn't have to be polished.
  A time slider and a few weather options would be perfectly adequate to
  start. I'd like to experience the difference between sitting in the
  workshop on a clear morning, watching the sunset across the canyon, and
  relaxing by the hearth during a nighttime rainstorm." "Don't feel
  obligated to perfect every combination before letting me experience it,
  either."
- **The measure.** "The important thing now is to get the wider environment
  built and into my hands. I'd rather provide feedback on a living,
  interactive space than continue approving individual pictures of what
  that space might eventually become." "You have my permission to exercise
  considerably more creative discretion in this next phase. Keep the
  established vision and technical quality in mind, but don't let the
  approval process become an obstacle to creative momentum." "The workbench
  looks great. Let's build the world around it."

What this changes in how the work is run (the lead's reading): the look and
the making of the world (its rooms, their furniture, the light, the hours,
the weather, how one moves through it) are built and put in his hands
without a sheet first, and he says afterwards what he does not like. What
it does not change: the rules of § 3 and § J (nothing personal about him
is drawn that he has not named; every claim true and sourced; no price, no
legal text, no push to production), the gates of the approval log, and
that words a visitor reads as his are his to approve. Part 8's "nothing of
a town, a gondola system, a clock or a dial is built" is lifted for the
clock: a development-only control of the hour and the weather is asked
for. The world is built behind a development page (`/dev/world/`), as the
workstation is, so the shipped bench does not change until he says where
release 1 ends.

**19. After walking it for the first time (Taylor, 2026-12-07, the
afternoon; his words).** The house, the canyon, the hour, the weather and
the sound were in his hands on `/dev/world/` a little after noon.

- "this is incredible!"
- **Moving through it.** "how do I go from room to room?" (The buttons for
  the five views sat under the panel for the hour and the weather and could
  not be pressed. On a page made to be experienced, a control he cannot
  reach is the worst fault there is: the page checks for itself that no
  control is covered, and a copy put in his hands is clicked in a real
  browser first.)
- **The fall.** "It almost lookes like 2 W's next to each other. It's
  visible from position 4. I understand there may be a waterfall there, but
  it feels like whatever that is is kinda distracting." (The splash at the
  fall's foot, painted as two fans. The canyon is scenery behind the rooms:
  the fall is calm and belongs to its wall, and nothing out there is a
  shape that pulls the eye from the room.)
- **The storm.** "don't be afraid of loud thunder after a lightning strike.
  I also noticed that lightning is usually out of view of the lounge, but
  it would be cool if you could actually see the bolt sometimes. Don't be
  afaid of having small and big strikes, and making it so there's almost a
  continuous noise of thunder outside" (So a storm has strikes of every
  size, each with its own thunder after a delay by its distance; a near
  big one is the loudest thing in the house; far ones overlap so that
  thunder is nearly always somewhere; and bolts fall often enough where
  the lounge's glass looks that he sees one. What stands: lightning never
  strobes and is not shown under reduced motion, where the thunder is
  still heard.)
- **The bench's sound.** "I also feel like the workbench is too loud when
  you're in other rooms. I honestly wouldn't even hate it if you couldn't
  hear the workbench at all from the other rooms" (The bench is heard in
  full at the bench, as a hint from the hall's rail, and not at all in the
  other three rooms.)
- **Later the same afternoon, by the hearth in a night storm.** "I like it.
  The thunder is great."
- **Rain on the glass.** "I do think the rain drops on the glass are far
  too big. I love the idea though. Also I'm not sure what exactly it is but
  there's like a "blanket" of water that occasionally rolls down the
  window. What is that? We might be able to improve it." (Drops the size of
  rain on a window across a room, many and uneven. The "blanket" was a
  gust's sheet of water; a thing he cannot name is not reading as what it
  is, so it is made to read as a gust or taken out.)
- **The deepest hour.** "I also think it would be nice if you could make it
  pretty dark outside. Maybe only at the absolute pinnacle of night. Like,
  if it's 2AM let it be really dark outside. To the point where only
  lightning lights up the valley." (Round two in the morning the land
  outside is nearly black; the town's lights and the glass are what is
  left, and lightning shows the canyon. Dusk and the rest of the night stay
  as readable as they are: part 13's "a little too dark" was said of the
  default hour and stands.)
- **A free camera.** "Finally, could you give me a free roam camera? It
  wouldn't be included in the final build, but I would like to take a look
  at certain things from certain angles" (On the development page only,
  with the place he is looking from carried in the address, so that he can
  show it.)
- **With all of that in his hands.** "everything is great. The new wind gust
  look is awesome. I'm really having fun playing around with this" (The
  gust on the glass stays as it is, and the wind that is heard was then
  made to swell with it.)
- **The night sky.** "don't be afraid of making the night sky magnificent.
  Especially at the deepest dark of night. It would be cool if you could
  see the milky way or even some northern lights" (The deepest hour is the
  sky's: stars in depth, the galaxy as a true band, northern lights that
  come and go slowly, none of it a flash. The lead's reading, his to
  overrule: the moon keeps its rise over the lake in the evening and has
  set before that hour, on the low short arc a far-northern moon has, so
  the dark, the stars and the lights belong together. Built and reviewed
  the same day. **A rule that came of it and binds whatever is built on
  the night: nothing in it can be made to flicker.** The review found
  that the development key for the lights, pressed at a calm rhythm, swept
  their bright columns back and forth across the glass. So whatever moves
  the lights (a key, the weather, the hour, their own surges) moves their
  strength by no more than 0.08 of its range in a second and their
  curtains by no more than 3 km in a second, a shooting star rises over a
  fifth of a second or more, under reduced motion a change is only a slow
  fade, and what the rooms take from the lights (`SkyState.aurora`) is as
  slow. It is held by tests and by a measurement of the real picture, to
  be run again after any change to the lights or the heavens.)
- **What the lead built on it the same night, unasked, his to overrule.**
  The rooms answer the night: the low moon's light lies through the
  lounge's and the hall's glass as long pale panes until it sets, the
  lamps ease to half after midnight and come back at dawn (the fire and
  the bench as they were), and the northern lights leave a faint wash of
  their colour before the glass and on the daybed. No moon's light falls
  on the loft's wall: as a hard patch it read as a fault and as a soft one
  as a smudge. On a fog morning the fog lies in the valley as a sea under
  the dawn sky and in the evening goes down with the sun; before sunrise
  no weather is brighter than its day; snow gathers on the skylight; a
  change of weather comes into the picture over thirty seconds, never a
  snap. The default dusk he approved is unchanged, which a recorded rig
  and a comparison of the real picture hold.

**Order of work he agreed.** "I agree with finishing and integrating the
already approved work first. After that, I'd like us to explore the
workstation and the larger workshop vision." Then: he chooses a
workstation design; the ledger is built on it as the proof; the other
demonstrations are judged against it; the room's first area after the
bench is chosen from the concepts.

**For him to settle, from this section:** the hybrid workstation once it is drawn whole; whether Apply
or the debounce; what of Artificer to play with; which room; whether the
page opens on the bench or the room, and the first-paint bytes if it is
the room; whether the bench keeps running unseen; which of the crew, if
any, make entrances; the words every new control and sign will need.

**P5. Polish.** *Depends on:* G4.
- Sound, the crew's idle behaviour, timing, the share card.
- Real phones: his own, and an older one if one can be borrowed.
- **Gate G5 (Taylor).** Every budget of § E7 holds on the full bench. The
  whole bench is compared against the approved pictures; anything below
  the standard is finished or taken out, and he says which.

**P6. Verification and launch.** *Depends on:* G5.
- The playtest of § I. Fixes. The playtest again if a threshold was
  missed.
- § Cutover.
- **Gate G6 (Taylor).** § I is met and the cutover list is complete. He
  says to merge.

**20. The cabin is the direction (Taylor, 2026-12-23).** Patch lives in the
house. An evening with him was made in one night (`studies/evening/`), and
after playing it Taylor called it "the foundation of the actual portfolio
experience" and authorised bringing it into the main branch, with
production kept separate. It is `/dev/cabin/` (`src/dev-pages/cabin/`),
still a development page: no build ships it, and the page at `/` has not
changed.

- **Settled by Taylor that day:** fixed places with much more freedom to
  turn one's head; the hour and the weather back in the visitor's hands,
  with Patch's day answering to them; he introduces himself by telephone
  ("Sup." first, "Bring me a coffee." offered as the reply); Patch is not a
  mandatory intermediary for anything; "most quiet moments should have no
  punchline".
- **Not settled:** how one gets about, beyond that, and the workbench.
  `studies/cabin/RECOMMENDATIONS.md` has the lead's recommendations. Two
  experiments are on the page, off until switched on (Try): walking about,
  and hands on the bench.
- **Taylor's question, which the bench has to answer:** "When selecting a
  project on the workbench for example, how are we communicating these are
  actual projects I'm working on?"
- Every line of Patch's (`src/dev-pages/cabin/words.ts`) is provisional.
- **Ways back:** the tag `before-patch-2026-12-23` is `main` before any of
  it; `first-evening-2026-12-23` is the evening as it was played.

## H. Risks and tradeoffs

| risk | how it shows | response |
|---|---|---|
| **The look falls short.** The largest risk. | The early look disappoints; G1 scores below 4. | The early look, then G1 with two attempts and three fallbacks. No environment is built before it passes. |
| **The small release feels thin.** | G2's testers run out of things inside two minutes. | Decided at G2: bring the inspector forward, or deepen what is there. Never by adding half-finished things. |
| **Scope grows.** | A phase needs something not in release 1's list. | It becomes an arrival. The list changes only by Taylor's edit at a gate. |
| **The spec is followed where a better idea exists.** | Something works as written and is not fun. | § What is fixed: swap it, and say so at the gate. |
| **Undo leaves the world wrong.** | A history test fails; a part is in two places or nowhere. | § E5 is built first and alone, with generated tests, before any machine depends on it. |
| **The physics file is heavy.** | Stage transfer over 2.2 MB or usable later than 6 s throttled. | Decided at G2: accept and raise the budget, or swap the engine behind the adapter. |
| **Phones.** | Dragging fights panning; things are too small. | The centre cluster, tap-then-tap carrying, 44 px hit areas, real devices in P5. |
| **A recruiter in a hurry is slowed down.** | The résumé takes more than one click or ten seconds. | The strip, from first paint. Tested in § I. |
| **A toy says something untrue.** | A behaviour has no truth-table row. | The row is a build requirement. |
| **The crew upstages the visitor.** | Testers watch instead of acting, or are interrupted. | The rules at the top of § B5; tuned in P5. |
| **The legal pages drift.** | A legal check fails. | Both checks are in `verify`; the build does not pass. |
| **`main` moves under the branch.** | The career workspace lands a change on the old files. | § 4, and the cutover list. |

**Deliberately not built.** A walking avatar as the main way in. Free
camera orbit. A free-text box as the only way to instruct Patch. A tool
that changes a machine's behaviour (thirty tools times every machine).
Several deep simulations at launch. A contact form. Any tracking. Licensed
music. More than one room.

**Shortcuts that keep the quality.**

- One fixed camera angle means only one side of anything needs to be good.
- One robot rig serves every robot. Patch never walks the bench (§ B5).
- Machines are scripted; only loose parts are simulated, the crew among
  them while they are held or thrown (§ B5).
- Undo restores recorded values; nothing needs inverse code.
- A crate opens to one standing card, the same mechanism for all of them.
- The Button's rewind builds the recording that hold-to-rewind will need.
- Text is label tape: a texture, no 3D lettering.

**If something in release 1 is not at the standard by G5,** it is taken
out, in this order of least loss: the house tune; the clipboard (the strip
covers it); the BELT jack; the standing cards (crates then open straight
to the résumé card). The Button, Patchlamp with the cord and the lamp, the
belt with the striker and the dock, UNDO, the tool wall, the pallets and
the mailbox are the release; without them it is not ready.

## I. Definition of done

Release 1 is done when all of the following are true.

**People play with it, unprompted.** Measured by watching, not by
counters.

- *Who:* at least five people who have never seen it; at least two who do
  not work in software; at least two on a phone.
- *How:* they are given the address and one sentence: "This is someone's
  website. Have a look." Nothing else is said. The observer notes times, or
  the tester opens the address with `?playtest=1` and the log is saved.
  After three minutes, or when they stop, they are asked to find his
  résumé, and then: what was that, and whose?
- *Thresholds:*

| what is measured | pass |
|---|---|
| Time to the first deliberate action on something usable | 20 s or less for at least 4 of 5 |
| Different things used in the first 2 minutes | 3 or more for at least 4 of 5 |
| Reached a chain of consequences (one action causing a second machine to act) | at least 4 of 5 |
| Carried on past 2 minutes without being asked, or said they wanted to | at least 3 of 5 |
| Stalled for more than 15 s saying or showing they did not know what to do | nobody |
| Found the résumé when asked | 10 s or less, all 5 |
| Said whose site it is and roughly what he does | at least 4 of 5 |

- A missed threshold is fixed and tested again with new people.
- Worth writing down, though not a threshold: anyone who pressed the Button
  a second time, laughed, or showed the screen to someone else.

**It looks the part.** The whole bench holds the standard of the pictures
approved at G1, by Taylor's eye at G5.

**It is fast and it holds.** Every budget of § E7 and every feel target of
§ E0, measured, on the full bench. The soak test and the history tests
pass.

**It works without the stage.** With WebGL refused, with JavaScript off,
with reduced motion, by keyboard alone and with a screen reader, a visitor
can learn who he is, read about the work, and reach the résumé, the
services, the legal pages and the contact links.

**Nothing was lost.** Every path of § 2 answers. Both legal checks pass.
`/ai/`'s prices and `mailto:` subjects are identical. Each conventional
page's text matches `main`'s except for the written list of intended
differences. `main`'s changes since `fa99b13` are carried across.

**Every claim is true.** The truth table has no empty source. Taylor has
read both hatches, the paperwork and every line the crew prints.

**The repository shows the same care.** `verify` passes from a clean
checkout with one command. `CLAUDE.md` and `README.md` describe what is
there.

## J. Builder handoff

**Before anything.** Check § Approval log. Without a dated G0 line, do not
build: no scaffold, no dependency, no asset. Reading and planning only.

**What matters most, in order.** § The point. Read it before each phase.
A phase that passes its checks and is not a pleasure to use has not
succeeded; say so at the gate.

**How to work.**

- Phases in order. Each gate is a stop: present the evidence the gate
  lists and the *found on the way* list, and wait. A gate marked Taylor is
  passed only by his line in the log.
- Finish before starting. A station is taken to the standard before the
  next one is begun.
- Branch `rewrite`, local. Do not push it. `git pull --ff-only` on `main`
  at the start of each session and bring `rewrite` up to it. (Since
  2026-11-25: this work is `main` of `origin`; the live site is the remote
  `live`. Never push to `live`. `CLAUDE.md` has the rule in full.)
- Small commits with plain messages.
- Read the current documentation for Astro, Three.js and Rapier before
  using them.
- Facts come from the files in § 4. A fact that is not there gets a source
  or does not appear.
- Decide alone: structure, naming, signatures, tuning, swaps as defined in
  § What is fixed. Bring to Taylor, batched: growth; anything that changes
  how his experience is represented; any wording on a legal page; any
  Patchlamp sentence; anything about his employer; any new runtime
  dependency; any budget that cannot be met.
- If this file turns out to be wrong, correct it in the same commit as the
  work and say so at the next gate. The plan and the code never disagree.

**Milestones, in dependency order.**

| | milestone | needs | done when |
|---|---|---|---|
| M0 | Scaffold and checks | G0 | P0's gate |
| M1 | The early look, then the parts kit and the vignette | M0 | G1, both parts |
| M2 | The history model, tested alone | M0 | every § E5 test passes against stand-in machines |
| M3 | The playable bench | M1, M2 | G2 |
| M4 | Registry, tiers, fallback, accessibility, saved state | M3 | the browser tests pass in three engines |
| M5 | Conventional pages from content files | M0 (may run alongside M2 to M4) | the text-parity and legal checks pass |
| M6 | The rest of release 1 | M4, M5 | G4 |
| M7 | Polish | M6 | G5 |
| M8 | Playtest, fixes, cutover | M7 | G6 |

**Who owns what.** The table in § E2. The one rule not to bend: `sim` never
imports from `view`, `ui` or the browser.

**What to run.** `npm run verify` before every commit that claims a
milestone. `npm run perf` at G1, G2 and G5. `shot check . --all` and
`shot design .` at G3 and G6. `shot` pictures for every review packet.

**Out of scope for the building session, whatever seems convenient.** Any
arrival. Any server. Any analytics. Editing a `legal-callout`. Editing the
rest of a legal wrapper without the approved-edit commit of § E8. Editing
`CNAME`. Pushing the branch (since 2026-11-25: pushing to `live`).
Changing a price. Writing a personal detail about Taylor that he has not
supplied.

---

# Part 3 — Closing

## Decisions

**Needed to approve G0: one.**

- **Release 1 as listed in § G.** In particular that it opens without the
  inspector, the jukebox, the desk, the services window and the standalone
  case-study page, each of which is an arrival.

**Needed later, each at its gate. None blocks G0.**

| by | decision | recommendation |
|---|---|---|
| G1 | The look: the six scores; final palette and type | (his eye) |
| G2 | Whether release 1's list stands after people have played it; the sound default; the physics budget | Stands; quiet effects on from the first click; accept Rapier if usable inside 6 s throttled |
| G3 | **`/privacy/` and the fonts.** Serving the fonts from this site (which the audit asks for) makes the page's Google Fonts sentence untrue. Either (a) serve them from this site and approve one edit to the record: that bullet removed, one sentence added that the workshop keeps settings and progress in the visitor's own browser and sends nothing, and a new effective date; or (b) keep loading from Google Fonts and change nothing. | (a). The callouts are untouched either way. The words and the date are his; Twilio's reviewer reads this page. |
| G3 | **Three sentences on the live site** (§ 1). | The macro is a wrong fact and can be corrected on `main` at any time; the figure's wording and the price line are his to rule on. |
| G4 | **What the workshop says about how he builds**: the table in § B5 and the maker's plate saying this site was built by him with Claude. | Each must be true of his practice and of this build; he approves the exact words. |
| G4 | **The crew's names.** Fetch and Revert are working names. `BRAND.md` shows his real crew already has names for some jobs. | Use the real ones if he is willing to make them public; otherwise keep these. |
| G6 | **How playtesters reach it before the cutover.** | Tailscale Funnel from this machine for remote testers, his own laptop for people in the room. The branch stays unpublished. |
| after | The order of arrivals; the desk's objects. | The inspector first. |
| after (2026-11-25) | The inspector is shelved. What comes after P4's integration is the direction at the end of § G: a workstation, deeper demonstrations (the ledger first), and the bench as one area of a workshop. | His choices are listed there. |

## Cutover (one merge, when G6 has passed)

*(2026-11-25.)* This list was written when the work was a branch of the
live site's own repository. Since that day it is `main` of a second
repository, `Taylor-Rem/taylor-remund`, and the live site is
`Taylor-Rem/rem-portfolio` (§ the head of this file; `CLAUDE.md`). "One
merge" no longer describes the step: either the workshop is brought into
the live repository, or the domain and Pages move to the new one. That is
Taylor's to decide; the checks below hold either way, reading "`main`" as
the live repository's branch.

- Every path in § 2 answers 200 in the served output, including `/resume`
  without the slash and the unlinked `/career-send/`.
- `main`'s compliance pages on the day are compared with
  `legal-reference/`. Every difference is either an edit Taylor approved
  here, or a change that landed on `main` and is carried across. Nothing
  else. The callout blocks are identical.
- `main`'s changes since `fa99b13` are carried across.
- Every Patchlamp sentence on the site is re-read against `CLAIMS.md` and
  `Prices.php` as they stand that day.
- `npm run verify`, `shot check . --all` and `shot design .` are clean, or
  each remaining item has a stated reason.
- `CLAUDE.md` and `README.md` describe the new site; `REDESIGN.md` and
  this file are marked as the record.
- The Pages source switches to GitHub Actions in the same step as the
  merge. Rollback, written before it is needed: revert the merge commit on
  `main`, switch the Pages source back to "Deploy from a branch" (`main`,
  root), and confirm `/`, `/resume/` and `/sms/` answer.
- The new share card replaces `assets/og.png`.
- For Taylor to pass on, since they are other workspaces' files: the repo
  description ("plain HTML/CSS on GitHub Pages"), `~/projects/CLAUDE.md`'s
  map row and `~/projects/patchlamp/BRAND.md`'s "studio site, Patchlamp
  first" line stop being true at the cutover. The career workspace needs
  to know where résumé content now lives (`src/content/`).

## Approval log

| gate | what it approves | date | by |
|---|---|---|---|
| G0 | This specification; building may begin at P0 and stops at G1 | 2026-11-17 | Taylor: "I am authorizing G0 and the start of implementation." Not authorised by this line: deploying, pushing the branch, changing production, or passing any later gate. |
| G1 | The look; the method for producing the rest of the bench | 2026-11-18 | Taylor, after playing the vignette on his own laptop: "G1 passed. I really like it a lot. You're good to continue with the plan". Passed on the first attempt. With it, by the terms put to him that day: the cream-enamel Fetch, the felt Patch, the four added paints and the four world typefaces stand. He gave notes instead of the six scores and ran no cold-viewer test; his notes are in § G P2. Not authorised by this line: pushing the branch, deploying, or passing any later gate. |
| G2 | The bench plays; release 1's list confirmed | 2026-11-20 | Taylor, after playing the bench on his laptop, his phone and his desktop and showing it to his coworkers: "G2 approved. I'm really loving the progress". With it, by the terms put to him that day: the bench plays (his coworkers came to it cold on 2026-11-19 by his account; nobody timed them and no three-tester sheet was run); the measured budgets hold and the physics engine stays; release 1's list stands with what he added between 2026-11-18 and 2026-11-20 (crates up the chute onto a pad, the bell, the glove cursor, the crew's reactions, the ledge and the jetpack, Revert keeping the bench from running dry, throwing); quiet effects are on from the first click; and the changes to things approved at G1 stand (Fetch's telescoping arms and wrist collars, the stack two high, the cheaper shading setting, the pack on Fetch's back, the taped pad). Given while five of his notes of that day were still being built (Revert out sooner, Patch's pick target, Patch through the floor, lifting things high, the chute's return): they are owed and are finished on the bench before P3's work begins. He has not heard the throw sounds. Not authorised by this line: pushing the branch, deploying, changing production, any wording of the crew's cards (G4), or passing any later gate. |
| G4 | Both hatches, the paperwork, the truth table, the crew's lines | | |
| G5 | The whole bench holds the standard | | |
| G6 | Release 1 is done; merge | | |
