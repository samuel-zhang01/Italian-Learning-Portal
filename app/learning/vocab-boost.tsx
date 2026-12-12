import { useEffect, useRef, useState, type FormEvent } from "react";
import { vocabBanks, vocabItemById, vocabItems, vocabPracticeItems, vocabPool, vocabSearch, type VocabItem } from "./vocab-catalogue";
import { answerVocab, emptyVocabPractice, finishVocabRound, hintVocab, nextVocabItem, startVocabRound, updateVocabDraft } from "./vocab-engine";
import { saveWord, wordKey } from "./academy-engine";
import { shuffled } from "./arcade-engine";
import { catalogueParams, catalogueRoute, replaceCatalogueParams } from "./navigation";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { Theme } from "@astryxdesign/core/theme";
import { VStack } from "@astryxdesign/core/VStack";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { WordProgress } from "./word-progress";
import { PracticeNavigation } from "./practice-navigation";
import { vocabularyJourney, vocabularyRoundSummary } from "./vocab-challenges";
import { GoalRing, QuestIcon, WordBuddy, topicIcon, type QuestIconName } from "./vocab-quest-art";
import type { ArcadeRound } from "./types";
import { VocabularyExplorer, WordSources, type VocabularyProps } from "./vocab-explorer";
import "./vocab-boost.css";
import "./vocab-quest.css";

type Props = VocabularyProps;

export function VocabularyBooster(props: Props) {
  return <Theme theme={neutralTheme} mode="light"><VocabularyDesk {...props}/></Theme>;
}

