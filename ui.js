const ONBOARDING_DONE_KEY = "pdl_web_onboarded_v1";
const ACTIVE_VIEW_SESSION_KEY = "pdl_web_active_view_v1";
const ACTIVE_SCORER_RESUME_KEY = "pdl_web_scorer_resume_v1";
const SEASON_CONFIGS_KEY = "pdl_web_season_configs_v1";
const UI_SELECTION_HOLD_MS = 500;
const SHOW_LEGACY_THEMES = false;
const AVAILABLE_SEASONS = ["2026", "2027"];
const NEW_THEME_OPTIONS = [
  { key: "base", name: "Alap" },
  { key: "dark", name: "Sötét" },
  { key: "light", name: "Világos" }
];
const SWIPE_VIEW_ORDER = [
  "home",
  "schedule",
  "league12",
  "matches",
  "ranking",
  "standings",
  "records",
  "vs"
];

function saveActiveViewInSession(viewName) {
  try {
    if (viewName === "scorer") {
      localStorage.setItem(ACTIVE_SCORER_RESUME_KEY, "1");
      return;
    }
    localStorage.removeItem(ACTIVE_SCORER_RESUME_KEY);
    if (viewName && viewName !== "fixer") {
      sessionStorage.setItem(ACTIVE_VIEW_SESSION_KEY, String(viewName));
    }
  } catch {}
}

function shouldResumeScorerView() {
  try {
    if (localStorage.getItem(ACTIVE_SCORER_RESUME_KEY) !== "1") return false;
    if (typeof sc !== "undefined" && sc && !sc.matchWinner) {
      const hasStarted = (typeof scorerIsStarted === "function" && scorerIsStarted()) || Boolean(sc.leagueSlotNum);
      if (hasStarted) return true;
    }
    localStorage.removeItem(ACTIVE_SCORER_RESUME_KEY);
    return false;
  } catch {
    return false;
  }
}

function loadActiveViewFromSession() {
  try {
    const v = sessionStorage.getItem(ACTIVE_VIEW_SESSION_KEY);
    return v && SWIPE_VIEW_ORDER.includes(v) ? v : "home";
  } catch {
    return "home";
  }
}

function getLatestActiveSeason() {
  const nums = AVAILABLE_SEASONS.map(s => Number(s)).filter(Number.isFinite);
  return nums.length ? String(Math.max(...nums)) : "2027";
}

function isSeasonClosed(season = st.season) {
  const sNum = Number(String(season || "").trim());
  const latestNum = Number(getLatestActiveSeason());
  if (!Number.isFinite(sNum) || !Number.isFinite(latestNum)) return false;
  return sNum < latestNum;
}

function getYearRaReSuffix(year) {
  const n = Math.abs(Number(year) || 0);
  const lastDigit = n % 10;
  if (lastDigit === 0) {
    const lastTwo = n % 100;
    return [20, 30, 60, 80].includes(lastTwo) ? "-ra" : "-re";
  }
  return [3, 6, 8].includes(lastDigit) ? "-ra" : "-re";
}

function getYearAdjSuffix(year) {
  const n = Math.abs(Number(year) || 0);
  const lastDigit = n % 10;
  if (lastDigit === 0) {
    const lastTwo = n % 100;
    return [20, 30, 60, 80].includes(lastTwo) ? "-as" : "-es";
  }
  if (lastDigit === 5) return "-ös";
  if (lastDigit === 6) return "-os";
  if (lastDigit === 3 || lastDigit === 8) return "-as";
  return "-es";
}

function syncClosedSeasonUi() {
  const closed = isSeasonClosed();
  document.querySelectorAll('.menu-tile[data-view="league12"], .pdl-hub-card[data-view="league12"]').forEach(el => {
    el.classList.toggle("disabled", closed);
    el.style.opacity = closed ? "0.45" : "";
    el.style.filter = closed ? "grayscale(0.6)" : "";
    el.setAttribute("aria-disabled", String(closed));
    el.title = closed ? `A ${st.season}${getYearAdjSuffix(st.season)} szezon lezárult` : "";
  });
}

const fmtAvg = n => Number(n || 0).toFixed(2).replace(".", ",");
const fmtOneDec = n => Number(n || 0).toFixed(1).replace(".", ",");
const fmtDiff = n => n > 0 ? `+${n}` : `${n}`;
const medal = r => r === 1 ? `<span class="medal">🥇</span>` : r === 2 ? `<span class="medal">🥈</span>` : r === 3 ? `<span class="medal">🥉</span>` : `${r}.`;

const trendHtml = t => {
  if (t > 0) return `<div class="trend-box trend-up"><span>▲</span><span>+${t}</span></div>`;
  if (t < 0) return `<div class="trend-box trend-down"><span>▼</span><span>${t}</span></div>`;
  return `<div class="trend-box"><span>−</span><span>0</span></div>`;
};

function getDefaultLegacyThemeKey() {
  if (typeof THEMES === "object" && THEMES) {
    const entries = Object.entries(THEMES);
    const byName = entries.find(([, th]) => String(th?.name || "").trim().toLowerCase() === "alap");
    if (byName) return byName[0];
    if (THEMES.default) return "default";
    if (THEMES.alap) return "alap";
    if (entries.length) return entries[0][0];
  }
  return "default";
}

function getCurrentThemeMode() {
  try {
    const saved = localStorage.getItem("pdl_theme_mode");
    if (saved === "light" || saved === "dark" || saved === "base") return saved;
  } catch {}
  const ds = document.documentElement.dataset.pdlTheme;
  if (ds === "light" || ds === "base") return ds;
  return "dark";
}

function setLeagueThemeMode(mode, persist = true) {
  const normalized = mode === "light" || mode === "base" ? mode : "dark";
  if (normalized === "base") {
    const baseKey = getDefaultLegacyThemeKey();
    if (baseKey) {
      if (persist) st.themeKey = baseKey;
      if (typeof applyTheme === "function") applyTheme(baseKey);
    }
  }
  if (typeof window.pdlSetThemeMode === "function") {
    window.pdlSetThemeMode(normalized, persist);
    return;
  }
  if (persist) {
    try {
      localStorage.setItem("pdl_theme_mode", normalized);
    } catch {}
  }
  const darkLink = document.getElementById("pdl-theme-live-dark-link");
  const lightLink = document.getElementById("pdl-theme-light-neomorph-link");
  document.documentElement.dataset.pdlTheme = normalized;
  if (normalized === "base") {
    if (darkLink) darkLink.disabled = true;
    if (lightLink) lightLink.disabled = true;
    return;
  }
  const isLight = normalized === "light";
  const nextLink = isLight ? lightLink : darkLink;
  const prevLink = isLight ? darkLink : lightLink;
  if (nextLink) {
    nextLink.disabled = false;
    requestAnimationFrame(() => {
      if (prevLink && prevLink !== nextLink) prevLink.disabled = true;
    });
  }
}

