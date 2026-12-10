# Layer standards

The map is meant to carry many layers and stay readable and fast. These are the rules that keep it so. What a script
can check is checked: `npm run check:standards` (also part of `npm run registry`, so of `dev`, `build`, `typecheck`
and CI) fails when a manifest breaks a rule marked **checked**. Draw time needs a browser: `npm run check:perf`.

## Kinds of layer

| `kind` | What it is | Panel fold | How it is drawn |
|---|---|---|---|
| `jurisdiction` | An agency's area of authority | Agencies | A line with its own style; a faint tint at most |
| `designation` | A protected or special area | Designations | A light diagonal hatch |
| `species` | A listed species' range or occurrence | Species | Reserved: the slot exists, the layers come with the species build |
| `plain` (or none) | Anything else | Lands, Leases, Water or Reference (`panel`) | Its manifest says |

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
- Answers are grouped: **Agencies**, **Designations**, **Species** (`context.group`).
- Wherever context is shown, this sentence is shown with it: "Agencies that may have a role here, from published
  boundaries. Not a legal determination."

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
**checked**):

| Layer | Colour | Dash | Tint |
|---|---|---|---|
| Counties | `#5a4a3a` | 3 1.5, wide and soft (it rides on the county lines) | none |
| Regional Water Boards | `#2a6f97` | 5 2 1 2 (dash, dot) | none |
| Coastal zone | `#1f8a84` | solid | 6% |
| Tahoe Regional Planning Agency | `#7b4fa3` | 3 2 | 5% |

Free, in the order `layer:new` hands them out: `#35618f` dotted (1 2), `#8a4f7d` dash dot dot, `#3d5a6c` long dash
(9 3), `#5b5ea6` (2 2 6 2). Add to this list and to `STYLES` in `scripts/layer-new.mjs` together.

- A jurisdiction is a **line**. Its own area may be tinted up to 8% and no more; never a heavy fill. **Checked.**
- A designation is a **light hatch** (`fill-pattern: "hatch:<id>"` from the manifest's `hatch` block), never a solid
  fill. **Checked.**
- Lands stay green and leases gold; red is kept for flagged sites. Nothing else uses those.

## Labels

- A boundary's name runs **along its line** (`symbol-placement: line`, spacing of 400 px or more), so it shows about
  once per view and is never scattered across the map. **Checked.** The text follows a smoothed copy of the line
  (`label-lines.geojson`, written by `layer:new`), because a real boundary is too crooked for text.
- Priorities are the drawing bands: boundary names go in the `labels` band, **under** place names (`names`) and lease
  marks (`marks`), so those always win a collision. **Checked.**
- Names start at zoom 6.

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
