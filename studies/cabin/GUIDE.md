# The cabin: how to visit

In development it is `/dev/cabin/` (`npm run dev`). The first evening, as it was played on 23 December 2026, is the tag
`first-evening-2026-12-23`; `/dev/evening/` now leads here.

| | |
|---|---|
| Turn your head | Drag on anything that is not Patch or an object, or use the arrow keys. All the way round. |
| Go to a seat | The bar at the bottom, or 1 to 4. Press the seat you are in to face the way it faces. |
| Lean in | The wheel. |
| Pick up, carry, throw | Press and hold, move, let go. The edge of the picture takes you to the next room. |
| The hour and the weather | The clock at the top right. |
| The telephone | The button in the corner, or T. |
| Sound | The button at the top, or M. |
| Try | Two experiments, both off: walking about, and hands on the bench. |

For looking at particular things, add to the address: `?fresh` (he has never met you), `?visit=2` and `?visit=4` (he has),
`?hour=22.9&weather=snow`, `?bench` (hands on the bench), `?in` (no door).

`serve.sh build` makes a build and serves it on this machine; `portable.py` packs that build into one folder with relative
addresses. What I recommend for getting about and for the workbench, and why, is in `RECOMMENDATIONS.md`.
