/**
 * Acceptance build: makes every creature in dev/acceptance-creatures.js in the real Creature Creator,
 * using only its own controls (mouse clicks on limbs, parts and spine handles, the floating toolbar,
 * the Body tab's buttons, the Exact numbers panels, double-clicking catalogue cards, paint schemes),
 * checks the editor ended up holding the design, that it can be saved and that nothing passes through
 * the body, then photographs it in Build and in Test (walking).
 *
 *   npm install --no-save playwright-core three@0.160.0
 *   CHROME=/usr/bin/google-chrome node dev/build-creatures.mjs [--only=human] [--out=dir]
 *
 * Exits non-zero if any creature can't be built.
 */
/* global process, Event */
import { createServer } from "node:http";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { ACCEPTANCE, recipeRecord } from "./acceptance-creatures.js";
import { validateCreature } from "../creature/format.js";
import { creaturePart } from "../creature/parts.js";
import { LIMB_PRESETS, segmentsOf } from "../creature/limbs.js";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const ROOT = normalize(join(fileURLToPath(import.meta.url), "../../../.."));
const THREE = join(ROOT, "games/spore/node_modules/three/build/three.module.js");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp3": "audio/mpeg" };
const server = createServer(async (req, res) => {
  const file = normalize(join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (!file.startsWith(ROOT)) return res.writeHead(403).end();
  try {
    if (!(await stat(file)).isFile()) throw new Error("dir");
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://127.0.0.1:${server.address().port}/games/Spore.html?debug`;
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const OUT = process.argv.find((a) => a.startsWith("--out="))?.slice(6) || "/tmp/acceptance";
await mkdir(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const C = "window.__spore.creatureEditor.debug";
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });

const SECTION = { mouth: "mouth", eye: "senses", ear: "senses", hand: "graspers", foot: "feet" };
const sectionOf = (id) => {
  const d = creaturePart(id);
  return SECTION[d.slot] || d.section;
};
const deg = (r) => (r * 180) / Math.PI;
let failed = 0;

async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message || e)));
  await page.route("https://cdn.jsdelivr.net/**", (r) => {
    const addon = r.request().url().split("three@0.160.0/")[1];
    r.fulfill({ path: addon?.startsWith("examples/") ? join(dirname(THREE), "..", addon) : THREE, contentType: "text/javascript" });
  });
  await page.route(/r2\.dev/, (r) => r.fulfill({ status: 404, body: "" }));
  await page.goto(BASE);
  await page.waitForFunction(() => window.__spore?.galaxyStart?.mode === "title", null, { timeout: 60000 });
  await page.evaluate(() => {
    localStorage.setItem("johnny-spore-editor-tips", JSON.stringify({ off: 1 }));
    const S = window.__spore;
    S.closeStartScreen();
    document.querySelector("#intro").style.display = "none";
    S.startCreatureStage(false, false);
  });
  await page.waitForFunction(() => !!window.__spore.creatureEditor, null, { timeout: 60000 });
  await sleep(1200);
  // As if every fossil had been found: every part unlocked, plenty of DNA.
  await page.evaluate(`${C}.grant()`);
  return { ctx, page, errors };
}

/** Click a button by selector (it must exist and be enabled). */
async function click(page, sel) {
  const el = page.locator(sel).first();
  await el.waitFor({ state: "visible", timeout: 5000 });
  if (await el.isDisabled()) throw new Error("disabled: " + sel);
  await el.click();
  await sleep(140);
}
/** Click a point on the 3D view (a tap on the creature). */
async function clickAt(page, pt) {
  if (!pt) throw new Error("nothing on screen to click");
  await page.mouse.click(pt.x, pt.y);
  await sleep(160);
}
/** Type a value into an Exact numbers box and commit it (as pressing Enter would). */
async function setNumber(page, key, value) {
  const ok = await page.evaluate(
    ([k, v]) => {
      const el = document.querySelector(`.edDetails [data-n="${k}"]`);
      if (!el) return false;
      el.value = String(v);
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    },
    [key, value],
  );
  if (!ok) throw new Error("no number box " + key);
  await sleep(60);
}
const closeNumbers = async (page) => {
  if (await page.$(".edDetails .edX")) await click(page, ".edDetails .edX");
};
const rec = (page) => page.evaluate(`JSON.parse(JSON.stringify(${C}.rec))`);
const freeSpot = (page) =>
  page.evaluate(`(() => { const f = ${C}.freeArea(); const c = document.querySelector("canvas");
    for (let y = f.top + 20; y < f.bottom - 20; y += 18) for (let x = f.right - 30; x > f.left + 30; x -= 24) if (document.elementFromPoint(x, y) === c) { const h = ${C}.surfaceAt(x, y); if (!h) return { x, y }; }
    return null; })()`);