function renderThemeModeIconBadge(modeKey) {
  if (modeKey === "base") {
    return `
      <span class="theme-mode-badge theme-mode-badge-base" aria-hidden="true"
        style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:7px;background:#0f4c3a;border:1px solid rgba(245,158,11,0.65);box-shadow:0 0 8px rgba(245,158,11,0.22);flex-shrink:0;">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fbbf24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9"/>
          <circle cx="12" cy="12" r="5"/>
          <circle cx="12" cy="12" r="1.5" fill="#fbbf24"/>
        </svg>
      </span>
    `;
  }
  if (modeKey === "dark") {
    return `
      <span class="theme-mode-badge theme-mode-badge-dark" aria-hidden="true"
        style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:7px;background:#0f172a;border:1px solid rgba(56,189,248,0.45);box-shadow:0 0 10px rgba(56,189,248,0.22);flex-shrink:0;">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
        </svg>
      </span>
    `;
  }
  return `
    <span class="theme-mode-badge theme-mode-badge-light" aria-hidden="true"
      style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:7px;background:#fef3c7;border:1px solid rgba(255,255,255,0.9);box-shadow:inset 1px 1px 2px rgba(255,255,255,0.9),0 2px 6px rgba(15,23,42,0.14);flex-shrink:0;">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#d97706" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="4"/>
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>
      </svg>
    </span>
  `;
}

function renderNewThemeCardsHtml(selectedMode, dataAttrName) {
  return `
    <div class="pdl-theme-grid">
      ${NEW_THEME_OPTIONS.map(th => `
        <button type="button" class="pdl-theme-card ${selectedMode === th.key ? "selected" : ""}" ${dataAttrName}="${th.key}">
          <span>${esc(th.name)}</span>
          ${renderThemeModeIconBadge(th.key)}
        </button>
      `).join("")}
    </div>
  `;
}

let rosterPlayersBySeason = new Map();
let rosterLoadingSeasons = new Set();

function resolveRosterUrlCandidates(seasonStr) {
  const s = String(seasonStr || getLatestActiveSeason()).trim();
  const candidates = [];
  if (typeof window.PDL_ROSTER_URL === "string" && window.PDL_ROSTER_URL.trim()) {
    candidates.push(window.PDL_ROSTER_URL.trim().replace("{season}", encodeURIComponent(s)));
  }
  if (typeof window.PDL_DATA_BASE_URL === "string" && window.PDL_DATA_BASE_URL.trim()) {
    const base = window.PDL_DATA_BASE_URL.trim().replace(/\/+$/, "");
    candidates.push(`${base}/${encodeURIComponent(s)}/jatekosok.json`);
  }
  candidates.push(
    `https://raw.githubusercontent.com/veresszoltan1970-cyber/PDL/main/${encodeURIComponent(s)}/jatekosok.json`,
    `${encodeURIComponent(s)}/jatekosok.json`,
    `data/${encodeURIComponent(s)}/jatekosok.json`
  );
  return Array.from(new Set(candidates));
}

async function ensureSeasonRosterLoaded(seasonStr) {
  const s = String(seasonStr || st.season || getLatestActiveSeason()).trim();
  if (rosterPlayersBySeason.has(s)) {
    return rosterPlayersBySeason.get(s);
  }
  if (rosterLoadingSeasons.has(s)) {
    return [];
  }
  rosterLoadingSeasons.add(s);
  try {
    const urls = resolveRosterUrlCandidates(s);
    for (const url of urls) {
      try {
        const sep = url.includes("?") ? "&" : "?";
        const resp = await fetch(`${url}${sep}t=${Date.now()}`, { cache: "no-store" });
        if (!resp.ok) continue;
        const json = await resp.json();
        const rows = Array.isArray(json)
          ? json
          : (Array.isArray(json?.jatekosok) ? json.jatekosok : (Array.isArray(json?.players) ? json.players : []));
        if (rows.length) {
          const normalized = rows
            .map(item => ({
              name: typeof normName === "function" ? normName(item?.nev || item?.name || "") : String(item?.nev || item?.name || "").trim(),
              nickname: String(item?.becenev || item?.nickname || "").trim(),
              team: typeof normTeam === "function" ? normTeam(item?.csapat || item?.team || "") : String(item?.csapat || item?.team || "").trim(),
              gender: String(item?.nem || item?.gender || "").trim()
            }))
            .filter(p => p.name);
          rosterPlayersBySeason.set(s, normalized);
          updateRankingSearchSuggestions();
          document.querySelectorAll(".suggest-list.open").forEach(list => {
            const wrap = list.closest(".search-box-wrap, .form-field");
            const inp = wrap ? wrap.querySelector("input") : null;
            if (inp) inp.dispatchEvent(new Event("input", { bubbles: true }));
          });
          return normalized;
        }
      } catch {}
    }
    rosterPlayersBySeason.set(s, []);
    return [];
  } finally {
    rosterLoadingSeasons.delete(s);
  }
}

function clearUiTextSelection() {
  try {
    const sel = window.getSelection ? window.getSelection() : null;
    if (sel && typeof sel.removeAllRanges === "function") sel.removeAllRanges();
  } catch {}
}

function applyNoSelectStyles() {
  document.querySelectorAll(".round-picker-btn, .modal-backdrop, .modal-box, .compact-round-scroll, .compact-round-option, .suggest-list, .suggest-item").forEach(el => {
    el.style.userSelect = "none";
    el.style.webkitUserSelect = "none";
    el.style.webkitTouchCallout = "none";
  });
  const mainWrap = document.querySelector("main.wrap");
  if (mainWrap) {
    mainWrap.style.minHeight = "75vh";
    mainWrap.style.touchAction = "pan-y";
  }
  document.querySelectorAll("main.wrap .view-panel").forEach(panel => {
    const id = panel.id || "";
    if (id !== "view-scorer" && id !== "view-fixer") {
      panel.style.minHeight = "75vh";
      panel.style.touchAction = "pan-y";
    }
  });
}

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

