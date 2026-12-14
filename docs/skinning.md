# Make it yours: themes, modules, and your own design board

You have cloned the repo and want the map to look like your project, or to carry only the parts you need. Both are a
folder and a settings file. No component code changes.

## What a theme is

Everything about the look lives in `themes/<name>/`. Nothing about the look is written anywhere else.

    themes/california/
      theme.json      colours, type, shapes, map colours, names
      logo.svg        the mark in the header (the poppy); also the start-fresh button
      icons/          module and collection icons, one SVG each, one line weight
      fonts.json      which fonts to load (two families at most)
      preview.png     screenshots, made by `npm run theme:preview`

`theme.json` has plain sections:

| Section | What it holds |
|---|---|
| `brand` | The app's name, the line under it, the logo file. |
| `color` | Roles, not uses: `paper` (the page), `surface` (panels and cards), `sunken`, `line`, `ink`, `inkSoft`, `muted`, `primary` (filled buttons, switches that are on), `onPrimary`, `secondary`, `soft`, `accent` (used sparingly: the mark, Nature), `danger`, `water`, `gold`, `focus`. |
| `type` | The heading and body fonts (they must match `fonts.json`) and the small-capitals label style. |
| `shape` | Corner radii, border weight, the two shadows. |
| `map` | Every colour the map draws that is yours to choose: land by owner, the lease marker, each Oversight boundary, critical habitat, a picked species' area, a selected item's outline, county lines, water, labels. |
| `risk` | Halo colours for endangered, threatened and rare. |
| `motion` | How many creatures at once (and on a phone), their size and opacity on the map, halo strength, the zoom they appear from. |

How it is used: `scripts/build-theme.mjs` (run by every `dev`, `build` and `typecheck`) turns the chosen theme into
CSS variables (`app/theme.gen.css`), the fonts to load (`app/fonts.gen.ts`) and the values code reads
(`lib/theme.gen.ts`). Components use roles (`bg-primary`, `text-accent`, `THEME.map.lease.marker`); a layer's
manifest names a role where it needs a colour (`"line-color": "@map.oversight.waterBoards"`). The build refuses a hex
colour in a manifest.

Which theme: `"theme"` in `site.config.json`, or `THEME=<name>` for one run:

    THEME=dusk npm run dev

A theme can extend another and write only what differs. `themes/dusk/` is a sample: evening paper, blue ink, an amber
accent, a different heading font, about thirty lines.

    { "name": "mine", "extends": "california", "color": { "primary": "#1f4e79" } }

## Make your own in ten minutes

1. `cp -r themes/california themes/mine` (or start from the three-line `extends` file above).
2. In `themes/mine/theme.json` change `name`, then five colours: `paper`, `ink`, `primary`, `accent`, and
   `map.land.state`.
3. Replace `logo.svg` with your mark. Keep it readable at 28 px; it is drawn at 36. It is the header's start-fresh
   button, the browser tab's icon and the mark on the share images. Run `npm run theme:icons` to redraw the small
   icon files from it and commit them.
4. `npm run theme:check`. It fails if a role the app uses is missing from your theme, or if text on its background
   falls below normal reading contrast (4.5 to 1), and says which.
5. `npm run theme:preview -- mine`. Five screenshots land in `themes/mine/`: the default map, the layers panel, a
   lease file, the species browser, a phone.
6. Set `"theme": "mine"` in `site.config.json`.

## From a design board

A board (a page of colours, type samples, buttons and a mood) is inspiration. Hand it to an AI coding agent with the
repo open and paste this:

> Read the design board image I have attached and make a theme for this map from it.
> 1. Copy `themes/california` to `themes/<name>` and read `docs/skinning.md`.
> 2. From the board, take the colours, the type and the shapes: fill in every role of `color`, `type`, `shape`,
>    `map` and `risk` in `theme.json`. Choose map colours that sit well with the interface colours; keep public land
>    in three related shades, the lease marker distinct from land, and Nature in the accent.
> 3. Set the fonts in `fonts.json` (Google Fonts, two families at most) to the closest match to the board's type.
> 4. Choose or draw the icons in `icons/` in one line weight that matches the board, same file names. Note the
>    licence of any set you take them from in the theme folder.
> 5. Draw a simple mark for `logo.svg` in the board's spirit.
> 6. Run `npm run theme:check` and fix what it reports. Run `npm run theme:preview -- <name>` and look at the five
>    screenshots; adjust until text is readable and the map's layers are easy to tell apart.
> 7. Report anything on the board that the theme format cannot express (textures, illustrations, a layout change),
>    rather than building it.
>
> The board is inspiration only. Do not copy, trace or cut illustrations, photographs or logos out of it.

## Cutting parts out

`site.config.json` lists what the site is made of:

    { "theme": "california",
      "modules": { "leases": true, "infrastructure": true, "lands": true, "oversight": true, "nature": true, "water": true } }

Set a module to `false` and build. Its layers leave the build (their code and their data are not bundled or copied),
so its module disappears from the layers panel, and its tab, hub tile, browser and pages go with it (a site without
Nature builds no species pages). `"leases": false` removes the lease layers, and Infrastructure with them, and keeps
land ownership. To add your own layer, see
`docs/adding-a-layer.md`; it lands in the module its manifest names.

## What is not themed yet

`npm run theme:check` prints how many colours are still written in code (`themes/baseline.json` lists them by file):
the background map's fine detail (roads, parks, woods, water close in), the setting bands on list cards, and small
fixed inks in a few components. They are held to their current count and may only go down. The animals' and plants'
own drawing colours (`lib/creatures/studio`) are art, not theme.

What a skin would notice is in the theme: the interface, the land and lease marks, the lease palettes for "Color
by" (`map.lease.byType`, `byCategory`, `byEra`, `byScore`), State oil & gas (`map.oilgas`), every Oversight
boundary, Nature, and the share images (they use the interface colours and the logo). **The background map's fine
detail is left in code on purpose** (`lib/mapStyle.ts`): the greys of minor roads, the tints of parks and woods and
the water effects are tuned against each other and against the terrain shading, not chosen for a look. A theme
changes the background, the water, the labels and the land colours, which is what reads as the map's character.
