// js/league12_storage.js
// Helyi tárhely, draftok, manuális lezárások, egyéni névsor és slot-badge kezelés.

const PDL_UI_CFG = Object.freeze({
  defaultContainerId: "pdl-league12-root",
  mergedStorageKey: "pdl_merged_12_latest_v1",
  uploadedSlotsKey: "pdl_uploaded_slot_jsons_v1",
  uploadedSlotBadgesKey: "pdl_uploaded_slot_badges_v1",
  customRosterKey: "pdl_custom_team_players_2027_v1",
  pairDraftsKey: "pdl_league12_pair_drafts_v1",
  manualClosedPairsKey: "pdl_manual_closed_pairs_v1",
  pinSessionKey: "pdl_league12_pin_unlocked_v1",
  clearLocalPin: "1194",
  workerUrl: "https://pdl-inbox-worker.veresszoltan1970.workers.dev",
  selectionHoldMs: 500,
  maxSwapsPerTeamPerMatch: 2,
  idleTimeoutMs: 5 * 60 * 1000,
  lineupSyncIntervalMs: 12000,
  showTestButtons: true,
  showDebugInfo: false
});

const PDL_UI_PICK_CACHE = new Map();
let pdlUiPickSeq = 0;
let pdlUiIdleTimerId = null;
const pdlUiLastRemoteUpdatedAt = {};

function pdlUiNormTeam(t) {
  return typeof normTeam === "function" ? normTeam(t) : String(t || "").trim().toUpperCase();
}

function pdlUiIsPlayoffText(text) {
  return /rájátszás|rajatszas|felsőház|felsohaz|alsóház|alsohaz|\br\s*\d+/i.test(String(text || ""));
}

function pdlUiGetBranchFromText(text) {
  const s = String(text || "").toLowerCase();
  if (/felső|felso/.test(s)) return "felso";
  if (/alsó|also/.test(s)) return "also";
  return "";
}

function pdlUiSavePinSession(unlocked) {
  try {
    if (unlocked) sessionStorage.setItem(PDL_UI_CFG.pinSessionKey, String(Date.now()));
    else sessionStorage.removeItem(PDL_UI_CFG.pinSessionKey);
  } catch {}
}

function pdlUiLoadPinSession() {
  try {
    const raw = sessionStorage.getItem(PDL_UI_CFG.pinSessionKey);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || (Date.now() - ts) > PDL_UI_CFG.idleTimeoutMs) {
      sessionStorage.removeItem(PDL_UI_CFG.pinSessionKey);
      return false;
    }
    if (typeof pdlPinState !== "undefined") pdlPinState.unlocked = true;
    return true;
  } catch {
    return false;
  }
}

