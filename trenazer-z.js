/* ==========================================================================
   POHÁDKOVÝ TRENAŽÉR – Vyjmenovaná slova po Z (Zajíc Zdeněk)
   5 stanovišť × sady po 6 úkolech + Velký mix
   + průběžné ukládání výsledků do Google Sheets podle sessionId
   ========================================================================== */

const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbzMKhoRrG9LMfGHhvWz3QQT9Jxn4JF23OxQ7LYpBRuRMNpo7KoTQTJRhBLgZnupBc3u/exec";

const trainerState = {
  playerName: "Poutník",
  classCode: "",
  discipline: "garden",
  setIdx: 0,
  completed: {},
  tasks: [],
  idx: 0,
  correct: 0,
  streak: 0,
  bestStreak: 0,
  answered: false,
  soundOn: false,
  mistakeDetails: [],
  resultsSent: false,
  sessionId: "",
};

/* === ZVUKY === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = "sine", duration = 0.16) {
  if (!trainerState.soundOn) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioCtx.currentTime + duration,
  );
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playSuccess() {
  playTone(523.25, "triangle", 0.13);
  setTimeout(() => playTone(659.25, "triangle", 0.13), 110);
  setTimeout(() => playTone(783.99, "triangle", 0.22), 220);
}

function playError() {
  playTone(210, "sawtooth", 0.24);
}

function toggleSound() {
  trainerState.soundOn = !trainerState.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = trainerState.soundOn ? "🔊" : "🔇";
}

function recordTrainerMistake(task) {
  let label = "";
  if (task.type === "garden" || task.type === "vault") {
    label = task.correct;
  } else if (task.type === "pantry") {
    label = task.word;
  } else if (task.type === "maze") {
    label = task.bad;
  } else if (task.type === "scroll") {
    label = task.fix.replace(/[.,!?]/g, "");
  }
  if (label && !trainerState.mistakeDetails.includes(label)) {
    trainerState.mistakeDetails.push(label);
  }
}

/* === PRŮBĚŽNÉ I FINÁLNÍ ULOŽENÍ VÝSLEDKŮ === */
function syncTrainerProgress(isFinished = false) {
  if (!GOOGLE_SHEET_URL || !trainerState.sessionId) return;

  const total = trainerState.tasks.length;
  const answeredCount = Math.min(
    trainerState.idx + (trainerState.answered ? 1 : 0),
    total,
  );
  const mistakesCount = Math.max(0, answeredCount - trainerState.correct);
  const stationNumMap = {
    garden: 1,
    pantry: 2,
    maze: 3,
    scroll: 4,
    vault: 5,
  };
  const stNum = stationNumMap[trainerState.discipline];
  const mBySt = stNum ? { [stNum]: mistakesCount } : {};
  const discTitle =
    DISCIPLINE_META[trainerState.discipline]?.title || "Trenažér po Z";
  const mistakesText = trainerState.mistakeDetails.length
    ? ` | chyby: ${trainerState.mistakeDetails.join(", ")}`
    : "";
  const statusText = isFinished
    ? "Dokončeno"
    : `Rozehráno (${answeredCount}/${total})`;

  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      sessionId: trainerState.sessionId,
      code: trainerState.classCode || "Volná hra",
      name: trainerState.playerName,
      timeFormatted: statusText,
      totalMistakes: mistakesCount,
      mistakesByStation: mBySt,
      mistakeDetails: `${discTitle} – Sada ${trainerState.setIdx + 1} (${trainerState.correct}/${answeredCount})${mistakesText}`,
      hintsSummary: "0×",
      modeLabel: "Trenažér po Z",
    }),
  }).catch(() => {});
}

