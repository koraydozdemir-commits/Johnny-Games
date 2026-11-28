# Creature stage: parts system plan (draft)

Draft for review. Nothing here is built yet. It replaces the "parts matter" phase of `creature-stage-plan.md` with the system you described.

## 1. The system in one page

**Sections** (each is a grid, one row per part type, 4 parts per row, each one to the right stronger than the last):

| Section | Contents | Types | Parts |
|---|---|---|---|
| Mouths | Diet, Bite, Sing | 10 (3 carnivore, 4 omnivore, 3 herbivore) | 40 |
| Sensory | Eyes and ears: sight, hearing, some give Charm | 10 | 40 |
| Limbs | Legs (4 types) and arms (4 types) | 8 | 32 |
| Graspers | Hands on arms: Strike, Pose | 10 | 40 |
| Feet | On legs: Speed, Jump, Dance | 10 | 40 |
| Weapons | Horns, claws, spitters, plates: Bite, Charge, Strike, Spit | 10 | 40 |
| Details | Cosmetic parts plus wings (Glide) and stealth glands (Sneak) | 10 | 40 |

Total about 272 parts. The player never sees the word level, tiers or "starter". Parts are just named and placed in the grid.

**What a row feels like.** Each of the 4 parts is a full part in its own right, not a "+1" copy. Part 1 is the plain version, and each step to the right is the same idea evolved: more advanced and more unusual to look at, with its own name and flavour line, so it still feels like a new find and never a recolour. Rule for the art: silhouette changes at every step (a new feature, not just a bigger one).

**Unlocks**
- Mouths: you start with only the first part of each type matching your diet (4 for omnivores, 3 for carnivores, 3 for herbivores). Other diets' mouths never appear.
- Every other section: 4 random types start unlocked (at their first part). Limbs: all 4 leg types and all 4 arm types start unlocked at their first part.
- Locked parts and off-diet parts both show as an empty slot in the grid, with no preview, name or hint.
- Which 4 start unlocked is chosen once from the creature's seed and saved, so it never changes.

**Costs.** Part cost in DNA grows along the row with fixed multipliers (roughly 1 / 1.8 / 2.9 / 4.2 of the type's base cost), set in one table.

## 2. Fossils

When you open a fossil, one roll:
1. **50%: level-up.** The next part in the row of a part you currently have equipped (pick one at random among those with a next part you don't own yet).
2. **50%: new type.** A locked type in a section you can use (first part of the row), diet rules applied.
3. If the chosen outcome is impossible, do the other one.
4. If neither is possible, level up a part you own but haven't equipped.
5. If nothing at all is left, give a DNA reward.

The existing "bigger brain gives better parts" idea can stay as a soft weight on which row is picked.

## 3. Abilities only come from parts (big change to the current stage)

- Today `abilitiesOf` gives every creature free baselines (charge, dance, pose, hearing, sing, jump). Those all go.
- Guaranteed: **Bite and Sing**, both from the mouth. You can't save or leave the editor without a mouth.
- Strike: needs a grasper (hand) on an arm. Pose: from graspers. Charm: only from parts that grant it (some eyes and ears, and others). Dance, Speed and Jump: from feet. Charge, Spit and extra Strike/Bite: from weapons. Glide: wings. Sneak: stealth glands.
- **Sight:** no eyes means the whole game goes black and white with fog. Better eyes give colour, a longer view and less fog.
- **Hearing:** no ears means calls and approaching creatures aren't picked up (no warning pings on the minimap or direction hints).
- Every move button, tip and the AI must handle an ability being 0 cleanly (button hidden, no tutorial for a move you can't do).

## 4. Data and Sporepedia safety (parts identical on every save)

- One new frozen module, `creature/partdb.js`, is the only source of truth: permanent id, name, section, type, row position, slot, DNA cost, ability numbers, description, and a model recipe.
- Ids are permanent and never reused. A part is never edited after release, only added to. The module carries a `PARTDB_VERSION`.
- Models are built by pure functions of the id and fixed numbers, with no randomness and no clock, and no dependence on the creature. A test builds every part and checks a stored geometry hash, so any accidental change to a shape fails CI.
- Saves and Sporepedia entries store ids only and the `PARTDB_VERSION` they were made with.
- The random 4 starters use a seeded generator stored with the creature.

## 5. Existing saves

- Old part ids map to new ids (the current 39 parts become first or later parts of the new rows where they fit; a migration table is fixed and tested).
- Existing creatures keep everything they have, and get every first part of every row unlocked as the starter set.
- A creature's own stats are recomputed from the new tables; its look doesn't change where the old model has an equivalent.
- A save with no mouth can't exist (the editor already requires one). Old saves missing one get the first mouth of their diet.

## 6. Work plan

1. **Data first (no art).** Write the 272-entry table: row names, 4 part names each, stats, costs, descriptions. Review the list with you before any modelling.
2. **Ability rework.** Remove free baselines, make every system read abilities as 0, add the black and white plus fog sight effect, and handle hearing.
3. **Unlock and fossil logic** as small tested pure modules (seeded starters, the 50/50 roll, the fallbacks).
4. **Editor grids.** One grid per section with empty slots for locked parts, no level labels, and diet filtering for mouths.
5. **Model families.** A builder per row that takes the position in the row, so the 4 steps are designed together and look clearly different. Do mouths first, then one section at a time.
6. **Migration and tests,** including the geometry hashes, the fossil rolls, old saves and Sporepedia-safe ids.
7. **Playable artifact** after each section, so you can look before the next one.

## 7. Questions still open

1. With no feet or legs, what should movement be (slither at a slow base speed, or no movement)?
2. With no ears, is "no warning of approaching creatures" what you want, or should hearing also affect something else (singing and calls)?
3. Do you want to see the full list of row and part names for approval before any modelling starts? (I'd suggest yes, one section at a time.)
