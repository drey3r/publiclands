# Changelog

Changes to publiclands.dev, newest first. Data snapshots and
counts are unchanged unless an entry says otherwise.

## 2026-12-21 · The front panel, second pass; publiclands.dev is the address

**Data:** unchanged.

- **The address is https://publiclands.dev.** Links, the share image's address and the README point there. The
  vercel.app address still works.
- **The front panel says less.** No line under the name. The first pill reads *The open map*. On the first page
  *Explore the map* is a wide button under BUILD YOUR MAP, above the six switches, and the Quick view is gone from
  the panel (the layers panel keeps its own). New wording on *Our aspirations* and its Tahoe card; *Elements* is the
  six cards alone; *Build your own* opens with "The map and data are open source."
- **The panel fits its page.** It is as tall as each page needs and eases from one height to the next; on a phone it
  is no taller than its page.
- **No flash on Explore.** The panel and the vignette now lift and fade as intended (they had been going in one
  frame), and the map no longer blanks for a moment when it takes its place beside the list. On a phone the bottom
  sheet no longer drops and slides back.
- **Arriving.** The panel is there first; the map comes out of a pale mist behind it once it has drawn. The clouds
  ease in over a second instead of arriving at once (on every address, not only the front). With reduced motion the
  mist is a plain fade.

## 2026-12-20 · The front panel, and a new name: publiclands.dev

**Data:** unchanged.

- **A new name.** The map is publiclands.dev: in the header, the browser tab, the share images, the README, About
  and the not-found page. The older, longer name is gone throughout.
- **A front panel over the live map.** The bare address opens with a floating panel while the real map, with its live
  clouds, loads behind it. Four pages: *Explore the map* (the layers panel's six modules as switches, and its Quick
  view), *Our aspirations*, *Elements* (what each module holds, with live counts) and *Build your own* (the
  repository, how to skin it, and a contact form). Explore lifts the panel away; the header drops in and the list
  and the layers panel slide in from their sides, with the modules as chosen. Nothing on the map moves.
- **Links are untouched.** Any address that carries a view (a shared link, a lease, a species, a saved view) skips the
  panel and opens exactly as before. "Front" in the header brings the panel back without reloading the map.
- **A few animals.** A California condor crosses the screen behind the panel, a riparian brush rabbit hops along the
  foot of the art, a Mission blue butterfly drifts about the poppies and a coho salmon breaks the water. They hold
  still for readers who prefer reduced motion.
- **For forks.** The panel is `components/cover/`, its words are one file (`content.ts`), its art is the theme's
  (`themes/<name>/cover/`), and `"cover": false` in `site.config.json` opens straight to the map.
  `docs/skinning.md`, "The cover".
- **About and Disclaimers.** About now says plainly what this is: an open source side project, grown out of the
  Tahoe Lead Removal Project. Disclaimers gained seven plain-language entries (a side project, not an agency; not
  advice; public records as published; scores are a sorting aid; not permission to go there; provided as is; tell
  us what is wrong) merged with the ones already there.
