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
    const sections = [
      {
        title: "Kezdőlap",
        intro: "Az alkalmazás indításakor a Kezdőlap fogad, amely egy gyors áttekintést ad a liga legfrissebb eseményeiről és a saját teljesítményedről (beállítástól függően).",
        bullets: [
          ["Gyorsmenü", "A képernyő tetején található négy gombbal (Tabella, Ranglista, Fordulók, Menü) azonnal a legfontosabb felületekre ugorhatsz."],
          ["Személyes statisztikák", "Ha a 'Liga Beállításokban' megadtad a saját nevedet vagy csapatodat, itt megjelenik a dedikált kártyád. Ezen láthatod az aktuális helyezésed, az átlagodat, valamint az utolsó 5 meccsed formáját. A kártyára bökve a megfelelő lista nyílik meg."],
          ["A Hét Játékosai", "Ez a szekció mindig az utolsóként lejátszott forduló legkiemelkedőbb egyéni teljesítményeket mutatja meg. Úgymint a legmagasabb meccsátlagot, a legtöbb szerzett extra pontot, a legtöbb 140+ dobást és a legtöbb 100 feletti kiszállót."],
          ["Liga Legjobbjai (Top 3)", "Folyamatosan követheted az eddigi szezon összesített egyéni pontversenyének dobogósait. Ha ráböksz, rögtön a teljes Egyéni Ranglista nyílik meg."],
          ["Csapattársak rangsora", "Ebben a szekcióban a kiválasztott játékos csapatán belüli csapattársak aktuális teljesítményét és belső helyezését követheted nyomon. A felületen megtekintheted a kerettagok összesített egyéni pontszámait, valamint a lejátszott mérkőzéseik pontos legarányait és különbségeit. Ha ráböksz, rögtön a teljes Egyéni Ranglista nyílik meg."]
        ]
      },
      {
        title: "1. Szezon váltása (Archívum)",
        intro: "A Szezon váltása funkció lehetővé teszi, hogy a bajnokság korábbi és aktuális évadjainak adatait bármikor elérd és áttekintsd anélkül, hogy a korábbi évek eredményei elvesznének.",
        bullets: [
          ["Évjáratok közötti váltás", "A jobb felső fogaskerék menüben a 'Szezon váltása' lehetőségre koppintva felugrik az elérhető bajnoki évek listája, ahol egyszerűen rábökhetsz a megtekinteni kívánt évre."],
          ["Azonnali adatfrissülés", "A kiválasztást követően az alkalmazás automatikusan újratölti az adatokat a háttérben. A Tabella, az Egyéni Ranglista, a Rekordok és a Fordulók azonnal az adott év eredményeihez igazodnak."],
          ["Megőrzött évek", "A lezárult szezonok nem törlődnek, archívumként bármikor visszanézhetők a korábbi fordulók végeredményei, az akkori dobóátlagok és az egyéni dicsőséglista."],
          ["Központi vezérlés", "Az éppen aktuális szezont a rendszer a háttérben automatikusan kezeli, így új év kezdetekor az alkalmazás újratelepítése nélkül is rögtön a legfrissebb bajnokság fogadja a játékosokat."]
        ]
      },
      {
        title: "2. Fordulók",
        intro: "A Fordulók menüpontban követheted nyomon a bajnokság teljes, hivatalos menetrendjét. Ez a felület arra szolgál, hogy előre lásd az idény alakulását és felkészülj a közelgő fordulókra.",
        bullets: [
          ["Párosítások", "A rendszer fordulókra bontva, átláthatóan listázza az összes mérkőzést, egyértelműen jelölve a hazai és a vendég csapatokat."],
          ["Dátumok", "Minden forduló kártyájánál pontosan láthatod a mérkőzések kitűzött dátumát, így sosem maradsz le egyetlen összecsapásról sem."],
          ["Szabadnaposok", "Mivel a ligában (a beállításoktól függően) páratlan számú csapat is indulhat, a menetrendből az is rögtön kiderül, hogy az adott játéknapon éppen melyik csapat pihenőnapos."],
          ["Átlátható nézet", "A képernyő tetején található fülek (\"Aktuális\" és \"Véget ért\") segítségével különválasztva böngészheted a még hátralévő és a már lezárult fordulókat."],
          ["Tervezhetőség", "A görgethető listában nemcsak az aktuális vagy a múltbéli, hanem a jövőbeli párosításokat is végigböngészheted a szezon legvégéig."]
        ]
      },
      {
        title: "3. Mérkőzések",
        intro: "A Mérkőzések menüpontban találod a már lejátszott fordulók hivatalos eredményeit. Itt tudod visszanézni a korábbi összecsapások minden apró részletét:",
        bullets: [
          ["Végeredmények", "A kártyákon láthatod a hazai és a vendég csapatok közötti pontos végeredményt (a megnyert szettek arányát)."],
          ["Részletes jegyzőkönyvek", "Ha rákoppintasz egy mérkőzésre, a kártya lenyílik, és megmutatja a csapatok tagjai közötti párosításokat, valamint azok pontos legarányait (pl. 2:1)."],
          ["Meccsátlagok", "Az egyéni összecsapások mellett a rendszer megjeleníti mindkét játékos adott mérkőzésen nyújtott dobóátlagát is."]
        ]
      },
      {
        title: "4. Csapat Tabella",
        intro: "A Csapat Tabella menüpontban a bajnokságban résztvevő csapatok aktuális rangsorát követheted nyomon. Lista a megszerzett pontok, majd a szett- és legkülönbségek alapján áll fel.",
        bullets: [
          ["Helyezések", "A tabella automatikusan felosztja a mezőnyt Felsőházra, Alsóházra, és külön jelöli a kieső helyen álló csapatot a liga beállításainak megfelelően."],
          ["Trend jelzők", "A csapatok helyezése melletti színes kis nyilak (+ / -) mutatják, hogyan változott a pozíciójuk az előző fordulóhoz képest."],
          ["Nézetváltó kapcsolók", "A jobb felső sarokban található kapcsolókkal szabhatod testre, hogy milyen információkat szeretnél látni:\n  - Alap / Részletes kapcsoló:\n      Alap nézet: Hagyományos táblázatos formát mutatja: Mérkőzés (M), Győzelem (GY), Döntetlen (D), Vereség (V), Szettkülönbség (SZ), Legkülönbség (L) és Pont (P). Ha itt ráböksz egy csapatra, a lenyíló fülön a csapat teljes mérkőzéstörténetét (eddigi meccsek és eredmények) láthatod.\n      Részletes nézet: Egy bővített, nagyobb kártyás megjelenítést ad a legfontosabb statisztikákkal. Ha ebben a nézetben koppintasz a csapatra, a lenyíló fülön a játékoskeret (csapattagok listája) jelenik meg.\n  - Aktuális / Alapszakasz kapcsoló (csak rájátszás idején): Ha a szezon végén elindítod a rájátszást, megjelenik ez a plusz kapcsoló. Ezzel bármikor egy kattintással visszanézheted a lezárt alapszakasz végeredményét, vagy visszaválthatsz az éppen zajló rájátszás aktuális tabellájára."],
          ["Pontozási rendszer", "Minden megnyert bajnoki mérkőzésért 2 pont, a döntetlenért pedig 1 pont jár a csapatoknak. A vesztesek nem kapnak pontot."]
        ]
      },
      {
        title: "5. Egyéni Ranglista",
        intro: "Az Egyéni Ranglista menüpontban követheted a játékosok formáját és egyéni teljesítményét. Lista a pontozási rendszer alapján szerzett pontok, a legkülönbség, majd a dobóátlag alapján áll fel.",
        bullets: [
          ["Kategóriák (Szűrés)", "A képernyő tetején található fülekkel (\"Férfi\", \"Női\", \"Összes\") könnyedén szűrheted a listát. Így egyetlen gombnyomással megtekintheted a teljes mezőnyt, vagy külön-külön elemezheted a férfi és a női játékosok rangsorát. \"Névsor\" pedig az eddig játszott játékosok listáját mutatja."],
          ["Trend jelzők", "A játékosok helyezése melletti színes kis nyilak (+ / -) és számok itt is azt mutatják, hogyan változott a pozíciójuk az előző fordulóhoz képest."],
          ["Helyezés alakulása diagram", "A lenyitott kártyában látható görbe mutatja, hogyan változott a játékos ranglistás helyezése fordulóról fordulóra. A piros pötty azt jelzi, hogy a játékos az adott fordulóban nem játszott."],
          ["Nézetváltó kapcsoló (\"Extrák / Meccsek\")", "A jobb felső sarokban található kapcsolóval szabályozhatod, hogy a játékosok kártyáját lenyitva (rákoppintva) milyen részleteket szeretnél látni:\n  - Extrák nézet: Ha ráböksz egy játékos nevére, a kártya lenyílik, és színes jelvényeken, egyben látod a játékos eddigi extra teljesítményeinek darabszámát: a győzelmeket, a 170+ és 140+ dobásokat, valamint a magas (100+ és 70+) kiszállókat.\n  - Meccsek nézet: Ha átváltod a kapcsolót, a lenyíló kártya a fenti jelvények helyett a játékos teljes mérkőzéstörténetét mutatja meg. Listázva, egymás alatt látszik, hogy melyik fordulóban, ki ellen játszott, mi lett a pontos legarány, és mennyi volt az azon a konkrét meccsen dobott egyéni átlaga."],
          ["Pontozási rendszer", "Az egyéni ranglista pontszámai az alábbi teljesítményekből adódnak össze:\n  - Győzelem: Minden megnyert egyéni bajnoki mérkőzésért 1 pont jár.\n  - 170+ dobás:   2 pont/db\n  - 100+ kiszálló: 2 pont/db\n  - 140+ dobás:   1 pont/db\n  - 70+ kiszálló:   1 pont/db"]
        ]
      },
      {
        title: "6. Rekordok",
        intro: "A Rekordok menüpontban a liga eddigi legkiemelkedőbb teljesítményeit böngészheted. A felületen a legmagasabb átlagoktól kezdve a legtöbb extrát dobó játékosokig és csapatokig mindent megtalálsz.",
        bullets: [
          ["Egyéni és Csapat fülek", "A képernyő tetején található kapcsolókkal pillanatok alatt válthatsz a játékosok (\"Egyéni\") és a csapatok (\"Csapat\") összesített csúcsai között."],
          ["Kereső funkció (Nagyító ikon)", "Az \"Egyéni\" fülön a jobb felső sarokban lévő nagyítóra bökve gyorsan rákereshetsz név szerint bármelyik játékosra. A kiválasztott játékosnál egy egyedi, részletes összesítő kártya, valamint az eddigi összes mérkőzésének története jelenik meg egy helyen."],
          ["Kategóriák szűrése", "A lenyíló menü (alapértelmezetten \"Legtöbb győzelem\") segítségével kiválaszthatod, melyik rekordtípust szeretned megtekinteni. A súlyozott győzelmi arány (Bayes-i átlag) egy igazságosabb rangsor, amely a győzelmi arány mellett a lejátszott meccsek számát is értékeli. Így a tartósan stabil teljesítmény megelőzhet egy kevés meccsből álló hibátlan mérleget. Egyéni nézetben listázhatod a legtöbb extra dobást (170+, 140+), a magas kiszállókat (DO 100+, DO 70+), valamint az abszolút és a legmagasabb meccsátlagokat is.\n A \"Csapat\" fülre váltva a lenyíló menü automatikusan a csapatszintű extrákra szűkül."],
          ["Részletes adatok (Lenyíló kártyák)", "Nemcsak a számszerű végeredményt látod! Ha rákoppintasz egy játékos vagy egy csapat kártyájára, az lenyílik, és pontosan megmutatja, hogy az adott rekordot melyik fordulóban és ki ellen szerezték."],
          ["Csapaton belüli bontás", "Ha a \"Csapat\" fülön nyitsz le egy kártyát, a forduló és az ellenfél mellett egy részletes lista is megjelenik, amely pontosan megmutatja, hogy a csapat extra teljesítményét mely játékosok, és fejenként hány darabbal dobták össze."],
          ["Trend jelzők", "A helyezések melletti kis színes nyilak (+ / -) mutatják, hogy az adott játékos vagy csapat javított, rontott, vagy tartja a pozícióját a ranglistán az előző fordulóhoz képest."]
        ]
      },
      {
        title: "7. Összecsapás (VS)",
        intro: "Az alábbi modulban két csapat erejét mérheted össze head-to-head alapon.",
        bullets: [
          ["Csapatválasztás", "A képernyő tetején található két legördülő menü segítségével választhatod ki a hazai és a vendég csapatot. Alapértelmezés szerint a mezők üresek, hogy te dönthesd el, kit szeretnél elemezni."],
          ["Csapatszintű adatok", "A választók alatt egy központi kártyán láthatod a csapatok legfontosabb mutatóit:\n  - Helyezés és Bajnoki Pontok: Hol állnak a tabellán és hány pontot gyűjtöttek eddig.\n  - Csapatátlag: A csapat összes játékosának eddigi dobóátlaga.\n  - Forma: Az utolsó 5 mérkőzés eredménye (GY-D-V) színes jelölésekkel, hogy lásd, ki érkezik jobb passzban az összecsapásra."],
          ["Játékosok összehasonlítása", "A csapatadatok alatt két oszlopban jelennek meg a kerettagok a hivatalos ranglistás helyezésük szerint. Minden játékos kártyáján látható a helyezése, a győzelmeiért járó pontjai, az extra teljesítménye (170+, 140+, magas kiszállók) és a pontos meccsátlaga."],
          ["Mire jó ez?", "Segít összeállítani a saját csapatod taktikáját, vagy megtippelni, hogy az ellenfél melyik játékosa jelentheti a legnagyobb veszélyt a következő fordulóban."]
        ]
      },
      {
        title: "8. Rájátszás",
        intro: "Az alapszakasz lezárultával a bajnokság a rájátszással folytatódik. A rendszer az alapszakasz végeredménye és a megadott beállítások alapján automatikusan két ágra bontja a mezőnyt, és egy új tabellát hoz létre.",
        bullets: [
          ["Ágak kialakítása (Felsőház és Alsóház)", "  - Kiesők kezelése: A Liga Beállításokban megadott számu helyezett csapat a rájátszásban már nem vesz részt, kiesnek a további küzdelmekből.\n  - Elosztás elve: A versenyben maradt csapatokat a rendszer megfelezi az alapszakaszban elért helyezésük alapján. A mezőny első fele a Felsőházba (ők küzdenek a bajnoki címért), a második fele pedig az Alsóházba kerül.\n  - Páratlan továbbjutó: Ha a versenyben maradt csapatok száma páratlan (pl. 7 csapat), a rendszer matematikailag a Felsőházat részesíti előnyben. Ilyenkor a Felsőházba kerül a plusz egy csapat (tehát 4 csapat megy a Felsőházba, 3 pedig az Alsóházba)."],
          ["Rájátszás indítása és pontozási módok", "Amikor a főmenüben a \"Rájátszás indítása\" gombra koppintva lezárod az alapszakaszt, a rendszer megkérdezi, hogy milyen pontozási elvvel induljon az új szakasz. Négy lehetőség közül választhatsz:\n  - Összes pontátvitel (szett/leg is): A csapatok minden eddig megszerzett bajnoki pontját, győzelmét, valamint a teljes szett- és legkülönbségét magukkal viszik.\n  - Csak pontátvitel: A csapatok megtartják az alapszakaszban szerzett pontjaikat, viszont a szett- és legarányok, valamint a mérkőzésszámok nullázódnak.\n  - Bónusz pontrendszer: A rájátszást minden csapat 0 pontról és 0-s arányokkal kezdi, kivéve az alapszakasz dobogósait: az 1. helyezett 3 bónuszpontot, a 2. helyezett 2 bónuszpontot, a 3. helyezett pedig 1 bónuszpontot kap indulásként jutalmul.\n  - Tiszta lappal: Teljes nullázás. A Felsőház és az Alsóház minden csapata egyaránt 0 pontról, 0-s szett- és legaránnyal kezdi meg a rájátszást, így mindenki azonos esélyekkel indul a saját ágán."]
        ]
      },
      {
        title: "9. Beállítások",
        intro: "A jobb felső sarokban található fogaskerék ikonra koppintva érheted el az alkalmazás adminisztrációs és technikai felületét. Itt kezelheted a liga alapvető szabályait, a vizuális megjelenést és a háttéradatokat.",
        bullets: [
          ["Adatok frissítése", "Ennek a funkciónak a segítségével újratöltheted a legfrissebb mérkőzésadatokat a szerverről."],
          ["Szezon váltása", "Itt választhatsz a korábbi vagy aktuális szezonok archívumai között. A kiválasztott évre kattintva a rendszer azonnal betölti az adott bajnokság adatait."],
          ["Liga Beállítások", "Itt szabhatod testre a bajnokság alapvető paramétereit. Megadhatod a bajnokságban résztvevő csapatok pontos számát, és beállíthatod, hogy a szezon végén hány csapat számítson kiesőnek. A beállítások csak a saját eszközödön jelennek meg, más eszközökre nincs hatással."],
          ["Kiemelt játékos vagy csapat", "Ezzel a funkcióval személyre szabhatod az alkalmazást. A kiválasztott nevet követően az összes felületen (Csapat Tabella, Egyéni Ranglista, Rekordok) színes kerettel fogja automatikusan kiemelni a kártyát. Ha csapat nevet adsz meg, akkor a csapatban játszó játékosok nevei is kiemelésre kerülnek, így a listákat görgetve azonnal megtalálod a fontos statisztikákat."],
          ["Offline mód", "Az alkalmazás képes internetkapcsolat nélkül is működni. Minden sikeres adatletöltés után a rendszer elmenti a legfrissebb állapotot. Ha nincs internet elérés, az applikáció automatikusan ezeket a mentett adatokat tölti be, így a tabella és a statisztikák bárhol, bármikor elérhetőek maradnak."],
          ["Adatjavító", "Lehetőséged van az esetleges hibás adatok korrigálására. Ennek használatával biztosíthatod, hogy a statisztikák és a rekordok mindig pontosak legyenek. (Excel exportálása lehetőséggel elküldöd egy adott szerverre és ott kerül manuális javításra)"],
          ["Rájátszás törlése (Visszaállítás)", "HA az alapszakasz lezárása után elindítottad a rájátszást, de valamilyen okból vissza szeretnéd állítani (például rossz pont továbbviteli módot választottál, vagy csak véletlenül indítottad el), itt egyetlen gombnyomással törölheted azt. A funkció visszavonja a rájátszás beállításait, és visszaállítja a tabellát az alapszakasz eredeti, lezárás előtti állapotára."],
          ["Excel exportálása", "Készíthetsz egy teljes, részletes statisztikai mentést .xlsx (Excel) formátumban, amelyet továbbküldhetsz vagy archiválhatsz."],
          ["Felület (Témaválasztó)", "Itt válthatsz az alkalmazás különböző színvilágai között (Alap, Pasztell kék, Bézs, Éjszakai, Neumorph), hogy megtaláld a számodra leginkább szemkímélő vagy legesztétikusabb megjelenést.\n A 'Neumorph' stílus modern, térhatású dizájnt kölcsönöz a felületnek, amely különösen jól érvényesül nappali fényviszonyok mellett.\n Továbbá itt aktíválhatod a programba integrált Darts számláló megjelenítését is."]
        ]
      }
    ];

    const bodyHtml = `
      <div class="help-intro-txt">Ez a leírás segít neked eligazodni az alkalmazás funkciói között illetve a pontos szabályokról.</div>
      ${sections.map(sec => {
        const bulletsHtml = (sec.bullets || []).map(([bTitle, bDesc]) => {
          const rawStr = String(bDesc || "");
          const firstBreak = rawStr.indexOf("\n");
          if (firstBreak === -1) {
            return `
              <div class="help-bullet-item">
                <div><span class="help-bullet-title">• ${esc(bTitle)}:</span> ${esc(rawStr)}</div>
              </div>
            `;
          }
          const mainPart = rawStr.slice(0, firstBreak).trim();
          const subPart = rawStr.slice(firstBreak + 1).trim();
          return `
            <div class="help-bullet-item">
              <div><span class="help-bullet-title">• ${esc(bTitle)}:</span> ${esc(mainPart)}</div>
              <div class="help-sub-lines">${esc(subPart)}</div>
            </div>
          `;
        }).join("");

        return `
          <div class="help-acc">
            <div class="help-acc-head">
              <span>${esc(sec.title)}</span>
              <span class="help-acc-arrow">▾</span>
            </div>
            <div class="help-acc-body">
              <div class="help-intro-txt">${esc(sec.intro)}</div>
              ${bulletsHtml}
            </div>
          </div>
        `;
      }).join("")}
    `;

    openModal("Felhasználói Kézikönyv", bodyHtml);

    document.querySelectorAll(".help-acc-head").forEach(head => {
      head.addEventListener("click", () => {
        const box = head.closest(".help-acc");
        if (!box) return;
        box.classList.toggle("open");
        const isNowOpen = box.classList.contains("open");
        const arrow = head.querySelector(".help-acc-arrow");
        if (arrow) arrow.textContent = isNowOpen ? "▴" : "▾";
      });
    });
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
          <div class="muted" style="margin-top:8px;">Szezon: ${esc(st.season)} • Webes nézet 00</div>
        </div>
      `
    );
  }
}

function getPoiStyles() {
  const borderThin = { style: "thin", color: { rgb: "D0D7DE" } };
  const allBorders = { top: borderThin, bottom: borderThin, left: borderThin, right: borderThin };
  const centerAlign = { horizontal: "center", vertical: "center" };
  const leftAlign = { horizontal: "left", vertical: "center" };

  return {
    header: {
      font: { bold: true, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "006400" } },
      alignment: centerAlign,
      border: allBorders
    },
    subHeader: {
      font: { bold: true, color: { rgb: "000000" } },
      fill: { fgColor: { rgb: "D9D9D9" } },
      alignment: centerAlign,
      border: allBorders
    },
    section: {
      font: { bold: true, color: { rgb: "000000" } },
      fill: { fgColor: { rgb: "A6A6A6" } },
      alignment: leftAlign
    },
    relegated: {
      font: { bold: true, color: { rgb: "D32F2F" } },
      alignment: leftAlign
    },
    center: {
      font: { bold: false, color: { rgb: "000000" } },
      alignment: centerAlign,
      border: allBorders
    },
    zebra: {
      font: { bold: false, color: { rgb: "000000" } },
      fill: { fgColor: { rgb: "D9E1F2" } },
      alignment: centerAlign,
      border: allBorders
    },
    decimal: {
      font: { bold: false, color: { rgb: "000000" } },
      alignment: centerAlign,
      numFmt: "0.00",
      border: allBorders
    },
    zebraDecimal: {
      font: { bold: false, color: { rgb: "000000" } },
      fill: { fgColor: { rgb: "D9E1F2" } },
      alignment: centerAlign,
      numFmt: "0.00",
      border: allBorders
    },
    win: {
      font: { bold: true, color: { rgb: "006400" } },
      alignment: centerAlign,
      border: allBorders
    },
    winZebra: {
      font: { bold: true, color: { rgb: "006400" } },
      fill: { fgColor: { rgb: "D9E1F2" } },
      alignment: centerAlign,
      border: allBorders
    },
    changed: {
      font: { bold: true, color: { rgb: "8B0000" } },
      alignment: centerAlign,
      border: allBorders
    }
  };
}

function styledCell(val, style, numFmt) {
  const isNum = typeof val === "number" && Number.isFinite(val);
  const cell = {
    v: isNum ? val : String(val ?? ""),
    t: isNum ? "n" : "s",
    s: style
  };
  if (isNum && numFmt) cell.z = numFmt;
  return cell;
}

function makeSheetFromStyledRows(aoaRows, colWidths) {
  const ws = {};
  const maxR = aoaRows.length;
  let maxC = 0;

  aoaRows.forEach((rowArr, rIdx) => {
    if (rowArr.length > maxC) maxC = rowArr.length;
    rowArr.forEach((cellObj, cIdx) => {
      if (!cellObj) return;
      const addr = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
      ws[addr] = cellObj;
    });
  });

  ws["!ref"] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: Math.max(0, maxR - 1), c: Math.max(0, maxC - 1) }
  });
  ws["!cols"] = colWidths.map(wch => ({ wch }));
  return ws;
}

function buildTabellaExcelRow(rank, sor, isZebra, styles) {
  const s = isZebra ? styles.zebra : styles.center;
  const szettDiff = (sor.sw || 0) - (sor.sl || 0);
  const legDiff = (sor.lw || 0) - (sor.ll || 0);
  return [
    styledCell(Number(rank), s),
    styledCell(sor.team || "", s),
    styledCell(Number(sor.m || 0), s),
    styledCell(Number(sor.gy || 0), s),
    styledCell(Number(sor.d || 0), s),
    styledCell(Number(sor.v || 0), s),
    styledCell(Number(sor.sw || 0), s),
    styledCell(Number(sor.sl || 0), s),
    styledCell(szettDiff >= 0 ? `+${szettDiff}` : `${szettDiff}`, s),
    styledCell(Number(sor.lw || 0), s),
    styledCell(Number(sor.ll || 0), s),
    styledCell(legDiff >= 0 ? `+${legDiff}` : `${legDiff}`, s),
    styledCell(Number(sor.pts || 0), s)
  ];
}

function buildPlayerExcelRow(rank, stat, isZebra, styles) {
  const s = isZebra ? styles.zebra : styles.center;
  const ds = isZebra ? styles.zebraDecimal : styles.decimal;
  const legDiff = (stat.legW || 0) - (stat.legL || 0);
  const diffStr = legDiff > 0 ? `+${legDiff}` : (legDiff < 0 ? `${legDiff}` : "0");
  return [
    styledCell(Number(rank), s),
    styledCell(stat.name || "", s),
    styledCell(stat.team || "", s),
    styledCell(Number(stat.matchesPlayed || 0), s),
    styledCell(Number(stat.pts || 0), s),
    styledCell(Number(stat.legW || 0), s),
    styledCell(Number(stat.legL || 0), s),
    styledCell(diffStr, s),
    styledCell(Number(Number(stat.avg || 0).toFixed(2)), ds, "0.00"),
    styledCell(Number(stat.d170 || 0), s),
    styledCell(Number(stat.d140 || 0), s),
    styledCell(Number(stat.do100 || 0), s),
    styledCell(Number(stat.co70 || 0), s)
  ];
}

function formatXlsxTimestamp() {
  const now = new Date();
  const pad = n => String(n).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function triggerBlobDownload(outBuf, fileName, mimeType) {
  const blob = new Blob([outBuf], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    URL.revokeObjectURL(url);
  }, 15000);
}

async function deliverXlsxWorkbook(wb, fileName) {
  const outBuf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

  try {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof File === "function") {
      const file = new File([outBuf], fileName, { type: mimeType });
      const shareData = { files: [file], title: fileName };
      const canShare = typeof navigator.canShare !== "function" || navigator.canShare(shareData);
      if (canShare) {
        await navigator.share(shareData);
        return;
      }
    }
  } catch (err) {
    if (err && err.name === "AbortError") {
      return;
    }
  }

  triggerBlobDownload(outBuf, fileName, mimeType);
}

async function exportExcelData() {
  const d = st.data;
  if (!d) return;
  if (typeof XLSX === "undefined") {
    openModal("Hiba", `<div style="font-size:0.84rem;">Az Excel exportáló modul még nem töltődött be. Frissíts rá az oldalra!</div>`);
    return;
  }

  const styles = getPoiStyles();
  const wb = XLSX.utils.book_new();
  const ts = d.teamStandings || {};
  const isPlayoffActive = Boolean(ts.hasPlayoff && !st.playoffCleared);

  const h1Labels = [
    "Helyezés", "Csapat", "Mérkőzés", "Győzelem", "Döntetlen", "Vereség",
    "Nyert szett", "Vesztett szett", "Szett különbség",
    "Nyert leg", "Vesztett leg", "Leg különbség", "Pont"
  ];
  const headerRow1 = h1Labels.map(lbl => styledCell(lbl, styles.header));

  const sheet1Name = isPlayoffActive ? "Rájátszás Állása" : "Csapat Tabella";
  const rows1 = [headerRow1];

  if (!isPlayoffActive) {
    (ts.baseRows || []).forEach((sor, idx) => {
      rows1.push(buildTabellaExcelRow(idx + 1, sor, idx % 2 === 1, styles));
    });
  } else {
    const upper = ts.playoffUpper || [];
    const lower = ts.playoffLower || [];

    rows1.push([styledCell(`FELSŐ ÁG (1-${upper.length}. HELY)`, styles.section)]);
    upper.forEach((sor, idx) => {
      rows1.push(buildTabellaExcelRow(idx + 1, sor, idx % 2 === 1, styles));
    });

    rows1.push([]);
    rows1.push([styledCell(`ALSÓ ÁG (${upper.length + 1}-${upper.length + lower.length}. HELY)`, styles.section)]);
    lower.forEach((sor, idx) => {
      rows1.push(buildTabellaExcelRow(upper.length + idx + 1, sor, idx % 2 === 1, styles));
    });

    if (ts.relegatedTeam) {
      rows1.push([]);
      rows1.push([styledCell(`KIESETT CSAPAT: ${ts.relegatedTeam}`, styles.relegated)]);
    }
  }
  XLSX.utils.book_append_sheet(wb, makeSheetFromStyledRows(rows1, Array(13).fill(18)), sheet1Name);

  const rowsArchive = [headerRow1];
  (ts.baseRows || []).forEach((sor, idx) => {
    rowsArchive.push(buildTabellaExcelRow(idx + 1, sor, idx % 2 === 1, styles));
  });
  XLSX.utils.book_append_sheet(wb, makeSheetFromStyledRows(rowsArchive, Array(13).fill(18)), "Alapszakasz Archívum");

  const h2Labels = [
    "Helyezés", "Név", "Csapat", "Mérkőzés", "Pont",
    "Nyert leg", "Vesztett leg", "Leg különbség", "Átlag",
    "170+", "140+", "DO 100+", "DO 70+"
  ];
  const headerRow2 = h2Labels.map(lbl => styledCell(lbl, styles.header));
  const jatekosok = d.players || [];

  const rowsRank = [headerRow2];
  jatekosok.forEach((stat, idx) => {
    rowsRank.push(buildPlayerExcelRow(idx + 1, stat, idx % 2 === 1, styles));
  });
  XLSX.utils.book_append_sheet(wb, makeSheetFromStyledRows(rowsRank, [12, 24, 18, 13, 11, 13, 14, 15, 12, 10, 10, 11, 11]), "Egyéni Ranglista");

  const rowsAlpha = [headerRow2];
  const nevsorJatekosok = [...jatekosok].sort((a, b) => a.name.localeCompare(b.name, "hu"));
  nevsorJatekosok.forEach((stat, idx) => {
    const origRank = jatekosok.findIndex(x => makePlayerKey(x.name, x.team) === makePlayerKey(stat.name, stat.team)) + 1;
    rowsAlpha.push(buildPlayerExcelRow(origRank, stat, idx % 2 === 1, styles));
  });
  XLSX.utils.book_append_sheet(wb, makeSheetFromStyledRows(rowsAlpha, [12, 24, 18, 13, 11, 13, 14, 15, 12, 10, 10, 11, 11]), "Névsor");

  const resolver = cachedContext?.resolver || (n => normName(n));
  const groupedRounds = new Map();
  for (const m of (d.rawMatches || [])) {
    const rName = String(m.forduloNev || "Forduló").trim();
    if (!groupedRounds.has(rName)) groupedRounds.set(rName, []);
    groupedRounds.get(rName).push(m);
  }

  const usedSheetNames = new Set(wb.SheetNames);
  groupedRounds.forEach((meccsek, rName) => {
    let safeName = rName.replace(/[\*\?\/\\\:\[\]]/g, " ").trim().slice(0, 31) || "Forduló";
    let suffix = 2;
    while (usedSheetNames.has(safeName)) {
      const tail = `_${suffix++}`;
      safeName = `${rName.replace(/[\*\?\/\\\:\[\]]/g, " ").trim().slice(0, 31 - tail.length)}${tail}`;
    }
    usedSheetNames.add(safeName);

    const roundRows = [];
    for (const meccs of meccsek) {
      let hLegs = 0;
      let vLegs = 0;
      for (const reszlet of (meccs.meccsek || [])) {
        const lr = parsePair(reszlet?.eredmeny);
        if (lr) {
          hLegs += lr.a;
          vLegs += lr.b;
        }
      }
      const legArany = `${hLegs} : ${vLegs}`;
      const hTeam = normTeam(meccs.hazai_csapat);
      const vTeam = normTeam(meccs.vendeg_csapat);

      roundRows.push([
        styledCell(`${hTeam} vs ${vTeam}`, styles.header),
        styledCell("", styles.header),
        styledCell("", styles.header),
        styledCell(legArany, styles.header),
        styledCell("", styles.header),
        styledCell("", styles.header),
        styledCell(meccs.papir_vegeredmeny || "", styles.header)
      ]);

      const subLabels = ["Hazai játékos", "Hazai extrák", "Hazai átlag", "Eredmény", "Vendég játékos", "Vendég extrák", "Vendég átlag"];
      roundRows.push(subLabels.map(lbl => styledCell(lbl, styles.subHeader)));

      const kiirottHazaiExtrak = new Set();
      const kiirottVendegExtrak = new Set();
      const extrasList = Array.isArray(meccs.statisztikak) ? meccs.statisztikak : [];

      const formatExtraForPlayer = (rawPlayer, teamHint, writtenSet) => {
        if (!rawPlayer || isPairName(rawPlayer)) return "";
        const hivatalos = resolver(rawPlayer, teamHint);
        if (!hivatalos || writtenSet.has(hivatalos)) return "";
        writtenSet.add(hivatalos);
        const stat = extrasList.find(s =>
          resolver(s.nev, s.csapat).trim() === hivatalos.trim() &&
          (!s.csapat || normTeam(s.csapat) === teamHint)
        );
        if (!stat) return "";
        const parts = [];
        if (Number(stat.d_170 || 0) > 0) parts.push(Number(stat.d_170) > 1 ? `${stat.d_170}x 170+` : "170+");
        if (Number(stat.d_140 || 0) > 0) parts.push(Number(stat.d_140) > 1 ? `${stat.d_140}x 140+` : "140+");
        if (Number(stat.do_100 || 0) > 0) parts.push(Number(stat.do_100) > 1 ? `${stat.do_100}x DO100+` : "DO100+");
        if (Number(stat.co_70 || 0) > 0) parts.push(Number(stat.co_70) > 1 ? `${stat.co_70}x DO70+` : "DO70+");
        return parts.join(", ");
      };

      (meccs.meccsek || []).forEach((reszlet, mIdx) => {
        const isZebra = mIdx % 2 === 1;
        const baseStyle = isZebra ? styles.zebra : styles.center;
        const baseDecStyle = isZebra ? styles.zebraDecimal : styles.decimal;
        const lr = parsePair(reszlet?.eredmeny);
        const hWin = lr ? lr.a > lr.b : false;
        const vWin = lr ? lr.b > lr.a : false;

        const hStyle = hWin ? (isZebra ? styles.winZebra : styles.win) : baseStyle;
        const vStyle = vWin ? (isZebra ? styles.winZebra : styles.win) : baseStyle;

        const hNameDisp = isPairName(reszlet.hazai) ? normName(reszlet.hazai) : resolver(reszlet.hazai, hTeam);
        const vNameDisp = isPairName(reszlet.vendeg) ? normName(reszlet.vendeg) : resolver(reszlet.vendeg, vTeam);

        const hExtraText = formatExtraForPlayer(reszlet.hazai, hTeam, kiirottHazaiExtrak);
        const vExtraText = formatExtraForPlayer(reszlet.vendeg, vTeam, kiirottVendegExtrak);

        roundRows.push([
          styledCell(hNameDisp || "", hStyle),
          styledCell(hExtraText, baseStyle),
          styledCell(Number(Number(reszlet.h_atlag || 0).toFixed(2)), baseDecStyle, "0.00"),
          styledCell(reszlet.eredmeny || "", baseStyle),
          styledCell(vNameDisp || "", vStyle),
          styledCell(vExtraText, baseStyle),
          styledCell(Number(Number(reszlet.v_atlag || 0).toFixed(2)), baseDecStyle, "0.00")
        ]);
      });

      roundRows.push([]);
    }

    XLSX.utils.book_append_sheet(
      wb,
      makeSheetFromStyledRows(roundRows, [26, 22, 14, 14, 26, 22, 14]),
      safeName
    );
  });

  await deliverXlsxWorkbook(wb, `PDL_Export_${formatXlsxTimestamp()}.xlsx`);
}

async function exportManualFixesToExcel() {
  const edits = st.fixerEdits || {};
  const baseMatches = cachedContext?.baseRawMatches || [];
  if (typeof XLSX === "undefined") {
    openModal("Hiba", `<div style="font-size:0.84rem;">Az Excel exportáló modul még nem töltődött be.</div>`);
    return;
  }

  const changes = [];
  for (const m of baseMatches) {
    const rName = m.forduloNev || "";
    const hCs = m.hazai_csapat || "";
    const vCs = m.vendeg_csapat || "";
    for (const g of (m.meccsek || [])) {
      const key = `${rName}|${hCs}|${vCs}|${g.hazai}|${g.vendeg}`;
      const ov = edits[key];
      if (!ov) continue;
      const origRes = String(g.eredmeny || "");
      const newRes = ov.result !== undefined ? String(ov.result) : origRes;
      const origH = Number(g.h_atlag || 0);
      const newH = ov.hAvg !== undefined ? (Number(String(ov.hAvg).replace(",", ".")) || 0) : origH;
      const origV = Number(g.v_atlag || 0);
      const newV = ov.vAvg !== undefined ? (Number(String(ov.vAvg).replace(",", ".")) || 0) : origV;

      if (origRes !== newRes || origH !== newH || origV !== newV) {
        changes.push({
          fordulo: rName,
          csapatok: `${normTeam(hCs)} vs ${normTeam(vCs)}`,
          jatekosok: `${normName(g.hazai)} - ${normName(g.vendeg)}`,
          origRes,
          newRes,
          origH,
          newH,
          origV,
          newV
        });
      }
    }
  }

  if (!changes.length) {
    openModal("Értesítés", `<div style="font-size:0.84rem;">Nincs rögzített kézi módosítás az exportáláshoz.</div>`);
    return;
  }

  const styles = getPoiStyles();
  const wb = XLSX.utils.book_new();
  const headers = [
    "Forduló", "Csapatok", "Játékosok",
    "Meccslap eredmény", "Módosított eredmény",
    "Meccslap hazai átlag", "Módosított hazai átlag",
    "Meccslap vendég átlag", "Módosított vendég átlag"
  ];
  const rows = [headers.map(h => styledCell(h, styles.header))];

  changes.forEach((c, idx) => {
    const s = idx % 2 === 1 ? styles.zebra : styles.center;
    rows.push([
      styledCell(c.fordulo, s),
      styledCell(c.csapatok, s),
      styledCell(c.jatekosok, s),
      styledCell(c.origRes, s),
      styledCell(c.newRes, c.origRes !== c.newRes ? styles.changed : s),
      styledCell(c.origH, s),
      styledCell(c.newH, c.origH !== c.newH ? styles.changed : s),
      styledCell(c.origV, s),
      styledCell(c.newV, c.origV !== c.newV ? styles.changed : s)
    ]);
  });

  XLSX.utils.book_append_sheet(wb, makeSheetFromStyledRows(rows, Array(9).fill(22)), "Adatjavítások");
  await deliverXlsxWorkbook(wb, `PDL_Javitasok_${formatXlsxTimestamp()}.xlsx`);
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

function findHighlightedPlayer() {
  const fav = String(st.favoriteName || "").trim().toLowerCase();
  const players = st.data?.players || [];
  if (!fav || !players.length) return null;

  const allTeamNames = new Set([
    ...(st.data?.teamStandings?.baseRows || []).map(x => String(x.team || "").trim().toLowerCase()),
    ...players.map(x => String(x.team || "").trim().toLowerCase())
  ]);
  if (allTeamNames.has(fav)) return null;

  const exact = players.find(p => String(p.name || "").trim().toLowerCase() === fav);
  if (exact) return exact;

  return players.find(p => String(p.name || "").toLowerCase().includes(fav)) || null;
}

function findHighlightedTeam(activeTeamTable) {
  const fav = String(st.favoriteName || "").trim().toLowerCase();
  if (!fav) return null;

  const exactInTable = activeTeamTable.find(t => String(t.team || "").trim().toLowerCase() === fav);
  if (exactInTable) return normTeam(exactInTable.team);

  const partialInTable = activeTeamTable.find(t => String(t.team || "").toLowerCase().includes(fav));
  if (partialInTable) return normTeam(partialInTable.team);

  const allTeams = Array.from(new Set([
    ...(st.data?.teamStandings?.baseRows || []).map(x => normTeam(x.team)),
    ...(st.data?.players || []).map(x => normTeam(x.team))
  ])).filter(Boolean);

  return allTeams.find(t => t.toLowerCase().includes(fav)) || null;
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

function renderRingSvg(val, maxVal, strokeColor) {
  const r = 19;
  const circ = 2 * Math.PI * r;
  const ratio = Math.max(0, Math.min(1, Number(val || 0) / (maxVal || 100)));
  const dash = (circ * ratio).toFixed(1);
  return `
    <svg viewBox="0 0 46 46" width="46" height="46" style="position:absolute;inset:0;transform:rotate(-90deg);">
      <circle cx="23" cy="23" r="${r}" fill="none" stroke="rgba(121,85,72,0.18)" stroke-width="4.5" />
      <circle cx="23" cy="23" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="4.5" stroke-dasharray="${dash} ${circ.toFixed(1)}" stroke-linecap="round" />
    </svg>
  `;
}

function renderFormBadges(codes) {
  const list = (codes || []).slice(-5);
  if (!list.length) return `<span class="muted">-</span>`;
  return `<div class="my-form-badges">` + list.map(code => {
    const bg = code === "GY" ? "#2e7d32" : (code === "V" ? "#c62828" : "#8c96a6");
    return `<span class="my-form-badge" style="background:${bg};">${esc(code)}</span>`;
  }).join("") + `</div>`;
}

function getTeamRecentForm(tName, rawMatches) {
  const resList = [];
  for (const m of (rawMatches || [])) {
    const ht = normTeam(m.hazai_csapat);
    const vt = normTeam(m.vendeg_csapat);
    const pr = parsePair(m.papir_vegeredmeny);
    if (!pr) continue;
    if (ht === tName) resList.push(pr.a > pr.b ? "GY" : (pr.a < pr.b ? "V" : "D"));
    else if (vt === tName) resList.push(pr.b > pr.a ? "GY" : (pr.b < pr.a ? "V" : "D"));
  }
  return resList.slice(-5);
}

function renderHome() {
  const out = document.getElementById("home-out");
  const d = st.data;
  if (!out || !d || !d.players.length) return;

  const lastRound = d.rawMatches.length ? (d.rawMatches[d.rawMatches.length - 1].forduloNev || "") : "";
  const lastRoundMatches = d.rawMatches.filter(m => (m.forduloNev || "") === lastRound);

  let bestRoundAvg = null;
  let bestRoundExtra = null;
  let bestRound140 = null;

  for (const m of lastRoundMatches) {
    const ht = normTeam(m.hazai_csapat);
    const vt = normTeam(m.vendeg_csapat);
    for (const g of (m.meccsek || [])) {
      if (isPairName(g.hazai) || isPairName(g.vendeg)) continue;
      const ha = Number(g.h_atlag || 0);
      const va = Number(g.v_atlag || 0);
      if (ha > 0 && (!bestRoundAvg || ha > bestRoundAvg.val)) bestRoundAvg = { name: normName(g.hazai), team: ht, val: ha };
      if (va > 0 && (!bestRoundAvg || va > bestRoundAvg.val)) bestRoundAvg = { name: normName(g.vendeg), team: vt, val: va };
    }
    for (const s of (m.statisztikak || [])) {
      const ex = (Number(s.d_170 || 0) * 2) + (Number(s.do_100 || 0) * 2) + (Number(s.d_140 || 0) * 1) + (Number(s.co_70 || 0) * 1);
      if (ex > 0 && (!bestRoundExtra || ex > bestRoundExtra.val)) bestRoundExtra = { name: normName(s.nev), team: normTeam(s.csapat), val: ex };
      const c140 = Number(s.d_140 || 0);
      if (c140 > 0 && (!bestRound140 || c140 > bestRound140.val)) bestRound140 = { name: normName(s.nev), team: normTeam(s.csapat), val: c140 };
    }
  }

  const top3 = d.players.slice(0, 3);
  const medals = ["🥇", "🥈", "🥉"];
  const showPlayoffBanner = isRegularSeasonFinished();
  const favPlayer = findHighlightedPlayer();
  const favInTop3 = favPlayer ? top3.some(p => makePlayerKey(p.name, p.team) === makePlayerKey(favPlayer.name, favPlayer.team)) : false;

  const favForm = favPlayer
    ? [...(favPlayer.historyMatches || [])].reverse().slice(-5).map(m => m.win ? "GY" : "V")
    : [];

  const activeTeamTable = (d.teamStandings?.hasPlayoff && !st.showBaseArchive)
    ? [...(d.teamStandings?.playoffUpper || []), ...(d.teamStandings?.playoffLower || [])]
    : (d.teamStandings?.baseRows || []);

  const selectedTeamOnly = !favPlayer ? findHighlightedTeam(activeTeamTable) : null;
  const favTeamName = favPlayer ? normTeam(favPlayer.team) : (selectedTeamOnly || "");
  const favTeamIdx = favTeamName
    ? activeTeamTable.findIndex(t => normTeam(t.team).toLowerCase() === favTeamName.toLowerCase())
    : -1;
  const favTeamRow = favTeamIdx >= 0 ? activeTeamTable[favTeamIdx] : { team: favTeamName };
  const favTeamRank = favTeamIdx >= 0 ? favTeamIdx + 1 : 1;

  const favTeamAvg = favTeamName ? calcRealTeamAvg(favTeamName, d.rawMatches) : 0;
  const favTeamForm = favTeamName ? getTeamRecentForm(favTeamName, d.rawMatches) : [];

  const teammates = favTeamName
    ? d.players
        .filter(p => normTeam(p.team).toLowerCase() === favTeamName.toLowerCase())
        .sort((a, b) => (b.pts - a.pts) || (b.diff - a.diff) || (b.avg - a.avg) || a.name.localeCompare(b.name, "hu"))
    : [];

  const hasAnyFav = Boolean(favPlayer || favTeamName);
  const myStatSectionHtml = hasAnyFav ? `
    <div class="dash-sec-title">SAJÁT STATISZTIKA</div>
    <div class="dash-stack">
      ${favPlayer ? `
        <div class="my-stat-card" data-jump="ranking">
          <div class="my-ring-wrap">
            <div class="my-ring-box">
              ${renderRingSvg(favPlayer.avg, 100, "#6d4c41")}
              <span class="my-ring-val">${fmtOneDec(favPlayer.avg)}</span>
            </div>
            <div class="my-ring-lbl">ÁTLAG</div>
          </div>
          <div class="my-stat-main">
            <div class="my-stat-title">${esc(favPlayer.name)}</div>
            ${renderFormBadges(favForm)}
          </div>
          <div class="my-rank-side">
            <div class="my-rank-num">${favPlayer.rank}.</div>
            <div class="my-rank-lbl">Hely</div>
          </div>
        </div>
      ` : ""}

      ${favTeamName ? `
        <div class="my-stat-card" data-jump="standings">
          <div class="my-ring-wrap">
            <div class="my-ring-box">
              ${renderRingSvg(favTeamAvg, 100, "#6d4c41")}
              <span class="my-ring-val">${fmtOneDec(favTeamAvg)}</span>
            </div>
            <div class="my-ring-lbl">CSAPAT ÁTLAG</div>
          </div>
          <div class="my-stat-main">
            <div class="my-stat-title">${esc(favTeamRow.team || favTeamName)}</div>
            ${renderFormBadges(favTeamForm)}
          </div>
          <div class="my-rank-side">
            <div class="my-rank-num">${favTeamRank === 1 ? `<span class="medal">🥇</span>` : ""}${favTeamRank}.</div>
            <div class="my-rank-lbl">Hely</div>
          </div>
        </div>
      ` : ""}
    </div>
  ` : "";

  out.innerHTML = `
    ${showPlayoffBanner ? `
      <div class="start-playoff-banner">
        <button type="button" class="start-playoff-btn" id="home-start-playoff-btn">
          <span>▶</span>
          <span>RÁJÁTSZÁS INDÍTÁSA</span>
        </button>
      </div>
    ` : ""}

    ${st.showScorerBtn ? `
      <div class="scorer-launch-banner">
        <button type="button" class="scorer-launch-btn" id="home-open-scorer-btn">
          <span>🎯</span>
          <span>DARTS SZÁMLÁLÓ</span>
        </button>
      </div>
    ` : ""}

    ${myStatSectionHtml}

    <div class="dash-sec-title">A HÉT JÁTÉKOSAI (${esc(lastRound)})</div>
    <div class="dash-stack">
      ${bestRoundAvg ? `
        <div class="hero-card grad-gold" data-jump="records">
          <div class="hero-left">
            <div class="hero-icon">🏆</div>
            <div style="min-width:0;">
              <div class="hero-name">${esc(bestRoundAvg.name)}</div>
              <div class="hero-sub-team">${esc(bestRoundAvg.team)}</div>
              <div class="hero-sub-cat">Legmagasabb Átlag</div>
            </div>
          </div>
          <div class="hero-val">${fmtAvg(bestRoundAvg.val)}</div>
        </div>
      ` : ""}
      ${bestRoundExtra ? `
        <div class="hero-card grad-red" data-jump="records">
          <div class="hero-left">
            <div class="hero-icon">🔥</div>
            <div style="min-width:0;">
              <div class="hero-name">${esc(bestRoundExtra.name)}</div>
              <div class="hero-sub-team">${esc(bestRoundExtra.team)}</div>
              <div class="hero-sub-cat">Legtöbb Extra Pont</div>
            </div>
          </div>
          <div class="hero-val">${bestRoundExtra.val} pont</div>
        </div>
      ` : ""}
      ${bestRound140 ? `
        <div class="hero-card grad-green" data-jump="records">
          <div class="hero-left">
            <div class="hero-icon">🎯</div>
            <div style="min-width:0;">
              <div class="hero-name">${esc(bestRound140.name)}</div>
              <div class="hero-sub-team">${esc(bestRound140.team)}</div>
              <div class="hero-sub-cat">Legtöbb 140+</div>
            </div>
          </div>
          <div class="hero-val">${bestRound140.val} db</div>
        </div>
      ` : ""}
    </div>

    <div class="dash-sec-title">LIGA LEGJOBBJAI (TOP 3)</div>
    <div class="top3-card grad-purple" data-jump="ranking">
      <div class="top3-header-row">
        <div class="top3-header-icon">⚑</div>
        <span>Egyéni Ranglista</span>
      </div>
      ${top3.map((p, i) => `
        <div class="top3-row">
          <div class="top3-left">
            <span>${medals[i] || ""}</span>
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.name)}</span>
          </div>
          <div class="hero-val">${p.pts} pont</div>
        </div>
      `).join("")}
      ${favPlayer && !favInTop3 ? `
        <div class="top3-fav-divider"></div>
        <div class="top3-row" style="padding-bottom:0;">
          <div class="top3-left">
            <span class="top3-fav-rank">${favPlayer.rank}.</span>
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(favPlayer.name)}</span>
          </div>
          <div class="top3-fav-pill">${favPlayer.pts} pont</div>
        </div>
      ` : ""}
    </div>

    ${favTeamName && teammates.length ? `
      <div class="dash-sec-title">CSAPATTÁRSAK RANGSORA</div>
      <div class="top3-card grad-slate" data-jump="ranking">
        <div class="top3-header-row">
          <div class="top3-header-icon">👥</div>
          <span>${esc(favTeamRow.team || favTeamName)}</span>
        </div>
        ${teammates.map(tm => `
          <div class="mate-row">
            <div class="mate-left">
              <span class="mate-rank">${tm.rank}.</span>
              <span class="mate-name">${esc(tm.name)}</span>
            </div>
            <div class="mate-right">
              <div class="mate-pts">${tm.pts} pont</div>
              <div class="mate-legs">${tm.legW}:${tm.legL} (${fmtDiff(tm.diff)})</div>
            </div>
          </div>
        `).join("")}
      </div>
    ` : ""}
  `;

  document.getElementById("home-start-playoff-btn")?.addEventListener("click", triggerStartPlayoff);
  document.getElementById("home-open-scorer-btn")?.addEventListener("click", () => switchView("scorer"));

  out.querySelectorAll("[data-jump]").forEach(el => {
    el.addEventListener("click", () => switchView(el.dataset.jump));
  });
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

let cachedTeamOptions = [];
let cachedAllTeams = [];
let cachedRecordTypeOptions = [];
let cachedRecordPlayerOptions = [];

function fillTeams(players) {
  const tLbl = document.getElementById("team-picker-label");
  const prev = st.team;
  const list = Array.from(new Set(players.map(p => p.team).filter(Boolean))).sort((a, b) => a.localeCompare(b, "hu"));
  st.team = list.includes(prev) ? prev : "";
  cachedTeamOptions = [{ value: "", label: "Minden csapat" }, ...list.map(t => ({ value: t, label: t }))];
  if (tLbl) tLbl.textContent = st.team || "Minden csapat";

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

function fillRecordSelectors(players) {
  const types = st.recTab === "individual" ? IND_RECORD_TYPES : TEAM_RECORD_TYPES;
  if (!types.includes(st.recType)) st.recType = types[0];
  cachedRecordTypeOptions = types.map(t => ({ value: t, label: t }));
  const typeLbl = document.getElementById("rec-type-label");
  if (typeLbl) typeLbl.textContent = st.recType;

  const pFilter = document.getElementById("rec-player-filter");
  if (pFilter) pFilter.style.display = st.recTab === "individual" ? "flex" : "none";

  const searchInp = document.getElementById("rec-player-search");
  if (searchInp) searchInp.placeholder = "Játékos keresése";

  if (st.recTab === "individual") {
    const q = st.recPlayerQuery.trim().toLowerCase();
    const filtered = players
      .filter(p => !q || `${p.name} ${p.team}`.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, "hu") || a.team.localeCompare(b.team, "hu"));
    const dupNames = new Set();
    const seenN = new Set();
    filtered.forEach(p => {
      const nl = p.name.toLowerCase();
      if (seenN.has(nl)) dupNames.add(nl);
      seenN.add(nl);
    });
    cachedRecordPlayerOptions = [
      { value: "", label: "Összes játékos" },
      ...filtered.map(p => ({
        value: makePlayerKey(p.name, p.team),
        label: dupNames.has(p.name.toLowerCase()) ? `${p.name} (${p.team})` : p.name
      }))
    ];
    const selObj = cachedRecordPlayerOptions.find(o => o.value === st.recSelectedPlayer);
    const pLbl = document.getElementById("rec-player-label");
    if (pLbl) pLbl.textContent = selObj ? selObj.label : "Összes játékos";
  }
}

function renderRanglista() {
  const out = document.getElementById("ranglista-out");
  const d = st.data;
  if (!d) {
    out.textContent = "Nem sikerült betölteni.";
    return;
  }

  const q = st.q.trim().toLowerCase();
  let rows = d.players.filter(p => {
    if (st.tab === "Férfi" && p.sex !== "Férfi") return false;
    if (st.tab === "Női" && p.sex !== "Női") return false;
    if (st.team && p.team !== st.team) return false;
    if (q && !`${p.name} ${p.team}`.toLowerCase().includes(q)) return false;
    return true;
  });

  if (st.tab === "Névsor") {
    rows = [...rows].sort((a, b) => a.name.localeCompare(b.name, "hu") || a.team.localeCompare(b.team, "hu"));
  }

  if (!rows.length) {
    out.textContent = "Nincs találat.";
    return;
  }

  const histCat = st.tab === "Névsor" ? "Összes" : st.tab;
  const catHistMap = d.rankHistory?.[histCat] || new Map();

  const head = `
    <div class="col-head">
      <div>#</div>
      <div>Név</div>
      <div class="metrics">
        <div class="m-diff">L+/-</div>
        <div class="m-avg">Átl</div>
        <div class="m-pts">P</div>
      </div>
    </div>
  `;

  const body = rows.map((p, idx) => {
    const pos = st.tab === "Névsor" ? p.rank : (idx + 1);
    const pk = makePlayerKey(p.name, p.team);
    const isOpen = st.expandedName === pk;
    const ptsHistory = catHistMap.get(pk) || catHistMap.get(p.name.toLowerCase()) || [];
    const favCls = isFavoriteMatch(p.name, p.team) ? "fav-highlight" : "";

    let detailsHtml = "";
    if (isOpen) {
      const topBlock = st.showMatchesInCard
        ? `<div class="match-history-list">${p.historyMatches.map(m => `
            <div class="mh-row">
              <div class="mh-round">${esc(extractRoundLabel(m.round, 0))}</div>
              <div class="mh-opp">${esc(m.opp)}</div>
              <div class="mh-res ${m.win ? "win" : ""}">${esc(m.res)}</div>
              <div class="mh-avg">${fmtAvg(m.avg)}</div>
            </div>
          `).join("")}</div>`
        : `<div class="badges-row">
            <div class="stat-badge sb-win"><div class="sb-lbl">Győzelem</div><div class="sb-val">${p.wins}/${p.matchesPlayed}</div></div>
            <div class="stat-badge sb-170"><div class="sb-lbl">170+</div><div class="sb-val">${p.d170}</div></div>
            <div class="stat-badge sb-140"><div class="sb-lbl">140+</div><div class="sb-val">${p.d140}</div></div>
            <div class="stat-badge sb-do100"><div class="sb-lbl">DO 100+</div><div class="sb-val">${p.do100}</div></div>
            <div class="stat-badge sb-co70"><div class="sb-lbl">DO 70+</div><div class="sb-val">${p.co70}</div></div>
          </div>`;

      detailsHtml = `
        <div class="p-details">
          ${topBlock}
          ${renderRankSvg(ptsHistory)}
        </div>
      `;
    }

    return `
      <div class="p-card neu-card ${favCls}" data-player="${esc(pk)}">
        <div class="p-row-top">
          <div class="rank-wrap">
            <div class="rank-main">${medal(pos)}</div>
            ${trendHtml(p.trend)}
          </div>
          <div class="p-info">
            <div class="p-name">${esc(p.name)}</div>
            <div class="p-team">${esc(p.team || "-")}</div>
          </div>
          <div class="metrics">
            <div class="m-diff">${fmtDiff(p.diff)}</div>
            <div class="m-avg">${fmtAvg(p.avg)}</div>
            <div class="m-pts">${p.pts}</div>
          </div>
        </div>
        ${detailsHtml}
      </div>
    `;
  }).join("");

  out.innerHTML = head + `<div class="p-list">${body}</div>`;

  out.querySelectorAll(".p-card").forEach(card => {
    card.addEventListener("click", () => {
      const pk = card.dataset.player;
      st.expandedName = st.expandedName === pk ? null : pk;
      renderRanglista();
    });
  });
}

function renderTeamCardHtml(pos, t) {
  const isOpen = st.expandedTeam === t.team;
  const favCls = isFavoriteMatch("", t.team) ? "fav-highlight" : "";
  const szDiff = t.sw - t.sl;
  const lDiff = t.lw - t.ll;
  const szStr = szDiff > 0 ? `+${szDiff}` : `${szDiff}`;
  const szCls = szDiff >= 0 ? "pos" : "neg";

  if (!st.teamDetailed) {
    const historyItems = [...t.matchesPlayedList].reverse().map(m => `
      <div class="team-sub-item">
        <div class="team-sub-left">
          <span class="team-sub-dot"></span>
          <span class="team-sub-opp">${esc(m.opp)}</span>
        </div>
        <span class="team-sub-score">${esc(m.score)}</span>
      </div>
    `).join("");

    return `
      <div class="team-card neu-card ${favCls}" data-team="${esc(t.team)}">
        <div class="team-row-compact">
          <div class="rank-wrap">
            <div class="rank-main">${medal(pos)}</div>
            ${trendHtml(t.trend)}
          </div>
          <div class="team-name-txt">${esc(t.team)}</div>
          <div class="tc-m">${t.m}</div>
          <div class="tc-gy">${t.gy}</div>
          <div class="tc-d">${t.d}</div>
          <div class="tc-v">${t.v}</div>
          <div class="tc-sz ${szCls}">${szStr}</div>
          <div class="tc-l">${lDiff}</div>
          <div class="tc-pts">${t.pts}</div>
        </div>
        ${isOpen ? `
          <div class="team-expand-box">
            <div class="team-expand-title">MÉRKŐZÉSEK</div>
            <div class="team-sub-list">${historyItems || `<div class="muted">Nincs lejátszott meccs.</div>`}</div>
          </div>
        ` : ""}
      </div>
    `;
  }

  const winPct = t.m > 0 ? Math.round((t.gy / t.m) * 100) : 0;
  const drawPct = t.m > 0 ? Math.round((t.d / t.m) * 100) : 0;
  const rosterItems = (t.players || []).map(pName => `
    <div class="team-sub-item">
      <div class="team-sub-left">
        <span class="team-sub-dot"></span>
        <span class="team-sub-opp">${esc(pName)}</span>
      </div>
    </div>
  `).join("");

  return `
    <div class="team-card neu-card ${favCls}" data-team="${esc(t.team)}">
      <div class="team-detail-top">
        <div class="rank-wrap">
          <div class="rank-main">${medal(pos)}</div>
          ${trendHtml(t.trend)}
          <span class="team-detail-name">${esc(t.team)}</span>
        </div>
        <span class="team-detail-pts">${t.pts} pont</span>
      </div>
      <div class="team-detail-stats">
        <div><div class="tds-lbl">MÉRKŐZÉS</div><div class="tds-val">${t.m}</div></div>
        <div><div class="tds-lbl">GY / D / V</div><div class="tds-val">${t.gy} / ${t.d} / ${t.v}</div></div>
        <div><div class="tds-lbl">SZETTEK</div><div class="tds-val">${t.sw}:${t.sl}</div><div class="tds-sub">(${szStr})</div></div>
        <div><div class="tds-lbl">LEGEK</div><div class="tds-val">${t.lw}:${t.ll}</div><div class="tds-sub">(${lDiff > 0 ? "+" : ""}${lDiff})</div></div>
      </div>
      <div class="wr-head">
        <span class="muted">Győzelmi arány</span>
        <span style="color:var(--accent);">${winPct}%</span>
      </div>
      <div class="wr-track">
        <div class="wr-fill-win" style="width:${winPct}%;"></div>
        <div class="wr-fill-draw" style="width:${drawPct}%;"></div>
      </div>
      ${isOpen ? `
        <div class="team-expand-box">
          <div class="team-expand-title">CSAPATTAGOK</div>
          <div class="team-sub-list">${rosterItems || `<div class="muted">Nincs rögzített játékosnév.</div>`}</div>
        </div>
      ` : ""}
    </div>
  `;
}

function renderCsapat() {
  const out = document.getElementById("csapat-out");
  const playoffRow = document.getElementById("playoff-toggle-row");
  const playoffBtn = document.getElementById("playoff-mode-btn");
  const playoffLbl = document.getElementById("playoff-mode-label");
  const d = st.data;

  if (!d || !d.teamStandings) {
    out.textContent = "Nem sikerült betölteni.";
    if (playoffRow) playoffRow.style.display = "none";
    return;
  }

  const ts = d.teamStandings;
  if (playoffRow) {
    playoffRow.style.display = ts.hasPlayoff ? "flex" : "none";
    if (playoffBtn) {
      playoffBtn.classList.toggle("on", st.showBaseArchive);
      playoffBtn.setAttribute("aria-pressed", String(st.showBaseArchive));
    }
    if (playoffLbl) {
      playoffLbl.textContent = st.showBaseArchive ? "Alapszakasz" : "Rájátszás";
    }
  }

  const headHtml = !st.teamDetailed ? `
    <div class="team-col-head">
      <div>#</div>
      <div>Csapat</div>
      <div class="tc-num">M</div>
      <div class="tc-num">GY</div>
      <div class="tc-num">D</div>
      <div class="tc-num">V</div>
      <div class="tc-num">SZ</div>
      <div class="tc-num">L</div>
      <div class="tc-num">P</div>
    </div>
  ` : "";

  let html = headHtml;

  if (!ts.hasPlayoff || st.showBaseArchive) {
    const rows = ts.baseRows || [];
    const total = rows.length;
    const relCount = st.leagueRelegated > 0 && total > st.leagueRelegated ? st.leagueRelegated : 0;
    const activeCount = Math.max(0, total - relCount);
    const upperCount = Math.floor(activeCount / 2) + (activeCount % 2);
    const lowerStart = upperCount + 1;
    const relStart = total - relCount + 1;

    html += `<div class="team-list">`;
    rows.forEach((t, idx) => {
      const pos = idx + 1;
      if (pos === 1 && upperCount > 0) {
        html += `<div class="team-section-divider"><span class="team-section-bar"></span><span>FELSŐHÁZ (1-${upperCount}. HELY)</span></div>`;
      } else if (pos === lowerStart && activeCount > upperCount) {
        html += `<div class="team-section-divider"><span class="team-section-bar"></span><span>ALSÓHÁZ (${lowerStart}-${activeCount}. HELY)</span></div>`;
      } else if (relCount > 0 && pos === relStart) {
        html += `<div class="team-section-divider relegation"><span class="team-section-bar"></span><span>KIESŐ</span></div>`;
      }
      html += renderTeamCardHtml(pos, t);
    });
    html += `</div>`;
  } else {
    const upper = ts.playoffUpper || [];
    const lower = ts.playoffLower || [];

    if (upper.length) {
      html += `<div class="team-section-divider"><span class="team-section-bar"></span><span>FELSŐ ÁG (1-${upper.length}. HELY)</span></div>`;
      html += `<div class="team-list">${upper.map((t, i) => renderTeamCardHtml(i + 1, t)).join("")}</div>`;
    }
    if (lower.length) {
      const startIdx = upper.length;
      html += `<div class="team-section-divider"><span class="team-section-bar"></span><span>ALSÓ ÁG (${startIdx + 1}-${startIdx + lower.length}. HELY)</span></div>`;
      html += `<div class="team-list">${lower.map((t, i) => renderTeamCardHtml(startIdx + i + 1, t)).join("")}</div>`;
    }
    if (ts.relegatedTeam) {
      html += `
        <div class="relegated-box neu-inset">
          <div class="relegated-lbl">KIESETT CSAPAT</div>
          <div class="relegated-val">${esc(ts.relegatedTeam)}</div>
        </div>
      `;
    }
  }

  out.innerHTML = html;

  out.querySelectorAll(".team-card").forEach(card => {
    card.addEventListener("click", () => {
      const tName = card.dataset.team;
      st.expandedTeam = st.expandedTeam === tName ? null : tName;
      renderCsapat();
    });
  });
}

function formatShortRoundHeader(rName) {
  const s = String(rName || "").trim();
  const m = s.match(/rájátszás\s*(\d+)/i);
  if (m) return `Rájátszás ${m[1]}.`;
  return s;
}

let currentRoundOptions = [];

function openCompactRoundModal() {
  const optionsHtml = [`<button type="button" class="compact-round-option ${!st.matchRound ? "active" : ""}" data-pick-round=""><span>Összes forduló</span><span>${!st.matchRound ? "✓" : ""}</span></button>`]
    .concat(currentRoundOptions.map(rn => `
      <button type="button" class="compact-round-option ${st.matchRound === rn ? "active" : ""}" data-pick-round="${esc(rn)}">
        <span>${esc(formatShortRoundHeader(rn))}</span>
        <span>${st.matchRound === rn ? "✓" : ""}</span>
      </button>
    `)).join("");

  openModal("Forduló választása", `<div class="compact-round-scroll">${optionsHtml}</div>`, `<button type="button" class="btn-secondary" id="modal-cancel-btn">Bezár</button>`);
  document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
  document.querySelectorAll("[data-pick-round]").forEach(btn => {
    btn.addEventListener("click", () => {
      st.matchRound = btn.dataset.pickRound || "";
      st.expandedMatchKey = null;
      closeModal();
      renderMatchesAndSchedule();
    });
  });
}

function renderMatchesAndSchedule() {
  const mOut = document.getElementById("matches-out");
  const rLbl = document.getElementById("matches-round-label");
  const sOut = document.getElementById("schedule-out");
  const d = st.data;
  if (!d) return;

  const allRaw = [...(d.rawMatches || [])].sort((a, b) =>
    (getRoundSortKey(b.forduloNev, b.fordulo) - getRoundSortKey(a.forduloNev, a.fordulo)) ||
    String(b.datum || "").localeCompare(String(a.datum || ""))
  );

  let branchFiltered = allRaw;
  if (st.matchBranch === "upper") {
    branchFiltered = allRaw.filter(m => String(m.tipus || "").toLowerCase().includes("felso") || String(m.forduloNev || "").toLowerCase().includes("felsőház"));
  } else if (st.matchBranch === "lower") {
    branchFiltered = allRaw.filter(m => String(m.tipus || "").toLowerCase().includes("also") || String(m.forduloNev || "").toLowerCase().includes("alsóház"));
  }

  const roundNames = Array.from(new Set(branchFiltered.map(m => String(m.forduloNev || "Forduló").trim())));
  currentRoundOptions = roundNames;
  const prevR = st.matchRound && roundNames.includes(st.matchRound) ? st.matchRound : "";
  st.matchRound = prevR;
  if (rLbl) {
    rLbl.textContent = st.matchRound ? formatShortRoundHeader(st.matchRound) : "Összes forduló";
  }

  const finalMatches = st.matchRound
    ? branchFiltered.filter(m => String(m.forduloNev || "Forduló").trim() === st.matchRound)
    : branchFiltered;

  if (mOut) {
    if (!finalMatches.length) {
      mOut.innerHTML = `<div class="muted">Nincs megjeleníthető mérkőzés.</div>`;
    } else {
      const grouped = new Map();
      for (const m of finalMatches) {
        const rn = String(m.forduloNev || "Forduló").trim();
        if (!grouped.has(rn)) grouped.set(rn, []);
        grouped.get(rn).push(m);
      }

      let html = "";
      grouped.forEach((items, rn) => {
        html += `<div class="round-group-title">${esc(formatShortRoundHeader(rn))}</div>`;
        items.forEach((m, idx) => {
          const mKey = `${rn}__${idx}__${m.hazai_csapat}__${m.vendeg_csapat}`;
          const isOpen = st.expandedMatchKey === mKey;
          const hName = normTeam(m.hazai_csapat);
          const vName = normTeam(m.vendeg_csapat);
          const resStr = String(m.papir_vegeredmeny || "-").replace(/\s*:\s*/, " : ");

          const subRows = (m.meccsek || []).map(g => {
            const isPair = isPairName(g.hazai) || isPairName(g.vendeg);
            const pr = parsePair(g.eredmeny);
            const hWin = pr ? pr.a > pr.b : false;
            const vWin = pr ? pr.b > pr.a : false;
            const hLines = String(g.hazai || "").split("-").map(x => normName(x)).filter(Boolean);
            const vLines = String(g.vendeg || "").split("-").map(x => normName(x)).filter(Boolean);
            const ha = Number(g.h_atlag || 0);
            const va = Number(g.v_atlag || 0);

            return `
              <div class="mc-sub-row ${isPair ? "pair" : ""}">
                <div class="mc-p-home">
                  ${hLines.map(l => `<div class="mc-p-line ${hWin ? "win" : ""}">${esc(l)}</div>`).join("")}
                  ${!isPair && ha > 0 ? `<div class="mc-p-avg">Átl: ${fmtAvg(ha)}</div>` : ""}
                </div>
                <div class="mc-sub-score">${esc(g.eredmeny || "")}</div>
                <div class="mc-p-away">
                  ${vLines.map(l => `<div class="mc-p-line ${vWin ? "win" : ""}">${esc(l)}</div>`).join("")}
                  ${!isPair && va > 0 ? `<div class="mc-p-avg">Átl: ${fmtAvg(va)}</div>` : ""}
                </div>
              </div>
            `;
          }).join("");

          html += `
            <div class="match-card" data-mkey="${esc(mKey)}">
              <div class="match-card-top">
                <div class="mc-home">${esc(hName)}</div>
                <div class="mc-score-box">${esc(resStr)}</div>
                <div class="mc-away">${esc(vName)}</div>
                <div class="mc-arrow">${isOpen ? "▴" : "▾"}</div>
              </div>
              ${isOpen ? `<div class="match-card-body">${subRows || `<div class="muted">Nincs adat.</div>`}</div>` : ""}
            </div>
          `;
        });
      });

      mOut.innerHTML = html;

      mOut.querySelectorAll(".match-card").forEach(card => {
        card.addEventListener("click", () => {
          const mk = card.dataset.mkey;
          st.expandedMatchKey = st.expandedMatchKey === mk ? null : mk;
          renderMatchesAndSchedule();
        });
      });
    }
  }

  if (sOut) {
    if (typeof st.calTab === "undefined") st.calTab = "finished";
    if (!(st.expandedCalRounds instanceof Set)) st.expandedCalRounds = new Set();

    const fullMap = cachedContext?.fullTeamNameMap || new Map();
    const toFull = rawT => formatFullTeamName(rawT, fullMap);

    const groups = new Map();
    for (const m of allRaw) {
      const rn = String(m.forduloNev || "Forduló").trim();
      if (!groups.has(rn)) groups.set(rn, []);
      groups.get(rn).push(m);
    }

    const knownTeams = new Set([
      ...(d.teamStandings?.baseRows || []).map(x => normTeam(x.team)),
      ...(d.players || []).map(x => normTeam(x.team))
    ].filter(Boolean));

    const roundEntries = Array.from(groups.entries())
      .map(([rn, items]) => {
        const hasAnyResult = items.some(it => {
          const pr = parsePair(it.papir_vegeredmeny);
          if (pr && (pr.a > 0 || pr.b > 0)) return true;
          return Array.isArray(it.meccsek) && it.meccsek.some(g => {
            const lr = parsePair(g?.eredmeny);
            return lr && (lr.a > 0 || lr.b > 0);
          });
        });
        const playingTeams = new Set();
        items.forEach(it => {
          const ht = normTeam(it.hazai_csapat);
          const vt = normTeam(it.vendeg_csapat);
          if (ht) playingTeams.add(ht);
          if (vt) playingTeams.add(vt);
        });

        const isPlayoff = isPlayoffRoundLabel(rn);
        const calMeta = cachedContext?.calendarByRound?.get(rn.toLowerCase());
        let byeFullNames = [];

        if (!isPlayoff) {
          if (calMeta && Array.isArray(calMeta.bye) && calMeta.bye.length) {
            byeFullNames = calMeta.bye.map(t => toFull(t));
          } else {
            byeFullNames = Array.from(knownTeams)
              .filter(t => !playingTeams.has(t))
              .map(t => toFull(t))
              .sort((a, b) => a.localeCompare(b, "hu"));
          }
        }

        return {
          rn,
          items,
          dt: items[0]?.datum || calMeta?.datum || "",
          isFinished: hasAnyResult,
          byeFullNames,
          sortKey: getRoundSortKey(rn, items[0]?.fordulo)
        };
      });

    const isActiveTab = st.calTab === "current";
    const visibleRounds = roundEntries
      .filter(r => (isActiveTab ? !r.isFinished : r.isFinished))
      .sort((a, b) => isActiveTab ? (a.sortKey - b.sortKey) : (b.sortKey - a.sortKey));

    const tabsHtml = `
      <div class="cal-tabs">
        <button type="button" class="cal-tab-btn ${isActiveTab ? "active" : ""}" data-caltab="current">Aktuális</button>
        <button type="button" class="cal-tab-btn ${!isActiveTab ? "active" : ""}" data-caltab="finished">Véget ért</button>
      </div>
    `;

    const listHtml = !visibleRounds.length
      ? `<div class="muted">${isActiveTab ? "Nincs hátralévő / aktuális forduló." : "Nincs még véget ért forduló."}</div>`
      : `<div class="dash-stack">` + visibleRounds.map(r => {
          const isOpen = st.expandedCalRounds.has(r.rn);
          const matchesHtml = r.items.map(it => `
            <div class="cal-match-row">
              <div class="cal-m-home">${esc(toFull(it.hazai_csapat))}</div>
              <div class="cal-m-vs">vs</div>
              <div class="cal-m-away">${esc(toFull(it.vendeg_csapat))}</div>
            </div>
          `).join("");

          const byeHtml = r.byeFullNames.length
            ? `<div class="cal-bye-row">Pihenő: ${esc(r.byeFullNames.join(", "))}</div>`
            : "";

          return `
            <div class="cal-round-card" data-calround="${esc(r.rn)}">
              <div class="cal-round-head">
                <div class="cal-round-left">
                  <div class="cal-round-title">${esc(formatShortRoundHeader(r.rn))}</div>
                  ${r.dt ? `<div class="cal-round-date">${esc(r.dt)}</div>` : ""}
                </div>
                <div class="cal-round-right">
                  <span class="cal-status-pill ${r.isFinished ? "" : "active"}">${r.isFinished ? "Véget ért" : "Aktuális"}</span>
                  <span class="mc-arrow">${isOpen ? "▴" : "▾"}</span>
                </div>
              </div>
              ${isOpen ? `<div class="cal-round-body">${matchesHtml}${byeHtml}</div>` : ""}
            </div>
          `;
        }).join("") + `</div>`;

    sOut.innerHTML = tabsHtml + listHtml;

    sOut.querySelectorAll("[data-caltab]").forEach(btn => {
      btn.addEventListener("click", () => {
        st.calTab = btn.dataset.caltab;
        renderMatchesAndSchedule();
      });
    });

    sOut.querySelectorAll(".cal-round-card .cal-round-head").forEach(head => {
      head.addEventListener("click", () => {
        const card = head.closest(".cal-round-card");
        const rn = card?.dataset.calround;
        if (!rn) return;
        if (st.expandedCalRounds.has(rn)) st.expandedCalRounds.delete(rn);
        else st.expandedCalRounds.add(rn);
        renderMatchesAndSchedule();
      });
    });
  }
}

function renderRekord() {
  const out = document.getElementById("rekord-out");
  const d = st.data;
  if (!d || !d.players.length) {
    out.textContent = "Nincs adat.";
    return;
  }

  const rb = d.recordsBundle;

  if (st.recTab === "individual" && st.recSelectedPlayer) {
    const p = d.players.find(x =>
      makePlayerKey(x.name, x.team) === st.recSelectedPlayer || x.name === st.recSelectedPlayer
    );
    if (!p) {
      out.textContent = "Nincs találat erre a játékosra.";
      return;
    }
    const pk = makePlayerKey(p.name, p.team);
    const histList = d.rankHistory?.["Összes"]?.get(pk) || d.rankHistory?.["Összes"]?.get(p.name.toLowerCase()) || [];
    const matchRows = p.historyMatches.map(m => `
      <div class="mh-row">
        <div class="mh-round">${esc(extractRoundLabel(m.round, 0))}</div>
        <div class="mh-opp">${esc(m.oppTeam || m.opp)}</div>
        <div class="mh-res ${m.win ? "win" : ""}">${esc(m.res)}</div>
        <div class="mh-avg">${fmtAvg(m.avg)}</div>
      </div>
    `).join("");

    out.innerHTML = `
      <div class="player-profile-card neu-inset">
        <div class="ppc-head-row">
          <div class="ppc-name">${esc(p.name)}</div>
          <div class="ppc-rank">#${p.rank}.</div>
        </div>
        <div class="ppc-team">${esc(p.team || "-")}</div>
        <div class="badges-row">
          <div class="stat-badge sb-matches"><div class="sb-lbl">MECCS</div><div class="sb-val">${p.matchesPlayed}</div></div>
          <div class="stat-badge sb-gy"><div class="sb-lbl">GYŐZELEM</div><div class="sb-val">${p.wins}</div></div>
          <div class="stat-badge sb-avg"><div class="sb-lbl">ÁTLAG</div><div class="sb-val">${fmtAvg(p.avg)}</div></div>
          <div class="stat-badge sb-maxavg"><div class="sb-lbl">MAX ÁTLAG</div><div class="sb-val">${fmtAvg(p.maxMatchAvg)}</div></div>
          <div class="stat-badge sb-pts"><div class="sb-lbl">PONT</div><div class="sb-val">${p.pts}</div></div>
        </div>
        <div class="badges-row">
          <div class="stat-badge sb-170"><div class="sb-lbl">170+</div><div class="sb-val">${p.d170}</div></div>
          <div class="stat-badge sb-140"><div class="sb-lbl">140+</div><div class="sb-val">${p.d140}</div></div>
          <div class="stat-badge sb-do100"><div class="sb-lbl">DO 100+</div><div class="sb-val">${p.do100}</div></div>
          <div class="stat-badge sb-co70"><div class="sb-lbl">DO 70+</div><div class="sb-val">${p.co70}</div></div>
          <div class="stat-badge sb-win"><div class="sb-lbl">L+/-</div><div class="sb-val">${fmtDiff(p.diff)}</div></div>
        </div>
        ${renderRankSvg(histList)}
      </div>
      <div class="team-expand-title">MÉRKŐZÉSTÖRTÉNET</div>
      <div class="match-history-list">${matchRows || `<div class="muted">Nincs mérkőzés.</div>`}</div>
    `;
    return;
  }

  if (st.recTab === "individual") {
    const type = st.recType;
    let list = [...d.players];

    if (type === "Legtöbb győzelem") list.sort((a, b) => (b.wins - a.wins) || (a.matchesPlayed - b.matchesPlayed));
    else if (type === "Súlyozott győzelmi arány") list.sort((a, b) => (b.weightedWinPct - a.weightedWinPct) || (b.wins - a.wins) || (a.matchesPlayed - b.matchesPlayed));
    else if (type === "Összes extra pont") list = list.filter(p => p.extraPts > 0).sort((a, b) => b.extraPts - a.extraPts);
    else if (type === "Legtöbb 170+") list = list.filter(p => p.d170 > 0).sort((a, b) => b.d170 - a.d170);
    else if (type === "Legtöbb 140+") list = list.filter(p => p.d140 > 0).sort((a, b) => b.d140 - a.d140);
    else if (type === "Legtöbb DO 100+") list = list.filter(p => p.do100 > 0).sort((a, b) => b.do100 - a.do100);
    else if (type === "Legtöbb DO 70+") list = list.filter(p => p.co70 > 0).sort((a, b) => b.co70 - a.co70);
    else if (type === "Legmagasabb átlag (össz. mérk.)") list = list.filter(p => p.avg > 0).sort((a, b) => b.avg - a.avg);
    else if (type === "Legmagasabb meccsátlag") list = list.filter(p => p.maxMatchAvg > 0).sort((a, b) => b.maxMatchAvg - a.maxMatchAvg);
    else if (type === "Leghosszabb győzelmi sorozat") list = list.filter(p => p.maxStreak > 0).sort((a, b) => (b.maxStreak - a.maxStreak) || (b.wins - a.wins));
    else if (type === "Legtöbb 2:0-s győzelem") list = list.filter(p => p.clean20Wins > 0).sort((a, b) => (b.clean20Wins - a.clean20Wins) || (b.wins - a.wins));

    const clickableTypes = new Set(["Összes extra pont", "Legtöbb 170+", "Legtöbb 140+", "Legtöbb DO 100+", "Legtöbb DO 70+", "Legmagasabb meccsátlag"]);
    const isClickable = clickableTypes.has(type);

    out.innerHTML = `<div class="p-list">` + list.map((p, idx) => {
      const pos = idx + 1;
      const pk = makePlayerKey(p.name, p.team);
      const key = `ind__${pk}`;
      const isOpen = isClickable && st.expandedRecordKey === key;
      const favCls = isFavoriteMatch(p.name, p.team) ? "fav-highlight" : "";

      let rightHtml = `<div class="rec-badge">${p.wins}</div>`;
      if (type === "Legtöbb győzelem") {
        rightHtml = `<div class="rec-badge"><span class="rec-played-sub">${p.matchesPlayed}/</span><span>${p.wins}</span></div>`;
      } else if (type === "Súlyozott győzelmi arány") {
        rightHtml = `<div><div class="rec-badge">${p.weightedWinPct.toFixed(1).replace(".", ",")}%</div><div class="rec-badge-sub">(${p.matchesPlayed}/${p.wins})</div></div>`;
      } else if (type === "Összes extra pont") {
        rightHtml = `<div class="rec-badge">${p.extraPts}</div>`;
      } else if (type === "Legtöbb 170+") {
        rightHtml = `<div class="rec-badge">${p.d170}</div>`;
      } else if (type === "Legtöbb 140+") {
        rightHtml = `<div class="rec-badge">${p.d140}</div>`;
      } else if (type === "Legtöbb DO 100+") {
        rightHtml = `<div class="rec-badge">${p.do100}</div>`;
      } else if (type === "Legtöbb DO 70+") {
        rightHtml = `<div class="rec-badge">${p.co70}</div>`;
      } else if (type === "Legmagasabb átlag (össz. mérk.)") {
        rightHtml = `<div class="rec-badge">${fmtAvg(p.avg)}</div>`;
      } else if (type === "Legmagasabb meccsátlag") {
        rightHtml = `<div class="rec-badge">${fmtAvg(p.maxMatchAvg)}</div>`;
      } else if (type === "Leghosszabb győzelmi sorozat") {
        rightHtml = `<div class="rec-badge">${p.maxStreak}</div>`;
      } else if (type === "Legtöbb 2:0-s győzelem") {
        rightHtml = `<div class="rec-badge">${p.clean20Wins}</div>`;
      }

      let expandHtml = "";
      if (isOpen) {
        if (type === "Összes extra pont") {
          expandHtml = `
            <div class="team-expand-box">
              <div class="team-expand-title">AZ EXTRA PONTOK ÖSSZETÉTELE</div>
              <div class="badges-row" style="margin-bottom:0;">
                <div class="stat-badge sb-170"><div class="sb-lbl">170+</div><div class="sb-val">${p.d170}</div></div>
                <div class="stat-badge sb-140"><div class="sb-lbl">140+</div><div class="sb-val">${p.d140}</div></div>
                <div class="stat-badge sb-do100"><div class="sb-lbl">DO 100+</div><div class="sb-val">${p.do100}</div></div>
                <div class="stat-badge sb-co70"><div class="sb-lbl">DO 70+</div><div class="sb-val">${p.co70}</div></div>
                <div class="stat-badge sb-win"><div class="sb-lbl">Pont</div><div class="sb-val">${p.extraPts}</div></div>
              </div>
            </div>
          `;
        } else if (type === "Legmagasabb meccsátlag") {
          const info = rb?.playerMaxAvgCtx?.get(pk);
          expandHtml = `
            <div class="team-expand-box">
              <div class="team-expand-title">ELÉRVE</div>
              <div class="rec-ctx-item"><span>${esc(info ? `${info.roundName}, ${info.oppTeam} ellen` : "Nincs adat")}</span></div>
            </div>
          `;
        } else {
          const ctxArr = rb?.playerCtx?.get(pk)?.get(type) || [];
          expandHtml = `
            <div class="team-expand-box">
              <div class="team-expand-title">RÉSZLETEZÉS</div>
              ${ctxArr.length ? ctxArr.map(c => `
                <div class="rec-ctx-item">
                  <span>• ${esc(`${c.roundName}, ${c.oppTeam} ellen`)}</span>
                  <strong>${c.count} db</strong>
                </div>
              `).join("") : `<div class="muted">Nincs adat.</div>`}
            </div>
          `;
        }
      }

      return `
        <div class="p-card neu-card ${favCls}" data-rkey="${isClickable ? esc(key) : ""}">
          <div class="p-row-top">
            <div class="rank-wrap">
              <div class="rank-main">${medal(pos)}</div>
              ${trendHtml(p.trend)}
            </div>
            <div class="p-info">
              <div class="p-name">${esc(p.name)}</div>
              <div class="p-team">${esc(p.team || "-")}</div>
            </div>
            ${rightHtml}
          </div>
          ${expandHtml}
        </div>
      `;
    }).join("") + `</div>`;

    out.querySelectorAll(".p-card[data-rkey]").forEach(card => {
      const rk = card.dataset.rkey;
      if (!rk) return;
      card.addEventListener("click", () => {
        st.expandedRecordKey = st.expandedRecordKey === rk ? null : rk;
        renderRekord();
      });
    });
    return;
  }

  const type = st.recType;
  if (type === "Legjobb párosok") {
    const pairs = rb?.pairs || [];
    out.innerHTML = `<div class="p-list">` + pairs.map((pr, idx) => {
      const members = String(pr.pairName || "")
        .split(/\s*-\s*/)
        .map(x => x.trim())
        .filter(Boolean);
      const namesHtml = members.length >= 2
        ? members.map(mName => `<div class="p-name">${esc(mName)}</div>`).join("")
        : `<div class="p-name">${esc(pr.pairName)}</div>`;

      return `
        <div class="p-card neu-card ${isFavoriteMatch(pr.pairName, pr.team) ? "fav-highlight" : ""}">
          <div class="p-row-top" style="align-items:center;">
            <div class="rank-wrap">
              <div class="rank-main">${medal(idx + 1)}</div>
              ${trendHtml(pr.trend)}
            </div>
            <div class="p-info">
              ${namesHtml}
              <div class="p-team" style="margin-top:3px;">${esc(pr.team || "-")}</div>
              <div class="p-team" style="text-transform:none;opacity:0.85;margin-top:2px;">Legarány: ${pr.lw}:${pr.ll}</div>
            </div>
            <div class="rec-badge" style="text-align:center;padding:8px 10px;line-height:1.15;">
              <div>
                <span style="font-size:1.15rem;font-weight:900;">${pr.wins}</span>
                <span style="font-size:0.74rem;font-weight:700;margin-left:2px;">győzelem</span>
              </div>
              <div class="rec-played-sub" style="margin-top:3px;">(${pr.played} meccs)</div>
            </div>
          </div>
        </div>
      `;
    }).join("") + `</div>`;
    return;
  }

  let tList = [...(rb?.teamExtras || [])];
  if (type === "Összes extra pont") tList = tList.filter(t => t.extraPts > 0).sort((a, b) => b.extraPts - a.extraPts);
  else if (type === "Legmagasabb meccsátlag") tList = tList.filter(t => t.maxAvg > 0).sort((a, b) => b.maxAvg - a.maxAvg);
  else if (type === "Legtöbb 170+") tList = tList.filter(t => t.d170 > 0).sort((a, b) => b.d170 - a.d170);
  else if (type === "Legtöbb 140+") tList = tList.filter(t => t.d140 > 0).sort((a, b) => b.d140 - a.d140);
  else if (type === "Legtöbb DO 100+") tList = tList.filter(t => t.do100 > 0).sort((a, b) => b.do100 - a.do100);
  else if (type === "Legtöbb DO 70+") tList = tList.filter(t => t.co70 > 0).sort((a, b) => b.co70 - a.co70);

  out.innerHTML = `<div class="p-list">` + tList.map((t, idx) => {
    const key = `team__${t.team}`;
    const isOpen = st.expandedRecordKey === key;
    const favCls = isFavoriteMatch("", t.team) ? "fav-highlight" : "";

    let valStr = `${t.extraPts}`;
    if (type === "Legmagasabb meccsátlag") valStr = fmtAvg(t.maxAvg);
    else if (type === "Legtöbb 170+") valStr = `${t.d170}`;
    else if (type === "Legtöbb 140+") valStr = `${t.d140}`;
    else if (type === "Legtöbb DO 100+") valStr = `${t.do100}`;
    else if (type === "Legtöbb DO 70+") valStr = `${t.co70}`;

    let expandHtml = "";
    if (isOpen) {
      if (type === "Összes extra pont") {
        expandHtml = `
          <div class="team-expand-box">
            <div class="team-expand-title">AZ EXTRA PONTOK ÖSSZETÉTELE</div>
            <div class="badges-row" style="margin-bottom:0;">
              <div class="stat-badge sb-170"><div class="sb-lbl">170+</div><div class="sb-val">${t.d170}</div></div>
              <div class="stat-badge sb-140"><div class="sb-lbl">140+</div><div class="sb-val">${t.d140}</div></div>
              <div class="stat-badge sb-do100"><div class="sb-lbl">DO 100+</div><div class="sb-val">${t.do100}</div></div>
              <div class="stat-badge sb-co70"><div class="sb-lbl">DO 70+</div><div class="sb-val">${t.co70}</div></div>
              <div class="stat-badge sb-win"><div class="sb-lbl">Pont</div><div class="sb-val">${t.extraPts}</div></div>
            </div>
          </div>
        `;
      } else if (type === "Legmagasabb meccsátlag") {
        const info = rb?.teamMaxAvgCtx?.get(t.team);
        expandHtml = `
          <div class="team-expand-box">
            <div class="team-expand-title">ELÉRVE</div>
            <div class="rec-ctx-item"><span>${esc(info ? `${info.roundName}, ${info.oppTeam} ellen` : "Nincs adat")}</span></div>
          </div>
        `;
      } else {
        const mMap = rb?.teamExtraCtx?.get(t.team)?.get(type);
        const entries = mMap ? Array.from(mMap.values()) : [];
        expandHtml = `
          <div class="team-expand-box">
            <div class="team-expand-title">RÉSZLETEZÉS CSAPATSZINTEN</div>
            ${entries.length ? entries.map(e => {
              const bLines = Array.from(e.breakdown.entries()).map(([pName, cnt]) =>
                `<div class="rec-ctx-breakdown">• ${esc(pName)}: ${cnt}</div>`
              ).join("");
              return `
                <div style="margin-bottom:6px;">
                  <div class="rec-ctx-item">
                    <span>• ${esc(`${e.roundName}, ${e.oppTeam} ellen`)}</span>
                    <strong>${e.count} db</strong>
                  </div>
                  ${bLines}
                </div>
              `;
            }).join("") : `<div class="muted">Nincs adat.</div>`}
          </div>
        `;
      }
    }

    return `
      <div class="p-card neu-card ${favCls}" data-rkey="${esc(key)}">
        <div class="p-row-top">
          <div class="rank-wrap">
            <div class="rank-main">${medal(idx + 1)}</div>
            ${trendHtml(t.trend)}
          </div>
          <div class="p-info">
            <div class="p-name">${esc(t.team)}</div>
          </div>
          <div class="rec-badge">${esc(valStr)}</div>
        </div>
        ${expandHtml}
      </div>
    `;
  }).join("") + `</div>`;

  out.querySelectorAll(".p-card[data-rkey]").forEach(card => {
    const rk = card.dataset.rkey;
    if (!rk) return;
    card.addEventListener("click", () => {
      st.expandedRecordKey = st.expandedRecordKey === rk ? null : rk;
      renderRekord();
    });
  });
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
  const titleEl = document.getElementById("brand-title-text");
  const seasonEl = document.getElementById("brand-season-badge");
  const brandEl = document.querySelector(".brand");
  const activeSeason = String(st.season || "2026");

  if (titleEl) {
    titleEl.textContent = "Pénzügyi Darts Liga";
  }
  if (seasonEl) {
    seasonEl.textContent = activeSeason;
  }
  if (!titleEl && !seasonEl && brandEl) {
    brandEl.innerHTML = `<span class="brand-dot"></span><span>Pénzügyi Darts Liga</span><span class="brand-season">${esc(activeSeason)}</span>`;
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
  renderMatchesAndSchedule();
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
    renderMatchesAndSchedule();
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

document.getElementById("q-input").addEventListener("input", e => {
  st.q = e.target.value;
  renderRanglista();
});

document.getElementById("team-picker-btn")?.addEventListener("click", e => {
  e.preventDefault();
  openCompactDropdownModal("Csapat szűrése", cachedTeamOptions, st.team, picked => {
    st.team = picked;
    fillTeams(st.data ? st.data.players : []);
    renderRanglista();
  });
});

refresh().then(() => {
  if (!hasCompletedOnboarding()) {
    openWelcomeSetupModal();
  }
});
