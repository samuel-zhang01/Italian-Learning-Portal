import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import curriculum from "../app/learning/curriculum.json" with { type: "json" };
import grammar from "../app/learning/grammar.json" with { type: "json" };
import enrichment from "../app/learning/enrichment.json" with { type: "json" };
import { addDays, emptyProgress, STORAGE_KEY } from "../app/learning/engine.ts";
import { selectProgramme } from "../app/learning/academy-engine.ts";

const base = process.argv[2] || "http://127.0.0.1:5273";
assert.ok(base === "https://italian.samuelzhang.co.uk" || /^http:\/\/127\.0\.0\.1:\d+$/.test(base));
const output = path.resolve(process.argv[3] || "work/weeks6-9/browser-dev");
assert.ok(output.startsWith(path.resolve("work") + path.sep));
const extension = execFileSync("browser-view", ["--root"], { encoding: "utf8" }).trim();
const { chromium } = await import(pathToFileURL(path.join(extension, "node_modules/playwright-core/index.mjs")).href);
const settings = JSON.parse(await fs.readFile("/root/.config/browser-view/settings.json", "utf8"));
const browser = await chromium.launch({
  executablePath: chromium.executablePath(),
  args: settings.allowNoSandbox ? ["--no-sandbox"] : [],
});
const programme = grammar.programmes.find(p => p.id === "course3-weeks6-9");
const missions = curriculum.missions.filter(m => /^week[6-9]-/.test(m.id));
const coreMissionIds = programme.days.flatMap(day => day.missionIds);
assert.deepEqual(new Set([...coreMissionIds, programme.optionalLesson.missionId]), new Set(missions.map(m => m.id)));
assert.ok(!coreMissionIds.includes(programme.optionalLesson.missionId));

const day = "2027-01-11";
const tomorrow = addDays(day, 1);
const yesterday = addDays(day, -1);
const previous = "course3-week5";
const checks = [], layouts = [], focused = [], failures = [], errors = [], blockedWrites = [];
await fs.mkdir(output, { recursive: true });

async function go(page, route) {
  await page.evaluate(route => { location.hash = route; }, route);
  await page.waitForFunction(route => document.querySelector("main")?.dataset.route === route &&
    document.querySelector('main[aria-busy="false"] h1'), route);
}

function button(page, name) { return page.getByRole("button", { name, exact: true }); }
function state(page) { return page.evaluate(key => JSON.parse(localStorage.getItem(key)), STORAGE_KEY); }
async function layout(page, label) {
  const result = await page.evaluate(() => {
    const root = document.documentElement;
    const edge = el => { const b = el.getBoundingClientRect(); return b.width && b.height && (b.left < -1 || b.right > innerWidth + 1); };
    const controls = [...document.querySelectorAll("main button, main input, main select, main textarea, main summary")]
      .filter(el => !(el.closest("details:not([open])") && !el.matches("summary")) && edge(el));
    return { width: innerWidth, used: root.scrollWidth, offscreen: controls.map(el => el.tagName + " " + (el.name || el.textContent).trim().slice(0,55)) };
  });
  layouts.push({ label, ...result });
  assert.ok(result.used <= result.width + 1, label);
  assert.deepEqual(result.offscreen, [], label);
}

async function checkFocus(page, selector, label) {
  await page.waitForFunction(selector => document.activeElement?.matches(selector),selector);
  const rect = await page.locator(selector).boundingBox();
  assert.ok(rect && rect.y >= -1 && rect.y + rect.height <= page.viewportSize().height + 1,label);
  focused.push({label, width:page.viewportSize().width, top:Math.round(rect.y), bottom:Math.round(rect.y+rect.height)});
}

