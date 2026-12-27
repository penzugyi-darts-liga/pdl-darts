const REPO_BASE = "https://raw.githubusercontent.com/veresszoltan1970-cyber/PDL/main";
const WORKER_LIVE_URL = "https://pdl-inbox-worker.veresszoltan1970.workers.dev/live";
const ADMIN_PASS = "PDL2366!";

const THEMES = {
  traditional: {
    name: "Alap",
    bg: "#004d40",
    card: "#00382e",
    elevated: "#004237",
    text: "#ffffff",
    muted: "#a7ffeb",
    accent: "#ffa000",
    border: "rgba(128, 203, 196, 0.35)",
    menuBg: "#00332a",
    menuBorder: "#80cbc4",
    shadowDark: "rgba(0, 15, 10, 0.55)",
    shadowLight: "rgba(255, 255, 255, 0.08)",
    swatches: ["#004d40", "#00332a", "#ffa000"]
  },
  pastel_blue: {
    name: "Pasztell kék",
    bg: "#bbdefb",
    card: "#e3f2fd",
    elevated: "#ffffff",
    text: "#0d47a1",
    muted: "#1976d2",
    accent: "#1976d2",
    border: "rgba(144, 202, 249, 0.7)",
    menuBg: "#e3f2fd",
    menuBorder: "#90caf9",
    shadowDark: "rgba(25, 118, 210, 0.2)",
    shadowLight: "rgba(255, 255, 255, 0.85)",
    swatches: ["#bbdefb", "#e3f2fd", "#1976d2"]
  },
  beige: {
    name: "Bézs",
    bg: "#f5f5dc",
    card: "#fff8e7",
    elevated: "#ffffff",
    text: "#3e2723",
    muted: "#795548",
    accent: "#795548",
    border: "rgba(215, 204, 200, 0.75)",
    menuBg: "#fff8e7",
    menuBorder: "#d7ccc8",
    shadowDark: "rgba(121, 85, 72, 0.18)",
    shadowLight: "rgba(255, 255, 255, 0.9)",
    swatches: ["#f5f5dc", "#fff8e7", "#795548"]
  },
  dark: {
    name: "Éjszakai",
    bg: "#121212",
    card: "#1e1e1e",
    elevated: "#262626",
    text: "#ffffff",
    muted: "#b0bec5",
    accent: "#bb86fc",
    border: "rgba(187, 134, 252, 0.25)",
    menuBg: "#1e1e1e",
    menuBorder: "#37474f",
    shadowDark: "rgba(0, 0, 0, 0.65)",
    shadowLight: "rgba(255, 255, 255, 0.05)",
    swatches: ["#121212", "#1e1e1e", "#bb86fc"]
  },
  neumorph: {
    name: "Neumorph",
    bg: "#e0e5ec",
    card: "#e0e5ec",
    elevated: "#f8f9fb",
    text: "#2d3440",
    muted: "#6b7688",
    accent: "#2196f3",
    border: "rgba(255, 255, 255, 0.65)",
    menuBg: "#eef2f6",
    menuBorder: "#c5d0de",
    shadowDark: "rgba(163, 177, 198, 0.72)",
    shadowLight: "rgba(255, 255, 255, 0.85)",
    swatches: ["#e0e5ec", "#eef2f6", "#2196f3"]
  }
};

const PLAYOFF_MODES = {
  FULL_CARRY: "full_carry",
  POINTS_ONLY: "points_only",
  BONUS: "bonus",
  CLEAN_SLATE: "clean_slate"
};

const IND_RECORD_TYPES = [
  "Legtöbb győzelem",
  "Súlyozott győzelmi arány",
  "Összes extra pont",
  "Legtöbb 170+",
  "Legtöbb 140+",
  "Legtöbb DO 100+",
  "Legtöbb DO 70+",
  "Legmagasabb átlag (össz. mérk.)",
  "Legmagasabb meccsátlag",
  "Leghosszabb győzelmi sorozat",
  "Legtöbb 2:0-s győzelem"
];

const TEAM_RECORD_TYPES = [
  "Legjobb párosok",
  "Összes extra pont",
  "Legmagasabb meccsátlag",
  "Legtöbb 170+",
  "Legtöbb 140+",
  "Legtöbb DO 100+",
  "Legtöbb DO 70+"
];

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem("pdl_web_prefs_v1") || "{}");
  } catch {
    return {};
  }
}

function readSeasonConfigFromStorage(seasonKey) {
  try {
    const raw = localStorage.getItem("pdl_web_season_configs_v1");
    const map = raw ? JSON.parse(raw) : null;
    if (map && typeof map === "object" && map[seasonKey]) {
      return map[seasonKey];
    }
  } catch {}
  return null;
}

function getDefaultSeasonPlayoffState() {
  return {
    cleared: false,
    started: false,
    mode: PLAYOFF_MODES.FULL_CARRY,
    upperTeams: [],
    lowerTeams: []
  };
}

function normalizeSeasonPlayoffState(rawObj) {
  const src = rawObj && typeof rawObj === "object" ? rawObj : {};
  return {
    cleared: Boolean(src.cleared),
    started: Boolean(src.started),
    mode: Object.values(PLAYOFF_MODES).includes(src.mode) ? src.mode : PLAYOFF_MODES.FULL_CARRY,
    upperTeams: Array.isArray(src.upperTeams) ? src.upperTeams.map(String) : [],
    lowerTeams: Array.isArray(src.lowerTeams) ? src.lowerTeams.map(String) : []
  };
}

function getSeasonPlayoffState(seasonKey = st.season) {
  const key = String(seasonKey || "2026").trim();
  if (!st.playoffBySeason || typeof st.playoffBySeason !== "object") {
    st.playoffBySeason = {};
  }
  if (!st.playoffBySeason[key]) {
    st.playoffBySeason[key] = getDefaultSeasonPlayoffState();
  }
  return st.playoffBySeason[key];
}

function loadSeasonPlayoffStateIntoSt(seasonKey = st.season) {
  const ps = normalizeSeasonPlayoffState(getSeasonPlayoffState(seasonKey));
  st.playoffCleared = ps.cleared;
  st.playoffStarted = ps.started;
  st.playoffMode = ps.mode;
  st.playoffUpperTeams = [...ps.upperTeams];
  st.playoffLowerTeams = [...ps.lowerTeams];
}

function syncCurrentPlayoffStateToMap(seasonKey = st.season) {
  const key = String(seasonKey || "2026").trim();
  if (!st.playoffBySeason || typeof st.playoffBySeason !== "object") {
    st.playoffBySeason = {};
  }
  st.playoffBySeason[key] = {
    cleared: Boolean(st.playoffCleared),
    started: Boolean(st.playoffStarted),
    mode: Object.values(PLAYOFF_MODES).includes(st.playoffMode) ? st.playoffMode : PLAYOFF_MODES.FULL_CARRY,
    upperTeams: Array.isArray(st.playoffUpperTeams) ? st.playoffUpperTeams.map(String) : [],
    lowerTeams: Array.isArray(st.playoffLowerTeams) ? st.playoffLowerTeams.map(String) : []
  };
}

function savePrefs() {
  try {
    syncCurrentPlayoffStateToMap(st.season);
    const prev = loadPrefs();
    const sKey = String(st.season || prev.season || "2026").trim();
    const sCfg = readSeasonConfigFromStorage(sKey);
    const teamsVal = sCfg && sCfg.leagueTeams !== undefined ? sCfg.leagueTeams : st.leagueTeams;
    const roundsVal = sCfg && sCfg.leagueRounds !== undefined ? sCfg.leagueRounds : st.leagueRounds;
    const relVal = sCfg && sCfg.leagueRelegated !== undefined ? sCfg.leagueRelegated : st.leagueRelegated;

    localStorage.setItem("pdl_web_prefs_v1", JSON.stringify({
      ...prev,
      season: sKey,
      themeKey: st.themeKey,
      teamsCount: teamsVal,
      roundsCount: roundsVal,
      relegatedCount: relVal,
      favoriteName: st.favoriteName,
      playoffBySeason: st.playoffBySeason,
      showThreeDartAvgBySeason: st.showThreeDartAvgBySeason
    }));
  } catch {}
}

const saved = loadPrefs();
const toZeroOrNum = (val) => {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
};

const normalizedSeasonAvgMap = {};
if (saved.showThreeDartAvgBySeason && typeof saved.showThreeDartAvgBySeason === "object") {
  for (const [yr, flag] of Object.entries(saved.showThreeDartAvgBySeason)) {
    normalizedSeasonAvgMap[String(yr)] = Boolean(flag);
  }
}

const normalizedPlayoffBySeason = {};
if (saved.playoffBySeason && typeof saved.playoffBySeason === "object") {
  for (const [yr, ps] of Object.entries(saved.playoffBySeason)) {
    normalizedPlayoffBySeason[String(yr)] = normalizeSeasonPlayoffState(ps);
  }
}

const initialSeasonKey = String(saved.season || "2026").trim();
const initialSeasonCfg = readSeasonConfigFromStorage(initialSeasonKey);

