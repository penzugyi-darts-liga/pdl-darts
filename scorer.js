const SCORER_CHECKOUTS = {
  170: ["T20-T20-BULL"], 167: ["T20-T19-BULL"], 164: ["T20-T18-BULL", "T19-T19-BULL"],
  161: ["T20-T17-BULL"], 160: ["T20-T20-D20"], 158: ["T20-T20-D19"],
  157: ["T20-T19-D20"], 156: ["T20-T20-D18"], 155: ["T20-T19-D19"],
  154: ["T20-T18-D20", "T19-T19-D20"], 153: ["T20-T19-D18"], 152: ["T20-T20-D16"],
  151: ["T20-T17-D20"], 150: ["T20-T18-D18", "T19-T19-D18"], 149: ["T20-T19-D16"],
  148: ["T20-T16-D20"], 147: ["T20-T17-D18"], 146: ["T20-T18-D16"],
  145: ["T20-T15-D20"], 144: ["T20-T20-D12"], 143: ["T20-T17-D16"],
  142: ["T20-T14-D20"], 141: ["T20-T19-D12"], 140: ["T20-T20-D10"],
  139: ["T20-T13-D20"], 138: ["T20-T18-D12"], 137: ["T17-T18-D16"],
  136: ["T20-T20-D8"], 135: ["T20-T17-D12"], 134: ["T20-T14-D16"],
  133: ["T20-T19-D8"], 132: ["T20-T16-D12", "BULL-BULL-D16"], 131: ["T20-T13-D16"],
  130: ["T20-20-BULL", "T20-T18-D8"], 129: ["T19-T16-D12"], 128: ["T18-T14-D16"],
  127: ["T20-T17-D8"], 126: ["T19-19-BULL"], 125: ["BULL-25-BULL", "T18-T13-D16"],
  124: ["T20-T16-D8", "T20-T14-D11", "T20-T12-D14"], 123: ["T19-16-BULL"], 122: ["T18-18-BULL"],
  121: ["T20-11-BULL", "T17-T10-D20"], 120: ["T20-20-D20"], 119: ["T19-T10-D16"],
  118: ["T20-18-D20"], 117: ["T20-17-D20"], 116: ["T20-16-D20", "T19-19-D20"],
  115: ["T20-15-D20"], 114: ["T20-14-D20"], 113: ["T20-13-D20"],
  112: ["T20-12-D20"], 111: ["T20-11-D20"], 110: ["T20-10-D20"],
  109: ["T20-9-D20"], 108: ["T20-16-D16", "T19-19-D16"], 107: ["T19-10-D20"],
  106: ["T20-10-D18"], 105: ["T19-16-D16"], 104: ["T18-10-D20", "T19-15-D16"],
  103: ["T19-10-D18"], 102: ["T20-10-D16"], 101: ["T17-10-D20"],
  100: ["T20-D20"], 99: ["T19-10-D16"], 98: ["T20-D19"],
  97: ["T19-D20"], 96: ["T20-D18"], 95: ["T19-D19"],
  94: ["T18-D20"], 93: ["T19-D18"], 92: ["T20-D16"],
  91: ["T17-D20"], 90: ["T18-D18"], 89: ["T19-D16"],
  88: ["T16-D20"], 87: ["T17-D18"], 86: ["T18-D16"],
  85: ["T15-D20"], 84: ["T20-D12"], 83: ["T17-D16"],
  82: ["BULL-D16", "T14-D20"], 81: ["T19-D12"], 80: ["T20-D10", "T16-D16"],
  79: ["T13-D20"], 78: ["T18-D12"], 77: ["T19-D10"],
  76: ["T20-D8"], 75: ["T17-D12"], 74: ["T14-D16"],
  73: ["T19-D8"], 72: ["T16-D12"], 71: ["T13-D16"],
  70: ["T18-D8"], 69: ["T15-D12"], 68: ["T20-D4"],
  67: ["T17-D8"], 66: ["T10-D18"], 65: ["T19-D4"],
  64: ["T16-D8", "14-BULL"], 63: ["T13-D12"], 62: ["T10-D16"],
  61: ["T15-D8", "25-D18"], 60: ["20-D20"], 59: ["19-D20"],
  58: ["18-D20"], 57: ["17-D20"], 56: ["16-D20"],
  55: ["15-D20"], 54: ["14-D20"], 53: ["13-D20"],
  52: ["12-D20"], 51: ["11-D20"], 50: ["10-D20"],
  40: ["D20"], 38: ["D19"], 36: ["D18"], 34: ["D17"], 32: ["D16"]
};

const SCORER_SHORTCUTS = {
  "1": 26,
  "2": 41,
  "3": 45,
  "4": 60,
  "5": 85,
  "6": 100,
  "8": 140
};

const SCORER_PERSIST_KEY = "pdl_scorer_live_state_v1";
const SCORER_MATCHUPS_KEY = "pdl_scorer_saved_matchups_v1";
const SCORER_PICK_HOLD_MS = 500;
const SCORER_LOCK_WATCH_MS = 15000;
const INVALID_3D_SCORES = new Set([159, 163, 166, 169, 172, 173, 175, 176, 178, 179]);
const INVALID_DOUBLE_IN_SCORES = new Set([1, 162, 163, 165, 166, 168, 169, 171, 172, 173, 174, 175, 176, 177, 178, 179, 180]);
const BOGEY_CHECKOUT_SCORES = new Set([169, 168, 166, 165, 163, 162, 159]);

let scorerLockWatchTimer = null;

function scorerStopLockWatch() {
  if (scorerLockWatchTimer !== null) {
    clearInterval(scorerLockWatchTimer);
    scorerLockWatchTimer = null;
  }
}

window.scorerStopLockWatch = scorerStopLockWatch;

function scorerHandleTakenOver(slotNum) {
  scorerStopLockWatch();
  sc.p1 = makeEmptyPlayer(sc.p1.teamName, sc.p1.baseScore);
  sc.p2 = makeEmptyPlayer(sc.p2.teamName, sc.p2.baseScore);
  sc.activePlayer = 1;
  sc.matchStarter = 1;
  sc.legStarter = 1;
  sc.history = [];
  sc.matchWinner = null;
  sc.legWinner = null;
  sc.setWinner = null;
  sc.leagueSlotNum = null;
  sc.isStarterLocked = false;
  sc.starterSelected = false;
  persistScorerLiveState();

  if (typeof switchView === "function") {
    switchView("league12");
  }
  setTimeout(() => {
    if (typeof openModal === "function") {
      openModal(
        "Meccs átvéve másik eszközön",
        `<div style="font-size:0.86rem;line-height:1.45;">Ezt a meccset átvették egy másik eszközön! A <strong>#${slotNum}.</strong> részmeccs számolása ezen a tableten leállt.</div>`,
        `<button type="button" class="btn-primary" id="sc-takenover-close-btn">Bezár</button>`
      );
      document.getElementById("sc-takenover-close-btn")?.addEventListener("click", closeModal);
    }
  }, 150);
}

function scorerStartLockWatch() {
  scorerStopLockWatch();
  if (!sc.leagueSlotNum) return;
  scorerLockWatchTimer = setInterval(async () => {
    if (!sc.leagueSlotNum || (typeof st !== "undefined" && st.view !== "scorer")) {
      scorerStopLockWatch();
      return;
    }
    if (typeof window.pdlUiCheckSlotOwnership !== "function") return;
    const slotNum = Number(sc.leagueSlotNum);
    const check = await window.pdlUiCheckSlotOwnership(slotNum);
    if (check?.ok && check.ownedByOther) {
      scorerHandleTakenOver(slotNum);
    }
  }, SCORER_LOCK_WATCH_MS);
}

function getCheckoutHints(score) {
  if (!Number.isFinite(score) || score <= 1 || score > 170) return [];
  if (score <= 40 && score % 2 === 0) return [`D${score / 2}`];
  return SCORER_CHECKOUTS[score] || [];
}

function getMinCheckoutDarts(score, isDoubleOut) {
  if (isDoubleOut) {
    const validDoubles = new Set([...Array.from({ length: 20 }, (_, i) => (i + 1) * 2), 50]);
    const impossibleTwo = new Set([99, 102, 103, 105, 106, 108, 109]);
    if (validDoubles.has(score)) return 1;
    if (score > 110 || impossibleTwo.has(score)) return 3;
    return 2;
  }
  if (score <= 60) return 1;
  if (score <= 120) return 2;
  return 3;
}

function makeEmptyExtrasMap() {
  return {};
}

function cloneExtrasMap(mapObj) {
  const out = {};
  if (!mapObj || typeof mapObj !== "object") return out;
  for (const [k, v] of Object.entries(mapObj)) {
    if (!v || typeof v !== "object") continue;
    out[k] = {
      d_170: Number(v.d_170) || 0,
      d_140: Number(v.d_140) || 0,
      do_100: Number(v.do_100) || 0,
      co_70: Number(v.co_70) || 0
    };
  }
  return out;
}

function makeEmptyPlayer(teamName = "", baseScore = 501) {
  return {
    teamName,
    fullName: "",
    fullName2: "",
    activeThrower: 1,
    doublesLeadThrower: 1,
    baseScore,
    currentScore: baseScore,
    legsWon: 0,
    setsWon: 0,
    legDartsThrown: 0,
    totalDartsThrown: 0,
    totalPointsScored: 0,
    currentLegThrows: [],
    matchRoundThrows: [],
    legBoundaryRounds: [],
    setBoundaryRounds: [],
    count170Plus: 0,
    count140Plus: 0,
    countDO100Plus: 0,
    countDO70Plus: 0,
    extrasByPlayer: makeEmptyExtrasMap(),
    highestCheckout: 0
  };
}

function clonePlayer(p) {
  return {
    ...p,
    activeThrower: p.activeThrower === 2 ? 2 : 1,
    doublesLeadThrower: p.doublesLeadThrower === 2 ? 2 : 1,
    currentLegThrows: [...(p.currentLegThrows || [])],
    matchRoundThrows: [...(p.matchRoundThrows || [])],
    legBoundaryRounds: [...(p.legBoundaryRounds || [])],
    setBoundaryRounds: [...(p.setBoundaryRounds || [])],
    extrasByPlayer: cloneExtrasMap(p.extrasByPlayer)
  };
}

function getActiveThrowerName(p, isDoubles) {
  if (!p) return "";
  if (!isDoubles) return normName(p.fullName || "");
  const chosen = p.activeThrower === 2 ? (p.fullName2 || p.fullName) : (p.fullName || p.fullName2);
  return normName(chosen || "");
}

function addPlayerExtraToSide(playerObj, targetName, delta) {
  const cleanName = normName(targetName || "");
  const next = clonePlayer(playerObj);
  next.count170Plus += delta.d170 || 0;
  next.count140Plus += delta.d140 || 0;
  next.countDO100Plus += delta.do100 || 0;
  next.countDO70Plus += delta.co70 || 0;

  if (cleanName && cleanName !== "???") {
    const k = cleanName.toLowerCase();
    const cur = next.extrasByPlayer[k] || { d_170: 0, d_140: 0, do_100: 0, co_70: 0 };
    next.extrasByPlayer[k] = {
      d_170: cur.d_170 + (delta.d170 || 0),
      d_140: cur.d_140 + (delta.d140 || 0),
      do_100: cur.do_100 + (delta.do100 || 0),
      co_70: cur.co_70 + (delta.co70 || 0)
    };
  }
  return next;
}

function calcPlayerAvg(p) {
  if (!p || !p.totalDartsThrown) return 0;
  return (p.totalPointsScored / p.totalDartsThrown) * 3;
}

function extractShortPlayerPart(name) {
  const s = String(name || "").trim();
  if (!s) return "";
  const m = s.match(/\((.*?)\)/);
  if (m && m[1]) return normName(m[1]);
  const parts = s.split(" ").filter(Boolean);
  return normName(parts.length > 1 ? parts[parts.length - 1] : s);
}

