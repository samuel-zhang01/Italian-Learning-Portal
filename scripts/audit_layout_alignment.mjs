import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { emptyProgress, STORAGE_KEY } from "../app/learning/engine.ts";

// Measure relationships on the rendered pages, including after lazy styles load.
// Run with node --experimental-strip-types. All progress belongs to a disposable context.
const base = new URL(process.env.PARLIAMO_URL || "http://127.0.0.1:5272");
assert.ok(["127.0.0.1", "localhost", "italian.samuelzhang.co.uk"].includes(base.hostname));
const output = process.env.LAYOUT_REPORT_DIR || "work/layout-redline/candidate";
assert.ok(output.startsWith("work/") && !output.includes(".."));
const extension = execFileSync("browser-view", ["--root"], { encoding: "utf8" }).trim();
const engines = await import(pathToFileURL(path.join(extension, "node_modules/playwright-core/index.mjs")).href);
const engine = process.env.LAYOUT_ENGINE || "chromium";
assert.ok(["chromium", "webkit", "firefox"].includes(engine));
const browser = await engines[engine].launch(engine === "chromium" ? {
  executablePath: process.env.CHROMIUM_PATH || engines.chromium.executablePath(),
  args: process.getuid?.() === 0 ? ["--no-sandbox"] : [],
} : {});
const routes = [
  "today", "session", "lesson/reviewlab-compare-quantities", "review/reviewlab-compare-quantities",
  "practice", "programmes", "programmes?programme=course3-week5", "chapters", "chapters/espresso2-u01",
  "grammar", "grammar/noun-gender", "grammar/noun-gender?practice=1", "games", "games?mode=verbs",
  "games/espresso2-u01", "path", "vocabulary", "vocabulary/espresso2-u01", "vocab-boost",
  "vocab-boost?view=library", "vocab-boost?view=review", "words", "reviews", "readiness", "tense",
  "discover", "progress", "weekly", "plan", "materials", "companion", "companion/src-1647be2784c9-p135",
  "diagnostics", "listening", "listen-speak", "offline", "profile",
];
const smoke = process.env.LAYOUT_SMOKE === "1";
const stress = process.env.LAYOUT_STRESS === "1";
const widths = stress ? [320, 768, 1440] : smoke ? [320, 879, 1440] : [320, 360, 390, 440, 600, 760, 768, 820, 860, 878, 879, 880, 900, 912, 991, 992, 993, 1024, 1050, 1051, 1102, 1103, 1104, 1280, 1440, 1920];
const rows = [], errors = [];
await fs.mkdir(output, { recursive: true });

function measure() {
  const main = document.querySelector("main");
  const header = document.querySelector(".daily-header");
  const menu = main.querySelector(".practice-menu");
  const sheet = main.querySelector(".workspace:not(.route-loading), .study-wrap");
  if (!sheet) throw new Error("Missing rendered page");
  const rect = el => el.getBoundingClientRect();
  const rounded = value => Math.round(value * 10) / 10;
  const visible = el => {
    if (getComputedStyle(el).visibility !== "visible") return false;
    const closed = el.closest("details:not([open])");
    return (!closed || el === closed.querySelector(":scope > summary")) && rect(el).width > 0 && rect(el).height > 0;
  };
  const bounds = el => [rect(el).left, rect(el).right];
  const inside = el => [rect(el).left + parseFloat(getComputedStyle(el).paddingLeft), rect(el).right - parseFloat(getComputedStyle(el).paddingRight)];
  const shell = bounds(header), navigation = [...header.querySelectorAll("nav button")].filter(visible);
  const brand = rect(header.querySelector(".wordmark")), lang = rect(header.querySelector(".lang-switch"));
  const footer = document.querySelector(".daily-footer");
  const expected = [brand.left, lang.right];
  const menuEdges = inside(menu), footerEdges = inside(footer), sheetEdges = inside(sheet);
  const focused = sheet.matches(".study-wrap,.profile-page,.arcade-playing,.oral-run,.vq-round,.vq-finish");
  const differences = [...menuEdges, ...footerEdges, ...(focused ? [] : sheetEdges)].map((value,i) => Math.abs(expected[i%2]-value));
  const flags = [];
  const railError = Math.max(...differences);
  if (railError > 1) flags.push("page, menu or footer edge");
  if (Math.abs(rect(menu.querySelector("summary")).left-expected[0]) > 1) flags.push("disclosure edge");
  const overlaps = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  const inputs = [...document.querySelectorAll("button, input:not([type=hidden]), textarea, select, summary, a[href]")].filter(el => visible(el) && !el.matches(".skip-link"));
  const label = el => (el.getAttribute("aria-label") || el.textContent || el.name || el.tagName).trim().slice(0,54);
  const offscreen = inputs.filter(el => rect(el).left < shell[0]-1 || rect(el).right > shell[1]+1).map(label);
  if (offscreen.length || document.documentElement.scrollWidth > innerWidth+1) flags.push("horizontal overflow");
  // Digits of a single duration must stay together even on a crowded plan.
  for (const button of sheet.querySelectorAll(".choice-row button")) {
    const digits = [...button.childNodes].find(node => node.nodeType === Node.TEXT_NODE && /\d/.test(node.textContent));
    if (!digits) continue;
    const range = document.createRange();
    range.selectNodeContents(digits);
    const lines = [...range.getClientRects()].filter(box => box.width > 0);
    if (lines.length !== 1 || lines.some(line => line.left < rect(button).left || line.right > rect(button).right)) {
      flags.push("split or clipped duration");
    }
  }
  const pairs = [];
  for (const el of inputs) {
    // Neighbours in control groups should never cover one another.
    for (const peer of el.parentElement.children) {
      if (peer === el) break;
      if (peer.matches("button, input, textarea, select, summary, a[href]") && visible(peer) && overlaps(rect(peer),rect(el))) pairs.push([label(peer),label(el)]);
    }
  }
  if (pairs.length) flags.push("overlapping controls");
  const navRows = new Map();
  for (const el of navigation) {
    const b = rect(el), row = rounded(b.top);
    if (!navRows.has(row)) navRows.set(row, []);
    navRows.get(row).push(rounded(b.height));
    if (b.height < 43.99 || b.width < 43.99) flags.push("small navigation target");
    const text = el.querySelector("span"), range = document.createRange();
    range.selectNodeContents(text);
    if ([...range.getClientRects()].some(r => r.left < b.left-1 || r.right > b.right+1)) flags.push("navigation label outside button");
    if (overlaps(b,brand) || overlaps(b,lang)) flags.push("overlapping header");
  }
  const navHeightError = Math.max(0,...Array.from(navRows.values(),group=>Math.max(...group)-Math.min(...group)));
  if (navHeightError > 1) flags.push("uneven navigation row");
  return { heading: main.querySelector("h1")?.textContent, flags: [...new Set(flags)], railError: rounded(railError),
    sides: [expected[0],menuEdges[0],sheetEdges[0],footerEdges[0]].map(rounded), focused,
    mastheadHeight: rounded(rect(header).height), offscreen, pairs };
}