async function deselect(page) {
  await page.keyboard.press("Escape");
  const spot = await freeSpot(page);
  if (spot) await clickAt(page, spot);
}

async function build(page, c) {
  const target = validateCreature(recipeRecord(c));
  const log = [];
  // 1. Take off the starting limbs: tap each on the body, then Delete in its toolbar.
  for (let guard = 0; (await rec(page)).limbs.length && guard < 12; guard++) {
    await deselect(page);
    const pt = await page.evaluate(`${C}.limbScreen(0)`);
    await clickAt(page, pt);
    await click(page, '#ceCtx [data-ctx="ldel"]');
  }
  log.push("removed the starting limbs by tapping them and pressing Delete");
  // 2. Take off the starting parts, all but the mouth (a new mouth swaps the old one).
  for (let guard = 0; guard < 12; guard++) {
    const r = await rec(page);
    const i = r.parts.findIndex((p) => creaturePart(p.id).slot !== "mouth");
    if (i < 0) break;
    await deselect(page);
    await clickAt(page, await page.evaluate(`${C}.partScreen(${i})`));
    await click(page, '#ceCtx [data-ctx="del"]');
  }
  // 3. Spine: the right number of vertebrae (select one, then Add or Remove in its toolbar).
  for (let guard = 0; guard < 12; guard++) {
    const n = (await rec(page)).spine.length;
    if (n === target.spine.length) break;
    await deselect(page);
    await clickAt(page, await page.evaluate(`${C}.handleScreen(${Math.max(0, n - 2)})`));
    await click(page, `#ceCtx [data-ctx="${n < target.spine.length ? "ins" : "rm"}"]`);
    if (n < target.spine.length && (await rec(page)).spine.length === n) {
      // No room for another vertebra: stretch the body first, the way a player would.
      for (const [i, x] of [[0, -2.6], [n - 1, 2.6]]) {
        await deselect(page);
        await clickAt(page, await page.evaluate(`${C}.handleScreen(${i})`));
        await click(page, '#ceCtx [data-ctx="nnum"]');
        await setNumber(page, "x", x);
        await closeNumbers(page);
      }
      log.push("stretched the body to make room");
    }
  }
  if ((await rec(page)).spine.length !== target.spine.length) throw new Error("could not reach " + target.spine.length + " vertebrae");
  // 4. Each vertebra to its place with Exact numbers. Like a player dragging handles a bit at a time,
  //    the whole spine moves there in steps (a vertebra may only go where the gaps and bends stay
  //    legal, so one big jump can be refused), then a few clean-up passes.
  const start = (await rec(page)).spine;
  const steps = [0.2, 0.4, 0.6, 0.8, 1, 1, 1, 1];
  for (const [si, f] of steps.entries()) {
    let off = 0;
    const order = si % 2 ? [...target.spine.keys()].reverse() : [...target.spine.keys()];
    for (const i of order) {
      const end = target.spine[i],
        s0 = start[i];
      const want = { x: s0.x + (end.x - s0.x) * f, y: s0.y + (end.y - s0.y) * f, r: s0.r + (end.r - s0.r) * f, w: (s0.w || 1) + ((end.w || 1) - (s0.w || 1)) * f };
      const have = (await rec(page)).spine[i];
      const near = (a, b) => Math.abs(a - b) < 0.006;
      if (near(have.x, want.x) && near(have.y, want.y) && near(have.r, want.r) && near(have.w || 1, want.w)) continue;
      off++;
      await deselect(page);
      await clickAt(page, await page.evaluate(`${C}.handleScreen(${i})`));
      await click(page, '#ceCtx [data-ctx="nnum"]');
      for (const k of si % 2 ? ["x", "y"] : ["y", "x"]) await setNumber(page, k, +want[k].toFixed(3));
      await setNumber(page, "r", +want.r.toFixed(3));
      await setNumber(page, "w", Math.round(want.w * 100));
      await closeNumbers(page);
    }
    if (!off && f === 1) break;
  }
  log.push("shaped the spine vertebra by vertebra");
  // 5. Limbs: add from the Body tab, shape with Exact numbers, one-sided if asked, then the end part.
  for (const [li, l] of c.limbs.entries()) {
    await deselect(page);
    await click(page, '.ceRail [data-cat="body"]');
    await page.selectOption("#ceLimbKind", l.preset);
    await click(page, "#ceAddLimb");
    const want = target.limbs[li];
    const pr = LIMB_PRESETS.find((p) => p.id === l.preset);
    if (pr.nodes().length !== want.nodes.length) throw new Error(`${c.key}: limb ${li} has ${want.nodes.length} joints, the ${l.preset} preset ${pr.nodes().length}`);
    await click(page, "#ceLimbNums");
    await setNumber(page, "t", Math.round(l.t * 100));
    await setNumber(page, "angle", l.angle);
    await setNumber(page, "splay", l.splay);
    for (const [b, [len, dir, r]] of l.bones.entries()) {
      await setNumber(page, "len" + b, len);
      await setNumber(page, "dir" + b, dir);
      await setNumber(page, "r" + (b + 1), r);
    }
    await setNumber(page, "r0", l.root);
    await closeNumbers(page);
    if (l.solo) await click(page, "#ceLimbSolo");
    const now = (await rec(page)).limbs.at(-1);
    if (l.end && now.end !== l.end) {
      await click(page, `.ceRail [data-cat="${sectionOf(l.end)}"]`);
      await page.locator(`.cePart[data-part="${l.end}"]`).first().dblclick();
      await sleep(200);
    } else if (!l.end && now.end) {
      await click(page, '.ceRail [data-cat="body"]');
      await click(page, "#ceClearEnd");
    }
  }
  if (c.limbs.length) log.push(`added ${c.limbs.length} limb${c.limbs.length > 1 ? "s" : ""} from presets and set every bone with Exact numbers`);
  // 6. Parts: double-click the card (it goes on the body and is selected), then Adjust its numbers.
  for (const [id, t, angle, scale, roll] of c.parts) {
    await deselect(page);
    await click(page, `.ceRail [data-cat="${sectionOf(id)}"]`);
    await page.locator(`.cePart[data-part="${id}"]`).first().dblclick();
    await sleep(250);
    const r = await rec(page);
    const i = r.parts.findIndex((p) => p.id === id);
    if (i < 0) throw new Error(`${c.key}: ${id} didn't go on`);
    // A part that has just gone on is selected, with its toolbar up; otherwise tap it first.
    if (!(await page.locator('#ceCtx [data-ctx="num"]').isVisible())) await clickAt(page, await page.evaluate(`${C}.partScreen(${i})`));
    await click(page, '#ceCtx [data-ctx="num"]');
    await setNumber(page, "angle", angle);
    await setNumber(page, "t", Math.round(t * 100));
    await setNumber(page, "scale", Math.round(scale * 100));
    await setNumber(page, "roll", roll);
    await closeNumbers(page);
  }
  log.push(`placed ${c.parts.length} parts from the catalogue and adjusted them`);
  // 7. Paint with a ready-made scheme, and a name.
  await deselect(page);
  await click(page, '.edModes [data-mode="paint"]');
  await click(page, `.edScheme[title="${c.scheme}"]`);
  await click(page, '.edModes [data-mode="build"]');
  await page.fill("#ceName", target.name);
  await page.locator("#ceName").press("Enter");
  await deselect(page);
  log.push(`painted it with the ${c.scheme} scheme`);
  return { target, log };
}

