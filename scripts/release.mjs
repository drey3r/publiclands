// npm run release  [-- --full] [--public-only] [--second-only] [--dry-run]
//
// One release for both maps. In order, stopping at the first failure with a plain message:
//   1. Quick checks on main: build, data:check, theme:check, the private-words search, the smoke checks.
//   2. Push main; wait for the public deployment; load six addresses on the live site.
//   3. Merge main into the second site's branch in its worktree (a conflict stops here and names the files).
//   4. Quick checks there, including that its own pieces are present there and absent from main.
//   5. Build and deploy the second site; load the same six addresses there. Then each further deployment of the
//      same branch listed under its "also" (its own settings, its own address), in the same way. One that sits
//      behind a sign-in ("locked": true) must refuse the six to a visitor who has not signed in: asked of its
//      local build before it is deployed, and of the live site after.
//   6. A ten-line summary: what shipped, both addresses, the two rollback points, speed and size.
//
// The second site (a private sibling built from another branch) is described in release.local.json, which is not
// committed: see release.local.example.json. Without that file only the public map is released.
// --dry-run does everything except push, merge-commit and deploy. docs/releasing.md has the rollback steps.
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const DRY = args.has("--dry-run"), FULL = args.has("--full");
const localFile = path.join(root, "release.local.json");
const local = fs.existsSync(localFile) ? JSON.parse(fs.readFileSync(localFile, "utf8")) : {};
const PUBLIC = local.public ?? { url: "https://publiclands.dev", repo: "drey3r/publiclands" };
const second = local.second ?? null;
const doPublic = !args.has("--second-only") && !args.has("--private-only");
const doSecond = !!second && !args.has("--public-only");
const t00 = Date.now();
const summary = [];
const say = (s) => console.log(`\n== ${s}`);
/** Things to put back if the release stops part-way (a dry run's uncommitted merge, a server). */
const undo = [];
const stop = (msg) => { for (const f of undo.splice(0).reverse()) { try { f(); } catch { /* best effort */ } } console.error(`\nRELEASE STOPPED: ${msg}`); process.exit(1); };
// On a Mac the checks are run under caffeinate: a machine that sleeps mid-run fails them by timeout.
const AWAKE = process.platform === "darwin" ? "caffeinate -i " : "";
const sh = (cmd, o = {}) => execSync(cmd, { cwd: o.cwd ?? root, env: { ...process.env, ...(o.env ?? {}) }, stdio: o.quiet ? ["ignore", "pipe", "pipe"] : "inherit", encoding: "utf8", maxBuffer: 1 << 28 });
const out = (cmd, o = {}) => sh(cmd, { ...o, quiet: true }).trim();
const step = (name, fn) => { try { return fn(); } catch (e) { stop(`${name} failed.\n${String(e.stdout ?? "").split("\n").slice(-25).join("\n")}${String(e.stderr ?? e.message ?? "").split("\n").slice(-12).join("\n")}`); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The six addresses that must answer on a live site, each with a word its page must contain. */
const SIX = [["/", "Lease"], ["/lease/3277", "Honker Bay"], ["/species/white-abalone", "White abalone"], ["/counties", "Counties"], ["/explore", "Explore"], ["/data/leases.min.json", "\"p\":"]];
async function six(base, o = {}) {
  for (const [p, word] of SIX) {
    let ok = false, why = "";
    for (let i = 0; i < 3 && !ok; i++) {
      try {
        const r = await fetch(base + p, { redirect: "follow", headers: o.cookie ? { cookie: o.cookie } : {} }); const text = await r.text();
        if (o.locked) { ok = refusal(r.status, text, word); why = `is not refused to a visitor who has not signed in (it answers ${r.status})`; }
        else { ok = r.ok && text.includes(word); why = r.ok ? `answers, but without "${word}"` : `answers ${r.status}`; }
      } catch (e) { why = String(e.message); }
      if (!ok) await sleep(4000);
    }
    if (!ok) stop(`${base}${p} ${why}.`);
    console.log(`  ok  ${base}${p}${o.locked ? "  (refused, as it should be)" : o.cookie ? "  (signed in)" : ""}`);
  }
}
/** A refusal: 401 or 403, and nothing of the page in the answer. */
const refusal = (status, text, word) => (status === 401 || status === 403) && !text.includes(word);
/** The six, asked of a local build the way a visitor from elsewhere would ask (a Host that is not this machine): all must be refused. */
async function sixRefusedLocally(port, label) {
  for (const [p, word] of SIX) {
    const r = await new Promise((res, rej) => { const q = http.request({ host: "127.0.0.1", port, path: p, headers: { Host: "release-check.invalid", Accept: "text/html" } }, (m) => { const b = []; m.on("data", (d) => b.push(d)); m.on("end", () => res({ status: m.statusCode, text: Buffer.concat(b).toString() })); }); q.on("error", rej); q.end(); });
    if (!refusal(r.status, r.text, word)) stop(`${label}: the local build does not refuse ${p} to a visitor who has not signed in (it answers ${r.status}). Not deployed.`);
  }
  console.log(`  ok  the local build refuses all six addresses to a visitor who has not signed in`);
}
/** Sign in to a locked site (POST {password}); returns the cookie to send. */
async function signIn(url, password) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
  const cookie = r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  if (!r.ok || !cookie) stop(`${url} did not accept the sign-in (it answers ${r.status}).`);
  return cookie;
}
/** Build in a folder, serve it, run the quick (and, with --full, the full) checks against it. Returns the speed and size line. */
async function checks(cwd, env, port, label, locked = false) {
  say(`${label}: build`);
  step(`${label}: the build`, () => sh("npm run build", { cwd, env, quiet: true }));
  step(`${label}: data:check`, () => sh("npm run data:check", { cwd, env, quiet: true }));
  step(`${label}: theme:check`, () => console.log("  " + out("npm run theme:check --silent", { cwd, env }).split("\n").pop()));
  say(`${label}: checks against the production build`);
  const server = spawn(path.join(cwd, "node_modules/.bin/next"), ["start", "-p", String(port)], { cwd, env: { ...process.env, ...env }, stdio: "ignore" });
  undo.push(() => server.kill());
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://localhost:${port}/`)).ok) break; } catch { /* not up yet */ } await sleep(1000); }
    const e = { ...env, BASE: `http://localhost:${port}` };
    if (locked) await sixRefusedLocally(port, label);
    if (FULL) step(`${label}: the full checks`, () => sh(`${AWAKE}node tests/ui.check.mjs`, { cwd: root, env: e }));
    const log = step(`${label}: the quick checks`, () => out(`${AWAKE}node tests/smoke.check.mjs`, { cwd: root, env: e }));
    console.log(log.split("\n").map((l) => "  " + l).join("\n"));
    return (/(\d+) elements, marks on screen in (\d+) ms/.exec(log) ?? []).slice(1);
  } finally { server.kill(); }
}