async function measureSizes(page, language, route) {
  for (const width of widths) {
    await page.setViewportSize({width, height: width === 820 ? 390 : 844});
    if (stress) {
      await page.evaluate(() => {
        const sizes = [...document.querySelectorAll(".daily-app *")].map(el => [el, getComputedStyle(el).fontSize]);
        for (const [el,size] of sizes) {
          el.dataset.auditFont = el.style.getPropertyValue("font-size");
          el.dataset.auditPriority = el.style.getPropertyPriority("font-size");
          el.style.setProperty("font-size", parseFloat(size)*2+"px", "important");
        }
      });
    }
    rows.push({language,route,width,...await page.evaluate(measure)});
    if (stress) await page.evaluate(() => {
      for (const el of document.querySelectorAll("[data-audit-font]")) {
        el.style.setProperty("font-size",el.dataset.auditFont,el.dataset.auditPriority);
        delete el.dataset.auditFont;
        delete el.dataset.auditPriority;
      }
    });
  }
}

async function run(language) {
  const context = await browser.newContext({ reducedMotion: "reduce", serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  const progress = emptyProgress(); progress.language = language;
  // Exercise the actual recall form as well as the lesson itself.
  progress.completed["reviewlab-compare-quantities"] = { date: "2026-01-01", firstCorrect: 2, total: 2, output: "Due esempi.", supported: false, confidence: 2 };
  await context.addInitScript(({key,progress}) => { if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(progress)); }, {key: STORAGE_KEY, progress});
  await context.route("**/*", route => {
    const req = route.request(), url = new URL(req.url());
    return url.origin === base.origin && !url.pathname.startsWith("/api/") && ["HEAD","GET"].includes(req.method()) ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", error=>errors.push(error.message));
  await page.goto(base.href);
  for (const route of routes) {
    await page.evaluate(value => {location.hash=value;}, route);
    await page.waitForFunction(value=>document.querySelector("main")?.dataset.route===value && document.querySelector('main[aria-busy="false"] h1'),route);
    await page.evaluate(()=>document.fonts.ready);
    await measureSizes(page, language, route);
  }
  await page.locator(".practice-menu > summary").click();
  await measureSizes(page, language, "profile + open menu");
  await context.close();
}
try {
  await Promise.all(["en","it"].map(run));
} finally {
  await browser.close();
  await fs.writeFile(path.join(output,engine+".json"),JSON.stringify({base:base.origin,engine,widths,stress,errors,rows},null,2)+"\n");
}
const failures = rows.filter(row=>row.flags.length);
const tally = {};
for (const row of failures) for (const flag of row.flags) tally[flag]=(tally[flag]||0)+1;
console.log(JSON.stringify({engine,observations:rows.length,failing:failures.length,tally,errors}));
if (!process.env.LAYOUT_BASELINE) {
  assert.equal(failures.length,0,"See the route, width, language and measured edges in the JSON report");
  assert.deepEqual(errors,[]);
}
