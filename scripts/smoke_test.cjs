// Browser smoke test: serves the repo (after build_data.py / build_boundaries.py)
// or a staged _site directory, then checks that the real UI loads and renders.
// Usage: node scripts/smoke_test.cjs [site-dir]
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

// Fails on serious/critical WCAG violations (axe-core) for the page as currently rendered.
async function axeCheck(page, label) {
  await page.evaluate(axeSource);
  const result = await page.evaluate(() => axe.run({ resultTypes: ["violations"] }));
  const bad = result.violations.filter(v => v.impact === "serious" || v.impact === "critical");
  check(bad.length === 0, label + ": no serious accessibility violations" + (bad.length ? " — " + bad.map(v => v.id + " x" + v.nodes.length).join(", ") : ""));
}

const root = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".topojson": "application/json", ".md": "text/plain" };

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = path.join(root, rel.endsWith("/") ? rel + "index.html" : rel);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

const failures = [];
const check = (ok, msg) => { console.log((ok ? "  ok   " : "  FAIL ") + msg); if (!ok) failures.push(msg); };

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await chromium.launch({ args: ["--no-sandbox"], executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); });
  // Map tiles are the only permitted external request; block them so the test is offline-safe.
  await page.route("**/*", route => {
    const u = route.request().url();
    if (u.startsWith(base)) return route.continue();
    if (u.includes("tile.openstreetmap.org")) return route.abort();
    errors.push("unexpected external request: " + u);
    return route.abort();
  });
  const ignorable = e => e.includes("ERR_FAILED") || e.includes("Failed to load resource");

  console.log("Federal mode");
  await page.goto(base);
  await page.waitForSelector("#federalYear option", { state: "attached" });
  check((await page.locator("#federalYear option").count()) >= 16, "federal year selector lists every election");
  await page.waitForSelector("#federalRows tr");
  check((await page.locator("#federalRows tr").count()) > 100, "federal results table is populated");
  await page.waitForFunction(() => /\d+ polygons have direct source-seat matches/.test(document.getElementById("federalMapNote").textContent));
  check((await page.locator("#federalMap svg path").count()) >= 1, "federal map draws boundary layers");
  const matched = Number(((await page.locator("#federalMapNote").textContent()).match(/(\d+) polygons have direct/) || [])[1]);
  check(matched > 100, "federal map matches source seats to polygons (" + matched + ")");
  await page.waitForTimeout(500); // let the map's post-load invalidateSize settle
  await page.fill("#federalSearch", "Kota Bharu");
  check((await page.locator("#federalRows tr").count()) >= 1, "federal search keeps matching rows");
  await page.locator("#federalRows tr").first().focus();
  await page.keyboard.press("Enter");
  const fedZoomed = await page.waitForFunction(() => window.AtlasApp.getMapView("federal").zoom >= 8, null, { timeout: 5000 }).then(() => true, () => false);
  check(fedZoomed, "selecting a federal table row zooms the map to that seat");
  check(await page.locator("#federalDetail").evaluate(el => el.textContent.trim().length > 20), "keyboard Enter opens a constituency profile");

  await page.waitForSelector(".trend-row");
  check((await page.locator(".trend-row").count()) === 16, "national seat trend lists all 16 federal elections");
  await page.locator('.trend-row[data-year="1969"]').click();
  await page.waitForFunction(() => document.getElementById("federalYear").value === "1969");
  check(true, "selecting a trend row opens that election");
  await axeCheck(page, "Federal view");

  console.log("State mode");
  await page.click("#stateMode");
  await page.waitForSelector("#stateSelect option", { state: "attached" });
  const states = await page.locator("#stateSelect option").count();
  check(states >= 14, "state selector lists 13 states plus historical Singapore (" + states + ")");
  for (const name of ["Selangor", "Sabah", "Sarawak"]) {
    await page.selectOption("#stateSelect", { label: name });
    await page.waitForFunction(n => document.getElementById("stateStatus").textContent.includes("for " + n + " ·"), name, { timeout: 15000 });
    await page.waitForSelector("#stateRows tr");
    check((await page.locator("#stateRows tr").count()) > 10, name + " results table is populated");
    await page.waitForTimeout(1200);
    const before = await page.evaluate(() => window.AtlasApp.getMapView("state"));
    await page.locator("#stateRows tr").nth(3).focus();
    await page.keyboard.press("Enter");
    const moved = await page.waitForFunction(b => { const v = window.AtlasApp.getMapView("state"); return v && (v.zoom > b.zoom || Math.abs(v.lat - b.lat) + Math.abs(v.lng - b.lng) > 1e-4); }, before, { timeout: 5000 }).then(() => true, () => false);
    check(moved, name + ": selecting a table row moves the map to that seat");
  }

  console.log("Supplementary Sabah and Sarawak atlases");
  const sabah = await browser.newPage();
  const sabahErrors = [];
  sabah.on("pageerror", e => sabahErrors.push("pageerror: " + e.message));
  await sabah.route("**/*", route => {
    const u = route.request().url();
    if (u.startsWith(base)) return route.continue();
    if (!u.includes("tile.openstreetmap.org")) sabahErrors.push("unexpected external request: " + u);
    return route.abort();
  });
  await sabah.goto(base + "states/sabah/");
  await sabah.waitForFunction(() => /boundaries ·\s*\d+\/\d+/.test(document.getElementById("mapStatus").textContent), null, { timeout: 30000 });
  check((await sabah.locator("#mapStatus").textContent()).includes("DUN boundaries"), "Sabah atlas loads local 2019 boundaries");
  await sabah.selectOption("#yearSelect", "1990");
  await sabah.waitForFunction(() => /Historical 1984 DUN boundaries/.test(document.getElementById("mapStatus").textContent), null, { timeout: 30000 });
  check(true, "Sabah atlas switches to the 1984 delimitation for 1990");
  check(sabahErrors.length === 0, "Sabah atlas: no page errors or third-party requests" + (sabahErrors.length ? ": " + sabahErrors.slice(0, 3).join(" | ") : ""));

  const sarawak = await browser.newPage();
  const sarawakErrors = [];
  sarawak.on("pageerror", e => sarawakErrors.push("pageerror: " + e.message));
  await sarawak.route("**/*", route => {
    const u = route.request().url();
    if (u.startsWith(base)) return route.continue();
    if (!u.includes("tile.openstreetmap.org")) sarawakErrors.push("unexpected external request: " + u);
    return route.abort();
  });
  await sarawak.goto(base + "states/sarawak/");
  await sarawak.waitForFunction(() => /82 \/ 82 boundaries loaded/.test(document.getElementById("mapStatus").textContent), null, { timeout: 30000 });
  check(true, "Sarawak atlas loads all 82 local boundaries");
  check(sarawakErrors.length === 0, "Sarawak atlas: no page errors or third-party requests" + (sarawakErrors.length ? ": " + sarawakErrors.slice(0, 3).join(" | ") : ""));

  await axeCheck(page, "State view");
  await axeCheck(sabah, "Sabah atlas");
  await axeCheck(sarawak, "Sarawak atlas");

  const real = errors.filter(e => !ignorable(e));
  check(real.length === 0, "no page errors or unexpected requests" + (real.length ? ": " + real.slice(0, 3).join(" | ") : ""));

  await browser.close();
  server.close();
  if (failures.length) { console.error("\nSmoke test failed (" + failures.length + ")."); process.exit(1); }
  console.log("\nSmoke test passed.");
})().catch(e => { console.error(e); process.exit(1); });