/** Where the editor's design differs from the target, as readable lines. */
function differences(got, want) {
  const out = [];
  const near = (a, b, e = 0.012) => Math.abs((a ?? 0) - (b ?? 0)) <= e;
  if (got.spine.length !== want.spine.length) out.push(`spine ${got.spine.length} vs ${want.spine.length}`);
  else got.spine.forEach((n, i) => ["x", "y", "r"].forEach((k) => !near(n[k], want.spine[i][k]) && out.push(`vertebra ${i + 1} ${k} ${n[k]} vs ${want.spine[i][k]}`)) || (!near(n.w || 1, want.spine[i].w || 1) && out.push(`vertebra ${i + 1} width`)));
  if (got.limbs.length !== want.limbs.length) out.push(`limbs ${got.limbs.length} vs ${want.limbs.length}`);
  else
    got.limbs.forEach((l, i) => {
      const w = want.limbs[i];
      if (!near(l.t, w.t, 0.006) || !near(deg(l.angle), deg(w.angle), 0.6) || !near(deg(l.splay), deg(w.splay), 0.6)) out.push(`limb ${i + 1} placement`);
      if (l.end !== w.end) out.push(`limb ${i + 1} end ${l.end} vs ${w.end}`);
      if (!!l.solo !== !!w.solo) out.push(`limb ${i + 1} one-sided`);
      const a = segmentsOf(l.nodes),
        b = segmentsOf(w.nodes);
      if (a.length !== b.length) out.push(`limb ${i + 1} joints`);
      else a.forEach((g, k) => (!near(g.len, b[k].len, 0.012) || !near(deg(g.heading), deg(b[k].heading), 1.2)) && out.push(`limb ${i + 1} bone ${k + 1}`));
    });
  const key = (p) => `${p.id}@${Math.round(p.t * 100)}/${Math.round(deg(p.angle))}/${Math.round(p.scale * 100)}`;
  const gp = got.parts.map(key).sort(),
    wp = want.parts.map(key).sort();
  if (gp.join() !== wp.join()) out.push(`parts ${gp.join(" ")} vs ${wp.join(" ")}`);
  if (got.colors.base !== want.colors.base || got.pattern !== want.pattern) out.push("paint");
  return out;
}

