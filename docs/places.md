# Places: every name is a door

Anything with a name on the map is a place: it has a kind, an id and a stable address. Tapping a name opens a small
card; counties, agency areas and species also have a page.

## The registry of kinds: `places/kinds.json`

One entry per kind: where its features come from, how its id and address are made, what its card shows, whether it
has a page.

| Kind | From | Address | Card | Page |
|---|---|---|---|---|
| County | the Counties agency layer | `/county/placer` | yes | yes |
| Agency area | water boards, coastal zone, Tahoe Region, Army Corps districts, marine sanctuaries | `/agency/lahontan-water-board` | yes | yes |
| Species | `data/species/species.json` | `/species/california-condor` | yes (Species tab) | yes |
| Land unit | the public-land tiles | none | yes | no |
| Lease | the lease layer | `/lease/944` | yes | yes |
| Landmark | the background map's labels: peaks, passes, lakes, rivers, ranges, towns | none | simple | no |

A new jurisdiction layer added with `npm run layer:new` becomes a kind's source by adding its id to that kind's
`from.layers` (and a line to `what`). Nothing else lists the places.

## What is built, and when

- `python3 scripts/species/build_species.py places` works out, exactly and from the shapes as drawn, which listed
  species' areas and which other agency areas overlap each place (`data/species/places.json`). A sliver does not
  count: two shapes must share five square kilometres or a hundredth of the smaller.
- `node scripts/build-places.mjs` (part of `predev` and `prebuild`) joins that with the leases and land units inside
  each place, using the same join as the Oversight lists, and writes `data/generated/places.json` (the pages' lists)
  and `public/data/places.json` (the cards' index, about 40 kB, fetched the first time a name is tapped).
- Pages are static: `app/county/[slug]`, `app/agency/[slug]` on one template (`components/place/PlacePage.tsx`),
  and each list downloads as CSV from `…/<slug>/<list>.csv` with exactly the rows the page counts.
  **A card's counts, a page's counts and a CSV's rows are the same numbers by construction** (`npm run check:ui`
  checks ten places).

## Tapping names (`layers/host.ts`)

Tap priority: marks (leases and any marks a build adds), then names, then land units, then empty map ("what is
here"). A name is: a boundary's name placed by `lib/boundary-names.ts`, a county name of the reference layer, or a
label of the background map listed under the landmark kind. The hit box is a finger wide on phones. On desktop the
pointer changes over a name. In an Oversight list, an open row's "About it" opens the same card.

## A build with more lists

`scripts/places-extra.mjs`, if present, is given the places and adds its own lists (`place.extra`); the card, the page
and the CSV pick them up.
