# An evening at the cabin: plan (2026-12-23)

An isolated, playable study on the branch `evening-at-the-cabin`. Not for merge as it stands.

**Outcome.** Taylor can spend a while in the cabin with Patch: carry and fling him, find him doing something of his own,
be a nuisance until he invents something, phone him from the fireside.

**Acceptance.** (1) Carrying is a toy by itself: weight, swing, grabbing on, knocking things over, catching. (2) Left
alone for three minutes he does at least three different things and never gets stuck. (3) Throwing his spring three
times leads to a machine that is searched for, built, tested and kept, and can be broken. (4) The phone reaches him
whatever he is doing. (5) About 30 frames a second or better on the laptop. (6) A film, a guide and an honest account.

**Scope.** Everything lives in `src/dev-pages/evening/` and `studies/evening/`. The house, sky, things and sound are used
as they are. The parts of Astra's studies it uses
are copied into the branch (`works`, `rival`, `hold`, `elbow`, `flyer`); their pages are not, and the originals are untouched.
One line of `astro.config.ts` lets a worktree keep its caches to itself.

**Shape.** One Rapier world at 120 Hz. Patch is a real body while held or flying and a driven one while he has his feet
under him; paws, feet and tail are sprung points round it. His life is a set of activities offered by places; each
remembers where it was when interrupted. Invention is a seeded search over the same code the thrown spring flies by.

**Lifecycle.** `localStorage["evening-1"]`: his inventions (parts, the throws they answer, revision). Written after a revision passes its tests; read once at start; "Start fresh" clears it.
Bad or old data is dropped whole. No network, no other persistent state.
