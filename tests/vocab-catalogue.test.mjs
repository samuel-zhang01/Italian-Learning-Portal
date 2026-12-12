import test from "node:test";
import assert from "node:assert/strict";
import enrichment from "../app/learning/enrichment.json" with { type: "json" };
import grammar from "../app/learning/grammar.json" with { type: "json" };
import booster from "../app/learning/booster-content.json" with { type: "json" };
import library from "../app/learning/vocab-library.json" with { type: "json" };
import course from "../app/learning/course-vocabulary.json" with { type: "json" };
import { vocabItems, vocabItemById, vocabBanks, exampleVocabBanks, vocabPool, vocabPracticeItems, supplementalGrammarVocabItems, supplementalNounVocabItems, courseVocabularySummary, vocabWordType, vocabPartOfSpeechIds } from "../app/learning/vocab-catalogue.ts";
import { filterVocabulary } from "../app/learning/vocab-explorer-model.ts";
import { emptyProgress, parseProgress } from "../app/learning/engine.ts";
import { saveWord, wordKey } from "../app/learning/academy-engine.ts";
import { isCorrect } from "../app/learning/learning-utils.ts";
import { planningMissions, planningReviewCatalogue } from "../app/learning/planning-data.ts";
import { grammarVocabularyAnswers } from "../app/learning/vocab-grammar.ts";
import { answerVocab, finishVocabRound, startVocabRound, updateVocabDraft } from "../app/learning/vocab-engine.ts";
import { selectReviewQueue } from "../app/learning/review-queue.ts";
import { mergeProfileProgress } from "../app/learning/profile-merge.ts";

test("typed vocabulary retains every previous identity and expands the valid answer contract to course-list words", () => {
  const previous = [...library.banks, ...enrichment.banks].flatMap(bank => bank.words);
  assert.equal(previous.length, 836);
  assert.deepEqual(exampleVocabBanks.map(bank => bank.id), [...library.banks, ...enrichment.banks].map(bank => bank.id), "sentence cards preserve the authored banks");
  assert.ok(exampleVocabBanks.every(bank => bank.words.every(word => word.exampleKind !== "translation")), "dictionary translations are not presented as example sentences");
  assert.deepEqual(vocabItems.slice(0, previous.length).map(item => item.id), previous.map(word => word.id));
  assert.deepEqual(vocabItems.slice(0, previous.length).map(item => item.word), previous, "existing authored cards remain unchanged");
  assert.ok(vocabItems.length > previous.length);
  assert.equal(new Set(vocabItems.map(item => item.id)).size, vocabItems.length);
  for (const word of enrichment.banks.flatMap(bank => bank.words)) assert.ok(vocabItemById.has(word.id));
  for (const item of vocabItems) {
    assert.equal(item.mode, "words"); assert.equal(item.options, undefined);
    assert.ok(item.answers.length > 0 && item.answers.every(answer => answer.trim() && !answer.includes("/")));
    assert.ok(item.unitId || item.bankId === "saved-nouns" || vocabBanks.some(bank => bank.id === item.bankId));
  }
});
test("paired legacy cards accept one complete form without accepting missing auxiliaries or lost accents", () => {
  const past = vocabItemById.get("word:past:4");
  assert.ok(isCorrect("sono andata", past.answers));
  assert.ok(isCorrect("Sono andato.", past.answers));
  assert.equal(isCorrect("andata", past.answers), false);
  assert.ok(isCorrect("italiana", vocabItemById.get("word:identity:4").answers));
  assert.ok(isCorrect("le mani", vocabItemById.get("word:body:0").answers));
  const monday = vocabItems.find(item => item.answers.includes("lunedì"));
  assert.ok(monday); assert.equal(isCorrect("lunedi", monday.answers), false);
});
test("noun spelling hints reveal a useful beginning after the article", () => {
  const phone = vocabItems.find(item => item.answers[0] === "il telefono");
  assert.ok(phone.hint.en.includes("il te"));
  assert.ok(!phone.hint.en.includes("il telefono"));
});
test("saved-word practice selects only starred catalogue entries and preserves the main course/game state", () => {
  const original = emptyProgress();
  const word = vocabItems[0].word;
  const saved = saveWord(original, word.term, word.example);
  assert.deepEqual(vocabPool(original, "saved"), []);
  assert.deepEqual(vocabPool(saved, "saved").map(item => item.id), [word.id]);
  assert.deepEqual(saved.completed, original.completed);
  assert.equal(saved.arcade, original.arcade);
  assert.equal(vocabPool(saved, "all").length, vocabItems.length);
});