const st = {
  isAdmin: false,
  season: initialSeasonKey,
  view: "home",
  prevView: "home",
  themeKey: THEMES[saved.themeKey] ? saved.themeKey : "neumorph",
  leagueTeams: initialSeasonCfg && initialSeasonCfg.leagueTeams !== undefined
    ? toZeroOrNum(initialSeasonCfg.leagueTeams)
    : (saved.teamsCount !== undefined ? toZeroOrNum(saved.teamsCount) : 0),
  leagueRounds: initialSeasonCfg && initialSeasonCfg.leagueRounds !== undefined
    ? toZeroOrNum(initialSeasonCfg.leagueRounds)
    : (saved.roundsCount !== undefined ? toZeroOrNum(saved.roundsCount) : 0),
  leagueRelegated: initialSeasonCfg && initialSeasonCfg.leagueRelegated !== undefined
    ? toZeroOrNum(initialSeasonCfg.leagueRelegated)
    : (saved.relegatedCount !== undefined ? toZeroOrNum(saved.relegatedCount) : 0),
  favoriteName: String(saved.favoriteName || ""),
  playoffBySeason: normalizedPlayoffBySeason,
  playoffCleared: false,
  playoffStarted: false,
  playoffMode: PLAYOFF_MODES.FULL_CARRY,
  playoffUpperTeams: [],
  playoffLowerTeams: [],
  showThreeDartAvgBySeason: normalizedSeasonAvgMap,
  tab: "Férfi",
  showMatchesInCard: false,
  expandedName: null,
  q: "",
  team: "",
  teamDetailed: false,
  showBaseArchive: false,
  expandedTeam: null,
  matchBranch: "all",
  matchRound: "",
  expandedMatchKey: null,
  recTab: "individual",
  recType: IND_RECORD_TYPES[0],
  recPlayerQuery: "",
  recSelectedPlayer: "",
  expandedRecordKey: null,
  vsHome: "",
  vsAway: "",
  fixerRound: "",
  fixerExpandedGroup: null,
  fixerEdits: {},
  data: null
};

function isThreeDartAvgEnabled(seasonKey = st.season) {
  const key = String(seasonKey || "2026");
  if (Object.prototype.hasOwnProperty.call(st.showThreeDartAvgBySeason, key)) {
    return Boolean(st.showThreeDartAvgBySeason[key]);
  }
  return true;
}

function setThreeDartAvgEnabled(enabled, seasonKey = st.season) {
  const key = String(seasonKey || "2026");
  st.showThreeDartAvgBySeason[key] = Boolean(enabled);
  savePrefs();
}

function applyTheme(key) {
  const t = THEMES[key] || THEMES.neumorph;
  st.themeKey = THEMES[key] ? key : "neumorph";
  const root = document.documentElement;
  root.style.setProperty("--bg", t.bg);
  root.style.setProperty("--card", t.card);
  root.style.setProperty("--surface-elevated", t.elevated);
  root.style.setProperty("--text", t.text);
  root.style.setProperty("--muted", t.muted);
  root.style.setProperty("--accent", t.accent);
  root.style.setProperty("--border", t.border);
  root.style.setProperty("--menu-bg", t.menuBg);
  root.style.setProperty("--menu-border", t.menuBorder);
  root.style.setProperty("--shadow-dark", t.shadowDark);
  root.style.setProperty("--shadow-light", t.shadowLight);
  savePrefs();
}

