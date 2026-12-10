# Creature editor control update

Part B of `claude/creature-diversity-plan.md` (Dec 2026). The ask: more control in the Creature
Creator ("it feels like you just throw parts on"; a human was impossible; limbs couldn't be removed).
Acceptance: a human, a bird, a kangaroo, a centaur, a spider, a snake, a one-clawed crab and a
long-neck must all be buildable with the editor's ordinary controls.

## What was in the way
| Problem | Cause |
|---|---|
| Couldn't remove limbs | Tapping a limb didn't select it. The floating toolbar was only built for parts and vertebrae. The only delete was a small bin in the Body tab's limb list. |
| No upright bodies | `validateCreature` sorted vertebrae front to back and clamped height to −1…1.5; dragging kept vertebrae in x order. |
| Body always round | One radius per vertebra. |
| Limbs always in pairs | Parts could be one-sided, limbs couldn't. |
| Small size range | Parts 0.6–1.6×. Hands only grew with arm length. |

## What changed
### Format (`creature/format.js`, `creature/limbs.js`)
- **Free spine** (`repairSpine`): vertebrae keep the order they were drawn in (tail first, head last) and can go anywhere in side view (x −3…3, y −1…4).
  - Two rules keep it sensible: a gap of at least 0.22 between neighbours, and no joint bent back more than 2.3 rad (~130°). So the body can't pass through itself.
  - Old saves are unchanged (a sorted spine is still a legal spine).
- **Width** per vertebra (`w`, 0.5–1.8 × the girth, side to side). Stored only when it isn't 1.
- **One-sided limbs** (`solo`, like one-sided parts). `limbOffMid` and `limbSides` replace the old pair test where it matters.
- **Part size** 0.4–2.5×.

### Body (`creature/body3d.js`)
- The body sweep follows any spine. The skin pattern runs by distance along the body, so upright bodies are patterned evenly.
- A wide or narrow cross-section with correct normals, so parts stand straight out of it.
- Eyes and mouths face ahead, not up an upright torso (`facingOf`).
- The body never sinks into the ground: if it hangs lower than the legs, the legs stretch.
- Height is measured from the real top of the body (so tall creatures get the right name tag and camera height).
- Hands grow with a thick wrist as well as a long arm, so a big claw is possible.
- **Not-dumb check:** `findProblems()` flags limbs whose joints sink deep into the body, including through the end caps. The editor paints those limbs red, says so in a hint, and won't save until they're moved.
- Limb meshes are tagged so the editor can hit-test them.

### Editor (`creature/editor.js`)
- **Tap a limb** to select it, with a floating toolbar: Copy, Mirror/Single, Adjust, Delete. The Delete key works too.
- **Drag a limb** along the body to move where it grows, or **off the body to remove it**.
- **Spine handles move freely** under the gap and bend rules. Hit-testing parts on the body uses the nearest point on the spine, so it works on upright and curled bodies.
- **Exact numbers** for vertebrae (forward, height, girth, width) and for limbs:
  - where it grows (along, around, lean out)
  - every bone's length and direction (0° down, 90° forward, 180° up)
  - every joint's thickness
- New quick shapes: **Stand** (tilt the whole body up or down) and **Width**.
- A vertebra **width** slider; part size sliders, grips and numbers to 40–250%.
- Limb root grips reach the whole body (t 0–1, around 20°–160°).
- The Test camera rises and backs off for tall or long creatures.
- **Add vertebra** splits a gap with room for one (the selected one, or the widest). If there's none, a hint says to stretch the body first. Before, a vertebra squeezed into a short gap was silently dropped.
- Test hooks: `debug.grant()` (also refreshes the DNA counter), `debug.limbScreen(i)`, `debug.limbProblems`.

### Elsewhere
- `anatomy.js`: a **Many-legged** body plan for four or more leg pairs (the spider). It was capped at hexapod.
- Developer tools: **🔓 Unlock every part** (Creature group), to try everything in the editor.

## Acceptance
- `dev/acceptance-creatures.js` holds the 8 designs.
- `dev/build-creatures.mjs` builds each one in the real editor in headless Chrome (desktop 1440×900), using only the editor's controls:
  - tapping limbs and parts on the body
  - the floating toolbar
  - Body tab buttons and the limb preset list
  - Exact numbers boxes
  - double-clicking catalogue cards
  - paint schemes and the name field
- For each creature it checks:
  - the editor holds the design
  - nothing is flagged
  - Save is enabled
  - Test mode runs
  - there are no page errors

  It saves the record and photos (Build, Test walking, a still portrait).
- `dev/acceptance.html` shows all 8 side by side.
- `tests/acceptance-creatures.test.mjs` checks the designs load back identically and have the expected legs, arms, tails and body plan (human, bird and kangaroo biped; centaur and long-neck quadruped; crab hexapod with a one-sided claw; spider many-legged; snake legless). It also covers the new spine, width, one-sided and size rules.

## Result (2026-12-10)
All 8 built through the editor UI: ✓ human, bird, kangaroo, centaur, spider, snake, one-clawed crab, long-neck. Also passing: 354 unit tests, lint, and `editor-check --only=tablet` (47/47).

## Not done yet
- Part A (diverse wild creatures) is next. It will use the same free spine, posture and not-dumb check.
- The walk cycle is the existing one. Upright bodies walk on their legs, but there's no gait per body type yet.
- Not tried on a real iPad.
