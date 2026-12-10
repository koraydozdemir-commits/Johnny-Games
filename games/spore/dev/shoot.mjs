/* Dev: photograph a page of the game with headless Chrome. node dev/shoot.mjs <path?query> <out.png> [w] [h] */
/* global process */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const ROOT = normalize(join(fileURLToPath(import.meta.url), "../../../.."));
const THREE = join(ROOT, "games/spore/node_modules/three/build/three.module.js");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp" };
const server = createServer(async (req, res) => {
  const file = normalize(join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  try {
    if (!(await stat(file)).isFile()) throw 0;
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, r));
const [path, out, w = 1400, h = 900] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.route("https://cdn.jsdelivr.net/**", (r) => {
  const addon = r.request().url().split("three@0.160.0/")[1];
  r.fulfill({ path: addon?.startsWith("examples/") ? join(dirname(THREE), "..", addon) : THREE, contentType: "text/javascript" });
});
await page.goto(`http://127.0.0.1:${server.address().port}/games/spore/${path}`);
await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
console.log(JSON.stringify(await page.evaluate(() => window.__problems)));
await page.screenshot({ path: out });
await browser.close();
server.close();
