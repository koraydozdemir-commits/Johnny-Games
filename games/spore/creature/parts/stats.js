/**
 * What every part does, in one place. This is the balance sheet: change a number here and nothing else.
 *
 * Each part row has a DNA base price and four levels (left to right in the editor). A level is written
 * as a list of ability levels, e.g. "bite4 sing1 strike1". Levels run 1-5 and a creature's level in an
 * ability is the best any of its parts gives (not a sum), so one good part decides it.
 *
 * Rules the numbers follow (checked in tests/part-balance.test.mjs):
 *  - Every mouth gives bite and sing: they are the only abilities a creature is guaranteed.
 *  - Every grasper gives strike and pose. Nothing else is free: charge, dance, spit, charm, sight,
 *    hearing, sneak, jump, glide, speed and health all have to come from a part.
 *  - Within a row every level is at least as good as the one before, and the total improves.
 *  - Specialist rows start high and top out at 5; all-rounders start low and top out at 4.
 *  - Only one or two rows per ability reach 5, so a 5 is a real choice.
 *  - Omnivore and herbivore mouths never out-bite a carnivore (bite 5 is carnivore only).
 */

/** DNA price multipliers for levels 1..4 of a row. */
export const LEVEL_PRICE = [1, 1.8, 2.9, 4.2];
export const dnaPrice = (base, level) => Math.round(base * LEVEL_PRICE[level]);