function VocabularyDesk(props: Props) {
  const { p, today, t, text, save, go } = props;
  const progress = p.vocabPractice ?? emptyVocabPractice();
  const [params] = useState(catalogueParams);
  const requested = params.get("bank") ?? p.vocabPractice?.settings.bank ?? "all";
  const [bankId, setBankId] = useState(vocabBanks.some(bank => bank.id === requested) || ["all", "saved"].includes(requested) ? requested : "all");
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [visible, setVisible] = useState(6);
  const [group, setGroup] = useState("everyday");
  const [completedRound, setCompletedRound] = useState<ArcadeRound | null>(null);
  const screen = useRef<HTMLDivElement>(null);
  const view = params.get("view") ?? "practice";
  const paused = params.get("paused") === "1";
  const journey = vocabularyJourney(p, today, vocabPracticeItems);
  const triedToday = journey.todayAnswered === 1
    ? t("1 word tried today", "1 parola provata oggi")
    : t(journey.todayAnswered + " words tried today", journey.todayAnswered + " parole provate oggi");
  const pool = vocabPool(p, bankId);
  const roundSize = Math.min(progress.settings.size, pool.length);
  const savedPool = vocabPool(p, "saved");
  const due = vocabPracticeItems.filter(item => progress.records[item.id]?.due <= today && progress.records[item.id]?.date < today);
  const mistakes = vocabPracticeItems.filter(item => progress.records[item.id] && (!progress.records[item.id].last.correct || progress.records[item.id].last.assisted));
  const activeId = progress.active?.id;
  useEffect(() => {
    if (!activeId || paused || view !== "practice") {
      const heading = screen.current?.querySelector<HTMLElement>("h1");
      heading?.setAttribute("tabindex", "-1"); heading?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    }
  }, [activeId, paused, view, completedRound?.id]);
  const start = (items = pool, review = false, selected = bankId, size = progress.settings.size) => {
    if (progress.active) { go("vocab-boost"); return; }
    setCompletedRound(null);
    save(state => {
      const current = state.vocabPractice ?? emptyVocabPractice();
      return startVocabRound({ ...state, vocabPractice: { ...current, settings: { ...current.settings, bank: selected, size: size === 10 ? 10 : 5 } } }, items, today, crypto.randomUUID(), review);
    });
    if (view !== "practice" || paused || params.get("review")) go("vocab-boost");
  };
  const goView = (next: string) => go(catalogueRoute("vocab-boost", { view: next, ...(next === "practice" && progress.active ? { paused: "1" } : {}) }));
  if (progress.active && view !== "library" && view !== "review" && !paused) {
    const item = vocabItemById.get(progress.active.itemIds[progress.active.index]);
    if (!item) return <div className="workspace vocab-workspace vocab-quest"><h1>{t("This word is unavailable", "Questa parola non è disponibile")}</h1><p>{t("Your submitted answers are saved. Choose a fresh challenge.", "Le risposte inviate sono salvate. Scegli una nuova sfida.")}</p><button className="button primary" onClick={() => save(state => ({ ...state, vocabPractice: { ...state.vocabPractice!, active: null } }))}>{t("Choose a challenge", "Scegli una sfida")}</button></div>;
    return <VocabQuestion key={progress.active.id + ":" + progress.active.index} {...props} round={progress.active} item={item} onFinish={() => { setCompletedRound(progress.active!); save(finishVocabRound); }} />;
  }
  if (completedRound && progress.history.some(round => round.id === completedRound.id)) {
    const result = vocabularyRoundSummary(completedRound);
    const repair = completedRound.itemIds.map(id => vocabItemById.get(id)).filter((item): item is VocabItem => Boolean(item && (!completedRound.answers[item.id]?.correct || completedRound.answers[item.id]?.assisted)));
    return <div ref={screen} className="workspace vocab-workspace vocab-quest vq-finish">
      <header className="vq-finish-hero"><WordBuddy happy/><div><h1>{t("Round complete", "Giro completato")}</h1><p>{result.perfect ? t("You recalled every word without a hint.", "Hai ricordato tutte le parole senza indizi.") : t("See which words you recalled and which to try again.", "Guarda quali parole hai ricordato e quali riprovare.")}</p></div></header>
      <div className="vq-finish-stats"><div><QuestIcon name="book"/><strong>{result.submitted}</strong><span>{result.submitted === 1 ? t("word practised", "parola ripassata") : t("words practised", "parole ripassate")}</span></div><div><QuestIcon name="star"/><strong>{result.independent}</strong><span>{t("without hints", "senza indizi")}</span></div><div><QuestIcon name="flame"/><strong>{result.bestCombo}</strong><span>{t("best recall combo", "serie migliore")}</span></div></div>
      <div className="vq-finish-goal"><QuestIcon name={journey.dailyProgress >= 1 ? "check" : "target"}/><div><strong>{journey.dailyProgress >= 1 ? t("Daily word goal complete", "Obiettivo lessicale raggiunto") : t("Daily goal", "Obiettivo di oggi") + " · " + journey.todayAnswered + "/" + journey.dailyGoal}</strong><WordProgress label={t("Daily word goal", "Obiettivo lessicale giornaliero")} value={Math.min(journey.todayAnswered, journey.dailyGoal)} max={journey.dailyGoal} valueLabel={triedToday}/></div><span>{journey.xp} XP<small>{t("total practice", "pratica totale")}</small></span></div>
      <div className="vq-finish-actions">{repair.length > 0 && <button className="button primary vq-raised" onClick={() => start(repair, true)}><QuestIcon name="refresh"/>{t("Give tricky words another go", "Riprova le parole difficili")}</button>}<button className={"button " + (repair.length ? "secondary" : "primary vq-raised")} onClick={() => setCompletedRound(null)}>{t("Back to my challenges", "Torna alle mie sfide")}<QuestIcon name="arrow"/></button><button className="text-button" onClick={() => go("today")}>{t("Done for now", "Basta per ora")}</button></div>
      <section className="vq-round-receipt"><h2>{t("Your round, word by word", "Il tuo giro, parola per parola")}</h2>{completedRound.itemIds.map(id => { const item = vocabItemById.get(id), answer = completedRound.answers[id]; if (!item || !answer) return null; return <div key={id}><span><strong lang="it">{item.word.term.it}</strong><small lang="en">{item.word.term.en}</small></span><span className={"word-status word-status-" + (answer.correct && !answer.assisted ? "recalled" : "learning")}>{answer.correct ? answer.assisted ? t("With help", "Con aiuto") : t("Recalled", "Ricordata") : t("Try again", "Da riprovare")}</span><button className="text-button" onClick={() => go(catalogueRoute("vocab-boost", { view: "library", word: id, q: item.word.term.it }))}>{t("Revisit", "Rivedi")} ↗</button></div>; })}</section>
      <PracticeNavigation active="vocabulary" t={t} go={go}/>
    </div>;
  }
  const needle = vocabSearch(query);
  const matching = vocabBanks.filter(bank => (needle || group === "all" || (group === "everyday" ? bank.original : !bank.original)) && (!needle || vocabSearch(bank.title.en + " " + bank.title.it + " " + bank.words.map(word => word.term.en + " " + word.term.it).join(" ")).includes(needle)));
  const reviewId = params.get("review");
  const reviewItem = reviewId ? vocabItemById.get(reviewId) : undefined;
  const selectedBank = vocabBanks.find(bank => bank.id === bankId);
  return <div ref={screen} className={"workspace vocab-workspace vocab-quest" + (view !== "practice" ? " vq-collection-view" : "")}>
    <HStack className="vq-masthead" hAlign="between" vAlign="end" wrap="wrap">
      <HStack as="header" className="vq-page-heading" gap={4}>
        <Heading level={1}>{view === "library" ? t("Word collection", "Raccolta di parole") : view === "review" ? t("Word review", "Ripasso delle parole") : t("Word Quest", "Avventura lessicale")}</Heading>
        <HStack className="vq-xp-bubble" gap={1}>
          <strong>{journey.xp}</strong><Text type="inherit">{t("practice XP", "XP di pratica")}</Text>
        </HStack>
      </HStack>
      <nav className="vocab-view-nav vq-view-nav" aria-label={t("Vocabulary workspace", "Spazio del vocabolario")}>
        {([["practice", "spark", t("Challenges", "Sfide")], ["library", "book", t("All words", "Tutte le parole")], ["review", "refresh", t("My review", "Il mio ripasso")]] as [string, QuestIconName, string][]).map(([id, icon, label]) =>
          <button key={id} aria-current={view === id ? "page" : undefined} onClick={() => goView(id)}>
            <QuestIcon name={icon} size={20}/>{label}{id === "review" && due.length > 0 && <Text type="inherit">{due.length}</Text>}
          </button>
        )}
      </nav>
    </HStack>
    {view === "library" || view === "review" ? <VocabularyExplorer {...props} onStart={start}/> : <>
      {reviewId !== null && <section className="vq-scheduled"><QuestIcon name="refresh"/><div><h2>{t("Scheduled word review", "Ripasso programmato")}</h2>{reviewItem && due.some(item => item.id === reviewId) ? <button className="button primary vq-raised" onClick={() => start([reviewItem], true)}>{t("Start this review", "Inizia questo ripasso")}</button> : <p>{t("This word is not due now. Your next challenge is below.", "Questa parola non è da ripassare ora. La prossima sfida è qui sotto.")}</p>}<button className="text-button" onClick={() => go("reviews")}>{t("All scheduled reviews", "Tutti i ripassi programmati")} →</button></div></section>}
      <div className="vq-dashboard">
        <div className="vq-main">
          <section className="vq-hero">
            <VStack className="vq-hero-copy" gap={0}>
              <Heading level={2} color="inherit">{progress.active ? t("Your saved round", "Il tuo giro in pausa") : t("From memory", "A memoria")}</Heading>
              <Text as="p" color="inherit">{progress.active ? t("Continue with your last word and the answer you started.", "Riprendi dall’ultima parola e dalla risposta che hai iniziato.") : t("Read the English cue and write the Italian. Use a hint if a word escapes you.", "Leggi in inglese e scrivi in italiano. Se serve, chiedi un indizio.")}</Text>
            </VStack>
            <figure className="vq-specimen">
              <WordBuddy/>
              <HStack as="figcaption" hAlign="between" wrap="wrap"><b lang="it">il limone</b><small lang="en">lemon</small></HStack>
            </figure>
            <Button
              className="button primary vq-primary-start"
              variant="primary"
              label={progress.active ? t("Continue challenge", "Continua la sfida") : t("Start " + roundSize + "-word challenge", roundSize === 1 ? "Inizia la sfida di una parola" : "Inizia la sfida di " + roundSize + " parole")}
              endContent={<Icon icon="chevronRight" size="md"/>}
              isDisabled={!pool.length && !progress.active}
              onClick={() => progress.active ? go("vocab-boost") : start()}
            />
            <VStack className="vq-mobile-goal" gap={0}>
              <HStack as="span" vAlign="center" gap={2}>
                <QuestIcon name={journey.dailyProgress >= 1 ? "check" : "target"} size={17}/>
                {t("Today’s word goal", "Obiettivo lessicale di oggi")}
                <strong>{Math.min(journey.todayAnswered, journey.dailyGoal)}/{journey.dailyGoal}</strong>
              </HStack>
              <WordProgress label={t("Daily word goal", "Obiettivo lessicale giornaliero")} value={Math.min(journey.todayAnswered, journey.dailyGoal)} max={journey.dailyGoal} valueLabel={triedToday}/>
            </VStack>
          </section>
          <dl className="vq-snapshot">
            <div><dt>{t("Words recalled", "Parole ricordate")}</dt><dd>{journey.recalled}</dd></div>
            <div><dt>{t("In the collection", "Nella raccolta")}</dt><dd>{new Intl.NumberFormat(p.language === "it" ? "it-IT" : "en-GB", { useGrouping: "always" }).format(vocabItems.length)}</dd></div>
            <div><dt>{t("Badges earned", "Medaglie ottenute")}</dt><dd>{journey.badges.filter(badge => badge.earned).length} / {journey.badges.length}</dd></div>
          </dl>
          <section className="vq-choose-challenge" aria-labelledby="vq-challenge-heading"><div className="vq-section-heading"><h2 id="vq-challenge-heading">{t("Choose a challenge", "Scegli una sfida")}</h2></div><div className="vq-challenge-grid">
            <ChallengeCard icon="bolt" title={t("Quick five", "Cinque al volo")} description={t("Practise a mix of topics.", "Esercitati su temi diversi.")} detail={t("5 words", "5 parole")} action={t("Let’s go", "Si parte")} onClick={() => start(vocabItems, false, "all", 5)}/>
            <ChallengeCard icon="refresh" title={t("Memory boost", "Memoria in forma")} description={due.length ? (due.length === 1 ? t("One word is due for review.", "Una parola da ripassare.") : t(due.length + " words due for review.", due.length + " parole da ripassare.")) : t("Try ten words from across the collection.", "Prova dieci parole della raccolta.")} detail={due.length ? t("Due words first", "Prima i ripassi") : t("10 words", "10 parole")} action={due.length ? t("Review", "Ripassa") : t("Try ten", "Prova dieci")} onClick={() => start(due.length ? due : vocabItems, due.length > 0, "all", 10)}/>
            <ChallengeCard icon={mistakes.length ? "heart" : "star"} title={mistakes.length ? t("Tricky-word rescue", "Salva le parole difficili") : t("Your favourites", "Le tue preferite")} description={mistakes.length ? t("Retry words you missed or answered with help.", "Riprova le parole sbagliate o ricordate con aiuto.") : savedPool.length ? t("Your saved words, ready for a challenge.", "Le parole salvate sono pronte per una sfida.") : t("Star a word in the collection to practise it here.", "Metti una stella alle parole da ripassare qui.")} detail={(mistakes.length || savedPool.length) === 1 ? t("1 word", "1 parola") : t((mistakes.length || savedPool.length) + " words", (mistakes.length || savedPool.length) + " parole")} action={mistakes.length || savedPool.length ? t("Practise", "Allenati") : t("Find favourites", "Trova le preferite")} onClick={() => mistakes.length || savedPool.length ? start(mistakes.length ? mistakes : savedPool, true, mistakes.length ? "all" : "saved") : goView("library")}/>
          </div></section>
          <section className="vq-topics" aria-labelledby="vq-topics-heading"><div className="vq-section-heading"><h2 id="vq-topics-heading">{t("Practise by topic", "Esercitati per tema")}</h2><button className="text-button" onClick={() => goView("library")}>{t("See all words", "Vedi tutte le parole")}<QuestIcon name="arrow" size={17}/></button></div>
            <label className="vq-search-label" htmlFor="vocab-search">{t("Find a topic or word", "Cerca un tema o una parola")}</label><input id="vocab-search" className="vq-topic-search" type="search" value={query} placeholder={t("Food, travel, casa…", "Cibo, viaggi, casa…")} onChange={event => { const value = event.target.value.slice(0,100); setQuery(value); setVisible(6); replaceCatalogueParams({ bank:bankId,q:value,paused:paused ? "1" : "" }); }}/>
            <div className="vq-topic-filters" aria-label={t("Topic collection", "Collezione dei temi")}>{[["everyday",t("Everyday", "Quotidiano")],["course",t("From my course", "Dal mio corso")],["all",t("All topics", "Tutti i temi")]].map(([id,label]) => <button key={id} aria-pressed={group === id} onClick={() => {setGroup(id);setVisible(6);}}>{label}</button>)}</div>
            <div className="vq-topic-grid">{matching.slice(0,visible).map(bank => { const icon = topicIcon(bank.id), recalled = bank.words.filter(word => {const r=progress.records[word.id];return r?.last.correct && !r.last.assisted;}).length; return <article key={bank.id} className="vq-topic-card"><div className="vq-topic-top"><span className="vq-topic-icon"><QuestIcon name={icon} size={27}/></span><span>{t(bank.words.length + " words", bank.words.length + " parole")}</span></div><h3>{text(bank.title)}</h3><div className="vq-topic-progress"><span>{t(recalled + " recalled", recalled + " ricordate")}</span><progress value={recalled} max={bank.words.length} aria-label={text(bank.title) + ": " + t("words recalled", "parole ricordate")}/></div><div className="vq-topic-actions"><button onClick={() => {setBankId(bank.id);start(vocabPool(p,bank.id),false,bank.id);}}>{t("Play", "Gioca")}<QuestIcon name="arrow" size={17}/></button><button aria-label={t("Explore " + text(bank.title), "Esplora " + text(bank.title))} onClick={() => go(catalogueRoute("vocab-boost",{view:"library",bank:bank.id}))}><QuestIcon name="book" size={20}/></button></div></article>; })}</div>
            {!matching.length && <div className="vq-empty"><QuestIcon name="compass" size={38}/><h3>{t("No matching topics", "Nessun tema trovato")}</h3><p>{t("Try another English or Italian word.", "Prova un’altra parola inglese o italiana.")}</p><button className="button secondary" onClick={() => {setQuery("");setGroup("all");replaceCatalogueParams({bank:bankId});}}>{t("Show all topics", "Mostra tutti i temi")}</button></div>}
            {matching.length > visible && <button className="button secondary vq-more" onClick={() => setVisible(n => n+6)}>{t("More topics", "Altri temi")}<QuestIcon name="arrow" size={18}/></button>}
          </section>
          <details className="vq-round-settings"><summary>{t("Round settings", "Impostazioni del giro")}</summary><div><label htmlFor="vocab-topic">{t("Next topic", "Prossimo tema")}<select id="vocab-topic" value={bankId} onChange={e => {setBankId(e.target.value);replaceCatalogueParams({bank:e.target.value,paused:paused?"1":""});}}><option value="all">{t("Mix all topics", "Mescola tutti i temi")}</option><option value="saved">{t("My saved words", "Le mie parole salvate")}</option>{vocabBanks.map(bank => <option key={bank.id} value={bank.id}>{text(bank.title)}</option>)}</select></label><label htmlFor="vocab-size">{t("Words per round", "Parole per giro")}<select id="vocab-size" value={progress.settings.size} onChange={e => save(state => ({...state,vocabPractice:{...(state.vocabPractice??emptyVocabPractice()),settings:{...(state.vocabPractice??emptyVocabPractice()).settings,size:Number(e.target.value) as 5|10}}}))}><option value={5}>{t("5 words", "5 parole")}</option><option value={10}>{t("10 words", "10 parole")}</option></select></label></div><p>{selectedBank ? text(selectedBank.title) : t("Due words come first, then new discoveries.", "Prima i ripassi, poi nuove scoperte.")}</p></details>
        </div>
        <aside className="vq-sidebar">
          <section className="vq-daily-goal"><div className="vq-section-heading"><h2>{t("Daily goal", "Obiettivo di oggi")}</h2><QuestIcon name={journey.dailyProgress>=1?"check":"target"}/></div><GoalRing value={journey.dailyProgress} label={Math.min(journey.todayAnswered,journey.dailyGoal)+"/"+journey.dailyGoal} caption={t("words today", "parole oggi")}/><p>{journey.dailyProgress>=1?t("Daily goal reached", "Obiettivo raggiunto"):t("Each different word you try counts once.", "Ogni parola diversa che provi conta una volta.")}</p></section>
          <section className="vq-quests"><div className="vq-section-heading"><h2>{t("Today’s mini quests", "Le mini sfide di oggi")}</h2><QuestIcon name="spark" size={20}/></div>{journey.quests.map((quest,index) => <div className={"vq-quest-item"+(quest.earned?" is-earned":"")} key={quest.id}><span className="vq-quest-icon"><QuestIcon name={quest.earned?"check":(["book","star","compass"] as QuestIconName[])[index]} size={19}/></span><div><strong>{text(quest.title)}</strong><progress value={quest.progress} max={quest.target} aria-label={text(quest.description)}/></div><small>{quest.progress}/{quest.target}</small></div>)}</section>
          <section className="vq-badges"><div className="vq-section-heading"><h2>{t("Your badges", "Le tue medaglie")}</h2><QuestIcon name="trophy" size={22}/></div><div className="vq-badge-grid">{journey.badges.map((badge,index) => <div key={badge.id} className={"vq-badge"+(badge.earned?" is-earned":"")} title={text(badge.description)}><span><QuestIcon name={(["spark","book","star","compass","flame"] as QuestIconName[])[index]} size={24}/>{badge.earned&&<i><QuestIcon name="check" size={11}/></i>}</span><strong>{text(badge.title)}</strong><small>{badge.earned?t("Earned", "Ottenuta"):badge.progress+"/"+badge.target}</small></div>)}</div>{journey.nextBadge&&<p className="vq-next-badge">{t("Next badge:", "Prossima medaglia:")} <strong>{text(journey.nextBadge.description)}</strong></p>}</section>
          <button className="vq-collection-invite" onClick={() => goView("library")}><span className="vq-topic-icon"><QuestIcon name="book" size={25}/></span><strong>{t("Word collection", "Raccolta di parole")}</strong><span>{t("Search, save and see what’s still to learn.", "Cerca, salva e scopri cosa c’è da imparare.")}</span><span className="vq-invite-link">{t("Open my collection", "Apri la collezione")}<QuestIcon name="arrow" size={18}/></span></button>
        </aside>
      </div>
      <p className="vq-reward-note">{t("Each different word you practise earns 2 XP. A word counts as recalled when your latest answer was correct without help.", "Ogni parola diversa su cui ti eserciti vale 2 XP. Una parola risulta ricordata quando l’ultima risposta era corretta senza aiuto.")}</p>
    </>}
    <PracticeNavigation active="vocabulary" t={t} go={go}/>
  </div>;
}