async function run(language, width, full) {
  const t = (en, it) => language === "en" ? en : it;
  const record = (name, mission) => { checks.push({ name, language, width, mission }); console.log("PASS", language, width, name, mission || ""); };
  const progress = selectProgramme(emptyProgress(), previous, yesterday);
  progress.language = language;
  progress.plan.course = 3;
  progress.notes = "Synthetic notebook for lesson refresh.";
  progress.completed["say-hello"] = { date: yesterday, firstCorrect: 2, total: 2, output: "Mi chiamo Alba.", supported: false, confidence: 2 };
  const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 950 }, reducedMotion: "reduce", serviceWorkers: "block", timezoneId: "UTC" });
  await context.addInitScript(({ key, initial }) => { if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(initial)); }, { key: STORAGE_KEY, initial: progress });
  await context.route("**/*", route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin === base && ["GET", "HEAD"].includes(req.method()) && !url.pathname.startsWith("/api/")) return route.continue();
    if (!["GET", "HEAD"].includes(req.method()) && url.pathname !== "/cdn-cgi/rum") blockedWrites.push(url.pathname);
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    const url = new URL(response.url());
    if (url.origin === base && response.status() >= 400 && url.pathname !== "/cdn-cgi/rum") errors.push(response.status() + " " + url.pathname);
  });
  page.setDefaultTimeout(16000);
  await page.clock.setFixedTime(new Date(day + "T12:00:00Z"));
  const screenshot = name => page.screenshot({ path: path.join(output, language + "-" + width + "-" + name + ".png") });
  try {
    await page.goto(base + "/#today");
    await page.locator(".class-update").waitFor();
    assert.equal((await state(page)).academy.programme.id, previous);
    await page.locator(".class-update").getByRole("button", { name: t("Study Weeks 6–9", "Studia le settimane 6–9") + " →", exact: true }).click();
    const banner = page.locator(".academy-programme-banner");
    await banner.getByRole("heading", { name: programme.title[language] }).waitFor();
    await layout(page, language+"-"+width+"-preview");
    await banner.getByRole("button", { name: programme.optionalLesson.label[language] + " →", exact: true }).click();
    const bridge = missions.find(m => m.id === programme.optionalLesson.missionId);
    await page.locator(".study-paper").getByRole("heading", { name: bridge.title[language] }).waitFor();
    assert.equal((await state(page)).academy.programme.id, previous);
    await page.goBack();
    await banner.getByRole("heading", { name: programme.title[language] }).waitFor();
    await page.reload();
    await banner.getByRole("heading", { name: programme.title[language] }).waitFor();
    assert.equal((await state(page)).academy.programme.id, previous);
    await banner.getByRole("button", { name: t("Make this my programme", "Scegli questo percorso") + " →", exact: true }).click();
    await page.waitForFunction(({key,id}) => JSON.parse(localStorage.getItem(key)).academy.programme.id === id, {key: STORAGE_KEY,id:programme.id});
    assert.deepEqual((await state(page)).completed["say-hello"], progress.completed["say-hello"]);
    record("Preview, optional beginner lesson and Back preserve the active programme until explicit selection");
    await go(page, "today");
    const opening = missions.find(m => m.id === coreMissionIds[0]);
    assert.equal(await page.locator(".session-preview h2").innerText(), opening.title[language]);
    await page.locator(".session-preview").getByRole("button", { name: t("Continue today", "Continua oggi"), exact: false }).first().click();
    const activity = page.locator(".session-activity");
    await activity.waitFor();
    assert.equal((await state(page)).sessions[day].missionId, opening.id);
    const scene = enrichment.lessons.find(l => l.missionId === opening.id);
    if (full) await checkFocus(page,".session-activity > h2",language+" session entry");
    await screenshot("session");
    const inspected = full ? missions : [opening, bridge, missions.at(-1)];
    const answer = page.getByLabel(t("Your answer in Italian", "La tua risposta in italiano"), {exact:true});
    for (const m of inspected) {
      await go(page,"lesson/"+m.id);
      const paper = page.locator(".study-paper");
      assert.equal(await paper.locator("h1").innerText(), m.title[language]);
      await layout(page,language+"-"+width+"-"+m.id);
      const note = page.locator(".source-note");
      await note.locator("summary").click();
      for (const ref of m.sources) {
        const source = curriculum.sources.find(s => s.id === ref.id);
        const entry = note.locator(":scope > div").filter({ has: page.getByText(source.path, {exact:true}) });
        const unit = source.path.endsWith(".pptx") ? t("Slides","Diapositive") : t("PDF pages","Pagine PDF");
        assert.equal(await entry.locator("strong").innerText(), source.label[language]);
        assert.equal(await entry.locator("p").first().innerText(), unit+": "+ref.pages.join(", "));
      }
      if (m.id === bridge.id || m.id === "week8-compare-accounts") await screenshot(m.id);
      if (!full) { record("Desktop lesson and labelled citations",m.id); continue; }
      await button(paper,t("Try it from memory","Prova a memoria")).click();
      await answer.fill("risposta di prova errata");
      await button(paper,t("Check my answer","Controlla la risposta")).click();
      await paper.locator(".feedback.retry").waitFor();
      await answer.fill(m.checks[0].answers[0]);
      await button(paper,t("Check my answer","Controlla la risposta")).click();
      await button(paper,t("Continue","Continua")).click();
      await answer.fill(m.checks[1].answers[0]);
      await page.reload();
      await answer.waitFor();
      assert.equal(await answer.inputValue(),m.checks[1].answers[0]);
      await button(paper,t("Check my answer","Controlla la risposta")).click();
      await button(paper,t("Continue","Continua")).click();
      const writing = paper.getByLabel(t("My Italian","Il mio italiano"),{exact:true});
      const own = m.model.it+" Scrivo nel mio quaderno.";
      await writing.fill(own);
      const save = button(paper,t("Save my practice","Salva la mia pratica"));
      assert.ok(await save.isDisabled());
      await paper.locator(".self-check input").nth(0).check();
      assert.ok(await save.isDisabled());
      await paper.locator(".self-check input").nth(1).check();
      await save.click(); await page.locator(".finish-panel").waitFor();
      const result = await state(page);
      assert.equal(result.completed[m.id].firstCorrect,1);
      assert.equal(result.completed[m.id].output,own);
      assert.equal(result.reviews[m.id].due,tomorrow);
      record("Citations, correction, reload, self-checks, first-attempt score and next-day schedule",m.id);
    }
    for (const [sourceId, number] of [["src-8e1ea9ea1e4b",10],["src-ece283eedfa1",12]]) {
      await go(page,"companion/"+sourceId+"-p"+number);
      await checkFocus(page,".academy-companion-sheet h2.study-focus-heading",language+" "+sourceId+" page "+number);
      await layout(page,language+"-"+width+"-companion-"+sourceId);
    }
    record("A slide and an independent PDF homework page open with the task heading visibly focused");
    if (!full) return;
    await go(page,"session");
    await activity.locator("textarea").fill("Ricordo le parole per parlare delle abitudini.");
    await button(activity, t("Save my warm-up", "Salva il riscaldamento")).click();
    const finishWords = button(activity, t("Vocabulary practice complete", "Pratica lessico completata"));
    for (let turn = 0; turn < 8 && await finishWords.isDisabled(); turn++) {
      await button(activity, t("Reveal the Italian", "Mostra l’italiano")).click();
      await button(activity, t("I remembered it", "L’ho ricordato")).click();
    }
    await finishWords.click();
    const sceneAnswer = activity.locator("input[lang=it]");
    await sceneAnswer.fill("risposta di prova errata");
    await button(activity, t("Check the scene answer", "Controlla la risposta sulla scena")).click();
    await activity.locator(".feedback.incorrect").waitFor();
    await sceneAnswer.fill(scene.question.answers[0]);
    await page.reload(); await sceneAnswer.waitFor();
    assert.equal(await sceneAnswer.inputValue(),scene.question.answers[0]);
    await button(activity, t("Check the scene answer", "Controlla la risposta sulla scena")).click();
    await button(activity, t("Save my scene practice", "Salva la pratica sulla scena")).click();
    await activity.getByLabel(t("My conversation notes", "Appunti della mia conversazione")).fill(opening.model.it);
    await activity.locator("input[type=checkbox]").check();
    await button(activity,t("Save my speaking practice", "Salva la pratica orale")).click();
    await activity.locator("textarea").fill("Ora so descrivere un ricordo.");
    await button(activity,t("Save my memory trail", "Salva la mia traccia")).click();
    await page.locator(".session-celebration").waitFor();
    assert.equal((await state(page)).sessions[day].bankId, scene.bank);
    record("Guided daily session completes with vocabulary, scene correction, draft reload, speaking and memory trail");

    await go(page,"progress");
    for (const m of missions) {
      const entry = page.locator(".notebook-list details").filter({has:page.getByText(m.title[language],{exact:true})});
      await entry.locator("summary").click();
      assert.equal(await entry.locator("blockquote").innerText(),m.model.it+" Scrivo nel mio quaderno.");
    }
    assert.equal((await state(page)).notes,progress.notes);
    record("All lesson responses appear in the notebook beside earlier learner evidence");
    // Move the isolated browser's date; the schedules come from the normal completion UI.
    await page.clock.setFixedTime(new Date(tomorrow+"T12:00:00Z"));
    await page.reload(); await page.locator(".notebook-list").waitFor();
    for (const m of missions) {
      await go(page,"review/"+m.id);
      const form = page.locator(".study-paper form");
      assert.equal(await form.locator(".question").innerText(),m.review.prompt[language]);
      assert.equal(await answer.inputValue(),"");
      assert.equal(await form.locator(".feedback:visible").count(),0);
      await answer.fill(m.review.answers[0]);
      await button(form,t("Check recall","Controlla il ricordo")).click();
      await form.locator(".feedback.correct").waitFor();
      assert.equal((await state(page)).reviews[m.id].due,addDays(tomorrow,3));
      record("Next-day recall opens empty, accepts an Italian answer and spaces the next review",m.id);
    }
  } catch (error) {
    await screenshot("failure").catch(() => {});
    throw new Error(language+" "+width+" "+new URL(page.url()).hash+": "+error.message,{cause:error});
  } finally { await context.close(); }
}
try {
  for (const result of await Promise.allSettled([run("en",390,true),run("it",320,true),run("en",1440,false)])) {
    if (result.status === "rejected") failures.push(result.reason.message);
  }
  assert.deepEqual(failures,[]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(blockedWrites,[]);
} finally {
  await browser.close();
  const report = { base, testedAt:new Date().toISOString(), passed:!failures.length&&!errors.length&&!blockedWrites.length, checks, layouts, focused, failures, errors, blockedWrites,
    limits:["Synthetic progress and an isolated Chromium clock simulate the following day. Screen readers and physical phones were outside this test."] };
  await fs.writeFile(path.join(output,"report.json"),JSON.stringify(report,null,2)+"\n");
}