function getAllSidePlayerNames(p, isDoubles) {
  if (!p) return [];
  if (!isDoubles) {
    const n1 = normName(p.fullName || "");
    return n1 && n1 !== "???" ? [n1] : [];
  }
  const list = [normName(p.fullName || ""), normName(p.fullName2 || "")].filter(n => n && n !== "???");
  return Array.from(new Set(list));
}

function getPlayerDisplayName(p, isDoubles, started) {
  const n1 = extractShortPlayerPart(p.fullName);
  const n2 = extractShortPlayerPart(p.fullName2);
  if (!started) {
    if (isDoubles) {
      if (!n1 && !n2) return "1. & 2. Játékos";
      if (!n1) return `1. Játékos & ${n2}`;
      if (!n2) return `${n1} & 2. Játékos`;
      return `${n1} & ${n2}`;
    }
    return n1 || "Válassz Játékost";
  }
  if (!n1 && !n2) return "Válassz Játékost";
  if (!n2) return n1;
  if (!n1) return n2;
  return `${n1} & ${n2}`;
}

function buildScorerMatchupKey() {
  const t1 = normTeam(sc.p1.teamName);
  const t2 = normTeam(sc.p2.teamName);
  const p1a = normName(sc.p1.fullName).toLowerCase();
  const p1b = normName(sc.p1.fullName2).toLowerCase();
  const p2a = normName(sc.p2.fullName).toLowerCase();
  const p2b = normName(sc.p2.fullName2).toLowerCase();
  const slotPart = sc.leagueSlotNum ? `S${Number(sc.leagueSlotNum)}` : "FREE";
  return `${slotPart}|${t1}|${t2}|${p1a}&${p1b}|${p2a}&${p2b}`;
}

