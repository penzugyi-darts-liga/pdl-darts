const ONBOARDING_DONE_KEY = "pdl_web_onboarded_v1";

const fmtAvg = n => Number(n || 0).toFixed(2).replace(".", ",");
const fmtOneDec = n => Number(n || 0).toFixed(1).replace(".", ",");
const fmtDiff = n => n > 0 ? `+${n}` : `${n}`;
const medal = r => r === 1 ? `<span class="medal">🥇</span>` : r === 2 ? `<span class="medal">🥈</span>` : r === 3 ? `<span class="medal">🥉</span>` : `${r}.`;

const trendHtml = t => {
  if (t > 0) return `<div class="trend-box trend-up"><span>▲</span><span>+${t}</span></div>`;
  if (t < 0) return `<div class="trend-box trend-down"><span>▼</span><span>${t}</span></div>`;
  return `<div class="trend-box"><span>−</span><span>0</span></div>`;
};

function hasCompletedOnboarding() {
  try {
    return localStorage.getItem(ONBOARDING_DONE_KEY) === "1";
  } catch {
    return true;
  }
}

function markOnboardingCompleted() {
  try {
    localStorage.setItem(ONBOARDING_DONE_KEY, "1");
  } catch {}
}

function parseNonNegInt(raw) {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

function loadShowScorerPref() {
  try {
    const raw = localStorage.getItem("pdl_web_show_scorer_v1");
    return raw === null ? true : raw === "1";
  } catch {
    return true;
  }
}

function saveShowScorerPref(val) {
  try {
    localStorage.setItem("pdl_web_show_scorer_v1", val ? "1" : "0");
  } catch {}
}

if (typeof st.showScorerBtn === "undefined") {
  st.showScorerBtn = loadShowScorerPref();
}

function syncResetPlayoffMenuItem() {
  const resetBtn = document.querySelector('.gear-item[data-gaction="reset-playoff"]');
  if (!resetBtn) return;
  resetBtn.classList.toggle("hidden-item", Boolean(st.playoffCleared));
}

function hasPlayoffRoundsInMatches() {
  const d = st.data;
  if (!d || !Array.isArray(d.rawMatches)) return false;
  return d.rawMatches.some(m =>
    /rájátszás|rajatszas|alsóház|alsohaz|felsőház|felsohaz|\br\s*\d+/i.test(`${m.tipus || ""} ${m.forduloNev || ""}`)
  );
}

function isRegularSeasonFinished() {
  const d = st.data;
  if (!d || !d.teamStandings) return false;

  const baseRows = d.teamStandings.baseRows || [];
  if (!baseRows.length) return false;

  if (st.playoffCleared) return true;

  if (hasPlayoffRoundsInMatches() && !d.teamStandings.hasPlayoff) {
    return true;
  }

  const targetRounds = parseNonNegInt(st.leagueRounds);
  const maxPlayed = Math.max(0, ...baseRows.map(t => Number(t.m || 0)));
  if (targetRounds > 0 && maxPlayed >= targetRounds) {
    return !d.teamStandings.hasPlayoff;
  }

  const baseRoundNames = new Set(
    (d.rawMatches || [])
      .filter(m => !/rájátszás|rajatszas|alsóház|alsohaz|felsőház|felsohaz|\br\s*\d+/i.test(`${m.tipus || ""} ${m.forduloNev || ""}`))
      .map(m => normName(m.forduloNev || ""))
      .filter(Boolean)
  );
  return baseRoundNames.size >= 13 && !d.teamStandings.hasPlayoff;
}

function getPlayoffModeDescription(chosenMode) {
  if (chosenMode === PLAYOFF_MODES.POINTS_ONLY) {
    return "A csapatok megtartják az alapszakaszban szerzett pontjaikat, viszont a szett- és legarányok, valamint a mérkőzésszámok nullázódnak.";
  }
  if (chosenMode === PLAYOFF_MODES.BONUS) {
    return "A rájátszást minden csapat 0 pontról és 0-s arányokkal kezdi, kivéve az alapszakasz dobogósait: az 1. helyezett 3 bónuszpontot, a 2. helyezett 2 bónuszpontot, a 3. helyezett pedig 1 bónuszpontot kap indulásként jutalmul.";
  }
  if (chosenMode === PLAYOFF_MODES.CLEAN_SLATE) {
    return "A Felsőház és az Alsóház minden csapata egyaránt 0 pontról, 0-s szett- és legaránnyal kezdi meg a rájátszást, így mindenki azonos esélyekkel indul a saját ágán.";
  }
  return "A csapatok minden eddig megszerzett bajnoki pontját, győzelmét, valamint a teljes szett- és legkülönbségét magukkal viszik.";
}

function applyChosenPlayoffMode(chosenMode) {
  st.playoffMode = chosenMode;
  st.playoffCleared = false;
  st.showBaseArchive = false;
  savePrefs();
  syncResetPlayoffMenuItem();
  recomputeAndRenderAll();

  const ts = st.data?.teamStandings || {};
  const upperCount = (ts.playoffUpper || []).length;
  const lowerCount = (ts.playoffLower || []).length;
  const relText = ts.relegatedTeam || "Nincs";

  openModal(
    `<span>🔔</span><span>Értesítés</span>`,
    `
      <div style="font-size:0.86rem;line-height:1.45;">
        <div style="font-weight:800;margin-bottom:6px;">Kezdődik a rájátszás!</div>
        <div style="margin-bottom:10px;white-space:pre-line;">${esc(getPlayoffModeDescription(chosenMode))}</div>
        <div>Felső ág: ${upperCount} csapat</div>
        <div>Alsó ág: ${lowerCount} csapat</div>
        <div>Kiesők: ${esc(relText)}</div>
      </div>
    `,
    `<button type="button" class="btn-primary" id="playoff-info-ok-btn">OK</button>`
  );

  document.getElementById("playoff-info-ok-btn")?.addEventListener("click", () => {
    closeModal();
    switchView("standings");
  });
}

function triggerStartPlayoff() {
  openModal(
    "Rájátszás indítása",
    `
      <div class="muted" style="margin-bottom:10px;line-height:1.42;">
        Az alapszakasz lezárul. Az utolsó csapat kiesik, a többiek két ágra kerülnek. Válaszd ki a rájátszás feltételeit!
      </div>
      <div class="dash-stack" style="gap:7px;">
        <button type="button" class="btn-primary" id="pmode-full" style="width:100%;padding:10px;">Összes pontátvitel (szett/leg is)</button>
        <button type="button" class="btn-primary" id="pmode-pts" style="width:100%;padding:10px;">Csak pontátvitel</button>
        <button type="button" class="btn-primary" id="pmode-bonus" style="width:100%;padding:10px;">Bónusz pontrendszer</button>
        <button type="button" class="btn-secondary" id="pmode-clean" style="width:100%;padding:9px;font-weight:800;">Tisztán lappal</button>
      </div>
    `,
    `<button type="button" class="btn-secondary" id="modal-cancel-btn">Mégse</button>`
  );

  document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
  document.getElementById("pmode-full")?.addEventListener("click", () => applyChosenPlayoffMode(PLAYOFF_MODES.FULL_CARRY));
  document.getElementById("pmode-pts")?.addEventListener("click", () => applyChosenPlayoffMode(PLAYOFF_MODES.POINTS_ONLY));
  document.getElementById("pmode-bonus")?.addEventListener("click", () => applyChosenPlayoffMode(PLAYOFF_MODES.BONUS));
  document.getElementById("pmode-clean")?.addEventListener("click", () => applyChosenPlayoffMode(PLAYOFF_MODES.CLEAN_SLATE));
}

function getKnownNameSuggestions() {
  const d = st.data;
  const teamItems = [];
  const playerItems = [];
  const seenTeams = new Set();
  const seenPlayers = new Set();

  const teams = new Set([
    ...(d?.teamStandings?.baseRows || []).map(x => x.team),
    ...(d?.players || []).map(x => x.team)
  ]);

  for (const t of teams) {
    if (t && !seenTeams.has(t.toLowerCase())) {
      seenTeams.add(t.toLowerCase());
      teamItems.push({ value: t, sub: "Csapat", isTeam: true });
    }
  }

  if (d?.players) {
    for (const p of d.players) {
      const pk = makePlayerKey(p.name, p.team);
      if (p.name && !seenPlayers.has(pk)) {
        seenPlayers.add(pk);
        playerItems.push({ value: p.name, sub: p.team || "Játékos", isTeam: false });
      }
    }
  }

  teamItems.sort((a, b) => a.value.localeCompare(b.value, "hu"));
  playerItems.sort((a, b) => a.value.localeCompare(b.value, "hu"));

  return [...teamItems, ...playerItems];
}

function bindNameAutocomplete(inputEl, listEl) {
  if (!inputEl || !listEl) return;
  const allItems = getKnownNameSuggestions();

  const updateList = () => {
    const q = inputEl.value.trim().toLowerCase();
    if (!q) {
      listEl.classList.remove("open");
      listEl.innerHTML = "";
      return;
    }
    const matches = allItems
      .filter(it => it.value.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q))
      .slice(0, 10);

    if (!matches.length) {
      listEl.classList.remove("open");
      listEl.innerHTML = "";
      return;
    }

    listEl.innerHTML = matches.map(m => `
      <button type="button" class="suggest-item" data-pick-val="${esc(m.value)}">
        <span>${esc(m.value)}</span>
        <span class="suggest-sub">${esc(m.sub)}</span>
      </button>
    `).join("");
    listEl.classList.add("open");

    listEl.querySelectorAll(".suggest-item").forEach(btn => {
      btn.addEventListener("click", () => {
        inputEl.value = btn.dataset.pickVal || "";
        listEl.classList.remove("open");
        inputEl.focus();
      });
    });
  };

  inputEl.addEventListener("input", updateList);
  inputEl.addEventListener("focus", updateList);
}

