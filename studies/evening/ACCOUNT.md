# An evening at the cabin: what it is made of

**This page spoils the surprises.** Play first (`GUIDE.md`).

## What is there

- The real cabin (the house, sky, snow, fire and weather sound of `view/world/`), with The Works standing where the old
  bench stood, and Patch living in it. Four places to sit.
- **Carrying.** He is a real body in the physics whenever he is in your hand or in the air, so his weight, swing, spin and
  what he knocks over are the simulation's. Scruff, either paw and tail are different holds. Lamps swing and their light
  moves with them. Books, crates, coins, mugs, stool, gloves and robot heads scatter and stay where they fell until he tidies.
- **His side of it.** He reaches for lamps, ledges and small things and hangs on; may refuse to let go of your hand (shake
  him off); pops loose if you wedge him; dodges a hand sometimes; comes back with his arms up for more.
- **His day.** Work, rummaging, fire, snow, naps in six places, piano, sitting beside you with a blanket, tidying,
  hoarding shiny things. Interrupted, he remembers where he was, and usually goes back to it.
- **The spring.** Throw it and he fetches it. After a couple of times he measures the throw with a tape, draws in the air,
  builds a machine that catches it, and tests it. Later throws are added to the list and the machine must answer all of
  them. Take a part and he finds out. It is all there next time.
- **The telephone.** He texts first. Coffee is flown, spilled and measured; its conditions are really met or he says
  which one he keeps losing.
- **Unprompted.** Out of your sight he sometimes stacks your things into a tower, and freezes if you catch him. After
  enough flings something soft comes back at you. Hold his spring where he can see it and he jumps for it.

## What is emergent, what is written

| Really worked out at the time | Chosen from what I wrote | Entirely staged |
|---|---|---|
| Where he flies, what he hits, what falls, how lamps swing | Which activity he picks (needs, place, what was interrupted, chance) | Each activity's steps and poses |
| Whether his paw reaches the thing he goes for | Which face goes with which moment | The tape, the pencil, the hammering |
| The catching machine: parts, places and angles come out of a search over a simulation, and the thrown spring flies by the same code. I do not know the answer beforehand | When he decides to dodge, cling, or ask for more | The tower, "caught", the thing thrown back, keep-away |
| The coffee: route, speed, loops, lid and pour come out of a search over a model of the liquid | Which reply, from a word list | Every line he writes. **All of them are provisional and none has been read by Taylor** |
| Notes when anything lands on the piano | | His tune; the final note owed after a call |

**What he does not do.** He does not understand language: the telephone looks for words, and an odd question gets a
shrug. He cannot invent anything except spring-catchers, from four kinds of part. He does not learn from how you play
beyond a mood, a few counters and the list of throws.

## What was checked, and what was not

- Played by script with real mouse events in Chrome, watched as films; one independent playtester with no brief on my
  doubts, whose bugs are fixed (a crash past the last seat, a stretching tail, a camera that left too early, light
  between the floorboards). While filming, one more turned up: a hard throw could drop the spring out of the world.
- About 40 simulated minutes of random mischief on the final build, no errors, nothing stuck. 41 random spring throws, none lost.
- On the laptop: about 48 frames a second at 1100 by 640, and 27 to 30 at 1920 by 1000, where it lowers its own resolution.
- **Nobody has heard it.** The sound is made in the page and I can only measure it. Levels may be wrong. The film's sound is
  the page's own notes, placed where they happened, over a plain wind and fire I made for it, not the cabin's own weather.
- **The film is real play, but arranged:** a scripted hand, fixed steps, the invention started as if two throws had gone
  before, waits cut out.
- **The claude.ai page** was run in a sandboxed frame with a strict policy on this laptop, and he could be picked up in it. On claude.ai itself I
  saw only that it opens: the laptop's screen was asleep and Chrome drew nothing.
- **Not tried on a real phone, nor on the desktop, nor in a browser other than Chrome.**
- Texting him needs him to walk over and think; a hard coffee can take 40 seconds.

## What building it taught

1. **One body, two masters.** Switching the same body between "driven" (on his feet) and "loose" (held, flying) is what
   makes every activity interruptible by a hand. Worth keeping.
2. **An activity should say how it is left, not who may interrupt it.** Phone, hand, noise and theft all use one door.
   Pairs of things ("asleep and the phone rings") never had to be written.
3. **Fly the real thing by the code he designs with.** Then a machine that works in his head works in the room. But that
   code knows the walls by a rougher map than the physics does, and the lost spring came out of that gap.
4. **Most of the feel was camera.** The swing was right long before one could see it. Where he lands, how long the eye
   stays, and whether his face is lit mattered more than any spring constant.
5. **Magnets for the hand.** A pointer has no depth. The hand leans gently toward lamps and seats, or he never reaches one.

## Where I would go next

1. **Taylor plays with it, with the sound on, before anything is added.** The feel of the hand is the thing to judge.
2. **Read and rewrite his lines.** They are the most replaceable part and the most audible.
3. **More than one kind of nuisance.** The invention works, but only for one object; a second (the lamps, or being
   flung himself) would show whether it is an idea or a trick. Earlier tests suggest it holds for about ten kinds.
4. **A wider vocabulary of holding on.** Ledges and lamps are good; climbing, and being carried by what he holds, are missing.
5. **What I would not do yet:** connect a language model, or add rooms. The place is not yet deep enough to need either.

It is a study, written fast and without type checks (`@ts-nocheck`). If it is wanted, the hand, the activities and the
invention are worth moving into the workshop's layers one at a time. The page should not be merged as it stands.

## Where it lives

Branch `evening-at-the-cabin` in the worktree `.claude/worktrees/evening`, not pushed. The code is `src/dev-pages/evening/`.
Astra's studies in the main checkout are untouched; this branch carries copies of the parts it uses.
`studies/cabin/serve.sh` starts it (it was `studies/evening/serve.sh` then), `serve.sh stop` stops it, `serve.sh build` builds it again first.
`portable.py` makes the one-folder copy that Patrick's page is.