export const PART_STATS = {
  mouths: {
    // Carnivores
    fang: { base: 11, levels: ["bite2 sing1", "bite3 sing1", "bite4 sing1", "bite5 sing1 strike1"] },
    hook: { base: 12, levels: ["bite2 sing1", "bite3 sing1", "bite4 sing2 strike1", "bite4 sing2 strike2 pose1"] },
    mandible: { base: 13, levels: ["bite2 sing1", "bite3 sing1 strike1", "bite4 sing1 strike2", "bite5 sing1 strike2"] },
    // Omnivores
    snuffler: { base: 10, levels: ["bite1 sing1", "bite2 sing2", "bite2 sing3", "bite3 sing4 charm1"] },
    bill: { base: 11, levels: ["bite1 sing1", "bite1 sing2 charm1", "bite2 sing2 charm1", "bite2 sing4 charm2"] },
    tongue: { base: 13, levels: ["bite1 sing1", "bite1 sing1 charm2 sneak1", "bite2 sing1 charm3 sneak1", "bite2 sing2 charm4 sneak2"] },
    tusker: { base: 11, levels: ["bite2 sing1", "bite3 sing1", "bite3 sing1 charge1", "bite4 sing2 charge2"] },
    // Herbivores
    nibbler: { base: 9, levels: ["bite1 sing1", "bite2 sing1", "bite2 sing2", "bite3 sing2 health1"] },
    millstone: { base: 10, levels: ["bite1 sing1", "bite1 sing1 health1", "bite2 sing1 health2", "bite2 sing2 health3"] },
    piper: { base: 12, levels: ["bite1 sing2", "bite1 sing3 charm1", "bite1 sing4 charm2", "bite2 sing5 charm3"] },
  },
  senses: {
    lantern: { base: 8, levels: ["sight2", "sight3", "sight3 charm1", "sight4 charm1 pose1"] },
    periscope: { base: 10, levels: ["sight2 pose1", "sight3 pose1", "sight4 pose2", "sight5 pose2"] },
    mosaic: { base: 10, levels: ["sight1 sneak1", "sight2 hearing1 sneak1", "sight3 hearing1 sneak2", "sight4 hearing2 sneak2"] },
    dazzle: { base: 11, levels: ["sight1 charm1", "sight2 charm3", "sight2 charm4", "sight3 charm5"] },
    hunter: { base: 10, levels: ["sight2 sneak1", "sight3 sneak1", "sight4 sneak2", "sight4 sneak3"] },
    feelers: { base: 11, levels: ["sight1 hearing2 sneak1", "sight1 hearing3 sneak1", "sight2 hearing3 sneak2", "sight2 hearing4 sneak2"] },
    leafear: { base: 9, levels: ["hearing1 sing1", "hearing2 sing1", "hearing3 sing2", "hearing4 sing2 charm1"] },
    bat: { base: 9, levels: ["hearing2", "hearing3", "hearing4 sneak1", "hearing5 sneak1"] },
    tuft: { base: 9, levels: ["hearing1 charm1", "hearing2 charm1", "hearing3 charm2", "hearing3 charm3"] },
    gem: { base: 13, levels: ["sight1 hearing1 charm1", "sight2 hearing1 charm2", "sight3 hearing2 charm2 pose1", "sight4 hearing3 charm3 pose2"] },
  },
  hands: {
    nimble: { base: 12, levels: ["strike1 pose1 sneak1", "strike1 pose2 sneak1", "strike2 pose3 sneak1 charm1", "strike2 pose4 sneak1 charm2"] },
    claw: { base: 11, levels: ["strike2 pose1", "strike3 pose1", "strike4 pose1", "strike5 pose1"] },
    pincer: { base: 12, levels: ["strike2 pose1", "strike3 pose1 health1", "strike4 pose1 health1", "strike4 pose1 health2"] },
    blade: { base: 13, levels: ["strike2 pose1 sneak1", "strike3 pose1 sneak1", "strike4 pose2 sneak1", "strike5 pose2 sneak2"] },
    mitt: { base: 12, levels: ["strike1 pose1 charm1", "strike1 pose1 charm2", "strike1 pose2 charm3", "strike2 pose3 charm4"] },
    tentacle: { base: 13, levels: ["strike1 pose1 charm1 sneak1", "strike2 pose1 charm1 sneak1", "strike2 pose1 charm2 sneak1", "strike3 pose2 charm2 sneak2"] },
    fist: { base: 12, levels: ["strike2 pose1 health1", "strike3 pose1 health1", "strike3 pose1 health2", "strike4 pose1 health3"] },
    talon: { base: 12, levels: ["strike2 pose1 sneak1", "strike3 pose1 sneak1", "strike3 pose2 sneak1", "strike4 pose2 sneak2"] },
    plume: { base: 11, levels: ["strike1 pose2", "strike1 pose3", "strike1 pose4 charm1", "strike2 pose5 charm2"] },
    spikefist: { base: 13, levels: ["strike2 pose1 health1", "strike3 pose1 health1", "strike4 pose2 health1", "strike4 pose3 health2"] },
  },
  feet: {
    hoof: { base: 10, levels: ["speed1 jump1", "speed2 jump1", "speed3 jump2", "speed4 jump3"] },
    webbed: { base: 10, levels: ["speed1 dance1", "speed2 dance1", "speed3 jump1 dance1", "speed4 jump1 dance2"] },
    talon: { base: 10, levels: ["speed1 jump1 sneak1", "speed2 jump2 sneak1", "speed2 jump3 sneak1", "speed3 jump3 sneak2"] },
    spring: { base: 10, levels: ["jump2", "speed1 jump3", "speed1 jump4", "speed2 jump5"] },
    sprinter: { base: 9, levels: ["speed2", "speed3", "speed4", "speed5 jump1"] },
    stomper: { base: 10, levels: ["speed1 health1", "speed1 health2", "speed2 health3", "speed2 health4"] },
    dancer: { base: 10, levels: ["dance2", "speed1 dance3", "speed1 jump1 dance4", "speed2 jump1 dance5"] },
    climber: { base: 10, levels: ["jump2", "jump3 sneak1", "speed1 jump3 sneak1", "speed1 jump4 sneak2"] },
    snowshoe: { base: 10, levels: ["speed1 dance1", "speed2 dance1", "speed3 dance1 health1", "speed3 dance2 health2"] },
    cloven: { base: 10, levels: ["speed1 jump1", "speed2 jump2", "speed2 jump3", "speed3 jump4"] },
  },
  weapons: {
    horn: { base: 10, levels: ["charge2", "charge3", "charge4", "charge5 pose1"] },
    spines: { base: 10, levels: ["strike1 health1", "strike2 health1", "strike3 health2", "strike4 health2"] },
    plates: { base: 10, levels: ["health2", "health3", "health4 pose1", "health5 pose2"] },
    spitter: { base: 10, levels: ["spit2", "spit3", "spit4", "spit5"] },
    club: { base: 10, levels: ["strike1 health1", "strike2 health1", "strike3 health1", "strike4 health2 charge1"] },
    stinger: { base: 11, levels: ["strike1 spit1", "strike2 spit1", "strike3 spit2", "strike4 spit3"] },
    shoulder: { base: 10, levels: ["charge1 strike1", "charge2 strike1", "charge3 strike2", "charge4 strike2"] },
    goo: { base: 10, levels: ["spit1 sneak1", "spit2 sneak1", "spit3 sneak1", "spit4 sneak2"] },
    fin: { base: 10, levels: ["strike1 sneak1", "strike2 sneak1", "strike3 sneak1", "strike4 sneak2"] },
    bonehead: { base: 11, levels: ["charge1 health1", "charge2 health1", "charge3 health2", "charge4 health3"] },
  },
  details: {
    wings: { base: 10, levels: ["glide1", "glide2 speed1", "glide3 speed1 pose1", "glide5 speed1 pose2 charm1"] },
    glands: { base: 8, levels: ["sneak1", "sneak2", "sneak3", "sneak5"] },
    fins: { base: 6, levels: ["", "", "", ""] },
    crest: { base: 6, levels: ["pose1", "pose1", "pose2", "pose2 charm1"] },
    frill: { base: 7, levels: ["pose1", "pose2", "pose2 charm1", "pose3 charm2"] },
    plumes: { base: 8, levels: ["dance1", "dance2", "dance3 pose1", "dance4 pose2 charm1"] },
    glow: { base: 7, levels: ["charm1", "charm1", "charm2", "charm3 pose1"] },
    gems: { base: 7, levels: ["pose1", "pose1", "pose2 charm1", "pose2 charm2"] },
    sail: { base: 7, levels: ["pose1", "pose2", "pose3", "pose3 charm1"] },
    moss: { base: 6, levels: ["", "", "", ""] },
  },
};

/** "bite4 sing1" -> { bite: 4, sing: 1 } */
export function parseLevel(text) {
  const out = {};
  for (const m of text.matchAll(/([a-z]+)(\d)/g)) out[m[1]] = +m[2];
  return out;
}

/** How much one level of each ability is worth when judging a part's overall strength. */
export const ABILITY_WEIGHT = { bite: 1, strike: 1, charge: 1, spit: 1, charm: 1, speed: 0.9, jump: 0.9, glide: 0.9, sneak: 0.9, health: 0.9, sing: 0.7, dance: 0.7, pose: 0.7, sight: 0.7, hearing: 0.7 };
export const partPower = (ab) => Object.entries(ab).reduce((n, [k, v]) => n + (ABILITY_WEIGHT[k] || 1) * v, 0);