function updateRankingSearchSuggestions() {
  const qInput = document.getElementById("q-input");
  const qSuggest = document.getElementById("q-suggest");
  const qClear = document.getElementById("q-clear-btn");
  if (!qInput || !qSuggest) return;

  const raw = qInput.value;
  const q = raw.trim().toLowerCase();
  if (qClear) qClear.classList.toggle("visible", raw.length > 0);

  if (!q) {
    qSuggest.classList.remove("open");
    qSuggest.innerHTML = "";
    return;
  }

  const allItems = getKnownNameSuggestions();
  const matches = allItems
    .filter(it => it.value.toLowerCase().includes(q))
    .slice(0, 12);

  if (!matches.length) {
    qSuggest.classList.remove("open");
    qSuggest.innerHTML = "";
    return;
  }

  qSuggest.innerHTML = matches.map(m => `
    <button type="button" class="suggest-item" data-qpick="${esc(m.value)}">
      <span>${esc(m.value)}</span>
      <span class="suggest-sub">${esc(m.sub)}</span>
    </button>
  `).join("");
  qSuggest.classList.add("open");

  qSuggest.querySelectorAll(".suggest-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const picked = btn.dataset.qpick || "";
      qInput.value = picked;
      st.q = picked;
      if (qClear) qClear.classList.toggle("visible", picked.length > 0);
      qSuggest.classList.remove("open");
      qSuggest.innerHTML = "";
      renderRanglista();
    });
  });
}

