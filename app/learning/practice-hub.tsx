import { planningVocabularyCollectionCount } from "./planning-data";
import type { Progress } from "./types";
type Props = { p: Progress; today: string; t: (en: string, it: string) => string; go: (route: string) => void };
export function PracticeHub({ p, today, t, go }: Props) {
  const wordCount = planningVocabularyCollectionCount;
  const due = Object.values(p.vocabPractice?.records ?? {}).filter(record => record.due <= today && record.date !== today).length;
  return <div className="workspace practice-hub">
    <h1>{t("What shall we practise?", "Che cosa alleniamo?")}</h1>
    <div className="practice-hub-grid">
      <section className="panel practice-hub-card vocabulary-hub-card">
        <h2>{t("Word Quest", "Avventura lessicale")}</h2>
        <p>{t(`Collect words in writing challenges, or browse all ${wordCount} words and phrases.`, `Raccogli parole con le sfide di scrittura o esplora tutte le ${wordCount} parole ed espressioni.`)}</p>
        <div className="practice-hub-actions">
          <button className="button primary" onClick={() => go("vocab-boost")}>{p.vocabPractice?.active ? t("Continue my challenge", "Continua la mia sfida") : t(`Type ${p.vocabPractice?.settings.size ?? 5} words`, `Scrivi ${p.vocabPractice?.settings.size ?? 5} parole`)} →</button>
          <button className="text-button" onClick={() => go("vocab-boost?view=library")}>{t("Explore every word", "Esplora tutte le parole")} →</button>
          {due > 0 && <span className="hint">{t(`${due} words ready for review`, `${due} parole da ripassare`)}</span>}
        </div>
      </section>
      <section className="panel practice-hub-card">
        <h2>{t("Verb practice", "Pratica dei verbi")}</h2>
        <p>{t("Conjugate a verb one person at a time, in the present or the passato prossimo.", "Coniuga un verbo una persona alla volta, al presente o al passato prossimo.")}</p>
        <div className="practice-hub-actions">
          <button className="button secondary" onClick={() => go("games?mode=verbs")}>{t("Practise verbs", "Allena i verbi")} →</button>
        </div>
      </section>
      <section className="panel practice-hub-card">
        <h2>{t("Grammar lab", "Grammatica")}</h2>
        <p>{t("Choose an A1 or A2 topic. Read an example, then try the exercises with hints.", "Scegli un argomento A1 o A2. Leggi un esempio e prova gli esercizi con gli indizi.")}</p>
        <div className="practice-hub-actions">
          <button className="button secondary" onClick={() => go("grammar")}>{t("Open grammar", "Apri grammatica")} →</button>
        </div>
      </section>
    </div>
    <nav className="practice-related" aria-label={t("Continue your practice", "Continua la pratica")}>
      <button className="text-button" onClick={() => go("words")}>{t("My saved words", "Le mie parole salvate")}</button>
      <button className="text-button" onClick={() => go("reviews")}>{t("Due reviews", "Ripassi del giorno")}</button>
      <button className="text-button" onClick={() => go("games")}>{t("Other games", "Altri giochi")}</button>
      <button className="text-button" onClick={() => go("today")}>{t("Back to today’s lesson", "Torna alla lezione di oggi")}</button>
    </nav>
  </div>;
}
