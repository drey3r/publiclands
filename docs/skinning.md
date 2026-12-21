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
      cover/          the art on the cover (the front panel): see "The cover" below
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
      "cover": true,
      "modules": { "leases": true, "infrastructure": true, "lands": true, "oversight": true, "nature": true, "water": true } }

(`region` in that file is reserved for a map of one region: see the next section. It does nothing yet.)

Set a module to `false` and build. Its layers leave the build (their code and their data are not bundled or copied),
so its module disappears from the layers panel, and its tab, hub tile, browser and pages go with it (a site without
Nature builds no species pages). `"leases": false` removes the lease layers, and Infrastructure with them, and keeps
land ownership. To add your own layer, see
`docs/adding-a-layer.md`; it lands in the module its manifest names.

## The cover

The site's bare address (`/`, with nothing after it) opens with a floating panel over the live map: four pages
(Explore the map, Our aspirations, Elements, Build your own), a strip of art across its head and a few animals. Any
address that carries a view (a shared link, a lease, a species, a saved view) skips it and opens as the map always
has. It all lives in `components/cover/`, apart from the map, and its art lives with the theme.

- **Switch it off.** `"cover": false` in `site.config.json` (or leave the line out). The site then opens straight to
  the map, and none of the cover is loaded.
- **Change the words.** Every word is in one file, `components/cover/content.ts`: the line under the name, the four
  page names, each tile's line, each element's description, the form's labels and its replies. Numbers in braces
  (`{leases}`, `{animals}`, `{plants}`, `{kinds}`) are filled in from the data when the page is drawn; do not type
  counts. The name itself is the theme's (`brand.appName`); an ending such as `.dev` is drawn in the accent colour.
- **Change the art.** `themes/<name>/cover/` holds it, beside the logo and the icons:

      themes/california/cover/
        ridge.svg        the wide band behind the name: far range, mist, near hills, water along the foot
        poppies.svg      stands in the bottom left corner; anything with class "sway" moves in the wind
        redwoods.svg     stands in the bottom right corner
        tahoe-lead.png   the picture on the "Our aspirations" card (the words stand in if it is missing)
        social.jpg       the share image, 1200 x 630: a picture of the cover over the map (without it, the share
                         image is the mark, the name and the line, as on a site with no cover)

  Replace a file with your own drawing of the same name and proportions. Colours inside these files are yours (they
  are art, like the logo); the panel around them takes its colours, type and corners from `theme.json`. A theme that
  extends another inherits its art. A theme with no `cover/` folder gets a plain head with the name alone.
- **Change the animals.** `COVER_ANIMALS` at the foot of `content.ts` names four drawings from the creature studio
  (`lib/creatures/studio/animals.js`): one that glides across the screen, one that hops along the ground, one about
  the flowers, one that breaks the water. They hold still for readers who prefer reduced motion.
- **The modules and the Quick view on its first page** are the layers panel's own (`layers/types.ts`,
  `layers/presets.ts`): a module switched off in `site.config.json`, or a new one, shows up there with no change here.
- **The form** on "Build your own" posts to a form relay (Web3Forms) when `NEXT_PUBLIC_CONTACT_KEY` is set in the
  deployment's environment, and opens the visitor's own mail app when it is not. The address it writes to is
  `build.form.to` in `content.ts`. A fork should set its own key and its own address.

## A map of one region (planned)

Not built. This section keeps the idea and says what it would take, so it can be picked up as its own job.

**What someone would want.** A map of Lake Tahoe only, say, for a basin group. Three things:

1. It **opens on their region**: the first view, the California button and "zoomed all the way out" are the Tahoe
   basin, not the state.
2. It **cannot wander far outside it**: panning and zooming out stop a little beyond the basin.
3. It **shows only data inside it**: lease sites, land units, species and the lists, counts, search and browse pages
   are those in the basin. Nothing from Monterey turns up in a search.

**The settings it would take**, in `site.config.json` under `region` (the place is reserved there now):

    "region": {
      "name": "Lake Tahoe",                          the words for the home button and the page titles
      "bounds": [-120.25, 38.75, -119.85, 39.35],     west, south, east, north; or a path to an outline file
      "keepInside": true,                             2: the map stops a little beyond the bounds
      "dataInsideOnly": true                          3: data outside is left out when the site is built
    }

**What exists today that it would build on.**

- The home view is already one function: `lib/home.ts` frames a box as large as the map allows and sets the limits
  (no zooming out past it, panning held to it plus a margin). Today the box is California (`CA_BOUNDS` in
  `lib/config.ts`). Points 1 and 2 are mostly a matter of giving it the region's box.
- The mask outside California (`lib/mapStyle.ts`, `?mask=`) is drawn from one outline file. A region would need its
  own outline, or no mask.
- `?view=` and `?fit=` in an address already open the map anywhere, so a link to Tahoe works now. It is a link, not
  a site: the California button still goes to the state, and everything else is statewide.
- Modules can be cut out of a build (above). That is by kind of data, not by place.
- Themes: the name, the mark and the colours are already yours to change.

**What is not built.**

- Nothing reads `region`. If you fill it in, the build prints that it is not active and builds the whole state.
- The home button's drawing (a California silhouette) and its words.
- Point 3, which is most of the work: the build steps that write lease data, the search index, place pages, species
  lists and the counts would each have to drop what is outside the bounds, and the tiles would either be cut to the
  region or left whole and merely never seen. Counts written into text ("530 species") come from those steps.
- County and agency pages for places only partly inside the region: keep, cut, or mark them.
- The checks assume California (counts, the statewide view).

**The worked example, Tahoe.** Set the four values above and `"theme"` to a Tahoe theme. Expected result: the site
opens on the basin with the lake centred; the home button says "Lake Tahoe"; the map stops near Truckee, South Lake
Tahoe and the crest; the lists hold the pier and buoy leases on the California side, the basin's land units, the
Tahoe Regional Planning Agency's area, and the species whose areas reach the basin. The Nevada side is a decision for
whoever builds it: the State Lands Commission's leases stop at the state line, and so does this map's data.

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
