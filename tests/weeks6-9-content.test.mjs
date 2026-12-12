import assert from "node:assert/strict";
import test from "node:test";
import curriculum from "../app/learning/curriculum.json" with { type: "json" };
import grammar from "../app/learning/grammar.json" with { type: "json" };
import companion from "../app/learning/companion.json" with { type: "json" };
import enrichment from "../app/learning/enrichment.json" with { type: "json" };
import review from "../docs/material-review.json" with { type: "json" };
import { buildDiscoveryIndex, searchDiscovery } from "../app/learning/discovery-index.ts";
import { sourcePageLabel, sourceTitle } from "../app/learning/source-references.ts";

const refresh = review.course3_weeks6_9_2026_12_12;
const programme = grammar.programmes.find(p => p.id === refresh.programmeId);
const missions = curriculum.missions.filter(mission => /^week[6-9]-/.test(mission.id));
const core = programme.days.flatMap(day => day.missionIds);

test("the ten study days and optional beginner refresher cover eleven distinct outcomes", () => {
  assert.equal(programme.days.length, 10);
  assert.equal(new Set(core).size, 10);
  assert.equal(missions.length, 11);
  assert.deepEqual(new Set([...core, programme.optionalLesson.missionId]), new Set(missions.map(m => m.id)));
  for (const day of programme.days) {
    const mission = missions.find(m => m.id === day.missionIds[0]);
    assert.equal(day.missionIds.length, 1);
    assert.ok(mission.relatedGrammarIds.includes(day.unitIds[0]));
    assert.deepEqual(day.outcome, mission.goal);
    assert.notEqual(day.practice.prompt.it, mission.output.it);
    assert.equal(day.practice.rubric.length, 2);
  }
  for (const m of missions) {
    const session = enrichment.lessons.find(l => l.missionId === m.id);
    assert.equal(session.dialogue.length, 4);
    assert.equal(session.sessionLevel, m.id === programme.optionalLesson.missionId ? "A1" : "A2");
    assert.equal(new Set([m.checks[0], m.checks[1], m.review, session.question].map(q => q.prompt.it)).size, 4);
  }
});

test("all six class sources have exact, sequential page or slide companions", () => {
  assert.deepEqual(refresh.sources.map(s => s.physicalPagesOrSlides), [12, 19, 15, 12, 11, 21]);
  for (const record of refresh.sources) {
    const source = curriculum.sources.find(s => s.id === record.id);
    assert.deepEqual(source, companion.sources.find(s => s.id === record.id));
    assert.equal(source.sha256, record.sha256);
    assert.equal(source.title, record.filename);
    assert.equal(source.pages, record.physicalPagesOrSlides);
    assert.equal(sourcePageLabel(source).en, record.unit === "slide" ? "Slides" : "PDF pages");
    const pages = companion.pages.filter(p => p.sourceId === source.id);
    assert.deepEqual(pages.map(p => p.page), Array.from({length: source.pages}, (_, i) => i + 1));
    assert.deepEqual(pages.filter(p => p.kind === "reference").map(p => p.page), record.referenceOnly);
    assert.ok(pages.every(p => p.kind === "practice" ? p.checks.length === 2 : p.checks.length === 0));
  }
});

test("source search distinguishes both Week 7 classes in English and Italian", () => {
  const conditional = curriculum.sources.find(s => s.path === "Course 3/PDF.pdf");
  const beginner = curriculum.sources.find(s => s.path === "Course 3/PDF_Week_7.pdf");
  assert.deepEqual(missions.find(m => m.id === programme.optionalLesson.missionId).sources.map(ref => ref.id), [beginner.id]);
  const bank = enrichment.banks;
  const index = buildDiscoveryIndex({ ...grammar, ...companion, missions: curriculum.missions, banks: bank });
  for (const [source, searches] of [[conditional, ["Week 7 conditional", "Settimana 7 condizionale"]], [beginner, ["Week 7 beginner", "Settimana 7 principianti"]]]) {
    for (const query of searches) {
      const level = source.id === beginner.id ? "A1" : "A2";
      const entry = searchDiscovery(index, query, "source", level).find(e => e.id === source.id);
      assert.deepEqual(entry?.title, sourceTitle(source));
      assert.equal(entry.level, level);
      assert.equal(entry?.route, `companion/${source.id}-p1`);
    }
  }
});
