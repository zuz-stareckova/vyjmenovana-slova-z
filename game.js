/* ==========================================================================
   POHÁDKOVÁ VÝPRAVA ZAJÍCE ZDEŇKA – Vyjmenovaná slova po Z a cizí slova
   Hlavní hra (4. třída) + připravené přepínání na lehčí verzi (3. třída)
   + průběžné ukládání výsledků do Google Sheets podle sessionId
   ========================================================================== */

const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbzMKhoRrG9LMfGHhvWz3QQT9Jxn4JF23OxQ7LYpBRuRMNpo7KoTQTJRhBLgZnupBc3u/exec";
const stationCodes = { 1: "4", 2: "8", 3: "2", 4: "6", 5: "1" };
const FINAL_CODE = "48261";

const state = {
  playerName: "Poutník",
  classCode: "",
  mode: "standard", // 'standard' | 'easy'
  completed: { 1: false, 2: false, 3: false, 4: false, 5: false },
  currentStation: 0,
  currentHint:
    "Klikni na některé z 5 míst na mapě údolí. Za každý splněný úkol získáš číslici kódu ke kouzelné truhle!",
  hasAttemptedCurrent: false,
  soundOn: false,
  startTime: null,
  mistakes: 0,
  mistakesByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  mistakeDetails: [],
  hintsUsed: 0,
  hintsByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  sessionId: "",
};

function getModeLabel(mode) {
  return mode === "easy" ? "3. třída (Lehčí) - Z" : "4. třída (Plná) - Z";
}

/* === POČÍTADLO === */
function loadTotalPlays() {
  if (!GOOGLE_SHEET_URL) return;
  fetch(`${GOOGLE_SHEET_URL}?action=stats`)
    .then((r) => r.json())
    .then((data) => {
      const el = document.getElementById("hub-total-plays");
      if (el && data && data.ok) {
        el.textContent = `🐇 Celkem výprav: ${data.totalPlays}`;
      }
    })
    .catch(() => {});
}

function trackGamePlay(modeName) {
  const storageKey = "zajic_z_play_count";
  const currentCount = Number(localStorage.getItem(storageKey) || "0") + 1;
  localStorage.setItem(storageKey, String(currentCount));

  if (!GOOGLE_SHEET_URL) return;
  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      event: "start_game",
      date: new Date().toISOString(),
      name: state.playerName,
      code: state.classCode,
      modeLabel: getModeLabel(modeName),
    }),
  }).catch(() => {});
}

/* === PRŮBĚŽNÉ I FINÁLNÍ ULOŽENÍ VÝSLEDKŮ === */
function syncGameProgress(isFinished = false) {
  if (!GOOGLE_SHEET_URL || !state.sessionId) return;

  const doneCount = Object.values(state.completed).filter(Boolean).length;
  const parts = [];
  for (let i = 1; i <= 5; i++) {
    if (state.hintsByStation[i] > 0)
      parts.push(`S${i}:${state.hintsByStation[i]}×`);
  }

  const timeText = isFinished
    ? getElapsedFormatted()
    : `Rozehráno (${doneCount}/5) • ${getElapsedFormatted()}`;

  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      sessionId: state.sessionId,
      code: state.classCode || "Volná hra",
      name: state.playerName,
      timeFormatted: timeText,
      totalMistakes: state.mistakes,
      mistakesByStation: state.mistakesByStation,
      mistakeDetails: state.mistakeDetails.length
        ? state.mistakeDetails.join(" | ")
        : "Bez chyb",
      hintsSummary:
        state.hintsUsed > 0
          ? `${state.hintsUsed}× (${parts.join(", ")})`
          : "0×",
      modeLabel: getModeLabel(state.mode),
    }),
  }).catch(() => {});
}

