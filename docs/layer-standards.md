# Layer standards

The map is meant to carry many layers and stay readable and fast. These are the rules that keep it so. What a script
can check is checked: `npm run check:standards` (also part of `npm run registry`, so of `dev`, `build`, `typecheck`
and CI) fails when a manifest breaks a rule marked **checked**. Draw time needs a browser: `npm run check:perf`.

## Kinds of layer

| `kind` | What it is | Panel fold | How it is drawn |
|---|---|---|---|
| `jurisdiction` | An agency's area of authority | Oversight | A line with its own style; a faint tint at most |
| `designation` | A protected or special area | Designations | A light diagonal hatch |
| `species` | Listed species: one general area per taxon | Nature | Nothing until a species is picked: then that species' area alone, a soft fill and a clear edge in the theme's Nature colour. No wash, no range outlines, no range names. |
| `plain` (or none) | Anything else | The module its manifest names (`module`: leases, lands, oversight, nature or water); Lands if it names none | Its manifest says |

A jurisdiction carries its agency in the manifest: `agency.name`, `agency.role` (one plain line on what it regulates
or permits), `agency.url` and `agency.boundary` (where the line comes from). Name and website may differ per feature
(a county, a water board region); `npm run layer:new` writes them into each feature. **Checked.**

## Context

A polygon layer with a `context` block answers "what applies here" whether or not it is switched on:

- **For a tap**, a worker holds each context layer's simplified shapes (`layers/<id>/data/context.geojson`) and
  answers off the main thread. The shapes are fetched the first time anything is asked, never before.
- **For a lease or a land unit** (or any other list of sites a build adds), the answer is joined at build time into one small file per kind of site
  (`scripts/build-context.mjs`, `npm run context:units`).
- A place within the layer's `context.edge` metres of the line is "at the edge of" it, never a hard yes or no. The
  edge band is at least four times the tolerance the shapes were simplified to, and at least 250 m for a lease (one
  approximate point).
- Species areas are general, so their shapes are simplified much harder (animals to about 2 km; a listed population's
  boundary and critical habitat to about 500 m) and their edge band is a little wider than that tolerance (2.7 km for
  animals, 1 km for plants, 500 m for critical habitat) rather than four times it: wide enough that the simplified
  line can never turn a no into a yes, not so wide that a salmon run is "at the edge" far outside its watershed.
- Answers are grouped: **Oversight**, **Designations**, **Nature** (`context.group`). A species line carries its own
  text (status, and how its area was drawn) and links to its page; critical habitat comes first, then areas by rung,
  then by name. A short list shows eight species and "Show all". Land units are joined against agencies and
  designations only.
- A context list is headed **Oversight**. It carries no caution sentence: the map's cautions are gathered on the
  Disclaimers page (`/disclaimers`), which says agency boundaries are published approximations, not legal
  determinations.

## Drawing language

Colours and patterns already spoken for:

| Thing | Look | Rule |
|---|---|---|
| Public land | Green fills (`#2f6b3a`, `#86ad72`, `#b3cf98`, `#9cc2ad`) | No boundary or hatch in hue 70 to 170 degrees (saturation over 25%). **Checked.** |
| Lease marks | Gold (`#d2b06a`) with a dark outline | No boundary or hatch in hue 28 to 58 degrees (saturation over 40%). **Checked.** |
| Flagged sites | Red (kept free) | No boundary or hatch in hue 345 to 20 degrees (saturation over 40%). **Checked.** |
| County lines (reference) | `#4d4538`, solid, thin | |
| CSLC granted lands, school lands | `#5b7b8f`, `#a8754f` fills at 22% | Older reference layers; a new layer does not fill |
| High and low water lines | `#3f6075`, dash 4 2 | |

Boundary lines taken (colour and dash together must be unique among jurisdictions, designations and species;
**checked**). Each must be told from the others, and from the plain county lines, at a glance: by hue first, then by
the pattern of the line, then by weight.

| Layer | What the style means | Colour | Line | Tint |
|---|---|---|---|---|
| County lines (reference, plain) | Where the counties are. No authority implied. | `#4d4538` | thin, solid, about 1 px | none |
| Counties (agency) | The county as a permitting body. A soft wide band laid over the county lines, like a highlighter. | `#5a4a3a` at 30% | solid, wide: 3.5 to 8 px | none |
| Regional Water Boards | Water. The only strong blue on land. | `#1d5fa5` | dash, dot (6 2 1 2), 1.8 to 3.2 px | none |
| Coastal zone | The coast. The only solid coloured line, with its area faintly tinted. | `#1f8a84` | solid, 1.6 to 3 px | 6% |
| Tahoe Regional Planning Agency | A regional planning body. Violet, short even dashes. | `#7b4fa3` | 3 2, 1.6 to 3 px | 5% |
| Army Corps districts | A federal permitting district. Dark slate, long dashes, the heaviest dashed line. | `#33415c` | 9 3, 2 to 3.6 px | none |
| National marine sanctuaries | Federal waters under sanctuary rules. Indigo, short-short-long, tinted. | `#4a55a8` | 2 2 6 2, 1.6 to 3 px | 5% |