function switchView(nextView) {
  if (nextView !== "fixer" && nextView !== "scorer") st.prevView = nextView;
  st.view = nextView;
  document.body.classList.toggle("scorer-active", nextView === "scorer");
  document.querySelectorAll(".view-panel").forEach(p => p.classList.remove("active"));
  const target = document.getElementById(`view-${nextView}`);
  if (target) target.classList.add("active");

  document.querySelectorAll(".menu-tile").forEach(t => {
    t.classList.toggle("active", t.dataset.view === nextView);
  });

  if (nextView === "scorer" && typeof renderScorer === "function") {
    renderScorer();
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openModal(title, bodyHtml, footerHtml) {
  document.getElementById("modal-title").innerHTML = title;
  document.getElementById("modal-body").innerHTML = bodyHtml;
  document.getElementById("modal-footer").innerHTML = footerHtml || `<button type="button" class="btn-primary" id="modal-ok-btn">OK</button>`;
  document.getElementById("modal-backdrop").classList.add("open");
  document.getElementById("modal-ok-btn")?.addEventListener("click", closeModal);
}

function closeModal() {
  document.getElementById("modal-backdrop").classList.remove("open");
}

document.getElementById("modal-backdrop")?.addEventListener("click", e => {
  if (e.target.id === "modal-backdrop") closeModal();
});

function openCompactDropdownModal(title, options, currentVal, onSelect) {
  const html = options.map(opt => {
    const val = typeof opt === "string" ? opt : opt.value;
    const lbl = typeof opt === "string" ? opt : opt.label;
    const active = String(val) === String(currentVal);
    return `
      <button type="button" class="compact-round-option ${active ? "active" : ""}" data-dd-val="${esc(val)}">
        <span>${esc(lbl)}</span>
        <span>${active ? "✓" : ""}</span>
      </button>
    `;
  }).join("");

  openModal(
    esc(title),
    `<div class="compact-round-scroll">${html || `<div class="muted">Nincs elérhető elem.</div>`}</div>`,
    `<button type="button" class="btn-secondary" id="modal-cancel-btn">Bezár</button>`
  );

  document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
  document.querySelectorAll("[data-dd-val]").forEach(btn => {
    btn.addEventListener("click", () => {
      const picked = btn.dataset.ddVal || "";
      closeModal();
      onSelect(picked);
    });
  });
}

function openWelcomeSetupModal() {
  let pickedTheme = st.themeKey;
  const themeListHtml = Object.entries(THEMES).map(([k, th]) => `
    <div class="theme-option ${pickedTheme === k ? "selected" : ""}" data-setup-theme="${k}">
      <span>${esc(th.name)}</span>
      <div class="theme-swatches">
        ${th.swatches.map(col => `<span class="swatch-box" style="background:${col};"></span>`).join("")}
      </div>
    </div>
  `).join("");

  openModal(
    "Első beállítások",
    `
      <div class="form-field">
        <label>Felület / Téma</label>
        <div>${themeListHtml}</div>
      </div>
      <div class="form-grid-3">
        <div class="form-field">
          <label>Csapatok</label>
          <input type="number" id="init-teams" value="${st.leagueTeams}" min="0" max="32" />
        </div>
        <div class="form-field">
          <label>Fordulók</label>
          <input type="number" id="init-rounds" value="${st.leagueRounds}" min="0" max="50" />
        </div>
        <div class="form-field">
          <label>Kiesők</label>
          <input type="number" id="init-rel" value="${st.leagueRelegated}" min="0" max="10" />
        </div>
      </div>
      <div class="form-field">
        <label>Kiemelt játékos / csapat</label>
        <input type="text" id="init-fav" value="${esc(st.favoriteName)}" autocomplete="off" />
        <div class="suggest-list" id="init-fav-suggest"></div>
      </div>
    `,
    `<button type="button" class="btn-primary" id="init-save-btn">Indítás</button>`
  );

  bindNameAutocomplete(
    document.getElementById("init-fav"),
    document.getElementById("init-fav-suggest")
  );

  document.querySelectorAll("[data-setup-theme]").forEach(el => {
    el.addEventListener("click", () => {
      pickedTheme = el.dataset.setupTheme;
      document.querySelectorAll("[data-setup-theme]").forEach(x => {
        x.classList.toggle("selected", x.dataset.setupTheme === pickedTheme);
      });
      applyTheme(pickedTheme);
    });
  });

  document.getElementById("init-save-btn")?.addEventListener("click", () => {
    st.themeKey = pickedTheme;
    st.leagueTeams = parseNonNegInt(document.getElementById("init-teams")?.value);
    st.leagueRounds = parseNonNegInt(document.getElementById("init-rounds")?.value);
    st.leagueRelegated = parseNonNegInt(document.getElementById("init-rel")?.value);
    st.favoriteName = String(document.getElementById("init-fav")?.value || "").trim();
    markOnboardingCompleted();
    savePrefs();
    applyTheme(st.themeKey);
    closeModal();
    recomputeAndRenderAll();
  });
}

function handleGearAction(action) {
  document.getElementById("gear-dropdown")?.classList.remove("open");

  if (action === "refresh") {
    const baseUrl = "https://penzugyi-darts-liga.github.io/pdl-darts/";
    const sep = baseUrl.includes("?") ? "&" : "?";
    window.location.href = `${baseUrl}${sep}r=${Date.now()}`;
    return;
  }

  if (action === "season") {
    const sHtml = ["2026", "2027"].map(ev => `
      <div class="theme-option ${st.season === ev ? "selected" : ""}" data-pick-season="${ev}">
        <span>${ev}. évi bajnokság</span>
        <span>${st.season === ev ? "✓" : ""}</span>
      </div>
    `).join("");
    openModal("Szezon váltása", sHtml, `<button type="button" class="btn-secondary" id="modal-cancel-btn">Bezár</button>`);
    document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
    document.querySelectorAll("[data-pick-season]").forEach(el => {
      el.addEventListener("click", () => {
        st.season = el.dataset.pickSeason;
        syncHeaderBrandAndSeason();
        closeModal();
        refresh();
      });
    });
    return;
  }

  if (action === "fixer") {
    renderFixer();
    switchView("fixer");
    return;
  }

  if (action === "export") {
    exportExcelData();
    return;
  }

  if (action === "league-settings") {
    openModal(
      "Liga Beállítások",
      `
        <div class="form-grid-3">
          <div class="form-field">
            <label>Csapatok</label>
            <input type="number" id="cfg-teams" value="${st.leagueTeams}" min="0" max="32" />
          </div>
          <div class="form-field">
            <label>Fordulók</label>
            <input type="number" id="cfg-rounds" value="${st.leagueRounds}" min="0" max="50" />
          </div>
          <div class="form-field">
            <label>Kiesők</label>
            <input type="number" id="cfg-rel" value="${st.leagueRelegated}" min="0" max="10" />
          </div>
        </div>
        <div class="form-field">
          <label>Kiemelt játékos / csapat</label>
          <input type="text" id="cfg-fav" value="${esc(st.favoriteName)}" autocomplete="off" />
          <div class="suggest-list" id="cfg-fav-suggest"></div>
        </div>
      `,
      `
        <button type="button" class="btn-secondary" id="modal-cancel-btn">Mégse</button>
        <button type="button" class="btn-primary" id="cfg-save-btn">Mentés</button>
      `
    );
    bindNameAutocomplete(
      document.getElementById("cfg-fav"),
      document.getElementById("cfg-fav-suggest")
    );
    document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
    document.getElementById("cfg-save-btn")?.addEventListener("click", () => {
      st.leagueTeams = parseNonNegInt(document.getElementById("cfg-teams")?.value);
      st.leagueRounds = parseNonNegInt(document.getElementById("cfg-rounds")?.value);
      st.leagueRelegated = parseNonNegInt(document.getElementById("cfg-rel")?.value);
      st.favoriteName = String(document.getElementById("cfg-fav")?.value || "").trim();
      markOnboardingCompleted();
      savePrefs();
      closeModal();
      recomputeAndRenderAll();
    });
    return;
  }

  if (action === "reset-playoff") {
    openModal(
      "Rájátszás törlése",
      `<div style="font-size:0.84rem;">Biztosan törlöd a rájátszást és visszaállítod az alapszakaszt?</div>`,
      `
        <button type="button" class="btn-secondary" id="modal-cancel-btn">Mégse</button>
        <button type="button" class="btn-primary" id="confirm-reset-btn" style="background:#c62828;">Törlés</button>
      `
    );
    document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
    document.getElementById("confirm-reset-btn")?.addEventListener("click", () => {
      st.playoffCleared = true;
      st.showBaseArchive = false;
      savePrefs();
      syncResetPlayoffMenuItem();
      closeModal();
      recomputeAndRenderAll();
      openModal("Értesítés", `<div style="font-size:0.84rem;">Rájátszás törölve, alapszakasz visszaállítva!</div>`);
    });
    return;
  }

  if (action === "theme") {
    let pickedTheme = st.themeKey;
    let pickedScorerShow = Boolean(st.showScorerBtn);

    const html = `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 4px 10px;border-bottom:1px solid var(--menu-border);margin-bottom:10px;">
        <span style="font-size:0.84rem;font-weight:800;">Darts számláló megjelenítése</span>
        <button type="button" class="switch ${pickedScorerShow ? "on" : ""}" id="theme-scorer-switch" aria-pressed="${pickedScorerShow}"></button>
      </div>
      <div class="muted" style="margin-bottom:6px;font-weight:800;">Téma választása:</div>
      ${Object.entries(THEMES).map(([k, th]) => `
        <div class="theme-option ${pickedTheme === k ? "selected" : ""}" data-pick-theme="${k}">
          <span>${esc(th.name)}</span>
          <div class="theme-swatches">
            ${th.swatches.map(col => `<span class="swatch-box" style="background:${col};"></span>`).join("")}
          </div>
        </div>
      `).join("")}
    `;

    openModal(
      `<span>🎨</span><span>Felület Beállítások</span>`,
      html,
      `
        <button type="button" class="btn-secondary" id="modal-cancel-btn">Mégse</button>
        <button type="button" class="btn-primary" id="theme-save-btn">Mentés</button>
      `
    );

    document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
    document.getElementById("theme-scorer-switch")?.addEventListener("click", e => {
      pickedScorerShow = !pickedScorerShow;
      e.currentTarget.classList.toggle("on", pickedScorerShow);
      e.currentTarget.setAttribute("aria-pressed", String(pickedScorerShow));
    });
    document.querySelectorAll("[data-pick-theme]").forEach(el => {
      el.addEventListener("click", () => {
        pickedTheme = el.dataset.pickTheme;
        document.querySelectorAll("[data-pick-theme]").forEach(x => {
          x.classList.toggle("selected", x.dataset.pickTheme === pickedTheme);
        });
      });
    });
    document.getElementById("theme-save-btn")?.addEventListener("click", () => {
      st.showScorerBtn = pickedScorerShow;
      saveShowScorerPref(st.showScorerBtn);
      applyTheme(pickedTheme);
      closeModal();
      renderHome();
    });
    return;
  }

  if (action === "help") {
    openHelpModal();
    return;
  }

  if (action === "about") {
    openModal(
      "Névjegy",
      `
        <div style="text-align:center;padding:6px 0;">
          <div style="font-size:2rem;margin-bottom:6px;">🎯</div>
          <div style="font-size:1.1rem;font-weight:900;">Pénzügyi Darts Liga</div>
          <div style="color:var(--accent);font-weight:800;font-size:0.86rem;margin-top:3px;">Készítette: Veress Zoltán</div>
          <div class="muted" style="margin-top:8px;">Szezon: ${esc(st.season)} • Webes nézet</div>
        </div>
      `
    );
  }
}

function renderFixer() {
  const rLbl = document.getElementById("fixer-round-label");
  const out = document.getElementById("fixer-out");
  const d = st.data;
  if (!out || !d) return;

  const rounds = Array.from(new Set(d.rawMatches.map(m => m.forduloNev || "").filter(Boolean)))
    .sort((a, b) => getRoundSortKey(a) - getRoundSortKey(b));

  if (!st.fixerRound || !rounds.includes(st.fixerRound)) {
    st.fixerRound = rounds[0] || "";
  }

  if (rLbl) {
    rLbl.textContent = st.fixerRound || "Forduló";
  }

  const groupMatches = d.rawMatches.filter(m => (m.forduloNev || "") === st.fixerRound);
  if (!groupMatches.length) {
    out.innerHTML = `<div class="muted">Nincs mérkőzés a kiválasztott fordulóban.</div>`;
    return;
  }

  out.innerHTML = groupMatches.map((m, gIdx) => {
    const gKey = `${gIdx}__${m.hazai_csapat}__${m.vendeg_csapat}`;
    const isOpen = st.fixerExpandedGroup === gKey;
    const rowsHtml = (m.meccsek || []).map(row => {
      const editKey = `${m.forduloNev}|${m.hazai_csapat}|${m.vendeg_csapat}|${row.hazai}|${row.vendeg}`;
      const cur = st.fixerEdits[editKey] || {
        result: row.eredmeny || "",
        hAvg: String(row.h_atlag ?? ""),
        vAvg: String(row.v_atlag ?? "")
      };
      const isChanged = cur.result !== (row.eredmeny || "") ||
        String(cur.hAvg) !== String(row.h_atlag ?? "") ||
        String(cur.vAvg) !== String(row.v_atlag ?? "");

      return `
        <div class="fixer-item ${isChanged ? "changed" : ""}">
          <div style="font-size:0.78rem;font-weight:800;">${esc(normName(row.hazai))} — ${esc(normName(row.vendeg))}</div>
          <div class="fixer-inputs">
            <input type="text" data-ekey="${esc(editKey)}" data-efield="hAvg" value="${esc(cur.hAvg)}" placeholder="H. átlag" />
            <input type="text" data-ekey="${esc(editKey)}" data-efield="result" value="${esc(cur.result)}" placeholder="Eredmény" />
            <input type="text" data-ekey="${esc(editKey)}" data-efield="vAvg" value="${esc(cur.vAvg)}" placeholder="V. átlag" />
          </div>
        </div>
      `;
    }).join("");

    return `
      <div class="fixer-group neu-inset" data-gkey="${esc(gKey)}">
        <div class="fixer-group-head">
          <span>${esc(normTeam(m.hazai_csapat))} — ${esc(normTeam(m.vendeg_csapat))}</span>
          <span class="muted">${esc(m.papir_vegeredmeny || "")}</span>
        </div>
        ${isOpen ? `<div class="fixer-rows" onclick="event.stopPropagation();">${rowsHtml}</div>` : ""}
      </div>
    `;
  }).join("");

  out.querySelectorAll(".fixer-group").forEach(el => {
    el.addEventListener("click", () => {
      const gk = el.dataset.gkey;
      st.fixerExpandedGroup = st.fixerExpandedGroup === gk ? null : gk;
      renderFixer();
    });
  });

  out.querySelectorAll(".fixer-inputs input").forEach(inp => {
    inp.addEventListener("change", e => {
      const ekey = e.target.dataset.ekey;
      const efield = e.target.dataset.efield;
      const groupInputs = out.querySelectorAll(`.fixer-inputs input[data-ekey="${CSS.escape(ekey)}"]`);
      const nextRow = { ...(st.fixerEdits[ekey] || {}) };
      groupInputs.forEach(item => {
        const f = item.dataset.efield;
        if (f) nextRow[f] = item.value;
      });
      if (efield) nextRow[efield] = e.target.value;
      st.fixerEdits[ekey] = nextRow;
      recomputeAndRenderAll();
    });
  });
}

function calcRealTeamAvg(teamName, rawMatches) {
  let sum = 0;
  let cnt = 0;
  const target = normTeam(teamName).toLowerCase();
  for (const m of (rawMatches || [])) {
    const ht = normTeam(m.hazai_csapat).toLowerCase();
    const vt = normTeam(m.vendeg_csapat).toLowerCase();
    if (ht !== target && vt !== target) continue;
    for (const g of (m.meccsek || [])) {
      if (!g || isPairName(g.hazai) || isPairName(g.vendeg)) continue;
      if (ht === target) {
        const ha = Number(g.h_atlag || 0);
        if (ha > 0) { sum += ha; cnt += 1; }
      } else if (vt === target) {
        const va = Number(g.v_atlag || 0);
        if (va > 0) { sum += va; cnt += 1; }
      }
    }
  }
  return cnt > 0 ? sum / cnt : 0;
}

function renderRankSvg(points) {
  if (!points || !points.length) return "";
  const best = Math.min(...points.map(p => p.rank));
  const worst = Math.max(best, ...points.map(p => p.rank));
  const w = 320;
  const h = 132;
  const padL = 24;
  const padR = 10;
  const padT = 10;
  const padB = 26;
  const uw = Math.max(1, w - padL - padR);
  const uh = Math.max(1, h - padT - padB);
  const n = points.length;

  const getX = i => n <= 1 ? padL + uw / 2 : padL + (uw / (n - 1)) * i;
  const getY = r => worst === best ? padT + uh / 2 : padT + ((r - best) / (worst - best)) * uh;

  const yTicks = Array.from(new Set([best, Math.round((best + worst) / 2), worst])).sort((a, b) => a - b);

  let pathD = "";
  points.forEach((pt, i) => {
    const x = getX(i);
    const y = getY(pt.rank);
    if (i === 0) pathD += `M ${x.toFixed(1)} ${y.toFixed(1)}`;
    else {
      const px = getX(i - 1);
      const py = getY(points[i - 1].rank);
      const mx = ((px + x) / 2).toFixed(1);
      pathD += ` C ${mx} ${py.toFixed(1)}, ${mx} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
  });

  const gridLines = yTicks.map(r => {
    const y = getY(r).toFixed(1);
    return `
      <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="rgba(107,118,136,0.22)" stroke-width="1" />
      <text x="${padL - 4}" y="${Number(y) + 3}" text-anchor="end" font-size="8.5" font-weight="700" fill="#6b7688">${r}.</text>
    `;
  }).join("");

  const vLines = points.map((_, i) => {
    const x = getX(i).toFixed(1);
    return `<line x1="${x}" y1="${padT}" x2="${x}" y2="${h - padB}" stroke="rgba(107,118,136,0.16)" stroke-width="1" />`;
  }).join("");

  const dotsAndLabels = points.map((pt, i) => {
    const x = getX(i).toFixed(1);
    const y = getY(pt.rank).toFixed(1);
    const color = pt.missed ? "#e53935" : "#5c4b3b";
    const inner = pt.missed ? "#e53935" : "#ffffff";
    return `
      <circle cx="${x}" cy="${y}" r="3.4" fill="${color}" />
      <circle cx="${x}" cy="${y}" r="1.4" fill="${inner}" />
      <text x="${x}" y="${h - 12}" text-anchor="middle" font-size="7.2" font-weight="700" fill="#6b7688">${esc(pt.label)}</text>
      ${pt.missed ? `<circle cx="${x}" cy="${h - 5}" r="2.2" fill="#e53935" />` : ""}
    `;
  }).join("");

  return `
    <div class="chart-box">
      <div class="chart-title">Helyezés alakulása fordulónként</div>
      <svg viewBox="0 0 ${w} ${h}" width="100%" style="display:block;overflow:visible;">
        ${gridLines}
        ${vLines}
        ${points.length >= 2 ? `<path d="${pathD}" fill="none" stroke="#5c4b3b" stroke-width="2.2" stroke-linecap="round" />` : ""}
        ${dotsAndLabels}
      </svg>
      <div class="chart-legend"><span class="legend-dot"></span><span>nem játszott a fordulóban</span></div>
    </div>
  `;
}

let cachedAllTeams = [];

function fillTeams(players) {
  st.team = "";
  const list = Array.from(new Set(players.map(p => p.team).filter(Boolean))).sort((a, b) => a.localeCompare(b, "hu"));

  const allTeams = Array.from(new Set([
    ...(st.data?.teamStandings?.baseRows || []).map(x => x.team),
    ...list
  ])).filter(Boolean).sort((a, b) => a.localeCompare(b, "hu"));
  cachedAllTeams = allTeams;

  const hLbl = document.getElementById("vs-home-label");
  const aLbl = document.getElementById("vs-away-label");
  if (hLbl) hLbl.textContent = st.vsHome || "Hazai Csapat";
  if (aLbl) aLbl.textContent = st.vsAway || "Vendég Csapat";
}

function formatShortRoundHeader(rName) {
  const s = String(rName || "").trim();
  const m = s.match(/rájátszás\s*(\d+)/i);
  if (m) return `Rájátszás ${m[1]}.`;
  return s;
}

function renderVs() {
  const out = document.getElementById("vs-out");
  const d = st.data;
  if (!out || !d) return;
  if (!st.vsHome || !st.vsAway) {
    out.innerHTML = `<div class="muted">Válassz hazai és vendég csapatot az összehasonlításhoz.</div>`;
    return;
  }

  const tableRows = d.teamStandings?.baseRows || [];
  const hStat = tableRows.find(x => x.team === st.vsHome);
  const aStat = tableRows.find(x => x.team === st.vsAway);
  const hRank = hStat ? (tableRows.indexOf(hStat) + 1) : 0;
  const aRank = aStat ? (tableRows.indexOf(aStat) + 1) : 0;

  const calcForm = tName => {
    const resList = [];
    for (const m of (d.rawMatches || [])) {
      const ht = normTeam(m.hazai_csapat);
      const vt = normTeam(m.vendeg_csapat);
      const pr = parsePair(m.papir_vegeredmeny);
      if (!pr) continue;
      if (ht === tName) resList.push(pr.a > pr.b ? "GY" : (pr.a < pr.b ? "V" : "D"));
      else if (vt === tName) resList.push(pr.b > pr.a ? "GY" : (pr.b < pr.a ? "V" : "D"));
    }
    return resList.slice(-5).map(code => {
      const cls = code === "GY" ? "fd-gy" : (code === "V" ? "fd-v" : "fd-d");
      return `<span class="form-dot ${cls}">${code}</span>`;
    }).join("") || `<span class="muted">-</span>`;
  };

  const renderRosterCol = tName => {
    const roster = d.players.filter(p => p.team === tName);
    if (!roster.length) return `<div class="muted">Nincs játékosadat.</div>`;
    return roster.map(p => `
      <div class="vs-p-card neu-inset">
        <div class="vs-p-head">
          <span class="vs-p-rank">#${p.rank}</span>
          <span class="vs-p-name">${esc(p.name)}</span>
        </div>
        <div class="vs-p-mini">
          <div><div class="tds-lbl">PONT</div><div class="tds-val">${p.pts}</div></div>
          <div><div class="tds-lbl">EXTRA</div><div class="tds-val">${p.extraPts}</div></div>
          <div><div class="tds-lbl">ÁTLAG</div><div class="tds-val" style="color:var(--accent);">${fmtAvg(p.avg)}</div></div>
        </div>
      </div>
    `).join("");
  };

  out.innerHTML = `
    <div class="vs-summary-card neu-inset">
      <div>
        <div class="vs-pill">${hRank || "-"}. hely • ${hStat ? hStat.pts : 0} pont</div>
        <div class="vs-avg-val">${fmtAvg(calcRealTeamAvg(st.vsHome, d.rawMatches))}</div>
        <div class="tds-lbl">ÁTLAG</div>
        <div class="vs-form-row">${calcForm(st.vsHome)}</div>
      </div>
      <div class="vs-divider"></div>
      <div>
        <div class="vs-pill">${aRank || "-"}. hely • ${aStat ? aStat.pts : 0} pont</div>
        <div class="vs-avg-val">${fmtAvg(calcRealTeamAvg(st.vsAway, d.rawMatches))}</div>
        <div class="tds-lbl">ÁTLAG</div>
        <div class="vs-form-row">${calcForm(st.vsAway)}</div>
      </div>
    </div>
    <div class="vs-cols">
      <div class="vs-col-list">${renderRosterCol(st.vsHome)}</div>
      <div class="vs-col-list">${renderRosterCol(st.vsAway)}</div>
    </div>
  `;
}

function syncHeaderBrandAndSeason() {
  const brandEl = document.querySelector(".brand");
  const activeSeason = String(st.season || "2026");

  if (brandEl) {
    brandEl.innerHTML = `<span class="brand-title-part">PDL</span><span class="brand-season">${esc(activeSeason)}</span>`;
  }
}

async function refresh() {
  syncHeaderBrandAndSeason();
  st.expandedName = null;
  st.expandedTeam = null;
  st.expandedMatchKey = null;
  st.expandedRecordKey = null;
  st.data = await loadSeason(st.season);
  syncResetPlayoffMenuItem();
  fillTeams(st.data ? st.data.players : []);
  fillRecordSelectors(st.data ? st.data.players : []);
  renderHome();
  renderRanglista();
  renderCsapat();
  renderMatches();
  renderSchedule();
  renderRekord();
  renderVs();
  renderFixer();
  syncHeaderBrandAndSeason();
}

applyTheme(st.themeKey);
syncHeaderBrandAndSeason();
syncResetPlayoffMenuItem();

document.getElementById("brand-home")?.addEventListener("click", () => switchView("home"));
document.getElementById("home-btn")?.addEventListener("click", e => {
  e.stopPropagation();
  switchView("home");
});

const gearBtn = document.getElementById("gear-btn");
const gearDropdown = document.getElementById("gear-dropdown");
gearBtn?.addEventListener("click", e => {
  e.stopPropagation();
  gearDropdown?.classList.toggle("open");
});
document.addEventListener("click", e => {
  if (!gearDropdown?.contains(e.target) && e.target !== gearBtn) {
    gearDropdown?.classList.remove("open");
  }
});

document.querySelectorAll(".gear-item").forEach(btn => {
  btn.addEventListener("click", () => handleGearAction(btn.dataset.gaction));
});

document.getElementById("scorer-back-btn")?.addEventListener("click", () => switchView(st.prevView || "home"));

document.getElementById("fixer-export-btn")?.addEventListener("click", exportManualFixesToExcel);
document.getElementById("fixer-back-btn")?.addEventListener("click", () => switchView(st.prevView || "home"));
document.getElementById("fixer-round-btn")?.addEventListener("click", e => {
  e.preventDefault();
  const d = st.data;
  if (!d) return;
  const rounds = Array.from(new Set(d.rawMatches.map(m => m.forduloNev || "").filter(Boolean)))
    .sort((a, b) => getRoundSortKey(a) - getRoundSortKey(b));
  openCompactDropdownModal("Forduló választása", rounds.map(r => ({ value: r, label: r })), st.fixerRound, picked => {
    st.fixerRound = picked;
    st.fixerExpandedGroup = null;
    renderFixer();
  });
});

document.querySelectorAll(".m-chip[data-mbranch]").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".m-chip[data-mbranch]").forEach(x => x.classList.remove("active"));
    btn.classList.add("active");
    st.matchBranch = btn.dataset.mbranch;
    st.matchRound = "";
    st.expandedMatchKey = null;
    renderMatches();
  });
});

const roundBtn = document.getElementById("matches-round-btn");
if (roundBtn) {
  roundBtn.addEventListener("click", e => {
    e.preventDefault();
    openCompactRoundModal();
  });
}

document.querySelectorAll(".menu-tile").forEach(tile => tile.addEventListener("click", () => {
  switchView(tile.dataset.view);
}));

document.querySelectorAll(".tab-btn[data-tab]").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll(".tab-btn[data-tab]").forEach(x => x.classList.remove("active"));
  b.classList.add("active");
  st.tab = b.dataset.tab;
  st.expandedName = null;
  renderRanglista();
}));

document.querySelectorAll(".tab-btn[data-rtab]").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll(".tab-btn[data-rtab]").forEach(x => x.classList.remove("active"));
  b.classList.add("active");
  st.recTab = b.dataset.rtab;
  st.recSelectedPlayer = "";
  st.expandedRecordKey = null;
  fillRecordSelectors(st.data ? st.data.players : []);
  renderRekord();
}));

document.getElementById("rec-type-btn")?.addEventListener("click", e => {
  e.preventDefault();
  openCompactDropdownModal("Rekord típusa", cachedRecordTypeOptions, st.recType, picked => {
    st.recType = picked;
    st.expandedRecordKey = null;
    fillRecordSelectors(st.data ? st.data.players : []);
    renderRekord();
  });
});

document.getElementById("rec-player-search").addEventListener("input", e => {
  st.recPlayerQuery = e.target.value;
  fillRecordSelectors(st.data ? st.data.players : []);
});

document.getElementById("rec-player-btn")?.addEventListener("click", e => {
  e.preventDefault();
  openCompactDropdownModal("Játékos választása", cachedRecordPlayerOptions, st.recSelectedPlayer, picked => {
    st.recSelectedPlayer = picked;
    st.expandedRecordKey = null;
    fillRecordSelectors(st.data ? st.data.players : []);
    renderRekord();
  });
});

document.getElementById("vs-home-btn")?.addEventListener("click", e => {
  e.preventDefault();
  openCompactDropdownModal("Hazai csapat", cachedAllTeams.map(t => ({ value: t, label: t })), st.vsHome, picked => {
    st.vsHome = picked;
    fillTeams(st.data ? st.data.players : []);
    renderVs();
  });
});

document.getElementById("vs-away-btn")?.addEventListener("click", e => {
  e.preventDefault();
  openCompactDropdownModal("Vendég csapat", cachedAllTeams.map(t => ({ value: t, label: t })), st.vsAway, picked => {
    st.vsAway = picked;
    fillTeams(st.data ? st.data.players : []);
    renderVs();
  });
});

const extBtn = document.getElementById("ext-btn");
const extLbl = document.getElementById("ext-label");
extBtn.addEventListener("click", () => {
  st.showMatchesInCard = !st.showMatchesInCard;
  extBtn.classList.toggle("on", st.showMatchesInCard);
  extBtn.setAttribute("aria-pressed", String(st.showMatchesInCard));
  extLbl.textContent = st.showMatchesInCard ? "Meccsek" : "Extrák";
  renderRanglista();
});

const teamViewBtn = document.getElementById("team-view-btn");
const teamViewLbl = document.getElementById("team-view-label");
teamViewBtn.addEventListener("click", () => {
  st.teamDetailed = !st.teamDetailed;
  teamViewBtn.classList.toggle("on", st.teamDetailed);
  teamViewBtn.setAttribute("aria-pressed", String(st.teamDetailed));
  teamViewLbl.textContent = st.teamDetailed ? "Részletes" : "Alap";
  renderCsapat();
});

const playoffModeBtn = document.getElementById("playoff-mode-btn");
playoffModeBtn.addEventListener("click", () => {
  st.showBaseArchive = !st.showBaseArchive;
  renderCsapat();
});

const qInput = document.getElementById("q-input");
const qSuggest = document.getElementById("q-suggest");
const qClear = document.getElementById("q-clear-btn");

qInput?.addEventListener("input", e => {
  st.q = e.target.value;
  updateRankingSearchSuggestions();
  renderRanglista();
});

qInput?.addEventListener("focus", () => {
  updateRankingSearchSuggestions();
});

qClear?.addEventListener("click", () => {
  if (qInput) qInput.value = "";
  st.q = "";
  qClear.classList.remove("visible");
  qSuggest?.classList.remove("open");
  if (qSuggest) qSuggest.innerHTML = "";
  renderRanglista();
  qInput?.focus();
});

document.addEventListener("click", e => {
  if (qSuggest && !qSuggest.contains(e.target) && e.target !== qInput) {
    qSuggest.classList.remove("open");
  }
});

refresh().then(() => {
  if (!hasCompletedOnboarding()) {
    openWelcomeSetupModal();
  }
});