function getElapsedFormatted() {
  if (!state.startTime) return "0:00";
  const totalSec = Math.max(
    0,
    Math.floor((Date.now() - state.startTime) / 1000),
  );
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/* === ZVUKY === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTone(freq, type = "sine", duration = 0.18) {
  if (!state.soundOn) return;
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
  playTone(523.25, "triangle", 0.14);
  setTimeout(() => playTone(659.25, "triangle", 0.14), 120);
  setTimeout(() => playTone(783.99, "triangle", 0.25), 240);
}
function playError() {
  playTone(190, "sawtooth", 0.25);
}
function toggleSound() {
  state.soundOn = !state.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = state.soundOn ? "🔊" : "🔇";
}

function recordMistake(stationId, stationName, detail) {
  state.mistakes++;
  if (stationId >= 1 && stationId <= 5) {
    state.mistakesByStation[stationId] =
      (state.mistakesByStation[stationId] || 0) + 1;
  }
  const entry = `${stationName}: ${detail}`;
  if (!state.mistakeDetails.includes(entry)) state.mistakeDetails.push(entry);
  syncGameProgress(false);
}

/* === PŘIHLÁŠENÍ KÓDEM (PŘIPRAVENO NA E-SHOP) === */
async function verifyCodeAndOpenHub() {
  const nameInput = document.getElementById("player-name").value.trim();
  const codeInput = document
    .getElementById("class-code")
    .value.trim()
    .toUpperCase();
  const errEl = document.getElementById("login-error");

  if (!codeInput) {
    if (errEl) {
      errEl.textContent =
        "Zadej prosím přístupový kód od paní učitelky nebo z e-mailu.";
      errEl.classList.remove("hidden");
    }
    return;
  }

  if (errEl) {
    errEl.textContent = "Ověřuji kouzelný kód...";
    errEl.classList.remove("hidden");
  }

  try {
    const res = await fetch(
      `${GOOGLE_SHEET_URL}?action=check&code=${encodeURIComponent(codeInput)}`,
    );
    const data = await res.json();

    if (!data.valid) {
      if (errEl) {
        errEl.textContent =
          data.message || "Neplatný přístupový kód. Zkontroluj překlepy.";
        errEl.classList.remove("hidden");
      }
      return;
    }

    if (errEl) errEl.classList.add("hidden");
    state.playerName = nameInput || data.name || "Poutník";
    state.classCode = codeInput;

    sessionStorage.setItem(
      "zajic_z_auth",
      JSON.stringify({
        playerName: state.playerName,
        classCode: state.classCode,
      }),
    );

    openHubScreen();
  } catch (err) {
    if (errEl) {
      errEl.textContent =
        "Nepodařilo se spojit se serverem pro ověření kódu. Zkus to prosím znovu.";
      errEl.classList.remove("hidden");
    }
  }
}

function openHubScreen() {
  document.getElementById("screen-login").classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("guide-widget")?.classList.add("hidden");
  document.getElementById("hub-floating-btn")?.classList.add("hidden");

  const hubBadge = document.getElementById("hub-user-badge");
  if (hubBadge)
    hubBadge.textContent = `🐇 ${state.playerName} • Kód: ${state.classCode}`;

  document.getElementById("screen-hub").classList.remove("hidden");
  loadTotalPlays();
}

function logoutToLogin() {
  sessionStorage.removeItem("zajic_z_auth");
  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("screen-login").classList.remove("hidden");
}

function resetGameProgress() {
  state.completed = { 1: false, 2: false, 3: false, 4: false, 5: false };
  state.currentStation = 0;
  state.startTime = Date.now();
  state.mistakes = 0;
  state.mistakesByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  state.mistakeDetails = [];
  state.hintsUsed = 0;
  state.hintsByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  state.sessionId = `hra_z_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    if (pin) {
      pin.classList.remove("done");
      pin.querySelector(".pin-check")?.classList.add("hidden");
    }
    const digitEl = document.getElementById(`digit-${i}`);
    if (digitEl) {
      digitEl.textContent = "?";
      digitEl.classList.remove("unlocked");
    }
  }
  const chestPin = document.getElementById("pin-chest");
  if (chestPin) {
    chestPin.classList.add("locked");
    chestPin.classList.remove("ready");
  }
}

function launchEscapeGame(mode = "standard") {
  state.mode = mode;
  resetGameProgress();
  trackGamePlay(mode);
  syncGameProgress(false);

  const badge = document.getElementById("player-badge");
  if (badge)
    badge.textContent = `${state.playerName} (${mode === "easy" ? "3. tř." : "4. tř."})`;
  const soundBtn = document.getElementById("btn-sound");
  if (soundBtn) soundBtn.textContent = state.soundOn ? "🔊" : "🔇";

  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("top-bar").classList.remove("hidden");
  document.getElementById("hub-floating-btn")?.classList.remove("hidden");

  showMap();
  playSuccess();
}

function confirmLeaveGame() {
  document.getElementById("modal-leave-game")?.classList.remove("hidden");
}
function closeLeaveModal() {
  document.getElementById("modal-leave-game")?.classList.add("hidden");
}
function goToHubNow() {
  closeLeaveModal();
  resetGameProgress();
  openHubScreen();
}

/* === MAPA A STANOVIŠTĚ === */
function showMap() {
  state.currentStation = 0;
  state.hasAttemptedCurrent = true;
  state.currentHint =
    "Klikni na některé z 5 míst na mapě údolí. Za každý splněný úkol se ti nahoře odemkne jedna číslice kódu ke kouzelné truhle!";
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("screen-map").classList.remove("hidden");
  document.getElementById("guide-widget")?.classList.remove("hidden");
  document.getElementById("guide-bubble")?.classList.add("hidden");
  document.getElementById("btn-back-map")?.classList.add("invisible-slot");

  let count = 0;
  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    const digitEl = document.getElementById(`digit-${i}`);
    if (state.completed[i]) {
      count++;
      if (pin) {
        pin.classList.add("done");
        pin.querySelector(".pin-check")?.classList.remove("hidden");
      }
      if (digitEl) {
        digitEl.textContent = stationCodes[i];
        digitEl.classList.add("unlocked");
      }
    }
  }

  const chestPin = document.getElementById("pin-chest");
  const chestLabel = document.getElementById("chest-label");
  if (count === 5) {
    chestPin?.classList.remove("locked");
    chestPin?.classList.add("ready");
    if (chestLabel) chestLabel.textContent = "🔓 Odemknout truhlu! (5/5)";
    state.currentHint =
      "Výborně! Máš všech 5 číslic kódu (4-8-2-6-1). Klikni na kouzelnou truhlu na kopci a odemkni ji!";
  } else {
    if (chestLabel) chestLabel.textContent = `🔒 Kouzelná truhla (${count}/5)`;
  }
}

function completeStation(id) {
  state.completed[id] = true;
  const digitEl = document.getElementById(`digit-${id}`);
  if (digitEl) {
    digitEl.textContent = stationCodes[id];
    digitEl.classList.add("unlocked");
  }
  playSuccess();
  syncGameProgress(false);

  const box = document.getElementById("station-feedback");
  if (!box) return;
  box.innerHTML = `
    <div>🎉 Skvělá práce! Získal jsi číslici <strong>${stationCodes[id]}</strong> do kódu ke kouzelné truhle!</div>
    <button class="btn-primary" style="margin-top: 10px;" onclick="showMap()">Zpět na mapu údolí 🌿</button>
  `;
  box.className = "feedback-box ok";
  box.classList.remove("hidden");
}

function showFeedback(text, isOk) {
  const box = document.getElementById("station-feedback");
  if (!box) return;

  if (isOk) {
    box.textContent = text;
    box.className = "feedback-box ok";
  } else {
    box.innerHTML = `
      <div class="feedback-err-wrap">
        <img
          src="images/skritek-zmatek.png"
          alt="Skřítek Zmatek"
          class="goblin-err-img"
          onerror="this.style.display='none'"
        />
        <span>${text}</span>
      </div>
    `;
    box.className = "feedback-box err";
  }
  box.classList.remove("hidden");
}

const stationConfigs = {
  1: {
    title: "1. Bylinková zahrada",
    desc: "Spoj každé slovo po Z (nebo cizí slovo) vlevo s jeho správným významem vpravo!",
  },
  2: {
    title: "2. Zdeňkova spižírna",
    desc: "Roztřiď zásoby do správných košů! Chytáky s měkkým I/Í odlož bokem.",
  },
  3: {
    title: "3. Zelené bludiště",
    desc: "Najdi cestu ven ze zahrady! Vyber vždy pravopisně správnou větu.",
  },
  4: {
    title: "4. Zdeňkův svitek",
    desc: "Najdi všechny pravopisné chyby na starém svitku, klikni na ně a zkontroluj je!",
  },
  5: {
    title: "5. Zaječí trezor (Tajná šifra)",
    desc: "Vyřeš hádanku a slož do trezoru správné slovo po Z nebo cizí slovo!",
  },
};

function openStation(id) {
  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) {
    if (id === 2) guideWidget.classList.add("hidden");
    else guideWidget.classList.remove("hidden");
  }
  document.getElementById("guide-bubble")?.classList.add("hidden");
  document.getElementById("btn-back-map")?.classList.remove("invisible-slot");

  state.currentStation = id;
  state.hasAttemptedCurrent = false;
  const cfg = stationConfigs[id];
  if (!cfg) return;

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");
  document.getElementById("station-title").textContent = cfg.title;
  document.getElementById("station-desc").textContent = cfg.desc;
  document.getElementById("station-bg").style.backgroundImage =
    `url('images/stanoviste-z${id}.jpg')`;

  const body = document.getElementById("station-body");
  body.innerHTML = "";
  if (id === 1) renderWordMatcher(body);
  if (id === 2) renderPantry(body);
  if (id === 3) renderForestMaze(body);
  if (id === 4) renderScroll(body);
  if (id === 5) renderVaultCipher(body);
}

/* === 1. NOVÁ MINIHRA: BYLINKOVÁ ZAHRADA (SPOJOVÁNÍ SLOV S VÝZNAMY) === */
function renderWordMatcher(container) {
  const standardRounds = [
    {
      title: "1. část: Vyjmenovaná slova po Z a jejich významy",
      hint: "Přemýšlej, co jednotlivá slova znamenají. Brzy = za chvíli, nazývat = dávat jméno.",
      pairs: [
        { id: "brzy", word: "brzy", meaning: "za krátkou dobu, zanedlouho" },
        { id: "jazyk", word: "jazyk", meaning: "orgán v ústech nebo řeč" },
        {
          id: "nazyvat",
          word: "nazývat se",
          meaning: "mít jméno, jmenovat se",
        },
        {
          id: "ruzyne",
          word: "Ruzyně",
          meaning: "známá část Prahy s letištěm",
        },
        { id: "gymnazium", word: "gymnázium", meaning: "škola vyššího stupně" },
      ],
    },
    {
      title: "2. část: Cizí slova s tvrdým Y po Z",
      hint: "V běžných cizích slovech se často píše tvrdé Y po Z: fyzika, azyl, pozice, vizitka (pozor: vizitka má I!).",
      pairs: [
        {
          id: "fyzika",
          word: "fyzika",
          meaning: "věda o přírodních zákonech a pohybu",
        },
        {
          id: "azyl",
          word: "azyl",
          meaning: "bezpečné útočiště před nebezpečím",
        },
        {
          id: "pozice",
          word: "pozice",
          meaning: "poloha nebo postavení v prostoru",
        },
        {
          id: "vizitka",
          word: "vizitka (pozor na I!)",
          meaning: "malá kartička se jménem a kontaktem",
        },
        {
          id: "enzym",
          word: "enzym",
          meaning: "látka, která pomáhá s trávením v těle",
        },
      ],
    },
  ];

  const easyRounds = [
    {
      title: "Lehčí verze: Základní slova po Z",
      hint: "Klikni nejdříve na slovo vlevo a pak na jeho vysvětlení vpravo.",
      pairs: [
        { id: "brzy", word: "brzy", meaning: "za krátkou dobu, zanedlouho" },
        { id: "jazyk", word: "jazyk", meaning: "orgán v ústech nebo řeč" },
        {
          id: "nazyvat",
          word: "nazývat se",
          meaning: "mít jméno, jmenovat se",
        },
        { id: "gymnazium", word: "gymnázium", meaning: "škola vyššího stupně" },
        { id: "ruzyne", word: "Ruzyně", meaning: "část Prahy, kde je letiště" },
      ],
    },
  ];

  const rounds = state.mode === "easy" ? easyRounds : standardRounds;
  let rIdx = 0;
  let selectedWordId = null;
  let matchedIds = new Set();
  let shuffledMeanings = [];

  function initRound() {
    selectedWordId = null;
    matchedIds = new Set();
    shuffledMeanings = [...rounds[rIdx].pairs].sort(() => Math.random() - 0.5);
    state.currentHint = rounds[rIdx].hint;
    state.hasAttemptedCurrent = false;
  }

  function draw() {
    const r = rounds[rIdx];
    container.innerHTML = `
      <div class="match-arena">
        <div style="text-align:center;">
          <span class="step-counter">Kolo ${rIdx + 1}/${rounds.length} • ${r.title} • Spojeno: ${matchedIds.size}/${r.pairs.length}</span>
        </div>
        <div class="match-columns">
          <div class="match-col">
            <div class="match-col-title">📖 Slovo</div>
            ${r.pairs
              .map(
                (p) => `
              <button
                class="match-btn ${matchedIds.has(p.id) ? "matched" : selectedWordId === p.id ? "selected" : ""}"
                ${matchedIds.has(p.id) ? "disabled" : ""}
                onclick="window._matchPickWord('${p.id}')"
              >${p.word}</button>`,
              )
              .join("")}
          </div>
          <div class="match-col">
            <div class="match-col-title">💡 Význam</div>
            ${shuffledMeanings
              .map(
                (p) => `
              <button
                class="match-btn ${matchedIds.has(p.id) ? "matched" : ""}"
                ${matchedIds.has(p.id) ? "disabled" : ""}
                onclick="window._matchPickMeaning('${p.id}')"
              >${p.meaning}</button>`,
              )
              .join("")}
          </div>
        </div>
      </div>`;
  }

  window._matchPickWord = (id) => {
    if (matchedIds.has(id)) return;
    selectedWordId = selectedWordId === id ? null : id;
    draw();
  };

  window._matchPickMeaning = (id) => {
    if (!selectedWordId || matchedIds.has(id)) {
      showFeedback("Nejdříve vyber slovo v levém sloupci!", false);
      return;
    }
    if (selectedWordId === id) {
      matchedIds.add(id);
      selectedWordId = null;
      playSuccess();
      const r = rounds[rIdx];
      if (matchedIds.size === r.pairs.length) {
        if (rIdx + 1 < rounds.length) {
          showFeedback(
            "Skvělá práce! Jdeme na druhou část s cizími slovy!",
            true,
          );
          setTimeout(() => {
            rIdx++;
            initRound();
            document
              .getElementById("station-feedback")
              ?.classList.add("hidden");
            draw();
          }, 1100);
        } else {
          draw();
          completeStation(1);
        }
      } else {
        showFeedback("✅ Správná dvojice!", true);
        draw();
      }
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(
        1,
        "1. Bylinková zahrada",
        `chybně spojené slovo s významem`,
      );
      playError();
      selectedWordId = null;
      showFeedback("Tahle dvojice k sobě nepatří. Zkus to znovu!", false);
      draw();
    }
  };

  initRound();
  draw();
}

/* === 2. ZDEŇKOVA SPIŽÍRNA (TŘÍDĚNÍ DO KOŠŮ + CHYTÁKY) === */
function renderPantry(container) {
  const easyRounds = [
    {
      title: "Lehčí verze: 4 koše + chytáky",
      chests: [
        { id: "BRZY", title: "1. BRZY", items: [] },
        { id: "JAZYK", title: "2. JAZYK", items: [] },
        { id: "NAZYVAT", title: "3. NAZÝVAT", items: [] },
        { id: "RUZYNE", title: "4. RUZYNĚ", items: [] },
        { id: "CIZI", title: "5. CIZÍ (s Y)", items: [] },
      ],
      words: [
        { text: "brzký", target: "BRZY" },
        { text: "jazykový", target: "JAZYK" },
        { text: "jazýček", target: "JAZYK" },
        { text: "nazývat se", target: "NAZYVAT" },
        { text: "ozývat se", target: "NAZYVAT" },
        { text: "ruzyňský", target: "RUZYNE" },
        { text: "azyl", target: "CIZI" },
        { text: "zima", target: "TRAP" },
        { text: "zip", target: "TRAP" },
      ],
    },
  ];
  const standardRounds = [
    {
      title: "Roztřiď vyjmenovaná slova po Z, cizí slova s Y a chytáky s I/Í",
      chests: [
        { id: "BRZY", title: "1. BRZY", items: [] },
        { id: "JAZYK", title: "2. JAZYK", items: [] },
        { id: "NAZYVAT", title: "3. NAZÝVAT SE", items: [] },
        { id: "RUZYNE", title: "4. RUZYNĚ", items: [] },
        { id: "CIZI", title: "5. CIZÍ S Y", items: [] },
      ],
      words: [
        { text: "brzký", target: "BRZY" },
        { text: "brzičko", target: "BRZY" },
        { text: "jazykový", target: "JAZYK" },
        { text: "jazýček", target: "JAZYK" },
        { text: "cizojazyčný", target: "JAZYK" },
        { text: "ozývat se", target: "NAZYVAT" },
        { text: "vyzývat", target: "NAZYVAT" },
        { text: "ruzyňský", target: "RUZYNE" },
        { text: "azyl", target: "CIZI" },
        { text: "enzym", target: "CIZI" },
        { text: "zima", target: "TRAP" },
        { text: "podzim", target: "TRAP" },
        { text: "zívání", target: "TRAP" },
        { text: "vizitka", target: "TRAP" },
      ],
    },
  ];
  const rounds = state.mode === "easy" ? easyRounds : standardRounds;
  rounds.forEach((r) => r.words.sort(() => Math.random() - 0.5));

  let roundIdx = 0,
    trapItems = [],
    selectedWordIdx = null;

  function handlePlace(wordIdx, targetId) {
    const r = rounds[roundIdx];
    const word = r.words[wordIdx];
    if (!word || word.done) return;

    if (word.target === targetId) {
      word.done = true;
      selectedWordIdx = null;
      if (targetId === "TRAP") trapItems.push(word.text);
      else r.chests.find((c) => c.id === targetId)?.items.push(word.text);
      playSuccess();

      if (r.words.every((w) => w.done)) {
        roundIdx++;
        if (roundIdx < rounds.length) {
          trapItems = [];
          draw();
          showFeedback("Skvěle! Další kolo třídění.", true);
        } else {
          container.innerHTML = `<div class="match-arena" style="text-align:center;font-size:1.25rem;font-weight:800;">Výborně! Roztřídil jsi všechny zásoby ve Zdeňkově spižírně!</div>`;
          completeStation(2);
        }
      } else {
        draw();
        showFeedback(
          `✅ Správně! Kartička „${word.text}“ je na svém místě.`,
          true,
        );
      }
    } else {
      recordMistake(
        2,
        "2. Zdeňkova spižírna",
        `slovo „${word.text}“ nepatří do zvoleného koše`,
      );
      playError();
      showFeedback(
        word.target === "TRAP"
          ? `❌ Chyták! „${word.text}“ se píše s měkkým I/Í – dej ho bokem!`
          : `❌ Slovo „${word.text}“ do tohoto koše nepatří.`,
        false,
      );
    }
  }

  function draw() {
    const r = rounds[roundIdx];
    const remaining = r.words.filter((w) => !w.done).length;
    container.innerHTML = `
      <div style="text-align:center; margin-bottom:8px;">
        <span class="step-counter">${r.title} • Zbývá: ${remaining}</span>
      </div>
      <div class="drag-words-pool">
        ${r.words.map((w, i) => (w.done ? "" : `<div class="drag-card ${selectedWordIdx === i ? "selected-card" : ""}" draggable="true" data-i="${i}">🥕 ${w.text}</div>`)).join("")}
      </div>
      <div class="five-chests-row">
        ${r.chests.map((c) => `<div class="chest-dropzone chest-mini" data-target="${c.id}"><div class="chest-emoji-icon">🧺</div><h4>${c.title}</h4><div class="chest-items">${c.items.map((t) => `<span class="sorted-badge">${t}</span>`).join("")}</div></div>`).join("")}
      </div>
      <div class="chest-dropzone trap-zone" data-target="TRAP">
        <div class="trap-header">🚫 <strong>Chytáky (slova s měkkým I / Í)</strong> – odlož sem</div>
        <div class="chest-items">${trapItems.map((t) => `<span class="trap-badge">${t}</span>`).join("")}</div>
      </div>`;

    container.querySelectorAll(".drag-card").forEach((card) => {
      const idx = Number(card.dataset.i);
      card.addEventListener("click", () => {
        selectedWordIdx = selectedWordIdx === idx ? null : idx;
        draw();
      });
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", String(idx));
      });
    });

    container.querySelectorAll(".chest-dropzone").forEach((zone) => {
      zone.addEventListener("click", () => {
        if (selectedWordIdx !== null)
          handlePlace(selectedWordIdx, zone.dataset.target);
      });
      zone.addEventListener("dragover", (e) => {
        e.preventDefault();
        zone.classList.add("drag-over");
      });
      zone.addEventListener("dragleave", () =>
        zone.classList.remove("drag-over"),
      );
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("drag-over");
        handlePlace(
          Number(e.dataTransfer.getData("text/plain")),
          zone.dataset.target,
        );
      });
    });
  }
  draw();
}

/* === 3. ZELENÉ BLUDIŠTĚ (15 KROKŮ – VYJMENOVANÁ SLOVA PO Z + CIZÍ SLOVA) === */
function renderForestMaze(container) {
  const fullPathCoords = [
    [0, 1],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 3],
    [2, 4],
    [3, 4],
    [4, 4],
    [4, 3],
    [4, 2],
    [5, 2],
    [6, 2],
    [6, 3],
    [7, 3],
    [8, 3],
    [9, 3],
  ];

  const allSteps = [
    {
      prompt: "1. Kudy vede cesta? Vyber správnou větu:",
      good: {
        label: "Už brzy začnou jarní prázdniny.",
        hint: "„brzy“ je vyjmenované slovo po Z → tvrdé Y.",
      },
      bad: { label: "Už brzi přijde jaro.", hint: "Chyba! „brzy“ má tvrdé Y." },
    },
    {
      prompt: "2. Která věta je bez chyby?",
      good: {
        label: "Angličtina je cizí jazyk.",
        hint: "„jazyk“ je vyjmenované slovo po Z → tvrdé Y.",
      },
      bad: {
        label: "Králík vyplázl růžový jazik.",
        hint: "Chyba! „jazyk“ má tvrdé Y.",
      },
    },
    {
      prompt: "3. Který rozcestník je správně?",
      good: {
        label: "Náš kocour se nazývá Mourek.",
        hint: "„nazývat se“ je vyjmenované slovo po Z → tvrdé Ý.",
      },
      bad: {
        label: "Tato květina se nazívá růže.",
        hint: "Chyba! „nazývat se“ má tvrdé Ý.",
      },
    },
    {
      prompt: "4. Dávej pozor na Ruzyni!",
      good: {
        label: "Letadlo přistálo na letišti v Ruzyni.",
        hint: "„Ruzyně“ je vyjmenované slovo po Z → tvrdé Y.",
      },
      bad: {
        label: "Cesta vede kolem Ruzině.",
        hint: "Chyba! „Ruzyně“ má tvrdé Y.",
      },
    },
    {
      prompt: "5. Pokračuj správným směrem:",
      good: {
        label: "V zimě musíme nosit teplou čepici.",
        hint: "„zima“ není vyjmenované slovo → měkké I.",
      },
      bad: {
        label: "Letos byla mrazivá zyma.",
        hint: "Chyba! „zima“ má měkké I.",
      },
    },
    {
      prompt: "6. Která věta je napsaná správně?",
      good: {
        label: "Z dálky se ozýval veselý zpěv ptáků.",
        hint: "„ozývat se“ je příbuzné k „nazývat se“ → tvrdé Ý.",
      },
      bad: {
        label: "Z lesa se ozívalo soví houkání.",
        hint: "Chyba! „ozývat se“ má tvrdé Ý.",
      },
    },
    {
      prompt: "7. Kterou cestou vyjdeme z bludiště?",
      good: {
        label: "Podzim je plný barevného listí.",
        hint: "„podzim“ není vyjmenované slovo → měkké I.",
      },
      bad: {
        label: "Na podzym padají žaludy.",
        hint: "Chyba! „podzim“ má měkké I.",
      },
    },
    {
      prompt: "8. Drž se správné stezky (cizí slova):",
      good: {
        label: "Opuštěná koťata našla bezpečný azyl.",
        hint: "Cizí slovo „azyl“ se píše s tvrdým Y.",
      },
      bad: {
        label: "Pejsek dostal nový azil.",
        hint: "Chyba! Cizí slovo „azyl“ má tvrdé Y.",
      },
    },
    {
      prompt: "9. Která věta má správný pravopis?",
      good: {
        label: "Maminka si na bundě rozbila zip.",
        hint: "„zip“ má měkké I.",
      },
      bad: {
        label: "Zapni si zyp až ke krku.",
        hint: "Chyba! „zip“ má měkké I.",
      },
    },
    {
      prompt: "10. Pozor na cizí slovo!",
      good: {
        label: "Tatínek má v peněžence papírovou vizitku.",
        hint: "„vizitka“ se píše s měkkým I.",
      },
      bad: {
        label: "Dal mi svou vyzítku.",
        hint: "Chyba! „vizitka“ má měkké I.",
      },
    },
    {
      prompt: "11. Která věta je v pořádku?",
      good: {
        label: "Ve škole se učíme cizí jazyky.",
        hint: "„jazyky“ jsou příbuzné k „jazyk“ → tvrdé Y.",
      },
      bad: {
        label: "Můj bratr studuje cizí jaziky.",
        hint: "Chyba! „jazyk“ má tvrdé Y.",
      },
    },
    {
      prompt: "12. Kterou větou pokračuješ?",
      good: {
        label: "U stolu jsem začal nahlas zívat únavou.",
        hint: "„zívat“ není vyjmenované slovo → měkké Í.",
      },
      bad: {
        label: "Když se nudím, začnu zývat.",
        hint: "Chyba! „zívat“ má měkké Í.",
      },
    },
    {
      prompt: "13. Chyták na cizí slovo!",
      good: {
        label: "Zajíček si hlídal svou nejlepší pozici.",
        hint: "Cizí slovo „pozice“ se píše s měkkým I.",
      },
      bad: {
        label: "Hráč zaujal výhodnou pozyci.",
        hint: "Chyba! „pozice“ má měkké I.",
      },
    },
    {
      prompt: "14. Předposlední rozcestí:",
      good: {
        label: "Po prázdninách se brzičko uvidíme.",
        hint: "„brzičko“ je od „brzy“, ale před -č- píšeme I (výjimka!).",
      },
      bad: {
        label: "Uvidíme se už brzyčko.",
        hint: "Pozor! Výjimka: „brzičko“ se píše s měkkým I.",
      },
    },
    {
      prompt: "15. Závěrečný krok z bludiště!",
      good: {
        label: "Zajíc Zdeněk má rád výzvy.",
        hint: "Slovo „výzva“ (nazývat/vyzývat) má tvrdé Ý.",
      },
      bad: {
        label: "Přijal těžkou vísvu.",
        hint: "Chyba! „výzva“ má tvrdé Ý.",
      },
    },
  ];

  const isEasy = state.mode === "easy";
  const steps = isEasy ? allSteps.slice(0, 10) : allSteps;
  const pathCoords = fullPathCoords.slice(0, steps.length + 1);
  let stepIdx = 0,
    swapOrder = false,
    locked = false;

  function renderSvgMaze(cur) {
    const cols = 10,
      rows = 6,
      cell = 38,
      pad = 10;
    const w = cols * cell + pad * 2,
      h = rows * cell + pad * 2;
    const isPath = (c, r) =>
      pathCoords.some(([pc, pr]) => pc === c && pr === r);
    const isVisited = (c, r) =>
      pathCoords.slice(0, cur + 1).some(([pc, pr]) => pc === c && pr === r);
    let cells = "";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * cell,
          y = pad + r * cell;
        if (!isPath(c, r)) {
          cells += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="7" fill="#14532d" stroke="#052e16" stroke-width="1.5" />
          <text x="${x + cell / 2}" y="${y + cell / 2 + 5}" text-anchor="middle" font-size="14">🌿</text>`;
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
      <text x="${pad + gc[0] * cell + cell / 2}" y="${pad + gc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="16">🏁</text>
      <circle cx="${pad + cc[0] * cell + cell / 2}" cy="${pad + cc[1] * cell + cell / 2}" r="13" fill="#fff" stroke="#d97706" stroke-width="2.5" />
      <text x="${pad + cc[0] * cell + cell / 2}" y="${pad + cc[1] * cell + cell / 2 + 5}" text-anchor="middle" font-size="15">🐇</text>
    </svg>`;
  }

  function choose(isGood, btnEl) {
    if (locked) return;
    locked = true;
    const s = steps[stepIdx];

    if (btnEl) {
      if (isGood) {
        btnEl.style.background =
          "linear-gradient(180deg, #86efac 0%, #22c55e 100%)";
        btnEl.style.borderColor = "#14532d";
        btnEl.style.color = "#052e16";
        btnEl.innerHTML = `✅ ${s.good.label}`;
      } else {
        btnEl.style.background =
          "linear-gradient(180deg, #fca5a5 0%, #ef4444 100%)";
        btnEl.style.borderColor = "#7f1d1d";
        btnEl.style.color = "#ffffff";
        btnEl.innerHTML = `❌ ${s.bad.label}`;
      }
    }

    if (isGood) {
      showFeedback(`✅ Správně! ${s.good.hint}`, true);
      playSuccess();
      setTimeout(() => {
        stepIdx++;
        swapOrder = Math.random() > 0.5;
        locked = false;
        document.getElementById("station-feedback")?.classList.add("hidden");
        if (stepIdx >= steps.length) {
          container.innerHTML = `<div class="maze-layout">${renderSvgMaze(steps.length)}<div class="maze-controls-card"><div class="step-counter">Hotovo!</div><p class="maze-prompt">🐇 Zajíc Zdeněk našel cestu ze Zeleného bludiště!</p></div></div>`;
          completeStation(3);
        } else {
          draw();
        }
      }, 1200);
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(3, "3. Zelené bludiště", s.bad.hint);
      playError();
      const wentBack = stepIdx > 0;
      showFeedback(
        wentBack
          ? `❌ ${s.bad.hint} Zajíc se vrací o krok zpět!`
          : `❌ ${s.bad.hint}`,
        false,
      );
      setTimeout(() => {
        if (stepIdx > 0) stepIdx--;
        locked = false;
        draw();
      }, 1200);
    }
  }

  function draw() {
    const s = steps[stepIdx];
    state.currentHint = s.good.hint;
    state.hasAttemptedCurrent = false;
    const b1 = `<button class="maze-sign-btn" onclick="window._mazePick(true, this)">🌿 ${s.good.label}</button>`;
    const b2 = `<button class="maze-sign-btn" onclick="window._mazePick(false, this)">🌿 ${s.bad.label}</button>`;
    container.innerHTML = `<div class="maze-layout">${renderSvgMaze(stepIdx)}<div class="maze-controls-card"><div class="step-counter">Rozcestí ${stepIdx + 1} z ${steps.length}</div><p class="maze-prompt">${s.prompt}</p><div class="maze-signs-col">${swapOrder ? b2 + b1 : b1 + b2}</div></div></div>`;
  }
  window._mazePick = choose;
  draw();
}

/* === 4. ZDEŇKŮV SVITEK (HLEDÁNÍ CHYB) === */
function renderScroll(container) {
  const standardScrolls = [
    {
      title: "1. svitek: Výlet na letiště",
      hint: "Pozor na „brzy“, „jazyk“, „nazývat“, „Ruzyně“ a „zima“. Najdi 5 chyb!",
      tokens: [
        { t: "Když", err: false },
        { t: "přišla", err: false },
        { t: "zyma,", err: true, fix: "zima," },
        { t: "vydali", err: false },
        { t: "jsme", err: false },
        { t: "se", err: false },
        { t: "brzi", err: true, fix: "brzy" },
        { t: "ráno", err: false },
        { t: "na", err: false },
        { t: "letiště", err: false },
        { t: "v", err: false },
        { t: "Ruzini.", err: true, fix: "Ruzyni." },
        { t: "Děti", err: false },
        { t: "si", err: false },
        { t: "tam", err: false },
        { t: "zkoušely", err: false },
        { t: "cizí", err: false },
        { t: "jazik.", err: true, fix: "jazyk." },
        { t: "Největší", err: false },
        { t: "letadlo", err: false },
        { t: "se", err: false },
        { t: "nazívalo", err: true, fix: "nazývalo" },
        { t: "Obláček.", err: false },
      ],
    },
    {
      title: "2. svitek: Cizí slova v knihovně",
      hint: "Pozor na cizí slova „azyl“, „pozice“, „vizitka“, „fyzika“ a slovo „ozývat“. Najdi 5 chyb!",
      tokens: [
        { t: "V", err: false },
        { t: "knihovně", err: false },
        { t: "se", err: false },
        { t: "ozívalo", err: true, fix: "ozývalo" },
        { t: "tiché", err: false },
        { t: "šepotání.", err: false },
        { t: "Zajíček", err: false },
        { t: "si", err: false },
        { t: "četl", err: false },
        { t: "knihu", err: false },
        { t: "o", err: false },
        { t: "fizice", err: true, fix: "fyzice" },
        { t: "a", err: false },
        { t: "hledal", err: false },
        { t: "svou", err: false },
        { t: "pozyci", err: true, fix: "pozici" },
        { t: "na", err: false },
        { t: "mapě.", err: false },
        { t: "Na", err: false },
        { t: "stole", err: false },
        { t: "ležel", err: false },
        { t: "lístek", err: false },
        { t: "jako", err: false },
        { t: "vyzitka", err: true, fix: "vizitka" },
        { t: "a", err: false },
        { t: "nápis:", err: false },
        { t: "„Bezpečný", err: false },
        { t: "azil", err: true, fix: "azyl" },
        { t: "pro", err: false },
        { t: "všechny", err: false },
        { t: "čtenáře.“", err: false },
      ],
    },
  ];

  const easyScrolls = [standardScrolls[0]];
  const scrolls = state.mode === "easy" ? easyScrolls : standardScrolls;
  let sIdx = 0,
    selected = new Set(),
    evaluated = false;

  function draw() {
    const cur = scrolls[sIdx];
    const errCount = cur.tokens.filter((t) => t.err).length;
    state.currentHint = cur.hint;
    const allOk =
      evaluated &&
      [...selected].every((i) => cur.tokens[i].err) &&
      selected.size === errCount;
    const html = cur.tokens
      .map((tok, i) => {
        const sel = selected.has(i);
        let cls = "book-word",
          txt = tok.t;
        if (!evaluated && sel) cls += " book-word-selected";
        else if (evaluated && sel && tok.err) {
          cls += " found-error";
          txt = tok.fix;
        } else if (evaluated && sel && !tok.err) cls += " book-word-wrong";
        return `<span class="${cls}" onclick="window._scrollToggle(${i})">${txt}</span>`;
      })
      .join(" ");

    let btn = !evaluated
      ? `<button class="btn-primary" onclick="window._scrollCheck()">📜 Zkontrolovat (${selected.size}/${errCount})</button>`
      : allOk && sIdx < scrolls.length - 1
        ? `<button class="btn-primary" onclick="window._scrollNext()">Další svitek (${sIdx + 2}/${scrolls.length}) ➡</button>`
        : !allOk
          ? `<button class="btn-primary" onclick="window._scrollRetry()">🔄 Zkusit znovu</button>`
          : "";

    container.innerHTML = `<div style="text-align:center;margin-bottom:10px;"><span class="step-counter">${cur.title} (${sIdx + 1}/${scrolls.length}) • Označeno: ${selected.size}/${errCount}</span></div><div class="book-page">${html}</div><div style="text-align:center;margin-top:12px;">${btn}</div>`;
  }

  window._scrollToggle = (i) => {
    if (evaluated) return;
    const errCount = scrolls[sIdx].tokens.filter((t) => t.err).length;
    if (selected.has(i)) selected.delete(i);
    else if (selected.size < errCount) selected.add(i);
    draw();
  };
  window._scrollCheck = () => {
    const cur = scrolls[sIdx];
    const errCount = cur.tokens.filter((t) => t.err).length;
    if (selected.size < errCount) {
      showFeedback(
        `Označil jsi jen ${selected.size} z ${errCount} slov.`,
        false,
      );
      return;
    }
    evaluated = true;
    const ok = [...selected].filter((i) => cur.tokens[i].err).length;
    if (ok === errCount) {
      playSuccess();
      draw();
      if (sIdx < scrolls.length - 1)
        showFeedback("Výborně! Všechny chyby opraveny!", true);
      else completeStation(4);
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(
        4,
        "4. Zdeňkův svitek",
        `v „${cur.title}“ nenalezeny všechny chyby`,
      );
      playError();
      draw();
      showFeedback(`Našel jsi ${ok} z ${errCount} chyb. Zkus to znovu!`, false);
    }
  };
  window._scrollRetry = () => {
    selected.clear();
    evaluated = false;
    draw();
  };
  window._scrollNext = () => {
    sIdx++;
    selected.clear();
    evaluated = false;
    draw();
  };
  draw();
}

/* === 5. ZAJEČÍ TREZOR (SKLÁDÁNÍ SLOVA Z PÍSMENEK) === */
function renderVaultCipher(container) {
  const allLocks = [
    {
      riddle: "Za krátkou dobu, zanedlouho:",
      answer: "BRZY",
      extra: ["I", "Í"],
      hint: "Vyjmenované slovo BRZY má tvrdé Y.",
    },
    {
      riddle: "Orgán v ústech nebo řeč, kterou mluvíme:",
      answer: "JAZYK",
      extra: ["I", "Í"],
      hint: "Vyjmenované slovo JAZYK má tvrdé Y.",
    },
    {
      riddle: "Městská část Prahy, kde stojí známé letiště:",
      answer: "RUZYNĚ",
      extra: ["I", "Í"],
      hint: "Vyjmenované slovo RUZYNĚ má tvrdé Y.",
    },
    {
      riddle: "Bezpečné útočiště (cizí slovo):",
      answer: "AZYL",
      extra: ["I", "Í"],
      hint: "Cizí slovo AZYL se píše s tvrdým Y.",
    },
    {
      riddle: "Roční období, kdy sněží a mrzne:",
      answer: "ZIMA",
      extra: ["Y", "Ý"],
      hint: "ZIMA není vyjmenované slovo → měkké I.",
    },
    {
      riddle: "Pobídka k nějakému odvážnému činu nebo úkolu:",
      answer: "VÝZVA",
      extra: ["I", "Í"],
      hint: "Slovo VÝZVA má tvrdé Ý (od vyzývat).",
    },
  ];

  const locks = state.mode === "easy" ? allLocks.slice(0, 4) : allLocks;
  let idx = 0,
    pool = [],
    chosen = [];

  function initLock() {
    const l = locks[idx];
    const chars = [...l.answer.split(""), ...(l.extra || [])];
    for (let i = chars.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    pool = chars.map((ch, i) => ({ id: i, ch, used: false }));
    chosen = [];
    state.currentHint = l.hint;
    state.hasAttemptedCurrent = false;
  }

  function draw() {
    const l = locks[idx];
    const slots = [];
    for (let i = 0; i < l.answer.length; i++) {
      const letter = chosen[i];
      slots.push(
        letter
          ? `<button class="vault-slot filled" onclick="window._vaultRemove(${i})" title="Klikni pro odebrání">${letter.ch}</button>`
          : `<span class="vault-slot empty">_</span>`,
      );
    }

    const tiles = pool
      .map(
        (item) => `
          <button
            class="vault-tile ${item.used ? "used" : ""}"
            ${item.used ? "disabled" : ""}
            onclick="window._vaultAdd(${item.id})"
          >${item.ch}</button>`,
      )
      .join("");

    container.innerHTML = `
      <div class="vault-arena">
        <div class="vault-visual-wrap">
          <img src="images/trezor.png" alt="Pohádkový trezor" class="vault-hero-img" onerror="this.style.display='none'" />
          <div class="vault-card-overlay">
            <div class="step-counter">Zámek ${idx + 1} z ${locks.length}</div>
            <p class="vault-riddle">🔐 ${l.riddle}</p>
            <div class="vault-slots-row">${slots.join("")}</div>
            <div class="vault-pool-row">${tiles}</div>
            <div class="vault-actions">
              <button class="btn-wood btn-small" onclick="window._vaultClear()" ${chosen.length === 0 ? "disabled" : ""}>🧹 Smazat vše</button>
              <button class="btn-primary" onclick="window._vaultCheck()" ${chosen.length < l.answer.length ? "disabled" : ""}>Odemknout zámek 🔓</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  window._vaultAdd = (poolId) => {
    const l = locks[idx];
    if (chosen.length >= l.answer.length) return;
    const item = pool.find((p) => p.id === poolId);
    if (!item || item.used) return;
    item.used = true;
    chosen.push(item);
    draw();
  };

  window._vaultRemove = (chosenIdx) => {
    const [removed] = chosen.splice(chosenIdx, 1);
    if (removed) removed.used = false;
    draw();
  };

  window._vaultClear = () => {
    pool.forEach((p) => (p.used = false));
    chosen = [];
    draw();
  };

  window._vaultCheck = () => {
    const l = locks[idx];
    const val = chosen.map((c) => c.ch).join("");
    if (val === l.answer) {
      playSuccess();
      showFeedback(
        `✅ Zámek cvakl! Správné slovo je „${l.answer}“. ${l.hint}`,
        true,
      );
      idx++;
      if (idx >= locks.length) {
        container.innerHTML = `<div class="vault-arena"><div class="vault-card"><div class="step-counter">Hotovo!</div><p class="vault-riddle">🎉 Všechny zámky Zaječího trezoru jsou otevřené!</p></div></div>`;
        completeStation(5);
      } else {
        setTimeout(() => {
          document.getElementById("station-feedback")?.classList.add("hidden");
          initLock();
          draw();
        }, 1100);
      }
    } else {
      state.hasAttemptedCurrent = true;
      recordMistake(
        5,
        "5. Zaječí trezor",
        `složeno „${val}“ místo „${l.answer}“`,
      );
      playError();
      showFeedback(
        `Zámek nepovolil! „${val}“ není správně. Klikni na písmenka nahoře a oprav je.`,
        false,
      );
    }
  };

  initLock();
  draw();
}

/* === TRUHLA A ODESLÁNÍ VÝSLEDKŮ === */
function openChestModal() {
  document.getElementById("chest-error")?.classList.add("hidden");
  const input = document.getElementById("final-code-input");
  if (input) {
    input.value = "";
    setTimeout(() => input.focus(), 100);
  }
  document.getElementById("modal-chest")?.classList.remove("hidden");
}
function closeChestModal() {
  document.getElementById("modal-chest")?.classList.add("hidden");
}
function checkChestCode() {
  if (document.getElementById("final-code-input").value.trim() === FINAL_CODE) {
    closeChestModal();
    showVictory();
  } else {
    state.mistakes++;
    syncGameProgress(false);
    playError();
    document.getElementById("chest-error")?.classList.remove("hidden");
  }
}

function showVictory() {
  document.getElementById("guide-widget")?.classList.add("hidden");
  document.getElementById("hub-floating-btn")?.classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("screen-victory").classList.remove("hidden");
  document.getElementById("diploma-name").textContent = state.playerName;
  document.getElementById("diploma-stats").textContent =
    state.mistakes === 0
      ? `🌟 Perfektní výprava bez jediné chyby! (Čas: ${getElapsedFormatted()}, nápovědy: ${state.hintsUsed}×)`
      : `Čas: ${getElapsedFormatted()} • Opravených zádrhelů: ${state.mistakes} • Nápovědy: ${state.hintsUsed}×`;
  playSuccess();
  syncGameProgress(true);
}

function toggleGuideHint() {
  const bubble = document.getElementById("guide-bubble");
  const hintEl = document.getElementById("guide-hint");
  if (!bubble) return;
  const isOpening = bubble.classList.contains("hidden");
  if (hintEl) {
    if (state.currentStation > 0 && !state.hasAttemptedCurrent) {
      hintEl.textContent =
        "Nejdřív to zkus sám, poutníku! Když se ti to nepovede, rád ti poradím.";
    } else if (state.currentHint) {
      hintEl.textContent = state.currentHint;
      if (isOpening && state.currentStation >= 1 && state.currentStation <= 5) {
        state.hintsUsed++;
        state.hintsByStation[state.currentStation] =
          (state.hintsByStation[state.currentStation] || 0) + 1;
        syncGameProgress(false);
      }
    }
  }
  bubble.classList.toggle("hidden");
}

window.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("zajic_z_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed?.classCode) {
        state.playerName = parsed.playerName || "Poutník";
        state.classCode = parsed.classCode;
        openHubScreen();
      }
    } catch (_) {}
  }
  document.getElementById("class-code")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") verifyCodeAndOpenHub();
  });
});
