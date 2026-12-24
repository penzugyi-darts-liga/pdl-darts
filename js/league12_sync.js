// js/league12_sync.js
// Cloudflare KV névsor/csere szinkronizálás (/lineup), párosításváltás és JSON-összefűzés.

let pdlUiLineupSyncTimerId = null;

async function pdlUiPushLineupToWorker() {
  if (typeof pdlBlockState === "undefined") return;
  if (!pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) return;

  const key = pdlUiGetCurrentMatchContextKey();
  const updatedAt = Date.now();
  pdlUiLastRemoteUpdatedAt[key] = updatedAt;

  try {
    const res = await fetch(`${PDL_UI_CFG.workerUrl}/lineup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key,
        lineups: pdlBlockState.lineups || pdlUiCloneEmptyLineups(),
        lockedPositions: pdlBlockState.lockedPositions || pdlUiCloneEmptyLockedPositions(),
        updatedAt
      })
    });
    const data = await res.json().catch(() => null);
    if (data?.ok && data?.data?.updatedAt) {
      pdlUiLastRemoteUpdatedAt[key] = Number(data.data.updatedAt) || updatedAt;
    }
  } catch {}
}

async function pdlUiPullLineupFromWorker(opts = {}) {
  const { silent = true, rerender = true } = opts;
  if (typeof pdlBlockState === "undefined") return false;
  if (!pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) return false;

  const key = pdlUiGetCurrentMatchContextKey();
  try {
    const res = await fetch(`${PDL_UI_CFG.workerUrl}/lineup?key=${encodeURIComponent(key)}`, {
      method: "GET",
      cache: "no-store"
    });
    if (!res.ok) return false;
    const json = await res.json().catch(() => null);
    if (!json?.ok || !json?.data || !json.data.lineups) return false;
    if (pdlUiGetCurrentMatchContextKey() !== key) return false;

    const remoteUpdatedAt = Number(json.data.updatedAt) || 0;
    const localUpdatedAt = Number(pdlUiLastRemoteUpdatedAt[key]) || 0;
    const localHasNames = pdlUiHasAnyLineupNames(pdlBlockState.lineups);
    const remoteHasNames = pdlUiHasAnyLineupNames(json.data.lineups);
    if (!remoteHasNames) return false;

    const curStr = JSON.stringify({
      lineups: pdlBlockState.lineups || pdlUiCloneEmptyLineups(),
      lockedPositions: pdlBlockState.lockedPositions || pdlUiCloneEmptyLockedPositions()
    });
    const remStr = JSON.stringify({
      lineups: json.data.lineups,
      lockedPositions: json.data.lockedPositions || pdlUiCloneEmptyLockedPositions()
    });

    const shouldApply = (remoteUpdatedAt > localUpdatedAt) || (!localHasNames && remoteHasNames);
    if (!shouldApply || curStr === remStr) {
      if (remoteUpdatedAt > localUpdatedAt) pdlUiLastRemoteUpdatedAt[key] = remoteUpdatedAt;
      return false;
    }

    pdlBlockState.lineups = JSON.parse(JSON.stringify(json.data.lineups));
    pdlBlockState.lockedPositions = json.data.lockedPositions
      ? JSON.parse(JSON.stringify(json.data.lockedPositions))
      : pdlUiCloneEmptyLockedPositions();
    pdlUiLastRemoteUpdatedAt[key] = remoteUpdatedAt || Date.now();

    if (typeof pdlRefreshPendingSlots === "function") pdlRefreshPendingSlots();
    if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
    pdlUiSaveCurrentPairDraft();

    if (!silent) pdlUiState.statusMsg = "Névsor / csere frissítve a másik eszközről.";
    if (rerender) pdlRenderLeague12UI(pdlUiState.containerId);
    return true;
  } catch {
    return false;
  }
}

function pdlUiStopLineupSyncTimer() {
  if (pdlUiLineupSyncTimerId !== null) {
    clearInterval(pdlUiLineupSyncTimerId);
    pdlUiLineupSyncTimerId = null;
  }
}

function pdlUiStartLineupSyncTimer() {
  if (pdlUiLineupSyncTimerId !== null) return;
  pdlUiLineupSyncTimerId = setInterval(() => {
    if (!pdlUiIsUnlocked()) {
      pdlUiStopLineupSyncTimer();
      return;
    }
    const host = document.getElementById(pdlUiState.containerId);
    if (!host || host.offsetParent === null) return;
    if (typeof pdlBlockState !== "undefined" && pdlBlockState.hazaiCsapat && pdlBlockState.vendegCsapat) {
      pdlUiPullLineupFromWorker({ silent: false, rerender: true });
    }
  }, PDL_UI_CFG.lineupSyncIntervalMs);
}

function pdlUiSwitchPairing(nextHazai, nextVendeg) {
  if (typeof pdlBlockState === "undefined") return;
  pdlUiSaveCurrentPairDraft();
  if (typeof pdlOnTeamOrRoundChanged === "function") pdlOnTeamOrRoundChanged(null, null);

  pdlBlockState.hazaiCsapat = nextHazai || "";
  pdlBlockState.vendegCsapat = nextVendeg || "";
  pdlBlockState.activeSlot = 1;
  pdlBlockState.slots = {};
  pdlBlockState.lineups = pdlUiCloneEmptyLineups();
  pdlBlockState.lockedPositions = pdlUiCloneEmptyLockedPositions();

  if (pdlBlockState.hazaiCsapat && pdlBlockState.vendegCsapat) {
    pdlUiRestorePairDraftForCurrentContext();
    pdlUiPullLineupFromWorker({ silent: false, rerender: true });
  }
  if (typeof pdlRefreshPendingSlots === "function") pdlRefreshPendingSlots();
  if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
  if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
}

function pdlUiResetPairingSelection() {
  pdlUiSwitchPairing("", "");
}

async function pdlUiFetchRemoteMergedIfAvailable(metaObj) {
  const h = pdlUiNormTeam(metaObj?.hazai_csapat || pdlBlockState?.hazaiCsapat || "");
  const v = pdlUiNormTeam(metaObj?.vendeg_csapat || pdlBlockState?.vendegCsapat || "");
  const f = String(metaObj?.fordulo || pdlBlockState?.fordulo || "").trim();
  const isPlayoff = (metaObj?.szakasz || pdlBlockState?.szakasz) === "rajatszas" || pdlUiIsPlayoffText(f);
  if (!h || !v) return [];

  const found = [];
  if (typeof cachedContext !== "undefined" && Array.isArray(cachedContext.baseRawMatches)) {
    const existingMatches = cachedContext.baseRawMatches.filter(m => {
      if (pdlUiNormTeam(m.hazai_csapat) !== h || pdlUiNormTeam(m.vendeg_csapat) !== v) return false;
      const mIsPlayoff = pdlUiIsPlayoffText(`${m.tipus || ""} ${m.forduloNev || m.fordulo || ""}`);
      if (isPlayoff !== mIsPlayoff) return false;
      return (!f || String(m.forduloNev || m.fordulo || "").toLowerCase().includes(f.toLowerCase())) &&
        Array.isArray(m.meccsek) &&
        m.meccsek.some(g => pdlUiHasScore(g?.eredmeny));
    });
    for (const m of existingMatches) {
      found.push({
        datum: m.datum || metaObj?.datum || "2027-01-15",
        szakasz: m.tipus?.startsWith("rajatszas") ? "rajatszas" : "alapszakasz",
        ag: m.tipus?.includes("also") ? "also" : (m.tipus?.includes("felso") ? "felso" : null),
        fordulo: m.forduloNev || f,
        hazai_csapat: h,
        vendeg_csapat: v,
        meccsek: m.meccsek.map((g, idx) => ({
          reszmeccs_sorszam: Number(g.reszmeccs_sorszam || g.szam) || (idx + 1),
          hazai: g.hazai || "",
          vendeg: g.vendeg || "",
          eredmeny: g.eredmeny || "0:0",
          h_atlag: Number(g.h_atlag) || 0,
          v_atlag: Number(g.v_atlag) || 0,
          h_max_kiszallo: Number(g.h_max_kiszallo) || 0,
          v_max_kiszallo: Number(g.v_max_kiszallo) || 0
        })),
        statisztikak: Array.isArray(m.statisztikak) ? m.statisztikak : []
      });
    }
  }
  return found;
}

async function pdlUiSendMergedToWorker(mergedObj) {
  const payloadObj = mergedObj && mergedObj.datum ? mergedObj : { ...mergedObj, datum: "2027-01-15" };
  const res = await fetch(PDL_UI_CFG.workerUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ matchData: payloadObj })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function pdlUiRunMergeAndUpload(triggerSlotNum = null, opts = {}) {
  const skipDownload = opts && typeof opts.skipDownload === "boolean" ? opts.skipDownload : true;
  const slotNum = triggerSlotNum ? Number(triggerSlotNum) : null;
  if (slotNum) {
    const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(slotNum) : null;
    if (rec && (rec.status === "completed" || rec.status === "forfeit_missing") && typeof pdlBuildSlotJson === "function") {
      const slotJson = pdlBuildSlotJson(rec);
      if (slotJson && typeof pdlSaveSlotJsonLocally === "function") pdlSaveSlotJsonLocally(slotJson);
    }
    pdlUiState.uploadingSlotNum = slotNum;
    pdlRenderLeague12UI(pdlUiState.containerId);
  }

  const remoteList = await pdlUiFetchRemoteMergedIfAvailable(pdlBlockState);
  const list = pdlUiCollectSavedSlotJsons(remoteList);
  if (!list.length) {
    pdlUiState.uploadingSlotNum = null;
    pdlUiSetStatus("Nincs összefűzhető részmeccs-JSON a gyűjtőben.");
    return;
  }

  const res = typeof pdlMergeSlotJsonList === "function" ? pdlMergeSlotJsonList(list) : null;
  if (!res?.mergedMatch) {
    pdlUiState.uploadingSlotNum = null;
    pdlUiSetStatus("Nem sikerült összefűzni a részmeccseket.");
    return;
  }

  const unregisteredPlayers = pdlUiCollectUnregisteredPlayers(res.mergedMatch, list);
  const unregKeySet = new Set(unregisteredPlayers.map(u => `${String(u.csapat || "").toLowerCase()}|${String(u.nev || "").toLowerCase()}`));
  const annotatedStats = (Array.isArray(res.mergedMatch.statisztikak) ? res.mergedMatch.statisztikak : []).map(stRow => {
    const isUnreg = unregKeySet.has(`${String(stRow?.csapat || "").toLowerCase()}|${String(stRow?.nev || "").toLowerCase()}`);
    return isUnreg ? { ...stRow, nem_nevezett: true } : stRow;
  });

  const mergedWith2027 = {
    ...res.mergedMatch,
    datum: res.mergedMatch.datum || pdlBlockState.datum || "2027-01-15",
    statisztikak: annotatedStats,
    nem_nevezett_jatekosok: unregisteredPlayers,
    figyelmeztetesek: unregisteredPlayers.map(u => u.figyelmeztetes)
  };

  const slotNumsText = (mergedWith2027.meccsek || []).map(g => `#${Number(g.reszmeccs_sorszam) || "?"}`).join(", ");
  const warnSuffix = unregisteredPlayers.length
    ? ` Figyelem: ${unregisteredPlayers.length} nem nevezett játékos (${unregisteredPlayers.map(u => u.nev).join(", ")}) a JSON-ban jelölve.`
    : "";
  const baseMsg = `Összefűzve ${mergedWith2027.reszmeccsek_szama} részmeccs (${slotNumsText}; ${mergedWith2027.papir_vegeredmeny}, ${res.playerCount} fő statisztikával)${skipDownload ? "." : " — JSON letöltve."}${warnSuffix}`;

  pdlUiState.mergedPreview = mergedWith2027;
  try { localStorage.setItem(PDL_UI_CFG.mergedStorageKey, JSON.stringify(mergedWith2027)); } catch {}
  if (typeof applyMergedLeagueMatchToCurrentData === "function") applyMergedLeagueMatchToCurrentData(mergedWith2027);
  pdlUiRefreshLeagueViews();
  pdlUiSetStatus(`${baseMsg} Feltöltés a GitHub Inboxba...`);

  try {
    const workerRes = await pdlUiSendMergedToWorker(mergedWith2027);
    const uploadedNums = (mergedWith2027.meccsek || []).map(g => Number(g.reszmeccs_sorszam)).filter(n => n >= 1 && n <= 12);
    if (slotNum && !uploadedNums.includes(slotNum)) uploadedNums.push(slotNum);
    if (uploadedNums.length) pdlUiMarkSlotsUploaded(uploadedNums, mergedWith2027);
    pdlUiState.uploadingSlotNum = null;
    pdlUiRefreshLeagueViews();
    pdlUiSetStatus(`${baseMsg} GitHub Inbox: OK (${workerRes.savedAs}).`);
  } catch (err) {
    pdlUiState.uploadingSlotNum = null;
    pdlUiRefreshLeagueViews();
    pdlUiSetStatus(`${baseMsg} GitHub Inbox hiba: ${err.message || err}.`);
  }
}