function readSavedMatchupMap() {
  try {
    const raw = localStorage.getItem(SCORER_MATCHUPS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeSavedMatchupMap(mapObj) {
  try {
    localStorage.setItem(SCORER_MATCHUPS_KEY, JSON.stringify(mapObj || {}));
  } catch {}
}

function readSavedScorerLiveState() {
  try {
    const raw = localStorage.getItem(SCORER_PERSIST_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const _savedSc = readSavedScorerLiveState();

const sc = {
  p1: _savedSc?.p1 ? clonePlayer(_savedSc.p1) : makeEmptyPlayer("", 501),
  p2: _savedSc?.p2 ? clonePlayer(_savedSc.p2) : makeEmptyPlayer("", 501),
  activePlayer: _savedSc?.activePlayer === 2 ? 2 : 1,
  inputBuffer: String(_savedSc?.inputBuffer || ""),
  legWinner: _savedSc?.legWinner ? clonePlayer(_savedSc.legWinner) : null,
  setWinner: _savedSc?.setWinner ? clonePlayer(_savedSc.setWinner) : null,
  matchWinner: _savedSc?.matchWinner ? clonePlayer(_savedSc.matchWinner) : null,
  showSuddenDeath: Boolean(_savedSc?.showSuddenDeath),
  suddenDeathP1: String(_savedSc?.suddenDeathP1 || ""),
  suddenDeathP2: String(_savedSc?.suddenDeathP2 || ""),
  sdActiveField: _savedSc?.sdActiveField === 2 ? 2 : 1,
  showCheckoutModal: Boolean(_savedSc?.showCheckoutModal),
  celebrationScore: null,
  celebrationTimer: null,
  shortcutTimer: null,
  history: Array.isArray(_savedSc?.history) ? _savedSc.history : [],
  setsToWin: Number(_savedSc?.setsToWin) || 1,
  legsToWin: Number(_savedSc?.legsToWin) || 2,
  maxDartsLimit: _savedSc?.maxDartsLimit !== undefined ? Number(_savedSc.maxDartsLimit) : 45,
  isDoubleIn: Boolean(_savedSc?.isDoubleIn),
  isDoubleOut: _savedSc?.isDoubleOut !== undefined ? Boolean(_savedSc.isDoubleOut) : true,
  matchStarter: _savedSc?.matchStarter === 2 ? 2 : 1,
  legStarter: _savedSc?.legStarter === 2 ? 2 : 1,
  isStarterLocked: Boolean(_savedSc?.isStarterLocked),
  starterSelected: Boolean(_savedSc?.starterSelected),
  isDoubles: Boolean(_savedSc?.isDoubles),
  chartZoom: Number(_savedSc?.chartZoom) || 1,
  lastCompletedMatchJson: _savedSc?.lastCompletedMatchJson || null,
  leagueSlotNum: _savedSc?.leagueSlotNum ? Number(_savedSc.leagueSlotNum) : null
};

function saveCurrentMatchupSnapshot() {
  const key = buildScorerMatchupKey();
  if (!key) return;
  const hasPlayers = Boolean(sc.p1.fullName || sc.p1.fullName2 || sc.p2.fullName || sc.p2.fullName2);
  if (!hasPlayers) return;
  const map = readSavedMatchupMap();
  map[key] = {
    savedAt: Date.now(),
    p1: clonePlayer(sc.p1),
    p2: clonePlayer(sc.p2),
    activePlayer: sc.activePlayer,
    inputBuffer: sc.inputBuffer,
    legWinner: sc.legWinner ? clonePlayer(sc.legWinner) : null,
    setWinner: sc.setWinner ? clonePlayer(sc.setWinner) : null,
    matchWinner: sc.matchWinner ? clonePlayer(sc.matchWinner) : null,
    showSuddenDeath: sc.showSuddenDeath,
    suddenDeathP1: sc.suddenDeathP1,
    suddenDeathP2: sc.suddenDeathP2,
    sdActiveField: sc.sdActiveField,
    showCheckoutModal: sc.showCheckoutModal,
    history: JSON.parse(JSON.stringify(sc.history || [])),
    matchStarter: sc.matchStarter,
    legStarter: sc.legStarter,
    isStarterLocked: sc.isStarterLocked,
    starterSelected: sc.starterSelected,
    isDoubles: sc.isDoubles,
    lastCompletedMatchJson: sc.lastCompletedMatchJson,
    leagueSlotNum: sc.leagueSlotNum
  };
  writeSavedMatchupMap(map);
}

function tryRestoreMatchupSnapshot() {
  const key = buildScorerMatchupKey();
  if (!key) return false;
  const map = readSavedMatchupMap();
  const snap = map[key];
  if (!snap) return false;
  sc.p1 = clonePlayer(snap.p1);
  sc.p2 = clonePlayer(snap.p2);
  sc.activePlayer = snap.activePlayer === 2 ? 2 : 1;
  sc.inputBuffer = String(snap.inputBuffer || "");
  sc.legWinner = snap.legWinner ? clonePlayer(snap.legWinner) : null;
  sc.setWinner = snap.setWinner ? clonePlayer(snap.setWinner) : null;
  sc.matchWinner = snap.matchWinner ? clonePlayer(snap.matchWinner) : null;
  sc.showSuddenDeath = Boolean(snap.showSuddenDeath);
  sc.suddenDeathP1 = String(snap.suddenDeathP1 || "");
  sc.suddenDeathP2 = String(snap.suddenDeathP2 || "");
  sc.sdActiveField = snap.sdActiveField === 2 ? 2 : 1;
  sc.showCheckoutModal = Boolean(snap.showCheckoutModal);
  sc.history = Array.isArray(snap.history) ? snap.history : [];
  sc.matchStarter = snap.matchStarter === 2 ? 2 : 1;
  sc.legStarter = snap.legStarter === 2 ? 2 : 1;
  sc.isStarterLocked = Boolean(snap.isStarterLocked);
  sc.starterSelected = Boolean(snap.starterSelected);
  sc.isDoubles = Boolean(snap.isDoubles);
  sc.lastCompletedMatchJson = snap.lastCompletedMatchJson || null;
  sc.leagueSlotNum = snap.leagueSlotNum ? Number(snap.leagueSlotNum) : null;
  return true;
}

function persistScorerLiveState() {
  try {
    const snap = {
      p1: sc.p1,
      p2: sc.p2,
      activePlayer: sc.activePlayer,
      inputBuffer: sc.inputBuffer,
      legWinner: sc.legWinner,
      setWinner: sc.setWinner,
      matchWinner: sc.matchWinner,
      showSuddenDeath: sc.showSuddenDeath,
      suddenDeathP1: sc.suddenDeathP1,
      suddenDeathP2: sc.suddenDeathP2,
      sdActiveField: sc.sdActiveField,
      showCheckoutModal: sc.showCheckoutModal,
      history: sc.history,
      setsToWin: sc.setsToWin,
      legsToWin: sc.legsToWin,
      maxDartsLimit: sc.maxDartsLimit,
      isDoubleIn: sc.isDoubleIn,
      isDoubleOut: sc.isDoubleOut,
      matchStarter: sc.matchStarter,
      legStarter: sc.legStarter,
      isStarterLocked: sc.isStarterLocked,
      starterSelected: sc.starterSelected,
      isDoubles: sc.isDoubles,
      chartZoom: sc.chartZoom,
      lastCompletedMatchJson: sc.lastCompletedMatchJson,
      leagueSlotNum: sc.leagueSlotNum
    };
    localStorage.setItem(SCORER_PERSIST_KEY, JSON.stringify(snap));
  } catch {}
  saveCurrentMatchupSnapshot();
}

function buildSideExtraEntries(playerObj, fallbackNamesArr, teamCode) {
  const cleanT = normTeam(teamCode);
  const names = Array.from(new Set([
    ...getAllSidePlayerNames(playerObj, sc.isDoubles),
    ...((fallbackNamesArr || []).map(n => normName(n)).filter(n => n && n !== "???"))
  ]));
  const mapObj = playerObj.extrasByPlayer || {};

  if (!sc.isDoubles) {
    const d170 = Number(playerObj.count170Plus) || 0;
    const d140 = Number(playerObj.count140Plus) || 0;
    const do100 = Number(playerObj.countDO100Plus) || 0;
    const co70 = Number(playerObj.countDO70Plus) || 0;
    const extraPont = (d170 * 2) + (do100 * 2) + (d140 * 1) + (co70 * 1);
    return names.map(nev => ({
      nev,
      csapat: cleanT,
      d_170: d170,
      d_140: d140,
      do_100: do100,
      co_70: co70,
      extra_pont: extraPont
    }));
  }

  return names.map(nev => {
    const entry = mapObj[nev.toLowerCase()] || { d_170: 0, d_140: 0, do_100: 0, co_70: 0 };
    const d170 = Number(entry.d_170) || 0;
    const d140 = Number(entry.d_140) || 0;
    const do100 = Number(entry.do_100) || 0;
    const co70 = Number(entry.co_70) || 0;
    const extraPont = (d170 * 2) + (do100 * 2) + (d140 * 1) + (co70 * 1);
    return {
      nev,
      csapat: cleanT,
      d_170: d170,
      d_140: d140,
      do_100: do100,
      co_70: co70,
      extra_pont: extraPont
    };
  });
}

function saveCompletedMatchToLeague12Slot() {
  const slotNum = Number(sc.leagueSlotNum);
  if (!slotNum || typeof pdlGetSlot !== "function") return;
  const rec = pdlGetSlot(slotNum);
  if (!rec) return;

  const expectedHomeTeam = normTeam(pdlBlockState?.hazaiCsapat || "");
  const expectedAwayTeam = normTeam(pdlBlockState?.vendegCsapat || "");
  const p1Team = normTeam(sc.p1.teamName || "");
  const p2Team = normTeam(sc.p2.teamName || "");

  let isSwapped = false;
  if (expectedHomeTeam && expectedAwayTeam && expectedHomeTeam !== expectedAwayTeam) {
    if (p1Team === expectedAwayTeam && p2Team === expectedHomeTeam) {
      isSwapped = true;
    }
  } else {
    const recHNames = new Set((rec.hPlayers || []).map(n => normName(n).toLowerCase()).filter(Boolean));
    const recVNames = new Set((rec.vPlayers || []).map(n => normName(n).toLowerCase()).filter(Boolean));
    const p1Name = normName(sc.p1.fullName || "").toLowerCase();
    if (p1Name && recVNames.has(p1Name) && !recHNames.has(p1Name)) {
      isSwapped = true;
    }
  }

  const homeObj = isSwapped ? sc.p2 : sc.p1;
  const awayObj = isSwapped ? sc.p1 : sc.p2;

  const hAvg = Number(calcPlayerAvg(homeObj).toFixed(2));
  const vAvg = Number(calcPlayerAvg(awayObj).toFixed(2));
  const hTeam = expectedHomeTeam || normTeam(homeObj.teamName || "");
  const vTeam = expectedAwayTeam || normTeam(awayObj.teamName || "");

  rec.status = "completed";
  rec.eredmeny = `${homeObj.legsWon}:${awayObj.legsWon}`;
  rec.h_atlag = hAvg;
  rec.v_atlag = vAvg;
  rec.h_max_kiszallo = Number(homeObj.highestCheckout) || 0;
  rec.v_max_kiszallo = Number(awayObj.highestCheckout) || 0;

  const nextStats = { ...(rec.playerStats || {}) };
  for (const entry of [
    ...buildSideExtraEntries(homeObj, rec.hPlayers, hTeam),
    ...buildSideExtraEntries(awayObj, rec.vPlayers, vTeam)
  ]) {
    const key = `${entry.csapat}|${entry.nev}`.toLowerCase();
    nextStats[key] = entry;
  }
  rec.playerStats = nextStats;

  if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
  if (typeof pdlBuildSlotJson === "function") {
    const jsonObj = pdlBuildSlotJson(rec);
    if (typeof pdlSaveSlotJsonLocally === "function") pdlSaveSlotJsonLocally(jsonObj);
  }
  if (typeof pdlTouchActivity === "function" && typeof pdlBlockState !== "undefined") {
    pdlTouchActivity(pdlBlockState);
  }
  if (typeof window.pdlRenderLeague12UI === "function") {
    const targetId = (typeof pdlUiState !== "undefined" && pdlUiState.containerId)
      ? pdlUiState.containerId
      : "pdl-league12-root";
    window.pdlRenderLeague12UI(targetId);
  }
}

function applyLeague12MatchupToScorer(payload) {
  if (!payload || typeof payload !== "object") return;
  saveCurrentMatchupSnapshot();

  const isDoubles = payload.type === "paros";
  const hTeam = normTeam(payload.hazaiCsapat || sc.p1.teamName || "");
  const vTeam = normTeam(payload.vendegCsapat || sc.p2.teamName || "");

  const hList = Array.isArray(payload.hPlayers)
    ? payload.hPlayers.filter(x => x && x !== "???")
    : String(payload.hazaiJatekos || "").split("&").map(x => x.trim()).filter(x => x && x !== "???");

  const vList = Array.isArray(payload.vPlayers)
    ? payload.vPlayers.filter(x => x && x !== "???")
    : String(payload.vendegJatekos || "").split("&").map(x => x.trim()).filter(x => x && x !== "???");

  const base1 = sc.p1.baseScore || 501;
  const base2 = sc.p2.baseScore || 501;

  sc.leagueSlotNum = payload.slot ? Number(payload.slot) : null;
  sc.isDoubles = isDoubles;
  sc.p1 = {
    ...makeEmptyPlayer(hTeam, base1),
    fullName: hList[0] ? normName(hList[0]) : "",
    fullName2: isDoubles && hList[1] ? normName(hList[1]) : "",
    activeThrower: 1,
    doublesLeadThrower: 1
  };
  sc.p2 = {
    ...makeEmptyPlayer(vTeam, base2),
    fullName: vList[0] ? normName(vList[0]) : "",
    fullName2: isDoubles && vList[1] ? normName(vList[1]) : "",
    activeThrower: 1,
    doublesLeadThrower: 1
  };
  sc.activePlayer = 1;
  sc.matchStarter = 1;
  sc.legStarter = 1;
  sc.isStarterLocked = false;
  sc.starterSelected = true;
  sc.inputBuffer = "";
  sc.history = [];
  sc.matchWinner = null;
  sc.legWinner = null;
  sc.setWinner = null;
  sc.showCheckoutModal = false;
  sc.showSuddenDeath = false;
  sc.celebrationScore = null;

  tryRestoreMatchupSnapshot();
  persistScorerLiveState();
  renderScorer();
  scorerStartLockWatch();
}

if (typeof window.pdlRegisterScorerBridge === "function") {
  window.pdlRegisterScorerBridge({
    setMatchup: applyLeague12MatchupToScorer,
    render: renderScorer
  });
}

function scorerIsStarted() {
  return (sc.p1.totalDartsThrown > 0 || sc.p2.totalDartsThrown > 0);
}

function scorerSaveSnapshot() {
  sc.history.push({
    p1: clonePlayer(sc.p1),
    p2: clonePlayer(sc.p2),
    activePlayer: sc.activePlayer,
    matchStarter: sc.matchStarter,
    legStarter: sc.legStarter
  });
}

function scorerUndo() {
  if (!sc.history.length) return;
  const last = sc.history.pop();
  sc.p1 = clonePlayer(last.p1);
  sc.p2 = clonePlayer(last.p2);
  sc.activePlayer = last.activePlayer;
  sc.matchStarter = last.matchStarter;
  sc.legStarter = last.legStarter;
  sc.inputBuffer = "";
  sc.celebrationScore = null;
  sc.showCheckoutModal = false;
  if (sc.shortcutTimer) {
    clearTimeout(sc.shortcutTimer);
    sc.shortcutTimer = null;
  }
  if (sc.p1.totalDartsThrown === 0 && sc.p2.totalDartsThrown === 0) {
    sc.isStarterLocked = false;
  }
  persistScorerLiveState();
  renderScorer();
}

function scorerSwapPlayers() {
  const tmp = clonePlayer(sc.p1);
  sc.p1 = clonePlayer(sc.p2);
  sc.p2 = tmp;
  sc.matchStarter = sc.matchStarter === 1 ? 2 : 1;
  sc.legStarter = sc.legStarter === 1 ? 2 : 1;
  sc.activePlayer = sc.activePlayer === 1 ? 2 : 1;
  persistScorerLiveState();
  renderScorer();
}

function scorerTriggerCelebration(val) {
  sc.celebrationScore = val;
  if (sc.celebrationTimer) clearTimeout(sc.celebrationTimer);
  sc.celebrationTimer = setTimeout(() => {
    sc.celebrationScore = null;
    renderScorer();
  }, 900);
}

function buildScorerMatchPayload() {
  const started = scorerIsStarted();
  const p1Name = getPlayerDisplayName(sc.p1, sc.isDoubles, true);
  const p2Name = getPlayerDisplayName(sc.p2, sc.isDoubles, true);
  const p1Avg = Number(calcPlayerAvg(sc.p1).toFixed(2));
  const p2Avg = Number(calcPlayerAvg(sc.p2).toFixed(2));

  const extraStats = [
    ...buildSideExtraEntries(sc.p1, [], sc.p1.teamName),
    ...buildSideExtraEntries(sc.p2, [], sc.p2.teamName)
  ].filter(item =>
    item.d_170 > 0 || item.d_140 > 0 || item.do_100 > 0 || item.co_70 > 0 || sc.isDoubles
  );

  return {
    forras: "web_scorer_501",
    datum: new Date().toISOString().slice(0, 10),
    hazai_csapat: normTeam(sc.p1.teamName),
    vendeg_csapat: normTeam(sc.p2.teamName),
    meccs: {
      hazai: p1Name,
      vendeg: p2Name,
      eredmeny: `${sc.p1.legsWon}:${sc.p2.legsWon}`,
      h_atlag: p1Avg,
      v_atlag: p2Avg,
      h_max_kiszallo: sc.p1.highestCheckout,
      v_max_kiszallo: sc.p2.highestCheckout,
      h_korok: [...sc.p1.matchRoundThrows],
      v_korok: [...sc.p2.matchRoundThrows]
    },
    statisztikak: extraStats,
    started
  };
}

function scorerProcessCheckout(dartsUsed) {
  const score = Number(sc.inputBuffer) || 0;
  const cur = clonePlayer(sc.activePlayer === 1 ? sc.p1 : sc.p2);
  const throwerName = getActiveThrowerName(cur, sc.isDoubles);

  let extra170 = 0;
  let extra140 = 0;
  let extraDO100 = 0;
  let extraDO70 = 0;

  if (score >= 170) extra170 = 1;
  else if (score >= 140) extra140 = 1;

  if (cur.currentScore >= 100) {
    extraDO100 = 1;
    scorerTriggerCelebration(cur.currentScore);
  } else if (cur.currentScore >= 70) {
    extraDO70 = 1;
    scorerTriggerCelebration(cur.currentScore);
  }

  const updatedLegs = cur.legsWon + 1;
  let updatedSets = cur.setsWon;
  let isSetWon = false;
  let isMatchWon = false;

  if (updatedLegs >= sc.legsToWin) {
    updatedSets += 1;
    isSetWon = true;
    if (updatedSets >= sc.setsToWin) {
      isMatchWon = true;
    }
  }

  const updatedThrows = [...cur.matchRoundThrows, score];
  const boundaryRound = updatedThrows.length;
  const updatedLegBoundaries = (!isSetWon && !isMatchWon)
    ? [...cur.legBoundaryRounds, boundaryRound]
    : [...cur.legBoundaryRounds];
  const updatedSetBoundaries = (isSetWon && !isMatchWon)
    ? [...cur.setBoundaryRounds, boundaryRound]
    : [...cur.setBoundaryRounds];

  const nextLead = cur.doublesLeadThrower === 2 ? 1 : 2;
  const nextThrower = sc.isDoubles ? nextLead : (cur.activeThrower === 2 ? 2 : 1);

  const withExtras = addPlayerExtraToSide(cur, throwerName, {
    d170: extra170,
    d140: extra140,
    do100: extraDO100,
    co70: extraDO70
  });

  const finalPlayer = {
    ...withExtras,
    activeThrower: nextThrower,
    doublesLeadThrower: sc.isDoubles ? nextLead : cur.doublesLeadThrower,
    currentScore: 0,
    legsWon: updatedLegs,
    setsWon: updatedSets,
    legDartsThrown: cur.legDartsThrown + dartsUsed,
    totalDartsThrown: cur.totalDartsThrown + dartsUsed,
    totalPointsScored: cur.totalPointsScored + score,
    currentLegThrows: [...cur.currentLegThrows, score],
    matchRoundThrows: updatedThrows,
    legBoundaryRounds: updatedLegBoundaries,
    setBoundaryRounds: updatedSetBoundaries,
    highestCheckout: Math.max(cur.highestCheckout, cur.currentScore)
  };

  if (sc.activePlayer === 1) sc.p1 = finalPlayer;
  else sc.p2 = finalPlayer;

  sc.inputBuffer = "";
  sc.showCheckoutModal = false;

  if (isMatchWon || (sc.legsToWin === 1 && sc.setsToWin === 1)) {
    scorerStopLockWatch();
    sc.matchWinner = clonePlayer(finalPlayer);
    sc.chartZoom = 1;
    sc.lastCompletedMatchJson = JSON.stringify(buildScorerMatchPayload(), null, 2);
    saveCompletedMatchToLeague12Slot();
  } else if (isSetWon) {
    sc.setWinner = clonePlayer(finalPlayer);
  } else {
    sc.legWinner = clonePlayer(finalPlayer);
  }

  persistScorerLiveState();
  renderScorer();
}

function scorerHandleInput(score) {
  const cur = clonePlayer(sc.activePlayer === 1 ? sc.p1 : sc.p2);
  const throwerName = getActiveThrowerName(cur, sc.isDoubles);

  if (sc.isDoubleIn && cur.currentScore === cur.baseScore) {
    if (INVALID_DOUBLE_IN_SCORES.has(score)) {
      openModal("Érvénytelen dobás", `<div style="font-size:0.84rem;">Érvénytelen dupla beszálló pontszám!</div>`);
      sc.inputBuffer = "";
      persistScorerLiveState();
      renderScorer();
      return;
    }
  }

  scorerSaveSnapshot();
  sc.isStarterLocked = true;

  const newScore = cur.currentScore - score;
  let isBust = false;
  let isWin = false;

  if (newScore < 0) {
    isBust = true;
  } else if (newScore === 1 && sc.isDoubleOut) {
    isBust = true;
  } else if (newScore === 0) {
    if (sc.isDoubleOut) {
      if (cur.currentScore > 170 || BOGEY_CHECKOUT_SCORES.has(cur.currentScore)) {
        isBust = true;
        openModal("Érvénytelen kiszálló", `<div style="font-size:0.84rem;">Érvénytelen dupla kiszálló!</div>`);
      } else {
        isWin = true;
      }
    } else {
      isWin = true;
    }
  }

  let extra170 = 0;
  let extra140 = 0;

  if (!isBust) {
    if (score >= 170) extra170 = 1;
    else if (score >= 140) extra140 = 1;

    if (isWin) {
      const minDarts = getMinCheckoutDarts(cur.currentScore, sc.isDoubleOut);
      if (minDarts === 3) {
        scorerProcessCheckout(3);
        return;
      }
      sc.showCheckoutModal = true;
      persistScorerLiveState();
      renderScorer();
      return;
    }

    if ([180, 174, 171, 170].includes(score)) {
      scorerTriggerCelebration(score);
    }
  }

  const nextThrower = sc.isDoubles ? (cur.activeThrower === 2 ? 1 : 2) : (cur.activeThrower === 2 ? 2 : 1);

  if (isBust) {
    const bustPlayer = {
      ...cur,
      activeThrower: nextThrower,
      legDartsThrown: cur.legDartsThrown + 3,
      totalDartsThrown: cur.totalDartsThrown + 3,
      currentLegThrows: [...cur.currentLegThrows, 0],
      matchRoundThrows: [...cur.matchRoundThrows, 0]
    };
    if (sc.activePlayer === 1) sc.p1 = bustPlayer;
    else sc.p2 = bustPlayer;
  } else {
    const withExtras = addPlayerExtraToSide(cur, throwerName, {
      d170: extra170,
      d140: extra140
    });
    const hitPlayer = {
      ...withExtras,
      activeThrower: nextThrower,
      currentScore: newScore,
      legDartsThrown: cur.legDartsThrown + 3,
      totalDartsThrown: cur.totalDartsThrown + 3,
      totalPointsScored: cur.totalPointsScored + score,
      currentLegThrows: [...cur.currentLegThrows, score],
      matchRoundThrows: [...cur.matchRoundThrows, score]
    };
    if (sc.activePlayer === 1) sc.p1 = hitPlayer;
    else sc.p2 = hitPlayer;
  }

  sc.activePlayer = sc.activePlayer === 1 ? 2 : 1;
  sc.inputBuffer = "";

  if (
    sc.maxDartsLimit > 0 &&
    sc.activePlayer === sc.legStarter &&
    sc.p1.legDartsThrown >= sc.maxDartsLimit &&
    sc.p2.legDartsThrown >= sc.maxDartsLimit
  ) {
    sc.sdActiveField = 1;
    sc.showSuddenDeath = true;
  }

  persistScorerLiveState();
  renderScorer();
}

function scorerResolveSuddenDeath() {
  const p1S = Number(sc.suddenDeathP1);
  const p2S = Number(sc.suddenDeathP2);

  if (!Number.isFinite(p1S) || !Number.isFinite(p2S) || p1S > 180 || p2S > 180 || INVALID_3D_SCORES.has(p1S) || INVALID_3D_SCORES.has(p2S)) {
    openModal("Érvénytelen pontszám", `<div style="font-size:0.84rem;">Lehetetlen pontszám 3 nyíllal!</div>`);
    return;
  }

  if (p1S === p2S) {
    openModal("Döntetlen", `<div style="font-size:0.84rem;">Döntetlen! Újra 3 nyíl!</div>`);
    sc.suddenDeathP1 = "";
    sc.suddenDeathP2 = "";
    sc.sdActiveField = 1;
    persistScorerLiveState();
    renderScorer();
    return;
  }

  const winnerIsP1 = p1S > p2S;
  const winState = clonePlayer(winnerIsP1 ? sc.p1 : sc.p2);
  const updatedLegs = winState.legsWon + 1;
  let updatedSets = winState.setsWon;
  let isSetWon = false;
  let isMatchWon = false;

  if (updatedLegs >= sc.legsToWin) {
    updatedSets += 1;
    isSetWon = true;
    if (updatedSets >= sc.setsToWin) {
      isMatchWon = true;
    }
  }

  const finalState = { ...winState, legsWon: updatedLegs, setsWon: updatedSets };
  if (winnerIsP1) sc.p1 = finalState;
  else sc.p2 = finalState;

  sc.showSuddenDeath = false;
  sc.suddenDeathP1 = "";
  sc.suddenDeathP2 = "";

  if (isMatchWon || (sc.legsToWin === 1 && sc.setsToWin === 1)) {
    scorerStopLockWatch();
    sc.matchWinner = clonePlayer(finalState);
    sc.chartZoom = 1;
    sc.lastCompletedMatchJson = JSON.stringify(buildScorerMatchPayload(), null, 2);
    saveCompletedMatchToLeague12Slot();
  } else if (isSetWon) {
    sc.setWinner = clonePlayer(finalState);
  } else {
    sc.legWinner = clonePlayer(finalState);
  }

  persistScorerLiveState();
  renderScorer();
}

function scorerOnKeyPress(key) {
  if (sc.legWinner || sc.setWinner || sc.matchWinner || sc.showCheckoutModal) return;

  if (sc.showSuddenDeath) {
    if (String(key).startsWith("SHORTCUT_")) {
      const sStr = String(key).replace("SHORTCUT_", "");
      if (sc.sdActiveField === 1) sc.suddenDeathP1 = sStr;
      else sc.suddenDeathP2 = sStr;
      persistScorerLiveState();
      renderScorer();
      return;
    }
    if (key === "UNDO") {
      if (sc.sdActiveField === 1 && sc.suddenDeathP1.length) sc.suddenDeathP1 = sc.suddenDeathP1.slice(0, -1);
      else if (sc.sdActiveField === 2 && sc.suddenDeathP2.length) sc.suddenDeathP2 = sc.suddenDeathP2.slice(0, -1);
      persistScorerLiveState();
      renderScorer();
      return;
    }
    if (key === "ENTER") {
      if (sc.sdActiveField === 1) {
        sc.sdActiveField = 2;
        persistScorerLiveState();
        renderScorer();
      } else {
        scorerResolveSuddenDeath();
      }
      return;
    }
    if (/^\d$/.test(key)) {
      if (sc.sdActiveField === 1 && sc.suddenDeathP1.length < 3) {
        const nextV = sc.suddenDeathP1 + key;
        if (Number(nextV) <= 180) sc.suddenDeathP1 = nextV;
      } else if (sc.sdActiveField === 2 && sc.suddenDeathP2.length < 3) {
        const nextV = sc.suddenDeathP2 + key;
        if (Number(nextV) <= 180) sc.suddenDeathP2 = nextV;
      }
      persistScorerLiveState();
      renderScorer();
    }
    return;
  }

  if (sc.isDoubles) {
    if (!sc.p1.teamName || !sc.p2.teamName || !sc.p1.fullName || !sc.p2.fullName || !sc.p1.fullName2 || !sc.p2.fullName2) {
      openModal("Hiányzó adatok", `<div style="font-size:0.84rem;">Válassz csapatot és minden játékost!</div>`);
      return;
    }
  } else {
    if (!sc.p1.fullName || !sc.p2.fullName || !sc.p1.teamName || !sc.p2.teamName) {
      openModal("Hiányzó adatok", `<div style="font-size:0.84rem;">Válassz csapatot és játékost!</div>`);
      return;
    }
  }

  if (!sc.starterSelected) {
    openModal("Kezdő játékos", `<div style="font-size:0.84rem;">Kérlek, válassz kezdő játékost!</div>`);
    return;
  }

  if (sc.shortcutTimer) {
    if (key === "UNDO") {
      clearTimeout(sc.shortcutTimer);
      sc.shortcutTimer = null;
      sc.inputBuffer = "";
      persistScorerLiveState();
      renderScorer();
    }
    return;
  }

  if (String(key).startsWith("SHORTCUT_")) {
    const scoreStr = String(key).replace("SHORTCUT_", "");
    const score = Number(scoreStr);
    if (!Number.isFinite(score) || score > 180 || INVALID_3D_SCORES.has(score)) {
      openModal("Érvénytelen dobás", `<div style="font-size:0.84rem;">Lehetetlen pontszám 3 nyíllal!</div>`);
      return;
    }
    sc.inputBuffer = scoreStr;
    persistScorerLiveState();
    renderScorer();
    sc.shortcutTimer = setTimeout(() => {
      sc.shortcutTimer = null;
      scorerHandleInput(score);
    }, 1200);
    return;
  }

  if (key === "UNDO") {
    if (sc.inputBuffer.length) {
      sc.inputBuffer = sc.inputBuffer.slice(0, -1);
      persistScorerLiveState();
      renderScorer();
    } else {
      scorerUndo();
    }
    return;
  }

  if (key === "ENTER") {
    if (sc.inputBuffer.length) {
      const score = Number(sc.inputBuffer);
      if (!Number.isFinite(score) || score > 180 || INVALID_3D_SCORES.has(score)) {
        openModal("Érvénytelen dobás", `<div style="font-size:0.84rem;">Lehetetlen pontszám 3 nyíllal!</div>`);
        sc.inputBuffer = "";
        persistScorerLiveState();
        renderScorer();
        return;
      }
      scorerHandleInput(score);
    }
    return;
  }

  if (/^\d$/.test(key) && sc.inputBuffer.length < 3) {
    const nextBuf = sc.inputBuffer + key;
    if (Number(nextBuf) <= 180) {
      sc.inputBuffer = nextBuf;
      persistScorerLiveState();
      renderScorer();
    }
  }
}

function getScorerTeams() {
  const teams = new Set([
    ...(st.data?.teamStandings?.baseRows || []).map(x => normTeam(x.team)),
    ...(st.data?.players || []).map(x => normTeam(x.team))
  ]);
  return Array.from(teams).filter(Boolean).sort((a, b) => a.localeCompare(b, "hu"));
}

function getScorerPlayersForTeam(teamName) {
  const target = normTeam(teamName);
  if (!target) return [];
  const names = new Set();

  for (const p of (st.data?.players || [])) {
    if (normTeam(p.team) === target && p.name && !isPairName(p.name)) {
      names.add(normName(p.name));
    }
  }

  return Array.from(names).sort((a, b) => a.localeCompare(b, "hu"));
}

function openScorerCompactPicker(title, items, currentValue, onSelect) {
  try {
    const sel = window.getSelection ? window.getSelection() : null;
    if (sel && typeof sel.removeAllRanges === "function") sel.removeAllRanges();
  } catch {}

  const optionsHtml = items.map(it => {
    const val = typeof it === "string" ? it : it.value;
    const lbl = typeof it === "string" ? it : it.label;
    const isSel = String(val) === String(currentValue) && String(val) !== "";
    return `
      <button type="button" class="compact-round-option ${isSel ? "active" : ""}" data-sc-pick="${esc(val)}"
        style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;${isSel ? "background:rgba(139,69,19,0.2);border-left:4px solid var(--accent);font-weight:900;" : ""}">
        <span>${esc(lbl)}</span>
        <span data-sc-mark="1" style="font-weight:900;color:var(--accent);">${isSel ? "✓ Kiválasztva" : ""}</span>
      </button>
    `;
  }).join("");

  openModal(
    esc(title),
    `<div class="compact-round-scroll" style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">${optionsHtml || `<div class="muted">Nincs elérhető elem.</div>`}</div>`,
    `<button type="button" class="btn-secondary" id="modal-cancel-btn" style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">Bezár</button>`
  );

  document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
  document.querySelectorAll("[data-sc-pick]").forEach(btn => {
    let committed = false;
    let pointerStarted = false;
    let startY = 0;
    let moved = false;

    const markPressed = ev => {
      try {
        const sel = window.getSelection ? window.getSelection() : null;
        if (sel && typeof sel.removeAllRanges === "function") sel.removeAllRanges();
      } catch {}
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
          const m = el.querySelector("[data-sc-mark]");
          if (m) m.textContent = "";
        });
      }
      btn.classList.add("active");
      btn.style.background = "rgba(139,69,19,0.2)";
      btn.style.borderLeft = "4px solid var(--accent)";
      btn.style.fontWeight = "900";
      const m = btn.querySelector("[data-sc-mark]");
      if (m) m.textContent = "✓ Kiválasztva";

      const picked = btn.dataset.scPick || "";
      setTimeout(() => {
        closeModal();
        onSelect(picked);
      }, SCORER_PICK_HOLD_MS);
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

function openScorerSettingsModal() {
  const started = scorerIsStarted();
  let tSets = String(sc.setsToWin);
  let tLegs = String(sc.legsToWin);
  let tMax = String(sc.maxDartsLimit);
  let tDIn = sc.isDoubleIn;
  let tDOut = sc.isDoubleOut;
  let tDoubles = sc.isDoubles;

  openModal(
    `<span>⚙️</span><span>Számláló Beállítások</span>`,
    `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;opacity:${started ? "0.5" : "1"};">
        <span style="font-size:0.82rem;font-weight:800;">Páros mérkőzés</span>
        <button type="button" class="switch ${tDoubles ? "on" : ""}" id="sc-cfg-doubles" ${started ? "disabled" : ""}></button>
      </div>
      <div class="form-grid-3">
        <div class="form-field">
          <label>Nyert szettek</label>
          <input type="number" id="sc-cfg-sets" value="${esc(tSets)}" min="1" max="15" ${started ? "disabled" : ""} />
        </div>
        <div class="form-field">
          <label>Nyert legek</label>
          <input type="number" id="sc-cfg-legs" value="${esc(tLegs)}" min="1" max="25" ${started ? "disabled" : ""} />
        </div>
        <div class="form-field">
          <label>Nyíl korlát</label>
          <input type="number" id="sc-cfg-max" value="${esc(tMax)}" min="0" max="300" ${started ? "disabled" : ""} />
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;opacity:${started ? "0.5" : "1"};">
        <span style="font-size:0.82rem;font-weight:700;">Dupla beszálló</span>
        <button type="button" class="switch ${tDIn ? "on" : ""}" id="sc-cfg-din" ${started ? "disabled" : ""}></button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;opacity:${started ? "0.5" : "1"};">
        <span style="font-size:0.82rem;font-weight:700;">Dupla kiszálló</span>
        <button type="button" class="switch ${tDOut ? "on" : ""}" id="sc-cfg-dout" ${started ? "disabled" : ""}></button>
      </div>
      <button type="button" class="btn-secondary" id="sc-cfg-reset" style="width:100%;background:#c62828;color:#fff;border:none;font-weight:800;">Mérkőzés Törlése</button>
    `,
    `
      <button type="button" class="btn-secondary" id="modal-cancel-btn">Mégse</button>
      <button type="button" class="btn-primary" id="sc-cfg-save">Mentés</button>
    `
  );

  document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
  document.getElementById("sc-cfg-doubles")?.addEventListener("click", e => {
    if (started) return;
    tDoubles = !tDoubles;
    e.currentTarget.classList.toggle("on", tDoubles);
  });
  document.getElementById("sc-cfg-din")?.addEventListener("click", e => {
    if (started) return;
    tDIn = !tDIn;
    e.currentTarget.classList.toggle("on", tDIn);
  });
  document.getElementById("sc-cfg-dout")?.addEventListener("click", e => {
    if (started) return;
    tDOut = !tDOut;
    e.currentTarget.classList.toggle("on", tDOut);
  });
  document.getElementById("sc-cfg-reset")?.addEventListener("click", () => {
    scorerStopLockWatch();
    if (sc.leagueSlotNum && typeof window.pdlUiReleaseSlotLock === "function") {
      window.pdlUiReleaseSlotLock(sc.leagueSlotNum, false);
    }
    sc.p1 = makeEmptyPlayer(sc.p1.teamName, sc.p1.baseScore);
    sc.p2 = makeEmptyPlayer(sc.p2.teamName, sc.p2.baseScore);
    sc.activePlayer = 1;
    sc.matchStarter = 1;
    sc.legStarter = 1;
    sc.isStarterLocked = false;
    sc.starterSelected = false;
    sc.inputBuffer = "";
    sc.history = [];
    sc.matchWinner = null;
    sc.legWinner = null;
    sc.setWinner = null;
    closeModal();
    persistScorerLiveState();
    renderScorer();
  });
  document.getElementById("sc-cfg-save")?.addEventListener("click", () => {
    sc.setsToWin = Math.max(1, parseNonNegInt(document.getElementById("sc-cfg-sets")?.value || 1));
    sc.legsToWin = Math.max(1, parseNonNegInt(document.getElementById("sc-cfg-legs")?.value || 2));
    sc.maxDartsLimit = parseNonNegInt(document.getElementById("sc-cfg-max")?.value || 45);
    sc.isDoubleIn = tDIn;
    sc.isDoubleOut = tDOut;
    if (sc.isDoubles !== tDoubles) {
      sc.p1.fullName = "";
      sc.p1.fullName2 = "";
      sc.p1.activeThrower = 1;
      sc.p1.doublesLeadThrower = 1;
      sc.p1.extrasByPlayer = makeEmptyExtrasMap();
      sc.p2.fullName = "";
      sc.p2.fullName2 = "";
      sc.p2.activeThrower = 1;
      sc.p2.doublesLeadThrower = 1;
      sc.p2.extrasByPlayer = makeEmptyExtrasMap();
    }
    sc.isDoubles = tDoubles;
    closeModal();
    persistScorerLiveState();
    renderScorer();
  });
}

function openScorerManualEditModal() {
  openModal(
    "Eredmény Módosítása",
    `
      <div style="margin-bottom:12px;">
        <div style="font-weight:800;color:var(--accent);margin-bottom:4px;">${esc(getPlayerDisplayName(sc.p1, sc.isDoubles, true))}</div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:0.82rem;font-weight:700;">Legek:</span>
          <button type="button" class="btn-secondary" id="sc-m-p1-minus">−</button>
          <strong id="sc-m-p1-val">${sc.p1.legsWon}</strong>
          <button type="button" class="btn-secondary" id="sc-m-p1-plus">+</button>
        </div>
      </div>
      <div>
        <div style="font-weight:800;color:var(--accent);margin-bottom:4px;">${esc(getPlayerDisplayName(sc.p2, sc.isDoubles, true))}</div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:0.82rem;font-weight:700;">Legek:</span>
          <button type="button" class="btn-secondary" id="sc-m-p2-minus">−</button>
          <strong id="sc-m-p2-val">${sc.p2.legsWon}</strong>
          <button type="button" class="btn-secondary" id="sc-m-p2-plus">+</button>
        </div>
      </div>
    `,
    `<button type="button" class="btn-primary" id="modal-ok-btn">Kész</button>`
  );

  document.getElementById("sc-m-p1-minus")?.addEventListener("click", () => {
    sc.p1.legsWon = Math.max(0, sc.p1.legsWon - 1);
    document.getElementById("sc-m-p1-val").textContent = String(sc.p1.legsWon);
    persistScorerLiveState();
    renderScorer();
  });
  document.getElementById("sc-m-p1-plus")?.addEventListener("click", () => {
    sc.p1.legsWon += 1;
    document.getElementById("sc-m-p1-val").textContent = String(sc.p1.legsWon);
    persistScorerLiveState();
    renderScorer();
  });
  document.getElementById("sc-m-p2-minus")?.addEventListener("click", () => {
    sc.p2.legsWon = Math.max(0, sc.p2.legsWon - 1);
    document.getElementById("sc-m-p2-val").textContent = String(sc.p2.legsWon);
    persistScorerLiveState();
    renderScorer();
  });
  document.getElementById("sc-m-p2-plus")?.addEventListener("click", () => {
    sc.p2.legsWon += 1;
    document.getElementById("sc-m-p2-val").textContent = String(sc.p2.legsWon);
    persistScorerLiveState();
    renderScorer();
  });
}

function renderScorerThrowsChartSvg(p1Name, p2Name, p1Throws, p2Throws, legBoundaries, setBoundaries, zoom) {
  const maxRounds = Math.max(p1Throws.length, p2Throws.length);
  if (!maxRounds) return "";

  const vals = [...p1Throws, ...p2Throws].filter(v => Number.isFinite(v) && v >= 0);
  const rawMin = vals.length ? Math.min(...vals) : 0;
  const rawMax = vals.length ? Math.max(...vals) : 100;
  const step = (rawMax - rawMin) <= 40 ? 10 : ((rawMax - rawMin) <= 100 ? 20 : 30);
  const minY = Math.max(0, Math.floor(rawMin / step) * step);
  const maxY = Math.max(minY + step * 2, Math.ceil(rawMax / step) * step);
  const yRange = Math.max(1, maxY - minY);

  const yLabels = [];
  for (let v = maxY; v >= minY; v -= step) {
    yLabels.push(v);
  }
  if (!yLabels.length) yLabels.push(100, 50, 0);

  const z = Math.max(1, Math.min(6, Number(zoom || 1)));
  const h = 165;
  const padT = 10;
  const padB = 18;
  const uh = Math.max(1, h - padT - padB);
  const steps = Math.max(1, maxRounds - 1);
  const plotW = Math.round(260 * z);
  const widthPct = Math.round(z * 100);

  const getX = i => maxRounds === 1 ? plotW / 2 : 12 + ((plotW - 24) / steps) * i;
  const getY = v => padT + uh - (((Math.max(minY, Math.min(maxY, v)) - minY) / yRange) * uh);

  const effectiveSpacing = (plotW - 24) / steps;
  const labelStep = effectiveSpacing >= 22 ? 1 : (effectiveSpacing >= 13 ? 2 : (effectiveSpacing >= 8 ? 5 : 10));

  const hLines = yLabels.map(lbl => {
    const y = getY(lbl).toFixed(1);
    return `<line x1="12" y1="${y}" x2="${(plotW - 12).toFixed(1)}" y2="${y}" stroke="rgba(128,128,128,0.18)" stroke-width="1" />`;
  }).join("");

  const vLines = Array.from({ length: maxRounds }, (_, i) => {
    const x = getX(i).toFixed(1);
    return `<line x1="${x}" y1="${padT}" x2="${x}" y2="${(h - padB).toFixed(1)}" stroke="rgba(128,128,128,0.15)" stroke-width="1" />`;
  }).join("");

  const xLabels = Array.from({ length: maxRounds }, (_, i) => {
    const r = i + 1;
    const show = (r === 1) || (r === maxRounds) || (i % labelStep === 0);
    if (!show) return "";
    const x = getX(i).toFixed(1);
    return `<text x="${x}" y="${h - 4}" text-anchor="middle" font-size="9" font-weight="700" fill="#6b7688">${r}</text>`;
  }).join("");

  const buildCurve = arr => {
    if (!arr.length) return "";
    const pts = arr.map((v, i) => ({ x: getX(i), y: getY(v) }));
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const mx = ((pts[i].x + pts[i + 1].x) / 2).toFixed(1);
      d += ` C ${mx} ${pts[i].y.toFixed(1)}, ${mx} ${pts[i + 1].y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
    }
    return d;
  };

  const buildDots = (arr, col) => arr.map((v, i) => {
    const cx = getX(i).toFixed(1);
    const cy = getY(v).toFixed(1);
    return `
      <circle cx="${cx}" cy="${cy}" r="3.8" fill="${col}" />
      <circle cx="${cx}" cy="${cy}" r="1.5" fill="#ffffff" />
    `;
  }).join("");

  const legLines = (legBoundaries || []).map(b => {
    if (b <= 0 || b >= maxRounds) return "";
    const x = ((getX(b - 1) + getX(b)) / 2).toFixed(1);
    return `<line x1="${x}" y1="${padT}" x2="${x}" y2="${(h - padB).toFixed(1)}" stroke="#ffb74d" stroke-width="1.5" stroke-dasharray="5,4" />`;
  }).join("");

  const setLines = (setBoundaries || []).map(b => {
    if (b <= 0 || b >= maxRounds) return "";
    const x = ((getX(b - 1) + getX(b)) / 2).toFixed(1);
    return `<line x1="${x}" y1="${padT}" x2="${x}" y2="${(h - padB).toFixed(1)}" stroke="#ff7043" stroke-width="2.4" />`;
  }).join("");

  const hasLeg = (legBoundaries || []).length > 0;
  const hasSet = (setBoundaries || []).length > 0;

  return `
    <div style="margin-top:12px;padding:10px;border-radius:8px;background:rgba(128,128,128,0.1);">
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.74rem;font-weight:900;color:var(--accent);margin-bottom:8px;">
        <span>Körönkénti dobott pontok</span>
        <span style="color:var(--muted);font-size:0.66rem;font-weight:700;">${z.toFixed(1).replace(".", ",")}x nagyítás</span>
      </div>
      <div style="display:flex;align-items:stretch;">
        <div style="width:28px;display:flex;flex-direction:column;justify-content:space-between;padding-top:6px;padding-bottom:16px;font-size:0.65rem;font-weight:700;color:var(--muted);text-align:right;padding-right:5px;flex-shrink:0;">
          ${yLabels.map(l => `<span>${l}</span>`).join("")}
        </div>
        <div style="flex:1;overflow-x:auto;min-width:0;">
          <svg viewBox="0 0 ${plotW} ${h}" style="display:block;width:${widthPct}%;min-width:100%;height:${h}px;max-width:none;">
            ${hLines}
            ${vLines}
            ${legLines}
            ${setLines}
            <path d="${buildCurve(p1Throws)}" fill="none" stroke="#2979ff" stroke-width="2.4" stroke-linecap="round" />
            <path d="${buildCurve(p2Throws)}" fill="none" stroke="#e91e63" stroke-width="2.4" stroke-linecap="round" />
            ${buildDots(p1Throws, "#2979ff")}
            ${buildDots(p2Throws, "#e91e63")}
            ${xLabels}
          </svg>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:12px;font-size:0.72rem;font-weight:800;margin-top:8px;align-items:center;">
        <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:10px;height:10px;border-radius:2px;background:#2979ff;display:inline-block;"></span><span>${esc(p1Name)}</span></span>
        <span style="display:inline-flex;align-items:center;gap:5px;"><span style="width:10px;height:10px;border-radius:2px;background:#e91e63;display:inline-block;"></span><span>${esc(p2Name)}</span></span>
        ${hasLeg ? `<span style="display:inline-flex;align-items:center;gap:4px;color:var(--muted);font-size:0.68rem;"><span style="width:12px;border-top:2px dashed #ffb74d;display:inline-block;"></span><span>Leg</span></span>` : ""}
        ${hasSet ? `<span style="display:inline-flex;align-items:center;gap:4px;color:var(--muted);font-size:0.68rem;"><span style="width:12px;height:2.5px;background:#ff7043;display:inline-block;"></span><span>Szett</span></span>` : ""}
      </div>
    </div>
  `;
}

function renderScorerPlayerColumn(idx, p, started) {
  const isActive = sc.activePlayer === idx;
  const alpha = (isActive || !started) ? 1 : 0.65;
  const bufText = isActive ? (sc.inputBuffer || " ") : " ";
  const hints = (sc.isDoubleOut && isActive && p.currentScore <= 170) ? getCheckoutHints(p.currentScore) : [];
  const isMatchStarter = started && sc.matchStarter === idx;
  const isStarterPicked = !started && sc.starterSelected && sc.matchStarter === idx;
  const lastFiveThrows = (p.currentLegThrows || []).slice(-5);

  const showDoublesSlot2 = (!started && sc.isDoubles) || (started && sc.isDoubles && p.fullName2);
  const leadSlot = p.doublesLeadThrower === 2 ? 2 : 1;
  const thrower1Active = sc.isDoubles && (started ? p.activeThrower !== 2 : leadSlot === 1);
  const thrower2Active = sc.isDoubles && (started ? p.activeThrower === 2 : leadSlot === 2);

  const hasTeam = Boolean(p.teamName);
  const hasP1 = Boolean(p.fullName);
  const hasP2 = Boolean(p.fullName2);
  const teamSelectedStyle = hasTeam ? "border:1.5px solid var(--accent);background:rgba(139,69,19,0.12);font-weight:900;" : "";
  const p1SelectedStyle = hasP1 ? "border:1.5px solid var(--accent);background:rgba(139,69,19,0.12);border-radius:6px;font-weight:900;" : "";
  const p2SelectedStyle = hasP2 ? "border:1.5px solid var(--accent);background:rgba(139,69,19,0.12);border-radius:6px;font-weight:900;" : "";

  const doublesCompactSize = sc.isDoubles ? "font-size:0.86rem;line-height:1.15;padding:2px 7px;" : "";
  const activeNameHighlightStyle = `${doublesCompactSize}background:rgba(139,69,19,0.2);border:1.5px solid var(--accent);border-radius:6px;font-weight:900;`;
  const inactiveNameStyle = sc.isDoubles ? `${doublesCompactSize}opacity:0.78;` : "";

  const middleListHtml = hints.length
    ? hints.slice(0, 3).map(h => `<div class="sc-hint-item">${esc(h)}</div>`).join("")
    : lastFiveThrows.map(v => `<div class="sc-throw-item">${v}</div>`).join("");

  return `
    <div class="sc-col ${isActive ? "is-active" : ""}" style="opacity:${alpha};min-width:0;box-sizing:border-box;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">
      <button type="button" class="sc-team-btn" data-sc-team="${idx}" style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;${teamSelectedStyle}" ${started ? "disabled" : ""}>
        ${esc(p.teamName || "Válassz csapatot")}
      </button>

      <div class="sc-name-row" style="${sc.isDoubles ? "margin-bottom:2px;" : ""}">
        ${isMatchStarter ? `<span class="sc-flag">🏁</span>` : ""}
        <button
          type="button"
          class="sc-name-btn"
          data-sc-p1="${idx}"
          style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;${thrower1Active ? activeNameHighlightStyle : `${inactiveNameStyle}${p1SelectedStyle}`}"
          ${!sc.isDoubles && started ? "disabled" : ""}
        >
          ${sc.isDoubles && !started && leadSlot === 1 ? "▶ " : ""}${esc(extractShortPlayerPart(p.fullName) || (sc.isDoubles ? "1. Játékos" : "Válassz Játékost"))}
        </button>
        ${isActive && started ? `<span class="sc-turn-arrow">▸</span>` : ""}
      </div>

      ${showDoublesSlot2 ? `
        <button
          type="button"
          class="sc-name-btn sub"
          data-sc-p2="${idx}"
          style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;${thrower2Active ? activeNameHighlightStyle : `${inactiveNameStyle}${p2SelectedStyle}`}"
          ${!sc.isDoubles && started ? "disabled" : ""}
        >
          ${sc.isDoubles && !started && leadSlot === 2 ? "▶ " : ""}${esc(extractShortPlayerPart(p.fullName2) || "2. Játékos")}
        </button>
      ` : ""}

      ${!started ? `
        <div class="sc-setup-pills">
          <button type="button" class="sc-mini-pill" data-sc-base="${idx}">Pont: ${p.baseScore}</button>
          <button type="button" class="sc-mini-pill ${isStarterPicked ? "active" : ""}" data-sc-starter="${idx}">Kezdő</button>
          ${sc.isDoubles ? `
            <button type="button" class="sc-mini-pill" data-sc-doubles-lead="${idx}" title="Csapaton belüli kezdő dobó">Sorrend: ${leadSlot}.</button>
          ` : ""}
        </div>
      ` : ""}

      <div class="sc-leg-badges" data-sc-edit-legs="1">
        ${sc.setsToWin > 1 ? `<span class="sc-badge-set">SZETT ${p.setsWon}</span>` : ""}
        <span class="sc-badge-leg">LEG ${p.legsWon}</span>
      </div>

      <div class="sc-score-box ${isActive ? "active" : ""}">
        ${p.currentScore}
      </div>

      <div class="sc-middle-feed">
        <div class="sc-feed-list">${middleListHtml}</div>
        <div class="sc-buf-display">${esc(bufText)}</div>
      </div>

      <div class="sc-footer-bar">
        <span>Nyíl: <strong>${p.legDartsThrown}</strong></span>
        <span>Átlag: <strong style="color:var(--accent);">${fmtAvg(calcPlayerAvg(p))}</strong></span>
      </div>
    </div>
  `;
}

function renderScorerOverlays() {
  const host = document.getElementById("scorer-overlays");
  if (!host) return;

  if (sc.celebrationScore !== null) {
    host.innerHTML = `
      <div class="sc-overlay-backdrop" onclick="sc.celebrationScore=null;renderScorer();">
        <div class="sc-celeb-num">${sc.celebrationScore}</div>
      </div>
    `;
    return;
  }

  if (sc.showCheckoutModal) {
    const cur = sc.activePlayer === 1 ? sc.p1 : sc.p2;
    const minDarts = getMinCheckoutDarts(cur.currentScore, sc.isDoubleOut);

    const buttons = [];
    for (let d = minDarts; d <= 3; d++) {
      buttons.push(`<button type="button" class="btn-primary" data-sc-darts="${d}">${d}</button>`);
    }

    host.innerHTML = `
      <div class="sc-overlay-backdrop">
        <div class="modal-box">
          <div class="modal-title">Kiszálló!</div>
          <div class="muted" style="margin-bottom:12px;">Mennyi nyílból sikerült kiszállni?</div>
          <div style="display:flex;justify-content:space-evenly;gap:8px;">${buttons.join("")}</div>
        </div>
      </div>
    `;
    host.querySelectorAll("[data-sc-darts]").forEach(b => {
      b.addEventListener("click", () => scorerProcessCheckout(Number(b.dataset.scDarts)));
    });
    return;
  }

  if (sc.showSuddenDeath) {
    host.innerHTML = `
      <div class="sc-overlay-backdrop">
        <div class="modal-box">
          <div class="modal-title">⚡ Max Nyíl Elérve!</div>
          <div class="muted" style="margin-bottom:10px;text-align:center;">
            Mindketten elértétek a limitet (${sc.maxDartsLimit} nyíl). Dobjatok 3-3 nyilat!
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center;margin-bottom:10px;">
            <div>
              <div style="font-weight:800;font-size:0.82rem;">${esc(getPlayerDisplayName(sc.p1, sc.isDoubles, true))}</div>
              <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off"
                class="sc-sd-box ${sc.sdActiveField === 1 ? "active" : ""}" id="sc-sd-f1"
                value="${esc(sc.suddenDeathP1 || "")}"
                style="width:100%;box-sizing:border-box;text-align:center;font:inherit;color:inherit;user-select:text;-webkit-user-select:text;" />
            </div>
            <div>
              <div style="font-weight:800;font-size:0.82rem;">${esc(getPlayerDisplayName(sc.p2, sc.isDoubles, true))}</div>
              <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off"
                class="sc-sd-box ${sc.sdActiveField === 2 ? "active" : ""}" id="sc-sd-f2"
                value="${esc(sc.suddenDeathP2 || "")}"
                style="width:100%;box-sizing:border-box;text-align:center;font:inherit;color:inherit;user-select:text;-webkit-user-select:text;" />
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;gap:8px;">
            <button type="button" class="btn-secondary" id="sc-sd-undo">Visszavonás</button>
            <button type="button" class="btn-primary" id="sc-sd-ok">Eredmény</button>
          </div>
        </div>
      </div>
    `;
    const f1 = document.getElementById("sc-sd-f1");
    const f2 = document.getElementById("sc-sd-f2");
    if (f1) {
      f1.addEventListener("focus", () => {
        sc.sdActiveField = 1;
        f1.classList.add("active");
        f2?.classList.remove("active");
        persistScorerLiveState();
      });
      f1.addEventListener("input", () => {
        const clean = String(f1.value || "").replace(/\D/g, "").slice(0, 3);
        const val = clean && Number(clean) > 180 ? "180" : clean;
        if (f1.value !== val) f1.value = val;
        sc.suddenDeathP1 = val;
        persistScorerLiveState();
      });
      f1.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          f2?.focus();
        }
      });
    }
    if (f2) {
      f2.addEventListener("focus", () => {
        sc.sdActiveField = 2;
        f2.classList.add("active");
        f1?.classList.remove("active");
        persistScorerLiveState();
      });
      f2.addEventListener("input", () => {
        const clean = String(f2.value || "").replace(/\D/g, "").slice(0, 3);
        const val = clean && Number(clean) > 180 ? "180" : clean;
        if (f2.value !== val) f2.value = val;
        sc.suddenDeathP2 = val;
        persistScorerLiveState();
      });
      f2.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          scorerResolveSuddenDeath();
        }
      });
    }
    document.getElementById("sc-sd-undo")?.addEventListener("click", () => { scorerUndo(); sc.showSuddenDeath = false; persistScorerLiveState(); renderScorer(); });
    document.getElementById("sc-sd-ok")?.addEventListener("click", scorerResolveSuddenDeath);
    return;
  }

  if (sc.matchWinner) {
    const p1N = getPlayerDisplayName(sc.p1, sc.isDoubles, true);
    const p2N = getPlayerDisplayName(sc.p2, sc.isDoubles, true);
    const legBounds = Array.from(new Set([...(sc.p1.legBoundaryRounds || []), ...(sc.p2.legBoundaryRounds || [])])).sort((a, b) => a - b);
    const setBounds = Array.from(new Set([...(sc.p1.setBoundaryRounds || []), ...(sc.p2.setBoundaryRounds || [])])).sort((a, b) => a - b);
    const savedToSlot = Boolean(sc.leagueSlotNum);

    host.innerHTML = `
      <div class="sc-overlay-backdrop">
        <div class="modal-box" style="max-width:440px;">
          <div class="modal-title" style="justify-content:center;color:var(--accent);">🏆 Mérkőzés vége!</div>
          <div style="text-align:center;margin-bottom:10px;">
            <div class="muted">A mérkőzést nyerte:</div>
            <div style="font-size:0.78rem;font-weight:800;margin-top:2px;">${esc(sc.matchWinner.teamName || "")}</div>
            <div style="font-size:1.35rem;font-weight:900;">${esc(getPlayerDisplayName(sc.matchWinner, sc.isDoubles, true))}</div>
            ${savedToSlot ? `<div style="font-size:0.76rem;color:var(--accent);font-weight:700;margin-top:4px;">Mentve a #${sc.leagueSlotNum}. részmeccsbe</div>` : ""}
          </div>
          <div class="sc-summary-box">
            <div style="display:flex;justify-content:space-between;font-weight:800;font-size:0.8rem;padding-bottom:6px;border-bottom:1px solid var(--menu-border);">
              <span>${esc(p1N)}</span>
              <span style="color:var(--accent);">VS</span>
              <span>${esc(p2N)}</span>
            </div>
            ${sc.setsToWin > 1 ? `<div class="sc-stat-line"><strong>${sc.p1.setsWon}</strong><span>Szettek</span><strong>${sc.p2.setsWon}</strong></div>` : ""}
            <div class="sc-stat-line"><strong>${sc.p1.legsWon}</strong><span>Legek</span><strong>${sc.p2.legsWon}</strong></div>
            <div class="sc-stat-line"><strong>${fmtAvg(calcPlayerAvg(sc.p1))}</strong><span>Átlag</span><strong>${fmtAvg(calcPlayerAvg(sc.p2))}</strong></div>
            <div class="sc-stat-line"><strong>${sc.p1.highestCheckout}</strong><span>Legnagyobb kiszálló</span><strong>${sc.p2.highestCheckout}</strong></div>
            <div class="sc-stat-line"><strong>${sc.p1.count170Plus}</strong><span>170+</span><strong>${sc.p2.count170Plus}</strong></div>
            <div class="sc-stat-line"><strong>${sc.p1.count140Plus}</strong><span>140+</span><strong>${sc.p2.count140Plus}</strong></div>
            <div class="sc-stat-line"><strong>${sc.p1.countDO100Plus}</strong><span>DO 100+</span><strong>${sc.p2.countDO100Plus}</strong></div>
            <div class="sc-stat-line"><strong>${sc.p1.countDO70Plus}</strong><span>DO 70+</span><strong>${sc.p2.countDO70Plus}</strong></div>
          </div>
          <div id="sc-chart-container">
            ${renderScorerThrowsChartSvg(p1N, p2N, sc.p1.matchRoundThrows, sc.p2.matchRoundThrows, legBounds, setBounds, sc.chartZoom)}
          </div>
          <div style="display:flex;justify-content:center;gap:6px;margin-top:8px;">
            <button type="button" class="btn-secondary" id="sc-zoom-out">−</button>
            <button type="button" class="btn-secondary" id="sc-zoom-in">+</button>
            <button type="button" class="btn-secondary" id="sc-copy-json" style="display:none;">JSON másolás</button>
          </div>
          <div style="text-align:center;margin-top:8px;">
            <button type="button" class="btn-secondary" id="sc-undo-win">Elrontottam (Vissza)</button>
          </div>
          <div style="display:flex;justify-content:space-evenly;gap:8px;margin-top:8px;">
            <button type="button" class="btn-secondary" id="sc-finish-btn">Vége</button>
            <button type="button" class="btn-primary" id="sc-rematch-btn">Visszavágó</button>
          </div>
        </div>
      </div>
    `;

    const updateChartOnly = () => {
      const chartBox = document.getElementById("sc-chart-container");
      if (chartBox) {
        chartBox.innerHTML = renderScorerThrowsChartSvg(
          p1N,
          p2N,
          sc.p1.matchRoundThrows,
          sc.p2.matchRoundThrows,
          legBounds,
          setBounds,
          sc.chartZoom
        );
      }
    };

    document.getElementById("sc-zoom-out")?.addEventListener("click", () => {
      sc.chartZoom = Math.max(1, (sc.chartZoom || 1) - 0.5);
      persistScorerLiveState();
      updateChartOnly();
    });
    document.getElementById("sc-zoom-in")?.addEventListener("click", () => {
      sc.chartZoom = Math.min(4, (sc.chartZoom || 1) + 0.5);
      persistScorerLiveState();
      updateChartOnly();
    });
    document.getElementById("sc-copy-json")?.addEventListener("click", () => {
      const payload = sc.lastCompletedMatchJson || JSON.stringify(buildScorerMatchPayload(), null, 2);
      navigator.clipboard?.writeText(payload).catch(() => {});
      openModal("Statisztika JSON", `<pre style="font-size:0.72rem;white-space:pre-wrap;margin:0;">${esc(payload)}</pre>`);
    });
    document.getElementById("sc-undo-win")?.addEventListener("click", () => {
      scorerUndo();
      sc.matchWinner = null;
      persistScorerLiveState();
      renderScorer();
    });
    document.getElementById("sc-finish-btn")?.addEventListener("click", async () => {
      scorerStopLockWatch();
      const finishedSlotNum = sc.leagueSlotNum ? Number(sc.leagueSlotNum) : null;
      const returnView = finishedSlotNum
        ? "league12"
        : (typeof st !== "undefined" && st.prevView && st.prevView !== "scorer" ? st.prevView : "home");

      if (finishedSlotNum && typeof window.pdlUiCheckSlotOwnership === "function") {
        const check = await window.pdlUiCheckSlotOwnership(finishedSlotNum);
        if (check?.ok && check.ownedByOther) {
          scorerHandleTakenOver(finishedSlotNum);
          return;
        }
      }

      sc.p1 = makeEmptyPlayer(sc.p1.teamName, sc.p1.baseScore);
      sc.p2 = makeEmptyPlayer(sc.p2.teamName, sc.p2.baseScore);
      sc.activePlayer = 1;
      sc.matchStarter = 1;
      sc.legStarter = 1;
      sc.history = [];
      sc.matchWinner = null;
      sc.leagueSlotNum = null;
      sc.isStarterLocked = false;
      sc.starterSelected = false;
      persistScorerLiveState();

      if (typeof switchView === "function") {
        switchView(returnView);
      } else {
        renderScorer();
      }

      if (finishedSlotNum) {
        if (typeof window.pdlUiReleaseSlotLock === "function") {
          await window.pdlUiReleaseSlotLock(finishedSlotNum, true);
        }
        if (typeof window.pdlUiRunMergeAndUpload === "function") {
          await window.pdlUiRunMergeAndUpload(finishedSlotNum, { skipDownload: true });
        }
        if (typeof window.refresh === "function") {
          await window.refresh();
        }
        if (typeof window.pdlUiPullLineupFromWorker === "function") {
          await window.pdlUiPullLineupFromWorker({ silent: false, rerender: true });
        } else if (typeof window.pdlRenderLeague12UI === "function") {
          const targetId = (typeof pdlUiState !== "undefined" && pdlUiState.containerId)
            ? pdlUiState.containerId
            : "pdl-league12-root";
          window.pdlRenderLeague12UI(targetId);
        }
      }
    });
    document.getElementById("sc-rematch-btn")?.addEventListener("click", () => {
      sc.p1 = { ...sc.p1, currentScore: sc.p1.baseScore, legsWon: 0, setsWon: 0, legDartsThrown: 0, totalDartsThrown: 0, totalPointsScored: 0, currentLegThrows: [], matchRoundThrows: [], legBoundaryRounds: [], setBoundaryRounds: [], count170Plus: 0, count140Plus: 0, countDO100Plus: 0, countDO70Plus: 0, extrasByPlayer: makeEmptyExtrasMap(), highestCheckout: 0 };
      sc.p2 = { ...sc.p2, currentScore: sc.p2.baseScore, legsWon: 0, setsWon: 0, legDartsThrown: 0, totalDartsThrown: 0, totalPointsScored: 0, currentLegThrows: [], matchRoundThrows: [], legBoundaryRounds: [], setBoundaryRounds: [], count170Plus: 0, count140Plus: 0, countDO100Plus: 0, countDO70Plus: 0, extrasByPlayer: makeEmptyExtrasMap(), highestCheckout: 0 };
      sc.legStarter = sc.matchStarter;
      sc.activePlayer = sc.matchStarter;
      sc.p1.activeThrower = sc.p1.doublesLeadThrower || 1;
      sc.p2.activeThrower = sc.p2.doublesLeadThrower || 1;
      sc.history = [];
      sc.matchWinner = null;
      sc.isStarterLocked = false;
      sc.starterSelected = false;
      persistScorerLiveState();
      renderScorer();
    });
    return;
  }

  if (sc.legWinner || sc.setWinner) {
    const isSet = Boolean(sc.setWinner);
    const winP = sc.setWinner || sc.legWinner;
    host.innerHTML = `
      <div class="sc-overlay-backdrop">
        <div class="modal-box" style="text-align:center;">
          <div class="modal-title" style="justify-content:center;color:var(--accent);">${isSet ? "🔥 Szett vége!" : "🎯 Leg vége!"}</div>
          <div class="muted">${isSet ? "A szettet nyerte:" : "A leget nyerte:"}</div>
          <div style="font-size:1.45rem;font-weight:900;margin:8px 0 12px;">${esc(getPlayerDisplayName(winP, sc.isDoubles, true))}</div>
          <div style="margin-bottom:12px;">
            <button type="button" class="btn-secondary" id="sc-leg-undo">Elrontottam (Vissza)</button>
          </div>
          <button type="button" class="btn-primary" id="sc-next-leg-btn" style="width:100%;padding:11px;">${isSet ? "Következő Szett" : "Következő Leg"}</button>
        </div>
      </div>
    `;
    document.getElementById("sc-leg-undo")?.addEventListener("click", () => {
      scorerUndo();
      sc.legWinner = null;
      sc.setWinner = null;
      persistScorerLiveState();
      renderScorer();
    });
    document.getElementById("sc-next-leg-btn")?.addEventListener("click", () => {
      if (sc.setWinner) {
        sc.p1 = { ...sc.p1, currentScore: sc.p1.baseScore, legDartsThrown: 0, currentLegThrows: [], legsWon: 0 };
        sc.p2 = { ...sc.p2, currentScore: sc.p2.baseScore, legDartsThrown: 0, currentLegThrows: [], legsWon: 0 };
      } else {
        sc.p1 = { ...sc.p1, currentScore: sc.p1.baseScore, legDartsThrown: 0, currentLegThrows: [] };
        sc.p2 = { ...sc.p2, currentScore: sc.p2.baseScore, legDartsThrown: 0, currentLegThrows: [] };
      }
      sc.legStarter = sc.legStarter === 1 ? 2 : 1;
      sc.activePlayer = sc.legStarter;
      sc.p1.activeThrower = sc.p1.doublesLeadThrower || 1;
      sc.p2.activeThrower = sc.p2.doublesLeadThrower || 1;
      sc.legWinner = null;
      sc.setWinner = null;
      persistScorerLiveState();
      renderScorer();
    });
    return;
  }

  host.innerHTML = "";
}

function renderScorerKeypadHtml() {
  const rows = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
    ["UNDO", "0", "ENTER"]
  ];
  const canUndo = sc.history.length > 0;

  return `<div class="sc-keypad">` + rows.map(r => `
    <div class="sc-key-row">
      ${r.map(k => {
        const isEnter = k === "ENTER";
        const scVal = SCORER_SHORTCUTS[k];
        let inner = esc(k);
        if (k === "UNDO") inner = sc.inputBuffer.length ? "✕" : "↺";
        else if (k === "ENTER") inner = "✓";

        return `
          <button type="button" class="sc-key-btn ${isEnter ? "enter" : ""}" data-sckey="${esc(k)}" ${scVal ? `data-scshort="${scVal}"` : ""}>
            ${scVal ? `<span class="sc-key-sub">${scVal}</span>` : ""}
            <span style="opacity:${k === "UNDO" && !canUndo && !sc.inputBuffer.length ? "0.35" : "1"};">${inner}</span>
          </button>
        `;
      }).join("")}
    </div>
  `).join("") + `</div>`;
}

function bindScorerEvents(container) {
  const started = scorerIsStarted();
  const teams = getScorerTeams();

  container.querySelectorAll("[data-sc-team]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (started) return;
      saveCurrentMatchupSnapshot();
      const pIdx = Number(btn.dataset.scTeam);
      const curTeam = pIdx === 1 ? sc.p1.teamName : sc.p2.teamName;
      openScorerCompactPicker("Csapat választása", teams, curTeam, picked => {
        if (pIdx === 1) sc.p1 = { ...makeEmptyPlayer(picked, sc.p1.baseScore), fullName: "", fullName2: "", activeThrower: 1, doublesLeadThrower: 1 };
        else sc.p2 = { ...makeEmptyPlayer(picked, sc.p2.baseScore), fullName: "", fullName2: "", activeThrower: 1, doublesLeadThrower: 1 };
        tryRestoreMatchupSnapshot();
        persistScorerLiveState();
        renderScorer();
      });
    });
  });

  container.querySelectorAll("[data-sc-p1]").forEach(btn => {
    btn.addEventListener("click", () => {
      const pIdx = Number(btn.dataset.scP1);
      if (started) {
        if (sc.isDoubles) {
          if (pIdx === 1) sc.p1 = { ...sc.p1, activeThrower: 1 };
          else sc.p2 = { ...sc.p2, activeThrower: 1 };
          persistScorerLiveState();
          renderScorer();
        }
        return;
      }
      saveCurrentMatchupSnapshot();
      const tName = pIdx === 1 ? sc.p1.teamName : sc.p2.teamName;
      const list = getScorerPlayersForTeam(tName).map(n => ({ value: n, label: n }));
      list.unshift({ value: "__CUSTOM__", label: "➕ Új játékos megadása..." });
      const curVal = pIdx === 1 ? sc.p1.fullName : sc.p2.fullName;

      openScorerCompactPicker("Játékos választása", list, curVal, picked => {
        const applyPlayer = val => {
          if (pIdx === 1) sc.p1 = { ...makeEmptyPlayer(sc.p1.teamName, sc.p1.baseScore), fullName: val, fullName2: sc.isDoubles ? sc.p1.fullName2 : "", activeThrower: 1, doublesLeadThrower: 1 };
          else sc.p2 = { ...makeEmptyPlayer(sc.p2.teamName, sc.p2.baseScore), fullName: val, fullName2: sc.isDoubles ? sc.p2.fullName2 : "", activeThrower: 1, doublesLeadThrower: 1 };
          tryRestoreMatchupSnapshot();
          persistScorerLiveState();
          renderScorer();
        };

        if (picked === "__CUSTOM__") {
          openModal("Új játékos neve", `<div class="form-field"><input type="text" id="sc-custom-p-inp" placeholder="Pl.: Kiss Péter" /></div>`, `
            <button type="button" class="btn-secondary" id="modal-cancel-btn">Mégse</button>
            <button type="button" class="btn-primary" id="sc-custom-p-save">Mentés</button>
          `);
          document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
          document.getElementById("sc-custom-p-save")?.addEventListener("click", () => {
            const val = normName(document.getElementById("sc-custom-p-inp")?.value || "");
            closeModal();
            if (val) applyPlayer(val);
          });
        } else {
          applyPlayer(picked);
        }
      });
    });
  });

  container.querySelectorAll("[data-sc-p2]").forEach(btn => {
    btn.addEventListener("click", () => {
      const pIdx = Number(btn.dataset.scP2);
      if (started) {
        if (sc.isDoubles) {
          if (pIdx === 1) sc.p1 = { ...sc.p1, activeThrower: 2 };
          else sc.p2 = { ...sc.p2, activeThrower: 2 };
          persistScorerLiveState();
          renderScorer();
        }
        return;
      }
      saveCurrentMatchupSnapshot();
      const tName = pIdx === 1 ? sc.p1.teamName : sc.p2.teamName;
      const list = getScorerPlayersForTeam(tName).map(n => ({ value: n, label: n }));
      list.unshift({ value: "__CUSTOM__", label: "➕ Új játékos megadása..." });
      const curVal = pIdx === 1 ? sc.p1.fullName2 : sc.p2.fullName2;

      openScorerCompactPicker("2. játékos választása", list, curVal, picked => {
        const applyP2 = val => {
          if (pIdx === 1) sc.p1 = { ...makeEmptyPlayer(sc.p1.teamName, sc.p1.baseScore), fullName: sc.p1.fullName, fullName2: val, activeThrower: sc.p1.doublesLeadThrower || 1, doublesLeadThrower: sc.p1.doublesLeadThrower || 1 };
          else sc.p2 = { ...makeEmptyPlayer(sc.p2.teamName, sc.p2.baseScore), fullName: sc.p2.fullName, fullName2: val, activeThrower: sc.p2.doublesLeadThrower || 1, doublesLeadThrower: sc.p2.doublesLeadThrower || 1 };
          tryRestoreMatchupSnapshot();
          persistScorerLiveState();
          renderScorer();
        };

        if (picked === "__CUSTOM__") {
          openModal("Új játékos neve", `<div class="form-field"><input type="text" id="sc-custom-p2-inp" placeholder="Pl.: Kiss Péter" /></div>`, `
            <button type="button" class="btn-secondary" id="modal-cancel-btn">Mégse</button>
            <button type="button" class="btn-primary" id="sc-custom-p2-save">Mentés</button>
          `);
          document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
          document.getElementById("sc-custom-p2-save")?.addEventListener("click", () => {
            const val = normName(document.getElementById("sc-custom-p2-inp")?.value || "");
            closeModal();
            if (val) applyP2(val);
          });
        } else {
          applyP2(picked);
        }
      });
    });
  });

  container.querySelectorAll("[data-sc-doubles-lead]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (started) return;
      const pIdx = Number(btn.dataset.scDoublesLead);
      const curP = pIdx === 1 ? sc.p1 : sc.p2;
      const nextLead = curP.doublesLeadThrower === 2 ? 1 : 2;
      if (pIdx === 1) sc.p1 = { ...sc.p1, doublesLeadThrower: nextLead, activeThrower: nextLead };
      else sc.p2 = { ...sc.p2, doublesLeadThrower: nextLead, activeThrower: nextLead };
      persistScorerLiveState();
      renderScorer();
    });
  });

  container.querySelectorAll("[data-sc-base]").forEach(btn => {
    btn.addEventListener("click", () => {
      const pIdx = Number(btn.dataset.scBase);
      const curP = pIdx === 1 ? sc.p1 : sc.p2;
      if (curP.legDartsThrown > 0) return;
      const nextB = curP.baseScore === 501 ? 401 : 501;
      if (pIdx === 1) sc.p1 = { ...sc.p1, baseScore: nextB, currentScore: nextB };
      else sc.p2 = { ...sc.p2, baseScore: nextB, currentScore: nextB };
      persistScorerLiveState();
      renderScorer();
    });
  });

  container.querySelectorAll("[data-sc-starter]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (started) return;
      const pIdx = Number(btn.dataset.scStarter);
      if (pIdx === 2) {
        scorerSwapPlayers();
      }
      sc.matchStarter = 1;
      sc.legStarter = 1;
      sc.activePlayer = 1;
      sc.p1.activeThrower = sc.p1.doublesLeadThrower || 1;
      sc.p2.activeThrower = sc.p2.doublesLeadThrower || 1;
      sc.starterSelected = true;
      persistScorerLiveState();
      renderScorer();
    });
  });

  container.querySelectorAll("[data-sc-edit-legs]").forEach(el => {
    el.addEventListener("click", openScorerManualEditModal);
  });

  container.querySelector("#sc-open-settings")?.addEventListener("click", openScorerSettingsModal);

  container.querySelectorAll("[data-sckey]").forEach(btn => {
    const key = btn.dataset.sckey;
    const shortVal = btn.dataset.scshort;
    let longPressTimer = null;
    let longPressTriggered = false;

    const startLong = () => {
      if (!shortVal) return;
      longPressTriggered = false;
      longPressTimer = setTimeout(() => {
        longPressTriggered = true;
        scorerOnKeyPress(`SHORTCUT_${shortVal}`);
      }, 450);
    };

    const cancelLong = () => {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    };

    btn.addEventListener("pointerdown", startLong);
    btn.addEventListener("pointerup", cancelLong);
    btn.addEventListener("pointerleave", cancelLong);
    btn.addEventListener("click", () => {
      if (longPressTriggered) {
        longPressTriggered = false;
        return;
      }
      scorerOnKeyPress(key);
    });
  });
}

function renderScorer() {
  const out = document.getElementById("scorer-out");
  if (!out) return;

  out.style.maxWidth = "100%";
  out.style.overflowX = "clip";
  out.style.boxSizing = "border-box";

  const started = scorerIsStarted();

  out.innerHTML = `
    <div class="sc-shell neu-card" style="max-width:100%;overflow-x:clip;box-sizing:border-box;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">
      <div class="sc-board-wrap" style="max-width:100%;min-width:0;box-sizing:border-box;">
        <div class="sc-cols" style="max-width:100%;min-width:0;">
          ${renderScorerPlayerColumn(1, sc.p1, started)}
          <div class="sc-center-divider"></div>
          ${renderScorerPlayerColumn(2, sc.p2, started)}
        </div>
        ${!sc.showSuddenDeath ? `
          <button type="button" class="sc-center-gear" id="sc-open-settings" aria-label="Számláló beállítások">⚙</button>
        ` : ""}
        <div id="scorer-overlays"></div>
      </div>
      ${renderScorerKeypadHtml()}
    </div>
  `;

  bindScorerEvents(out);
  renderScorerOverlays();
  if (sc.leagueSlotNum && !scorerLockWatchTimer) {
    scorerStartLockWatch();
  }
}
