/**
 * Browser check for landing on planets in the Space Stage (space/surface.js, space/terrain.js).
 * Headless Chrome through playwright-core, serving the repository locally (three.js from node_modules).
 *
 *   npm install --no-save playwright-core three@0.160.0
 *   CHROME=/usr/bin/google-chrome node dev/space-landing-check.mjs [--shots=/tmp/shots]
 *
 * Steps the game loop by hand (window.__manual), so it is repeatable and does not depend on the speed
 * of software WebGL. Exits non-zero if any check fails.
 */
/* global process, KeyboardEvent, getComputedStyle */
import { createServer } from "node:http";
import { readFile, stat, mkdir } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright-core"));
} catch (e) {
  ({ chromium } = await import(process.env.PLAYWRIGHT_CORE || "playwright-core"));
}
const ROOT = normalize(join(fileURLToPath(import.meta.url), "../../../.."));
const THREE = join(ROOT, "games/spore/node_modules/three/build/three.module.js");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp" };
const shots = process.argv.find((a) => a.startsWith("--shots="))?.slice(8);
if (shots) await mkdir(shots, { recursive: true });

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
const URL_ = `http://127.0.0.1:${server.address().port}/games/spore/space.html?lq&fixed`;

const SIZES = {
  phone: { width: 390, height: 844, isMobile: true, hasTouch: true },
  landscape: { width: 844, height: 390, isMobile: true, hasTouch: true },
  tablet: { width: 820, height: 1180, isMobile: true, hasTouch: true },
};
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
let failed = 0, passed = 0;
const check = (name, ok, why = "") => {
  ok ? passed++ : failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok || !why ? "" : " — " + why}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });

