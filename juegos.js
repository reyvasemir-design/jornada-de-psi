(() => {
  "use strict";

  const GAMES_STORAGE_KEY = "jornada_psi_games_v1";
  const POMO_STORAGE_KEY = "jornada_psi_pomodoro_v1";

  const POMO_MODE_LABELS = {
    work: "Enfoque",
    shortBreak: "Descanso corto",
    longBreak: "Descanso largo",
  };

  function trackEvent(eventName, eventData) {
    if (window.umami && typeof window.umami.track === "function") {
      try {
        window.umami.track(eventName, eventData);
      } catch {}
    }
  }

  function showToast(msg) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    toast.classList.add("is-visible");
    window.clearTimeout(toast._hideTimer);
    toast._hideTimer = window.setTimeout(() => {
      toast.classList.remove("is-visible");
      toast.hidden = true;
    }, 3200);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function createSvgIcon(paths, size = 28) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    paths.forEach((def) => {
      const shape = document.createElementNS(svgNS, def.tag);
      Object.entries(def.attrs).forEach(([k, v]) => shape.setAttribute(k, String(v)));
      svg.appendChild(shape);
    });
    return svg;
  }

  function formatMMSS(totalSec) {
    const safe = Math.max(0, Math.round(totalSec));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /* ---------------- MOBILE NAV ---------------- */
  const menuToggle = document.querySelector(".menu-toggle");
  const mobileMenu = document.getElementById("mobile-menu");
  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener("click", () => {
      const expanded = menuToggle.getAttribute("aria-expanded") === "true";
      menuToggle.setAttribute("aria-expanded", String(!expanded));
      mobileMenu.hidden = expanded;
    });
    mobileMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        menuToggle.setAttribute("aria-expanded", "false");
        mobileMenu.hidden = true;
      });
    });
  }

  /* ---------------- RECORDS STORAGE ---------------- */
  function loadRecords() {
    const defaults = {
      totalRounds: 0,
      stroopBest: 0,
      corsiBest: 0,
      nbackBest: 0,
      schulteBestSec: null,
      soundEnabled: true,
    };
    try {
      const raw = localStorage.getItem(GAMES_STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        totalRounds: Math.max(0, Number(parsed.totalRounds) || 0),
        stroopBest: Math.max(0, Number(parsed.stroopBest) || 0),
        corsiBest: Math.max(0, Number(parsed.corsiBest) || 0),
        nbackBest: Math.max(0, Number(parsed.nbackBest) || 0),
        schulteBestSec:
          typeof parsed.schulteBestSec === "number" && parsed.schulteBestSec > 0
            ? parsed.schulteBestSec
            : null,
        soundEnabled: parsed.soundEnabled !== false,
      };
    } catch {
      return defaults;
    }
  }

  const records = loadRecords();

  function saveRecords() {
    try {
      localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(records));
    } catch {}
  }

  function renderStatsBar() {
    const roundsEl = document.getElementById("stat-total-rounds");
    const stroopEl = document.getElementById("stat-best-stroop");
    const corsiEl = document.getElementById("stat-best-corsi");
    const nbackEl = document.getElementById("stat-best-nback");
    const schulteEl = document.getElementById("stat-best-schulte");

    if (roundsEl) roundsEl.textContent = String(records.totalRounds);
    if (stroopEl) stroopEl.textContent = `${records.stroopBest} pts`;
    if (corsiEl) corsiEl.textContent = `${records.corsiBest} pasos`;
    if (nbackEl) nbackEl.textContent = `${records.nbackBest}%`;
    if (schulteEl) {
      schulteEl.textContent =
        records.schulteBestSec !== null ? `${records.schulteBestSec.toFixed(1)} s` : "—";
    }
  }

  /* ---------------- WEB AUDIO ENGINE ---------------- */
  let audioCtx = null;

  function ensureAudioCtx() {
    if (!records.soundEnabled) return null;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, durationSec = 0.12, type = "sine", volume = 0.08, delaySec = 0) {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {}
  }

  const PENTATONIC = [
    261.63, 293.66, 329.63, 392.0,
    440.0, 523.25, 587.33, 659.25,
    783.99, 880.0, 523.25, 587.33,
    659.25, 783.99, 880.0, 1046.5,
  ];

  function playCellTone(index) {
    const freq = PENTATONIC[index % PENTATONIC.length];
    playTone(freq, 0.24, "sine", 0.085, 0);
  }

  function playCorrectSound() {
    playTone(523.25, 0.09, "sine", 0.075, 0);
    playTone(659.25, 0.14, "sine", 0.075, 0.07);
  }

  function playErrorSound() {
    playTone(215, 0.14, "triangle", 0.065, 0);
    playTone(170, 0.18, "triangle", 0.055, 0.09);
  }

  function playLevelUpSound() {
    playTone(523.25, 0.1, "sine", 0.08, 0);
    playTone(659.25, 0.1, "sine", 0.08, 0.08);
    playTone(783.99, 0.2, "sine", 0.09, 0.16);
  }

  function playFinishSound() {
    playTone(523.25, 0.12, "sine", 0.085, 0);
    playTone(659.25, 0.12, "sine", 0.085, 0.1);
    playTone(783.99, 0.12, "sine", 0.085, 0.2);
    playTone(1046.5, 0.34, "sine", 0.095, 0.3);
  }

  function playPomoAlertSound() {
    playTone(659.25, 0.28, "sine", 0.1, 0);
    playTone(880.0, 0.42, "sine", 0.1, 0.22);
    playTone(659.25, 0.28, "sine", 0.08, 0.72);
    playTone(880.0, 0.48, "sine", 0.08, 0.94);
  }

  const soundToggleBtn = document.getElementById("games-sound-toggle");
  function syncSoundToggleUI() {
    if (!soundToggleBtn) return;
    soundToggleBtn.setAttribute("aria-pressed", String(records.soundEnabled));
    soundToggleBtn.textContent = records.soundEnabled
      ? "Sonido: Activado"
      : "Sonido: Silenciado";
  }

  if (soundToggleBtn) {
    syncSoundToggleUI();
    soundToggleBtn.addEventListener("click", () => {
      records.soundEnabled = !records.soundEnabled;
      saveRecords();
      syncSoundToggleUI();
      if (records.soundEnabled) playCorrectSound();
    });
  }

  /* ---------------- POMODORO LIVE SYNC BAR ---------------- */
  const pomoBarEl = document.getElementById("games-pomo-bar");
  const pomoDotEl = document.getElementById("games-pomo-dot");
  const pomoPillEl = document.getElementById("games-pomo-pill");
  const pomoNoteEl = document.getElementById("games-pomo-note");
  const quickBreakBtn = document.getElementById("games-quick-break-btn");

  let lastAlertedEndTime = 0;

  function readPomoStorage() {
    try {
      const raw = localStorage.getItem(POMO_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function writePomoStorage(patch) {
    try {
      const current = readPomoStorage() || {
        work: 25,
        shortBreak: 5,
        longBreak: 15,
        soundType: "bell",
        autoStart: false,
        task: "",
        completedToday: 0,
        date: new Date().toISOString().slice(0, 10),
      };
      const next = Object.assign({}, current, patch);
      localStorage.setItem(POMO_STORAGE_KEY, JSON.stringify(next));
      return next;
    } catch {
      return null;
    }
  }

  function refreshPomoSyncUI() {
    if (!pomoPillEl || !pomoNoteEl || !quickBreakBtn || !pomoBarEl) return;
    const data = readPomoStorage();
    const shortBreakMin = data && Number(data.shortBreak) > 0 ? Number(data.shortBreak) : 5;
    const mode = data && data.mode ? data.mode : "shortBreak";
    const modeLabel = POMO_MODE_LABELS[mode] || "Descanso";

    pomoBarEl.classList.remove("is-running", "is-finished");

    if (data && data.isRunning && data.endTime) {
      const secsLeft = Math.ceil((data.endTime - Date.now()) / 1000);
      if (secsLeft <= 0) {
        if (lastAlertedEndTime !== data.endTime) {
          lastAlertedEndTime = data.endTime;
          writePomoStorage({ isRunning: false, remainingSec: 0, endTime: null });
          playPomoAlertSound();
          showToast("¡Tiempo de break completado! Volvé al enfoque cuando quieras.");
        }
        pomoBarEl.classList.add("is-finished");
        pomoPillEl.textContent = "¡Break terminado! 00:00";
        pomoNoteEl.textContent = "Finalizá tu partida actual y retomá tu próximo bloque de estudio.";
        quickBreakBtn.textContent = `Nuevo break (${shortBreakMin}:00)`;
        quickBreakBtn.dataset.action = "start-break";
        return;
      }

      pomoBarEl.classList.add("is-running");
      pomoPillEl.textContent = `${modeLabel} en curso · ${formatMMSS(secsLeft)}`;
      pomoNoteEl.textContent =
        mode === "work"
          ? "Tenés un bloque de enfoque corriendo en el temporizador."
          : "Pausa activa sincronizada con tu Pomodoro. Avisaremos al terminar.";
      quickBreakBtn.textContent = "Pausar temporizador";
      quickBreakBtn.dataset.action = "pause";
      return;
    }

    if (data && typeof data.remainingSec === "number" && data.remainingSec > 0 && data.mode) {
      pomoPillEl.textContent = `${modeLabel} en pausa · ${formatMMSS(data.remainingSec)}`;
      pomoNoteEl.textContent = "Podés iniciar un descanso rápido desde acá o volver al Pomodoro.";
      quickBreakBtn.textContent = mode === "work" ? `Iniciar break (${shortBreakMin}:00)` : "Reanudar break";
      quickBreakBtn.dataset.action = mode === "work" ? "start-break" : "resume";
      return;
    }

    pomoPillEl.textContent = `Descanso recomendado: ${shortBreakMin} min`;
    pomoNoteEl.textContent = "Iniciá un temporizador rápido aquí o vinculalo desde la pestaña principal.";
    quickBreakBtn.textContent = `Iniciar break (${shortBreakMin}:00)`;
    quickBreakBtn.dataset.action = "start-break";
  }

  if (quickBreakBtn) {
    quickBreakBtn.addEventListener("click", () => {
      ensureAudioCtx();
      const action = quickBreakBtn.dataset.action || "start-break";
      const data = readPomoStorage();
      const shortBreakMin = data && Number(data.shortBreak) > 0 ? Number(data.shortBreak) : 5;

      if (action === "pause" && data && data.endTime) {
        const left = Math.max(1, Math.ceil((data.endTime - Date.now()) / 1000));
        writePomoStorage({ isRunning: false, remainingSec: left, endTime: null });
        showToast("Temporizador pausado.");
      } else if (action === "resume" && data && data.remainingSec > 0) {
        writePomoStorage({
          isRunning: true,
          endTime: Date.now() + data.remainingSec * 1000,
        });
        showToast("Descanso reanudado.");
      } else {
        const secs = shortBreakMin * 60;
        writePomoStorage({
          mode: "shortBreak",
          isRunning: true,
          remainingSec: secs,
          endTime: Date.now() + secs * 1000,
        });
        showToast(`Break de ${shortBreakMin} minutos iniciado.`);
        trackEvent("minijuegos-quick-break", { minutos: shortBreakMin });
      }
      refreshPomoSyncUI();
    });
  }

  window.addEventListener("storage", (e) => {
    if (e.key === POMO_STORAGE_KEY) refreshPomoSyncUI();
  });
  refreshPomoSyncUI();
  window.setInterval(refreshPomoSyncUI, 500);

  /* ---------------- ARENA SHELL REFS ---------------- */
  const arenaTitleEl = document.getElementById("arena-title");
  const arenaSubtitleEl = document.getElementById("arena-subtitle");
  const arenaModeGroupEl = document.getElementById("arena-mode-group");
  const arenaStartBtn = document.getElementById("arena-start-btn");
  const arenaResetBtn = document.getElementById("arena-reset-btn");
  const arenaHudEl = document.getElementById("arena-hud");
  const arenaStatusEl = document.getElementById("arena-status");
  const arenaBoardEl = document.getElementById("arena-board");
  const arenaScienceTextEl = document.getElementById("arena-science-text");
  const selectorCards = Array.from(document.querySelectorAll(".game-select-card"));

  let activeGameCleanup = null;
  let activeGameKeyHandler = null;
  let currentGameId = "stroop";

  function clearArenaLifecycle() {
    if (typeof activeGameCleanup === "function") {
      try {
        activeGameCleanup();
      } catch {}
    }
    activeGameCleanup = null;
    if (activeGameKeyHandler) {
      document.removeEventListener("keydown", activeGameKeyHandler);
      activeGameKeyHandler = null;
    }
    arenaStartBtn.onclick = null;
    arenaResetBtn.onclick = null;
    arenaModeGroupEl.replaceChildren();
    arenaHudEl.replaceChildren();
    arenaBoardEl.replaceChildren();
    arenaStatusEl.className = "arena-status-banner";
  }

  function setStatus(text, tone = "") {
    arenaStatusEl.textContent = text;
    arenaStatusEl.className = "arena-status-banner";
    if (tone) arenaStatusEl.classList.add(tone);
  }

  function buildHudChips(items) {
    arenaHudEl.replaceChildren();
    const refs = {};
    items.forEach((item) => {
      const chip = el("div", "arena-hud-chip");
      const label = el("span", "arena-hud-label", item.label);
      const val = el("strong", "arena-hud-value", item.value);
      chip.appendChild(label);
      chip.appendChild(val);
      arenaHudEl.appendChild(chip);
      refs[item.id] = val;
    });
    return refs;
  }

  function buildModePills(options, activeVal, onSelect) {
    arenaModeGroupEl.replaceChildren();
    options.forEach((opt) => {
      const btn = el("button", "arena-mode-btn", opt.label);
      btn.type = "button";
      const isSelected = opt.value === activeVal;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
      btn.addEventListener("click", () => onSelect(opt.value));
      arenaModeGroupEl.appendChild(btn);
    });
  }

  function buildResultOverlay(title, summaryItems, actionLabel, onPlayAgain) {
    const wrap = el("div", "game-result-panel");
    wrap.appendChild(el("h3", "game-result-title", title));
    const grid = el("div", "game-result-grid");
    summaryItems.forEach((item) => {
      const box = el("div", "game-result-stat");
      box.appendChild(el("span", "game-result-label", item.label));
      box.appendChild(el("strong", "game-result-val", item.value));
      grid.appendChild(box);
    });
    wrap.appendChild(grid);
    const btn = el("button", "btn btn-primary", actionLabel);
    btn.type = "button";
    btn.addEventListener("click", onPlayAgain);
    wrap.appendChild(btn);
    return wrap;
  }

  /* =========================================================
   * GAME 1: STROOP FLEX (Control inhibitorio + Task-Switching)
   * ========================================================= */
  function initStroopGame() {
    arenaTitleEl.textContent = "Test de Stroop Flex";
    arenaSubtitleEl.textContent =
      "Rondas breves de 45 segundos: alterná entre nombrar la tinta o leer la palabra sin caer en interferencias.";
    arenaScienceTextEl.textContent =
      "Basado en el efecto Stroop (1935) con paradigma de flexibilidad atencional. Entrena la corteza prefrontal dorsolateral y la corteza cingulada anterior para inhibir respuestas automáticas y redirigir el foco rápido al volver al estudio.";

    const COLORS = [
      { id: "coral", label: "Coral", key: "1", inkClass: "is-ink-coral", swatch: "#E67361" },
      { id: "blue", label: "Azul", key: "2", inkClass: "is-ink-blue", swatch: "#2472F0" },
      { id: "navy", label: "Marino", key: "3", inkClass: "is-ink-navy", swatch: "#013581" },
      { id: "red", label: "Rojo", key: "4", inkClass: "is-ink-red", swatch: "#D23643" },
    ];

    let durationSec = 45;
    let phase = "idle";
    let timerId = null;
    let endAt = 0;
    let score = 0;
    let streak = 0;
    let maxStreak = 0;
    let attempts = 0;
    let hits = 0;
    let totalRt = 0;
    let trialStartedAt = 0;
    let currentRule = "ink";
    let expectedColorId = "coral";
    let currentWordLabel = "AZUL";
    let currentInkClass = "is-ink-coral";
    let trialCount = 0;

    buildModePills(
      [
        { label: "30 s", value: 30 },
        { label: "45 s", value: 45 },
        { label: "60 s", value: 60 },
      ],
      durationSec,
      (val) => {
        if (phase === "playing") return;
        durationSec = val;
        renderIdleBoard();
      }
    );

    const hud = buildHudChips([
      { id: "time", label: "Tiempo", value: `${durationSec} s` },
      { id: "score", label: "Puntaje", value: "0" },
      { id: "streak", label: "Racha", value: "0" },
      { id: "rt", label: "TR medio", value: "—" },
    ]);

    function updateHud(secondsLeft) {
      hud.time.textContent = `${Math.max(0, secondsLeft)} s`;
      hud.score.textContent = String(score);
      hud.streak.textContent = String(streak);
      hud.rt.textContent = hits > 0 ? `${Math.round(totalRt / hits)} ms` : "—";
    }

    function pickTrial() {
      trialCount += 1;
      if (trialCount <= 3) {
        currentRule = "ink";
      } else {
        currentRule = Math.random() < 0.55 ? "ink" : "word";
      }

      const wordObj = COLORS[Math.floor(Math.random() * COLORS.length)];
      let inkObj = COLORS[Math.floor(Math.random() * COLORS.length)];
      if (Math.random() < 0.78) {
        const others = COLORS.filter((c) => c.id !== wordObj.id);
        inkObj = others[Math.floor(Math.random() * others.length)];
      }

      currentWordLabel = wordObj.label.toUpperCase();
      currentInkClass = inkObj.inkClass;
      expectedColorId = currentRule === "ink" ? inkObj.id : wordObj.id;
      trialStartedAt = performance.now();
      renderPlayBoard();
    }

    let stageEl = null;
    let ruleBadgeEl = null;
    let wordEl = null;
    let optionBtns = [];

    function renderIdleBoard() {
      buildModePills(
        [
          { label: "30 s", value: 30 },
          { label: "45 s", value: 45 },
          { label: "60 s", value: 60 },
        ],
        durationSec,
        (val) => {
          if (phase === "playing") return;
          durationSec = val;
          renderIdleBoard();
        }
      );
      hud.time.textContent = `${durationSec} s`;
      hud.score.textContent = "0";
      hud.streak.textContent = "0";
      hud.rt.textContent = "—";

      arenaBoardEl.replaceChildren();
      const box = el("div", "game-intro-box");
      box.appendChild(
        el(
          "p",
          "game-intro-text",
          "Cada estímulo muestra una palabra con un color de tinta distinto. Seguí la regla superior (Color de la tinta vs. Lo que dice la palabra) haciendo clic o con las teclas 1, 2, 3 y 4."
        )
      );
      const startInline = el("button", "btn btn-primary", `Iniciar ronda (${durationSec} s)`);
      startInline.type = "button";
      startInline.addEventListener("click", startGame);
      box.appendChild(startInline);
      arenaBoardEl.appendChild(box);
      setStatus("Listo para empezar. También podés responder con teclas 1–4.");
    }

    function renderPlayBoard() {
      if (!stageEl || !arenaBoardEl.contains(stageEl)) {
        arenaBoardEl.replaceChildren();
        stageEl = el("div", "stroop-stage");
        ruleBadgeEl = el("div", "stroop-rule-badge");
        wordEl = el("div", "stroop-word");
        const grid = el("div", "stroop-options-grid");
        optionBtns = COLORS.map((c) => {
          const btn = el("button", "stroop-option-btn");
          btn.type = "button";
          btn.dataset.colorId = c.id;
          const dot = el("span", "stroop-swatch");
          dot.style.backgroundColor = c.swatch;
          const label = el("span", "stroop-opt-label", c.label);
          const kbd = el("kbd", "stroop-kbd", c.key);
          btn.appendChild(dot);
          btn.appendChild(label);
          btn.appendChild(kbd);
          btn.addEventListener("click", () => handleAnswer(c.id, btn));
          grid.appendChild(btn);
          return btn;
        });

        stageEl.appendChild(ruleBadgeEl);
        stageEl.appendChild(wordEl);
        stageEl.appendChild(grid);
        arenaBoardEl.appendChild(stageEl);
      }

      if (currentRule === "ink") {
        ruleBadgeEl.textContent = "REGLA: Elegí el COLOR DE LA TINTA";
        ruleBadgeEl.className = "stroop-rule-badge is-rule-ink";
      } else {
        ruleBadgeEl.textContent = "REGLA: Elegí lo que DICE LA PALABRA";
        ruleBadgeEl.className = "stroop-rule-badge is-rule-word";
      }

      wordEl.textContent = currentWordLabel;
      wordEl.className = `stroop-word ${currentInkClass}`;
    }

    function handleAnswer(colorId, btnRef) {
      if (phase !== "playing") return;
      const rt = performance.now() - trialStartedAt;
      attempts += 1;

      if (colorId === expectedColorId) {
        hits += 1;
        streak += 1;
        if (streak > maxStreak) maxStreak = streak;
        totalRt += rt;
        const speedBonus = rt < 950 ? 6 : rt < 1400 ? 3 : 0;
        score += 10 + Math.min(20, streak * 2) + speedBonus;
        playCorrectSound();
        setStatus(`¡Correcto! (${Math.round(rt)} ms · Racha ${streak})`, "is-ok");
        if (btnRef) {
          btnRef.classList.add("is-hit");
          window.setTimeout(() => btnRef.classList.remove("is-hit"), 180);
        }
      } else {
        streak = 0;
        score = Math.max(0, score - 4);
        playErrorSound();
        setStatus("Interferencia detectada. Releé la regla superior.", "is-err");
        if (btnRef) {
          btnRef.classList.add("is-wrong");
          window.setTimeout(() => btnRef.classList.remove("is-wrong"), 220);
        }
      }

      const leftSec = Math.ceil((endAt - performance.now()) / 1000);
      updateHud(leftSec);
      pickTrial();
    }

    function finishGame() {
      phase = "finished";
      window.clearInterval(timerId);
      timerId = null;
      stageEl = null;

      const accuracy = attempts > 0 ? Math.round((hits / attempts) * 100) : 0;
      const meanRt = hits > 0 ? `${Math.round(totalRt / hits)} ms` : "—";
      const isNewRecord = score > records.stroopBest;
      records.totalRounds += 1;
      if (isNewRecord) records.stroopBest = score;
      saveRecords();
      renderStatsBar();
      playFinishSound();

      setStatus(
        isNewRecord ? "¡Nuevo récord personal en Stroop Flex!" : "Ronda completada. Excelente ejercicio atencional.",
        "is-ok"
      );

      arenaBoardEl.replaceChildren(
        buildResultOverlay(
          isNewRecord ? "¡Nuevo récord en Stroop Flex!" : "Ronda completada",
          [
            { label: "Puntaje total", value: `${score} pts` },
            { label: "Precisión", value: `${accuracy}%` },
            { label: "Racha máxima", value: String(maxStreak) },
            { label: "TR medio", value: meanRt },
          ],
          "Jugar otra ronda",
          startGame
        )
      );
      trackEvent("minijuego-fin", { juego: "stroop", puntaje: score, precision: accuracy });
    }

    function startGame() {
      ensureAudioCtx();
      window.clearInterval(timerId);
      phase = "playing";
      score = 0;
      streak = 0;
      maxStreak = 0;
      attempts = 0;
      hits = 0;
      totalRt = 0;
      trialCount = 0;
      stageEl = null;
      endAt = performance.now() + durationSec * 1000;

      setStatus("¡En marcha! Mantené foco en la regla activa.");
      pickTrial();
      updateHud(durationSec);

      timerId = window.setInterval(() => {
        const leftMs = endAt - performance.now();
        if (leftMs <= 0) {
          finishGame();
        } else {
          updateHud(Math.ceil(leftMs / 1000));
        }
      }, 200);

      trackEvent("minijuego-inicio", { juego: "stroop", duracion: durationSec });
    }

    activeGameKeyHandler = (e) => {
      if (phase !== "playing") return;
      const found = COLORS.find((c) => c.key === e.key);
      if (found) {
        const btn = optionBtns.find((b) => b.dataset.colorId === found.id) || null;
        handleAnswer(found.id, btn);
      }
    };
    document.addEventListener("keydown", activeGameKeyHandler);

    arenaStartBtn.onclick = startGame;
    arenaResetBtn.onclick = () => {
      window.clearInterval(timerId);
      timerId = null;
      phase = "idle";
      stageEl = null;
      renderIdleBoard();
    };

    renderIdleBoard();

    activeGameCleanup = () => {
      window.clearInterval(timerId);
      timerId = null;
      phase = "idle";
    };
  }

  /* =========================================================
   * GAME 2: MATRIZ DE CORSI (Memoria de trabajo visuoespacial)
   * ========================================================= */
  function initCorsiGame() {
    arenaTitleEl.textContent = "Matriz de Corsi";
    arenaSubtitleEl.textContent =
      "Observá la secuencia luminosa en la grilla 4×4 y reproducila en orden directo o inverso.";
    arenaScienceTextEl.textContent =
      "Inspirado en la tarea clásica de bloques de Corsi (1972). Evalúa y estimula la agenda visuoespacial de la memoria de trabajo y la manipulación mental de ubicaciones, clave para comprender esquemas, gráficos y mapas conceptuales.";

    let reverseMode = false;
    let phase = "idle"; // idle | showing | input | finished
    let span = 3;
    let maxSpanReached = 0;
    let sequence = [];
    let userIndex = 0;
    let stepTimers = [];
    let cellBtns = [];

    function clearStepTimers() {
      stepTimers.forEach((id) => window.clearTimeout(id));
      stepTimers = [];
    }

    function updateModePills() {
      buildModePills(
        [
          { label: "Orden directo", value: false },
          { label: "Orden inverso", value: true },
        ],
        reverseMode,
        (val) => {
          reverseMode = Boolean(val);
          clearStepTimers();
          phase = "idle";
          span = 3;
          renderGrid();
          setStatus(
            reverseMode
              ? "Modo inverso listo: reproducí los bloques del último al primero."
              : "Modo directo listo: reproducí los bloques en el mismo orden."
          );
          updateModePills();
        }
      );
    }

    const hud = buildHudChips([
      { id: "span", label: "Nivel actual", value: "3 pasos" },
      { id: "mode", label: "Sentido", value: "Directo" },
      { id: "best", label: "Récord", value: `${records.corsiBest} pasos` },
    ]);

    function updateHud() {
      hud.span.textContent = `${span} pasos`;
      hud.mode.textContent = reverseMode ? "Inverso" : "Directo";
      hud.best.textContent = `${records.corsiBest} pasos`;
    }

    function renderGrid() {
      updateHud();
      arenaBoardEl.replaceChildren();
      const grid = el("div", "corsi-grid");
      cellBtns = [];
      for (let i = 0; i < 16; i += 1) {
        const cell = el("button", "corsi-cell");
        cell.type = "button";
        cell.setAttribute("aria-label", `Bloque espacial ${i + 1}`);
        cell.dataset.index = String(i);
        cell.addEventListener("click", () => handleCellClick(i));
        grid.appendChild(cell);
        cellBtns.push(cell);
      }
      arenaBoardEl.appendChild(grid);
    }

    function buildSequence(len) {
      const pool = shuffleArray(Array.from({ length: 16 }, (_, idx) => idx));
      return pool.slice(0, Math.min(14, len));
    }

    function playSequenceRound() {
      clearStepTimers();
      phase = "showing";
      userIndex = 0;
      sequence = buildSequence(span);
      updateHud();
      cellBtns.forEach((c) => {
        c.disabled = true;
        c.className = "corsi-cell";
      });
      setStatus(`Observá con atención la secuencia de ${span} bloques...`);

      const initialDelay = 550;
      const stepOn = 480;
      const stepGap = 210;

      sequence.forEach((cellIdx, pos) => {
        const startMs = initialDelay + pos * (stepOn + stepGap);
        const onId = window.setTimeout(() => {
          const btn = cellBtns[cellIdx];
          if (btn) btn.classList.add("is-lit");
          playCellTone(cellIdx);
        }, startMs);

        const offId = window.setTimeout(() => {
          const btn = cellBtns[cellIdx];
          if (btn) btn.classList.remove("is-lit");
        }, startMs + stepOn);

        stepTimers.push(onId, offId);
      });

      const endMs = initialDelay + sequence.length * (stepOn + stepGap) + 120;
      const readyId = window.setTimeout(() => {
        phase = "input";
        cellBtns.forEach((c) => {
          c.disabled = false;
        });
        setStatus(
          reverseMode
            ? `Tu turno: tocá ${span} bloques en ORDEN INVERSO (del último al primero).`
            : `Tu turno: tocá los ${span} bloques en el mismo orden.`
        );
      }, endMs);
      stepTimers.push(readyId);
    }

    function handleCellClick(idx) {
      if (phase !== "input") return;
      const targetOrder = reverseMode ? sequence.slice().reverse() : sequence;
      const expected = targetOrder[userIndex];
      const clickedBtn = cellBtns[idx];

      if (idx === expected) {
        playCellTone(idx);
        if (clickedBtn) {
          clickedBtn.classList.add("is-hit");
          window.setTimeout(() => clickedBtn.classList.remove("is-hit"), 260);
        }
        userIndex += 1;

        if (userIndex >= targetOrder.length) {
          phase = "showing";
          if (span > maxSpanReached) maxSpanReached = span;
          if (span > records.corsiBest) {
            records.corsiBest = span;
            saveRecords();
            renderStatsBar();
          }
          playLevelUpSound();
          setStatus(`¡Excelente! Completaste ${span} bloques. Subiendo al siguiente nivel...`, "is-ok");
          span = Math.min(12, span + 1);
          const nextId = window.setTimeout(playSequenceRound, 950);
          stepTimers.push(nextId);
        }
      } else {
        phase = "finished";
        playErrorSound();
        if (clickedBtn) clickedBtn.classList.add("is-wrong");
        if (cellBtns[expected]) cellBtns[expected].classList.add("is-reveal");
        cellBtns.forEach((c) => {
          c.disabled = true;
        });
        records.totalRounds += 1;
        saveRecords();
        renderStatsBar();
        updateHud();

        setStatus(
          maxSpanReached > 0
            ? `Fin del intento. Llegaste hasta ${maxSpanReached} bloques memorizados.`
            : "Ese no era el bloque esperado. ¡Intentá una nueva secuencia!",
          "is-err"
        );
        trackEvent("minijuego-fin", {
          juego: "corsi",
          maxSpan: maxSpanReached,
          inverso: reverseMode,
        });
      }
    }

    function startGame() {
      ensureAudioCtx();
      clearStepTimers();
      span = 3;
      maxSpanReached = 0;
      renderGrid();
      playSequenceRound();
      trackEvent("minijuego-inicio", { juego: "corsi", inverso: reverseMode });
    }

    updateModePills();
    renderGrid();
    setStatus("Elegí orden directo o inverso y presioná «Comenzar partida».");

    arenaStartBtn.onclick = startGame;
    arenaResetBtn.onclick = () => {
      clearStepTimers();
      phase = "idle";
      span = 3;
      renderGrid();
      setStatus("Tablero reiniciado. Presioná «Comenzar partida».");
    };

    activeGameCleanup = () => {
      clearStepTimers();
      phase = "idle";
    };
  }

  /* =========================================================
   * GAME 3: DESAFÍO N-BACK (Actualización continua)
   * ========================================================= */
  function initNBackGame() {
    arenaTitleEl.textContent = "Desafío N-Back";
    arenaSubtitleEl.textContent =
      "Decidí si cada concepto psicológico coincide con el presentado 1 o 2 pasos atrás.";
    arenaScienceTextEl.textContent =
      "Derivado de la tarea N-Back de Kirchner (1958). Obliga a actualizar constantemente la memoria de trabajo descartando ítems antiguos mientras retenés los recientes, una función ejecutiva central para la lectura comprensiva.";

    const CONCEPTS = [
      {
        id: "sinapsis",
        label: "Sinapsis",
        tone: "is-ink-blue",
        paths: [
          { tag: "circle", attrs: { cx: 6, cy: 12, r: 3 } },
          { tag: "circle", attrs: { cx: 18, cy: 6, r: 3 } },
          { tag: "circle", attrs: { cx: 18, cy: 18, r: 3 } },
          { tag: "line", attrs: { x1: 8.7, y1: 10.7, x2: 15.3, y2: 7.3 } },
          { tag: "line", attrs: { x1: 8.7, y1: 13.3, x2: 15.3, y2: 16.7 } },
        ],
      },
      {
        id: "memoria",
        label: "Memoria",
        tone: "is-ink-navy",
        paths: [
          { tag: "rect", attrs: { x: 4, y: 4, width: 16, height: 16, rx: 3 } },
          { tag: "path", attrs: { d: "M9 9h6M9 13h6M9 17h4" } },
        ],
      },
      {
        id: "percepcion",
        label: "Percepción",
        tone: "is-ink-coral",
        paths: [
          { tag: "path", attrs: { d: "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" } },
          { tag: "circle", attrs: { cx: 12, cy: 12, r: 3 } },
        ],
      },
      {
        id: "vinculo",
        label: "Vínculo",
        tone: "is-ink-red",
        paths: [
          { tag: "circle", attrs: { cx: 9, cy: 8, r: 3 } },
          { tag: "circle", attrs: { cx: 16, cy: 9, r: 2.5 } },
          { tag: "path", attrs: { d: "M3 19c0-3 2.5-5 6-5s6 2 6 5" } },
          { tag: "path", attrs: { d: "M15 14c2.5 0 5 1.6 5 4.2" } },
        ],
      },
      {
        id: "atencion",
        label: "Atención",
        tone: "is-ink-blue",
        paths: [
          { tag: "circle", attrs: { cx: 12, cy: 12, r: 8 } },
          { tag: "circle", attrs: { cx: 12, cy: 12, r: 3 } },
          { tag: "line", attrs: { x1: 12, y1: 2, x2: 12, y2: 5 } },
          { tag: "line", attrs: { x1: 12, y1: 19, x2: 12, y2: 22 } },
        ],
      },
      {
        id: "lenguaje",
        label: "Lenguaje",
        tone: "is-ink-navy",
        paths: [
          { tag: "path", attrs: { d: "M4 5h16v11H8l-4 4V5z" } },
          { tag: "line", attrs: { x1: 8, y1: 9, x2: 16, y2: 9 } },
          { tag: "line", attrs: { x1: 8, y1: 12.5, x2: 13, y2: 12.5 } },
        ],
      },
    ];

    const TOTAL_TRIALS = 18;
    let nLevel = 1;
    let phase = "idle";
    let sequence = [];
    let trialIdx = 0;
    let answeredCurrent = false;
    let hits = 0;
    let evaluated = 0;
    let totalRt = 0;
    let rtCount = 0;
    let trialStartTime = 0;
    let nextTimer = null;

    function clearTimers() {
      window.clearTimeout(nextTimer);
      nextTimer = null;
    }

    function updateModePills() {
      buildModePills(
        [
          { label: "1-Back (Ágil)", value: 1 },
          { label: "2-Back (Desafío)", value: 2 },
        ],
        nLevel,
        (val) => {
          if (phase === "playing") return;
          nLevel = val;
          renderIdle();
          updateModePills();
        }
      );
    }

    const hud = buildHudChips([
      { id: "trial", label: "Estímulo", value: `0 / ${TOTAL_TRIALS}` },
      { id: "level", label: "Regla", value: `${nLevel}-Back` },
      { id: "acc", label: "Precisión", value: "—" },
    ]);

    function updateHud() {
      hud.trial.textContent = `${Math.min(trialIdx + (phase === "playing" ? 1 : 0), TOTAL_TRIALS)} / ${TOTAL_TRIALS}`;
      hud.level.textContent = `${nLevel}-Back`;
      hud.acc.textContent = evaluated > 0 ? `${Math.round((hits / evaluated) * 100)}%` : "—";
    }

    function buildNBackSequence(n) {
      const seq = [];
      for (let i = 0; i < TOTAL_TRIALS; i += 1) {
        if (i >= n && Math.random() < 0.4) {
          seq.push(seq[i - n]);
        } else {
          const exclude = i >= n ? seq[i - n].id : null;
          const choices = CONCEPTS.filter((c) => c.id !== exclude);
          seq.push(choices[Math.floor(Math.random() * choices.length)]);
        }
      }
      return seq;
    }

    function renderIdle() {
      updateHud();
      arenaBoardEl.replaceChildren();
      const box = el("div", "game-intro-box");
      box.appendChild(
        el(
          "p",
          "game-intro-text",
          `En modo ${nLevel}-Back vas a ver ${TOTAL_TRIALS} conceptos psicológicos seguidos. A partir del estímulo ${nLevel + 1}, indicá si es igual o distinto al de hace ${nLevel} paso${nLevel > 1 ? "s" : ""} (atajos C: Coincide, D: Distinto).`
        )
      );
      const btn = el("button", "btn btn-primary", `Iniciar ${nLevel}-Back`);
      btn.type = "button";
      btn.addEventListener("click", startGame);
      box.appendChild(btn);
      arenaBoardEl.appendChild(box);
      setStatus(`Listo para ${nLevel}-Back.`);
    }

    let cardEl = null;
    let matchBtn = null;
    let diffBtn = null;

    function renderTrial() {
      if (trialIdx >= TOTAL_TRIALS) {
        finishGame();
        return;
      }

      answeredCurrent = false;
      trialStartTime = performance.now();
      const item = sequence[trialIdx];
      const isWarmup = trialIdx < nLevel;
      updateHud();

      arenaBoardEl.replaceChildren();
      const stage = el("div", "nback-stage");

      cardEl = el("div", `nback-card ${item.tone}`);
      cardEl.appendChild(createSvgIcon(item.paths, 44));
      cardEl.appendChild(el("strong", "nback-card-label", item.label));
      stage.appendChild(cardEl);

      if (isWarmup) {
        const warmupMsg = el(
          "p",
          "nback-warmup-note",
          `Preparación (${trialIdx + 1} de ${nLevel}): memorizá este estímulo...`
        );
        stage.appendChild(warmupMsg);
        setStatus(`Estímulo inicial ${trialIdx + 1}: memorizalo para comparar luego.`);
        nextTimer = window.setTimeout(() => {
          trialIdx += 1;
          renderTrial();
        }, 1650);
      } else {
        const actions = el("div", "nback-actions");
        matchBtn = el("button", "btn btn-primary nback-choice-btn", "Coincide (C)");
        matchBtn.type = "button";
        diffBtn = el("button", "btn btn-secondary nback-choice-btn", "Distinto (D)");
        diffBtn.type = "button";

        matchBtn.addEventListener("click", () => submitChoice(true));
        diffBtn.addEventListener("click", () => submitChoice(false));
        actions.appendChild(matchBtn);
        actions.appendChild(diffBtn);
        stage.appendChild(actions);

        setStatus(`¿Es igual al de hace ${nLevel} paso${nLevel > 1 ? "s" : ""}?`);

        nextTimer = window.setTimeout(() => {
          if (!answeredCurrent && phase === "playing") {
            evaluated += 1;
            answeredCurrent = true;
            playErrorSound();
            setStatus("Se agotó el tiempo del estímulo.", "is-err");
            updateHud();
            nextTimer = window.setTimeout(() => {
              trialIdx += 1;
              renderTrial();
            }, 420);
          }
        }, 3200);
      }

      arenaBoardEl.appendChild(stage);
    }

    function submitChoice(userSaysMatch) {
      if (phase !== "playing" || answeredCurrent || trialIdx < nLevel) return;
      answeredCurrent = true;
      clearTimers();

      const rt = performance.now() - trialStartTime;
      const isMatch = sequence[trialIdx].id === sequence[trialIdx - nLevel].id;
      evaluated += 1;

      if (matchBtn) matchBtn.disabled = true;
      if (diffBtn) diffBtn.disabled = true;

      if (userSaysMatch === isMatch) {
        hits += 1;
        totalRt += rt;
        rtCount += 1;
        playCorrectSound();
        if (cardEl) cardEl.classList.add("is-hit");
        setStatus(`¡Correcto! (${Math.round(rt)} ms)`, "is-ok");
      } else {
        playErrorSound();
        if (cardEl) cardEl.classList.add("is-wrong");
        setStatus(
          isMatch
            ? `Era coincidencia con el estímulo de hace ${nLevel} paso${nLevel > 1 ? "s" : ""}.`
            : "Era distinto al estímulo comparado.",
          "is-err"
        );
      }

      updateHud();
      nextTimer = window.setTimeout(() => {
        trialIdx += 1;
        renderTrial();
      }, 480);
    }

    function finishGame() {
      phase = "finished";
      clearTimers();
      const accuracy = evaluated > 0 ? Math.round((hits / evaluated) * 100) : 0;
      const meanRt = rtCount > 0 ? `${Math.round(totalRt / rtCount)} ms` : "—";
      const isNewRecord = accuracy > records.nbackBest;

      records.totalRounds += 1;
      if (isNewRecord) records.nbackBest = accuracy;
      saveRecords();
      renderStatsBar();
      playFinishSound();

      setStatus(
        isNewRecord
          ? `¡Nuevo récord N-Back: ${accuracy}% de precisión!`
          : `Desafío ${nLevel}-Back completado.`,
        "is-ok"
      );

      arenaBoardEl.replaceChildren(
        buildResultOverlay(
          isNewRecord ? `¡Nuevo récord (${accuracy}%)!` : `Sesión ${nLevel}-Back completa`,
          [
            { label: "Precisión", value: `${accuracy}%` },
            { label: "Aciertos", value: `${hits} / ${evaluated}` },
            { label: "Modalidad", value: `${nLevel}-Back` },
            { label: "TR medio", value: meanRt },
          ],
          "Jugar otra serie",
          startGame
        )
      );
      trackEvent("minijuego-fin", { juego: "nback", nivel: nLevel, precision: accuracy });
    }

    function startGame() {
      ensureAudioCtx();
      clearTimers();
      phase = "playing";
      sequence = buildNBackSequence(nLevel);
      trialIdx = 0;
      hits = 0;
      evaluated = 0;
      totalRt = 0;
      rtCount = 0;
      renderTrial();
      trackEvent("minijuego-inicio", { juego: "nback", nivel: nLevel });
    }

    activeGameKeyHandler = (e) => {
      if (phase !== "playing" || trialIdx < nLevel) return;
      const key = e.key.toLowerCase();
      if (key === "c" || key === "m") submitChoice(true);
      if (key === "d") submitChoice(false);
    };
    document.addEventListener("keydown", activeGameKeyHandler);

    updateModePills();
    renderIdle();

    arenaStartBtn.onclick = startGame;
    arenaResetBtn.onclick = () => {
      clearTimers();
      phase = "idle";
      trialIdx = 0;
      evaluated = 0;
      hits = 0;
      renderIdle();
    };

    activeGameCleanup = () => {
      clearTimers();
      phase = "idle";
    };
  }

  /* =========================================================
   * GAME 4: TABLA DE SCHULTE 5x5 (Escaneo visual periférico)
   * ========================================================= */
  function initSchulteGame() {
    arenaTitleEl.textContent = "Tabla de Schulte 5×5";
    arenaSubtitleEl.textContent =
      "Encontrá los números del 1 al 25 en orden ascendente manteniendo la mirada cerca del centro.";
    arenaScienceTextEl.textContent =
      "Diseñada por el psiquiatra Walter Schulte para entrenar la atención sostenida y ampliar el campo visual periférico. Reduce el tiempo de búsqueda sacádica al escanear bibliografía y apuntes densos.";

    let phase = "idle";
    let nextExpected = 1;
    let errors = 0;
    let startedAt = 0;
    let tickId = null;

    const hud = buildHudChips([
      { id: "target", label: "Buscar ahora", value: "1" },
      { id: "time", label: "Cronómetro", value: "0.0 s" },
      { id: "errors", label: "Errores", value: "0" },
      {
        id: "best",
        label: "Tu récord",
        value: records.schulteBestSec !== null ? `${records.schulteBestSec.toFixed(1)} s` : "—",
      },
    ]);

    function updateHud(elapsedSec = 0) {
      hud.target.textContent = nextExpected <= 25 ? String(nextExpected) : "25 ✓";
      hud.time.textContent = `${elapsedSec.toFixed(1)} s`;
      hud.errors.textContent = String(errors);
      hud.best.textContent =
        records.schulteBestSec !== null ? `${records.schulteBestSec.toFixed(1)} s` : "—";
    }

    function renderIdle() {
      updateHud(0);
      arenaBoardEl.replaceChildren();
      const box = el("div", "game-intro-box");
      box.appendChild(
        el(
          "p",
          "game-intro-text",
          "Al iniciar se revelará una matriz de 5×5 con los números del 1 al 25 mezclados. Intentá ubicarlos manteniendo el centro como punto de anclaje visual para activar tu visión periférica."
        )
      );
      const btn = el("button", "btn btn-primary", "Revelar tabla y empezar");
      btn.type = "button";
      btn.addEventListener("click", startGame);
      box.appendChild(btn);
      arenaBoardEl.appendChild(box);
      setStatus("Presioná «Comenzar partida» cuando estés listo para iniciar el reloj.");
    }

    function startGame() {
      ensureAudioCtx();
      window.clearInterval(tickId);
      phase = "playing";
      nextExpected = 1;
      errors = 0;
      startedAt = performance.now();
      updateHud(0);

      const numbers = shuffleArray(Array.from({ length: 25 }, (_, i) => i + 1));
      arenaBoardEl.replaceChildren();
      const grid = el("div", "schulte-grid");

      numbers.forEach((num, idx) => {
        const cell = el("button", "schulte-cell", String(num));
        cell.type = "button";
        if (idx === 12) {
          cell.classList.add("is-center-guide");
          cell.title = "Punto central de fijación periférica";
        }
        cell.addEventListener("click", () => {
          if (phase !== "playing") return;
          if (num === nextExpected) {
            cell.classList.add("is-found");
            cell.disabled = true;
            playTone(330 + nextExpected * 22, 0.08, "sine", 0.06, 0);
            nextExpected += 1;

            if (nextExpected > 25) {
              finishGame();
            } else {
              const elapsed = (performance.now() - startedAt) / 1000;
              updateHud(elapsed);
              setStatus(`Buscando el ${nextExpected}...`, "is-ok");
            }
          } else {
            errors += 1;
            playErrorSound();
            cell.classList.add("is-wrong");
            window.setTimeout(() => cell.classList.remove("is-wrong"), 220);
            const elapsed = (performance.now() - startedAt) / 1000;
            updateHud(elapsed);
            setStatus(`Ese es el ${num}. Todavía falta el ${nextExpected}.`, "is-err");
          }
        });
        grid.appendChild(cell);
      });

      arenaBoardEl.appendChild(grid);
      setStatus("¡Reloj en marcha! Encontrá el número 1.");

      tickId = window.setInterval(() => {
        if (phase !== "playing") return;
        updateHud((performance.now() - startedAt) / 1000);
      }, 100);

      trackEvent("minijuego-inicio", { juego: "schulte" });
    }

    function finishGame() {
      phase = "finished";
      window.clearInterval(tickId);
      tickId = null;

      const finalSec = Number(((performance.now() - startedAt) / 1000).toFixed(1));
      const isNewRecord =
        records.schulteBestSec === null || finalSec < records.schulteBestSec;

      records.totalRounds += 1;
      if (isNewRecord) records.schulteBestSec = finalSec;
      saveRecords();
      renderStatsBar();
      updateHud(finalSec);
      playFinishSound();

      setStatus(
        isNewRecord
          ? `¡Nuevo récord personal: ${finalSec.toFixed(1)} s!`
          : `Tabla completada en ${finalSec.toFixed(1)} s.`,
        "is-ok"
      );

      arenaBoardEl.replaceChildren(
        buildResultOverlay(
          isNewRecord ? "¡Nuevo récord en Tabla de Schulte!" : "Tabla 5×5 completada",
          [
            { label: "Tiempo total", value: `${finalSec.toFixed(1)} s` },
            { label: "Récord personal", value: `${records.schulteBestSec.toFixed(1)} s` },
            { label: "Errores", value: String(errors) },
          ],
          "Nueva tabla aleatoria",
          startGame
        )
      );

      trackEvent("minijuego-fin", {
        juego: "schulte",
        tiempo: finalSec,
        errores: errors,
      });
    }

    renderIdle();

    arenaStartBtn.onclick = startGame;
    arenaResetBtn.onclick = () => {
      window.clearInterval(tickId);
      tickId = null;
      phase = "idle";
      nextExpected = 1;
      errors = 0;
      renderIdle();
    };

    activeGameCleanup = () => {
      window.clearInterval(tickId);
      tickId = null;
      phase = "idle";
    };
  }

  /* ---------------- GAME SWITCHER ---------------- */
  const GAME_INITIALIZERS = {
    stroop: initStroopGame,
    corsi: initCorsiGame,
    nback: initNBackGame,
    schulte: initSchulteGame,
  };

  function selectGame(gameId) {
    if (!GAME_INITIALIZERS[gameId]) return;
    currentGameId = gameId;
    clearArenaLifecycle();

    selectorCards.forEach((card) => {
      const active = card.dataset.gameId === gameId;
      card.classList.toggle("is-active", active);
      card.setAttribute("aria-selected", String(active));
    });

    GAME_INITIALIZERS[gameId]();
    trackEvent("minijuego-seleccion", { juego: gameId });
  }

  selectorCards.forEach((card) => {
    card.addEventListener("click", () => {
      const gid = card.dataset.gameId;
      if (gid && gid !== currentGameId) {
        selectGame(gid);
      }
    });
  });

  renderStatsBar();
  selectGame("stroop");
})();
