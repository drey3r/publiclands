# Adding a layer

The map is a set of layers in a registry. A layer is a folder under `layers/`. Nothing else lists the layers: the map,
the Layers panel (desktop and phone), the legend, the address (`?layers=`), taps and the search index all read the
folders. Adding a dataset means adding a folder and one entry in the data catalog.

## Ten minutes: `npm run layer:new`

Given a GeoJSON file or the address of a public feature service, one command does the whole job:

```
npm run layer:new -- --id my-layer --title "My layer" \
  --from https://services.arcgis.com/…/FeatureServer/0 \
  --kind jurisdiction \
  --publisher "The agency that publishes it" --licence "Its terms, in its words" \
  --agency-name "{NAME}" --agency-role "What it regulates or permits, in one line" --agency-url https://agency.example/
```

`--from` may be a file (`./boundaries.geojson`). `--kind` is `jurisdiction` (an agency's area of authority),
`designation` (a protected or special area) or `plain`; the first two are **context layers**: they answer "what
applies here" for a tap, a lease and a land unit whether or not they are switched on. It then:

1. saves a raw copy, as served: `data/raw/<id>/<edition>.geojson.gz` (kept in the repo);
2. builds tiles within the budgets: `layers/<id>/data/<id>.pmtiles`;
3. for a context layer, writes the simplified shapes the answers read (`context.geojson`) and the smoothed lines
   names follow (`label-lines.geojson`);
4. writes `layers/<id>/manifest.json` (off by default, lazy, with a line style no other boundary uses);
5. saves the recipe as `layers/<id>/source.json`, so `npm run layer:new -- --spec layers/<id>/source.json --refresh`
   rebuilds it from the source;
6. writes the catalog entry: publisher, licence, edition, last checked, hash, rebuild command;
7. adds a view to `tests/layer-views.json`: `npm run check:layers` switches the layer on there, requires that it
   draws, and saves a picture to `shots/layers/<id>.png`.

Then, for a context layer: `npm run context:units` (land units are joined on a developer machine; leases are
joined in every build). `git status` should show `layers/<id>/`, `data/raw/<id>/`, `data/catalog.json`,
`tests/layer-views.json` and, for a context layer, `data/context/units.json`.

More that a recipe (`source.json`) can say: `label` (the name drawn, a `{property}` template), `agency.urlBy` and
`agency.nameBy` (a website or name per feature, by a property's value), `contextFrom` (a second service whose shapes
answer better than the ones drawn), `style` (`color`, `dash`, `tint`, `width`), `zoom`, `tolerance`, `expect` (the
feature count; the build stops if it differs), `view` (the screenshot view). A manifest edited by hand is kept on a
rebuild unless `--restyle` is passed.

The rules a layer must keep (drawing language, labels, budgets, laziness) are in `docs/layer-standards.md`;
`npm run check:standards` checks them. `npm run data:check` reports which sources have changed upstream, and changes
nothing.

## By hand, from a GeoJSON file

1. **Make the folder.** Copy `examples/layer/example-points/` to `layers/<id>/`. The folder name is the layer's id
   (lower case, hyphens).

2. **Put the data in it.** `layers/<id>/data/your-file.geojson`. Files in a layer's `data/` folder are served at
   `/data/reg/<id>/`, which a manifest writes as `{LAYER}`. (A large layer should be tiles instead: see "Tiles" below.)

3. **Edit `manifest.json`.**

   ```json
   {
     "id": "example-points",
     "title": "Example points",
     "group": "stack",
     "order": 99,
     "urlName": "example",
     "defaultOn": false,
     "builds": ["public", "private"],
     "lazy": true,
     "slot": "above-marks",
     "swatch": { "kind": "dot", "color": "#b8452c", "line": "#2b2a26" },
     "sources": { "example-points": { "type": "geojson", "data": "{LAYER}/points.geojson" } },
     "styleLayers": [{ "id": "example-points-pt", "type": "circle", "source": "example-points", "paint": { "circle-color": "#b8452c", "circle-radius": 7 } }],
     "interactive": { "layers": ["example-points-pt"], "priority": 60 },
     "describe": { "title": "{name}", "subtitle": "{note}" },
     "catalog": ["example-points"]
   }
   ```

   | Field | What it does |
   |---|---|
   | `group` | `stack`: a row in the layer stack, listed in `?layers=`. `reference`: a checkbox on the Reference tab, kept in `?ref=`. `ambient`: a switch beside 3D. `base`: part of the basemap, no control (`fixed: true`). |
   | `order` | Position in its panel group, low first. |
   | `urlName` | Its name in the address (defaults to the id). `urlAliases` keeps old names working. |
   | `defaultOn` | On in the default view. |
   | `builds` | Which sites get it. A build a manifest leaves out never bundles the layer's code, manifest or data. |
   | `lazy` | Fetched the first time it is switched on. Leave it out only for layers that are on by default. |
   | `slot`, `z` | Where it draws. Bands, bottom to top: `sea`, `land`, `lines`, `labels`, `names`, `under-marks`, `marks`, `above-marks`, `ring`, `top`. Inside a band a higher `z` draws on top (default: `order`). A style layer can name its own `slot`. |
   | `sources`, `styleLayers` | MapLibre sources and style layers. Style layer ids must be unique across the registry (the build checks). |
   | `swatch`, `legend` | The row's picture: `fill` (with `color2` for a split), `dot`, `line`, `text`. |
   | `note`, `status` | The row's tooltip; a word shown instead of a count ("Reference"). |
   | `interactive` | Style layers a tap answers from, and its `priority` among layers (leases are 50, land 10). `near: true` also takes the nearest point within a finger's width on phones. |
   | `describe` | The "what is here" line and hover tip: `{property}` templates for `title`, `subtitle` and an optional `page` link. `words` replaces the source's own words with plain ones after filling (`"USFWS": "U.S. Fish and Wildlife Service"`): a hover says what the thing is, never a raw source note. |
   | `precision` | One sentence on how exact the geometry is; shown with "what is here". |
   | `searchable` | `{ "text": ["name"] }`: properties whose values the search box finds (GeoJSON sources; built by `scripts/build-search.mjs`). |
   | `catalog` | Keys in `data/catalog.json`. The build fails if one is missing. The panel shows each one's publisher, licence, edition and a link to the data. |
   | `module` | The module of the Layers panel it is listed in: `leases`, `lands`, `oversight`, `nature` or `water` (left out: Lands). A layer lands in its module with no panel work. (`panel`, the older name, is still read, and so is `lands` with `"section": "leases"`.) |
   | colours | A colour is a role of the theme, written `"@map.oversight.waterBoards"` (any path into `theme.json`). The build refuses a hex value here; add the role to `themes/california/theme.json`. |
   | `kind`, `agency`, `context`, `zoom`, `budget`, `hatch` | For jurisdictions, designations and species: see `docs/layer-standards.md`. `layer:new` writes them. |

4. **Add the dataset to `data/catalog.json`**: `key`, `title`, `publisher`, `url`, `licence`, `edition` (the
   publisher's release or last-edit date), `lastChecked`, `file`, `rebuild` (the command that makes the file). Then
   `node scripts/catalog.mjs --update` writes the file's hash. The Layers panel shows the edition and last-checked date
   (row tooltip, and Sources → "Editions and last checked").

5. **Run it.** `npm run dev`. The row is in the panel; `?layers=…,example` opens with it on. `npm run check:layers`
   loads every registered layer and fails on a console error.

That is all a plain layer needs. `git status` should show only `layers/<id>/` and `data/catalog.json`.

## When a manifest is not enough

Add `layers/<id>/index.ts` exporting a `LayerModule` (`layers/types.ts`):

```ts
import type { LayerModule } from "../types";
const mine: LayerModule = {
  add(ctx) { /* ctx.map.addSource(...); ctx.addLayer(spec, "land") */ },
  sync(ctx) { /* ctx.on(), ctx.state(): apply the switch and the page's state */ },
  hits: [{ layers: ["mine-fill"], priority: 20, hit: (ctx, f) => ctx.emit("mine:select", f.properties) }],
};
export default mine;
```

`ctx` gives the map, `addLayer(spec, band)`, `url()` (resolves `{LAYER}`, `{DATA}`, `{TILES}`), `on()`, `state()`,
`emit()`, the shared hover `tip()` and selection `pin()`, `touch()`, `quality()`. `layers/leases`, `layers/oilgas`
and `layers/_land` are worked examples. A layer never names another layer: it draws in a band, and it talks to the
page through `emit` and `state`.

Rows that share one drawing (public land: three rows, one tileset) set the same `family` and each its `member`; each
row's `index.ts` re-exports the shared module.

## Tiles

For anything past a few hundred kilobytes, build PMTiles: `npm run tiles -- <catalog key>` (tippecanoe; versioned file
names, see `scripts/tiles/README.md`), then address the file as `pmtiles://{TILES}/…` in `sources`. `{TILES}` is this
deploy's `/data` unless `NEXT_PUBLIC_TILES_URL` points at object storage.

## Phones

`"quality": { "low": { "hide": ["mine-fill"] } }` leaves style layers out on the low drawing tier (phones, four cores
or fewer, `?quality=low`).