| Animals and Plants (species) | Drawn only for a picked species: its one general area. | the theme's `map.nature.species` (poppy) | solid, 1.6 to 3 px | 16% |
| Critical habitat (a designation, in Nature) | Where federal agencies must consult. A light highlight; proposed with a dashed edge; rivers and coast as thin lines; unit names from zoom 10, in ink. | the theme's `map.nature.habitat` (poppy) | 0.4 to 1.2 px at 22 to 45% | 4 to 9% |

Free, in the order `layer:new` hands them out: `#2a7f9e` dash and dot (8 3 2 3), `#5c3d8f` dots (1 2.5),
`#9e2a66` dashes (7 2). Add to this list and to `STYLES` in `scripts/layer-new.mjs` together. A new
style must differ from every row above in hue or in pattern, not only in weight.

- A jurisdiction is a **line**. Its own area may be tinted up to 8% and no more; never a heavy fill. **Checked.**
- A designation is a **light hatch** (`fill-pattern: "hatch:<id>"` from the manifest's `hatch` block), never a solid
  fill. **Checked.**
- Lands stay green and leases gold; red is kept for flagged sites. Nothing else uses those.

## Labels

- A boundary's name sits **along its line**, just inside it, turned to follow it. The map places the names itself
  each time it comes to rest (`lib/boundary-names.ts`, from the manifest's `names` block), because the map library's
  own line labels drop a name whenever the stretch of line inside one tile is short or crooked. **Checked** (a
  boundary layer must have a `names` block and may not use `symbol-placement: line`).
- **At least one name per boundary whose line crosses the screen**, and one more for about every 520 px of line on
  screen, so the name repeats as the reader zooms in. A spot is used only if it is free: names keep off place names,
  lease marks and each other. Only when no spot on screen is free does a boundary go unnamed (a statewide view with
  fifty-eight counties on has room for about half of them; zoomed in, all of them).
- A name follows a smoothed copy of the line (`label-lines.geojson`, written by `layer:new`), because a real boundary
  is too crooked for text. Three copies: smoothed to about 6 km (below zoom 7.5), 1 km (to zoom 9.5) and 150 m (closer).
- The pass runs only once the map has come to rest after a move, in breaths of about 6 ms, and stops the moment the
  map moves again: it may never slow a pan, a zoom or the first load.
- A shape too small on screen for text along its line (the Tahoe Region statewide) takes its name level beside it.
- Priorities are the drawing bands: boundary names go in the `labels` band, **under** place names (`names`) and lease
  marks (`marks`). **Checked.**
- Names start at zoom 5. **Checked.**
- `npm run check:ui` holds this: in the Permitting view at five places and zooms, every agency layer has a name on
  screen, and at close zoom no boundary on screen is unnamed.

## Better as you zoom in

**Every layer shows more detail at closer zoom: more names, finer lines, more attributes.** A layer that looks the same
at zoom 6 and zoom 12 is not finished. What that means, and how it is held:

| | Far (statewide) | Near | Held by |
|---|---|---|---|
| Names | One per boundary where there is room; the short name ("Fresno Co.", "Lahontan Water Board") | Repeated along the line; the fuller name from zoom 9.5 ("Fresno County", "Lahontan Water Board · Region 6", "Coastal zone · California Coastal Commission") | `labelFar` and `labelNear` in `source.json`; `lib/boundary-names.ts` |
| Lines | Generalized shapes, thinner lines | The full shape (tiles carry more points at each zoom to the layer's top zoom); wider lines; names follow a finer copy of the line | tippecanoe per zoom; `line-width` must be a zoom curve. **Checked.** |
| Attributes | Name only | The agency behind the name on the map; role and website one tap away in the "what is here" card | `labelNear`; the card |
| Text | Smaller | Larger | `text-size` must be a zoom curve. **Checked.** |

How today's layers follow it:

| Layer | Zoom 6 | Zoom 9 | Zoom 12 |
|---|---|---|---|
| Counties (agency) | 3.5 px band, "Fresno Co." where there is room | 5.5 px, every county on screen named | 8 px, "Fresno County" repeated along the line, finer line |
| Regional Water Boards | 1.8 px, "Lahontan Water Board" | 2.4 px, named on each stretch | 3.2 px, "Lahontan Water Board · Region 6" |
| Coastal zone | 1.6 px and tint, "Coastal zone" | 2.2 px, repeated along the coast | 3 px, "Coastal zone · California Coastal Commission" |
| Tahoe Regional Planning Agency | too small for text along the line: "Tahoe Region" beside it | 2.2 px, "Tahoe Region" along the line | 3 px, "Tahoe Regional Planning Agency" |
| Army Corps districts | 2 px, "Corps: Sacramento District" | 2.8 px | 3.6 px, "U.S. Army Corps of Engineers, Sacramento District" |
| National marine sanctuaries | 1.6 px and tint, "Monterey Bay NMS" | 2.2 px | 3 px, "Monterey Bay National Marine Sanctuary · NOAA" |
| Public land (state, federal, local) | Large units only, no outlines, no names | Outlines fade in (from zoom 5 to 9) | Every unit (from zoom 10), its name (from 10), who manages it on a second line (from 12.5), a firmer outline |
| Lease marks | Clusters with counts | Single marks | Icons by kind (from zoom 11) |
| Animals, Plants | A wash, deeper where many areas overlap | Each area's dashed edge; the names of the few largest in view (from zoom 7) | Firmer edges; for animals, the moving creatures (from zoom 8) |
| Critical habitat | Hatch | Hatch, edges, river lines; names (from zoom 7) | The same, heavier lines |

## Home pages

A layer whose features have names gets a front door by adding a `home` block to its manifest:

```json
"home": { "title": "Regional Water Boards", "path": "/agencies/water-boards", "item": "/agency", "one": "water board",
          "blurb": "One or two sentences on what the collection is.", "facts": ["region", "leases", "species", "website"] }
```

- `/explore` shows one tile per `home` block, with the count of its items. No other list is kept.
- `path` is the collection's home page: every item as a card (name, the `facts` that exist in the data, **Open
  page**, **Map**), a search box, a count that equals the cards shown, a CSV of the whole collection, and a drawing
  of California with every outline (each a link to its card). `/counties` and `/agencies/<name>` are built from the
  block; nothing else is written per layer.
- `item` is where an item's own page lives. The layer must also be listed under a kind in `places/kinds.json`
  (docs/places.md), which is what builds the item pages and the counts.
- `facts`: `area`, `region` (the short name, for layers whose areas are numbered), `leases`, `species`, `website`.
- `hub: false` keeps a layer off the hub when two layers share one home (Animals and Plants share `/species`).
- **Map** on any card or page opens `/?select=<kind>:<id>`: the layer comes on if it is off, the item is outlined in
  the selected style, the view fits it and its card opens, as if it had been tapped. Clearing the selection switches
  off what was switched on only for it. `&from=<home page>` shows "Back to …" on the map.
- In the Layers panel a layer with a home shows a quiet "Browse" on its row.
- `npm run layer:new` writes a `home` block for a jurisdiction.

## Budgets per layer

Every jurisdiction, designation and species layer has a `budget` block and a `zoom` range. **Checked** unless noted.

| Budget | Default | How it is held |
|---|---|---|
| Largest tile | 200 kB as stored | `layer:new` passes it to tippecanoe, which stops rather than ship a bigger tile; the test reads every tile's size from the PMTiles directories |
| All files in `layers/<id>/data/` | 2.5 MB | the test adds them up |
| Context shapes | 600 kB per layer | the test; raise `tolerance` in `source.json` |
| Zoom range | required (`zoom`, and `minzoom` on every style layer) | the test |
| Simplification by zoom | tippecanoe's, per zoom, with shared borders kept together | `layer:new` (not a test) |
| Added draw time | 2 ms a frame (4 ms at most) | `npm run check:perf -- --layers` in a browser (not CI: runners draw in software) |

## Budgets for the whole map

`tests/budgets.json` holds the speed bars. They must hold for three views, on desktop and on the slowed phone:
`npm run check:perf` (default view), `-- --view permitting` and `-- --view ten` (ten layers on). Add `--headed` for a
visible browser window; report both.

## Laziness

A layer costs nothing until it is switched on or its context is asked for:

- New layers are **off by default** and `lazy`. **Checked.**
- Its tiles, label lines and code are fetched on first switch-on (`tests/ui.check.mjs` checks that no agency layer
  is on the map in the default view, and that a closed fold renders no rows).
- Context shapes are fetched by the worker on the first tap; the per-site files when a list or page first needs them.

## Modules

The Layers panel is six modules, in this order: **Leases**, **Infrastructure**, **Lands**, **Oversight**, **Nature**,
**Water**. Leases and the infrastructure on them are the subject of the map and come first; the rest is context.
There is no "Base map" module: a layer belongs to a subject.

- A layer names its module in its manifest (`"module": "water"`) and lands there with no panel work;
  `npm run layer:new` writes `module` from the layer's kind (jurisdictions and designations to Oversight, anything
  else to Lands; `--module` overrides: rivers and watersheds belong in `water`).
- **Infrastructure has no layers.** Its rows are the kinds of lease (pipeline, cable and telecom…): switches that
  filter Lease sites (`lib/kinds.ts`). It is in the panel whenever Lease sites is.
- A module's rows of the layer stack are what its switches act on. A row that is not of the stack (Oversight's
  County lines and County names) is an option beside them: the master switch, "only", All and None leave it alone.
- A map effect (clouds, 3D terrain) is not a layer and has no row: its switch is at the foot of the panel under
  "Map effects" (`"group": "ambient"`).
- A new module is one entry in `MODULES` and `MODULE_INFO` in `layers/types.ts` (with its keyboard letter: L, I, A,
  O, N and W are taken) and one icon in the theme.
- A module's master switch remembers what was on inside it; the first time, it switches on the module's default
  layers, or, where it has none, everything in it except designations. Nature comes on whole, critical habitat
  included.

Nature is quiet by rule, and `npm run check:standards` holds it to that: one colour from the theme and never purple
or pink; no fill above 12 percent; a species layer draws only a picked species' area.
