# Creature studio

A unique moving animal for every animal on California's endangered species
list: 225 of them. Made 2026-12-11. Nothing needs doing with this now.

## Where to put it

    /Users/evan/Documents/evanland/publiclands/handoff/creature-studio/

## See it

    cd creature-studio
    python3 -m http.server 8000
    # open http://localhost:8000/gallery.html

## How it works

Every animal is a **body template** plus a **recipe**.

- `templates.js` holds 48 small ink-line bodies. Birds alone have fourteen:
  condor, eagle, hawk, falcon, kite, owl, albatross-type seabird, murrelet,
  pelican, goose and swan, wader, crane, grouse, songbird. Others include
  butterfly, skipper, moth, bee, fly, beetle, grasshopper, snail, abalone,
  sea star, shrimp, crayfish, salmon-type fish, sturgeon, pupfish, shark,
  salamander, frog, sea turtle, tortoise, lizard, snake, big cat, fox, wolf,
  weasel, sheep, kangaroo rat, rodent, rabbit, bat, seal, otter, whale.
- Each body has optional details a recipe can switch on: a salmon's hooked
  jaw and small back fin, a razorback sucker's hump, a falcon's dark hood,
  a hawk's banded tail, a spotted owl's spots, a humpback's long flippers
  and throat grooves, an elephant seal's nose, a blue butterfly's orange
  hindwing band.
- `recipes.txt` has one line per animal: which body, three colours, which
  optional marks (spots, stripes, a cap, a tail tuft, an orca's white patch)
  and how big. It is plain text and meant to be edited.
- `roster.py` is the list of animals, read from CDFW's October 2026 list.
- `python3 build_animals.py` joins them into `animals.js` and refuses to
  finish if any animal has no recipe. It also writes `drawing-queue.md`.
- `studio.js` turns one animal into one moving element (`makeAnimal`).
  `studio.css` is the motion.

Populations of the same species (the steelhead runs, the tiger salamander
populations) share a recipe and get a small colour shift so no two are
identical.

## Rarest first

Each animal has a tier: 1 endangered (112), 2 threatened (74), 3 candidate
or proposed (21), 4 everything else (18). The rarest are meant to get the
most care:

- `drawing-queue.md` lists every animal in that order.
- To give an animal its own hand drawing, save `overrides/<id>.svg` and pass
  it to `makeAnimal` as `override`. The template stays as the fallback.
- Tier 1 is where hand drawings, special movement and a short story belong
  first. Tiers 3 and 4 can stay on templates.

## What this is and is not

- Every recipe is a first pass from general knowledge of the animal, not
  from photos. Colours and marks will be wrong for some. Check each against
  a reference photo before it is treated as final.
- A few animals still use a stand-in body: the ringtail is on the fox, the
  shrew, vole, woodrat and mountain beaver share the rodent, the tadpole
  shrimp is on the shrimp, the legless lizard is on the snake, and the
  sculpin, goby and stickleback are on the general fish.
- The roster's statuses were read from the CDFW PDF and match its totals
  except state endangered, which is one high. The map's database is the
  source of record once it is built.
- The gallery was loaded in Chrome: 225 animals, no script errors. It has
  not been tried inside the map.

`LATER.md` is a brief for when you want to take this further.

## Plants

All 305 plants on the state's list (291 listed now, plus 14 that are delisted
or only candidates) have their own moving drawing too. They work the same
way as the animals, with their own four files:

- `plant-templates.js` holds 38 plant shapes: cypress, pine, Joshua tree,
  manzanita, shrub, nolina, daisy, thistle, tarplant, milk-vetch, lupine,
  clover, buckwheat, spineflower, mustard, cress, mint, paintbrush,
  bird's-beak, monkeyflower, larkspur, checkerbloom, clarkia, phlox, cup
  flower, umbel, fiddleneck, bedstraw, saltbush, vine, lily, fritillary,
  mariposa lily, brodiaea, orchid, dudleya, cactus, grass.
- `plant-recipes.txt` has one line per plant: shape, flower colour, leaf
  colour, accent colour, details, size.
- `plants_roster.py` is the list itself, read from the state's October 2026
  plant list. Its counts match the document's printed totals.
- `python3 build_plants.py` joins them into `plants.js` and writes
  `plant-drawing-queue.md`. It stops if a plant has no recipe.

Plants do not travel, and no two move alike. The shape sets the kind of
motion: trees and shrubs lean slowly, stemmed flowers swing from a fixed
base, grasses shiver, low mats flutter, succulents stay still. Bigger plants
swing slower. Each plant also has a setting (`wind` in `plants.js`): coast
and dune plants get gusts, marsh and vernal pool plants are calm, mountain
plants are brisk, desert plants are still with a rare gust. The setting is a
first pass read from each plant's name in `build_plants.py`; replace it with
real habitat when the species data has it. Each flower breathes on its own
clock, and now and then a seed lifts off or a petal falls
(`{ drift: false }` turns that off).
Use the same maker: `makeAnimal(plant, { anchor: 'base' })` stands the plant
on its point (`makePlant` is the same function under another name).

Plant risk levels: 1 endangered (199), 2 threatened (42), 3 rare or
candidate (52), 4 delisted (12). "Rare" is a state status that only plants
have.

## Halos

Every animal and plant in levels 1 to 3 gets a soft glow behind it, coloured
by risk: red for endangered, amber for threatened, pale yellow for rare,
candidate or proposed. Level 4 has none. The glow is deliberately quiet: it pulses slowly, is a little stronger
on the endangered ones, and travels with the animal.

- On by default. `makeAnimal(a, { halo: false })` turns it off for one.
- Add the class `cr-layer-nohalo` to the layer's container to hide them all.
- Colours are in `HALO` in `studio.js`; strength and speed are the
  `.cr-halo-1/2/3` rules in `studio.css`.
- Pass `onClick` to make one clickable. That is where the map opens the
  species card or page.

When more are in view than the map can show, keep the level 1 ones first.