// ---------------------------------------------------------------- 1. main
const branch = out("git rev-parse --abbrev-ref HEAD");
if (branch !== "main") stop(`this folder is on "${branch}"; a release starts from main.`);
if (out("git status --porcelain")) stop("there are uncommitted changes on main. Commit them (or put them away) first.");
const head = out("git rev-parse --short HEAD"), was = out("git rev-parse --short origin/main");
let numbers = [];
if (doPublic) {
  say("main: nothing about the second site");
  // Every word in release.local.json's "words" (the second site's names) must be absent from main: files and messages.
  const words = (local.words ?? []).filter(Boolean);
  if (words.length) {
    const re = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    const hit = (cmd) => { try { return out(cmd); } catch { return ""; } };
    const inFiles = hit(`git grep -n -i -E "${re}" -- . ":!release.local.example.json"`);
    const inLog = hit(`git log origin/main..HEAD --format=%s%n%b | grep -i -E "${re}"`);
    if (inFiles || inLog) stop(`main names the second site:\n${(inFiles + "\n" + inLog).split("\n").slice(0, 12).join("\n")}`);
    console.log(`  ok  ${words.length} words searched for in files and commit messages: none found`);
  } else console.log("  (no words listed in release.local.json: search skipped)");
  for (const p of second?.onlyThere ?? []) if (fs.existsSync(path.join(root, p))) stop(`${p} is on main; it belongs only to the second site.`);
  numbers = await checks(root, {}, 3180, "main");
  // ---------------------------------------------------------------- 2. the public map
  say(`push main (${was}..${head})`);
  if (was === head) console.log("  nothing new to push");
  else if (DRY) console.log("  dry run: not pushed");
  else {
    step("the push of main", () => sh("git push origin main"));
    say("waiting for the public deployment");
    const sha = out("git rev-parse HEAD");
    let state = "";
    for (let i = 0; i < 80 && state !== "success"; i++) {
      await sleep(8000);
      try { state = JSON.parse(out(`gh api repos/${PUBLIC.repo}/commits/${sha}/status`)).state; } catch { state = "unknown"; }
      if (state === "failure" || state === "error") stop("the public deployment failed (see the commit's status on GitHub, and the build log on Vercel).");
    }
    if (state !== "success") stop("the public deployment did not report success within eleven minutes.");
  }
  if (!DRY) { say("the live public site"); await six(PUBLIC.url); }
  summary.push(`Public map: ${PUBLIC.url}  ${was === head ? "(unchanged)" : DRY ? `(dry run: ${head} not pushed)` : `main ${head} is live`}`, `  roll back: redeploy ${was} (docs/releasing.md)`);
  if (numbers.length) summary.push(`  default view: ${numbers[0]} elements, lease marks on screen in ${numbers[1]} ms (local production build)`);
}