/* === BANKA ÚLOH PRO VYJMENOVANÁ SLOVA PO Z === */
const BANK = {
  garden: [
    // Sada 1
    {
      sentence: "Vlak dorazí do stanice ___ ráno.",
      options: ["brzy", "brzi"],
      correct: "brzy",
      explain: "„brzy“ je vyjmenované slovo po Z → tvrdé Y.",
    },
    {
      sentence: "V obchodě jsme koupili přesně jeden ___ jablek.",
      options: ["kilogram", "kylogram"],
      correct: "kilogram",
      explain:
        "Slovo „kilogram“ je přejaté slovo a po tvrdé souhlásce K se v něm píše měkké I.",
    },
    {
      sentence: "Jak se bude ___ naše nová škola.",
      options: ["nazývat", "nazívat"],
      correct: "nazývat",
      explain: "„nazývat se“ je vyjmenované slovo po Z → tvrdé Ý.",
    },
    {
      sentence: "Letiště v Praze se dříve nazývalo ___.",
      options: ["Ruzyně", "Ruzině"],
      correct: "Ruzyně",
      explain: "„Ruzyně“ je vyjmenované slovo po Z → tvrdé Y.",
    },
    {
      sentence: "Děti rády pijí sladkou malinovou ___.",
      options: ["limonádu", "lymonádu"],
      correct: "limonádu",
      explain: "Není to vyjmenované slovo, měkké I.",
    },
    {
      sentence: "Na posteli leželo moje oblíbené pruhované ___.",
      options: ["pyžamo", "pižamo"],
      correct: "pyžamo",
      explain: "Ve slově „pyžamo“ píšeme po P vždy tvrdé Y.",
    },
    // Sada 2
    {
      sentence: "Po dlouhém dni jsem začal hlasitě ___.",
      options: ["zívat", "zývat"],
      correct: "zívat",
      explain: "Chyták! „zívat“ (únavou) má měkké Í.",
    },
    {
      sentence: "Jak se ___ tato rostlina.",
      options: ["nazívá", "nazývá"],
      correct: "nazývá",
      explain: "Správně je „nazývá“.",
    },
    {
      sentence: "Na podzim se brzy stmívá, je už ___.",
      options: ["zima", "zyma"],
      correct: "zima",
      explain: "Chyták! „zima“ není vyjmenované slovo → měkké I.",
    },
    {
      sentence: "V pondělí ráno pojedu na výlet do ___.",
      options: ["ciziny", "cyziny"],
      correct: "ciziny",
      explain: "Chyták! „cizina“ má měkké I.",
    },
    {
      sentence: "Na podzim jsme potkali v Praze mnoho ___.",
      options: ["cizinců", "cyzinců"],
      correct: "cizinců",
      explain: "Chyták! „cizinec“ má měkké I.",
    },
    {
      sentence: "Ráno byla zima, tak jsem si vzal teplou ___.",
      options: ["mikinu", "mykinu"],
      correct: "mikinu",
      explain:
        "Po měkké/obojaké souhlásce M ve slově „mikina“ se píše měkké I (nepatří mezi vyjmenovaná slova po M).",
    },
    // Sada 3
    {
      sentence: "Máš rád ___ filmy o zvířatech?",
      options: ["cizojazyčné", "cizojazičné"],
      correct: "cizojazyčné",
      explain: "Slovo „cizojazyčný“ je příbuzné ke slovu JAZYK → tvrdé Y.",
    },
    {
      sentence: "Tento hrad se dříve ___ jinak.",
      options: ["nazýval", "nazíval"],
      correct: "nazýval",
      explain: "„nazývat se“ je vyjmenované slovo po Z → tvrdé Ý.",
    },
    {
      sentence: "Učím se mluvit cizím ___.",
      options: ["jazykem", "jazikem"],
      correct: "jazykem",
      explain: "Příbuzné ke slovu JAZYK → tvrdé Y.",
    },
    {
      sentence: "Děti v divadle se začaly nudit a ___.",
      options: ["zívat", "zývat"],
      correct: "zívat",
      explain: "Chyták! „zívat“ (únavou) má měkké Í.",
    },
    {
      sentence: "Tatínek se vrátil domů opravdu ___.",
      options: ["brzy", "brzi"],
      correct: "brzy",
      explain: "„brzy“ je vyjmenované slovo po Z → tvrdé Y.",
    },
    {
      sentence: "Sestra chodí dvakrát týdně cvičit moderní ___.",
      options: ["gymnastiku", "gimnastiku"],
      correct: "gymnastiku",
      explain: "Slovo „gymnastika“ je přejaté slovo a píše se s tvrdým Y po G.",
    },
    // Sada 4
    {
      sentence: "Zítra si sbalíme věci a pojedeme ___.",
      options: ["zítra", "zýtra"],
      correct: "zítra",
      explain: "Chyták! „zítra“ má měkké Í.",
    },
    {
      sentence: "V okně seděl malý zelený ___.",
      options: ["bazilišek", "bazylišek"],
      correct: "bazilišek",
      explain: "Chyták! „bazilišek“ má měkké I.",
    },
    {
      sentence: "Na školní zahradě vyrostla voňavá ___.",
      options: ["bazalka", "bazylka"],
      correct: "bazalka",
      explain: "Správně je „bazalka“.",
    },
    {
      sentence: "Mluvíš plynně dvěma cizími ___?",
      options: ["jazyky", "jaziky"],
      correct: "jazyky",
      explain: "Příbuzné ke slovu JAZYK → tvrdé Y.",
    },
    {
      sentence: "V sobotu večer jsme vyrazili s rodinou do ___.",
      options: ["kina", "kyna"],
      correct: "kina",
      explain: "Slovo „kino“ je přejaté a píše se s měkkým I.",
    },
    {
      sentence: "V muzeu jsme se dozvěděli hodně o ___ našeho města.",
      options: ["historii", "hystorii"],
      correct: "historii",
      explain:
        "Slovo „historie“ je přejaté a píše se s měkkým I po H (nikoli Y).",
    },
  ],

  pantry: [
    // Sada 1
    {
      word: "jazykový",
      options: ["JAZYK", "BRZY", "NAZÝVAT", "🚫 Chyták (I/Í)"],
      correct: "JAZYK",
      explain: "„jazykový“ patří ke slovu JAZYK.",
    },
    {
      word: "brzký",
      options: ["BRZY", "JAZYK", "RUZYNĚ", "🚫 Chyták (I/Í)"],
      correct: "BRZY",
      explain: "„brzký“ patří ke slovu BRZY.",
    },
    {
      word: "zívat (únavou)",
      options: ["NAZÝVAT", "BRZY", "JAZYK", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „zívat“ (únavou) má měkké Í.",
    },
    {
      word: "vyzývat",
      options: ["NAZÝVAT", "JAZYK", "BRZY", "🚫 Chyták (I/Í)"],
      correct: "NAZÝVAT",
      explain: "„vyzývat“ patří ke slovu NAZÝVAT.",
    },
    {
      word: "zima",
      options: ["BRZY", "RUZYNĚ", "NAZÝVAT", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „zima“ má měkké I.",
    },
    {
      word: "ruzyňský",
      options: ["RUZYNĚ", "JAZYK", "BRZY", "🚫 Chyták (I/Í)"],
      correct: "RUZYNĚ",
      explain: "„ruzyňský“ patří ke slovu RUZYNĚ.",
    },
    // Sada 2
    {
      word: "ozývat se",
      options: ["NAZÝVAT", "JAZYK", "BRZY", "🚫 Chyták (I/Í)"],
      correct: "NAZÝVAT",
      explain: "„ozývat se“ patří ke slovu NAZÝVAT.",
    },
    {
      word: "cizí",
      options: ["JAZYK", "BRZY", "RUZYNĚ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „cizí“ má měkké I.",
    },
    {
      word: "jazýček",
      options: ["JAZYK", "NAZÝVAT", "BRZY", "🚫 Chyták (I/Í)"],
      correct: "JAZYK",
      explain: "„jazýček“ patří ke slovu JAZYK.",
    },
    {
      word: "zítra",
      options: ["BRZY", "NAZÝVAT", "RUZYNĚ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „zítra“ má měkké Í.",
    },
    {
      word: "cizojazyčný",
      options: ["JAZYK", "BRZY", "NAZÝVAT", "🚫 Chyták (I/Í)"],
      correct: "JAZYK",
      explain: "„cizojazyčný“ obsahuje kořen JAZYK.",
    },
    {
      word: "podzim",
      options: ["BRZY", "JAZYK", "RUZYNĚ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      explain: "Chyták! „podzim“ má měkké I.",
    },
  ],

  maze: [
    // Sada 1
    {
      good: "Čeština je náš mateřský jazyk.",
      bad: "Našemu psovi koukal z tlamy růžový jazik.",
      explain: "„jazyk“ je vyjmenované slovo po Z → tvrdé Y.",
    },
    {
      good: "Zítra musíme vstávat velmi brzy ráno.",
      bad: "V neděli jsme se vrátili domů brzi.",
      explain: "„brzy“ je vyjmenované slovo po Z → tvrdé Y.",
    },
    {
      good: "Ve škole jsme dnes psali krátký diktát.",
      bad: "Na konci hodiny nás čekal těžký dyktát.",
      explain:
        "Slovo „diktát“ je přejaté slovo a po tvrdé souhlásce D se v něm píše měkké I.",
    },
    {
      good: "Po dlouhém dni začal bratr zívat únavou.",
      bad: "V kině jsem se nudil a začal jsem zývat.",
      explain: "Chyták! „zívat“ (únavou) má měkké Í.",
    },
    {
      good: "Letadlo přistálo na letišti v Ruzyni.",
      bad: "Výletníci jeli autobusem přes Ruziny.",
      explain: "Správný tvar v 6. pádě je „v Ruzyni“.",
    },
    {
      good: "Na svačinu jsem si přinesl sladké zelené kiwi.",
      bad: "V obchodě měli krásné zralé kywi.",
      explain:
        "Slovo „kiwi“ je přejaté a po tvrdé souhlásce K se v něm píše měkké I.",
    },
    // Sada 2
    {
      good: "Z lesa se začalo ozývat soví houkání.",
      bad: "V dálce se začaly ozívat první hromy.",
      explain: "„ozývat se“ patří k NAZÝVAT → tvrdé Ý.",
    },
    {
      good: "Děti četly cizojazyčnou knížku o zvířatech.",
      bad: "Můj tát čte cizojazičné knihy.",
      explain: "„cizojazyčný“ je příbuzné ke slovu JAZYK → tvrdé Y.",
    },
    {
      good: "Cizinec se nás slušně zeptal na cestu.",
      bad: "V obchodě jsme potkali veselého cyzince.",
      explain: "Chyták! „cizinec“ má měkké I.",
    },
    {
      good: "Náš učitel má v hodinách jasný systém.",
      bad: "V knihovně zavedli nový sistém půjčování.",
      explain: "Slovo „systém“ je přejaté a po S se v něm píše tvrdé Y.",
    },
    {
      good: "Zítra ráno se všichni vydáme na výlet.",
      bad: "Zýtra budeme psát krátký diktát.",
      explain: "Chyták! „zítra“ má měkké Í.",
    },
    {
      good: "Na podzim padá ze stromů barevné listí.",
      bad: "Letošní podzym byl plný sluníčka.",
      explain: "Chyták! „podzim“ má měkké I.",
    },
  ],

  scroll: [
    // Sada 1
    {
      tokens: ["Ráno", "vstaneme", "velmi", "brzi."],
      errIdx: 3,
      fix: "brzy.",
      explain: "„brzy“ je vyjmenované slovo po Z.",
    },
    {
      tokens: ["Učím", "se", "český", "jazik."],
      errIdx: 3,
      fix: "jazyk.",
      explain: "„jazyk“ má tvrdé Y.",
    },
    {
      tokens: ["Tato", "vesnice", "se", "nazívá", "Lhota."],
      errIdx: 3,
      fix: "nazývá",
      explain: "„nazývat se“ má tvrdé Ý.",
    },
    {
      tokens: ["Začal", "jsem", "únavou", "zývat."],
      errIdx: 3,
      fix: "zívat.",
      explain: "Chyták! „zívat“ (únavou) má měkké Í.",
    },
    {
      tokens: ["Na", "horách", "je", "zymní", "počasí."],
      errIdx: 3,
      fix: "zimní",
      explain: "Chyták! „zima / zimní“ má měkké I.",
    },
    {
      tokens: ["Z", "lesa", "se", "ozívá", "zvuk."],
      errIdx: 3,
      fix: "ozývá",
      explain: "„ozývat se“ má tvrdé Ý.",
    },
    // Sada 2
    {
      tokens: ["Náš", "dědeček", "bydlí", "v", "Ruzini."],
      errIdx: 4,
      fix: "Ruzyni.",
      explain: "„Ruzyně“ je vyjmenované slovo po Z → tvrdé Y.",
    },
    {
      tokens: ["Na", "louce", "rostly", "čerstvé", "rybýzy."],
      errIdx: 4,
      fix: "rybízy.",
      explain: "Chyták! „rybíz“ není vyjmenované slovo → měkké Í.",
    },
    {
      tokens: ["Po", "cestě", "jel", "rychlý", "ciklista."],
      errIdx: 4,
      fix: "cyklista.",
      explain: "Slovo „cyklista“ je přejaté a po C se píše tvrdé Y.",
    },
    {
      tokens: ["Soused", "je", "z", "cyzí", "země."],
      errIdx: 3,
      fix: "cizí",
      explain: "Po měkké souhlásce C se píše měkké I.",
    },
    {
      tokens: ["V", "domě", "se", "rozléhalo", "zívání."],
      errIdx: 4,
      fix: "ozývání.",
      explain: "„ozývat se / ozývání“ je příbuzné k NAZÝVAT → tvrdé Ý.",
    },
    {
      tokens: ["V", "zymě", "nejíme", "zmrzlinu."],
      errIdx: 1,
      fix: "zimě",
      explain: "Zima není vyjmenované slovo.",
    },
    // Sada 3
    {
      tokens: ["V", "sobotu", "půjdeme", "do", "kyna."],
      errIdx: 4,
      fix: "kina.",
      explain: "Slovo „kino“ je přejaté a píše se s měkkým I.",
    },
    {
      tokens: ["Na", "noc", "si", "obléknu", "pižamo."],
      errIdx: 4,
      fix: "pyžamo.",
      explain: "Slovo „pyžamo“ je přejaté a po P má tvrdé Y.",
    },
    {
      tokens: ["Sestra", "chodí", "cvičit", "gimnastiku."],
      errIdx: 3,
      fix: "gymnastiku.",
      explain: "Slovo „gymnastika“ je přejaté a po G má tvrdé Y.",
    },
    {
      tokens: ["K", "svačině", "mám", "zelené", "kywi."],
      errIdx: 4,
      fix: "kiwi.",
      explain: "Slovo „kiwi“ je přejaté a po K má měkké I.",
    },
    {
      tokens: ["Ptáček", "u", "nás", "našel", "azil."],
      errIdx: 4,
      fix: "azyl.",
      explain: "Slovo „azyl“ je přejaté a po Z se píše tvrdé Y.",
    },
    {
      tokens: ["Ve", "škole", "máme", "hodinu", "fiziky."],
      errIdx: 4,
      fix: "fyziky.",
      explain: "Slovo „fyzika“ je přejaté a po F se píše tvrdé Y.",
    },
    // Sada 4
    {
      tokens: ["V", "zoo", "jsme", "viděli", "velkého", "tigra."],
      errIdx: 5,
      fix: "tygra.",
      explain: "Slovo „tygr“ je přejaté a po T se píše tvrdé Y.",
    },
    {
      tokens: ["Na", "výletě", "jsme", "navštívili", "starou", "piramidu."],
      errIdx: 5,
      fix: "pyramidu.",
      explain: "Slovo „pyramida“ je přejaté a po P se píše tvrdé Y.",
    },
    {
      tokens: ["Ve", "škole", "jsme", "měli", "nový", "sistém", "hodnocení."],
      errIdx: 5,
      fix: "systém",
      explain: "Slovo „systém“ je přejaté a po S se píše tvrdé Y.",
    },
    {
      tokens: ["Cestující", "ukázal", "revizorovi", "jýzdenku."],
      errIdx: 3,
      fix: "jízdenku.",
      explain: "„jízdenka“ není vyjmenované slovo po Z → měkké Í.",
    },
    {
      tokens: ["Pan", "ředitel", "nám", "předal", "vyzitku."],
      errIdx: 4,
      fix: "vizitku.",
      explain: "Slovo „vizitka“ je přejaté a píše se v něm měkké I.",
    },
    {
      tokens: ["Brankář", "měl", "v", "brance", "dobrou", "pozyci."],
      errIdx: 5,
      fix: "pozici.",
      explain: "Slovo „pozice“ je přejaté a píše se s měkkým I.",
    },
  ],

  vault: [
    // Sada 1
    {
      question: "Opak slova pozdě:",
      options: ["brzy", "brzi", "zívat"],
      correct: "brzy",
      explain: "„brzy“ je vyjmenované slovo po Z.",
    },
    {
      question: "Část těla v ústech, kterou mluvíme:",
      options: ["jazyk", "jazik", "podzim"],
      correct: "jazyk",
      explain: "„jazyk“ je vyjmenované slovo po Z.",
    },
    {
      question: "Jmenovat se nějak (jiným slovem):",
      options: ["nazývat se", "nazívat se", "zívat"],
      correct: "nazývat se",
      explain: "„nazývat se“ má tvrdé Ý.",
    },
    {
      question: "Městská část Prahy, kde je velké letiště:",
      options: ["Ruzyně", "Ruzině", "Zima"],
      correct: "Ruzyně",
      explain: "„Ruzyně“ je vyjmenované slovo po Z.",
    },
    {
      question: "Otevírat ústa, když se nám chce spát:",
      options: ["zívat", "zývat", "ozývat"],
      correct: "zívat",
      explain: "Chyták! „zívat“ má měkké Í.",
    },
    {
      question: "Roční období, kdy padá sníh:",
      options: ["zima", "zyma", "brzy"],
      correct: "zima",
      explain: "Chyták! „zima“ má měkké I.",
    },
    // Sada 2
    {
      question: "Dávat o sobě vědět hlasem nebo zvukem:",
      options: ["ozývat se", "ozívat se", "zívat"],
      correct: "ozývat se",
      explain: "„ozývat se“ je příbuzné ke slovu NAZÝVAT → tvrdé Ý.",
    },
    {
      question: "Kyselé červené nebo černé bobule z keře na zahradě:",
      options: ["rybíz", "rybýz", "azyl"],
      correct: "rybíz",
      explain: "Chyták! „rybíz“ není vyjmenované slovo → měkké Í.",
    },
    {
      question: "Doklad, který si koupíš před jízdou vlakem nebo autobusem:",
      options: ["jízdenka", "jýzdenka", "jazyk"],
      correct: "jízdenka",
      explain: "„jízdenka“ nepatří mezi vyjmenovaná slova po Z → měkké Í.",
    },
    {
      question: "Člověk, který nepochází z naší země (jiným slovem cizí):",
      options: ["cizinec", "cyzinec", "vizitka"],
      correct: "cizinec",
      explain: "Po měkké souhlásce C se píše měkké I.",
    },
    {
      question: "Pobízet někoho nebo vyzvat ho třeba k soutěži:",
      options: ["vyzývat", "vyzívat", "zívat"],
      correct: "vyzývat",
      explain: "„vyzývat“ je příbuzné ke slovu NAZÝVAT → tvrdé Ý.",
    },
    {
      question: "Zastaralé slovo pro malou světničku nebo místnost:",
      options: ["jizba", "jyzba", "jazyk"],
      correct: "jizba",
      explain: "„jizba“ není vyjmenované slovo po Z → měkké I.",
    },
    // Sada 3
    {
      question: "Oblečení, které si oblékáme na spaní:",
      options: ["pyžamo", "pižamo", "gymnastika"],
      correct: "pyžamo",
      explain: "Slovo „pyžamo“ je přejaté a po P se píše tvrdé Y.",
    },
    {
      question: "Místo, kam chodíme koukat na filmy na velkém plátně:",
      options: ["kino", "kyno", "kiwi"],
      correct: "kino",
      explain: "Slovo „kino“ je přejaté a píše se s měkkým I.",
    },
    {
      question: "Sportovní cvičení na žíněnkách, kruzích nebo kladině:",
      options: ["gymnastika", "gimnastika", "fyzika"],
      correct: "gymnastika",
      explain: "Slovo „gymnastika“ je přejaté a po G má tvrdé Y.",
    },
    {
      question: "Malý ovocný plod s hnědou slupkou a zelenou dužinou:",
      options: ["kiwi", "kywi", "kino"],
      correct: "kiwi",
      explain: "Slovo „kiwi“ je přejaté a po K má měkké I.",
    },
    {
      question: "Bezpečné útočiště (např. pro opuštěná zvířata):",
      options: ["azyl", "azil", "vizitka"],
      correct: "azyl",
      explain: "Slovo „azyl“ je přejaté a po Z se píše tvrdé Y.",
    },
  ],
};

const DISCIPLINE_META = {
  garden: {
    title: "1. Bylinková zahrada (i/y ve větách)",
    bg: "images/stanoviste-z1.jpg",
  },
  pantry: {
    title: "2. Zdeňkova spižírna (třídění slov)",
    bg: "images/stanoviste-z2.jpg",
  },
  maze: {
    title: "3. Zelené bludiště (správná věta)",
    bg: "images/stanoviste-z3.jpg",
  },
  scroll: {
    title: "4. Zdeňkův svitek (lovec chyb)",
    bg: "images/stanoviste-z4.jpg",
  },
  vault: {
    title: "5. Zaječí trezor (hádanky)",
    bg: "images/stanoviste-z5.jpg",
  },
  mix: {
    title: "🎲 Velký mix po Z (všech 5 stanovišť)",
    bg: "images/mapa-zahrady.jpg",
  },
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function showTrainerMenu() {
  document.getElementById("trainer-screen").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.add("hidden");
  document.getElementById("trainer-menu").classList.remove("hidden");
}

function buildTaskPool(discipline, setIdx) {
  const mapTyped = (type, list) => list.map((item) => ({ ...item, type }));

  if (discipline === "mix") {
    const all = [
      ...mapTyped("garden", BANK.garden),
      ...mapTyped("pantry", BANK.pantry),
      ...mapTyped("maze", BANK.maze),
      ...mapTyped("scroll", BANK.scroll),
      ...mapTyped("vault", BANK.vault),
    ];
    return shuffle(all).slice(0, 10);
  }

  const list = mapTyped(discipline, BANK[discipline] || []);
  const start = setIdx * 6;
  const slice = list.slice(start, start + 6);
  return shuffle(slice.length ? slice : list.slice(0, 6));
}

function renderSetSelector(discipline) {
  const el = document.getElementById("set-selector");
  if (!el) return;
  if (discipline === "mix") {
    el.innerHTML = "";
    return;
  }
  const totalSets = Math.ceil((BANK[discipline]?.length || 6) / 6);
  el.innerHTML = Array.from({ length: totalSets }, (_, i) => i)
    .map(
      (i) => `
      <button
        type="button"
        class="set-pill-btn ${trainerState.setIdx === i ? "active" : ""}"
        onclick="startDiscipline('${discipline}', ${i})"
      >
        Sada ${i + 1}
      </button>`,
    )
    .join("");
}

function startDiscipline(discipline, setIdx = 0) {
  trainerState.discipline = discipline;
  trainerState.setIdx = setIdx;
  trainerState.tasks = buildTaskPool(discipline, setIdx);
  trainerState.idx = 0;
  trainerState.correct = 0;
  trainerState.streak = 0;
  trainerState.bestStreak = 0;
  trainerState.answered = false;
  trainerState.mistakeDetails = [];
  trainerState.resultsSent = false;
  trainerState.sessionId = `trz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const meta = DISCIPLINE_META[discipline] || DISCIPLINE_META.garden;

  document.getElementById("trainer-menu").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.remove("hidden");
  document.getElementById("trainer-screen").classList.remove("hidden");

  const bgEl = document.getElementById("trainer-station-bg");
  if (bgEl) bgEl.style.backgroundImage = `url('${meta.bg}')`;

  document.getElementById("arena-title").textContent = meta.title;

  renderSetSelector(discipline);
  renderCurrentTask();

  if (GOOGLE_SHEET_URL) {
    const setLabel = discipline === "mix" ? "" : ` – Sada ${setIdx + 1}`;
    fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        event: "start_game",
        code: trainerState.classCode || "Volná hra",
        name: trainerState.playerName,
        modeLabel: `Trenažér po Z – ${meta.title}${setLabel}`,
      }),
    }).catch(() => {});
  }
  syncTrainerProgress(false);
}

function updateStatsBar() {
  const total = trainerState.tasks.length;
  const currentNum = Math.min(trainerState.idx + 1, total);
  document.getElementById("stat-progress").textContent =
    `Úkol ${currentNum} / ${total}`;
  document.getElementById("stat-correct").textContent =
    `✅ Správně: ${trainerState.correct}`;
  document.getElementById("stat-streak").textContent =
    `🔥 Série: ${trainerState.streak}`;
}

/* === SVG BLUDIŠTĚ PRO 3. STANOVIŠTĚ === */
function renderTrainerMazeSvg(cur, totalSteps) {
  const pathCoords = [
    [0, 1],
    [1, 1],
    [1, 2],
    [2, 2],
    [3, 2],
    [3, 1],
    [4, 1],
  ].slice(0, totalSteps + 1);
  const cols = 5,
    rows = 4,
    cell = 44,
    pad = 10;
  const w = cols * cell + pad * 2,
    h = rows * cell + pad * 2;
  const isPath = (c, r) => pathCoords.some(([pc, pr]) => pc === c && pr === r);
  const isVisited = (c, r) =>
    pathCoords.slice(0, cur + 1).some(([pc, pr]) => pc === c && pr === r);

  let cells = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * cell,
        y = pad + r * cell;
      if (!isPath(c, r)) {
        cells += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="7" fill="#14532d" stroke="#052e16" stroke-width="1.5" />
        <text x="${x + cell / 2}" y="${y + cell / 2 + 5}" text-anchor="middle" font-size="16">🌿</text>`;
      } else {
        const v = isVisited(c, r);
        cells += `<rect x="${x + 3}" y="${y + 3}" width="${cell - 6}" height="${cell - 6}" rx="8" fill="${v ? "#fef08a" : "#dcfce7"}" stroke="${v ? "#d97706" : "#22c55e"}" stroke-width="2" />`;
      }
    }
  }
  const cc = pathCoords[Math.min(cur, pathCoords.length - 1)];
  const gc = pathCoords[pathCoords.length - 1];
  return `<svg viewBox="0 0 ${w} ${h}" class="maze-svg-board">
    <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="14" fill="#166534" stroke="#f59e0b" stroke-width="3" />
    ${cells}
    <text x="${pad + gc[0] * cell + cell / 2}" y="${pad + gc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="18">🏁</text>
    <circle cx="${pad + cc[0] * cell + cell / 2}" cy="${pad + cc[1] * cell + cell / 2}" r="14" fill="#fff" stroke="#d97706" stroke-width="2.5" />
    <text x="${pad + cc[0] * cell + cell / 2}" y="${pad + cc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="16">🐰</text>
  </svg>`;
}

function renderCurrentTask() {
  trainerState.answered = false;
  updateStatsBar();

  document.getElementById("arena-feedback").classList.add("hidden");
  document.getElementById("arena-next-wrap").classList.add("hidden");

  const task = trainerState.tasks[trainerState.idx];
  const content = document.getElementById("arena-content");

  if (task.type === "garden") {
    content.innerHTML = `
      <div class="garden-arena-card">
        <div class="garden-badge">🌿 Bylinková zahrada · vyber správný květináč</div>
        <div class="garden-sentence">${task.sentence}</div>
      </div>
      <div class="garden-pots-row">
        ${task.options
          .map(
            (opt) => `
          <button class="garden-pot-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            <span class="garden-pot-word">${opt}</span>
            <span class="garden-pot-sub">Zasadit do záhonku</span>
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (task.type === "pantry") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="archery-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Kam patří toto slovo?</div>
        <div style="font-size: 1.7rem; color: #78350f;">🧺 ${task.word}</div>
      </div>
      <div class="trainer-options-grid">
        ${opts
          .map(
            (opt) => `
          <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            ${opt.startsWith("🚫") ? opt : "🧺 " + opt}
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (task.type === "maze") {
    const pair = shuffle([
      { text: task.good, ok: true },
      { text: task.bad, ok: false },
    ]);
    content.innerHTML = `
      <div class="maze-layout">
        ${renderTrainerMazeSvg(trainerState.idx, trainerState.tasks.length)}
        <div class="maze-controls-card">
          <div class="step-counter">Rozcestí ${trainerState.idx + 1} z ${trainerState.tasks.length}</div>
          <p class="maze-prompt">Která věta je napsaná pravopisně správně?</p>
          <div class="maze-signs-col">
            ${pair
              .map(
                (item) => `
              <button class="maze-sign-btn" data-ok="${item.ok}" onclick="handleSentenceChoice(this, ${item.ok})">
                🌿 ${item.text}
              </button>`,
              )
              .join("")}
          </div>
        </div>
      </div>`;
  } else if (task.type === "scroll") {
    content.innerHTML = `
      <div class="archery-sentence-card" style="margin-bottom: 14px;">
        <div class="step-counter">Klikni na 1 chybně napsané slovo ve větě</div>
      </div>
      <div class="book-page" style="text-align: center; font-size: 1.4rem;">
        ${task.tokens
          .map(
            (tok, i) => `
          <span class="book-word" id="spot-tok-${i}" onclick="handleSpotClick(${i})">${tok}</span>`,
          )
          .join(" ")}
      </div>`;
  } else if (task.type === "vault") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="vault-arena">
        <div class="vault-visual-wrap">
          <img
            src="images/trezor.png"
            alt="Pohádkový trezor"
            class="vault-hero-img"
            onerror="this.style.display='none'"
          />
          <div class="vault-card-overlay">
            <div class="step-counter">Hádanka zajíce Zdeňka</div>
            <p class="vault-riddle">🔐 ${task.question}</p>
            <div class="trainer-options-grid">
              ${opts
                .map(
                  (opt) => `
                <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
                  ${opt}
                </button>`,
                )
                .join("")}
            </div>
          </div>
        </div>
      </div>`;
  }
}

function finishTaskStep(isOk, explanation) {
  trainerState.answered = true;
  const fb = document.getElementById("arena-feedback");

  if (isOk) {
    trainerState.correct++;
    trainerState.streak++;
    if (trainerState.streak > trainerState.bestStreak)
      trainerState.bestStreak = trainerState.streak;
    playSuccess();
    fb.textContent = `✅ Správně! ${explanation}`;
    fb.className = "feedback-box ok";
  } else {
    trainerState.streak = 0;
    recordTrainerMistake(trainerState.tasks[trainerState.idx]);
    playError();
    fb.textContent = `❌ Tentokrát to nevyšlo. ${explanation}`;
    fb.className = "feedback-box err";
  }

  fb.classList.remove("hidden");
  updateStatsBar();
  document.getElementById("arena-next-wrap").classList.remove("hidden");
  syncTrainerProgress(false);
}

function handleChoice(btnEl, picked) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = picked === task.correct;

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.opt === task.correct) b.classList.add("ans-correct");
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleSentenceChoice(btnEl, isOk) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.ok === "true") b.classList.add("ans-correct");
    });
  }
  finishTaskStep(isOk, task.explain);
}