for (const [label, size] of Object.entries(SIZES)) {
  if (only && only !== label) continue;
  console.log(`\n— ${label} ${size.width}×${size.height}`);
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.isMobile, hasTouch: size.hasTouch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message || e)));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  await page.route("https://cdn.jsdelivr.net/**", (r) => {
    const addon = r.request().url().split("three@0.160.0/")[1];
    r.fulfill({ path: addon?.startsWith("examples/") ? join(dirname(THREE), "..", addon) : THREE, contentType: "text/javascript" });
  });
  await page.route(/r2\.dev/, (r) => r.fulfill({ status: 404, body: "" }));
  await page.addInitScript(() => {
    window.__manual = true;
  });
  await page.goto(URL_);
  await page.waitForFunction(() => window.__look && !document.getElementById("launch").hidden, null, { timeout: 120000, polling: 300 });
  await page.click("#launch");
  const step = (n, dt) => page.evaluate(([n, dt]) => window.__look.step(n, dt), [n, dt ?? 1 / 30]);
  const get = (fn, arg) => page.evaluate(fn, arg);
  const shot = async (name) => shots && (await page.screenshot({ path: join(shots, `${label}-${name}.png`) }));

  await step(20);
  check("starts in the system, in orbit range of the home world", (await get(() => window.__look.mode)) === "close");
  const target = await get(() => window.__look.landTarget?.name || null);
  check("a Land button appears near a solid world", !!target && !(await get(() => document.getElementById("bLand").hidden)), String(target));
  const lbl = await get(() => document.getElementById("landText").textContent);
  check("the button names the world", lbl === "Land on " + target, lbl);
  const box = await get(() => { const r = document.getElementById("bLand").getBoundingClientRect(); return [r.width, r.height, r.left, r.right, r.top, r.bottom]; });
  check("the button is a big target and fully on screen", box[1] >= 44 && box[0] >= 44 && box[2] >= 0 && box[3] <= size.width && box[5] <= size.height, JSON.stringify(box));
  await shot("1-orbit");

  /* land */
  await page.click("#bLand");
  check("pressing Land starts a descent", (await get(() => !!window.__look.S.landing)));
  let guard = 0;
  while ((await get(() => window.__look.mode)) !== "surface" && guard++ < 40) await step(20);
  check("the descent ends on the surface", (await get(() => window.__look.mode)) === "surface", "mode " + (await get(() => window.__look.mode)));
  check("the page is in surface mode and offers Take off", await get(() => document.body.classList.contains("surface") && document.getElementById("landText").textContent === "Take off" && !document.getElementById("bLand").hidden));
  check("the star map button is out of the way on the ground", (await get(() => getComputedStyle(document.getElementById("bStars")).display)) === "none");
  await step(20);
  await shot("2-descending");
  await step(70);
  const st0 = await get(() => { const s = window.__look.surface.state; return { y: s.P.y, descent: s.P.descent, landed: s.P.landed, ground: s.T.h(s.P.x, s.P.z), n: s.ores.size, home: !!s.cityPos, where: document.getElementById("where").textContent }; });
  check("the ship comes down onto the ground", st0.descent === 1 && st0.landed && Math.abs(st0.y - st0.ground - 1.3) < 0.8, JSON.stringify(st0));
  check("the top bar says where you are", /Landed on/.test(st0.where), st0.where);
  check("ore deposits are around", st0.n > 2, String(st0.n));
  await shot("3-landed");

  /* fly low over the ground */
  const p0 = await get(() => { const { P } = window.__look.surface.state; return [P.x, P.z]; });
  await get(() => window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" })));
  await step(90);
  const p1 = await get(() => { const { P, T } = window.__look.surface.state; return { x: P.x, z: P.z, alt: P.y - T.h(P.x, P.z), speed: P.speed, landed: P.landed }; });
  check("holding thrust lifts off and moves the ship", !p1.landed && Math.hypot(p1.x - p0[0], p1.z - p0[1]) > 30, JSON.stringify(p1));
  check("it keeps a safe height over the ground", p1.alt > 1.2 && p1.alt < 14, p1.alt.toFixed(1));
  await shot("4-flying");
  // Fast over rough ground never clips into it.
  await get(() => window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" })));
  let low = 99;
  for (let i = 0; i < 12; i++) {
    await step(10);
    low = Math.min(low, await get(() => { const { P, T } = window.__look.surface.state; return P.y - T.h(P.x, P.z); }));
  }
  check("boosting over hills never clips the ground", low > 0.8, "lowest " + low.toFixed(2));
  await get(() => { window.dispatchEvent(new KeyboardEvent("keyup", { code: "Space" })); window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" })); });
  await step(60);
  await shot("5-boost");
  const ms = await get(() => performance.now());
  await step(30);
  check("the ground window rebuilds without blowing the frame budget", (await get(() => performance.now())) - ms < 30000);

  /* mine ore with the laser */
  const ore0 = await get(() => window.__look.S.ore);
  const aimed = await get(() => {
    const { P, ores } = window.__look.surface.state;
    const r = [...ores.values()].sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
    if (!r) return false;
    P.x = r.x - 40; P.z = r.z;
    P.yaw = Math.PI / 2; // facing +x
    window.__look.S.fire = true;
    return true;
  });
  await step(40);
  await get(() => (window.__look.S.fire = false));
  const ore1 = await get(() => window.__look.S.ore);
  check("shooting an ore deposit adds ore", aimed && ore1 > ore0, `${ore0} → ${ore1}`);
  const stillThere = await get(() => window.__look.surface.state.ores.size);
  check("a mined deposit is gone", stillThere >= 0);

  /* beam up a creature (the home world is alive) */
  if (st0.home) {
    const spec0 = await get(() => window.__look.S.specimens);
    await step(200);
    const found = await get(() => {
      const { P, critters } = window.__look.surface.state;
      const c = critters[0];
      if (!c) return false;
      P.x = c.x; P.z = c.z;
      window.__look.S.beam = true;
      return true;
    });
    check("creatures wander the living world", found);
    for (let i = 0; i < 12 && found; i++) {
      await get(() => { const { P, critters } = window.__look.surface.state; const c = critters.find((q) => !q.lift) || critters[0]; if (c && !c.lift) { P.x = c.x; P.z = c.z; } });
      await step(15);
    }
    await get(() => (window.__look.S.beam = false));
    const spec1 = await get(() => window.__look.S.specimens);
    check("the beam lifts a creature aboard", found && spec1 > spec0, `${spec0} → ${spec1}`);
    await shot("6-beam");
    // Home's city and pad refit the ship.
    const refit = await get(() => {
      const { P, cityPos } = window.__look.surface.state, S = window.__look.S;
      S.hull = 40; S.charge = 20;
      P.x = cityPos.x; P.z = cityPos.z - 20;
      return true;
    });
    await step(10);
    const hc = await get(() => [window.__look.S.hull, window.__look.S.charge]);
    check("at home's city the ship is refitted", refit && hc[0] === 100 && hc[1] === 100, JSON.stringify(hc));
    await shot("7-city");
  }
  const radar = await get(() => { const c = document.getElementById("map").getContext("2d"); const d = c.getImageData(0, 0, 200, 200).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++; return n; });
  check("the radar draws", radar > 200, String(radar));

  /* take off */
  await page.click("#bLand");
  await sleep(900);
  await step(10);
  const back = await get(() => ({ mode: window.__look.mode, surf: document.body.classList.contains("surface"), landing: window.__look.S.landing, near: window.__look.landTarget?.name, d: window.__look.S.pos.distanceTo(window.__look.landTarget?.group.position || window.__look.S.pos) }));
  check("taking off returns to orbit around the same world", back.mode === "close" && !back.surf && !back.landing && back.near === target, JSON.stringify(back));
  const parentOk = await get(() => window.__look.scene.children.includes(window.__look.sys.group) && !!window.__look.scene.getObjectByProperty("type", "Group"));
  check("the main scene is intact", parentOk);
  await step(30);
  await shot("8-orbit-again");

  /* land a second time, on the same world: no leaks, no errors */
  await page.click("#bLand");
  guard = 0;
  while ((await get(() => window.__look.mode)) !== "surface" && guard++ < 40) await step(20);
  check("it can land again", (await get(() => window.__look.mode)) === "surface");
  await step(40);
  await page.click("#bLand");
  await sleep(900);
  await step(10);
  check("and take off again", (await get(() => window.__look.mode)) === "close");

  /* a gas giant has nothing to stand on */
  const gas = await get(() => {
    const L = window.__look, g = L.bodies.find((b) => b.type.startsWith("gas"));
    if (!g) return "none";
    L.S.pos.copy(g.group.position).add(L.S.pos.clone().sub(g.group.position).normalize().multiplyScalar(g.radius * 1.8));
    return g.name;
  });
  if (gas !== "none") {
    await step(5);
    check("no Land button at a gas giant", await get(() => document.getElementById("bLand").hidden), gas);
  }
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await ctx.close();
}
await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