test("all existing supplemental identities stay reachable when the visible word collection expands", () => {
  const available = new Set(vocabPracticeItems.map(item => wordKey(item.word.term)));
  const terms = [...grammar.units.flatMap(unit => unit.words), ...booster.nouns.map(noun => noun.term)];
  for (const term of terms) {
    assert.ok(available.has(wordKey(term)), term.it);
    const saved = saveWord(emptyProgress(), term);
    assert.ok(vocabPool(saved, "saved").some(item => wordKey(item.word.term) === wordKey(term)), term.it);
  }
  assert.equal(supplementalGrammarVocabItems.length, 245);
  assert.equal(supplementalNounVocabItems.length, 3);
  assert.deepEqual(vocabBanks.slice(0, 71).map(bank => bank.id), [...library.banks, ...enrichment.banks].map(bank => bank.id));
  assert.equal(vocabPool(emptyProgress(), "all").length, vocabItems.length);
  assert.equal(vocabItemById.size, vocabPracticeItems.length);
});

test("every approved CSV row resolves to a visible target and imported entries do not invent examples or levels", () => {
  assert.equal(course.coverage.length, course.listRows);
  assert.equal(new Set(course.coverage.map(row => row.key)).size, course.listRows);
  const visibleIds = new Set(vocabItems.map(item => item.id));
  for (const row of course.coverage) assert.ok(visibleIds.has(row.id), row.id);
  assert.equal(courseVocabularySummary.addedWords + courseVocabularySummary.coveredRows, course.listRows);
  for (const item of vocabItems.filter(item => item.word.provenance === "course-list")) {
    assert.equal(item.collection, "course");
    assert.equal(item.level, undefined);
    assert.equal(item.word.exampleKind, "translation");
    assert.deepEqual(item.word.example, item.word.term);
    assert.ok(vocabWordType(item));
    assert.ok(item.answers.every(answer => isCorrect(answer, item.answers) && !/[→/]/.test(answer)));
  }
  const json = JSON.stringify(course);
  assert.ok(!json.includes("Organised/") && !json.includes("source_text") && !json.includes("learner_status"));
});

test("daily lesson words are searchable with complete typed answers and the original saved term", () => {
  const childhood = vocabItems.find(item => item.word.term.it === "da piccolo/a");
  assert.ok(childhood);
  assert.deepEqual(childhood.answers, ["da piccolo", "da piccola"]);
  assert.equal(isCorrect("a", childhood.answers), false);
  const saved = saveWord(emptyProgress(), childhood.word.term);
  assert.ok(vocabPool(saved, "saved").some(item => item.id === childhood.id));

  for (const form of ["disegnerei", "partiremmo"]) {
    const item = vocabItems.find(item => item.answers.includes(form));
    assert.equal(vocabWordType(item), "verb form");
    assert.ok(vocabPartOfSpeechIds(item).includes("verb"));
  }
});

test("new typed records survive backup reload and reach the shared dated review queue", () => {
  const word = vocabItems.find(item => item.collection === "course");
  const ids = planningMissions.map(mission => mission.id);
  const started = updateVocabDraft(startVocabRound(emptyProgress(), [word], "2026-11-12", "course-import"), word.answers[0].slice(0, 2));
  const loaded = parseProgress(JSON.stringify(started), ids);
  assert.equal(loaded.vocabPractice.active.draft, word.answers[0].slice(0, 2));
  const finished = finishVocabRound(answerVocab(loaded, word, word.answers[0], "2026-11-12"));
  const queue = selectReviewQueue(parseProgress(JSON.stringify(finished), ids), planningReviewCatalogue, "2026-11-13");
  assert.ok(queue.items.some(item => item.id === `vocab:${word.id}`));
});

test("word-type and collection filters preserve meaning, including adverbs and mixed grammatical roles", () => {
  const p = emptyProgress(), filters = { query: "", bank: "all", source: "all", level: "all", status: "all" };
  const adverb = vocabItems.find(item => item.word.term.it === "sempre");
  assert.ok(vocabPartOfSpeechIds(adverb).includes("adverb"));
  assert.ok(!vocabPartOfSpeechIds(adverb).includes("verb"));
  assert.ok(filterVocabulary(vocabItems, p, "2026-11-12", {...filters,partOfSpeech:"adverb"}).includes(adverb));
  const mixed = {...adverb,word:{...adverb.word,partOfSpeech:"noun / adjective"}};
  assert.equal(filterVocabulary([mixed], p, "2026-11-12", {...filters,partOfSpeech:"adjective"}).length, 1);
  assert.ok(filterVocabulary(vocabItems, p, "2026-11-12", {...filters,collection:"course"}).every(item => item.collection === "course"));
});

test("imported answer variants preserve full auxiliaries and meaningful accents", () => {
  const past = vocabItems.find(item => item.word.term.it.includes("sono andato"));
  assert.ok(isCorrect("sono andata", past.answers));
  assert.ok(!isCorrect("andata", past.answers));
  const yes = vocabItems.find(item => item.word.term.it === "sì");
  assert.ok(yes && isCorrect("sì", yes.answers));
  assert.ok(!isCorrect("si", yes.answers));
  const impersonal = vocabItems.find(item => item.word.term.it === "si" && item.word.term.en.includes("impersonal"));
  assert.ok(impersonal && isCorrect("si", impersonal.answers));
  assert.ok(!isCorrect("sì", impersonal.answers));
});