- **Fixed: Water's master switch.** Switched off, the Water module's switch in the layers panel did nothing (its one
  layer is a reference line, which the switch's starting set left out). It switches on now.
- **Checks.** Three more in the quick tier, for the panel on wide screens and phones.

## 2026-12-15 · The phone round: one card always, cards that follow their place, a sheet that knows what is going on

**Data:** unchanged.

- **One card at a time, always.** Picking a species, a lease, a land unit, a well or a place lets go of whatever was
  picked before. A tap on a creature selects the creature, never the land under it as well.
- **Cards do not outlive their place** (phones and wide screens). The California button now goes to the whole state
  and clears the selection, its card, its chip and its outline; layers and filters stay. A selection is also let go
  when the thing it points at leaves the screen, or when the map is zoomed out so far that a pointer to it means
  nothing. A file open beside the map keeps its item. Start fresh is unchanged. Both tooltips say what they do.
- **The phone's bottom sheet.** With nothing selected its line says what is in view for every kind that is on,
  Nature included; a tap opens the lists. With something selected the line is that thing: its name, one fact, and
  Open file. On a phone the Nature tab lists what is in view, rarest first, each with its small drawing and status.
- **The phone's map buttons** (California, locate, start fresh) are one size, 44 px, in a column under Layers over
  Nevada. California is framed across the whole width with nothing over it. The selection chip has its own space
  and cuts a long name short.
- **The Layers sheet** opens on all six modules; an opened module scrolls inside the sheet.
- **Cards on a phone** are never taller than half the map. A well, a terminal or an offshore lease has its small
  "Details" card on wide screens too.
- **Files.** The name is shown once. On a phone, Share and Copy link are behind one share button. The species file
  shows the drawing and the photo side by side across the width. The lease file's index is a row of section chips
  that stays in view; it is a side column only when the file is set to Wider. Timeline events on near-identical
  dates share one marker that opens to show each. The facts table's label column is only as wide as it needs.
- **A map of one region** (a Tahoe-only map, say) is written up in `docs/skinning.md` and reserved in
  `site.config.json`. It is not built; the build says so if the setting is filled in.
- Checks: four phone checks added to the quick tier (23 in all).

## 2026-12-14 (later) · Phones: one card at the tap; a taller layers panel when zoomed in

**Data:** unchanged. The Animals and Plants tiles were rebuilt without a layer nothing drew (smaller files; the
areas are the same).

- **Phones show one card, at the tap,** as a wide screen does: a lease, a land unit, a species, a county or agency
  area, or "what is here". It opens above the tap, or below when there is no room above, and stays on the screen
  and clear of the bottom sheet. The sheet keeps its one-line summary. A lease's Oversight is in its file. A well, a
  terminal or an offshore lease has a small card that leads to its details.
- **The layers panel** still ends above California's border at the statewide view. Zoomed in past the whole state
  it may run to the foot of the map.
- **Fixed:** the Map button in the Nature browser reloaded the page, and after a search "Back to Nature" landed on
  the bare map. It now selects the species on the map already open, and the way back returns to the browser.
- `site.config.json` no longer carries `defaultView`: nothing read it.
- Checks: "names are doors", "place pages" and the Map button's ten items are back in the full tier, rewritten for
  the cards and files.

## 2026-12-14 · Leases and infrastructure back to the front; one card on the map; the poppy

**Data:** unchanged.

- **The layers panel is six modules:** Leases, Infrastructure, Lands, Oversight, Nature, Water. Leases is open when
  the page loads, with Status, Era, Color by, Reference, Sources and Views opening in place and the line "4,206 of
  4,206 lease sites match" at its foot. A "filtered" mark on the module clears every lease filter in one tap.
- **Infrastructure** is one switch per kind of lease, each with its count and "only": every pipeline, or every cable
  and telecom lease, statewide, in one tap. Kinds and the lease filters narrow together (Pipeline with Term expired).
  "Telecom" in the panel's search finds Cable and telecom.
- **No "Base map".** County lines and County names are under Oversight; High & low water lines are in Water; clouds
  are a map effect beside 3D terrain.
- **Start fresh** clears everything that was clicked and leaves the map where it is. The California button moves the
  map to the whole state and changes nothing else.
- **One card on the map.** A species, a county, an agency area and "what is here" open at the place clicked, with a
  pointer, as a lease does. Every card says "Open file".
- **Nature:** switched on for the first time it shows Animals, Plants and Critical habitat. Critical habitat's hover
  names the species, says whether the habitat is proposed, and names the agency. A wide-ranging species' area is
  filled more lightly.
- **Collections:** the Nature browser has a row of groups (Birds, Wildflowers…) and State leases a row of kinds; the
  filters stay in place while the tiles scroll.
- **The poppy** is the mark in the header, the tab's icon and the share image.
- A file's sheet opens at once with the item's name while the file loads.
- The lease palettes, State oil & gas and the share images take their colours from the theme.

## 2026-12-14 · At the map the whole time; a look anyone can change; one release command

**Data:** unchanged.

- **You never leave the map.** A lease, a species, a county or an agency area opens as a file: a sheet with a folder
  tab that slides out from the left panel over the map, the map still live beside it. "Fly in" moves the real map and
  the file stays open; "Wider" lets it cover the layers panel. Esc, the ✕ or a click on the map closes it and leaves
  the map as it was. Explore and every collection (Nature, Counties, agency areas, State leases) open in the left
  panel, widened over the map, with a breadcrumb. Every address that worked before still works and now opens the
  map in that state (`/lease/3277`, `/species/white-abalone`, `/county/placer`, `/explore`, `?select=…`); the
  content is still in the page for search engines.
- **State leases is a collection** (`/leases`): all 4,206 lease sites as cards, with search, Map, Open file and a
  CSV.
- **Start fresh.** The mark at the top left, a button with the zoom controls, or Shift + Esc: the California view,
  the default layers, nothing selected, no file, searches and filters cleared. "Undo" for a few seconds puts it all
  back. Saved views are kept.
- **Themes.** The look lives in `themes/<name>/` (colours, type, shapes, every colour the map draws, the mark, the
  icons, the fonts) and nowhere else in new code; `THEME=<name>` or `site.config.json` picks it; a theme can extend
  another. `themes/dusk` is a sample. `npm run theme:check` and `npm run theme:preview`. `site.config.json` can
  switch whole modules off. Guide: `docs/skinning.md`.
- **The default look**, one notch up: a California poppy as the mark, forest green for filled buttons, active tabs
  and switches (no more black), small capitals for section labels, line icons for the modules.
- **One release command**: `npm run release` checks, pushes, waits and verifies; `docs/releasing.md`. Checks come in
  two tiers: quick (`npm run check:quick`, about two minutes) and full.

## 2026-12-13 · Quiet nature, the layers panel as modules, 530 species

**Data:** the species list the map reads now includes the 24 delisted entries of the State's lists, marked
Delisted (506 + 24 = **530**, the same number as the species browser). Risk counts for animals are corrected to
**111 endangered, 75 threatened, 21 rare, candidate or proposed, 18 other** (were 111 / 69 / 27 / 18): six animals
that are State threatened through a wider listing of their species (three Shasta salamanders, three island foxes)
had been counted one level too low. Nothing else changed.

- **Nature is quiet.** Switching Animals or Plants on no longer tints the map: the wash of ranges, the dashed range
  outlines and the range names are gone. A species' area is drawn only when that species is picked, in light poppy
  orange, and goes when the selection is cleared. Critical habitat is a light poppy highlight (off by default), with
  unit names only close in.
- **A handful of animals and plants**, only once zoomed in: at most six on screen (four on a phone), one of a
  species, the endangered first, of different kinds, smaller and fainter, kept apart from each other and off the
  lease marks, and the same ones each time a view is visited.
- **Picking and letting go.** Whatever is selected is named in a chip at the top of the map; its ✕, the card's ✕,
  Esc and a click on empty map all clear it, with any layer that was switched on only for it.
- **The layers panel is four modules: Lands, Oversight, Nature, Base map.** Each has a master switch that remembers
  what was on inside; each layer has "only" (everything else in the module off; again to bring it back); All and
  None; one module open at a time, with a pin. The lease filters are behind "Filter leases" in Lands, stacking and
  looks behind "Arrange", data dates behind "Sources". Collapsed, the panel is a slim rail of module icons. L, O
  and N switch the modules from the keyboard.
- **Names.** "Agencies" is Oversight and "Species" is Nature wherever they name a module, tab or tile.
- The desktop page is back under its 1,500-element budget (about 1,400; it was 1,519).

## 2026-12-12 · Home pages: Explore, a front door for every collection, and a Map button

**Data:** unchanged.

- **Explore** (`/explore`, in the header beside About): one tile per collection with its count: Species, Counties,
  Regional Water Boards, Coastal zone, Tahoe Region, Army Corps districts, Marine sanctuaries, State leases. Tiles
  come from the layers themselves (a `home` block in a layer's manifest), not from a list.
- **A home page for each collection** (`/counties`, `/agencies/water-boards`, `/agencies/army-corps` and so on):
  every item as a card with what is inside it, Open page and Map; search; a count that equals the cards shown; a CSV
  of the whole collection; a drawing of California with every outline, each a link to its card.
- **The species home** (`/species`): all 225 animals and 305 plants on the State's lists as moving drawings, each
  with a halo for its risk; animals or plants, in groups, rarest first; filters by risk; search. Species pages now
  open with the drawing, and say "No published area in our data yet" where there is none.
- **The Map button**, on every card and page: opens the map with that item selected and outlined as if it had been
  tapped (its layer on, the view fitted, its card open), at an address that can be shared (`?select=county:placer`).
  A "Back to Counties" chip returns to the same place in the list. Clearing the selection switches off whatever was
  switched on only for it. A tapped county or agency area is now outlined while its card is open.
- From the map: "Browse all" under a layer's row in the Layers panel, and "All counties" / "All species" on cards.

## 2026-12-12 · Every name is a door; arrange your own map

**Data:** unchanged. New derived lists, built with the site: for each of the 58 counties and 19 agency areas, the
leases and public-land units inside it, the listed species whose areas overlap it, and the other agencies that overlap
it (docs/places.md).

- **Tap a name.** A county's name, a water board's, the coastal zone's, an Army Corps district's, a sanctuary's: a
  small card opens with what it is, what is inside (each count a link to that list), its role and website behind a
  +, Open page and Fly in. Peaks, passes, lakes, rivers and towns of the background map open a simple card with the
  oversight and species for that point. An Oversight row's "About it" opens the same card.
- **Pages for counties and agency areas** (`/county/placer`, `/agency/lahontan-water-board`): a summary, a locator,
  and each list with its count and a Download CSV button. A card's counts, the page's and the CSV's rows are the
  same numbers. Species pages gained the locator.
- **Arrange your own map.** In "On the map now", each layer can be made Strong or Quiet (one tap cycles) and brought
  to the front of the other areas; Reset returns to the calibrated map exactly. The arrangement is kept in the link
  and on the device, and "Save this view" keeps a view under a name. Dragging rows to reorder is not built.

## 2026-12-12 · Listed species: a list, an area for every animal, animals that move; "Oversight"; Disclaimers

**Data:** lease and land counts unchanged (4,206 leases, 17,930 public-land units). New: California's listed
animals and plants from the Department of Fish and Wildlife's October 2026 lists (180 animals and 291 plants listed,
equal to the lists' own totals; 506 taxa shown with candidates, proposed and Fully Protected), federal detail from the
U.S. Fish and Wildlife Service, critical habitat from USFWS and NOAA Fisheries, and one general area for 199 of the
213 animals and 188 of the 293 plants, each labelled with how it was drawn (DATA_SOURCES.md, "Listed species"). No
occurrence points are used anywhere. Glenn and Kern counties now link to their own websites (58 of 58).

- **Species tab.** Every listed animal and plant: photo with credit (or a drawing), status under state and federal
  law with the year, a line or two, search by common, scientific or older name, filters (animal or plant, group,
  state status, federal status, has an area). "Show on map" shows that species' area alone and fits the map to it.
  Each has a page (`/species/<id>`) with its statuses and dates, every area found for it and its source, and links.
- **Three layers, off by default, in a Species fold:** Animals (a light wash that is deeper where more areas
  overlap; each area's dashed edge and the names of the largest as you zoom in), Critical habitat (hatched; proposed
  with a dashed edge; rivers and coast as lines) and Plants.
- **Animals that move.** With Animals on and the map zoomed in (from zoom 8), small drawn animals move inside their
  areas, and with Plants on, plants stand in theirs; each has a soft halo by risk. At most 24 at once (10 on phones),
  the endangered first. They are decoration placed at random, never from sightings; tap one for its card. A "Moving
  animals" switch turns them off; they are still for readers who prefer reduced motion.
- **Species in the tap card and on lease pages.** A tap on empty map lists Oversight, then Species: critical habitat
  at that point first, then the species whose general areas contain it, eight at a time; each opens to its status
  and how its area was drawn. Lease pages have a Species section after Oversight.
- **"Oversight"** is the name of the agency list everywhere (it was "Who has a say"). The caution sentence is gone
  from cards, lists, sheets and pages; a new **Disclaimers** page (linked between About and Source) gathers the
  map's cautions in one place.

## 2026-12-11 · A shorter "what is here", names on every boundary, two more agency layers

**Data:** lease and land counts unchanged (4,206 leases, 17,930 public-land units). Two new boundary datasets, each
from the agency itself: Army Corps of Engineers regulatory districts (3 cover California) and the five national
marine sanctuaries off California (NOAA). BCDC's jurisdiction was looked for and left out: BCDC publishes no boundary
for it (see DATA_SOURCES.md). County websites: 56 of 58 now link to the county's own site, each opened and confirmed;
Glenn and Kern could not be confirmed and keep the general link. Who has a say for every land unit was rejoined
against all six agency layers.

- **"What is here" is short.** It shows only after a tap on empty map (a tap on a lease, a land unit or a well shows
  that item's own card). It lists names only: the nearest place, then each agency. A + on a row opens it in place to
  the agency's one-line role and a link to its website, and closes it again. The "may have a role here, not a legal
  determination" sentence is there once, small, at the bottom. Land cards use the same list.
- **On phones** the list is in the bottom sheet: under the selected item's buttons, or on its own after a tap on empty
  map. Nothing floats over the map.
- **Boundary names appear reliably.** The map places them itself: at least one name for every boundary whose line
  crosses the screen where there is a free spot, repeated along the line when zoomed in, never on a place name or a
  lease mark. A statewide view with all fifty-eight counties on has room for about half the county names.
- **Agency lines are told apart at a glance.** Counties as permitting bodies are a soft wide band over the county
  lines; water boards a strong blue dash-dot; the coastal zone a solid teal line with a tint; Tahoe violet dashes;
  Army Corps districts dark long dashes; sanctuaries indigo. docs/layer-standards.md says what each means.
- **Better as you zoom in** is now a written rule (docs/layer-standards.md): every layer shows more names, finer
  lines and more attributes the closer you get. Boundary names say more from zoom 9.5; public land names add who
  manages the land from zoom 12.5.
- **Zooming in is a little quicker,** with the same hillshade: its elevation tiles are fetched eighteen at a time
  instead of six (the same files under three names of the same bucket), and the next zoom level is fetched quietly
  while the map rests.
- **The cloud feed never keeps a visitor waiting:** it answers at once from the last saved copy and refreshes behind
  the response.
- **The OpenStreetMap credit** is small quiet text in the bottom corner on desktop, and inside the credits (the ⓘ) on
  phones.
- Own background map (`?basemap=own`, still not the default and not hosted): the statewide city names now match the
  default's, the desert is no longer tinted warmer, and the extract's named peaks show from zoom 10.

## 2026-12-10 · Who has a say here; a Layers panel made for many layers; four agency layers

**Data:** lease and land counts unchanged (4,206 leases, 17,930 public-land units). Four new boundary datasets, each
from the agency itself, with the raw download kept in `data/raw/`: Counties (California Department of Tax and Fee
Administration, via the Department of Technology; 58), Regional Water Quality Control Boards (State Water Resources
Control Board; 9), the Coastal zone (California Coastal Commission; one statewide zone) and the Tahoe Regional
Planning Agency's boundary (TRPA; CC BY-NC). New derived files: who has a say for every lease (built with the site)
and for every land unit (`data/context/units.json`). The rules a layer keeps: [docs/layer-standards.md](docs/layer-standards.md).

- **Who has a say here:** tap anywhere and the "what is here" card lists the agencies whose published boundaries
  contain that point (county, Regional Water Board, Coastal Commission, TRPA), whether or not those layers are
  switched on. A place near a line is listed as "at the edge of" it. Every lease page has a "Who has a say here"
  section with each agency's role and a link; land cards carry a one-line version. Always with: "Agencies that may
  have a role here, from published boundaries. Not a legal determination."
- **Layers panel:** layers sit in folds that collapse (Lands, Leases, Agencies, Water, Reference), each counting
  what is on; a search box finds a layer by name, agency or role; "On the map now" is a legend of only what is on;
  each layer's "i" shows its publisher, licence, edition and a link to the data. Saved views: "Lands and leases"
  (the default) and "Permitting" (agencies on), also as `?preset=permitting`.
- **Four agency layers,** off by default: boundaries as lines with their own styles, names running along them.
- **Search:** wells on state leases (by API number, lease name or operator) and marine oil terminal berths are
  found; the search index is half the size (374 kB compressed, was 781 kB) with the same results.
- **Phones:** the list's intro is one line with "More", so the half-open sheet shows a whole card; the compass shows
  only while the map is turned; at full height a pull down from the top of the list brings the sheet down.
- **Credit:** "© OpenStreetMap" is always on the map.
- **Underneath:** `npm run layer:new` adds a layer from a GeoJSON file or a feature service address in one command
  ([docs/adding-a-layer.md](docs/adding-a-layer.md)); `npm run data:check` reports which sources changed upstream;
  the default view draws 48 style layers (was 52); the own-basemap comparison (`?basemap=own`) was seen against real
  tiles and tuned, with a monthly re-cut job. Not switched on.
- **Not changed:** the default view, the basemap, every existing layer's look, the `?layers=` names.

## 2026-12-09 · Layers as a registry; search finds every park; links carry the view

**Data:** counts unchanged (4,206 leases, 17,930 public-land units; no lease or land data was touched). New derived
file: `data/layers/access-units.json`, one row per public-land unit read back from the CPAD tiles (17,930, checked
against the tileset) for the search index. New: `data/catalog.json` lists every dataset with its publisher, licence,
edition, last-checked date and file hash. How it works: [docs/platform.md](docs/platform.md).

- **Search:** finds any public-land unit in the state (before: only those on screen), operators by name, and the
  map's own place and county names, from an index loaded when the box is first used.
- **What is here:** a tap lists everything under it from every layer that is on, including the reference layers.
- **Links:** the address now carries the view, the selected land unit or oil and gas item, 3D, and the reference
  layers and clouds switch, beside the layers and filters it already carried.
- **3D:** relief is drawn stronger while 3D is on. No globe: the map stays California-first.
- **Sources tab:** "Editions and last checked" lists each dataset's edition and the day it was last checked.
- **Underneath:** every layer is a folder under `layers/` ([docs/adding-a-layer.md](docs/adding-a-layer.md)); MapLibre
  6.21; label fonts served from this site; tile builds and an own-basemap comparison prepared but not switched on
  (`scripts/tiles/README.md`); count budgets, screenshot comparison and a load-every-layer test run on every change (the timing budgets and the
  full functionality suite run on a developer machine: `npm run check:perf`, `npm run check:ui`).
- **Not changed:** the basemap, where tiles are hosted, every existing layer's look and the `?layers=` names.

## 2026-12-07 · Faster, and made for phones

**Data:** counts unchanged (4,206 leases with points, the same land units). The sea pictures now load as WebP with
identical pixels. Details and before/after numbers: [docs/speed-and-mobile.md](docs/speed-and-mobile.md).

- **Faster:** lease marks appear in about a third of the time on desktop (1.9 s to 0.6 s) and half on a slowed phone
  (2.4 s to 1.3 s). The list no longer recomputes while the map moves; long tasks while gliding fell from 127 ms to 0 on
  desktop and 523 to 298 ms on a slowed phone. One elevation source instead of three; hillshade, ocean motion and
  clouds start after the map is ready; effects pause during a move; phones draw at pixel ratio 1.5.
- **Phones:** full-screen map with a three-position bottom sheet (peek, half, full; drag, flick or tap), a Layers
  sheet with every toggle and the six tabs, taps that select into the sheet without popups, 44 px controls, a 16 px
  search field, and a lease page that fits the screen. "Back to map" returns to the same view.
- **Cache:** files under `/data` are versioned per deploy and cached for a year.
- **New:** `npm run images:webp`; `?quality=high|low`; `?debug` exposes the map for measurement scripts.

## 2026-11-19 · The lease page reads like a file

**Data:** counts unchanged. No lease or land data was touched; the page shows the same facts, quotes and links as before.

- **A cover.** Lease number, lessee, place, the map, the kind icon and screen score, a short summary, and a row of
  key facts. Each key fact links to where the page shows it in full. The 7-stage line is still there, smaller.
- **A timeline.** The lease's life on one line (down the page on a phone): estimated original issue, the current
  term, Commission items, the expiration date, and a mark for today. Select an event to read what the record says
  and open the document. Items that share a day are one event. Other records appear with one control. Arrow keys
  move between events.
- **Sections that open.** Status and evidence, Facts from the records and All records each show a one-line summary
  and a count when closed. An index stays in view on wide screens and folds into one bar on phones.
- **Each quote once.** A quote is printed in full the first time and pointed to after ("Quote 2, above").
- **Quieter labels.** Source data, Estimate and Finding are now one small mark per item (dot, ring, diamond), with
  the words spelled out once per section. Each still links to its explanation on the About page.
- **Fixed:** `npm run sync:lessees` now takes the export folder from `RESEARCH_DIR` or a path; it no longer assumes one.

## 2026-11-11 · A lighter sky, calmer fresh water, swell at the shore

**Data:** counts unchanged (4,206 leases; categories, kinds and Worth watching groups as before). No lease or land
data was touched. Weather requests unchanged (about 3,900 locations a day of Open-Meteo's 10,000); nothing new is
downloaded.

- **A lighter sky.** At Home the offshore deck was heavy and gray. It is now thinner and whiter, always in banks
  with clear water between them, so the ocean reads through; cloud shadows are cut to a trace. Over California
  there are a few soft patches of low cloud and thin high wisps, from the live cover where it has cloud and a very
  light illustrative baseline where it has none. The attribution and the Sources tab say the marine layer, the
  patches and the wisps are not data. The descent through the layers and the drift are as they were.
- **Swell lines at the shore, from about zoom 9 on.** Long, soft lines that run with the coast, close up toward the
  beach, bend around headlands and into coves, and end in a wash at the water's edge. They carry on at every close
  zoom, flat and in the tilted 3D view (the open sea's wave marks still end at zoom 11.5). Illustrative: they are
  level lines of the distance from the shore, not a wave model. Two things are live: they are stronger on shores
  facing the direction the swell comes from, and one line passes about every swell period.
- **Bays are calm.** San Francisco, San Pablo and Suisun bays, Tomales, Humboldt, Morro, San Diego and Mission bays,
  San Pedro Bay behind its breakwaters, and enclosed harbours and lagoons have a short, quiet ripple with a slow
  drift in place of swell lines. The inner part of Monterey Bay keeps the swell lines, gentler.
- **Fresh water is much calmer.** Lakes, reservoirs, wide rivers and the Delta have small, fine, sparse glints,
  irregularly placed and sized to the water they are on, fading out toward the shoreline. The larger arcs on the
  lakes and the sliding dashes on the rivers are gone, so the long rivers no longer move when zoomed out.
- **Every water effect is cut from the basemap's own water.** They are drawn from the water shapes of the map tiles
  in view, so they end exactly where the drawn water ends at every zoom, and they sit under every land fill and the
  sovereign-lands tint. From zoom 9.5, public-land shapes that lie over water (Emerald Bay State Park, the federal
  parcels on Don Pedro Reservoir) and every lease mark and cluster are cut out with a margin; names are drawn above.
- **Open sea, zoomed out:** the drifting wave marks are kept and thin out toward the coast, so the shoreline is
  quieter.
- **Fixed:** the wave-mark layer was being inserted below the map's background (it showed only because of how the
  map orders its drawing); it is now right above the sea floor, where it was meant to be.
- Phones: no close-in water effects, as before none past zoom 11.5; their single cloud layer is lightened to match.
  Reduced motion: still frames. Nothing animates where no water and no cloud is in view.

## 2026-11-11 · The living map, made to read: sea floor, clouds, moving water

**Data:** counts unchanged (4,206 leases; categories, kinds and Worth watching groups as before). No lease or land
data was touched. Weather requests unchanged (about 3,900 locations a day of Open-Meteo's 10,000).

- **The dark blotches in Monterey Bay were the sea floor.** The depth shading was drawn straight from terrain tiles
  scaled up from zoom 8, and their coarse samples (one about every 1.9 km) showed as soft dark blobs close in. The
  sea floor is now drawn from one smoothed picture of the same bathymetry, in soft bands at 200 m, 500 m and every
  500 m after, whose edges follow the depth contours: Monterey Canyon and the basins off Southern California read
  as sea floor. The bands show shape, not a chart's detail. The shelf still keeps the plain water color.
- **Clouds that look like clouds.** Sheets and banks with ragged edges, drawn out along the wind at each height,
  in place of round puffs. The low layer has broad swells and long streaks in it, so a full deck is never a flat veil.
- **A sky that is never empty, and says what is not data.** The low cloud is now the live cover or an illustrative
  marine layer, whichever is more: a deck over the sea that touches the shore, whole along the coast and broken into
  banks further out, fullest about 6 in the morning and lightest about 3 in the afternoon (California time). The
  high layer always has a few thin wisps. Neither is data. The attribution reads "blended with an illustrative
  marine layer", the Sources tab says so, and the time by the switch now reads "Live clouds as of" (the live part).
- **A longer way down.** High cloud is passed by about zoom 7 and mid cloud by about zoom 8 (desktop); low cloud and
  fog stay, thinning, to about zoom 9.5, then the air is clear. All layers drift at 6 to 13 screen pixels a second.
- **The sea visibly moves.** The wave marks slide along the live current where they are, 5 to 14 screen pixels a
  second at every zoom (they barely moved before), and stay to zoom 11.5. The speed is chosen to be seen, not to scale.
- **Lakes and rivers visibly move, and one part of last round never worked.** The river dashes were a pattern
  sliding along lines cut into 2 km pieces; the pattern starts again with every piece, so the rivers blinked in
  step instead of flowing, and on Tahoe and Clear Lake the sovereign-lands tint covered the glints entirely. Rivers
  are now long runs heading downstream, the glints are brighter and denser with a darker edge so they read on pale
  water, and inland water is drawn right below the clouds (above tints, below county lines, names and marks). Lakes
  and the Delta move from Home; rivers from a little closer; all through zoom 12. Added: nine large reservoirs, the
  Salinas River, and the Delta's wide tidal channels (sea on the basemap, too narrow for the wave marks). Lake cells
  still fade where clusters and lease marks sit; a river run passes under the marks on it.
- **Limits:** idle is still idle where nothing moves (checked at zoom 12 away from water and at zoom 12.6 on the
  Sacramento); reduced motion gets still frames; phones keep one still cloud layer (now with the marine layer, four
  texture lookups a pixel) and no inland water. The moving-water file is now fetched once after the map first rests
  (about 400 KB compressed), not on first zoom. 27 browser checks pass.

## 2026-11-11 · Alive from the sky down: layered clouds, a sea that follows the sea, lakes and rivers

**Data:** counts unchanged (4,206 leases; categories, kinds and Worth watching groups as before). No lease or land
data was touched. New live source: Open-Meteo's Marine API (currents and swell); see DATA_SOURCES.md.

- **Clouds in three layers you come down through.** High, mid and low cloud (or fog) are drawn separately from the
  live cover, each drifting with the wind at its own height (300, 700 and 850 hPa). Zooming in passes them in turn:
  the high layer spreads, thins and is gone about a zoom level below Home, the mid layer about two, the low layer
  three and a half; panning shows a little parallax between them. However overcast the model is, the three together
  stop at 60% opacity, so an overcast sky is a veil the map reads through. County lines, names, clusters and lease
  marks stay above all of it at every zoom. Phones now draw one light, still layer (measured: no change in frame
  rate at 390 px with a 4× CPU slowdown); readers who prefer reduced motion still get clouds only if they switch them on.
- **The ocean moves the way the ocean is moving.** The wave marks drift with the surface current where they are,
  and the bands of brighter marks roll in from the swell's real direction at its real period: Open-Meteo Marine
  (Météo-France currents and swell, E.U. Copernicus Marine Service), 91 sea points, refreshed every three hours
  through the site's own `/api/ocean`, credited in the map's attribution. It is the look of the water, one value
  per degree: not a chart, not for navigation. If the data cannot be loaded the marks keep a hand-drawn drift and
  the attribution says "Sea drift: illustrative, not data". The marks are now drawn on the graphics card instead
  of a canvas redrawn twelve times a second, so the map costs less at rest than before.
- **Lakes and rivers, a little.** A faint glint on Tahoe, Clear Lake, Mono, Shasta, the Salton Sea and the Delta's
  channels; light dashes sliding downstream on the ten major rivers. Illustrative, not data. It runs in the same
  ticker as the ocean, sits below every fill, line, name and mark, and fades out cell by cell (about 2 km) wherever
  a cluster or lease mark sits on the water. Nothing is loaded for it at Home or on phones; it appears from zoom 6.4
  and is gone by zoom 12.
- **Limits:** Open-Meteo is asked for about 3,200 (clouds) + 730 (ocean) = about 3,900 locations a day of the 10,000
  allowed, whoever is using the map. Nothing redraws at rest where nothing is animating; reduced motion gets still frames.
- **Checks:** 27 pass (new: the three cloud layers on the way down, the ocean's live and fallback flow and their
  credits, lake and river shimmer under marks; changed: phones).

## 2026-11-11 · Sea-floor seams, cloud time

**Data:** counts unchanged (4,206 leases; categories, kinds and Worth watching groups as before).

- **Sea floor without seams.** From about zoom 9 the depth shading showed a dark vertical line and lighter rectangles
  off Santa Barbara and Monterey, and went flat closer in. The cause is in the terrain tiles: past zoom 9 most
  coastal tiles carry no bathymetry (the sea is a flat zero) and a few do. The depth shading now reads its own copy
  of the tiles, never deeper than zoom 8, where the ocean-wide bathymetry is complete, and scales it up. The Channel,
  Monterey Canyon and the Golden Gate shade smoothly at every zoom.
- **Clouds "as of".** With clouds on, the panel shows the weather model's time for the grid actually on the map and
  how old it is ("Clouds as of 7:30 AM PST · 55 min old"), in red past four hours. The server reports the oldest of
  its batches, and when its cache hands back a stale grid while refreshing, that answer is kept by the CDN for two
  minutes instead of three hours. The three-hour cache is unchanged.
- **Checks:** 25 pass (new: the depth layer's source, the cloud time caption).

## 2026-11-11 · Surf line, clouds over land, lessees in titles

**Data:** counts unchanged (4,206 leases; categories, kinds and Worth watching groups as before). New: lessee names for
1,137 leases (organizations only), from the State Lands Commission's meeting-item index by way of the research export
(`data/lessees.json`; see DATA_SOURCES.md). 1,137 lease titles changed; nothing else about any lease did.

- **Lease titles are "Lessee · Place"** where the Commission's index names an organization as lessee ("City of
  Petaluma · Petaluma River"), on cards, popups, search and lease pages; the place alone otherwise. Titles drop the
  entity description after the name (", a California corporation") and all but the first of several lessees. Each
  lease page gives the full name as **Source data**, with the dated Commission item it came from and a link to it.
  Names of private individuals and trusts are not shown and are not in the data file.
- **Surf line.** A soft white band along the coast, on the water side, that slowly swells and eases, with brighter
  stretches sliding along the shore. It rides the same 12-a-second ticker as the waves (no extra redraws) and is gone
  by zoom 10. One still frame on phones and for readers who prefer reduced motion.
- **Clouds over land now draw where the model has them.** Three rendering faults, not the data: a lone overcast grid
  point (valley fog is often one point wide) was smoothed to under half and drew nothing; an overcast point could
  fall in a gap of the cloud texture; and plain white had nothing to stand against on pale valley land. Cover is now
  exact at grid points, overcast always draws, and cloud tops carry a pale cool modelling on the side away from the
  light with a slightly stronger ground shadow. The cloud grid is up to three hours old by design.
- **One deployment calls Open-Meteo.** `/api/clouds` can be read from any origin, and a second deployment can set
  `NEXT_PUBLIC_CLOUDS_URL` to it. About 3,200 Open-Meteo calls a day in all (was about 6,400).
- **Checks:** 23 pass (new: the surf line's place, zoom range and redraw rate; lessee titles on card, popup and
  lease page).

## 2026-11-11 · Subtly alive: an idle map, real clouds, swell, county lines

**Data:** counts unchanged (4,206 leases; 7,458 public-land units; Worth watching 367: 46 / 113 / 2 / 206). The cloud
layer now asks Open-Meteo for about 400 points instead of 143 (terms and limits in DATA_SOURCES.md).

- **Idle means idle.** The map was redrawing about 13 times a second at rest (and far faster zoomed in), because the
  panel handed the map a new layer list on every render, the map repainted, and its "idle" event re-rendered the
  panel. Fixed: where nothing animates the map now draws nothing (0 redraws, 0% CPU at rest; it was a full core in the
  test browser). While waves or clouds are in view the map redraws 12 times a second, as designed.
- **Clouds that look like clouds.** Bright, soft white, drawn on the graphics card: feathered billows where the
  model has low and mid cloud, thin streaks for high cloud, the faintest shadow, no gray. They sit above every land
  color, tint and the outside-California mask, and below county and state lines, every name, count, lease mark,
  popup and the selected outline. The weather grid now reaches from 138°W to 102°W and 23°N to 50°N (every 3°), with
  every 0.5° over California, so nothing stops at the state line or in the ocean, and valley fog and Sierra cloud
  land where the model has them. They drift slowly with the real wind at cloud height (850 hPa for low cloud, 300 hPa
  for high). Zooming in, they thin and spread outward as if you descend through them, and are gone by zoom 7.6. On by
  default on desktop; off on phones and for readers who prefer reduced motion (the "Clouds" switch stays, and gives a
  still frame there).
- **Swell.** The wave marks are a little stronger at statewide and regional zoom, and a slow band of brighter marks
  now travels shoreward every seven seconds, so the ocean reads as gentle swell. Still gone by zoom 11.
- **County lines** are a fine dark line, on by default. "County lines" and "County names" are separate switches in
  the Reference tab; switching the lines off is kept in the link (`?counties=0`; names: `?cnames=1`).
- **Checks:** `npm run check:ui` now also covers the cloud layer's order against every land layer and mark, its
  defaults on desktop, phone and reduced motion, the fade by zoom 8, the county switches and their link, and that
  the map draws nothing at rest.

## 2026-11-11 · A living ocean, and clouds on request

**Data:** counts unchanged (4,206 leases; 7,458 public-land units; Worth watching 367: 46 / 113 / 2 / 206). New,
off by default: current cloud cover from Open-Meteo (NOAA HRRR and GFS models), via `/api/clouds`.

- **Sea floor.** Past the continental shelf the water deepens faintly, from the terrain tiles' own bathymetry, so
  Monterey Canyon and the basins off Southern California read. The shelf keeps its color, and so does the State
  sovereign lands tint: the depth sits over it as a light ink, and the lake beds, granted-lands hatch and SLA line stay
  on top. Land below sea level is never tinted.
- **Wave marks.** Faint engraved-chart wave strokes drift slowly shoreward on the open ocean. They fade out by zoom 11,
  before lease icons appear. One still frame for readers who prefer reduced motion, and on phones (the animation cost
  frame rate there).
- **Clouds (off by default).** A "Clouds" switch next to 3D terrain draws today's low, mid and high cloud cover over
  California, fading out by zoom 10.5. Nothing is requested until it is turned on; the answer is cached for three
  hours. If the weather can't be loaded, the map shows none. Credit: "Weather data by Open-Meteo.com" (CC BY 4.0), in
  the map's attribution while clouds are on. Terms and limits in DATA_SOURCES.md.
- Animation runs at about 12 frames a second (clouds 4), stops while the tab is hidden and past the zooms where it has
  faded. Browser checks cover the clouds switch, a failed cloud load, reduced motion and the phone still frame.

## 2026-11-11 · Usability: tabs, cards, map clicks

**Data:** counts unchanged (4,206 leases; categories, kinds and Worth watching groups as before). Lease titles are
rewritten from the same location text (393 leases; the full text is unchanged on each lease page).

- **Fixes.** The state sovereign lands tint now stops exactly at the basemap's coast in Baja California and Oregon
  (OpenStreetMap's coastline there, instead of Natural Earth's; no tinted sliver at any zoom). Wells group into count
  marks at zoom 11–13, so dense shores such as Huntington Beach stay readable; click a group to zoom in. The "Quick
  filters" label no longer overlaps its chips. PRC 1579: fully removed September 17, 2025 (out of the lake November
  2024, final shore section September 2025). County lines are a little darker.
- **What the records show** (Finding) on lease pages, where the research export has read the lease's Commission
  records: the outcome or condition, a short summary, the quotes with links to their PDF page, and the staff reports
  read. Every label on a lease page links to its explanation on About.
- **Left panel: one list at a time.** Tabs "Leases" and "Public lands", each with its count in view ("Oil & gas" too
  while that family is on). The tab is kept in the link (`?tab=lands`). Leases sort by screen score. Featured stories
  are gone from the panel (`?story=` links still fly in).
- **Lease cards:** the kind icon under the score; titles from the place, two lines at most, never cut mid-word;
  no data labels on list cards (they are on lease pages); the stage dots are gone from cards (the stage is on the
  lease page). **Public-land cards:** manager under the name; a bubble only when CPAD lists access as restricted or
  none; nothing for open land.
- **Quiet backgrounds:** each card has a soft band in one of five settings (mountains, desert, riverlands,
  farmlands, ocean), picked by a simple rule from the waterbody, region and name (see About).
- **Right panel in tabs:** Views (quick view, layers, 3D, quick filters) · Types (what it is, kinds, color by) · Eras ·
  Status (term, non-operational, candidates, Worth watching, score and place) · Reference (reference layers, State oil
  & gas and sovereign lands keys) · Sources (data sources and dates). The layers are one click away on every tab.
  Bigger switches and hit areas.
- **Clicking the map.** Any green area selects its unit: a dark gold outline, a popup with its name, manager and Fly
  in, and its card first in Public lands. A public-land card fits the map to the whole unit. A lease dot opens a
  popup that stays until you click elsewhere or press Esc; click the popup for the lease page. Map, popup and list
  always agree, both ways.
- **Checks:** `npm run check:ui` (tests/ui.check.mjs) covers both panels' tabs, map and card selection, popups, old
  deep links, search, Fly in, the phone sheet, and clipping at 1280×720, 1440×900, 2000×1086 and 390 px.

## 2026-11-11 · State oil & gas on public lands; state sovereign lands

**Data:** new State oil & gas datasets (pulled 2026-11-11; see Data sources and dates). Lease snapshot unchanged.
Compensatory agreements (12 leases) move from Other to Commercial and industrial (classifier 2026-11-11).

- **State oil & gas** in the layer stack (off by default; quick view "Oil & gas" turns it on and frames the coast from
  Point Conception to Huntington Beach). Its key rows are the switches:
  - Offshore lease footprints (CSLC): outline with a light fill, dashed where CSLC lists the lease as quitclaimed,
    terminated or not producing. Compensatory agreement areas 4736 and 1482 are hatched, with their own labels.
  - Former leases (CSLC's quitclaimed and terminated tables): the platform mark with a dashed ring on the 11 with a
    footprint; all 47 in a "Former state offshore oil leases" table with dates, sources and Commission records.
  - Oil and gas wells on state leases (CalGEM): brown dots by status below zoom 11, the wellhead mark from zoom 11.
    Idle and active on; plugged and other statuses off by default. Cards show CalGEM's fields, onshore or offshore
    from CalGEM's county field, and why each well is included.
  - Marine oil terminals (CSLC), cards grouped by terminal, locations approximate, no land-ownership claim.
  - Footprint cards show the status in CSLC's lease layer next to CSLC's stated status, each with its source and dates,
    and the lease's Commission records.
- **Oil and gas leases** in the lease layer (Oil & Gas Lease, Compensatory Agreement) get the platform icon, as a kind
  under Commercial and industrial. They do not count as infrastructure.
- **State sovereign lands** (off by default): tide and submerged lands from the shoreline to BOEM's Submerged Lands Act
  line, plus CSLC's 42 sovereign lake and lagoon beds (Lake Tahoe clipped to California and drawn once). Granted lands
  are hatched. Stronger tint and a thin line at statewide zoom so the 3-mile band reads at Home.
- **Worth watching** (Estimate, map-wide): this map flags it; the state does not. Each item gives a one-line reason and
  each group a count. Infrastructure leases whose state record says non-operational, abandoned, inactive or out of
  service (46) or that are past their expiration date (113); with State oil & gas on: leases CSLC lists as not producing
  (2), idle wells (206), footprints where CSLC's sources disagree (5), and former leases with a footprint and no
  Commission record on decommissioning among the records this map holds (11).
- **About:** a section on state oil and gas and state sovereign lands, and "Changes to our numbers".
- **Quick views:** the default is now "Lands and leases"; "Everything" includes the two new layers.

## 2026-11-10 · Quieter labels on list cards

- **List cards** (lease cards, the selected-lease preview, featured story cards, public-land cards) now put one
  kind of value per line with one quiet label at the end of the line (source data, estimate, finding),
  instead of a tag after every value. Lease pages and map popups keep the full Source data / Estimate /
  Finding labels.

## 2026-11-10 · Round 4: About, data dates, labels, finishing

**Data:** same snapshots. No counts changed.

- **About and methodology inside the app** (`/about`; no link out to tahoelead.com): what the map is,
  where the data comes from, how leases are categorized (the state's lease type is Source data;
  category and kind are Estimates from the text), the screen score, what "candidate for review" means
  (this map assigns it, the state does not), the 7-stage review, and a dated "Changes to our numbers"
  (Nov 10, 2026: infrastructure 842 → 758, and why).
- **Data dates.** For each dataset (CSLC leases, CPAD 2026a, granted lands, school lands, water lines):
  when it was pulled and the source's own last-updated date where it publishes one (CPAD's release name
  is its version). On the map ("Data sources and dates" in the view panel) and on the About page, with
  CSLC's caveats: approximate locations, incomplete layer, "Active" is not evidence of use.
- **Three labels, everywhere a value is shown:** Source data (the official record), Estimate (this map's
  classification or score, with its reason), Finding (an editorial determination, such as a case study or
  a site's review stage). Added where values had none: map popups, list cards, the selected-lease preview,
  featured story cards, public-land cards, quick filters, the lease key, lease page headers, case studies,
  records and the review stage.
- **Commission records** section on lease pages (Source data, newest first), empty for now. It reads
  per-lease JSON (`data/records/<source>/<PRC>.json`, or folders in `RECORDS_DIRS`) from any number of
  sources and drops duplicates by URL.
- **"Send a correction" removed.** A small **Share** on lease pages and featured stories: copy link, and
  the native share sheet on phones.

## 2026-11-10 · Classifier fixes: missed utilities, bridge mentions

**Data:** same lease snapshot. Infrastructure 744 → **758**; the 7 candidates for review are unchanged.

- **Missed utilities added.** "Overhead wire" and "wire crossing" (8 Right of Way leases) and "power
  conduit" (1) are now Power; water lines named "water transportation/transmission/supply/distribution/
  conveyance line, main or pipe" and "waterline" are now Water (5 more leases). On recreational leases
  these words stay dock accessories.
- **A mention is not a lease.** A road or bridge counts for Roads and bridges only when it is the leased
  facility, not when the text mentions damage to one (PRC 1615, a channel restoration, is now Other).
- Categories: Infrastructure 758 · Roads and bridges 181 · Shoreline protection 148 · Recreation 1,965 ·
  Public agency 696 · Commercial and industrial 214 · Other 244. Primary kind: cable 219, pipeline 139,
  water/outfall 286, power 114 (any kind: 240 / 144 / 302 / 125). Three water pipelines that read
  Pipeline now read Water (3228, 7818, 9350). Screen scores rose for the 14 new infrastructure leases.

## 2026-11-10 · Round 3 icons: kinds you can see and browse

**Data:** same lease snapshot (CSLC layer pulled 2026-11-06, 4,206 leases). Infrastructure is
unchanged at 744; screen scores and the 7 candidates for review are unchanged.

- **Two new categories** (Estimates, not part of Infrastructure): **Roads and bridges** 182
  (123 Streets and Highways leases, which were Public agency, plus 59 Right of Way leases whose text
  names a road, bridge or highway) and **Shoreline protection** 148 (Protective Structure Use:
  seawalls, riprap, bulkheads). Right of Way leases with no text, or with no road or utility words,
  stay in Other. Categories now: Infrastructure 744 · Roads and bridges 182 · Shoreline protection
  148 · Recreation 1,965 · Public agency 697 · Commercial and industrial 214 · Other 256.
- **Every infrastructure kind is kept**, not only the first. 48 infrastructure leases name more
  than one (a pipeline and a cable, say). The first named is the primary and sets the icon; the
  lease page lists all of them; filters match any. Next to water or sewer words, a bare "pipeline"
  ("sewer outfall pipeline") is the water pipe and adds no second Pipeline kind unless the text names
  oil, gas or petroleum. Leases per kind (any): cable 240, pipeline 147, water/outfall 295, power 116.
- **Icons (Set A: gold disc, ink line)** for cable, pipeline, water/outfall, power, roads and
  bridges, and shoreline protection. On the map they appear from zoom 11 at 24px; below that, dots
  and counts as before. Roads and bridges and shoreline protection sit on a lighter gold disc, one
  step quieter than infrastructure. Recreation and the other categories stay dots. In the key the
  icons are 20px. With Color by on, the disc takes that color.
- **Explore by kind:** each row of the lease key shows its statewide count and, in one click, shows
  only that kind (click again for all). Shareable: `?kind=cable`, `?kind=roads`, … Old `?type=`
  and `?cat=` links still work.
- **The classifier is one standalone module:** `lib/lease-classifier.mjs` (no imports; types in
  `lib/lease-classifier.d.ts`), so other projects can reuse it.

## 2026-11-10 · Round 3: lease data you can read

**Data:** same lease snapshot (CSLC layer pulled 2026-11-06, 4,206 leases). The classification
changed, so some estimates changed (see below). The 7 candidates for review are unchanged.

- **Categories from the state's own lease type.** Each lease now has a category (Estimate),
  grouped from the layer's TypeofLease field (Source data): Infrastructure 744 (17.7%) ·
  Recreation 1,965 (46.7%) · Public agency 820 (19.5%) · Commercial and industrial 214 (5.1%) ·
  Other 463 (11.0%). "Other" was 3,255 of 4,206 (77.4%).
- **Infrastructure type (cable, pipeline, water/outfall, power) only from the Improvements text**,
  and only for Infrastructure leases: 219 cable, 142 pipeline, 278 water/outfall, 105 power. It no
  longer reads the lease type text (every "Oil & Gas Lease" used to count as a pipeline), and
  recreational leases no longer count dock accessories ("electrical conduit", "water intake",
  dock "cables") as infrastructure. Among facility words, the first in the text wins.
- **Screen scores:** 221 leases changed (214 down, 7 up), almost all recreational docks and oil
  and gas leases losing the infrastructure points they got from accessory or lease-type words.
- **Priority by strength, not color.** Lease marks stay gold. Infrastructure is the strongest mark
  (full gold, dark outline, larger); public agency and commercial are lighter; recreation and other
  are small and pale but outlined. Color by Category, Type, Era or Score stays opt-in in the lease
  key. Power is purple when coloring by type (gold is the lease color).
- **Filters as plain questions:** What is it? · When was it authorized? · What's its status? (term
  current, expired, or no end date on file; the state's own non-operational wording; candidates for
  review). "Advanced" holds the score slider, region, county and waterbody. Filters stay in the URL
  (`cat=`, `type=`, `era=`, `status=`, `nonop=1`, …); old links still work (`type=other` now means
  the four non-infrastructure categories).
- **Labels:** the state's lease type says Source data; category and infrastructure type say
  Estimate, with the words that triggered them.

## 2026-11-10 · Round 2: greens, every park, layers you peel back (plus Round 1 adjustments)

**Data:** same CPAD snapshot (2026-11-06, CPAD 2026a, 17,930 units) and lease snapshot. The public
land tiles were rebuilt from that snapshot: 40 very small units (0–2.6 acres) that never appeared
at any zoom are now on the map, so "in view" counts for public land can be slightly higher. Every
CPAD unit is drawn from zoom 10. Audit: `docs/cpad-audit-2026-11.md` (`node scripts/audit-cpad.mjs`).

### Round 1 adjustments
- **Right panel never clips.** Compact rows, Quick view as one menu, the 3D switch in the header;
  lease key, filters and reference layers fold away. Everything common fits at 1280×720. If an
  open section runs long, the panel scrolls with a visible "More below" and a fade at the edges.
- **Home always shows all of California** with a small margin, at every window size and after any
  resize (a window grown after loading used to clip San Diego).
- **Place names stay clean.** Public land was drawn over the place names, washing out Chico,
  Salinas, Bakersfield and Los Angeles; it now sits under them. Names under a lease cluster
  slide aside or hide.
- **Outside California: a light landscape** with faint relief, lakes and major rivers, and no
  names. `?mask=flat` shows the flat version.

### Round 2
- **All public land is green; the shade is the owner level** (CPAD's agency level): State lands
  (darkest), Federal lands, Local and nonprofit (counties, cities, special districts, nonprofits,
  and CPAD's few joint, tribal and private holdings).
- **Lease marks are muted gold with a dark outline**, clusters and points. Lease colors can still
  switch to Type or Era ("Lease colors and key").
- **Layer stack in the right panel**, in this order: State lands · Lease sites · Federal lands ·
  Local and nonprofit · Reference layers. Each row is the legend and the switch, with its count.
- **Quick views:** Everything · Leases only · Public lands only · Parks only (land CPAD marks Open
  Access) · State lands only.
- **Deep links:** `?layers=state,leases,federal,local` (add `open` for open land only). Old
  `?layers=spaces,leases` links still work.
- **Access on every public space**, as source data: CPAD's own access type with a plain reading.

## 2026-11-09 · Round 1 fixes: California fills the frame, quiet outside, more names, county lines

No data changes: same CSLC lease snapshot (2026-11-06, 4,206 leases) and CPAD layer.

- **Home fills the map with California** at every window size: the state is fitted to the map area
  (clear of the top-left buttons) instead of reserving a column for the view panel. The view panel
  floats over Nevada and is capped so it ends above California's border at Home; it scrolls inside.
- **The map stays on California:** no zooming out past Home, and panning stays within the Home view
  plus a small margin. Resizing the window re-frames Home if the map was showing it.
- **Quiet outside California:** one flat neutral over neighboring land (no relief, roads or land
  cover), water still drawn as water, neighboring state lines as hairlines. No labels outside the
  state. The coastline comes from the basemap, so it stays exact. `?mask=fade|outline` still compare.
- **More California place names**, tiered by zoom: statewide shows big cities, mountain ranges, the
  ocean and the largest bays and lakes; around zoom 7 towns, main rivers, more lakes and bays, smaller
  ranges and major passes; from zoom 9 villages, the basemap's river and lake names and peaks. A short
  hand-placed list (`data/ref/ca-labels.geojson`) covers ranges, rivers, bays, lakes and passes.
  Labels slide aside or drop rather than sit under a lease mark. Park names start at zoom 10, below
  place names.
- **County lines:** faint shared county borders appear as you zoom in. "County lines" in Reference
  layers makes them stronger and names the counties.
- **List headers:** "Public spaces" and "Leases" headers no longer have the cards' Fly in and
  Visitor info buttons drawn through them while scrolling.

## 2026-11-09 · Round 1: fixes, the California frame, new layout, Fly in

No data changes: same CSLC lease snapshot (2026-11-06, 4,206 leases) and CPAD layer.

### Fixes
- **Filters overflow.** The filters now live inside the right-side view panel, which has a
  max height and scrolls internally; nothing renders above the window on laptop-height screens.
- **Search selection.** A lease picked from search (or opened by `?prc=`) is pinned at the top
  of the list.
- **Enter on a place name.** "Monterey" + Enter goes to Monterey. Enter goes to a lease only when
  the query looks like a PRC number (`1579`, `PRC 944`, `478-26`).
- **Empty and error states.** Searches with no match say so and suggest what to try;
  `?prc=<unknown>` shows a not-found notice; `/lease/<unknown>` and other bad URLs get a
  not-found page with search and "Back to map".
- **Cold load.** Counts read "Loading…" (with placeholder cards) until the data arrives,
  instead of "0 in view".
- Basemap boundary filters no longer warn on missing `admin_level` / `maritime`.

### California frame
- Everything outside California is faded to a quiet neutral, with faint neighboring-state lines
  and a California outline. One setting (`MASK_MODE` in `lib/config.ts`: `fade`, `blank`,
  `outline`); `?mask=` tries another per visit. The outline is dissolved from the committed
  county file (`data/ref/ca-outline.geojson`).
- A California-silhouette **Home** button (top left, with zoom, compass and locate) returns to
  the whole state, framed the same way every time. It replaces the "CA" text button.
- The first view is Home on desktop and phone.
- Map credits collapse to an ⓘ button so they never cover the state.
- New browser-tab icon: the same California outline (SVG that adapts to dark tabs, plus PNG,
  ICO and apple-touch-icon fallbacks).

### New layout
- **Right side of the map:** the view panel holds the layer toggles (Public spaces, Leases) with
  their counts, the 3D terrain switch, lease colors and legend, filters and reference layers.
  It collapses to a bar on small windows and moves into the bottom sheet on phones.
- **Left panel:** content only (stories, lists, lease details), wider: 360 / 420 / 480 px by
  window width. `?panelw=<px>` tries another width.

### Fly in
- "Fly in 3D" is now **Fly in**, and every lease has it: lease cards, the selected-lease preview
  (replacing "Zoom to"), lease pages (`/?prc=<n>&fly=1`) and public-space cards.
- Sites without a tuned camera get an automatic one: pitch 60°, a fixed zoom, and a bearing
  chosen from elevation tiles so terrain doesn't hide the site. PRC 1579 and 944 keep their
  hand-tuned cameras.
- Per-lease camera overrides live in `data/cameras.json` (no code change needed).
- After a fly-in, **Back to previous view** returns to where you were; Home always works.
- Reduced-motion settings jump instead of animating.
