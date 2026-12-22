# Releasing

One command checks and ships: `npm run release` (from this folder, on `main`, with nothing uncommitted).

    npm run release                 # quick checks, push, wait, verify the live site; then the second site, if set up
    npm run release -- --dry-run    # everything except the push, the merge commit and the deploy
    npm run release -- --full       # the full checks first, then as above
    npm run release -- --public-only | --second-only

It stops at the first failure with a plain message, and ends with a short summary: what shipped, the addresses, the
rollback points, and the default view's size and speed.

## Two tiers of checks

| Tier | Command | What | When |
|---|---|---|---|
| Quick (under three minutes) | `npm run check:quick` | About a dozen checks of what must never break: the default view within its size and speed budgets; Nature quiet; a species opens and clears; the layers modules; a lease as a card and as a file; old addresses; Browse and a CSV; start fresh; the phone layout; the cover (up at the bare address, skipped by a link, Explore, a phone). | Every release (the release command runs it against a production build). |
| Full | `npm run check:ui` | Everything else, by area. `ONLY=<words>` runs one area or one check: `ONLY=ambience`, `ONLY="lease file"`. | Before a big change ships (`--full`), or on request. |
| Speed | `npm run check:perf` | The speed budgets in `tests/budgets.json`, median of three, desktop and phone. | When the map's drawing or loading changed. |

Both tiers run against a production build (`npm run build && npm run start`), or a deployed site with
`BASE=https://…`. Checks that need hooks only the development server has are named `dev only:` and skip themselves
elsewhere. Also part of every release: `npm run data:check` and `npm run theme:check`.

## A second site

The release command can also ship a sibling site built from another branch in its own git worktree (its own theme,
its own `site.config.json`, its own layers). It is described in `release.local.json`, which is not committed; copy
`release.local.example.json`. The command then merges `main` into that branch (never the reverse), stops on a
conflict and names the files, checks that the second site's own pieces are there and are not on `main`, and deploys.
The `words` list in that file is searched for on `main` (files and commit messages) before anything is pushed.

The second site can list further deployments of the same branch under `also`: the same code with other settings, at
another address. Each is built, checked and deployed after it, in the same run. One marked `"locked": true` sits
behind a sign-in. For it the release asks its local build for the six addresses the way an outside visitor would
and stops, before deploying, unless every one is refused; after deploying it asks the live site the same. If the
entry has `signIn` and the environment variable it names holds the password (`RELEASE_PASSWORD=… npm run release`),
the six are then also loaded signed in. The password is never written to a file by the release.

## Rolling back

**The public map** deploys from `main` on GitHub.
1. Fastest: in Vercel, open the project's Deployments, find the last good one (the release summary names the commit
   that was live before), and choose "Promote to Production". Nothing in git changes.
2. To make it stick: `git revert <bad commits>` on `main`, then `npm run release`. Do not force-push.

**The second site** deploys from this machine.
1. Fastest: `vercel rollback` in its worktree (or promote the previous deployment in Vercel).
2. To rebuild the earlier state: the release tags the branch before each merge (`pre-release-<date>`). Check that
   tag out in the worktree, run the deploy command from `release.local.json`, then return to the branch.