test("reviewed synonyms accept equivalent answers while ambiguous dictionary senses stay separate", () => {
  const imported = vocabItems.filter(item => item.collection === "course");
  const find = it => imported.find(item => item.word.term.it === it);
  const wood = find("legno"), forest = find("bosco");
  assert.ok(wood.word.term.en.includes("material") && forest.word.term.en.includes("forest"));
  assert.ok(!isCorrect("bosco", wood.answers) && !isCorrect("legno", forest.answers));
  const paper = find("foglio"), bed = find("lenzuolo");
  assert.ok(paper.word.term.en.includes("paper") && bed.word.term.en.includes("bed"));
  assert.ok(!isCorrect("lenzuolo", paper.answers));
  const nurse = find("infermiere");
  assert.ok(isCorrect("infermiera", nurse.answers));
  const money = find("spendere"), time = find("trascorrere");
  assert.ok(money.word.term.en.includes("money") && time.word.term.en.includes("time"));
  assert.ok(!isCorrect("trascorrere", money.answers));
  assert.ok(!vocabPartOfSpeechIds(find("tu")).includes("noun"));
  assert.ok(vocabPartOfSpeechIds(find("tu")).includes("pronoun"));
});

test("grammar arrow reminders ask for the form named by the English cue instead of requiring source notation", () => {
  for (const [id, answer] of [["grammar-word:past-essere:0", "arrivare"], ["grammar-word:past-essere:5", "alzarsi"], ["grammar-word:present-ire:0", "dormire"], ["grammar-word:past-irregular:0", "fatto"], ["grammar-word:past-irregular:1", "letto"]]) {
    const item = vocabItemById.get(id);
    assert.ok(item, id);
    assert.deepEqual(item.answers, [answer]);
    assert.equal(item.word.exampleKind, "translation");
    assert.deepEqual(item.word.example, item.word.term, "No example sentence is invented from a grammar word pair.");
    assert.ok(item.unitId && item.sourceRefs.length);
  }
  for (const item of supplementalGrammarVocabItems) assert.ok(item.answers.every(answer => answer && !/[→/]/.test(answer)), item.id);
});

test("saved grammar slash pairs accept one complete meaningful form and retain the raw canonical saved-word key", () => {
  const hunger = vocabItemById.get("grammar-word:avere:0"), like = vocabItemById.get("grammar-word:piacere:0");
  assert.deepEqual(hunger.answers, ["fame", "avere fame"]);
  assert.deepEqual(like.answers, ["mi piace", "mi piacciono"]);
  assert.ok(isCorrect("avere fame", hunger.answers));
  assert.equal(isCorrect("avere", hunger.answers), false);
  assert.ok(isCorrect("mi piacciono", like.answers));
  assert.equal(isCorrect("piacciono", like.answers), false);
  assert.deepEqual(grammarVocabularyAnswers({ en: "to arrive", it: "arrivare → è arrivato/arrivata" }), ["arrivare"]);
  assert.equal(wordKey(hunger.word.term), "fame / avere fame");
});

test("supplemental noun words reuse their authored examples and existing saved-word keys", () => {
  for (const item of supplementalNounVocabItems) {
    const noun = booster.nouns.find(noun => item.id === `noun-vocab:${noun.id}`);
    assert.ok(noun);
    assert.deepEqual(item.word.example, noun.example);
    assert.deepEqual(item.sourceRefs, noun.sourceRefs);
    assert.equal(item.word.exampleKind, undefined);
    assert.ok(isCorrect(noun.term.it, item.answers));
  }
});

test("a saved grammar typed draft survives reload and profile merging, and its dated recall returns through the shared queue", () => {
  const ids = planningMissions.map(mission => mission.id), item = vocabItemById.get("grammar-word:avere:0");
  const initial = saveWord(emptyProgress(), item.word.term);
  const started = startVocabRound(initial, vocabPool(initial, "saved"), "2026-10-28", "grammar-saved-word");
  const local = updateVocabDraft(started, "avere fa"), remote = { ...started, notes: "A note from another device." };
  const merged = mergeProfileProgress(started, local, remote, ids);
  assert.deepEqual(merged.conflicts, []);
  assert.equal(merged.progress.notes, remote.notes);
  const loaded = parseProgress(JSON.stringify(merged.progress), ids);
  assert.equal(loaded.vocabPractice.active.draft, "avere fa");
  assert.equal(vocabItemById.get(loaded.vocabPractice.active.itemIds[0]).id, item.id);
  const finished = finishVocabRound(answerVocab(loaded, item, "avere fame", "2026-10-28"));
  const reloaded = parseProgress(JSON.stringify(finished), ids);
  assert.equal(reloaded.vocabPractice.records[item.id].first.correct, true);
  const queue = selectReviewQueue(reloaded, planningReviewCatalogue, "2026-10-29");
  const due = queue.items.find(row => row.id === `vocab:${item.id}`);
  assert.ok(due); assert.equal(due.canonicalId, `word:${wordKey(item.word.term)}`);
  assert.equal(due.route, `vocab-boost?review=${encodeURIComponent(item.id)}`);
});
