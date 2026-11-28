# Creature stage: plan (draft)

Draft for review, written after the cell-stage look and gameplay work (PR #36). Nothing here is built yet. It mirrors what worked in the cell stage: look first, then make parts matter, then smarter AI, then pacing.

## What exists today (from docs/major-update.md and the code)
Open island with regions, nests, alphas, rogues, epics, raids, migration, mating and generations, combat (bite / strike / charge / spit), sneak / sprint / jump / glide / swim, stamina, hunger, fossils for parts, eggs, fruit, sleep, minimap, library. `creature/stage.js` is ~5,500 lines; combat numbers live in `balance.js`, NPC decisions in `combat-ai.js`, wildlife in `ecosystem.js`.

## Phase 1: Look (same approach as the cell look test)
1. Build a look-test artifact first (a creature on a patch of island), get sign-off, then port.
2. Land: richer ground shading and variation per region, soft grass and foliage, water with the new ocean shader at the coast, depth haze and light shafts, day/night colour grading through the existing post-processing.
3. Creatures: a soft toon skin pass like the cells (rim light, subsurface-style glow, belly/back colour split) so players' designs look fun and cartoony but solid.
4. Keep the iOS rule: glow textures are DataTextures, never canvas gradients. Quality tiers (low / medium / high) from the start; iPad is the target and phones must work.

## Phase 2: Parts matter
Audit first (what each limb, mouth, tail and sense part does in play today), then fix the same way as cells:
1. **Locomotion by anatomy:** leg count, length and body mass set top speed, turn rate, jump height and stamina cost; tails help turning; fins help swimming; wings/glide parts matter. Add inertia so creatures take time to turn.
2. **Combat parts:** each attack part gets a distinct, readable effect (reach, damage type, status such as bleed / stun / poison), with hits-to-kill targets kept in `balance.js`. Defence parts (armour, spikes, horns) reduce damage or punish attackers.
3. **Senses:** make sight and hearing actually change play (sight is currently ignored, per the earlier audit).
4. **Diet and mouth** affect what you can eat and how fast, so a mouth alone is not enough.

## Phase 3: Smarter AI and danger
1. Give predators the cell-stage behaviours in 3D: stamina, committed lunges that can be dodged, giving up a chase, retreating when hurt (builds on the existing states in `combat-ai.js`).
2. Prey that flees in curves, uses cover and herd behaviour, and can be hunted by skill.
3. Pack tactics: flanking and role split (the flank helpers already exist).
4. Make predators genuinely dangerous and tune so a bite matters, with a difficulty feel check.

## Phase 4: Growth and pacing (the cell-stage lesson)
1. A real growth moment between brain levels: camera pull-back, you look much larger, smaller creatures become easy prey, a new wave of bigger threats arrives.
2. Scale speeds, camera and world size to creature size.

## Phase 5: Linking stages
Cell to creature hand-off shows your cell's design and abilities (carry over a trait, not just a skin), and the creature to tribe hand-off keeps its parts and diet.

## Order, checks and delivery
- Order: Phase 1 as a look test artifact, then Phases 2-4 in the real game, then 5.
- Every phase: pure logic in small tested modules, eslint and `node --test`, a headless browser run, a playable artifact, docs in `docs/` and the project. Push and PRs only when asked.
- Nothing can be judged on a real iPad from here; frame rate and feel need testing on the device.

## Open questions for you
1. Which matters most first: the look, or the gameplay (parts, AI, danger)?
2. Do you want the creature stage to stay third-person 3D as it is now?
3. Any specific problems you have noticed in play that I should add to the audit?