const report = [];
for (const c of ACCEPTANCE) {
  if (only && only !== c.key) continue;
  const { ctx, page, errors } = await newPage();
  let line = { key: c.key, name: c.name, ok: false };
  try {
    const { target, log } = await build(page, c);
    const got = await rec(page);
    const diff = differences(validateCreature(got), target);
    const state = await page.evaluate(`({ problems: ${C}.limbProblems, done: !document.querySelector("#ceDone").disabled, why: document.querySelector("#ceDone").title })`);
    // Photos: a three-quarter view in Build, then walking in Test.
    await page.evaluate(`${C}.setView("side")`);
    await sleep(900);
    await page.evaluate(`(() => { const o = ${C}.orbit; o.yaw = -1.05; o.pitch = 0.16; })()`);
    await sleep(700);
    await page.screenshot({ path: join(OUT, `${c.key}-build.png`) });
    await click(page, '.edModes [data-mode="test"]');
    await sleep(1600);
    await page.screenshot({ path: join(OUT, `${c.key}-test.png`) });
    // A clean portrait: Paint shows the whole creature framed, with no handles; three-quarter view.
    await click(page, '.edModes [data-mode="paint"]');
    await page.evaluate(`(() => { const o = ${C}.orbit; o.yaw = ${c.photo?.yaw ?? -0.9}; o.pitch = ${c.photo?.pitch ?? 0.14}; o.dist = ${c.photo?.dist ?? 9}; o.pan.set(0, 0, 0); })()`);
    await sleep(1500);
    await page.screenshot({ path: join(OUT, `${c.key}-photo.png`), clip: { x: 400, y: 120, width: 860, height: 780 } });
    await click(page, '.edModes [data-mode="test"]');
    const walking = await page.evaluate(`${C}.mode === "test"`);
    await writeFile(join(OUT, `${c.key}.json`), JSON.stringify(got, null, 1));
    line = { ...line, ok: !diff.length && !state.problems.length && state.done && walking && !errors.length, diff, problems: state.problems, canSave: state.done, why: state.why, errors, log };
  } catch (e) {
    line.error = String(e.message || e);
    await page.screenshot({ path: join(OUT, `${c.key}-error.png`) }).catch(() => {});
  }
  if (!line.ok) failed++;
  console.log(`${line.ok ? "✓" : "✗"} ${c.name}${line.ok ? "" : " — " + JSON.stringify({ error: line.error, diff: line.diff, problems: line.problems, canSave: line.canSave, why: line.why, errors: line.errors })}`);
  report.push(line);
  await ctx.close();
}
await writeFile(join(OUT, "report.json"), JSON.stringify(report, null, 1));
await browser.close();
server.close();
console.log(`\n${report.length - failed}/${report.length} built`);
process.exit(failed ? 1 : 0);