function handleSpotClick(clickedIdx) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = clickedIdx === task.errIdx;

  const rightEl = document.getElementById(`spot-tok-${task.errIdx}`);
  if (rightEl) {
    rightEl.classList.add("found-error");
    rightEl.textContent = task.fix;
  }
  if (!isOk) {
    const wrongEl = document.getElementById(`spot-tok-${clickedIdx}`);
    if (wrongEl) wrongEl.classList.add("book-word-wrong");
  }
  finishTaskStep(isOk, task.explain);
}

function nextTrainerTask() {
  trainerState.idx++;
  if (trainerState.idx >= trainerState.tasks.length) {
    showTrainerSummary();
  } else {
    renderCurrentTask();
  }
}

function updateStarsBar() {
  const keys = ["garden", "pantry", "maze", "scroll", "vault"];
  let earned = 0;
  keys.forEach((key) => {
    const el = document.getElementById(`star-${key}`);
    if (!el) return;
    if (trainerState.completed[key]) {
      earned++;
      el.textContent = "⭐";
      el.classList.add("unlocked");
    } else {
      el.textContent = "☆";
      el.classList.remove("unlocked");
    }
  });
  return earned;
}

function showTrainerSummary() {
  const total = trainerState.tasks.length;
  const pct = Math.round((trainerState.correct / total) * 100);
  document.getElementById("arena-feedback").classList.add("hidden");
  document.getElementById("arena-next-wrap").classList.add("hidden");

  let earnedNewStar = false;
  if (pct >= 60 && trainerState.discipline !== "mix") {
    if (!trainerState.completed[trainerState.discipline]) earnedNewStar = true;
    trainerState.completed[trainerState.discipline] = true;
    const pin = document.getElementById(`tpin-${trainerState.discipline}`);
    if (pin) {
      pin.classList.add("done");
      pin.querySelector(".pin-check")?.classList.remove("hidden");
    }
  }

  if (!trainerState.resultsSent) {
    trainerState.resultsSent = true;
    syncTrainerProgress(true);
  }

  const totalStars = updateStarsBar();
  const totalSets = Math.ceil((BANK[trainerState.discipline]?.length || 6) / 6);
  const nextSet = (trainerState.setIdx + 1) % totalSets;

  let medal = "🌟";
  let msg = "Skvělá práce! Vyjmenovaná slova po Z máš v malíčku!";
  if (pct < 60) {
    medal = "🌿";
    msg =
      "Dobrý začátek! Získej alespoň 60 %, ať se ti rozsvítí zlatá hvězdička ⭐.";
  } else if (totalStars === 5) {
    medal = "🏆";
    msg =
      "NEUVĚŘITELNÉ! Nasbíral jsi všech 5 zlatých hvězdiček ze všech stanovišť!";
  } else if (earnedNewStar) {
    medal = "⭐";
    msg = `Paráda! Získáváš zlatou hvězdičku za toto stanoviště (máš už ${totalStars} z 5)!`;
  } else if (pct < 90) {
    medal = "🏅";
    msg = "Moc pěkný výsledek! Zkus další sadu, ať to máš bez jediné chyby.";
  }

  playSuccess();

  document.getElementById("arena-content").innerHTML = `
    <div style="text-align: center; padding: 16px 8px;">
      <div style="font-size: 3.4rem; margin-bottom: 8px;">${medal}</div>
      <h2>${totalStars === 5 ? "Mistr vyjmenovaných slov po Z!" : "Trénink dokončen!"}</h2>
      <p class="intro-story" style="margin: 10px 0 16px;">${msg}</p>
      <div class="score-pills" style="justify-content: center; margin-bottom: 20px;">
        <span class="pill-stat ok">✅ Úspěšnost: ${trainerState.correct} / ${total} (${pct} %)</span>
        <span class="pill-stat">🔥 Nejdelší série: ${trainerState.bestStreak}</span>
        <span class="pill-stat">⭐ Hvězdičky: ${totalStars} / 5</span>
      </div>
      <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
        ${
          trainerState.discipline !== "mix"
            ? `<button class="btn-primary" onclick="startDiscipline('${trainerState.discipline}', ${nextSet})">➡ Další sada (Sada ${nextSet + 1})</button>`
            : ""
        }
        <button class="btn-wood" onclick="startDiscipline('${trainerState.discipline}', ${trainerState.setIdx})">
          🔄 Zkusit znovu
        </button>
        <button class="btn-wood" onclick="showTrainerMenu()">
          🗺️ Zpět na mapu trenažéru
        </button>
      </div>
    </div>`;
}

/* === NAČTENÍ JMÉNA Z PŘIHLÁŠENÍ === */
window.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("zajic_v_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.playerName) {
        trainerState.playerName = parsed.playerName;
        trainerState.classCode = parsed.classCode || "";
      }
    } catch (_) {}
  }

  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = trainerState.classCode
      ? `${trainerState.playerName} (${trainerState.classCode})`
      : trainerState.playerName;
  }
});