function pdlUiLoadManualClosedPairs() {
  try {
    const raw = localStorage.getItem(PDL_UI_CFG.manualClosedPairsKey);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

function pdlUiSaveManualClosedPairs(mapObj) {
  try { localStorage.setItem(PDL_UI_CFG.manualClosedPairsKey, JSON.stringify(mapObj || {})); } catch {}
}

function pdlUiGetPairManualKey(roundLabel, hazaiTeam, vendegTeam) {
  const stRef = typeof pdlBlockState !== "undefined" ? pdlBlockState : {};
  const f = String(roundLabel || stRef.fordulo || "").trim().toLowerCase();
  const isPlayoff = pdlUiIsPlayoffText(f) || stRef.szakasz === "rajatszas";
  const szakasz = isPlayoff ? "rajatszas" : "alapszakasz";
  const branchFromText = pdlUiGetBranchFromText(f);
  const ag = szakasz === "rajatszas" ? (branchFromText || String(stRef.ag || "felso").trim().toLowerCase()) : "";
  return `${szakasz}|${ag}|${f}|${pdlUiNormTeam(hazaiTeam)}|${pdlUiNormTeam(vendegTeam)}`;
}

function pdlUiIsPairManuallyClosed(roundLabel, hazaiTeam, vendegTeam) {
  const key = pdlUiGetPairManualKey(roundLabel, hazaiTeam, vendegTeam);
  return Boolean(pdlUiState.manualClosedPairs && pdlUiState.manualClosedPairs[key]);
}

function pdlUiSetPairManuallyClosed(roundLabel, hazaiTeam, vendegTeam, closed) {
  const key = pdlUiGetPairManualKey(roundLabel, hazaiTeam, vendegTeam);
  const next = { ...(pdlUiState.manualClosedPairs || {}) };
  if (closed) next[key] = true;
  else delete next[key];
  pdlUiState.manualClosedPairs = next;
  pdlUiSaveManualClosedPairs(next);
}

function pdlUiLoadPairDrafts() {
  try {
    const raw = localStorage.getItem(PDL_UI_CFG.pairDraftsKey);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

function pdlUiSavePairDrafts(mapObj) {
  try { localStorage.setItem(PDL_UI_CFG.pairDraftsKey, JSON.stringify(mapObj || {})); } catch {}
}

function pdlUiCloneEmptyLineups() {
  if (typeof pdlCreateEmptyLineups === "function") return pdlCreateEmptyLineups();
  return {
    hazai: { 1: { 1: "", 2: "", 3: "" }, 2: { 1: "", 2: "", 3: "" }, 3: { 1: "", 2: "", 3: "" } },
    vendeg: { 1: { 1: "", 2: "", 3: "" }, 2: { 1: "", 2: "", 3: "" }, 3: { 1: "", 2: "", 3: "" } }
  };
}

function pdlUiCloneEmptyLockedPositions() {
  if (typeof pdlCreateEmptyLockedPositions === "function") return pdlCreateEmptyLockedPositions();
  return { hazai: {}, vendeg: {} };
}

function pdlUiHasAnyLineupNames(lineupsObj) {
  if (!lineupsObj || typeof lineupsObj !== "object") return false;
  for (const side of ["hazai", "vendeg"]) {
    const sideMap = lineupsObj[side] || {};
    for (const b of [1, 2, 3]) {
      const posMap = sideMap[b] || {};
      for (const p of [1, 2, 3]) {
        if (String(posMap[p] || "").trim()) return true;
      }
    }
  }
  return false;
}

function pdlUiHasAnyLineupOrSlotData(stRef) {
  if (!stRef) return false;
  if (pdlUiHasAnyLineupNames(stRef.lineups)) return true;
  if (stRef.slots && typeof stRef.slots === "object") {
    for (let s = 1; s <= 12; s++) {
      const rec = stRef.slots[s];
      if (rec && (rec.status === "completed" || rec.status === "forfeit_missing" || rec.status === "in_progress")) {
        return true;
      }
    }
  }
  return false;
}

function pdlUiSaveCurrentPairDraft() {
  if (typeof pdlBlockState === "undefined") return;
  if (!pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) return;
  if (!pdlUiHasAnyLineupOrSlotData(pdlBlockState)) return;

  const key = pdlUiGetCurrentMatchContextKey();
  const drafts = pdlUiLoadPairDrafts();
  drafts[key] = {
    lineups: JSON.parse(JSON.stringify(pdlBlockState.lineups || pdlUiCloneEmptyLineups())),
    lockedPositions: JSON.parse(JSON.stringify(pdlBlockState.lockedPositions || pdlUiCloneEmptyLockedPositions())),
    slots: JSON.parse(JSON.stringify(pdlBlockState.slots || {})),
    activeSlot: Number(pdlBlockState.activeSlot) || 1,
    updatedAt: pdlUiLastRemoteUpdatedAt[key] || Date.now()
  };
  pdlUiSavePairDrafts(drafts);
}

function pdlUiRestorePairDraftForCurrentContext() {
  if (typeof pdlBlockState === "undefined") return false;
  if (!pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) return false;

  const key = pdlUiGetCurrentMatchContextKey();
  const drafts = pdlUiLoadPairDrafts();
  const saved = drafts[key];
  if (!saved || typeof saved !== "object") return false;

  pdlBlockState.lineups = saved.lineups ? JSON.parse(JSON.stringify(saved.lineups)) : pdlUiCloneEmptyLineups();
  pdlBlockState.lockedPositions = saved.lockedPositions ? JSON.parse(JSON.stringify(saved.lockedPositions)) : pdlUiCloneEmptyLockedPositions();
  pdlBlockState.slots = saved.slots ? JSON.parse(JSON.stringify(saved.slots)) : {};
  pdlBlockState.activeSlot = Number(saved.activeSlot) || 1;
  if (saved.updatedAt) pdlUiLastRemoteUpdatedAt[key] = Number(saved.updatedAt) || 0;
  return true;
}

function pdlUiLoadCustomRosterMap() {
  try {
    const raw = localStorage.getItem(PDL_UI_CFG.customRosterKey);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

function pdlUiSaveCustomRosterMap(mapObj) {
  try { localStorage.setItem(PDL_UI_CFG.customRosterKey, JSON.stringify(mapObj || {})); } catch {}
}

function pdlUiGetTeamCustomPlayers(teamName) {
  const t = pdlUiNormTeam(teamName);
  if (!t) return [];
  const arr = Array.isArray(pdlUiState.customPlayersByTeam?.[t]) ? pdlUiState.customPlayersByTeam[t] : [];
  return arr.filter(x => x && typeof x === "object" && x.nev);
}

function pdlUiAddCustomPlayerToTeam(teamName, playerData) {
  const t = pdlUiNormTeam(teamName);
  const cleanName = String(playerData?.nev || "").trim();
  if (!t || !cleanName) return null;

  const entry = {
    nev: cleanName,
    becenev: String(playerData?.becenev || "").trim() || cleanName.split(/\s+/).slice(-1)[0] || cleanName,
    csapat: t,
    nem: String(playerData?.nem || "").trim() || "Ismeretlen",
    nem_nevezett: true,
    hozzaadva: new Date().toISOString()
  };

  const nextMap = { ...(pdlUiState.customPlayersByTeam || {}) };
  const curList = Array.isArray(nextMap[t]) ? [...nextMap[t]] : [];
  if (!curList.some(item => String(item?.nev || "").trim().toLowerCase() === cleanName.toLowerCase())) {
    curList.push(entry);
    nextMap[t] = curList;
    pdlUiState.customPlayersByTeam = nextMap;
    pdlUiSaveCustomRosterMap(nextMap);
  }

  if (typeof cachedContext !== "undefined" && cachedContext.teamRosterMap instanceof Map) {
    const rosterSet = cachedContext.teamRosterMap.get(t);
    if (rosterSet && typeof rosterSet.add === "function") rosterSet.add(cleanName);
    else cachedContext.teamRosterMap.set(t, new Set([cleanName]));
  }
  return entry;
}

function pdlUiGetRosterForTeam(teamName) {
  const t = pdlUiNormTeam(teamName);
  const baseRoster = typeof pdlGetTeamRoster === "function" ? pdlGetTeamRoster(t) : [];
  const customNames = pdlUiGetTeamCustomPlayers(t).map(x => x.nev);
  const merged = [];
  const seen = new Set();

  for (const name of [...(Array.isArray(baseRoster) ? baseRoster : []), ...customNames]) {
    const n = String(name || "").trim();
    if (!n || n === "???") continue;
    const low = n.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    merged.push(n);
  }
  merged.sort((a, b) => a.localeCompare(b, "hu"));
  merged.push("???");
  return merged;
}

function pdlUiLoadUploadedJsons() {
  try {
    const raw = localStorage.getItem(PDL_UI_CFG.uploadedSlotsKey);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function pdlUiLoadSavedMergedPreview() {
  try {
    const raw = localStorage.getItem(PDL_UI_CFG.mergedStorageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function pdlUiLoadUploadedSlotBadges() {
  try {
    const raw = localStorage.getItem(PDL_UI_CFG.uploadedSlotBadgesKey);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

function pdlUiSaveUploadedSlotBadges(mapObj) {
  try { localStorage.setItem(PDL_UI_CFG.uploadedSlotBadgesKey, JSON.stringify(mapObj || {})); } catch {}
}

function pdlUiGetCurrentMatchContextKey(metaOverride = null) {
  const stRef = typeof pdlBlockState !== "undefined" ? pdlBlockState : {};
  const szakasz = String(metaOverride?.szakasz || stRef.szakasz || "alapszakasz").trim().toLowerCase();
  const ag = szakasz === "rajatszas" ? String(metaOverride?.ag || stRef.ag || "felso").trim().toLowerCase() : "";
  const fordulo = String(metaOverride?.fordulo || stRef.fordulo || "").trim().toLowerCase();
  const hazai = pdlUiNormTeam(metaOverride?.hazai_csapat || stRef.hazaiCsapat || "");
  const vendeg = pdlUiNormTeam(metaOverride?.vendeg_csapat || stRef.vendegCsapat || "");
  return `${szakasz}|${ag}|${fordulo}|${hazai}|${vendeg}`;
}

function pdlUiIsSlotUploaded(slotNum, metaOverride = null) {
  const key = pdlUiGetCurrentMatchContextKey(metaOverride);
  const doneList = pdlUiState.uploadedSlotBadges?.[key];
  return Array.isArray(doneList) && doneList.includes(Number(slotNum));
}

function pdlUiMarkSlotsUploaded(slotNums, metaOverride = null) {
  const key = pdlUiGetCurrentMatchContextKey(metaOverride);
  const prevMap = { ...(pdlUiState.uploadedSlotBadges || {}) };
  const prevSet = new Set((Array.isArray(prevMap[key]) ? prevMap[key] : []).map(Number));
  for (const n of (Array.isArray(slotNums) ? slotNums : [slotNums])) {
    const num = Number(n);
    if (num >= 1 && num <= 12) prevSet.add(num);
  }
  prevMap[key] = Array.from(prevSet).sort((a, b) => a - b);
  pdlUiState.uploadedSlotBadges = prevMap;
  pdlUiSaveUploadedSlotBadges(prevMap);
}

function pdlUiClearAllLocalMatchData() {
  const matchKeys = [
    "pdl_league12_blocks_state_v1",
    "pdl_league12_matchup_archive_v1",
    "pdl_merged_12_latest_v1",
    "pdl_uploaded_slot_jsons_v1",
    "pdl_uploaded_slot_badges_v1",
    "pdl_scorer_live_state_v1",
    "pdl_scorer_saved_matchups_v1",
    PDL_UI_CFG.pairDraftsKey,
    PDL_UI_CFG.manualClosedPairsKey
  ];
  try {
    for (const k of matchKeys) localStorage.removeItem(k);
  } catch {}

  pdlUiState.mergedPreview = null;
  pdlUiState.loadedSlotJsons = [];
  pdlUiState.uploadedSlotBadges = {};
  pdlUiState.manualClosedPairs = {};
  pdlUiState.uploadingSlotNum = null;
  pdlUiState.userPickedRound = false;

  if (typeof pdlBlockState !== "undefined") {
    const openRounds = pdlUiGetAvailableRounds();
    pdlBlockState.fordulo = openRounds[0] || "1. Forduló";
    pdlBlockState.hazaiCsapat = "";
    pdlBlockState.vendegCsapat = "";
    pdlBlockState.activeSlot = 1;
    pdlBlockState.slots = {};
    pdlBlockState.lineups = pdlUiCloneEmptyLineups();
    pdlBlockState.lockedPositions = pdlUiCloneEmptyLockedPositions();
  }
  pdlUiSetStatus("Minden helyi teszt- és meccsadat törölve (a program beállításai megmaradtak).");
}
