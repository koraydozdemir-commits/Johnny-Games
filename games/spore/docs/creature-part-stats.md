# Creature parts: stats and DNA prices

Source of truth: `creature/parts/stats.js` (checked by `tests/part-balance.test.mjs`). Levels run 1 to 5; a creature's level in an ability is the best any single part gives, not a sum.

## Rules
- Only **Bite** and **Sing** are guaranteed (every mouth gives both). Every hand gives **Strike** and **Pose**. Everything else (charge, spit, charm, dance, sight, hearing, sneak, jump, glide, speed, health) has to come from a part.
- Within a row each part is at least as good as the one before, and costs more DNA (about 1x, 1.8x, 2.9x, 4.2x the row's base).
- Specialist rows start high and reach 5. All-rounders start low and stop at 4. Only a few rows per ability reach 5.
- Only carnivore mouths reach Bite 5.
- The row's base price follows its overall strength, so stronger rows cost more.

## Who reaches 5
- Bite: Dread Maw, Hive Tyrant Jaws
- Sing: Choir Trunk
- Sight: Crown Scopes
- Charm: Dazzle Eyes
- Hearing: Echo Dishes
- Strike: Reaper Claws, Gleam Scythes
- Pose: Peacock Hands
- Jump: Rocket Springs
- Speed: Blaze Paws
- Dance: Festival Feet
- Charge: Crown Antlers
- Health: Crystal Shell
- Spit: Storm Sac
- Glide: Aurora Wings
- Sneak: Shade Glands

## Mouths

| Part | Stats | DNA |
|---|---|---|
| Needle Fangs (carnivore) | Bite 2, Sing 1 | 11 |
| Viper Fangs | Bite 3, Sing 1 | 20 |
| Saber Jaws | Bite 4, Sing 1 | 32 |
| Dread Maw | Bite 5, Sing 1, Strike 1 | 46 |
| Hook Beak (carnivore) | Bite 2, Sing 1 | 12 |
| Raptor Bill | Bite 3, Sing 1 | 22 |
| Rend Beak | Bite 4, Sing 2, Strike 1 | 35 |
| Gale Beak | Bite 4, Sing 2, Strike 2, Pose 1 | 50 |
| Pincer Chomp (carnivore) | Bite 2, Sing 1 | 13 |
| Scissor Jaws | Bite 3, Sing 1, Strike 1 | 23 |
| Reaper Mandibles | Bite 4, Sing 1, Strike 2 | 38 |
| Hive Tyrant Jaws | Bite 5, Sing 1, Strike 2 | 55 |
| Snuffle Snout (omnivore) | Bite 1, Sing 1 | 10 |
| Truffle Hound | Bite 2, Sing 2 | 18 |
| Gourmand's Muzzle | Bite 2, Sing 3 | 29 |
| Bellow Maw | Bite 3, Sing 4, Charm 1 | 42 |
| Duck Bill (omnivore) | Bite 1, Sing 1 | 11 |
| Gleaner Bill | Bite 1, Sing 2, Charm 1 | 20 |
| Spoonbill | Bite 2, Sing 2, Charm 1 | 32 |
| Crooner Bill | Bite 2, Sing 4, Charm 2 | 46 |
| Lick Tongue (omnivore) | Bite 1, Sing 1 | 13 |
| Whip Tongue | Bite 1, Sing 1, Charm 2, Sneak 1 | 23 |
| Lasher | Bite 2, Sing 1, Charm 3, Sneak 1 | 38 |
| Siren Tongue | Bite 2, Sing 2, Charm 4, Sneak 2 | 55 |
| Chomp Snout (omnivore) | Bite 2, Sing 1 | 11 |
| Grinding Snout | Bite 3, Sing 1 | 20 |
| Boar Snout | Bite 3, Sing 1, Charge 1 | 32 |
| Mammoth Maw | Bite 4, Sing 2, Charge 2 | 46 |
| Nibble Beak (herbivore) | Bite 1, Sing 1 | 9 |
| Sprout Shears | Bite 2, Sing 1 | 16 |
| Leaf Cutters | Bite 2, Sing 2 | 26 |
| Harvester Beak | Bite 3, Sing 2, Health 1 | 38 |
| Grinder Plates (herbivore) | Bite 1, Sing 1 | 10 |
| Millstone Mouth | Bite 1, Sing 1, Health 1 | 18 |
| Cud Crusher | Bite 2, Sing 1, Health 2 | 29 |
| Titan Mill | Bite 2, Sing 2, Health 3 | 42 |
| Flute Beak (herbivore) | Bite 1, Sing 2 | 12 |
| Reed Piper | Bite 1, Sing 3, Charm 1 | 22 |
| Trumpet Trunk | Bite 1, Sing 4, Charm 2 | 35 |
| Choir Trunk | Bite 2, Sing 5, Charm 3 | 50 |

## Sensory organs (eyes and ears)

| Part | Stats | DNA |
|---|---|---|
| Button Eyes | Sight 2 | 8 |
| Lantern Eyes | Sight 3 | 14 |
| Prism Eyes | Sight 3, Charm 1 | 23 |
| Halo Gaze | Sight 4, Charm 1, Pose 1 | 34 |
| Peeper Stalks | Sight 2, Pose 1 | 10 |
| Periscope Eyes | Sight 3, Pose 1 | 18 |
| Swivel Scopes | Sight 4, Pose 2 | 29 |
| Crown Scopes | Sight 5, Pose 2 | 42 |
| Dot Eyes | Sight 1, Sneak 1 | 10 |
| Mosaic Eyes | Sight 2, Hearing 1, Sneak 1 | 18 |
| Facet Domes | Sight 3, Hearing 1, Sneak 2 | 29 |
| Jewel Domes | Sight 4, Hearing 2, Sneak 2 | 42 |
| Soft Eyes | Sight 1, Charm 1 | 11 |
| Doe Eyes | Sight 2, Charm 3 | 20 |
| Starry Eyes | Sight 2, Charm 4 | 32 |
| Dazzle Eyes | Sight 3, Charm 5 | 46 |
| Slit Eyes | Sight 2, Sneak 1 | 10 |
| Cat Eyes | Sight 3, Sneak 1 | 18 |
| Hawk Eyes | Sight 4, Sneak 2 | 29 |
| Night Eyes | Sight 4, Sneak 3 | 42 |
| Twitchers | Sight 1, Hearing 2, Sneak 1 | 11 |
| Feelers | Sight 1, Hearing 3, Sneak 1 | 20 |
| Plume Antennae | Sight 2, Hearing 3, Sneak 2 | 32 |
| Radar Antennae | Sight 2, Hearing 4, Sneak 2 | 46 |
| Small Ears | Hearing 1, Sing 1 | 9 |
| Leaf Ears | Hearing 2, Sing 1 | 16 |
| Fan Ears | Hearing 3, Sing 2 | 26 |
| Great Fans | Hearing 4, Sing 2, Charm 1 | 38 |
| Nub Ears | Hearing 2 | 9 |
| Bat Ears | Hearing 3 | 16 |
| Dish Ears | Hearing 4, Sneak 1 | 26 |
| Echo Dishes | Hearing 5, Sneak 1 | 38 |
| Tufts | Hearing 1, Charm 1 | 9 |
| Tuft Ears | Hearing 2, Charm 1 | 16 |
| Feather Tufts | Hearing 3, Charm 2 | 26 |
| Plume Ears | Hearing 3, Charm 3 | 38 |
| Brow Gem | Sight 1, Hearing 1, Charm 1 | 13 |
| Sparkle Eye | Sight 2, Hearing 1, Charm 2 | 23 |
| Crystal Eye | Sight 3, Hearing 2, Charm 2, Pose 1 | 38 |
| Seer Eye | Sight 4, Hearing 3, Charm 3, Pose 2 | 55 |

## Graspers (hands)

| Part | Stats | DNA |
|---|---|---|
| Soft Paws | Strike 1, Pose 1, Sneak 1 | 12 |
| Finger Paws | Strike 1, Pose 2, Sneak 1 | 22 |
| Clever Hands | Strike 2, Pose 3, Sneak 1, Charm 1 | 35 |
| Weaver Hands | Strike 2, Pose 4, Sneak 1, Charm 2 | 50 |
| Hook Claws | Strike 2, Pose 1 | 11 |
| Raptor Claws | Strike 3, Pose 1 | 20 |
| Slasher Claws | Strike 4, Pose 1 | 32 |
| Reaper Claws | Strike 5, Pose 1 | 46 |
| Nip Pincers | Strike 2, Pose 1 | 12 |
| Crab Pincers | Strike 3, Pose 1, Health 1 | 22 |
| Crusher Claws | Strike 4, Pose 1, Health 1 | 35 |
| Titan Pincers | Strike 4, Pose 1, Health 2 | 50 |
| Thorn Blades | Strike 2, Pose 1, Sneak 1 | 13 |
| Scythes | Strike 3, Pose 1, Sneak 1 | 23 |
| Mantis Blades | Strike 4, Pose 2, Sneak 1 | 38 |
| Gleam Scythes | Strike 5, Pose 2, Sneak 2 | 55 |
| Flipper Mitts | Strike 1, Pose 1, Charm 1 | 12 |
| Padded Mitts | Strike 1, Pose 1, Charm 2 | 22 |
| Dancer Hands | Strike 1, Pose 2, Charm 3 | 35 |
| Grace Hands | Strike 2, Pose 3, Charm 4 | 50 |
| Wriggle Tips | Strike 1, Pose 1, Charm 1, Sneak 1 | 13 |
| Tentacle Hands | Strike 2, Pose 1, Charm 1, Sneak 1 | 23 |
| Octo Arms | Strike 2, Pose 1, Charm 2, Sneak 1 | 38 |
| Kraken Grips | Strike 3, Pose 2, Charm 2, Sneak 2 | 55 |
| Knuckle Fists | Strike 2, Pose 1, Health 1 | 12 |
| Stone Fists | Strike 3, Pose 1, Health 1 | 22 |
| Hammer Fists | Strike 3, Pose 1, Health 2 | 35 |
| Quake Fists | Strike 4, Pose 1, Health 3 | 50 |
| Pick Talons | Strike 2, Pose 1, Sneak 1 | 12 |
| Hawk Grips | Strike 3, Pose 1, Sneak 1 | 22 |
| Eagle Talons | Strike 3, Pose 2, Sneak 1 | 35 |
| Thunder Talons | Strike 4, Pose 2, Sneak 2 | 50 |
| Feather Tips | Strike 1, Pose 2 | 11 |
| Quill Hands | Strike 1, Pose 3 | 20 |
| Plume Hands | Strike 1, Pose 4, Charm 1 | 32 |
| Peacock Hands | Strike 2, Pose 5, Charm 2 | 46 |
| Stud Fists | Strike 2, Pose 1, Health 1 | 13 |
| Thorn Gloves | Strike 3, Pose 1, Health 1 | 23 |
| Spike Gauntlets | Strike 4, Pose 2, Health 1 | 38 |
| Hedgehog Gauntlets | Strike 4, Pose 3, Health 2 | 55 |

## Feet

| Part | Stats | DNA |
|---|---|---|
| Round Pads | Speed 1, Jump 1 | 10 |
| Toe Pads | Speed 2, Jump 1 | 18 |
| Bounce Hooves | Speed 3, Jump 2 | 29 |
| Thunder Hooves | Speed 4, Jump 3 | 42 |
| Paddle Toes | Speed 1, Dance 1 | 10 |
| Flipper Feet | Speed 2, Dance 1 | 18 |
| Fan Feet | Speed 3, Jump 1, Dance 1 | 29 |
| Tide Flippers | Speed 4, Jump 1, Dance 2 | 42 |
| Pick Toes | Speed 1, Jump 1, Sneak 1 | 10 |
| Perch Talons | Speed 2, Jump 2, Sneak 1 | 18 |
| Hunter Talons | Speed 2, Jump 3, Sneak 1 | 29 |
| Ember Talons | Speed 3, Jump 3, Sneak 2 | 42 |
| Coil Feet | Jump 2 | 10 |
| Spring Feet | Speed 1, Jump 3 | 18 |
| Boing Feet | Speed 1, Jump 4 | 29 |
| Rocket Springs | Speed 2, Jump 5 | 42 |
| Paw Feet | Speed 2 | 9 |
| Cat Paws | Speed 3 | 16 |
| Racer Paws | Speed 4 | 26 |
| Blaze Paws | Speed 5, Jump 1 | 38 |
| Stump Feet | Speed 1, Health 1 | 10 |
| Stomper Feet | Speed 1, Health 2 | 18 |
| Boulder Feet | Speed 2, Health 3 | 29 |
| Quake Feet | Speed 2, Health 4 | 42 |
| Twinkle Toes | Dance 2 | 10 |
| Ribbon Toes | Speed 1, Dance 3 | 18 |
| Swirl Toes | Speed 1, Jump 1, Dance 4 | 29 |
| Festival Feet | Speed 2, Jump 1, Dance 5 | 42 |
| Grip Toes | Jump 2 | 10 |
| Sticky Toes | Jump 3, Sneak 1 | 18 |
| Gecko Pads | Speed 1, Jump 3, Sneak 1 | 29 |
| Cling Pads | Speed 1, Jump 4, Sneak 2 | 42 |
| Wide Feet | Speed 1, Dance 1 | 10 |
| Snow Paddles | Speed 2, Dance 1 | 18 |
| Drift Shoes | Speed 3, Dance 1, Health 1 | 29 |
| Glacier Shoes | Speed 3, Dance 2, Health 2 | 42 |
| Split Toes | Speed 1, Jump 1 | 10 |
| Goat Hooves | Speed 2, Jump 2 | 18 |
| Cliff Hooves | Speed 2, Jump 3 | 29 |
| Ember Hooves | Speed 3, Jump 4 | 42 |

## Weapons

| Part | Stats | DNA |
|---|---|---|
| Nub Horns | Charge 2 | 10 |
| Ram Horns | Charge 3 | 18 |
| Lance Horns | Charge 4 | 29 |
| Crown Antlers | Charge 5, Pose 1 | 42 |
| Prickles | Strike 1, Health 1 | 10 |
| Quills | Strike 2, Health 1 | 18 |
| Needle Spines | Strike 3, Health 2 | 29 |
| Glass Spines | Strike 4, Health 2 | 42 |
| Back Scutes | Health 2 | 10 |
| Bony Plates | Health 3 | 18 |
| Armour Plates | Health 4, Pose 1 | 29 |
| Crystal Shell | Health 5, Pose 2 | 42 |
| Spit Sac | Spit 2 | 10 |
| Acid Sac | Spit 3 | 18 |
| Venom Gland | Spit 4 | 29 |
| Storm Sac | Spit 5 | 42 |
| Tail Knob | Strike 1, Health 1 | 10 |
| Spiked Club | Strike 2, Health 1 | 18 |
| Mace Tail | Strike 3, Health 1 | 29 |
| Hammer Tail | Strike 4, Health 2, Charge 1 | 42 |
| Barb | Strike 1, Spit 1 | 11 |
| Stinger | Strike 2, Spit 1 | 20 |
| Scorpion Tail | Strike 3, Spit 2 | 32 |
| Wraith Sting | Strike 4, Spit 3 | 46 |
| Shoulder Tusk | Charge 1, Strike 1 | 10 |
| Shoulder Horns | Charge 2, Strike 1 | 18 |
| Raider Horns | Charge 3, Strike 2 | 29 |
| Warlord Horns | Charge 4, Strike 2 | 42 |
| Goo Pod | Spit 1, Sneak 1 | 10 |
| Goo Gun | Spit 2, Sneak 1 | 18 |
| Slime Cannon | Spit 3, Sneak 1 | 29 |
| Plasma Launcher | Spit 4, Sneak 2 | 42 |
| Fin Blades | Strike 1, Sneak 1 | 10 |
| Razor Fins | Strike 2, Sneak 1 | 18 |
| Wave Cutters | Strike 3, Sneak 1 | 29 |
| Tide Blades | Strike 4, Sneak 2 | 42 |
| Thick Skull | Charge 1, Health 1 | 11 |
| Bone Dome | Charge 2, Health 1 | 20 |
| Ram Skull | Charge 3, Health 2 | 32 |
| Anvil Skull | Charge 4, Health 3 | 46 |

## Details

| Part | Stats | DNA |
|---|---|---|
| Flap Stubs | Glide 1 | 10 |
| Skin Wings | Glide 2, Speed 1 | 18 |
| Feather Wings | Glide 3, Speed 1, Pose 1 | 29 |
| Aurora Wings | Glide 5, Speed 1, Pose 2, Charm 1 | 42 |
| Musk Glands | Sneak 1 | 8 |
| Mist Glands | Sneak 2 | 14 |
| Veil Glands | Sneak 3 | 23 |
| Shade Glands | Sneak 5 | 34 |
| Ridge Fin | Looks only | 6 |
| Back Fin | Looks only | 11 |
| Sail Fin | Looks only | 17 |
| Wave Fin | Looks only | 25 |
| Tuft Crest | Pose 1 | 6 |
| Feather Crest | Pose 1 | 11 |
| Fan Crest | Pose 2 | 17 |
| Royal Crest | Pose 2, Charm 1 | 25 |
| Neck Ruff | Pose 1 | 7 |
| Frill | Pose 2 | 13 |
| Sun Frill | Pose 2, Charm 1 | 20 |
| Halo Frill | Pose 3, Charm 2 | 29 |
| Tail Tuft | Dance 1 | 8 |
| Tail Plumes | Dance 2 | 14 |
| Long Plumes | Dance 3, Pose 1 | 23 |
| Peacock Train | Dance 4, Pose 2, Charm 1 | 34 |
| Glow Bulb | Charm 1 | 7 |
| Lure Light | Charm 1 | 13 |
| Lantern Lure | Charm 2 | 20 |
| Star Lure | Charm 3, Pose 1 | 29 |
| Gem Studs | Pose 1 | 7 |
| Gem Row | Pose 1 | 13 |
| Crystal Row | Pose 2, Charm 1 | 20 |
| Prism Row | Pose 2, Charm 2 | 29 |
| Ridge Sail | Pose 1 | 7 |
| Desert Sail | Pose 2 | 13 |
| Sky Sail | Pose 3 | 20 |
| Dream Sail | Pose 3, Charm 1 | 29 |
| Moss Patch | Looks only | 6 |
| Bud Garden | Looks only | 11 |
| Flower Meadow | Looks only | 17 |
| Bloom Garden | Looks only | 25 |

