// js/league12_blocks.js
// 12 meccses, 3 zárt blokkos (1-4, 5-8, 9-12), pozíciószámos (1., 2., 3.) és cserés logika,
// valamint "???" hiányzó játékos (2:0), PIN-zárolós és JSON-összefűzős funkciókhoz.
// Párosítás-alapú (csapatok + forduló + játékosok) állapottárolással és visszatöltéssel.

const PDL_BLOCKS_CFG = Object.freeze({
  storageKey: "pdl_league12_blocks_state_v1",
  matchupArchiveKey: "pdl_league12_matchup_archive_v1",
  blocks: [
    { id: 1, label: "1. blokk (1–4.)", slots: [1, 2, 3, 4], pairsSlot: 4, canSwap: false },
    { id: 2, label: "2. blokk (5–8.)", slots: [5, 6, 7, 8], pairsSlot: 8, canSwap: true },
    { id: 3, label: "3. blokk (9–12.)", slots: [9, 10, 11, 12], pairsSlot: 12, canSwap: true }
  ]
});

function pdlCreateEmptyLineups() {
  return {
    hazai: {
      1: { 1: "", 2: "", 3: "" },
      2: { 1: "", 2: "", 3: "" },
      3: { 1: "", 2: "", 3: "" }
    },
    vendeg: {
      1: { 1: "", 2: "", 3: "" },
      2: { 1: "", 2: "", 3: "" },
      3: { 1: "", 2: "", 3: "" }
    }
  };
}

function pdlCreateEmptyLockedPositions() {
  return {
    hazai: { 1: false, 2: false, 3: false },
    vendeg: { 1: false, 2: false, 3: false }
  };
}