const esc = s => String(s || "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

function capitalizeToken(part) {
  const trimmed = String(part || "").trim();
  if (!trimmed) return "";
  if (/^\d+$/.test(trimmed)) return trimmed;
  return trimmed
    .split(/([-–—/])/)
    .map(seg => {
      if (!seg || /^[-–—/]$/.test(seg)) return seg;
      const lower = seg.toLocaleLowerCase("hu");
      return lower.charAt(0).toLocaleUpperCase("hu") + lower.slice(1);
    })
    .join("");
}

const normName = n => {
  const s = String(n || "").trim().replace(/\s+/g, " ");
  if (!s) return "";
  return s.split(" ").map(capitalizeToken).join(" ");
};

const isPairName = n => {
  const s = String(n || "").trim().replace(/\s+/g, " ");
  return s.includes("-") || s.includes("–") || s.includes("—") || s.includes("−") || s.includes("/") || s.includes("&");
};

const cleanPairName = n =>
  String(n || "").split(/[-–—−/&]/).map(x => normName(x)).filter(Boolean).sort((a, b) => a.localeCompare(b, "hu")).join(" - ");

const normTeam = t => {
  const s = String(t || "").trim();
  if (!s) return "";
  const l = s.toLowerCase();
  if (l.includes("raiffeisen")) return "RAIFFEISEN";
  if (l.includes("cofid")) return "COFIDIS";
  if (l.includes("garantiqa")) return "GARANTIQA";
  if (l.includes("erste")) return "ERSTE";
  if (l.includes("k&h")) return "K&H";
  if (l.includes("unicredit")) return "UNICREDIT";
  if (l.includes("mfb")) return "MFB";
  if (l.includes("otp 1") || l.includes("otp bank 1")) return "OTP 1";
  if (l.includes("otp 2") || l.includes("otp bank 2")) return "OTP 2";
  if (l.includes("mbh 1") || l.includes("mbh bank 1")) return "MBH 1";
  if (l.includes("mbh 2") || l.includes("mbh bank 2")) return "MBH 2";
  if (l.includes("mnb sk 1")) return "MNB SK 1";
  if (l.includes("mnb sk 2")) return "MNB SK 2";
  return s.toUpperCase();
};

const FULL_TEAM_DISPLAY_MAP = {
  "RAIFFEISEN": "RIDC-Raiffeisen",
  "COFIDIS": "Magyar Cofidis",
  "GARANTIQA": "GARANTIQA",
  "ERSTE": "Erste Bank",
  "K&H": "K&H Bank",
  "UNICREDIT": "Unicredit Se",
  "MFB": "MFB Bank",
  "OTP 1": "OTP Bank 1",
  "OTP 2": "OTP Bank 2",
  "MBH 1": "MBH Bank 1",
  "MBH 2": "MBH Bank 2",
  "MNB SK 1": "MNB SK 1",
  "MNB SK 2": "MNB SK 2"
};

const formatFullTeamName = (rawOrShortTeam, fullNameMap) => {
  const rawTrimmed = String(rawOrShortTeam || "").trim();
  if (!rawTrimmed) return "";
  const low = rawTrimmed.toLowerCase();
  if (fullNameMap && fullNameMap.has(low)) return fullNameMap.get(low);
  const shortCode = normTeam(rawTrimmed);
  if (fullNameMap && fullNameMap.has(shortCode.toLowerCase())) return fullNameMap.get(shortCode.toLowerCase());
  if (FULL_TEAM_DISPLAY_MAP[shortCode]) return FULL_TEAM_DISPLAY_MAP[shortCode];
  return rawTrimmed;
};

const makePlayerKey = (name, team) => {
  const n = String(name || "").trim().toLowerCase();
  const t = normTeam(team).toLowerCase();
  return t ? `${t}|${n}` : n;
};

const parsePair = str => {
  if (!str || typeof str !== "string") return null;
  const p = str.split(":").map(x => Number(x.trim()));
  if (p.length !== 2 || Number.isNaN(p[0]) || Number.isNaN(p[1])) return null;
  return { a: p[0], b: p[1] };
};

function isFavoriteMatch(playerName, playerTeam) {
  const fav = st.favoriteName.trim().toLowerCase();
  if (!fav) return false;
  return String(playerName || "").toLowerCase().includes(fav) || String(playerTeam || "").toLowerCase().includes(fav);
}

function resolveUrl(url, seasonBase) {
  const u = String(url || "").trim();
  if (!u) return "";
  if (u.startsWith("http://") || u.startsWith("https://")) return u;
  return `${seasonBase}/${u.replace(/^\/+/, "")}`;
}

function isPlayoffRoundLabel(text) {
  return /rájátszás|rajatszas|alsóház|alsohaz|felsőház|felsohaz|\br\s*\d+/i.test(String(text || ""));
}

function getRoundSortKey(roundName, fallbackForduloNum) {
  const trimmed = String(roundName || "").trim();
  const isPlayoff = isPlayoffRoundLabel(trimmed);
  const numMatch = trimmed.match(/\d+/);
  const num = numMatch ? Number(numMatch[0]) : (Number(fallbackForduloNum) || 999);
  return isPlayoff ? 1000 + num : num;
}

function getMatchRoundIdentity(m) {
  const rName = String(m?.forduloNev || "").trim().toLowerCase();
  const tip = String(m?.tipus || "").trim().toLowerCase();
  if (rName) return `${tip}|${rName}`;
  const fNum = Number(m?.fordulo || 0);
  return `${tip}|${fNum || String(m?.datum || "").trim()}`;
}

function filterOutLatestRoundMatches(matchesList) {
  if (!Array.isArray(matchesList) || !matchesList.length) return [];
  const sorted = [...matchesList].sort((a, b) =>
    (getRoundSortKey(a.forduloNev, a.fordulo) - getRoundSortKey(b.forduloNev, b.fordulo)) ||
    String(a.datum || "").localeCompare(String(b.datum || ""))
  );
  const lastKey = getMatchRoundIdentity(sorted[sorted.length - 1]);
  if (!lastKey) return [];
  return sorted.filter(m => getMatchRoundIdentity(m) !== lastKey);
}

function extractRoundLabel(roundName, fallbackIdx, fallbackForduloNum) {
  const trimmed = String(roundName || "").trim();
  const numMatch = trimmed.match(/\d+/);
  const num = numMatch ? Number(numMatch[0]) : (Number(fallbackForduloNum) || null);
  if (isPlayoffRoundLabel(trimmed)) {
    return num ? `R${num}` : "R";
  }
  if (num && num >= 1 && num <= 20) return `${num}.`;
  return `${Math.max(1, fallbackIdx)}.`;
}

async function getJson(url) {
  if (!url) return null;
  try {
    const sep = url.includes("?") ? "&" : "?";
    const bustUrl = `${url}${sep}t=${Date.now()}`;
    const r = await fetch(bustUrl, { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

function applyFixerOverridesToMatches(rawMatches) {
  const edits = st.fixerEdits || {};
  return rawMatches.map(m => {
    const rName = m.forduloNev || "";
    const hCs = m.hazai_csapat || "";
    const vCs = m.vendeg_csapat || "";
    const nextMeccsek = Array.isArray(m.meccsek) ? m.meccsek.map(g => {
      const key = `${rName}|${hCs}|${vCs}|${g.hazai}|${g.vendeg}`;
      const ov = edits[key];
      if (!ov) return g;
      return {
        ...g,
        eredmeny: ov.result !== undefined ? ov.result : g.eredmeny,
        h_atlag: ov.hAvg !== undefined ? (Number(String(ov.hAvg).replace(",", ".")) || 0) : g.h_atlag,
        v_atlag: ov.vAvg !== undefined ? (Number(String(ov.vAvg).replace(",", ".")) || 0) : g.v_atlag
      };
    }) : [];
    return { ...m, meccsek: nextMeccsek };
  });
}

function recomputeAllFromRaw(baseRawMatches, playerMetaMap, resolver, teamRosterMap) {
  const rawMatches = applyFixerOverridesToMatches(baseRawMatches);

  rawMatches.sort((a, b) =>
    (getRoundSortKey(a.forduloNev, a.fordulo) - getRoundSortKey(b.forduloNev, b.fordulo)) ||
    String(a.datum || "").localeCompare(String(b.datum || ""))
  );

  const currentRanking = computeIndividualRanking(rawMatches, playerMetaMap, resolver);
  const lastRoundKey = rawMatches.length ? getMatchRoundIdentity(rawMatches[rawMatches.length - 1]) : null;
  const prevMatches = lastRoundKey ? rawMatches.filter(x => getMatchRoundIdentity(x) !== lastRoundKey) : [];
  const prevRanking = computeIndividualRanking(prevMatches, playerMetaMap, resolver);

  const prevPosMap = new Map();
  prevRanking.forEach((item, idx) => prevPosMap.set(makePlayerKey(item.name, item.team), idx + 1));

  const players = currentRanking.map((p, idx) => {
    const currPos = idx + 1;
    const prevPos = prevPosMap.get(makePlayerKey(p.name, p.team));
    const trend = prevPos ? (prevPos - currPos) : 0;
    return { ...p, rank: currPos, trend };
  });

  const rankHistory = computeRankHistory(rawMatches, playerMetaMap, resolver);
  const teamStandings = buildTeamStandingsData(rawMatches, teamRosterMap);
  const recordsBundle = computeRecordsBundle(rawMatches, resolver);

  let bestMatchAvg = null;
  for (const m of rawMatches) {
    const hTeam = normTeam(m.hazai_csapat);
    const vTeam = normTeam(m.vendeg_csapat);
    for (const g of (m.meccsek || [])) {
      if (!g || isPairName(g.hazai) || isPairName(g.vendeg)) continue;
      const hn = resolver(g.hazai, hTeam);
      const vn = resolver(g.vendeg, vTeam);
      const ha = Number(g.h_atlag || 0);
      const va = Number(g.v_atlag || 0);
      if (ha > 0 && (!bestMatchAvg || ha > bestMatchAvg.val)) bestMatchAvg = { who: hn, sub: hTeam, val: ha };
      if (va > 0 && (!bestMatchAvg || va > bestMatchAvg.val)) bestMatchAvg = { who: vn, sub: vTeam, val: va };
    }
  }

  return { players, rankHistory, teamStandings, recordsBundle, rawMatches, bestMatchAvg };
}

function computeIndividualRanking(rawMatches, playerMetaMap, resolver) {
  const pMap = new Map();
  const avgCntMap = new Map();

  const ensureP = (raw, teamHint) => {
    const official = resolver(raw, teamHint);
    if (!official || isPairName(official)) return null;
    const teamClean = normTeam(teamHint);
    const key = makePlayerKey(official, teamClean);
    if (!pMap.has(key)) {
      const meta = playerMetaMap.get(key) || playerMetaMap.get(official.toLowerCase());
      pMap.set(key, {
        name: official,
        team: normTeam(meta?.team || teamClean),
        sex: meta?.sex || "Férfi",
        legW: 0,
        legL: 0,
        wins: 0,
        matchesPlayed: 0,
        avgSum: 0,
        maxMatchAvg: 0,
        d140: 0,
        d170: 0,
        co70: 0,
        do100: 0,
        currStreak: 0,
        maxStreak: 0,
        clean20Wins: 0,
        historyMatches: []
      });
    }
    const p = pMap.get(key);
    if (!p.team && teamClean) p.team = teamClean;
    return p;
  };

  for (const m of rawMatches) {
    if (!m || typeof m !== "object") continue;
    const hTeam = normTeam(m.hazai_csapat);
    const vTeam = normTeam(m.vendeg_csapat);
    const roundShort = extractRoundLabel(m.forduloNev, 0, m.fordulo);

    if (Array.isArray(m.meccsek)) {
      for (const g of m.meccsek) {
        if (!g) continue;
        if (isPairName(g.hazai) || isPairName(g.vendeg)) continue;

        const hp = ensureP(g.hazai, hTeam);
        const vp = ensureP(g.vendeg, vTeam);
        const lr = parsePair(g.eredmeny);
        const ha = Number(g.h_atlag || 0);
        const va = Number(g.v_atlag || 0);

        if (hp && lr) {
          hp.legW += lr.a;
          hp.legL += lr.b;
          hp.matchesPlayed += 1;
          if (ha > hp.maxMatchAvg) hp.maxMatchAvg = ha;
          if (lr.a > lr.b) {
            hp.wins += 1;
            hp.currStreak += 1;
            if (hp.currStreak > hp.maxStreak) hp.maxStreak = hp.currStreak;
            if (lr.a === 2 && lr.b === 0) hp.clean20Wins += 1;
            if (vp) vp.currStreak = 0;
          } else if (lr.b > lr.a) {
            hp.currStreak = 0;
          }
          if (ha > 0) {
            hp.avgSum += ha;
            const hk = makePlayerKey(hp.name, hp.team || hTeam);
            avgCntMap.set(hk, (avgCntMap.get(hk) || 0) + 1);
          }
          hp.historyMatches.push({
            round: m.forduloNev || roundShort,
            oppTeam: vTeam,
            opp: vp ? vp.name : normName(g.vendeg),
            res: `${lr.a}:${lr.b}`,
            avg: ha,
            win: lr.a > lr.b
          });
        }

        if (vp && lr) {
          vp.legW += lr.b;
          vp.legL += lr.a;
          vp.matchesPlayed += 1;
          if (va > vp.maxMatchAvg) vp.maxMatchAvg = va;
          if (lr.b > lr.a) {
            vp.wins += 1;
            vp.currStreak += 1;
            if (vp.currStreak > vp.maxStreak) vp.maxStreak = vp.currStreak;
            if (lr.b === 2 && lr.a === 0) vp.clean20Wins += 1;
            if (hp) hp.currStreak = 0;
          } else if (lr.a > lr.b) {
            vp.currStreak = 0;
          }
          if (va > 0) {
            vp.avgSum += va;
            const vk = makePlayerKey(vp.name, vp.team || vTeam);
            avgCntMap.set(vk, (avgCntMap.get(vk) || 0) + 1);
          }
          vp.historyMatches.push({
            round: m.forduloNev || roundShort,
            oppTeam: hTeam,
            opp: hp ? hp.name : normName(g.hazai),
            res: `${lr.b}:${lr.a}`,
            avg: va,
            win: lr.b > lr.a
          });
        }
      }
    }

    if (Array.isArray(m.statisztikak)) {
      for (const s of m.statisztikak) {
        if (!s || isPairName(s.nev)) continue;
        const d140 = Number(s.d_140 || 0);
        const d170 = Number(s.d_170 || 0);
        const co70 = Number(s.co_70 || 0);
        const do100 = Number(s.do_100 || 0);
        if (d140 + d170 + co70 + do100 <= 0) continue;

        const sTeam = normTeam(s.csapat);
        const official = resolver(s.nev, sTeam);
        if (!official || isPairName(official)) continue;

        let p = pMap.get(makePlayerKey(official, sTeam)) ||
          Array.from(pMap.values()).find(x => x.name.toLowerCase() === official.toLowerCase() && (!sTeam || x.team === sTeam));
        if (!p) {
          p = ensureP(official, sTeam);
        }
        if (!p) continue;
        p.d140 += d140;
        p.d170 += d170;
        p.co70 += co70;
        p.do100 += do100;
      }
    }
  }

  return Array.from(pMap.values())
    .map(p => {
      const cnt = avgCntMap.get(makePlayerKey(p.name, p.team)) || 0;
      const avg = cnt > 0 ? p.avgSum / cnt : 0;
      const extraPts = (p.d170 * 2) + (p.do100 * 2) + (p.d140 * 1) + (p.co70 * 1);
      const pts = p.wins + extraPts;
      const diff = p.legW - p.legL;
      const weightedWinPct = ((p.wins + 2.0) / (p.matchesPlayed + 4.0)) * 100.0;
      return {
        ...p,
        avg,
        extraPts,
        pts,
        diff,
        weightedWinPct,
        historyMatches: [...p.historyMatches].reverse()
      };
    })
    .filter(p => p.matchesPlayed > 0 || p.extraPts > 0)
    .sort((a, b) =>
      (b.pts - a.pts) ||
      (b.diff - a.diff) ||
      (b.avg - a.avg) ||
      a.name.localeCompare(b.name, "hu")
    );
}

function computeRankHistory(rawMatches, playerMetaMap, resolver) {
  const validRounds = rawMatches.filter(m =>
    Array.isArray(m.meccsek) && m.meccsek.some(g => g && g.eredmeny && g.eredmeny !== "0:0" && g.eredmeny.includes(":"))
  );

  const groups = new Map();
  for (const m of validRounds) {
    const rName = normName(m.forduloNev || "Forduló");
    if (!groups.has(rName)) groups.set(rName, []);
    groups.get(rName).push(m);
  }

  const sortedRoundNames = Array.from(groups.keys()).sort((a, b) => getRoundSortKey(a) - getRoundSortKey(b));
  const historyMap = { Férfi: new Map(), Női: new Map(), Összes: new Map() };
  const cumulativeMatches = [];
  let baseFallback = 0;

  for (const rName of sortedRoundNames) {
    const roundItems = groups.get(rName);
    if (!isPlayoffRoundLabel(rName)) baseFallback += 1;
    const label = extractRoundLabel(rName, baseFallback, roundItems[0]?.fordulo);

    const activePlayers = new Set();
    const activeTeams = new Set();

    for (const m of roundItems) {
      cumulativeMatches.push(m);
      const ht = normTeam(m.hazai_csapat);
      const vt = normTeam(m.vendeg_csapat);
      if (ht) activeTeams.add(ht);
      if (vt) activeTeams.add(vt);

      if (Array.isArray(m.meccsek)) {
        for (const g of m.meccsek) {
          if (!g) continue;
          if (isPairName(g.hazai) || isPairName(g.vendeg)) continue;
          const hn = resolver(g.hazai, ht);
          const vn = resolver(g.vendeg, vt);
          if (hn) activePlayers.add(makePlayerKey(hn, ht));
          if (vn) activePlayers.add(makePlayerKey(vn, vt));
        }
      }
    }

    const ranking = computeIndividualRanking(cumulativeMatches, playerMetaMap, resolver);
    const lists = {
      Férfi: ranking.filter(p => p.sex === "Férfi"),
      Női: ranking.filter(p => p.sex === "Női"),
      Összes: ranking
    };

    for (const cat of ["Férfi", "Női", "Összes"]) {
      lists[cat].forEach((p, idx) => {
        const key = makePlayerKey(p.name, p.team);
        const teamPlayed = !p.team || activeTeams.has(p.team);
        const missed = !activePlayers.has(key) || !teamPlayed;
        if (!historyMap[cat].has(key)) historyMap[cat].set(key, []);
        historyMap[cat].get(key).push({ label, rank: idx + 1, missed });
      });
    }
  }

  return historyMap;
}

function computeRecordsBundle(rawMatches, resolver) {
  const sortedMatches = [...rawMatches].sort((a, b) =>
    (getRoundSortKey(a.forduloNev, a.fordulo) - getRoundSortKey(b.forduloNev, b.fordulo)) ||
    String(a.datum || "").localeCompare(String(b.datum || ""))
  );

  const playerCtx = new Map();
  const playerMaxAvgCtx = new Map();
  const teamExtraCtx = new Map();
  const teamMaxAvgCtx = new Map();

  const addPlayerCtx = (pName, pTeam, typeKey, roundName, oppTeam, count) => {
    if (!pName || isPairName(pName) || count <= 0) return;
    const pk = makePlayerKey(pName, pTeam);
    if (!playerCtx.has(pk)) playerCtx.set(pk, new Map());
    const tMap = playerCtx.get(pk);
    if (!tMap.has(typeKey)) tMap.set(typeKey, []);
    tMap.get(typeKey).push({ roundName, oppTeam, count });
  };

  const addTeamExtraCtx = (teamName, typeKey, roundName, oppTeam, pName, count) => {
    if (!teamName || count <= 0) return;
    const tk = teamName.toUpperCase();
    if (!teamExtraCtx.has(tk)) teamExtraCtx.set(tk, new Map());
    const tMap = teamExtraCtx.get(tk);
    if (!tMap.has(typeKey)) tMap.set(typeKey, new Map());
    const mMap = tMap.get(typeKey);
    const mKey = `${roundName}__${oppTeam}`;
    if (!mMap.has(mKey)) {
      mMap.set(mKey, { roundName, oppTeam, count: 0, breakdown: new Map() });
    }
    const entry = mMap.get(mKey);
    entry.count += count;
    if (pName) {
      entry.breakdown.set(pName, (entry.breakdown.get(pName) || 0) + count);
    }
  };

  for (const m of sortedMatches) {
    const hTeam = normTeam(m.hazai_csapat);
    const vTeam = normTeam(m.vendeg_csapat);
    const roundName = m.forduloNev || "Forduló";
    const rows = Array.isArray(m.meccsek) ? m.meccsek : [];
    const extras = Array.isArray(m.statisztikak) ? m.statisztikak : [];

    const hAvgs = [];
    const vAvgs = [];

    for (const g of rows) {
      if (!g) continue;
      const isHP = isPairName(g.hazai);
      const isVP = isPairName(g.vendeg);
      if (isHP || isVP) continue;

      const hn = resolver(g.hazai, hTeam);
      const vn = resolver(g.vendeg, vTeam);
      const ha = Number(g.h_atlag || 0);
      const va = Number(g.v_atlag || 0);

      if (ha > 0) {
        hAvgs.push(ha);
        if (hn) {
          const hk = makePlayerKey(hn, hTeam);
          const prev = playerMaxAvgCtx.get(hk);
          if (!prev || ha > prev.avg) {
            playerMaxAvgCtx.set(hk, { roundName, oppTeam: vTeam, avg: ha });
          }
        }
      }
      if (va > 0) {
        vAvgs.push(va);
        if (vn) {
          const vk = makePlayerKey(vn, vTeam);
          const prev = playerMaxAvgCtx.get(vk);
          if (!prev || va > prev.avg) {
            playerMaxAvgCtx.set(vk, { roundName, oppTeam: hTeam, avg: va });
          }
        }
      }
    }

    if (hAvgs.length && hTeam) {
      const avgH = hAvgs.reduce((a, b) => a + b, 0) / hAvgs.length;
      const prev = teamMaxAvgCtx.get(hTeam);
      if (!prev || avgH > prev.avg) teamMaxAvgCtx.set(hTeam, { roundName, oppTeam: vTeam, avg: avgH });
    }
    if (vAvgs.length && vTeam) {
      const avgV = vAvgs.reduce((a, b) => a + b, 0) / vAvgs.length;
      const prev = teamMaxAvgCtx.get(vTeam);
      if (!prev || avgV > prev.avg) teamMaxAvgCtx.set(vTeam, { roundName, oppTeam: hTeam, avg: avgV });
    }

    for (const s of extras) {
      const sTeam = normTeam(s.csapat);
      const pName = resolver(s.nev, sTeam);
      if (!pName) continue;
      const matchRow = rows.find(g => {
        const hn = resolver(g.hazai, hTeam);
        const vn = resolver(g.vendeg, vTeam);
        return (hn === pName && (!sTeam || sTeam === hTeam)) || (vn === pName && (!sTeam || sTeam === vTeam));
      });
      const isHome = matchRow
        ? (resolver(matchRow.hazai, hTeam) === pName && (!sTeam || sTeam === hTeam))
        : (sTeam === hTeam);
      const ownTeam = isHome ? hTeam : vTeam;
      const oppTeam = isHome ? vTeam : hTeam;

      const d170 = Number(s.d_170 || 0);
      const d140 = Number(s.d_140 || 0);
      const do100 = Number(s.do_100 || 0);
      const co70 = Number(s.co_70 || 0);
      const sumExtra = (d170 * 2) + (do100 * 2) + (d140 * 1) + (co70 * 1);

      if (!isPairName(pName)) {
        addPlayerCtx(pName, ownTeam, "Összes extra pont", roundName, oppTeam, sumExtra);
        addPlayerCtx(pName, ownTeam, "Legtöbb 170+", roundName, oppTeam, d170);
        addPlayerCtx(pName, ownTeam, "Legtöbb 140+", roundName, oppTeam, d140);
        addPlayerCtx(pName, ownTeam, "Legtöbb DO 100+", roundName, oppTeam, do100);
        addPlayerCtx(pName, ownTeam, "Legtöbb DO 70+", roundName, oppTeam, co70);
      }

      addTeamExtraCtx(ownTeam, "Összes extra pont", roundName, oppTeam, pName, sumExtra);
      addTeamExtraCtx(ownTeam, "Legtöbb 170+", roundName, oppTeam, pName, d170);
      addTeamExtraCtx(ownTeam, "Legtöbb 140+", roundName, oppTeam, pName, d140);
      addTeamExtraCtx(ownTeam, "Legtöbb DO 100+", roundName, oppTeam, pName, do100);
      addTeamExtraCtx(ownTeam, "Legtöbb DO 70+", roundName, oppTeam, pName, co70);
    }
  }

  function computePairs(list) {
    const map = new Map();
    for (const m of list) {
      const hTeam = normTeam(m.hazai_csapat);
      const vTeam = normTeam(m.vendeg_csapat);
      for (const g of (m.meccsek || [])) {
        const lr = parsePair(g?.eredmeny);
        if (!lr) continue;
        if (isPairName(g.hazai)) {
          const pname = cleanPairName(resolver(g.hazai, hTeam));
          const key = `${pname}__${hTeam}`;
          if (!map.has(key)) map.set(key, { pairName: pname, team: hTeam, wins: 0, played: 0, lw: 0, ll: 0 });
          const cur = map.get(key);
          cur.played += 1;
          cur.lw += lr.a;
          cur.ll += lr.b;
          if (lr.a > lr.b) cur.wins += 1;
        }
        if (isPairName(g.vendeg)) {
          const pname = cleanPairName(resolver(g.vendeg, vTeam));
          const key = `${pname}__${vTeam}`;
          if (!map.has(key)) map.set(key, { pairName: pname, team: vTeam, wins: 0, played: 0, lw: 0, ll: 0 });
          const cur = map.get(key);
          cur.played += 1;
          cur.lw += lr.b;
          cur.ll += lr.a;
          if (lr.b > lr.a) cur.wins += 1;
        }
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      (b.wins - a.wins) || ((b.lw - b.ll) - (a.lw - a.ll)) || (a.played - b.played)
    );
  }

  const currPairs = computePairs(sortedMatches);
  const prevPairsMatches = filterOutLatestRoundMatches(sortedMatches);
  const prevPairs = prevPairsMatches.length ? computePairs(prevPairsMatches) : [];
  const prevPairRank = new Map();
  prevPairs.forEach((p, i) => prevPairRank.set(`${p.pairName}__${p.team}`, i + 1));
  const pairs = currPairs.map((p, i) => {
    const prev = prevPairRank.get(`${p.pairName}__${p.team}`);
    return { ...p, trend: prev ? (prev - (i + 1)) : 0 };
  });

  function computeTeamExtras(list) {
    const map = new Map();
    for (const m of list) {
      const hTeam = normTeam(m.hazai_csapat);
      const vTeam = normTeam(m.vendeg_csapat);
      const rows = Array.isArray(m.meccsek) ? m.meccsek : [];
      const hAvgs = rows.filter(g => g && !isPairName(g.hazai) && !isPairName(g.vendeg) && Number(g.h_atlag || 0) > 0).map(g => Number(g.h_atlag));
      const vAvgs = rows.filter(g => g && !isPairName(g.hazai) && !isPairName(g.vendeg) && Number(g.v_atlag || 0) > 0).map(g => Number(g.v_atlag));

      const ensure = t => {
        if (!t) return null;
        if (!map.has(t)) map.set(t, { team: t, d170: 0, d140: 0, do100: 0, co70: 0, extraPts: 0, maxAvg: 0, avgSum: 0, avgCnt: 0, trend: 0 });
        return map.get(t);
      };

      const ht = ensure(hTeam);
      const vt = ensure(vTeam);
      if (ht && hAvgs.length) {
        const a = hAvgs.reduce((x, y) => x + y, 0) / hAvgs.length;
        if (a > ht.maxAvg) ht.maxAvg = a;
        ht.avgSum += hAvgs.reduce((x, y) => x + y, 0);
        ht.avgCnt += hAvgs.length;
      }
      if (vt && vAvgs.length) {
        const a = vAvgs.reduce((x, y) => x + y, 0) / vAvgs.length;
        if (a > vt.maxAvg) vt.maxAvg = a;
        vt.avgSum += vAvgs.reduce((x, y) => x + y, 0);
        vt.avgCnt += vAvgs.length;
      }

      for (const s of (m.statisztikak || [])) {
        const sTeam = normTeam(s.csapat);
        const pName = resolver(s.nev, sTeam);
        const matchRow = rows.find(g => {
          const hn = resolver(g.hazai, hTeam);
          const vn = resolver(g.vendeg, vTeam);
          return (hn === pName && (!sTeam || sTeam === hTeam)) || (vn === pName && (!sTeam || sTeam === vTeam));
        });
        const isHome = matchRow
          ? (resolver(matchRow.hazai, hTeam) === pName && (!sTeam || sTeam === hTeam))
          : (sTeam === hTeam);
        const tObj = ensure(isHome ? hTeam : vTeam);
        if (!tObj) continue;
        const d170 = Number(s.d_170 || 0);
        const d140 = Number(s.d_140 || 0);
        const do100 = Number(s.do_100 || 0);
        const co70 = Number(s.co_70 || 0);
        tObj.d170 += d170;
        tObj.d140 += d140;
        tObj.do100 += do100;
        tObj.co70 += co70;
        tObj.extraPts += (d170 * 2) + (do100 * 2) + (d140 * 1) + (co70 * 1);
      }
    }
    return Array.from(map.values());
  }

  const currTeamExt = computeTeamExtras(sortedMatches);
  const prevTeamExtMatches = filterOutLatestRoundMatches(sortedMatches);
  const prevTeamExt = prevTeamExtMatches.length ? computeTeamExtras(prevTeamExtMatches) : [];
  const prevTeamRank = new Map();
  prevTeamExt.forEach((t, i) => prevTeamRank.set(t.team, i + 1));
  const teamExtras = currTeamExt.map((t, i) => {
    const prev = prevTeamRank.get(t.team);
    return { ...t, trend: prev ? (prev - (i + 1)) : 0 };
  });

  return {
    playerCtx,
    playerMaxAvgCtx,
    teamExtraCtx,
    teamMaxAvgCtx,
    pairs,
    teamExtras
  };
}

function computeRawTeamTable(matchesList, teamRosterMap) {
  const tMap = new Map();
  const ensureT = raw => {
    const clean = normTeam(raw);
    if (!clean) return null;
    const k = clean.toLowerCase();
    if (!tMap.has(k)) {
      tMap.set(k, {
        team: clean,
        m: 0, gy: 0, d: 0, v: 0, sw: 0, sl: 0, lw: 0, ll: 0, pts: 0, trend: 0,
        matchesPlayedList: [],
        players: Array.from(teamRosterMap.get(k) || []).sort((a, b) => a.localeCompare(b, "hu"))
      });
    }
    return tMap.get(k);
  };

  for (const [k, members] of teamRosterMap.entries()) {
    if (!tMap.has(k)) {
      tMap.set(k, {
        team: k.toUpperCase(),
        m: 0, gy: 0, d: 0, v: 0, sw: 0, sl: 0, lw: 0, ll: 0, pts: 0, trend: 0,
        matchesPlayedList: [],
        players: Array.from(members).sort((a, b) => a.localeCompare(b, "hu"))
      });
    }
  }

  for (const m of matchesList) {
    const hTeam = normTeam(m.hazai_csapat);
    const vTeam = normTeam(m.vendeg_csapat);
    const res = parsePair(m.papir_vegeredmeny);
    if (!hTeam || !vTeam || !res) continue;

    const ht = ensureT(hTeam);
    const vt = ensureT(vTeam);
    if (!ht || !vt) continue;

    let hLegs = 0;
    let vLegs = 0;
    if (Array.isArray(m.meccsek)) {
      for (const g of m.meccsek) {
        const lr = parsePair(g?.eredmeny);
        if (lr) {
          hLegs += lr.a;
          vLegs += lr.b;
        }
      }
    }

    ht.m += 1; vt.m += 1;
    ht.sw += res.a; ht.sl += res.b;
    vt.sw += res.b; vt.sl += res.a;
    ht.lw += hLegs; ht.ll += vLegs;
    vt.lw += vLegs; vt.ll += hLegs;

    if (res.a > res.b) { ht.gy += 1; ht.pts += 2; vt.v += 1; }
    else if (res.b > res.a) { vt.gy += 1; vt.pts += 2; ht.v += 1; }
    else { ht.d += 1; vt.d += 1; ht.pts += 1; vt.pts += 1; }

    ht.matchesPlayedList.push({ opp: vt.team, score: `${res.a} : ${res.b}`, date: m.datum || "" });
    vt.matchesPlayedList.push({ opp: ht.team, score: `${res.b} : ${res.a}`, date: m.datum || "" });
  }

  return Array.from(tMap.values()).sort((a, b) =>
    (b.pts - a.pts) ||
    ((b.sw - b.sl) - (a.sw - a.sl)) ||
    ((b.lw - b.ll) - (a.lw - a.ll)) ||
    (b.sw - a.sw) ||
    (b.lw - a.lw) ||
    a.team.localeCompare(b.team, "hu")
  );
}

function attachTrend(currentList, prevList) {
  const prevIndexMap = new Map();
  prevList.forEach((item, idx) => prevIndexMap.set(item.team.toLowerCase(), idx + 1));
  return currentList.map((item, idx) => {
    const currPos = idx + 1;
    const prevPos = prevIndexMap.get(item.team.toLowerCase());
    return { ...item, trend: prevPos ? (prevPos - currPos) : 0 };
  });
}

function getPodiumBonusPoints(overallBaseIndex, mode) {
  if (mode !== PLAYOFF_MODES.BONUS) return 0;
  if (overallBaseIndex === 0) return 3;
  if (overallBaseIndex === 1) return 2;
  if (overallBaseIndex === 2) return 1;
  return 0;
}

function buildTeamStandingsData(rawMatches, teamRosterMap) {
  const isPlayoffMatch = m => {
    const t = String(m.tipus || "").toLowerCase();
    const n = String(m.forduloNev || "").toLowerCase();
    return isPlayoffRoundLabel(`${t} ${n}`);
  };

  const baseMatches = rawMatches
    .filter(m => !isPlayoffMatch(m))
    .sort((a, b) =>
      (getRoundSortKey(a.forduloNev, a.fordulo) - getRoundSortKey(b.forduloNev, b.fordulo)) ||
      String(a.datum || "").localeCompare(String(b.datum || ""))
    );
  const playoffMatches = st.playoffCleared
    ? []
    : rawMatches
        .filter(m => isPlayoffMatch(m))
        .sort((a, b) =>
          (getRoundSortKey(a.forduloNev, a.fordulo) - getRoundSortKey(b.forduloNev, b.fordulo)) ||
          String(a.datum || "").localeCompare(String(b.datum || ""))
        );

  const currBase = computeRawTeamTable(baseMatches, teamRosterMap);
  const prevBaseMatches = filterOutLatestRoundMatches(baseMatches);
  const prevBase = prevBaseMatches.length ? computeRawTeamTable(prevBaseMatches, teamRosterMap) : [];
  const baseWithTrend = attachTrend(currBase, prevBase);

  const hasPlayoff = !st.playoffCleared && (Boolean(st.playoffStarted) || playoffMatches.some(m => parsePair(m.papir_vegeredmeny) !== null));

  const totalCount = currBase.length;
  const relegatedCount = st.leagueRelegated > 0 && totalCount > st.leagueRelegated ? st.leagueRelegated : 0;
  const relegatedSet = new Set(relegatedCount > 0 ? currBase.slice(-relegatedCount).map(x => x.team) : []);
  const relegatedTeam = Array.from(relegatedSet).join(", ");
  const activeCount = Math.max(0, totalCount - relegatedCount);
  const upperCount = Math.floor(activeCount / 2) + (activeCount % 2);

  const upperSet = new Set();
  const lowerSet = new Set();

  if (st.playoffCleared) {
    st.playoffUpperTeams = [];
    st.playoffLowerTeams = [];
  } else if (hasPlayoff && Array.isArray(st.playoffUpperTeams) && st.playoffUpperTeams.length && Array.isArray(st.playoffLowerTeams) && st.playoffLowerTeams.length) {
    st.playoffUpperTeams.forEach(t => {
      const nt = normTeam(t);
      if (nt && !relegatedSet.has(nt)) upperSet.add(nt);
    });
    st.playoffLowerTeams.forEach(t => {
      const nt = normTeam(t);
      if (nt && !relegatedSet.has(nt) && !upperSet.has(nt)) lowerSet.add(nt);
    });
  } else {
    for (const m of playoffMatches) {
      const t = String(m.tipus || "").toLowerCase();
      const n = String(m.forduloNev || "").toLowerCase();
      const ht = normTeam(m.hazai_csapat);
      const vt = normTeam(m.vendeg_csapat);
      if (t.includes("felso") || t.includes("felső") || n.includes("felsőház") || n.includes("felsohaz")) {
        if (ht && !relegatedSet.has(ht)) upperSet.add(ht);
        if (vt && !relegatedSet.has(vt)) upperSet.add(vt);
      } else if (t.includes("also") || t.includes("alsó") || n.includes("alsóház") || n.includes("alsohaz")) {
        if (ht && !relegatedSet.has(ht) && !upperSet.has(ht)) lowerSet.add(ht);
        if (vt && !relegatedSet.has(vt) && !upperSet.has(vt)) lowerSet.add(vt);
      }
    }

    if (upperSet.size === 0 && lowerSet.size === 0) {
      currBase.slice(0, upperCount).forEach(x => upperSet.add(x.team));
      currBase.slice(upperCount, activeCount).forEach(x => lowerSet.add(x.team));
    } else {
      if (upperSet.size < upperCount) {
        for (const x of currBase) {
          if (upperSet.size >= upperCount) break;
          if (!relegatedSet.has(x.team) && !lowerSet.has(x.team)) {
            upperSet.add(x.team);
          }
        }
      }
      if (lowerSet.size === 0) {
        for (const x of currBase) {
          if (!relegatedSet.has(x.team) && !upperSet.has(x.team)) {
            lowerSet.add(x.team);
          }
        }
      }
    }

    if (hasPlayoff && upperSet.size && lowerSet.size) {
      const nextUpper = Array.from(upperSet);
      const nextLower = Array.from(lowerSet);
      const changed =
        JSON.stringify(nextUpper) !== JSON.stringify(st.playoffUpperTeams) ||
        JSON.stringify(nextLower) !== JSON.stringify(st.playoffLowerTeams);
      if (changed) {
        st.playoffUpperTeams = nextUpper;
        st.playoffLowerTeams = nextLower;
        savePrefs();
      }
    }
  }

  const baseRankMap = new Map();
  currBase.forEach((x, idx) => baseRankMap.set(x.team.toLowerCase(), idx + 1));

  function buildBranch(filterSet, listToUse, mode) {
    const pTable = computeRawTeamTable(listToUse, teamRosterMap);
    const pMap = new Map();
    pTable.forEach(x => pMap.set(x.team.toLowerCase(), x));

    const members = currBase.filter(x => filterSet.has(x.team));
    return members.map(bItem => {
      const pItem = pMap.get(bItem.team.toLowerCase()) || {
        m: 0, gy: 0, d: 0, v: 0, sw: 0, sl: 0, lw: 0, ll: 0, pts: 0, matchesPlayedList: []
      };
      const overallBaseIdx = currBase.findIndex(x => x.team.toLowerCase() === bItem.team.toLowerCase());

      let m = pItem.m;
      let gy = pItem.gy;
      let d = pItem.d;
      let v = pItem.v;
      let sw = pItem.sw;
      let sl = pItem.sl;
      let lw = pItem.lw;
      let ll = pItem.ll;
      let pts = pItem.pts;
      let matchesPlayedList = [...pItem.matchesPlayedList];

      if (mode === PLAYOFF_MODES.FULL_CARRY) {
        m += bItem.m;
        gy += bItem.gy;
        d += bItem.d;
        v += bItem.v;
        sw += bItem.sw;
        sl += bItem.sl;
        lw += bItem.lw;
        ll += bItem.ll;
        pts += bItem.pts;
        matchesPlayedList = [...bItem.matchesPlayedList, ...matchesPlayedList];
      } else if (mode === PLAYOFF_MODES.POINTS_ONLY) {
        pts += bItem.pts;
      } else if (mode === PLAYOFF_MODES.BONUS) {
        pts += getPodiumBonusPoints(overallBaseIdx, mode);
      }

      return {
        team: bItem.team,
        m,
        gy,
        d,
        v,
        sw,
        sl,
        lw,
        ll,
        pts,
        matchesPlayedList,
        players: bItem.players
      };
    }).sort((a, b) =>
      (b.pts - a.pts) ||
      ((b.sw - b.sl) - (a.sw - a.sl)) ||
      ((b.lw - b.ll) - (a.lw - a.ll)) ||
      ((baseRankMap.get(a.team.toLowerCase()) || 999) - (baseRankMap.get(b.team.toLowerCase()) || 999))
    );
  }

  const mode = st.playoffMode || PLAYOFF_MODES.FULL_CARRY;
  const currUpper = buildBranch(upperSet, playoffMatches, mode);
  const currLower = buildBranch(lowerSet, playoffMatches, mode);
  const prevPlayoffMatches = filterOutLatestRoundMatches(playoffMatches);
  const prevUpper = buildBranch(upperSet, prevPlayoffMatches, mode);
  const prevLower = buildBranch(lowerSet, prevPlayoffMatches, mode);

  return {
    hasPlayoff,
    baseRows: baseWithTrend,
    playoffUpper: attachTrend(currUpper, prevUpper),
    playoffLower: attachTrend(currLower, prevLower),
    relegatedTeam
  };
}

let cachedContext = {
  baseRawMatches: [],
  playerMetaMap: new Map(),
  resolver: n => n,
  teamRosterMap: new Map(),
  calendarByRound: new Map(),
  fullTeamNameMap: new Map()
};

function mergeIncomingMatchIntoArray(baseRawMatches, mergedMatch) {
  if (!mergedMatch || !Array.isArray(baseRawMatches)) return;
  const hNorm = normTeam(mergedMatch.hazai_csapat);
  const vNorm = normTeam(mergedMatch.vendeg_csapat);
  const fKey = String(mergedMatch.forduloNev || mergedMatch.fordulo || "").trim().toLowerCase();

  const idx = baseRawMatches.findIndex(m =>
    normTeam(m.hazai_csapat) === hNorm &&
    normTeam(m.vendeg_csapat) === vNorm &&
    (!fKey || String(m.forduloNev || m.fordulo || "").trim().toLowerCase() === fKey)
  );

  if (idx >= 0) {
    const prevMatch = baseRawMatches[idx];
    const combinedMeccsek = pdlMergeMatchMeccsekBySlot(prevMatch.meccsek, mergedMatch.meccsek);
    const combinedStats = pdlMergeMatchStatisztikak(prevMatch.statisztikak, mergedMatch.statisztikak);

    let hWins = 0;
    let vWins = 0;
    let hLegs = 0;
    let vLegs = 0;
    for (const g of combinedMeccsek) {
      const lr = parsePair(g.eredmeny);
      if (!lr) continue;
      hLegs += lr.a;
      vLegs += lr.b;
      if (lr.a > lr.b) hWins += 1;
      else if (lr.b > lr.a) vWins += 1;
    }

    baseRawMatches[idx] = {
      ...prevMatch,
      ...mergedMatch,
      datum: mergedMatch.datum || prevMatch.datum || "",
      papir_vegeredmeny: `${hWins}:${vWins}`,
      osszes_leg: `${hLegs}:${vLegs}`,
      reszmeccsek_szama: combinedMeccsek.length,
      meccsek: combinedMeccsek,
      statisztikak: combinedStats
    };
  } else {
    baseRawMatches.push(mergedMatch);
  }
}

async function loadSeason(season) {
  loadSeasonPlayoffStateIntoSt(season);
  const base = `${REPO_BASE}/${season}`;
  const config = await getJson(`${REPO_BASE}/pdl_config.json`);
  let masterUrl = `${base}/mesterlista.json`;
  if (config && Array.isArray(config.szezonok)) {
    const sObj = config.szezonok.find(x => String(x.ev) === String(season));
    if (sObj && sObj.adat_url) masterUrl = resolveUrl(sObj.adat_url, base);
  }

  const mester = await getJson(masterUrl);
  const jatekosLink = Array.isArray(mester) ? mester.find(x => x.tipus === "jatekosok")?.url : null;
  const bankokLink = Array.isArray(mester) ? mester.find(x => x.tipus === "bankok")?.url : null;
  const naptarLink = Array.isArray(mester) ? mester.find(x => x.tipus === "naptar")?.url : null;

  const [playersJson, banksJson, calendarJson, liveJson] = await Promise.all([
    getJson(resolveUrl(jatekosLink || `${base}/jatekosok.json`, base)),
    getJson(resolveUrl(bankokLink || `${base}/bankok.json`, base)),
    getJson(resolveUrl(naptarLink || `${base}/naptar.json`, base)),
    getJson(`${WORKER_LIVE_URL}?season=${encodeURIComponent(season)}`)
  ]);

  const aliasMap = new Map();
  const playerMetaMap = new Map();
  const bankAliasMap = new Map();
  const teamRosterMap = new Map();
  const fullTeamNameMap = new Map();

  const registerFullName = (fullCandidate, shortCode) => {
    const fullStr = String(fullCandidate || "").trim();
    if (!fullStr) return;
    const scCode = shortCode || normTeam(fullStr);
    fullTeamNameMap.set(fullStr.toLowerCase(), fullStr);
    if (scCode) fullTeamNameMap.set(scCode.toLowerCase(), fullStr);
  };

  const addRosterMember = (teamRaw, playerName) => {
    const tNorm = normTeam(teamRaw);
    const mapped = bankAliasMap.get(tNorm.toLowerCase()) || tNorm;
    const cleanP = normName(playerName);
    if (!mapped || !cleanP || isPairName(cleanP)) return;
    const k = mapped.toLowerCase();
    if (!teamRosterMap.has(k)) teamRosterMap.set(k, new Set());
    teamRosterMap.get(k).add(cleanP);
  };

  if (Array.isArray(banksJson)) {
    for (const b of banksJson) {
      const officialTeam = normTeam(b.teljes_nev || b.bece_nev || b.id);
      if (!officialTeam) continue;
      if (!teamRosterMap.has(officialTeam.toLowerCase())) teamRosterMap.set(officialTeam.toLowerCase(), new Set());
      if (b.teljes_nev) registerFullName(b.teljes_nev, officialTeam);
      else if (b.bece_nev) registerFullName(b.bece_nev, officialTeam);
      if (b.bece_nev) bankAliasMap.set(String(b.bece_nev).trim().toLowerCase(), officialTeam);
      if (b.teljes_nev) bankAliasMap.set(String(b.teljes_nev).trim().toLowerCase(), officialTeam);
      if (b.id) bankAliasMap.set(String(b.id).trim().toLowerCase(), officialTeam);
    }
  }

  if (Array.isArray(playersJson)) {
    for (const row of playersJson) {
      const official = normName(row.nev);
      if (!official) continue;
      const team = normTeam(row.csapat);
      const sex = row.nem || "Férfi";
      playerMetaMap.set(makePlayerKey(official, team), { name: official, team, sex });
      if (!playerMetaMap.has(official.toLowerCase())) {
        playerMetaMap.set(official.toLowerCase(), { name: official, team, sex });
      }
      aliasMap.set(official.toLowerCase(), official);
      if (row.becenev) aliasMap.set(String(row.becenev).trim().toLowerCase(), official);
      const parts = official.split(" ");
      if (parts.length > 1) aliasMap.set(parts[parts.length - 1].toLowerCase(), official);
      addRosterMember(team, official);
    }
  }

  const calendarByRound = new Map();
  if (Array.isArray(calendarJson)) {
    for (const item of calendarJson) {
      const rName = String(item?.nev || item?.forduloNev || "").trim();
      if (!rName) continue;
      const byeRaw = item.piheno || item.piheno_csapat || item.bye || "";
      const byeArr = Array.isArray(byeRaw) ? byeRaw : (byeRaw ? [byeRaw] : []);
      byeArr.forEach(bName => {
        if (String(bName || "").trim()) registerFullName(bName);
      });
      const parsedCalMatches = [];
      if (Array.isArray(item.meccsek)) {
        item.meccsek.forEach(pairEntry => {
          if (pairEntry && typeof pairEntry === "object") {
            const hRaw = String(pairEntry.hazai_csapat || pairEntry.hazai || "").trim();
            const vRaw = String(pairEntry.vendeg_csapat || pairEntry.vendeg || "").trim();
            if (hRaw) registerFullName(hRaw);
            if (vRaw) registerFullName(vRaw);
            if (hRaw && vRaw) {
              parsedCalMatches.push({
                hazai_csapat: hRaw,
                vendeg_csapat: vRaw,
                datum: pairEntry.datum || item.datum || ""
              });
            }
            return;
          }
          const parts = String(pairEntry || "").split(/\s+vs\s+/i);
          parts.forEach(pStr => {
            if (String(pStr || "").trim()) registerFullName(pStr);
          });
          if (parts.length >= 2 && String(parts[0]).trim() && String(parts[1]).trim()) {
            parsedCalMatches.push({
              hazai_csapat: String(parts[0]).trim(),
              vendeg_csapat: String(parts[1]).trim(),
              datum: item.datum || ""
            });
          }
        });
      }
      calendarByRound.set(rName.toLowerCase(), {
        forduloNev: rName,
        fordulo: item.fordulo,
        bye: byeArr.map(x => normTeam(x)).filter(Boolean),
        datum: item.datum || "",
        meccsek: parsedCalMatches
      });
    }
  }

  const resolvePlayer = (rawName, teamHint) => {
    const trimmedRaw = String(rawName || "").trim().replace(/\s+/g, " ");
    if (!trimmedRaw) return "";
    if (isPairName(trimmedRaw)) {
      return trimmedRaw.split(/[-–—/&]/).map(x => resolvePlayer(x.trim(), teamHint)).join(" - ");
    }
    const low = trimmedRaw.toLowerCase();
    const mappedTeam = teamHint ? (bankAliasMap.get(normTeam(teamHint).toLowerCase()) || normTeam(teamHint)) : "";
    if (mappedTeam && Array.isArray(playersJson)) {
      const teamMatch = playersJson.find(p =>
        normTeam(p.csapat) === mappedTeam &&
        (String(p.nev || "").trim().toLowerCase() === low || String(p.becenev || "").trim().toLowerCase() === low || String(p.nev || "").trim().toLowerCase().endsWith(low))
      );
      if (teamMatch) return normName(teamMatch.nev);
    }
    return aliasMap.get(low) || normName(trimmedRaw);
  };

  const nonMatchTypes = new Set(["naptar", "jatekosok", "bankok", "szabalyzat"]);
  const fileEntries = [];
  const seenUrls = new Set();

  if (Array.isArray(mester)) {
    for (const item of mester) {
      if (item && item.url && !nonMatchTypes.has(String(item.tipus || "").toLowerCase())) {
        const fullUrl = resolveUrl(item.url, base);
        if (!seenUrls.has(fullUrl)) {
          seenUrls.add(fullUrl);
          const roundName = String(item.nev || fullUrl.split("/").pop().replace(".json", ""))
            .trim()
            .replace(/Fordulo/g, "Forduló");
          fileEntries.push({ url: fullUrl, roundName, forduloNum: item.fordulo || 0, tipus: item.tipus || "" });
        }
      }
    }
  }

  for (let i = 1; i <= 13; i++) {
    const u = `${base}/fordulo${String(i).padStart(2, "0")}.json`;
    if (!seenUrls.has(u)) {
      seenUrls.add(u);
      fileEntries.push({ url: u, roundName: `${i}. Forduló`, forduloNum: i, tipus: "alapszakasz" });
    }
  }

  for (let i = 1; i <= 10; i++) {
    const u = `${base}/rajatszas_${String(i).padStart(2, "0")}.json`;
    if (!seenUrls.has(u)) {
      seenUrls.add(u);
      fileEntries.push({ url: u, roundName: `Rájátszás ${i}. Forduló`, forduloNum: i, tipus: "rajatszas" });
    }
  }

  const loaded = (await Promise.all(fileEntries.map(async entry => {
    const j = await getJson(entry.url);
    if (!Array.isArray(j)) return null;
    return j.map(m => ({
      ...m,
      tipus: m.tipus || entry.tipus || "",
      fordulo: m.fordulo || entry.forduloNum || 0,
      forduloNev: m.forduloNev || entry.roundName
    }));
  }))).filter(Boolean);

  const baseRawMatches = [];
  for (const arr of loaded) {
    for (const m of arr) {
      if (!m || typeof m !== "object") continue;
      baseRawMatches.push(m);
      const hTeam = bankAliasMap.get(normTeam(m.hazai_csapat).toLowerCase()) || normTeam(m.hazai_csapat);
      const vTeam = bankAliasMap.get(normTeam(m.vendeg_csapat).toLowerCase()) || normTeam(m.vendeg_csapat);
      if (Array.isArray(m.meccsek)) {
        for (const g of m.meccsek) {
          if (!g) continue;
          if (!isPairName(g.hazai)) addRosterMember(hTeam, resolvePlayer(g.hazai, hTeam));
          if (!isPairName(g.vendeg)) addRosterMember(vTeam, resolvePlayer(g.vendeg, vTeam));
        }
      }
    }
  }

  if (liveJson?.ok && Array.isArray(liveJson.matches)) {
    for (const lm of liveJson.matches) {
      if (!lm || typeof lm !== "object") continue;
      const normalizedLive = {
        ...lm,
        tipus: lm.tipus || (lm.szakasz === "rajatszas" ? (lm.ag === "also" ? "rajatszas_also" : "rajatszas_felso") : "alapszakasz"),
        forduloNev: lm.forduloNev || (typeof lm.fordulo === "string" ? lm.fordulo : `${Number(lm.fordulo) || 1}. Forduló`)
      };
      mergeIncomingMatchIntoArray(baseRawMatches, normalizedLive);
      const hTeam = bankAliasMap.get(normTeam(normalizedLive.hazai_csapat).toLowerCase()) || normTeam(normalizedLive.hazai_csapat);
      const vTeam = bankAliasMap.get(normTeam(normalizedLive.vendeg_csapat).toLowerCase()) || normTeam(normalizedLive.vendeg_csapat);
      if (Array.isArray(normalizedLive.meccsek)) {
        for (const g of normalizedLive.meccsek) {
          if (!g) continue;
          if (!isPairName(g.hazai)) addRosterMember(hTeam, resolvePlayer(g.hazai, hTeam));
          if (!isPairName(g.vendeg)) addRosterMember(vTeam, resolvePlayer(g.vendeg, vTeam));
        }
      }
    }
  }

  cachedContext = {
    baseRawMatches,
    playerMetaMap,
    resolver: resolvePlayer,
    teamRosterMap,
    calendarByRound,
    fullTeamNameMap
  };
  return recomputeAllFromRaw(baseRawMatches, playerMetaMap, resolvePlayer, teamRosterMap);
}

function pdlHasNonZeroScoreStr(str) {
  const p = parsePair(str);
  return Boolean(p && (p.a > 0 || p.b > 0));
}

function pdlSlotEntryWeight(entry) {
  let w = 0;
  if (pdlHasNonZeroScoreStr(entry?.eredmeny)) w += 5;
  if (Number(entry?.h_atlag || 0) > 0 || Number(entry?.v_atlag || 0) > 0) w += 2;
  if (Number(entry?.h_max_kiszallo || 0) > 0 || Number(entry?.v_max_kiszallo || 0) > 0) w += 1;
  return w;
}

function pdlMergeMatchMeccsekBySlot(existingArr, incomingArr) {
  const bySlot = new Map();
  const putEntry = (item, idxFallback, isIncoming) => {
    if (!item || typeof item !== "object") return;
    const sNum = Number(item.reszmeccs_sorszam || item.szam) || (idxFallback + 1);
    const key = `slot_${sNum}`;
    const normalized = {
      ...item,
      reszmeccs_sorszam: sNum,
      blokk: Number(item.blokk) || (typeof pdlGetBlockForSlot === "function" ? pdlGetBlockForSlot(sNum) : 1),
      hazai: item.hazai || "",
      vendeg: item.vendeg || "",
      eredmeny: item.eredmeny || "0:0",
      h_atlag: Number(item.h_atlag) || 0,
      v_atlag: Number(item.v_atlag) || 0,
      h_max_kiszallo: Number(item.h_max_kiszallo) || 0,
      v_max_kiszallo: Number(item.v_max_kiszallo) || 0
    };

    const prev = bySlot.get(key);
    if (!prev) {
      bySlot.set(key, normalized);
      return;
    }

    const prevW = pdlSlotEntryWeight(prev);
    const nextW = pdlSlotEntryWeight(normalized);
    if (nextW > prevW || (nextW === prevW && isIncoming)) {
      bySlot.set(key, normalized);
    }
  };

  (Array.isArray(existingArr) ? existingArr : []).forEach((it, idx) => putEntry(it, idx, false));
  (Array.isArray(incomingArr) ? incomingArr : []).forEach((it, idx) => putEntry(it, idx, true));

  return Array.from(bySlot.values()).sort((a, b) => (Number(a.reszmeccs_sorszam) || 99) - (Number(b.reszmeccs_sorszam) || 99));
}

function pdlMergeMatchStatisztikak(existingStats, incomingStats) {
  const mergedMap = new Map();
  const addRow = row => {
    if (!row || typeof row !== "object") return;
    const nevClean = typeof pdlNormalizePlayer === "function"
      ? pdlNormalizePlayer(row.nev, row.csapat)
      : normName(row.nev);
    if (!nevClean || nevClean === "???") return;
    const teamClean = normTeam(row.csapat);
    const key = `${teamClean}|${nevClean}`.toLowerCase();
    if (!mergedMap.has(key)) {
      mergedMap.set(key, {
        nev: nevClean,
        csapat: teamClean,
        d_170: 0,
        d_140: 0,
        do_100: 0,
        co_70: 0,
        extra_pont: 0
      });
    }
    const target = mergedMap.get(key);
    target.d_170 = Math.max(target.d_170, Number(row.d_170) || 0);
    target.d_140 = Math.max(target.d_140, Number(row.d_140) || 0);
    target.do_100 = Math.max(target.do_100, Number(row.do_100) || 0);
    target.co_70 = Math.max(target.co_70, Number(row.co_70) || 0);
    target.extra_pont = (target.d_170 * 2) + (target.do_100 * 2) + (target.d_140 * 1) + (target.co_70 * 1);
  };

  (Array.isArray(existingStats) ? existingStats : []).forEach(addRow);
  (Array.isArray(incomingStats) ? incomingStats : []).forEach(addRow);
  return Array.from(mergedMap.values());
}

function applyMergedLeagueMatchToCurrentData(mergedMatch) {
  if (!mergedMatch || !Array.isArray(cachedContext.baseRawMatches)) return;
  const nextRaw = [...cachedContext.baseRawMatches];
  mergeIncomingMatchIntoArray(nextRaw, mergedMatch);

  cachedContext.baseRawMatches = nextRaw;
  st.data = recomputeAllFromRaw(
    nextRaw,
    cachedContext.playerMetaMap,
    cachedContext.resolver,
    cachedContext.teamRosterMap
  );
  if (typeof fillTeams === "function") fillTeams(st.data.players);
  if (typeof fillRecordSelectors === "function") fillRecordSelectors(st.data.players);
  if (typeof renderMatches === "function") renderMatches();
}

function recomputeAndRenderAll() {
  if (!cachedContext.baseRawMatches.length) return;
  st.data = recomputeAllFromRaw(
    cachedContext.baseRawMatches,
    cachedContext.playerMetaMap,
    cachedContext.resolver,
    cachedContext.teamRosterMap
  );
  fillTeams(st.data.players);
  fillRecordSelectors(st.data.players);
  renderHome();
  renderRanglista();
  renderCsapat();
  if (typeof renderMatches === "function") renderMatches();
  if (typeof renderSchedule === "function") renderSchedule();
  renderRekord();
  renderVs();
  renderFixer();
}