function ChallengeCard({ icon, title, description, detail, action, onClick }: {
  icon: QuestIconName; title: string; description: string; detail: string; action: string; onClick: () => void;
}) {
  return <button className="vq-challenge-card" onClick={onClick}>
    <span className="vq-challenge-kind"><QuestIcon name={icon} size={18}/>{detail}</span>
    <strong>{title}</strong><span className="vq-challenge-description">{description}</span>
    <span className="vq-challenge-action">{action}<QuestIcon name="arrow" size={18}/></span>
  </button>;
}

function VocabQuestion({p,t,text,save,go,today,pdfs,pdfPageOffsets,round,item,onFinish}:Props&{round:ArcadeRound;item:VocabItem;onFinish:()=>void}) {
  const input=useRef<HTMLInputElement>(null), title=useRef<HTMLHeadingElement>(null), feedback=useRef<HTMLDivElement>(null);
  const result=round.answers[item.id], hint=round.hints.includes(item.id), summary=vocabularyRoundSummary(round);
  const [ending,setEnding]=useState(false), [showTiles,setShowTiles]=useState(false), [chosen,setChosen]=useState<number[]>([]), [audioNotice,setAudioNotice]=useState("");
  const target=item.answers[0], wordTiles=/\s/.test(target.trim()), pieces=wordTiles?target.trim().split(/\s+/):Array.from(target);
  const tiles=shuffled(pieces.map((value,id)=>({value,id})),round.id+item.id);
  const saved=Boolean(p.academy?.words[wordKey(item.word.term)]?.starred), bank=vocabBanks.find(bank=>bank.id===item.bankId);
  useEffect(()=>{title.current?.focus({preventScroll:true});window.scrollTo({top:0});},[]);
  useEffect(()=>{if(result){input.current?.blur();feedback.current?.focus({preventScroll:true});feedback.current?.scrollIntoView({block:"nearest"});}},[result]);
  const advance=()=>round.index===round.itemIds.length-1?onFinish():save(nextVocabItem);
  const check=(e:FormEvent)=>{e.preventDefault();if(!result&&round.draft.trim())save(state=>answerVocab(state,item,round.draft,today));};
  const chooseTile=(next:number[])=>{setChosen(next);save(state=>updateVocabDraft(state,next.map(id=>pieces[id]).join(wordTiles?" ":"")));};
  const insertAccent=(accent:string)=>{const start=input.current?.selectionStart??round.draft.length,end=input.current?.selectionEnd??start;save(state=>updateVocabDraft(state,round.draft.slice(0,start)+accent+round.draft.slice(end)));requestAnimationFrame(()=>{input.current?.focus();input.current?.setSelectionRange(start+1,start+1);});};
  const listen=()=>{if(!("speechSynthesis" in window)){setAudioNotice(t("Audio is unavailable here. Try a spelling hint instead.", "L’audio non è disponibile. Prova un indizio scritto."));return;}save(hintVocab);const utterance=new SpeechSynthesisUtterance(target);utterance.lang="it-IT";utterance.rate=.85;window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance);setAudioNotice(t("Device voice · help recorded", "Voce del dispositivo · aiuto registrato"));};
  return <div className="workspace vocab-workspace vocab-quest vq-round">
    <div className="vq-round-top"><button className="vq-close-round" aria-label={t("Pause and save challenge", "Metti in pausa e salva la sfida")} onClick={()=>go("vocab-boost?paused=1")}><QuestIcon name="close"/></button><progress className="vocab-round-progress" value={summary.submitted} max={round.itemIds.length} aria-label={t("Round progress", "Avanzamento del giro")}/><span className="vq-round-counter">{round.index+1}<small>/{round.itemIds.length}</small></span></div>
    <div className="vq-round-meta"><span><QuestIcon name="book" size={17}/>{text(item.title)}</span>{summary.currentCombo>1&&<span className="vq-combo" role="status"><QuestIcon name="flame" size={17}/>{t(summary.currentCombo+" in a row",summary.currentCombo+" di fila")}</span>}</div>
    <form className="vocab-question vq-question" onSubmit={check}>
      <div className="vq-prompt"><span>{t("Translate into Italian", "Traduci in italiano")}</span><h1 id="vocab-prompt" ref={title} tabIndex={-1} lang="en">{item.word.term.en}</h1></div>
      {item.paired&&<p className="hint">{t("One of the full forms is enough.", "Basta una delle forme complete.")}</p>}
      {!result?<>
        <label id="vocab-answer-label" htmlFor="vocab-answer">{showTiles?t("Build your answer", "Componi la risposta"):t("Your answer", "La tua risposta")}</label>
        <input id="vocab-answer" ref={input} value={round.draft} maxLength={500} lang="it" readOnly={showTiles} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="done" placeholder={t("Type your answer…", "Scrivi la risposta…")} aria-describedby="vocab-answer-help vocab-prompt" onChange={event=>save(state=>updateVocabDraft(state,event.target.value))}/>
        <p id="vocab-answer-help" className="hint">{t("Keep meaningful accents: è and e are different. Use an article when the cue asks for one.", "Mantieni gli accenti: è ed e sono diversi. Usa l’articolo quando è richiesto.")}</p>
        {showTiles&&<div className="vq-tiles" aria-label={t("Answer tiles", "Tessere della risposta")}><p>{t("Tap the tiles in order. This is a supported answer.", "Tocca le tessere in ordine. Questa è una risposta con aiuto.")}</p><div>{tiles.map(tile=><button type="button" key={tile.id} disabled={chosen.includes(tile.id)} lang="it" onClick={()=>chooseTile([...chosen,tile.id])}>{tile.value===" "?t("space","spazio"):tile.value}</button>)}</div><button type="button" className="text-button" disabled={!chosen.length} onClick={()=>chooseTile(chosen.slice(0,-1))}>{t("Undo last tile", "Annulla l’ultima tessera")}</button><button type="button" className="text-button" onClick={()=>setShowTiles(false)}>{t("Switch to typing", "Torna alla scrittura")}</button></div>}
        <div className="vq-answer-bar"><button type="button" className="text-button" onClick={()=>save(state=>answerVocab(hintVocab(state),item,"—",today))}>{t("Show me", "Mostramela")}</button><button type="submit" className="button primary vq-raised vocab-check" disabled={!round.draft.trim()}>{t("Check answer", "Controlla la risposta")}<QuestIcon name="check" size={19}/></button></div>
        <div className="vq-input-tools"><div className="vq-accent-keys" aria-label={t("Accent keys", "Tasti accentati")}>{["à","è","é","ì","ò","ù"].map(accent=><button key={accent} type="button" disabled={showTiles} aria-label={t("Insert "+accent,"Inserisci "+accent)} onPointerDown={e=>e.preventDefault()} onClick={()=>insertAccent(accent)}>{accent}</button>)}</div><button className="vq-build-button" type="button" aria-pressed={showTiles} onClick={()=>{save(hintVocab);setShowTiles(!showTiles);}}><QuestIcon name="tiles" size={18}/>{t("Use tiles", "Usa le tessere")}</button></div>
        <div className="vq-assistance"><button type="button" onClick={()=>save(hintVocab)}><QuestIcon name="spark" size={17}/>{t("Spelling hint", "Un indizio")}</button><button type="button" onClick={listen}><QuestIcon name="sound" size={18}/>{t("Listen with help", "Ascolta con aiuto")}</button></div>
        {hint&&<p className="vocab-hint vq-hint" role="status">{text(item.hint)}<small>{t("This answer counts as practice with help.", "Questa risposta conta come pratica con aiuto.")}</small></p>}
        {audioNotice&&<p className="vq-audio-notice" role="status">{audioNotice}</p>}
      </>:<div ref={feedback} className={"vocab-feedback vq-feedback "+(result.correct?"is-correct":"needs-practice")} tabIndex={-1} role="region" aria-label={t("Answer feedback", "Riscontro sulla risposta")} onKeyDown={e=>{if(e.key==="Enter"&&e.target===e.currentTarget){e.preventDefault();advance();}}}>
        <div className="vq-feedback-heading"><span><QuestIcon name={result.correct?"check":"heart"} size={26}/></span><div><h2>{result.correct?result.assisted?t("Correct with a hint", "Corretta con un indizio"):t("Recalled from memory", "Ricordata a memoria"):t("Practise this word again", "Riprova questa parola")}</h2></div></div>
        {!result.correct&&result.answer!=="—"&&<p className="vocab-your-answer">{t("You wrote:", "Hai scritto:")} <span lang="it">{result.answer}</span></p>}
        <p className="vocab-model" lang="it">{result.correct?result.answer:item.answers[0]}</p>
        <p className="vq-feedback-meaning" lang="en">{item.word.term.en}</p>
        <div className="vq-feedback-tools"><button type="button" onClick={listen}><QuestIcon name="sound" size={19}/>{t("Hear it · device voice", "Ascolta · voce del dispositivo")}</button><button type="button" aria-pressed={saved} onClick={()=>save(state=>saveWord(state,item.word.term,item.word.exampleKind==="translation"?undefined:item.word.example))}><QuestIcon name="star" size={19}/>{saved?t("Saved", "Salvata"):t("Save word", "Salva la parola")}</button></div>
        <div className="vq-answer-bar"><span className="vq-review-date">{t("Back for review:", "Torna per il ripasso:")} {p.vocabPractice?.records[item.id]?.due}</span><button type="button" className="button primary vq-raised vocab-next" onClick={advance}>{round.index===round.itemIds.length-1?t("Finish challenge", "Concludi la sfida"):t("Next word", "Prossima parola")}<QuestIcon name="arrow" size={19}/></button></div>
        <details className="vocab-example"><summary>{item.word.exampleKind==="translation"?t("Translation & accepted forms", "Traduzione e forme accettate"):t("See it in a sentence", "Leggila in una frase")}</summary><p lang="it">{item.word.example.it}</p><p lang="en">{item.word.example.en}</p>{item.word.plural&&<p>{t("Plural:", "Plurale:")} <span lang="it">{item.word.plural.it}</span></p>}{item.answers.length>1&&<p>{t("Also accepted:", "Altre forme accettate:")} <span lang="it">{item.answers.join(" · ")}</span></p>}{(item.unitId||bank?.relatedGrammarIds?.[0])&&<button className="text-button" type="button" onClick={()=>go("grammar/"+(item.unitId??bank!.relatedGrammarIds![0]))}>{t("Explain the grammar", "Spiega la grammatica")} →</button>}</details>
        <details className="vocab-example"><summary>{t("More about this word", "Altre informazioni sulla parola")}</summary><WordSources item={item} t={t} text={text} go={go} pdfs={pdfs} pdfPageOffsets={pdfPageOffsets}/></details>
      </div>}
    </form>
    <p className="vq-round-saved"><QuestIcon name="check" size={15}/>{t("Your progress saves as you go.", "I progressi si salvano mentre procedi.")}</p>
    <details className="vocab-end vq-end"><summary>{t("Choose a different challenge", "Scegli un’altra sfida")}</summary>{ending?<><p>{t("Submitted answers stay saved. The unfinished answer will be discarded.", "Le risposte inviate restano salvate. La risposta incompleta verrà eliminata.")}</p><button className="button secondary" onClick={()=>{save(state=>({...state,vocabPractice:{...state.vocabPractice!,active:null}}));go("vocab-boost");}}>{t("End this round", "Termina questo giro")}</button><button className="text-button" onClick={()=>setEnding(false)}>{t("Keep going", "Continua")}</button></>:<button className="text-button" onClick={()=>setEnding(true)}>{t("End this round early", "Termina questo giro prima")}</button>}</details>
  </div>;
}