// ---------------------------------------------------------------- 3 to 5. the second site
if (doSecond) {
  const wt = path.resolve(root, second.worktree);
  const g = (c) => out(`git ${c}`, { cwd: wt });
  if (g("rev-parse --abbrev-ref HEAD") !== second.branch) stop(`${second.worktree} is not on "${second.branch}".`);
  if (g("status --porcelain")) stop(`${second.worktree} has uncommitted changes.`);
  const before = g("rev-parse --short HEAD");
  const tag = `pre-release-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")}`;
  say(`merge main into ${second.branch}`);
  if (!DRY) g(`tag ${tag}`); // the rollback point: this branch as it is before this release
  if (g("merge-base --is-ancestor main HEAD; echo $?") === "0") console.log("  already merged");
  else {
    if (DRY) undo.push(() => g("merge --abort"));
    try { g(`merge main --no-edit ${DRY ? "--no-commit --no-ff" : ""}`); }
    catch { const files = g("diff --name-only --diff-filter=U"); g("merge --abort"); stop(`the merge of main into ${second.branch} has conflicts in:\n  ${files.split("\n").join("\n  ")}\nResolve them in ${second.worktree}, commit, and run the release again with --second-only.`); }
  }
  try {
    for (const p of second.onlyThere ?? []) if (!fs.existsSync(path.join(wt, p))) stop(`${p} is missing from ${second.branch}.`);
    const n2 = await checks(wt, second.env ?? {}, 3181, second.name ?? second.branch);
    say(`build and deploy ${second.name ?? second.branch}`);
    if (DRY) console.log("  dry run: not deployed");
    else {
      step("the deployment", () => sh(second.deploy, { cwd: wt, env: second.env ?? {} }));
      say("the live second site");
      await six(second.url);
    }
    summary.push(`${second.name ?? "Second site"}: ${second.url}  ${DRY ? "(dry run: not deployed)" : `${second.branch} ${g("rev-parse --short HEAD")} is live`}`, `  roll back: git tag ${tag} (was ${before}); redeploy from it (docs/releasing.md)`);
    if (n2.length) summary.push(`  default view: ${n2[0]} elements, marks on screen in ${n2[1]} ms (local production build)`);
    // Further deployments of the same branch, each with its own settings (laid over the second site's) and address.
    for (const more of second.also ?? []) {
      const name = more.name ?? more.url, env = { ...(second.env ?? {}), ...(more.env ?? {}) };
      const n3 = await checks(wt, env, 3182, name, !!more.locked);
      say(`build and deploy ${name}`);
      if (DRY) console.log("  dry run: not deployed");
      else {
        step(`the deployment of ${name}`, () => sh(more.deploy ?? second.deploy, { cwd: wt, env }));
        say(`the live site: ${name}`);
        await six(more.url, { locked: !!more.locked });
        // With the password in the environment variable the entry names, the six are also loaded signed in.
        const password = more.locked && more.signIn ? process.env[more.signIn.env] : "";
        if (password) await six(more.url, { cookie: await signIn(more.url + more.signIn.path, password) });
        else if (more.locked) console.log("  (not checked signed in: no password was given to this run)");
      }
      summary.push(`${name}: ${more.url}  ${DRY ? "(dry run: not deployed)" : `${second.branch} ${g("rev-parse --short HEAD")} is live${more.locked ? ", behind its sign-in" : ""}`}`, `  roll back: as above, with this entry's deploy command`);
      if (n3.length) summary.push(`  default view: ${n3[0]} elements, marks on screen in ${n3[1]} ms (local production build)`);
    }
  } finally { if (DRY) { try { g("merge --abort"); } catch { /* nothing to abort */ } } }
}

say(`${DRY ? "Dry run finished" : "Released"} in ${Math.round((Date.now() - t00) / 1000)} s`);
console.log(summary.join("\n"));
console.log(`Checks: ${FULL ? "full and quick" : "quick"} tier on each site's production build.`);