function pdlReadSavedBlockState() {
  try {
    const raw = localStorage.getItem(PDL_BLOCKS_CFG.storageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function pdlReadMatchupArchive() {
  try {
    const raw = localStorage.getItem(PDL_BLOCKS_CFG.matchupArchiveKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function pdlWriteMatchupArchive(archiveObj) {
  try {
    localStorage.setItem(PDL_BLOCKS_CFG.matchupArchiveKey, JSON.stringify(archiveObj || {}));
  } catch {}
}

function pdlBuildTeamRoundKey(hazaiCsapat, vendegCsapat, fordulo) {
  const ht = typeof normTeam === "function" ? normTeam(hazaiCsapat) : String(hazaiCsapat || "").trim().toUpperCase();
  const vt = typeof normTeam === "function" ? normTeam(vendegCsapat) : String(vendegCsapat || "").trim().toUpperCase();
  const rd = String(fordulo || "").trim().toLowerCase();
  return `${ht}__${vt}__${rd}`;
}

function pdlBuildLineupSignature(lineupsObj, hazaiCsapat, vendegCsapat, fordulo) {
  const baseKey = pdlBuildTeamRoundKey(hazaiCsapat, vendegCsapat, fordulo);
  const l = lineupsObj || pdlCreateEmptyLineups();
  const hPart = [1, 2, 3].map(b => [1, 2, 3].map(p => String(l.hazai?.[b]?.[p] || "").trim().toLowerCase()).join(",")).join(";");
  const vPart = [1, 2, 3].map(b => [1, 2, 3].map(p => String(l.vendeg?.[b]?.[p] || "").trim().toLowerCase()).join(",")).join(";");
  return `${baseKey}__H:${hPart}__V:${vPart}`;
}

function pdlCountDoneSlots(slotsObj) {
  if (!slotsObj || typeof slotsObj !== "object") return 0;
  let doneCount = 0;
  for (let s = 1; s <= 12; s++) {
    const stSlot = slotsObj[s]?.status;
    if (stSlot === "completed" || stSlot === "forfeit_missing") doneCount += 1;
  }
  return doneCount;
}

function pdlSaveCurrentLineupSnapshot() {
  if (!pdlBlockState.hazaiCsapat && !pdlBlockState.vendegCsapat) return;
  const archive = pdlReadMatchupArchive();
  const snapObj = {
    savedAt: Date.now(),
    fordulo: pdlBlockState.fordulo,
    hazaiCsapat: pdlBlockState.hazaiCsapat,
    vendegCsapat: pdlBlockState.vendegCsapat,
    lineups: JSON.parse(JSON.stringify(pdlBlockState.lineups)),
    lockedPositions: JSON.parse(JSON.stringify(pdlBlockState.lockedPositions)),
    slots: JSON.parse(JSON.stringify(pdlBlockState.slots || {}))
  };
  const sig = pdlBuildLineupSignature(pdlBlockState.lineups, pdlBlockState.hazaiCsapat, pdlBlockState.vendegCsapat, pdlBlockState.fordulo);
  const teamRoundKey = pdlBuildTeamRoundKey(pdlBlockState.hazaiCsapat, pdlBlockState.vendegCsapat, pdlBlockState.fordulo);
  if (sig) archive[sig] = snapObj;
  if (teamRoundKey) archive[`TEAMROUND:${teamRoundKey}`] = snapObj;
  pdlWriteMatchupArchive(archive);
}

function pdlRestoreLineupSnapshotIfExists(allowCompletedRestore = false) {
  const archive = pdlReadMatchupArchive();
  const teamRoundKey = `TEAMROUND:${pdlBuildTeamRoundKey(pdlBlockState.hazaiCsapat, pdlBlockState.vendegCsapat, pdlBlockState.fordulo)}`;
  const snap = archive[teamRoundKey];

  if (
    snap &&
    String(snap.fordulo || "").trim().toLowerCase() === String(pdlBlockState.fordulo || "").trim().toLowerCase() &&
    String(snap.hazaiCsapat || "").trim().toLowerCase() === String(pdlBlockState.hazaiCsapat || "").trim().toLowerCase() &&
    String(snap.vendegCsapat || "").trim().toLowerCase() === String(pdlBlockState.vendegCsapat || "").trim().toLowerCase()
  ) {
    if (!allowCompletedRestore && pdlCountDoneSlots(snap.slots) >= 12) {
      return false;
    }
    pdlBlockState.lineups = JSON.parse(JSON.stringify(snap.lineups || pdlCreateEmptyLineups()));
    pdlBlockState.lockedPositions = JSON.parse(JSON.stringify(snap.lockedPositions || pdlCreateEmptyLockedPositions()));
    pdlBlockState.slots = JSON.parse(JSON.stringify(snap.slots || {}));
    return true;
  }
  return false;
}

const _savedBlocks = pdlReadSavedBlockState();

const pdlBlockState = {
  szakasz: _savedBlocks?.szakasz || "alapszakasz",
  ag: _savedBlocks?.ag || "",
  fordulo: _savedBlocks?.fordulo || "1. Forduló",
  datum: _savedBlocks?.datum || new Date().toISOString().slice(0, 10),
  hazaiCsapat: _savedBlocks?.hazaiCsapat || "",
  vendegCsapat: _savedBlocks?.vendegCsapat || "",
  activeSlot: Number(_savedBlocks?.activeSlot) || 1,
  activeBoard: _savedBlocks?.activeBoard || "1-es tábla",
  lineups: _savedBlocks?.lineups || pdlCreateEmptyLineups(),
  lockedPositions: _savedBlocks?.lockedPositions || pdlCreateEmptyLockedPositions(),
  slots: _savedBlocks?.slots || {}
};

function pdlPersistBlockState() {
  try {
    localStorage.setItem(PDL_BLOCKS_CFG.storageKey, JSON.stringify(pdlBlockState));
  } catch {}
  pdlSaveCurrentLineupSnapshot();
}

function pdlClearSideLineup(side) {
  const s = side === "vendeg" ? "vendeg" : "hazai";
  pdlBlockState.lockedPositions[s] = { 1: false, 2: false, 3: false };
  for (const b of [1, 2, 3]) {
    pdlBlockState.lineups[s][b] = { 1: "", 2: "", 3: "" };
  }
}

function pdlResetCurrentMatchupState() {
  pdlClearSideLineup("hazai");
  pdlClearSideLineup("vendeg");
  pdlBlockState.lockedPositions = pdlCreateEmptyLockedPositions();
  pdlBlockState.slots = {};
  pdlBlockState.activeSlot = 1;
  try {
    const archive = pdlReadMatchupArchive();
    const teamRoundKey = `TEAMROUND:${pdlBuildTeamRoundKey(pdlBlockState.hazaiCsapat, pdlBlockState.vendegCsapat, pdlBlockState.fordulo)}`;
    if (archive && teamRoundKey && archive[teamRoundKey]) {
      delete archive[teamRoundKey];
      pdlWriteMatchupArchive(archive);
    }
  } catch {}
  pdlRefreshPendingSlots();
  pdlPersistBlockState();
}

function pdlOnTeamOrRoundChanged(sideOrNull, newTeamVal) {
  if (pdlCountDoneSlots(pdlBlockState.slots) < 12) {
    pdlSaveCurrentLineupSnapshot();
  }

  if (sideOrNull === "hazai") {
    pdlBlockState.hazaiCsapat = String(newTeamVal || "");
    pdlClearSideLineup("hazai");
  } else if (sideOrNull === "vendeg") {
    pdlBlockState.vendegCsapat = String(newTeamVal || "");
    pdlClearSideLineup("vendeg");
  } else if (sideOrNull === null) {
    pdlClearSideLineup("hazai");
    pdlClearSideLineup("vendeg");
  }

  if (!pdlRestoreLineupSnapshotIfExists(false)) {
    pdlBlockState.slots = {};
    pdlBlockState.lockedPositions = pdlCreateEmptyLockedPositions();
    pdlRefreshPendingSlots();
  } else {
    pdlRefreshPendingSlots();
  }
  pdlPersistBlockState();
  if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
}

function pdlIsCurrentTeamMatchupCompleted() {
  if (!pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) return false;
  return pdlCountDoneSlots(pdlBlockState.slots) === 12;
}

function pdlGetBlockForSlot(slotNum) {
  const n = Number(slotNum);
  if (n >= 1 && n <= 4) return 1;
  if (n >= 5 && n <= 8) return 2;
  if (n >= 9 && n <= 12) return 3;
  return 1;
}

function pdlIsMissingPlayer(name) {
  const s = String(name || "").trim();
  return !s || s === "???" || s.toLowerCase() === "hiányzó" || s.toLowerCase() === "hianyzo";
}

function pdlNormalizePlayer(rawName, teamCode) {
  const trimmed = String(rawName || "").trim();
  if (!trimmed) return "";
  if (trimmed === "???" || trimmed.toLowerCase() === "hiányzó" || trimmed.toLowerCase() === "hianyzo") return "???";
  if (typeof cachedContext !== "undefined" && typeof cachedContext.resolver === "function") {
    return cachedContext.resolver(trimmed, teamCode) || (typeof normName === "function" ? normName(trimmed) : trimmed);
  }
  return typeof normName === "function" ? normName(trimmed) : trimmed;
}

function pdlSamePlayerName(a, b) {
  const sa = String(a || "").trim().toLowerCase();
  const sb = String(b || "").trim().toLowerCase();
  if (!sa || !sb || sa === "???" || sb === "???") return false;
  return sa === sb;
}

function pdlGetBlock1AssignedPosition(side, playerName) {
  const s = side === "vendeg" ? "vendeg" : "hazai";
  const b1 = pdlBlockState.lineups?.[s]?.[1] || {};
  for (const p of [1, 2, 3]) {
    if (pdlSamePlayerName(b1[p], playerName)) return p;
  }
  return null;
}

function pdlCanPlacePlayerAt(side, blockNum, posNum, playerName) {
  const s = side === "vendeg" ? "vendeg" : "hazai";
  const b = Number(blockNum);
  const p = Number(posNum);
  const clean = pdlNormalizePlayer(playerName, s === "hazai" ? pdlBlockState.hazaiCsapat : pdlBlockState.vendegCsapat);
  if (!clean || clean === "???") return true;

  const curBlock = pdlBlockState.lineups?.[s]?.[b] || {};
  for (const otherPos of [1, 2, 3]) {
    if (otherPos === p) continue;
    if (pdlSamePlayerName(curBlock[otherPos], clean)) {
      return false;
    }
  }

  if (b > 1) {
    const b1Pos = pdlGetBlock1AssignedPosition(s, clean);
    if (b1Pos !== null && b1Pos !== p) {
      return false;
    }
  }

  return true;
}

function pdlGetTeamRoster(teamCode) {
  const cleanTeam = typeof normTeam === "function" ? normTeam(teamCode) : String(teamCode || "").trim().toUpperCase();
  const options = new Set(["???"]);
  if (typeof cachedContext !== "undefined" && cachedContext.teamRosterMap) {
    const members = cachedContext.teamRosterMap.get(cleanTeam.toLowerCase());
    if (members) {
      for (const m of members) options.add(m);
    }
  }
  return Array.from(options).sort((a, b) => {
    if (a === "???") return 1;
    if (b === "???") return -1;
    return a.localeCompare(b, "hu");
  });
}

function pdlGetAvailablePlayersForSlot(side, blockNum, posNum) {
  const s = side === "vendeg" ? "vendeg" : "hazai";
  const b = Number(blockNum);
  const p = Number(posNum);
  const teamCode = s === "hazai" ? pdlBlockState.hazaiCsapat : pdlBlockState.vendegCsapat;
  const roster = pdlGetTeamRoster(teamCode);
  const curVal = pdlBlockState.lineups?.[s]?.[b]?.[p] || "";

  return roster.filter(name => {
    if (name === "???") return true;
    if (pdlSamePlayerName(name, curVal)) return true;
    return pdlCanPlacePlayerAt(s, b, p, name);
  });
}

function pdlIsPositionLockedAtBlock(side, blockNum, posNum) {
  const s = side === "vendeg" ? "vendeg" : "hazai";
  const b = Number(blockNum);
  const p = Number(posNum);
  if (b === 1) return false;
  if (b === 2) return false;
  if (b === 3) {
    return Boolean(pdlBlockState.lockedPositions?.[s]?.[p]);
  }
  return true;
}

function pdlSetStartingLineup(side, pos1, pos2, pos3) {
  const s = side === "vendeg" ? "vendeg" : "hazai";
  const teamCode = s === "hazai" ? pdlBlockState.hazaiCsapat : pdlBlockState.vendegCsapat;

  const rawList = [
    pdlNormalizePlayer(pos1, teamCode),
    pdlNormalizePlayer(pos2, teamCode),
    pdlNormalizePlayer(pos3, teamCode)
  ];

  const seenInB1 = new Set();
  const deduped = rawList.map(nm => {
    if (!nm || nm === "???") return nm;
    const key = nm.toLowerCase();
    if (seenInB1.has(key)) return "";
    seenInB1.add(key);
    return nm;
  });

  const [p1, p2, p3] = deduped;

  if (!pdlBlockState.lineups) pdlBlockState.lineups = pdlCreateEmptyLineups();
  if (!pdlBlockState.lineups[s]) pdlBlockState.lineups[s] = { 1: { 1: "", 2: "", 3: "" }, 2: { 1: "", 2: "", 3: "" }, 3: { 1: "", 2: "", 3: "" } };

  pdlBlockState.lineups[s][1] = { 1: p1, 2: p2, 3: p3 };

  for (const b of [2, 3]) {
    const prevBlock = pdlBlockState.lineups[s][b] || { 1: "", 2: "", 3: "" };
    const nextB = {
      1: pdlBlockState.lockedPositions?.[s]?.[1] && prevBlock[1] ? prevBlock[1] : p1,
      2: pdlBlockState.lockedPositions?.[s]?.[2] && prevBlock[2] ? prevBlock[2] : p2,
      3: pdlBlockState.lockedPositions?.[s]?.[3] && prevBlock[3] ? prevBlock[3] : p3
    };

    for (const checkPos of [1, 2, 3]) {
      const candidate = nextB[checkPos];
      if (candidate && candidate !== "???") {
        const b1FixedPos = pdlGetBlock1AssignedPosition(s, candidate);
        if (b1FixedPos !== null && b1FixedPos !== checkPos) {
          nextB[checkPos] = pdlBlockState.lineups[s][1][checkPos] || "";
        }
      }
    }

    pdlBlockState.lineups[s][b] = nextB;
  }

  pdlRefreshPendingSlots();
  pdlPersistBlockState();
  if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
}

function pdlSwapPlayerAtBlock(side, blockNum, posNum, newPlayerName) {
  pdlSaveCurrentLineupSnapshot();
  const s = side === "vendeg" ? "vendeg" : "hazai";
  const b = Number(blockNum);
  const p = Number(posNum);
  const blockCfg = PDL_BLOCKS_CFG.blocks.find(x => x.id === b);
  if (!blockCfg || !blockCfg.canSwap) {
    return { ok: false, reason: "Ebben a blokkban nem engedélyezett a csere." };
  }
  if (![1, 2, 3].includes(p)) {
    return { ok: false, reason: "Érvénytelen pozíciószám (1–3)." };
  }
  if (b === 3 && pdlIsPositionLockedAtBlock(s, 3, p)) {
    return { ok: false, reason: "Ez a pozíció már le lett cserélve a 2. blokkban, a 3. blokkban fixen marad." };
  }

  const teamCode = s === "hazai" ? pdlBlockState.hazaiCsapat : pdlBlockState.vendegCsapat;
  const cleanName = pdlNormalizePlayer(newPlayerName, teamCode);

  if (!pdlCanPlacePlayerAt(s, b, p, cleanName)) {
    return { ok: false, reason: "Ez a játékos már szerepel ebben a blokkban vagy más pozícióhoz van kötve." };
  }

  const prevAtBlock = pdlBlockState.lineups[s][b][p];
  const block1Player = pdlBlockState.lineups[s][1][p];

  pdlBlockState.lineups[s][b][p] = cleanName;

  if (b === 2) {
    if (cleanName && cleanName !== block1Player) {
      pdlBlockState.lockedPositions[s][p] = true;
      pdlBlockState.lineups[s][3][p] = cleanName;
    } else {
      pdlBlockState.lockedPositions[s][p] = false;
      if (!pdlBlockState.lineups[s][3][p] || pdlBlockState.lineups[s][3][p] === prevAtBlock) {
        pdlBlockState.lineups[s][3][p] = cleanName;
      }
    }
  } else if (b === 3) {
    for (let nextB = b + 1; nextB <= 3; nextB++) {
      if (!pdlBlockState.lineups[s][nextB][p] || pdlBlockState.lineups[s][nextB][p] === prevAtBlock) {
        pdlBlockState.lineups[s][nextB][p] = cleanName;
      }
    }
  }

  pdlRefreshPendingSlots();
  pdlPersistBlockState();
  if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
  return { ok: true };
}

function pdlBuildSlotMatchup(slotNum) {
  const n = Number(slotNum);
  const blockNum = pdlGetBlockForSlot(n);
  const hPos = pdlBlockState.lineups.hazai[blockNum] || { 1: "???", 2: "???", 3: "???" };
  const vPos = pdlBlockState.lineups.vendeg[blockNum] || { 1: "???", 2: "???", 3: "???" };

  const f = p => pdlNormalizePlayer(p, "") || "???";
  const pairStr = (a, b) => `${f(a)} & ${f(b)}`;

  switch (n) {
    case 1:  return { slot: 1, block: 1, type: "egyes", hPlayers: [f(hPos[1])], vPlayers: [f(vPos[1])], hazai: f(hPos[1]), vendeg: f(vPos[1]) };
    case 2:  return { slot: 2, block: 1, type: "egyes", hPlayers: [f(hPos[2])], vPlayers: [f(vPos[2])], hazai: f(hPos[2]), vendeg: f(vPos[2]) };
    case 3:  return { slot: 3, block: 1, type: "egyes", hPlayers: [f(hPos[3])], vPlayers: [f(vPos[3])], hazai: f(hPos[3]), vendeg: f(vPos[3]) };
    case 4:  return { slot: 4, block: 1, type: "paros", hPlayers: [f(hPos[1]), f(hPos[2])], vPlayers: [f(vPos[1]), f(vPos[2])], hazai: pairStr(hPos[1], hPos[2]), vendeg: pairStr(vPos[1], vPos[2]) };

    case 5:  return { slot: 5, block: 2, type: "egyes", hPlayers: [f(hPos[2])], vPlayers: [f(vPos[3])], hazai: f(hPos[2]), vendeg: f(vPos[3]) };
    case 6:  return { slot: 6, block: 2, type: "egyes", hPlayers: [f(hPos[3])], vPlayers: [f(vPos[2])], hazai: f(hPos[3]), vendeg: f(vPos[2]) };
    case 7:  return { slot: 7, block: 2, type: "egyes", hPlayers: [f(hPos[1])], vPlayers: [f(vPos[1])], hazai: f(hPos[1]), vendeg: f(vPos[1]) };
    case 8:  return { slot: 8, block: 2, type: "paros", hPlayers: [f(hPos[2]), f(hPos[3])], vPlayers: [f(vPos[2]), f(vPos[3])], hazai: pairStr(hPos[2], hPos[3]), vendeg: pairStr(vPos[2], vPos[3]) };

    case 9:  return { slot: 9, block: 3, type: "egyes", hPlayers: [f(hPos[1])], vPlayers: [f(vPos[3])], hazai: f(hPos[1]), vendeg: f(vPos[3]) };
    case 10: return { slot: 10, block: 3, type: "egyes", hPlayers: [f(hPos[3])], vPlayers: [f(vPos[1])], hazai: f(hPos[3]), vendeg: f(vPos[1]) };
    case 11: return { slot: 11, block: 3, type: "egyes", hPlayers: [f(hPos[2])], vPlayers: [f(vPos[2])], hazai: f(hPos[2]), vendeg: f(vPos[2]) };
    case 12: return { slot: 12, block: 3, type: "paros", hPlayers: [f(hPos[1]), f(hPos[3])], vPlayers: [f(vPos[1]), f(vPos[3])], hazai: pairStr(hPos[1], hPos[3]), vendeg: pairStr(vPos[1], vPos[3]) };
    default: return null;
  }
}

function pdlEnsureSlotPlayerStats(slotRec) {
  const hTeam = typeof normTeam === "function" ? normTeam(pdlBlockState.hazaiCsapat) : pdlBlockState.hazaiCsapat;
  const vTeam = typeof normTeam === "function" ? normTeam(pdlBlockState.vendegCsapat) : pdlBlockState.vendegCsapat;
  const participants = [
    ...(slotRec.hPlayers || []).map(nev => ({ nev, csapat: hTeam })),
    ...(slotRec.vPlayers || []).map(nev => ({ nev, csapat: vTeam }))
  ];
  for (const item of participants) {
    if (!item.nev || pdlIsMissingPlayer(item.nev)) continue;
    const key = `${item.csapat}|${item.nev}`.toLowerCase();
    if (!slotRec.playerStats[key]) {
      slotRec.playerStats[key] = {
        nev: item.nev,
        csapat: item.csapat,
        d_170: 0,
        d_140: 0,
        do_100: 0,
        co_70: 0,
        extra_pont: 0
      };
    }
  }
}

function pdlGetSlot(slotNum) {
  const n = Number(slotNum);
  const spec = pdlBuildSlotMatchup(n);
  if (!pdlBlockState.slots[n]) {
    pdlBlockState.slots[n] = {
      slot: n,
      block: spec.block,
      type: spec.type,
      board: pdlBlockState.activeBoard,
      status: "pending",
      hazai: spec.hazai,
      vendeg: spec.vendeg,
      hPlayers: [...spec.hPlayers],
      vPlayers: [...spec.vPlayers],
      eredmeny: "0:0",
      h_atlag: 0,
      v_atlag: 0,
      h_max_kiszallo: 0,
      v_max_kiszallo: 0,
      playerStats: {}
    };
    pdlEnsureSlotPlayerStats(pdlBlockState.slots[n]);
    pdlPersistBlockState();
  }
  return pdlBlockState.slots[n];
}

function pdlRefreshPendingSlots() {
  for (let s = 1; s <= 12; s++) {
    const rec = pdlBlockState.slots[s];
    if (!rec || rec.status === "completed" || rec.status === "forfeit_missing") continue;
    const spec = pdlBuildSlotMatchup(s);
    rec.block = spec.block;
    rec.type = spec.type;
    rec.hazai = spec.hazai;
    rec.vendeg = spec.vendeg;
    rec.hPlayers = [...spec.hPlayers];
    rec.vPlayers = [...spec.vPlayers];
    pdlEnsureSlotPlayerStats(rec);
  }
  pdlPersistBlockState();
}

function pdlAddPlayerExtra(slotNum, playerName, teamCode, kind, delta = 1) {
  if (pdlIsMissingPlayer(playerName)) return;
  const rec = pdlGetSlot(slotNum);
  const cleanName = pdlNormalizePlayer(playerName, teamCode);
  const cleanTeam = typeof normTeam === "function" ? normTeam(teamCode) : String(teamCode || "").trim().toUpperCase();
  const key = `${cleanTeam}|${cleanName}`.toLowerCase();
  if (!rec.playerStats[key]) {
    rec.playerStats[key] = {
      nev: cleanName,
      csapat: cleanTeam,
      d_170: 0,
      d_140: 0,
      do_100: 0,
      co_70: 0,
      extra_pont: 0
    };
  }
  const stObj = rec.playerStats[key];
  const step = Number(delta) || 1;
  if (kind === "d_170") stObj.d_170 = Math.max(0, stObj.d_170 + step);
  if (kind === "d_140") stObj.d_140 = Math.max(0, stObj.d_140 + step);
  if (kind === "do_100") stObj.do_100 = Math.max(0, stObj.do_100 + step);
  if (kind === "co_70") stObj.co_70 = Math.max(0, stObj.co_70 + step);
  stObj.extra_pont = (stObj.d_170 * 2) + (stObj.do_100 * 2) + (stObj.d_140 * 1) + (stObj.co_70 * 1);
  if (rec.status === "pending") rec.status = "in_progress";
  pdlPersistBlockState();
  if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
}

function pdlApplyMissingForfeit(slotNum) {
  const rec = pdlGetSlot(slotNum);
  const hMiss = (rec.hPlayers || []).some(pdlIsMissingPlayer);
  const vMiss = (rec.vPlayers || []).some(pdlIsMissingPlayer);
  if (!hMiss && !vMiss) {
    return { ok: false, reason: "A mérkőzésben nincs '???' hiányzó játékos." };
  }
  let score = "2:0";
  if (hMiss && !vMiss) score = "0:2";
  else if (vMiss && !hMiss) score = "2:0";
  else score = "0:0";

  rec.status = "forfeit_missing";
  rec.eredmeny = score;
  rec.h_atlag = 0;
  rec.v_atlag = 0;
  rec.h_max_kiszallo = 0;
  rec.v_max_kiszallo = 0;
  rec.playerStats = {};
  pdlPersistBlockState();
  if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
  return { ok: true, eredmeny: score };
}