function readAllSeasonConfigs() {
  try {
    const raw = localStorage.getItem(SEASON_CONFIGS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function readSeasonConfig(seasonStr) {
  const s = String(seasonStr || st.season || getLatestActiveSeason()).trim();
  const all = readAllSeasonConfigs();
  const entry = all[s];
  if (entry && typeof entry === "object") {
    return {
      leagueTeams: parseNonNegInt(entry.leagueTeams),
      leagueRounds: parseNonNegInt(entry.leagueRounds),
      leagueRelegated: parseNonNegInt(entry.leagueRelegated)
    };
  }
  try {
    const raw = localStorage.getItem("pdl_web_prefs_v1");
    const cur = raw ? JSON.parse(raw) : null;
    if (cur && typeof cur === "object") {
      return {
        leagueTeams: parseNonNegInt(cur.leagueTeams),
        leagueRounds: parseNonNegInt(cur.leagueRounds),
        leagueRelegated: parseNonNegInt(cur.leagueRelegated)
      };
    }
  } catch {}
  return {
    leagueTeams: parseNonNegInt(st.leagueTeams),
    leagueRounds: parseNonNegInt(st.leagueRounds),
    leagueRelegated: parseNonNegInt(st.leagueRelegated)
  };
}

function writeSeasonConfig(seasonStr, cfg) {
  const s = String(seasonStr || st.season || getLatestActiveSeason()).trim();
  try {
    const all = readAllSeasonConfigs();
    all[s] = {
      leagueTeams: parseNonNegInt(cfg?.leagueTeams),
      leagueRounds: parseNonNegInt(cfg?.leagueRounds),
      leagueRelegated: parseNonNegInt(cfg?.leagueRelegated)
    };
    localStorage.setItem(SEASON_CONFIGS_KEY, JSON.stringify(all));
  } catch {}
}

function applySeasonConfigToState(seasonStr) {
  const cfg = readSeasonConfig(seasonStr);
  st.leagueTeams = cfg.leagueTeams;
  st.leagueRounds = cfg.leagueRounds;
  st.leagueRelegated = cfg.leagueRelegated;
}

function syncSeasonInPrefs(explicitSeason) {
  try {
    const raw = localStorage.getItem("pdl_web_prefs_v1");
    const cur = raw ? JSON.parse(raw) : {};
    const candidate = String(explicitSeason || st.season || "").trim();
    const valid = AVAILABLE_SEASONS.includes(candidate) ? candidate : getLatestActiveSeason();
    st.season = valid;
    cur.season = valid;
    localStorage.setItem("pdl_web_prefs_v1", JSON.stringify(cur));
  } catch {}
}

function restoreSeasonFromPrefs() {
  try {
    const raw = localStorage.getItem("pdl_web_prefs_v1");
    const cur = raw ? JSON.parse(raw) : null;
    const saved = cur && cur.season ? String(cur.season).trim() : "";
    if (saved && AVAILABLE_SEASONS.includes(saved)) {
      st.season = saved;
    } else {
      st.season = getLatestActiveSeason();
      syncSeasonInPrefs(st.season);
    }
  } catch {
    st.season = getLatestActiveSeason();
  }
  applySeasonConfigToState(st.season);
  if (typeof loadSeasonPlayoffStateIntoSt === "function") {
    loadSeasonPlayoffStateIntoSt(st.season);
  }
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

restoreSeasonFromPrefs();

if (typeof st.showScorerBtn === "undefined") {
  st.showScorerBtn = loadShowScorerPref();
}

function openSeasonSwitcherModal() {
  const sHtml = AVAILABLE_SEASONS.map(ev => `
    <div class="theme-option ${st.season === ev ? "selected" : ""}" data-pick-season="${ev}">
      <span>${ev}. évi bajnokság</span>
      <span>${st.season === ev ? "✓" : ""}</span>
    </div>
  `).join("");
  openModal("Szezon váltása", sHtml, `<button type="button" class="btn-secondary" id="modal-cancel-btn">Bezár</button>`);
  document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
  document.querySelectorAll("[data-pick-season]").forEach(el => {
    el.addEventListener("click", () => {
      const picked = el.dataset.pickSeason;
      if (!picked || !AVAILABLE_SEASONS.includes(picked)) return;
      syncSeasonInPrefs(picked);
      applySeasonConfigToState(picked);
      syncHeaderBrandAndSeason();
      closeModal();
      refresh();
    });
  });
}

function syncResetPlayoffMenuItem() {
  const resetBtn = document.querySelector('.gear-item[data-gaction="reset-playoff"]');
  if (!resetBtn) return;
  if (isSeasonClosed()) {
    resetBtn.classList.add("hidden-item");
    return;
  }
  const hasActivePlayoff = (Boolean(st.data?.teamStandings?.hasPlayoff) || Boolean(st.playoffStarted)) && !Boolean(st.playoffCleared);
  resetBtn.classList.toggle("hidden-item", !hasActivePlayoff);
}

function hasPlayoffRoundsInMatches() {
  const d = st.data;
  if (!d || !Array.isArray(d.rawMatches)) return false;
  return d.rawMatches.some(m =>
    /rájátszás|rajatszas|alsóház|alsohaz|felsőház|felsohaz|\br\s*\d+/i.test(`${m.tipus || ""} ${m.forduloNev || ""}`)
  );
}

function isRegularSeasonFinished() {
  if (isSeasonClosed()) return false;
  const d = st.data;
  if (!d || !d.teamStandings) return false;
  if (d.teamStandings.hasPlayoff || (Boolean(st.playoffStarted) && !Boolean(st.playoffCleared))) return false;

  const baseRows = d.teamStandings.baseRows || [];
  if (baseRows.length < 2) return false;

  if (hasPlayoffRoundsInMatches()) {
    return true;
  }

  const baseRoundNames = new Set(
    (d.rawMatches || [])
      .filter(m => !/rájátszás|rajatszas|alsóház|alsohaz|felsőház|felsohaz|\br\s*\d+/i.test(`${m.tipus || ""} ${m.forduloNev || ""}`))
      .map(m => normName(m.forduloNev || ""))
      .filter(Boolean)
  );

  const teamCount = baseRows.length;
  const autoRounds = teamCount % 2 === 1 ? teamCount : Math.max(1, teamCount - 1);
  const targetRounds = parseNonNegInt(st.leagueRounds);
  const expectedRounds = targetRounds > 0 ? targetRounds : autoRounds;
  const expectedMatchesPerTeam = teamCount % 2 === 1
    ? Math.max(1, expectedRounds - 1)
    : expectedRounds;
  const minPlayed = Math.min(...baseRows.map(t => Number(t.m || 0)));

  return baseRoundNames.size >= expectedRounds && minPlayed >= expectedMatchesPerTeam;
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
  st.playoffStarted = true;
  st.playoffCleared = false;
  st.showBaseArchive = false;
  writeSeasonConfig(st.season, st);
  savePrefs();
  syncSeasonInPrefs(st.season);
  recomputeAndRenderAll();
  syncResetPlayoffMenuItem();

  const ts = st.data?.teamStandings || {};
  const baseRows = ts.baseRows || [];
  const totalBase = baseRows.length;
  const relCount = st.leagueRelegated > 0 && totalBase > st.leagueRelegated ? st.leagueRelegated : 0;
  const activeCount = Math.max(0, totalBase - relCount);
  const fallbackUpperCount = Math.floor(activeCount / 2) + (activeCount % 2);
  const fallbackLowerCount = Math.max(0, activeCount - fallbackUpperCount);
  const fallbackRelText = relCount > 0 ? baseRows.slice(-relCount).map(x => x.team).join(", ") : "Nincs";

  const upperCount = (ts.playoffUpper || []).length || fallbackUpperCount;
  const lowerCount = (ts.playoffLower || []).length || fallbackLowerCount;
  const relText = ts.relegatedTeam || fallbackRelText;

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
  const s = String(st.season || getLatestActiveSeason()).trim();
  if (!rosterPlayersBySeason.has(s) && !rosterLoadingSeasons.has(s)) {
    ensureSeasonRosterLoaded(s);
  }

  const d = st.data;
  const rosterList = rosterPlayersBySeason.get(s) || [];
  const teamItems = [];
  const playerItems = [];
  const seenTeams = new Set();
  const seenPlayers = new Set();

  const teams = new Set([
    ...rosterList.map(x => x.team),
    ...(d?.teamStandings?.baseRows || []).map(x => x.team),
    ...(d?.players || []).map(x => x.team)
  ]);

  for (const t of teams) {
    if (t && !seenTeams.has(t.toLowerCase())) {
      seenTeams.add(t.toLowerCase());
      teamItems.push({ value: t, sub: "Csapat", searchText: t.toLowerCase(), isTeam: true });
    }
  }

  for (const p of rosterList) {
    const pk = typeof makePlayerKey === "function" ? makePlayerKey(p.name, p.team) : `${p.name}|${p.team}`.toLowerCase();
    if (p.name && !seenPlayers.has(pk)) {
      seenPlayers.add(pk);
      const subLabel = p.team || "Játékos";
      const searchText = `${p.name} ${p.team || ""} ${p.nickname || ""}`.toLowerCase();
      playerItems.push({ value: p.name, sub: subLabel, searchText, isTeam: false });
    }
  }

  if (d?.players) {
    for (const p of d.players) {
      const pk = typeof makePlayerKey === "function" ? makePlayerKey(p.name, p.team) : `${p.name}|${p.team}`.toLowerCase();
      if (p.name && !seenPlayers.has(pk)) {
        seenPlayers.add(pk);
        const subLabel = p.team || "Játékos";
        const searchText = `${p.name} ${p.team || ""}`.toLowerCase();
        playerItems.push({ value: p.name, sub: subLabel, searchText, isTeam: false });
      }
    }
  }

  teamItems.sort((a, b) => a.value.localeCompare(b, "hu"));
  playerItems.sort((a, b) => a.value.localeCompare(b, "hu"));

  return [...teamItems, ...playerItems];
}

function bindNameAutocomplete(inputEl, listEl) {
  if (!inputEl || !listEl) return;
  ensureSeasonRosterLoaded(st.season);

  const updateList = () => {
    const allItems = getKnownNameSuggestions();
    const q = inputEl.value.trim().toLowerCase();
    if (!q) {
      listEl.classList.remove("open");
      listEl.innerHTML = "";
      return;
    }
    const matches = allItems
      .filter(it => (it.searchText || `${it.value} ${it.sub}`).toLowerCase().includes(q))
      .slice(0, 12);

    if (!matches.length) {
      listEl.classList.remove("open");
      listEl.innerHTML = "";
      return;
    }

    listEl.innerHTML = matches.map(m => {
      const isPicked = inputEl.value.trim().toLowerCase() === m.value.toLowerCase();
      return `
        <button type="button" class="suggest-item ${isPicked ? "active" : ""}" data-pick-val="${esc(m.value)}"
          style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;${isPicked ? "background:rgba(139,69,19,0.2);border-left:4px solid var(--accent);font-weight:900;" : ""}">
          <span>${esc(m.value)}</span>
          <span class="suggest-sub">${esc(m.sub)}</span>
        </button>
      `;
    }).join("");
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
    .filter(it => (it.searchText || `${it.value} ${it.sub}`).toLowerCase().includes(q))
    .slice(0, 12);

  if (!matches.length) {
    qSuggest.classList.remove("open");
    qSuggest.innerHTML = "";
    return;
  }

  qSuggest.innerHTML = matches.map(m => {
    const isPicked = qInput.value.trim().toLowerCase() === m.value.toLowerCase();
    return `
      <button type="button" class="suggest-item ${isPicked ? "active" : ""}" data-qpick="${esc(m.value)}"
        style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;${isPicked ? "background:rgba(139,69,19,0.2);border-left:4px solid var(--accent);font-weight:900;" : ""}">
        <span>${esc(m.value)}</span>
        <span class="suggest-sub">${esc(m.sub)}</span>
      </button>
    `;
  }).join("");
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
  closeModal();
  document.getElementById("gear-dropdown")?.classList.remove("open");

  if (nextView === "league12" && isSeasonClosed()) {
    const latestSeason = getLatestActiveSeason();
    openModal(
      "Lezárt szezon",
      `<div style="font-size:0.86rem;line-height:1.45;">A <strong>${esc(st.season)}</strong>${getYearAdjSuffix(st.season)} szezon már lezárult, ezért a <strong>Fordulók</strong> felület itt nem aktív.</div>`,
      `
        <button type="button" class="btn-secondary" id="modal-cancel-btn">Bezár</button>
        <button type="button" class="btn-primary" id="switch-to-latest-season-btn">Váltás ${esc(latestSeason)}${getYearRaReSuffix(latestSeason)}</button>
      `
    );
    document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
    document.getElementById("switch-to-latest-season-btn")?.addEventListener("click", () => {
      syncSeasonInPrefs(latestSeason);
      applySeasonConfigToState(latestSeason);
      syncHeaderBrandAndSeason();
      closeModal();
      refresh().then(() => switchView("league12"));
    });
    return;
  }

  if (nextView !== "fixer" && nextView !== "scorer") st.prevView = nextView;
  st.view = nextView;
  saveActiveViewInSession(nextView);
  document.body.classList.toggle("scorer-active", nextView === "scorer");
  document.querySelectorAll(".view-panel").forEach(p => p.classList.remove("active"));
  const target = document.getElementById(`view-${nextView}`);
  if (target) target.classList.add("active");

  document.querySelectorAll(".menu-tile, .pdl-hub-card").forEach(t => {
    t.classList.toggle("active", t.dataset.view === nextView);
  });

  if (nextView === "league12") {
    const root = document.getElementById("pdl-league12-root");
    const legacyOut = document.getElementById("scorer-out");
    if (root) root.style.display = "block";
    if (legacyOut) legacyOut.style.display = "none";
    if (typeof pdlRenderLeague12UI === "function") {
      pdlRenderLeague12UI("pdl-league12-root");
    }
  } else if (nextView === "scorer") {
    const root = document.getElementById("pdl-league12-root");
    const legacyOut = document.getElementById("scorer-out");
    if (root) root.style.display = "none";
    if (legacyOut) legacyOut.style.display = "block";
    if (typeof renderScorer === "function") {
      renderScorer();
    }
  }

  applyNoSelectStyles();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function bindViewSwipeNavigation() {
  if (document.body.dataset.swipeBound === "1") return;
  document.body.dataset.swipeBound = "1";

  let startX = 0;
  let startY = 0;
  let tracking = false;
  let suppressClickOnce = false;

  const isInteractiveTarget = target =>
    Boolean(target && target.closest("input, textarea, select, [contenteditable='true']"));

  const isHorizontallyScrollable = target => {
    const mainWrap = document.querySelector("main.wrap");
    let el = target;
    while (el && el !== document.body && el !== mainWrap) {
      if (el.scrollWidth > el.clientWidth + 4) {
        const style = window.getComputedStyle ? window.getComputedStyle(el) : null;
        if (!style || style.overflowX === "auto" || style.overflowX === "scroll") {
          return true;
        }
      }
      el = el.parentElement;
    }
    return false;
  };

  const stepView = dir => {
    const curView = String(st.view || "home");
    if (curView === "scorer" || curView === "fixer") return;
    const activeOrder = isSeasonClosed()
      ? SWIPE_VIEW_ORDER.filter(v => v !== "league12")
      : SWIPE_VIEW_ORDER;
    const idx = activeOrder.indexOf(curView);
    if (idx === -1) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= activeOrder.length) return;
    const nextView = activeOrder[nextIdx];
    suppressClickOnce = true;
    clearUiTextSelection();
    switchView(nextView);
    setTimeout(() => {
      suppressClickOnce = false;
    }, 250);
  };

  document.addEventListener("pointerdown", ev => {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    const curView = String(st.view || "home");
    if (curView === "scorer" || curView === "fixer") {
      tracking = false;
      return;
    }
    if (ev.target && ev.target.closest("header.topbar, .modal-backdrop, .modal-box, #pdl-loading-screen")) {
      tracking = false;
      return;
    }
    if (isInteractiveTarget(ev.target) || isHorizontallyScrollable(ev.target)) {
      tracking = false;
      return;
    }
    if (document.getElementById("modal-backdrop")?.classList.contains("open")) {
      tracking = false;
      return;
    }
    startX = ev.clientX;
    startY = ev.clientY;
    tracking = true;
  }, { passive: true });

  document.addEventListener("pointerup", ev => {
    if (!tracking) return;
    tracking = false;
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (absX >= 75 && absX > absY * 1.5) {
      stepView(dx < 0 ? 1 : -1);
    }
  }, { passive: true });

  document.addEventListener("pointercancel", () => {
    tracking = false;
  });

  document.addEventListener("click", ev => {
    if (!suppressClickOnce) return;
    ev.preventDefault();
    ev.stopPropagation();
    suppressClickOnce = false;
  }, true);
}

function openModal(title, bodyHtml, footerHtml) {
  clearUiTextSelection();
  document.getElementById("modal-title").innerHTML = title;
  document.getElementById("modal-body").innerHTML = bodyHtml;
  document.getElementById("modal-footer").innerHTML = footerHtml || `<button type="button" class="btn-primary" id="modal-ok-btn">OK</button>`;
  const backdrop = document.getElementById("modal-backdrop");
  if (backdrop) {
    backdrop.style.userSelect = "none";
    backdrop.style.webkitUserSelect = "none";
    backdrop.style.webkitTouchCallout = "none";
    backdrop.classList.add("open");
  }
  applyNoSelectStyles();
  document.getElementById("modal-ok-btn")?.addEventListener("click", closeModal);
}

function closeModal() {
  clearUiTextSelection();
  const backdrop = document.getElementById("modal-backdrop");
  if (backdrop) {
    backdrop.classList.remove("open");
  }
}

document.getElementById("modal-backdrop")?.addEventListener("click", e => {
  if (e.target.id === "modal-backdrop") closeModal();
});

document.addEventListener("selectstart", ev => {
  if (ev.target.closest(".round-picker-btn, .modal-backdrop, .modal-box, .compact-round-scroll, .compact-round-option, .suggest-list, .suggest-item")) {
    ev.preventDefault();
    clearUiTextSelection();
  }
});

document.addEventListener("contextmenu", ev => {
  if (ev.target.closest(".round-picker-btn, .modal-backdrop, .modal-box, .compact-round-scroll, .compact-round-option, .suggest-list, .suggest-item")) {
    clearUiTextSelection();
  }
});

function openCompactDropdownModal(title, options, currentVal, onSelect) {
  const html = options.map(opt => {
    const val = typeof opt === "string" ? opt : opt.value;
    const lbl = typeof opt === "string" ? opt : opt.label;
    const active = String(val) === String(currentVal) && String(val) !== "";
    return `
      <button type="button" class="compact-round-option ${active ? "active" : ""}" data-dd-val="${esc(val)}"
        style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;${active ? "background:rgba(139,69,19,0.2);border-left:4px solid var(--accent);font-weight:900;" : ""}">
        <span>${esc(lbl)}</span>
        <span data-dd-mark="1" style="font-weight:900;color:var(--accent);">${active ? "✓ Kiválasztva" : ""}</span>
      </button>
    `;
  }).join("");

  openModal(
    esc(title),
    `<div class="compact-round-scroll" style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">${html || `<div class="muted">Nincs elérhető elem.</div>`}</div>`,
    `<button type="button" class="btn-secondary" id="modal-cancel-btn" style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">Bezár</button>`
  );

  document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
  document.querySelectorAll("[data-dd-val]").forEach(btn => {
    let committed = false;
    let pointerStarted = false;
    let startY = 0;
    let moved = false;

    const markPressed = ev => {
      clearUiTextSelection();
      pointerStarted = true;
      moved = false;
      startY = ev.clientY ?? (ev.touches?.[0]?.clientY || 0);
    };

    const trackMove = ev => {
      if (!pointerStarted) return;
      const y = ev.clientY ?? (ev.touches?.[0]?.clientY || 0);
      if (Math.abs(y - startY) > 10) moved = true;
    };

    const triggerSelect = ev => {
      if (committed) return;
      if (pointerStarted && moved) {
        pointerStarted = false;
        return;
      }
      committed = true;
      pointerStarted = false;
      ev.preventDefault();
      ev.stopPropagation();

      const list = btn.parentElement;
      if (list) {
        list.querySelectorAll(".compact-round-option").forEach(el => {
          el.classList.remove("active");
          el.style.background = "";
          el.style.borderLeft = "";
          el.style.fontWeight = "";
          const m = el.querySelector("[data-dd-mark]");
          if (m) m.textContent = "";
        });
      }
      btn.classList.add("active");
      btn.style.background = "rgba(139,69,19,0.2)";
      btn.style.borderLeft = "4px solid var(--accent)";
      btn.style.fontWeight = "900";
      const m = btn.querySelector("[data-dd-mark]");
      if (m) m.textContent = "✓ Kiválasztva";

      const picked = btn.dataset.ddVal || "";
      setTimeout(() => {
        closeModal();
        onSelect(picked);
      }, UI_SELECTION_HOLD_MS);
    };

    btn.addEventListener("pointerdown", markPressed);
    btn.addEventListener("pointermove", trackMove);
    btn.addEventListener("pointerup", triggerSelect);
    btn.addEventListener("click", ev => {
      if (pointerStarted) return;
      triggerSelect(ev);
    });
  });
}

function openWelcomeSetupModal() {
  ensureSeasonRosterLoaded(st.season);
  applySeasonConfigToState(st.season);
  let pickedTheme = st.themeKey;
  let pickedThemeMode = getCurrentThemeMode();
  const initTeamsVal = Number(st.leagueTeams) > 0 ? st.leagueTeams : "";
  const initRoundsVal = Number(st.leagueRounds) > 0 ? st.leagueRounds : "";
  const initRelVal = Number(st.leagueRelegated) > 0 ? st.leagueRelegated : "";

  const newThemeCardsHtml = renderNewThemeCardsHtml(pickedThemeMode, "data-setup-theme-mode");
  const legacyThemeListHtml = SHOW_LEGACY_THEMES
    ? Object.entries(THEMES).map(([k, th]) => `
        <div class="theme-option ${pickedTheme === k ? "selected" : ""}" data-setup-theme="${k}">
          <span>${esc(th.name)}</span>
          <div class="theme-swatches">
            ${th.swatches.map(col => `<span class="swatch-box" style="background:${col};"></span>`).join("")}
          </div>
        </div>
      `).join("")
    : "";

  openModal(
    "Első beállítások",
    `
      <div class="pdl-settings-stack">
        <div class="pdl-settings-card">
          <div class="pdl-settings-card-title">Megjelenés</div>
          ${newThemeCardsHtml}
          ${legacyThemeListHtml ? `<div style="margin-top:6px;">${legacyThemeListHtml}</div>` : ""}
        </div>
        <div class="pdl-settings-card">
          <div class="pdl-settings-card-title">Liga adatok (${esc(st.season)})</div>
          <div class="form-grid-3">
            <div class="form-field">
              <label>Csapatok</label>
              <input type="number" id="init-teams" value="${initTeamsVal}" min="0" max="32" />
            </div>
            <div class="form-field">
              <label>Fordulók</label>
              <input type="number" id="init-rounds" value="${initRoundsVal}" min="0" max="50" />
            </div>
            <div class="form-field">
              <label>Kiesők</label>
              <input type="number" id="init-rel" value="${initRelVal}" min="0" max="10" />
            </div>
          </div>
          <div class="form-field">
            <label>Kiemelt játékos / csapat</label>
            <input type="text" id="init-fav" value="${esc(st.favoriteName)}" autocomplete="off" />
            <div class="suggest-list" id="init-fav-suggest"></div>
          </div>
        </div>
      </div>
    `,
    `<button type="button" class="btn-primary" id="init-save-btn">Indítás</button>`
  );

  bindNameAutocomplete(
    document.getElementById("init-fav"),
    document.getElementById("init-fav-suggest")
  );

  document.querySelectorAll("[data-setup-theme-mode]").forEach(el => {
    el.addEventListener("click", () => {
      const m = el.dataset.setupThemeMode;
      pickedThemeMode = m === "light" || m === "base" ? m : "dark";
      document.querySelectorAll("[data-setup-theme-mode]").forEach(x => {
        x.classList.toggle("selected", x.dataset.setupThemeMode === pickedThemeMode);
      });
      setLeagueThemeMode(pickedThemeMode, false);
    });
  });

  if (SHOW_LEGACY_THEMES) {
    document.querySelectorAll("[data-setup-theme]").forEach(el => {
      el.addEventListener("click", () => {
        pickedTheme = el.dataset.setupTheme;
        document.querySelectorAll("[data-setup-theme]").forEach(x => {
          x.classList.toggle("selected", x.dataset.setupTheme === pickedTheme);
        });
        applyTheme(pickedTheme);
      });
    });
  }

  document.getElementById("init-save-btn")?.addEventListener("click", () => {
    st.themeKey = pickedThemeMode === "base" ? getDefaultLegacyThemeKey() : pickedTheme;
    st.leagueTeams = parseNonNegInt(document.getElementById("init-teams")?.value);
    st.leagueRounds = parseNonNegInt(document.getElementById("init-rounds")?.value);
    st.leagueRelegated = parseNonNegInt(document.getElementById("init-rel")?.value);
    st.favoriteName = String(document.getElementById("init-fav")?.value || "").trim();
    writeSeasonConfig(st.season, st);
    markOnboardingCompleted();
    savePrefs();
    syncSeasonInPrefs(st.season);
    applyTheme(st.themeKey);
    setLeagueThemeMode(pickedThemeMode, true);
    closeModal();
    recomputeAndRenderAll();
  });
}

function openCombinedSettingsModal() {
  ensureSeasonRosterLoaded(st.season);
  applySeasonConfigToState(st.season);
  const initialTheme = st.themeKey;
  const initialThemeMode = getCurrentThemeMode();
  let pickedTheme = st.themeKey;
  let pickedThemeMode = initialThemeMode;
  let pickedScorerShow = Boolean(st.showScorerBtn);
  let pickedThreeDartAvg = isThreeDartAvgEnabled(st.season);

  const cfgTeamsVal = Number(st.leagueTeams) > 0 ? st.leagueTeams : "";
  const cfgRoundsVal = Number(st.leagueRounds) > 0 ? st.leagueRounds : "";
  const cfgRelVal = Number(st.leagueRelegated) > 0 ? st.leagueRelegated : "";

  const restoreInitialTheme = () => {
    applyTheme(initialTheme);
    setLeagueThemeMode(initialThemeMode, false);
    closeModal();
  };

  const legacyThemesHtml = SHOW_LEGACY_THEMES
    ? Object.entries(THEMES).map(([k, th]) => `
        <div class="theme-option ${pickedTheme === k ? "selected" : ""}" data-pick-theme="${k}">
          <span>${esc(th.name)}</span>
          <div class="theme-swatches">
            ${th.swatches.map(col => `<span class="swatch-box" style="background:${col};"></span>`).join("")}
          </div>
        </div>
      `).join("")
    : "";

  const gearIconSvg = `
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  `;

  const html = `
    <div class="pdl-settings-stack">
      <div class="pdl-settings-card">
        <div class="pdl-settings-card-title">Megjelenés</div>
        ${renderNewThemeCardsHtml(pickedThemeMode, "data-pick-theme-mode")}
        ${legacyThemesHtml}
        <div class="pdl-settings-row">
          <span class="pdl-settings-row-label">Darts számláló megjelenítése</span>
          <button type="button" class="switch ${pickedScorerShow ? "on" : ""}" id="theme-scorer-switch" aria-pressed="${pickedScorerShow}"></button>
        </div>
        <div class="pdl-settings-row">
          <span class="pdl-settings-row-label">Mérkőzés átlag (${esc(st.season)})</span>
          <button type="button" class="switch ${pickedThreeDartAvg ? "on" : ""}" id="theme-3dart-avg-switch" aria-pressed="${pickedThreeDartAvg}"></button>
        </div>
      </div>

      <div class="pdl-settings-card">
        <div class="pdl-settings-card-title">Liga adatok (${esc(st.season)})</div>
        <div class="form-grid-3">
          <div class="form-field">
            <label>Csapatok</label>
            <input type="number" id="cfg-teams" value="${cfgTeamsVal}" min="0" max="32" />
          </div>
          <div class="form-field">
            <label>Fordulók</label>
            <input type="number" id="cfg-rounds" value="${cfgRoundsVal}" min="0" max="50" />
          </div>
          <div class="form-field">
            <label>Kiesők</label>
            <input type="number" id="cfg-rel" value="${cfgRelVal}" min="0" max="10" />
          </div>
        </div>
        <div class="form-field">
          <label>Kiemelt játékos / csapat</label>
          <input type="text" id="cfg-fav" value="${esc(st.favoriteName)}" autocomplete="off" />
          <div class="suggest-list" id="cfg-fav-suggest"></div>
        </div>
      </div>

      <div class="pdl-settings-card">
        <div class="pdl-settings-card-title">Eszközök</div>
        <div class="pdl-tools-grid">
          <button type="button" class="pdl-tool-btn" id="settings-fixer-btn">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"/></svg>
            <span>Adatjavító</span>
          </button>
          <button type="button" class="pdl-tool-btn" id="settings-export-btn">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>
            <span>Excel exportálása</span>
          </button>
        </div>
      </div>
    </div>
  `;

  openModal(
    `${gearIconSvg}<span>Beállítások</span>`,
    html,
    `
      <button type="button" class="btn-secondary" id="modal-cancel-btn">Mégse</button>
      <button type="button" class="btn-primary" id="settings-save-btn">Mentés</button>
    `
  );

  bindNameAutocomplete(
    document.getElementById("cfg-fav"),
    document.getElementById("cfg-fav-suggest")
  );

  const cancelBtn = document.getElementById("modal-cancel-btn");
  if (cancelBtn) {
    cancelBtn.onclick = ev => {
      ev.preventDefault();
      ev.stopPropagation();
      restoreInitialTheme();
    };
  }

  document.getElementById("settings-fixer-btn")?.addEventListener("click", () => {
    restoreInitialTheme();
    renderFixer();
    switchView("fixer");
  });

  document.getElementById("settings-export-btn")?.addEventListener("click", () => {
    restoreInitialTheme();
    exportExcelData();
  });

  document.getElementById("theme-scorer-switch")?.addEventListener("click", e => {
    pickedScorerShow = !pickedScorerShow;
    e.currentTarget.classList.toggle("on", pickedScorerShow);
    e.currentTarget.setAttribute("aria-pressed", String(pickedScorerShow));
  });

  document.getElementById("theme-3dart-avg-switch")?.addEventListener("click", e => {
    pickedThreeDartAvg = !pickedThreeDartAvg;
    e.currentTarget.classList.toggle("on", pickedThreeDartAvg);
    e.currentTarget.setAttribute("aria-pressed", String(pickedThreeDartAvg));
  });

  document.querySelectorAll("[data-pick-theme-mode]").forEach(el => {
    el.addEventListener("click", () => {
      const m = el.dataset.pickThemeMode;
      pickedThemeMode = m === "light" || m === "base" ? m : "dark";
      document.querySelectorAll("[data-pick-theme-mode]").forEach(x => {
        x.classList.toggle("selected", x.dataset.pickThemeMode === pickedThemeMode);
      });
      setLeagueThemeMode(pickedThemeMode, false);
    });
  });

  if (SHOW_LEGACY_THEMES) {
    document.querySelectorAll("[data-pick-theme]").forEach(el => {
      el.addEventListener("click", () => {
        pickedTheme = el.dataset.pickTheme;
        document.querySelectorAll("[data-pick-theme]").forEach(x => {
          x.classList.toggle("selected", x.dataset.pickTheme === pickedTheme);
        });
        applyTheme(pickedTheme);
      });
    });
  }

  document.getElementById("settings-save-btn")?.addEventListener("click", () => {
    st.showScorerBtn = pickedScorerShow;
    saveShowScorerPref(st.showScorerBtn);
    setThreeDartAvgEnabled(pickedThreeDartAvg, st.season);
    st.leagueTeams = parseNonNegInt(document.getElementById("cfg-teams")?.value);
    st.leagueRounds = parseNonNegInt(document.getElementById("cfg-rounds")?.value);
    st.leagueRelegated = parseNonNegInt(document.getElementById("cfg-rel")?.value);
    st.favoriteName = String(document.getElementById("cfg-fav")?.value || "").trim();
    st.themeKey = pickedThemeMode === "base" ? getDefaultLegacyThemeKey() : pickedTheme;
    writeSeasonConfig(st.season, st);
    markOnboardingCompleted();
    applyTheme(st.themeKey);
    setLeagueThemeMode(pickedThemeMode, true);
    savePrefs();
    syncSeasonInPrefs(st.season);
    closeModal();
    fillRecordSelectors(st.data ? st.data.players : []);
    recomputeAndRenderAll();
  });
}

function handleGearAction(action) {
  document.getElementById("gear-dropdown")?.classList.remove("open");

  if (action === "refresh") {
    refresh();
    return;
  }

  if (action === "app-refresh") {
    syncSeasonInPrefs(st.season);
    if (typeof window.pdlRefreshProgram === "function") {
      window.pdlRefreshProgram();
    } else {
      window.location.reload();
    }
    return;
  }

  if (action === "season") {
    openSeasonSwitcherModal();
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

  if (action === "settings" || action === "league-settings" || action === "theme") {
    openCombinedSettingsModal();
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
      st.playoffStarted = false;
      st.playoffCleared = true;
      st.playoffUpperTeams = [];
      st.playoffLowerTeams = [];
      st.showBaseArchive = false;
      writeSeasonConfig(st.season, st);
      savePrefs();
      syncSeasonInPrefs(st.season);
      closeModal();
      recomputeAndRenderAll();
      syncResetPlayoffMenuItem();
      openModal("Értesítés", `<div style="font-size:0.84rem;">Rájátszás törölve, alapszakasz visszaállítva!</div>`);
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
          <div class="muted" style="margin-top:8px;">Szezon: ${esc(st.season)} • Webes nézet 12-30-1</div>
        </div>
      `
    );
  }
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
  const s = String(st.season || getLatestActiveSeason()).trim();
  const rosterTeams = (rosterPlayersBySeason.get(s) || []).map(p => p.team);
  const list = Array.from(new Set([...rosterTeams, ...players.map(p => p.team)].filter(Boolean))).sort((a, b) => a.localeCompare(b, "hu"));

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

function syncHeaderBrandAndSeason() {
  const brandEl = document.querySelector(".brand");
  const activeSeason = String(st.season || getLatestActiveSeason());

  if (brandEl) {
    brandEl.innerHTML = `<span class="brand-title-part">Pénzügyi Darts Liga</span><span class="brand-season" id="brand-season-btn" role="button" tabindex="0" title="Szezon váltása" style="background:transparent !important;border:none !important;outline:none !important;box-shadow:none !important;border-radius:0 !important;padding:0 !important;margin:0 !important;color:inherit !important;font:inherit !important;font-weight:inherit !important;letter-spacing:inherit !important;line-height:inherit !important;text-decoration:none !important;white-space:nowrap;cursor:pointer;">${esc(activeSeason)}</span>`;
    const seasonBtn = document.getElementById("brand-season-btn");
    if (seasonBtn) {
      seasonBtn.addEventListener("click", e => {
        e.stopPropagation();
        openSeasonSwitcherModal();
      });
      seasonBtn.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          openSeasonSwitcherModal();
        }
      });
    }
  }
  syncClosedSeasonUi();
}

async function refresh() {
  restoreSeasonFromPrefs();
  syncSeasonInPrefs(st.season);
  syncHeaderBrandAndSeason();
  if (st.view === "league12" && isSeasonClosed()) {
    switchView("home");
  }
  st.expandedName = null;
  st.expandedTeam = null;
  st.expandedMatchKey = null;
  st.expandedRecordKey = null;
  st.data = await loadSeason(st.season);
  await ensureSeasonRosterLoaded(st.season);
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
  const l12Root = document.getElementById("pdl-league12-root");
  if (l12Root && l12Root.offsetParent !== null && !isSeasonClosed() && typeof pdlRenderLeague12UI === "function") {
    pdlRenderLeague12UI("pdl-league12-root");
  }
  applyNoSelectStyles();
  bindViewSwipeNavigation();
  syncHeaderBrandAndSeason();
}

applyTheme(st.themeKey);
setLeagueThemeMode(getCurrentThemeMode(), false);
syncHeaderBrandAndSeason();
syncResetPlayoffMenuItem();
applyNoSelectStyles();
bindViewSwipeNavigation();
ensureSeasonRosterLoaded(st.season);

document.getElementById("brand-home")?.addEventListener("click", e => {
  e.stopPropagation();
  switchView("home");
});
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

const recSearchInp = document.getElementById("rec-player-search");
const recSuggest = document.getElementById("rec-player-suggest");
const recClearBtn = document.getElementById("rec-player-clear-btn");

document.querySelectorAll(".tab-btn[data-rtab]").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll(".tab-btn[data-rtab]").forEach(x => x.classList.remove("active"));
  b.classList.add("active");
  st.recTab = b.dataset.rtab;
  st.recSelectedPlayer = "";
  st.recPlayerQuery = "";
  st.expandedRecordKey = null;
  if (recSearchInp) recSearchInp.value = "";
  recClearBtn?.classList.remove("visible");
  recSuggest?.classList.remove("open");
  if (recSuggest) recSuggest.innerHTML = "";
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

recSearchInp?.addEventListener("input", e => {
  st.recPlayerQuery = e.target.value;
  updateRecordPlayerSuggestions();
});

recSearchInp?.addEventListener("focus", () => {
  updateRecordPlayerSuggestions();
});

recClearBtn?.addEventListener("click", () => {
  if (recSearchInp) recSearchInp.value = "";
  st.recPlayerQuery = "";
  st.recSelectedPlayer = "";
  st.expandedRecordKey = null;
  recClearBtn.classList.remove("visible");
  recSuggest?.classList.remove("open");
  if (recSuggest) recSuggest.innerHTML = "";
  renderRekord();
  recSearchInp?.focus();
});

document.addEventListener("click", e => {
  if (recSuggest && !recSuggest.contains(e.target) && e.target !== recSearchInp) {
    recSuggest.classList.remove("open");
  }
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
  if (shouldResumeScorerView()) {
    switchView("scorer");
  } else {
    const restoredView = loadActiveViewFromSession();
    if (restoredView && restoredView !== "home") {
      if (restoredView === "league12" && isSeasonClosed()) {
        switchView("home");
      } else {
        switchView(restoredView);
      }
    }
  }
  if (!hasCompletedOnboarding()) {
    openWelcomeSetupModal();
  }
});
