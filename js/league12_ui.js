// js/league12_ui.js
// Önáló UI-réteg a 12 meccses, 3 zárt blokkos (1-4, 5-8, 9-12), blokkhatári cserés,
// "???" hiányzó játékos (2:0), "+ Új játékos megadása..." + nem nevezett játékos figyelmeztetés,
// kilépéskor és 5 perc inaktivitás után PIN-zárolós, KV névsor- és élő eredmény-szinkronos,
// dupla indítás elleni slot-foglalós és JSON-összefűzős funkciókhoz.
// Visszafelé kompatibilis: nem írja felül a meglévő nézeteket és adatbetöltést.

const PDL_UI_CFG = Object.freeze({
  defaultContainerId: "pdl-league12-root",
  mergedStorageKey: "pdl_merged_12_latest_v1",
  uploadedSlotsKey: "pdl_uploaded_slot_jsons_v1",
  uploadedSlotBadgesKey: "pdl_uploaded_slot_badges_v1",
  customRosterKey: "pdl_custom_team_players_2027_v1",
  pairDraftsKey: "pdl_league12_pair_drafts_v1",
  manualClosedPairsKey: "pdl_manual_closed_pairs_v1",
  pinSessionKey: "pdl_league12_pin_unlocked_v1",
  pinEnabled: false,
  deviceIdKey: "pdl_league12_device_id_v1",
  clearLocalPin: "1194",
  workerUrl: "https://pdl-inbox-worker.veresszoltan1970.workers.dev",
  selectionHoldMs: 500,
  maxSwapsPerTeamPerMatch: 2,
  idleTimeoutMs: 5 * 60 * 1000,
  lineupSyncIntervalMs: 12000,
  showTestButtons: true,
  showDebugInfo: false,
  showTeamFields: false,
  showSavedSlotsSummary: false,
  showActiveSlotExtras: false
});

const PDL_UI_PICK_CACHE = new Map();
let pdlUiPickSeq = 0;
let pdlUiIdleTimerId = null;
let pdlUiLineupSyncTimerId = null;
const pdlUiLastRemoteUpdatedAt = {};
let pdlUiLastLiveSignature = "";
let pdlUiLivePullInFlight = false;

function pdlUiGetDeviceId() {
  try {
    let id = localStorage.getItem(PDL_UI_CFG.deviceIdKey);
    if (!id) {
      id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(PDL_UI_CFG.deviceIdKey, id);
    }
    return id;
  } catch {
    if (!window._pdlFallbackDeviceId) {
      window._pdlFallbackDeviceId = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    }
    return window._pdlFallbackDeviceId;
  }
}

function pdlUiIsSlotLockedByOther(slotNum) {
  const entry = pdlUiState.remoteSlotLocks?.[String(slotNum)];
  if (!entry || !entry.deviceId) return false;
  return String(entry.deviceId) !== pdlUiGetDeviceId();
}

async function pdlUiCheckSlotOwnership(slotNum) {
  if (typeof pdlBlockState === "undefined") return { ok: true, ownedByOther: false };
  if (!pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) return { ok: true, ownedByOther: false };
  const sNum = Number(slotNum);
  if (!Number.isInteger(sNum) || sNum < 1 || sNum > 12) return { ok: true, ownedByOther: false };

  const key = pdlUiGetCurrentMatchContextKey();
  const deviceId = pdlUiGetDeviceId();
  try {
    const res = await fetch(`${PDL_UI_CFG.workerUrl}/slot-lock?key=${encodeURIComponent(key)}`, {
      method: "GET",
      cache: "no-store"
    });
    if (!res.ok) return { ok: false, ownedByOther: false };
    const data = await res.json().catch(() => null);
    if (data?.locks && typeof data.locks === "object") {
      pdlUiState.remoteSlotLocks = data.locks;
    }
    const entry = data?.locks?.[String(sNum)];
    const ownedByOther = Boolean(entry && entry.deviceId && String(entry.deviceId) !== deviceId);
    return { ok: true, ownedByOther, lockedBy: entry?.deviceId || "" };
  } catch {
    return { ok: false, ownedByOther: false };
  }
}

window.pdlUiCheckSlotOwnership = pdlUiCheckSlotOwnership;

async function pdlUiAcquireSlotLock(slotNum, force = false) {
  if (typeof pdlBlockState === "undefined") return { ok: true };
  if (!pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) return { ok: true };

  const key = pdlUiGetCurrentMatchContextKey();
  const deviceId = pdlUiGetDeviceId();
  try {
    const res = await fetch(`${PDL_UI_CFG.workerUrl}/slot-lock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key,
        slot: Number(slotNum),
        deviceId,
        action: "acquire",
        force: Boolean(force)
      })
    });
    const data = await res.json().catch(() => null);
    if (data?.locks && typeof data.locks === "object") {
      pdlUiState.remoteSlotLocks = data.locks;
    }
    if (res.status === 409 || data?.locked) {
      return { ok: false, locked: true, lockedBy: data?.lockedBy || "", locks: data?.locks || {} };
    }
    return { ok: true, locks: data?.locks || {} };
  } catch {
    return { ok: true, offline: true };
  }
}

async function pdlUiReleaseSlotLock(slotNum, force = false) {
  if (typeof pdlBlockState === "undefined") return false;
  if (!pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) return false;
  const sNum = Number(slotNum);
  if (!Number.isInteger(sNum) || sNum < 1 || sNum > 12) return false;

  const key = pdlUiGetCurrentMatchContextKey();
  const deviceId = pdlUiGetDeviceId();
  try {
    const res = await fetch(`${PDL_UI_CFG.workerUrl}/slot-lock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key,
        slot: sNum,
        deviceId,
        action: "release",
        force: Boolean(force)
      })
    });
    const data = await res.json().catch(() => null);
    if (data?.locks && typeof data.locks === "object") {
      pdlUiState.remoteSlotLocks = data.locks;
    } else if (pdlUiState.remoteSlotLocks) {
      delete pdlUiState.remoteSlotLocks[String(sNum)];
    }
    return true;
  } catch {
    return false;
  }
}

window.pdlUiReleaseSlotLock = pdlUiReleaseSlotLock;

function pdlUiOpenTakeoverModal(slotNum, onConfirm) {
  const openFinalConfirm = () => {
    if (typeof openModal === "function") {
      openModal(
        `Biztosan átveszed a #${slotNum}. meccset?`,
        `
          <div style="font-size:0.86rem;line-height:1.45;text-align:left;">
            <div style="margin-bottom:8px;">
              Ha megerősíted az átvételt, a másik tableten <strong>megszakad a számolás</strong>, és ez az eszköz veszi át a #${slotNum}. részmeccset.
            </div>
            <div style="color:#ef5350;font-size:0.82rem;font-weight:700;">
              Valóban át szeretnéd venni?
            </div>
          </div>
        `,
        `
          <button type="button" class="btn-secondary" id="pdl12-takeover2-cancel">Mégse</button>
          <button type="button" id="pdl12-takeover2-ok"
            style="padding:8px 14px;border-radius:8px;border:none;background:#c62828;color:#fff;font-weight:700;cursor:pointer;">
            Igen, átveszem
          </button>
        `
      );

      const modalRoot2 = document.getElementById("modal-box") || document.getElementById("modal-backdrop") || document;
      const cancelBtn2 = modalRoot2.querySelector("#pdl12-takeover2-cancel");
      const okBtn2 = modalRoot2.querySelector("#pdl12-takeover2-ok");

      if (cancelBtn2 && typeof closeModal === "function") {
        cancelBtn2.onclick = ev => {
          ev.preventDefault();
          closeModal();
        };
      }
      if (okBtn2) {
        okBtn2.onclick = ev => {
          ev.preventDefault();
          if (typeof closeModal === "function") closeModal();
          if (typeof onConfirm === "function") onConfirm();
        };
      }
      return;
    }

    if (confirm(`Biztosan átveszed a #${slotNum}. meccset? A másik tableten ezzel megszakad a számolás!`)) {
      if (typeof onConfirm === "function") onConfirm();
    }
  };

  if (typeof openModal === "function") {
    openModal(
      `#${slotNum}. meccs már folyamatban van`,
      `
        <div style="font-size:0.86rem;line-height:1.45;text-align:left;">
          <div style="margin-bottom:8px;">
            Ezt a részmeccset (<strong>#${slotNum}</strong>) már megnyitották egy másik eszközön.
          </div>
          <div style="color:var(--muted,#aaa);font-size:0.82rem;">
            Csak akkor vedd át, ha a másik tablet lefagyott vagy lemerült!
          </div>
        </div>
      `,
      `
        <button type="button" class="btn-secondary" id="pdl12-takeover-cancel">Mégse</button>
        <button type="button" id="pdl12-takeover-ok"
          style="padding:8px 14px;border-radius:8px;border:none;background:#e65100;color:#fff;font-weight:700;cursor:pointer;">
          Átvétel
        </button>
      `
    );

    const modalRoot = document.getElementById("modal-box") || document.getElementById("modal-backdrop") || document;
    const cancelBtn = modalRoot.querySelector("#pdl12-takeover-cancel");
    const okBtn = modalRoot.querySelector("#pdl12-takeover-ok");

    if (cancelBtn && typeof closeModal === "function") {
      cancelBtn.onclick = ev => {
        ev.preventDefault();
        closeModal();
      };
    }

    if (okBtn) {
      okBtn.onclick = ev => {
        ev.preventDefault();
        openFinalConfirm();
      };
    }
    return;
  }

  if (confirm(`A #${slotNum}. meccset már megnyitották egy másik eszközön. Átveszed?`)) {
    openFinalConfirm();
  }
}

function pdlUiSavePinSession(unlocked) {
  try {
    if (unlocked) {
      sessionStorage.setItem(PDL_UI_CFG.pinSessionKey, String(Date.now()));
    } else {
      sessionStorage.removeItem(PDL_UI_CFG.pinSessionKey);
    }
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
    if (typeof pdlPinState !== "undefined") {
      pdlPinState.unlocked = true;
    }
    return true;
  } catch {
    return false;
  }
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
  try {
    localStorage.setItem(PDL_UI_CFG.manualClosedPairsKey, JSON.stringify(mapObj || {}));
  } catch {}
}

function pdlUiGetPairManualKey(roundLabel, hazaiTeam, vendegTeam) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const stRef = typeof pdlBlockState !== "undefined" ? pdlBlockState : {};
  const f = String(roundLabel || stRef.fordulo || "").trim().toLowerCase();
  const isPlayoff = pdlUiIsPlayoffText(f) || stRef.szakasz === "rajatszas";
  const szakasz = isPlayoff ? "rajatszas" : "alapszakasz";
  const branchFromText = pdlUiGetBranchFromText(f);
  const ag = szakasz === "rajatszas"
    ? (branchFromText || String(stRef.ag || "felso").trim().toLowerCase())
    : "";
  return `${szakasz}|${ag}|${f}|${normT(hazaiTeam)}|${normT(vendegTeam)}`;
}

function pdlUiIsPairManuallyClosed(roundLabel, hazaiTeam, vendegTeam) {
  const key = pdlUiGetPairManualKey(roundLabel, hazaiTeam, vendegTeam);
  return Boolean(pdlUiState.manualClosedPairs && pdlUiState.manualClosedPairs[key]);
}

function pdlUiSetPairManuallyClosed(roundLabel, hazaiTeam, vendegTeam, closed) {
  const key = pdlUiGetPairManualKey(roundLabel, hazaiTeam, vendegTeam);
  const next = { ...(pdlUiState.manualClosedPairs || {}) };
  if (closed) {
    next[key] = true;
  } else {
    delete next[key];
  }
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
  try {
    localStorage.setItem(PDL_UI_CFG.pairDraftsKey, JSON.stringify(mapObj || {}));
  } catch {}
}

function pdlUiCloneEmptyLineups() {
  if (typeof pdlCreateEmptyLineups === "function") {
    return pdlCreateEmptyLineups();
  }
  return {
    hazai: { 1: { 1: "", 2: "", 3: "" }, 2: { 1: "", 2: "", 3: "" }, 3: { 1: "", 2: "", 3: "" } },
    vendeg: { 1: { 1: "", 2: "", 3: "" }, 2: { 1: "", 2: "", 3: "" }, 3: { 1: "", 2: "", 3: "" } }
  };
}

function pdlUiCloneEmptyLockedPositions() {
  if (typeof pdlCreateEmptyLockedPositions === "function") {
    return pdlCreateEmptyLockedPositions();
  }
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

  pdlBlockState.lineups = saved.lineups
    ? JSON.parse(JSON.stringify(saved.lineups))
    : pdlUiCloneEmptyLineups();
  pdlBlockState.lockedPositions = saved.lockedPositions
    ? JSON.parse(JSON.stringify(saved.lockedPositions))
    : pdlUiCloneEmptyLockedPositions();
  pdlBlockState.slots = saved.slots
    ? JSON.parse(JSON.stringify(saved.slots))
    : {};
  pdlBlockState.activeSlot = Number(saved.activeSlot) || 1;
  if (saved.updatedAt) {
    pdlUiLastRemoteUpdatedAt[key] = Number(saved.updatedAt) || 0;
  }
  return true;
}

// =========================================================================
// CLOUDFLARE KV NÉVSOR, CSERE ÉS ÉLŐ EREDMÉNY SZINKRONIZÁLÁS (/lineup + /live)
// =========================================================================

function pdlUiGetLiveSeason() {
  if (typeof st !== "undefined" && st?.season) {
    const clean = String(st.season).replace(/[^0-9]/g, "");
    if (clean) return clean;
  }
  const dateStr = String(typeof pdlBlockState !== "undefined" ? (pdlBlockState.datum || "") : "");
  const m = dateStr.match(/\b(20\d{2})\b/);
  return m ? m[1] : "2027";
}

function pdlUiBuildLiveSignature(matches) {
  if (!Array.isArray(matches) || !matches.length) return "[]";
  const norm = matches.map(m => ({
    d: String(m?.datum || ""),
    sz: String(m?.szakasz || m?.tipus || ""),
    ag: String(m?.ag || ""),
    f: String(m?.forduloNev || m?.fordulo || ""),
    h: String(m?.hazai_csapat || ""),
    v: String(m?.vendeg_csapat || ""),
    p: String(m?.papir_vegeredmeny || ""),
    m: (Array.isArray(m?.meccsek) ? m.meccsek : []).map(g => [
      Number(g?.reszmeccs_sorszam || g?.szam) || 0,
      String(g?.hazai || ""),
      String(g?.vendeg || ""),
      String(g?.eredmeny || ""),
      Number(g?.h_atlag) || 0,
      Number(g?.v_atlag) || 0
    ])
  })).sort((a, b) =>
    `${a.sz}|${a.ag}|${a.f}|${a.h}|${a.v}`.localeCompare(`${b.sz}|${b.ag}|${b.f}|${b.h}|${b.v}`)
  );
  return JSON.stringify(norm);
}

async function pdlUiPullLiveMatchesFromWorker(opts = {}) {
  const { silent = true, rerender = true, force = false } = opts;
  if (pdlUiLivePullInFlight && !force) return false;
  pdlUiLivePullInFlight = true;

  try {
    const season = pdlUiGetLiveSeason();
    const res = await fetch(
      `${PDL_UI_CFG.workerUrl}/live?season=${encodeURIComponent(season)}&t=${Date.now()}`,
      { method: "GET", cache: "no-store" }
    );
    if (!res.ok) return false;
    const json = await res.json().catch(() => null);
    if (!json?.ok || !Array.isArray(json.matches)) return false;

    const liveMatches = json.matches.filter(m => m && typeof m === "object");
    const sig = pdlUiBuildLiveSignature(liveMatches);
    const sigChanged = sig !== pdlUiLastLiveSignature;

    let changed = false;

    if (sigChanged) {
      pdlUiLastLiveSignature = sig;
      for (const m of liveMatches) {
        if (typeof applyMergedLeagueMatchToCurrentData === "function") {
          applyMergedLeagueMatchToCurrentData(m);
          changed = true;
        } else if (
          typeof mergeIncomingMatchIntoArray === "function" &&
          typeof cachedContext !== "undefined" &&
          Array.isArray(cachedContext.baseRawMatches)
        ) {
          mergeIncomingMatchIntoArray(cachedContext.baseRawMatches, m);
          changed = true;
        }
      }
      if (changed) {
        pdlUiRefreshLeagueViews();
      }
    }

    const directSlotsChanged = pdlUiSyncMatchListIntoCurrentSlots(liveMatches);
    const cachedSlotsChanged = pdlUiSyncExistingMatchesIntoSlots();
    if (directSlotsChanged || cachedSlotsChanged) {
      changed = true;
    }

    if (changed && !silent) {
      pdlUiState.statusMsg = "Élő eredmények frissítve a szerverről.";
    }
    if (changed && rerender) {
      pdlRenderLeague12UI(pdlUiState.containerId);
    }
    return changed;
  } catch {
    return false;
  } finally {
    pdlUiLivePullInFlight = false;
  }
}

window.pdlUiPullLiveMatchesFromWorker = pdlUiPullLiveMatchesFromWorker;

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
    if (!json?.ok) return false;

    if (pdlUiGetCurrentMatchContextKey() !== key) return false;

    let locksChanged = false;
    if (json.locks && typeof json.locks === "object") {
      const prevLocksStr = JSON.stringify(pdlUiState.remoteSlotLocks || {});
      const nextLocksStr = JSON.stringify(json.locks);
      if (prevLocksStr !== nextLocksStr) {
        pdlUiState.remoteSlotLocks = json.locks;
        locksChanged = true;
      }
    }

    if (!json?.data || !json.data.lineups) {
      if (locksChanged && rerender) {
        pdlRenderLeague12UI(pdlUiState.containerId);
      }
      return locksChanged;
    }

    const remoteUpdatedAt = Number(json.data.updatedAt) || 0;
    const localUpdatedAt = Number(pdlUiLastRemoteUpdatedAt[key]) || 0;
    const localHasNames = pdlUiHasAnyLineupNames(pdlBlockState.lineups);
    const remoteHasNames = pdlUiHasAnyLineupNames(json.data.lineups);

    if (!remoteHasNames) {
      if (locksChanged && rerender) {
        pdlRenderLeague12UI(pdlUiState.containerId);
      }
      return locksChanged;
    }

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
      if (remoteUpdatedAt > localUpdatedAt) {
        pdlUiLastRemoteUpdatedAt[key] = remoteUpdatedAt;
      }
      if (locksChanged && rerender) {
        pdlRenderLeague12UI(pdlUiState.containerId);
      }
      return locksChanged;
    }

    pdlBlockState.lineups = JSON.parse(JSON.stringify(json.data.lineups));
    pdlBlockState.lockedPositions = json.data.lockedPositions
      ? JSON.parse(JSON.stringify(json.data.lockedPositions))
      : pdlUiCloneEmptyLockedPositions();
    pdlUiLastRemoteUpdatedAt[key] = remoteUpdatedAt || Date.now();

    if (typeof pdlRefreshPendingSlots === "function") {
      pdlRefreshPendingSlots();
    }
    if (typeof pdlPersistBlockState === "function") {
      pdlPersistBlockState();
    }
    pdlUiSaveCurrentPairDraft();

    if (!silent) {
      pdlUiState.statusMsg = "Névsor / csere frissítve a másik eszközről.";
    }
    if (rerender) {
      pdlRenderLeague12UI(pdlUiState.containerId);
    }
    return true;
  } catch {
    return false;
  }
}

async function pdlUiSyncFromWorker(opts = {}) {
  const { silent = true, rerender = true, forceLive = false } = opts;
  const hasPairing = typeof pdlBlockState !== "undefined" &&
    Boolean(pdlBlockState.hazaiCsapat && pdlBlockState.vendegCsapat);

  const [lineupChanged, liveChanged] = await Promise.all([
    hasPairing
      ? pdlUiPullLineupFromWorker({ silent, rerender: false })
      : Promise.resolve(false),
    pdlUiPullLiveMatchesFromWorker({ silent, rerender: false, force: forceLive })
  ]);

  const anyChanged = Boolean(lineupChanged || liveChanged);
  if (anyChanged && rerender) {
    pdlRenderLeague12UI(pdlUiState.containerId);
  }
  return anyChanged;
}

window.pdlUiSyncFromWorker = pdlUiSyncFromWorker;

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
    pdlUiSyncFromWorker({ silent: false, rerender: true });
  }, PDL_UI_CFG.lineupSyncIntervalMs);
}

function pdlUiSwitchPairing(nextHazai, nextVendeg) {
  if (typeof pdlBlockState === "undefined") return;

  pdlUiSaveCurrentPairDraft();

  if (typeof pdlOnTeamOrRoundChanged === "function") {
    pdlOnTeamOrRoundChanged(null, null);
  }

  pdlBlockState.hazaiCsapat = nextHazai || "";
  pdlBlockState.vendegCsapat = nextVendeg || "";
  pdlBlockState.activeSlot = 1;
  pdlBlockState.slots = {};
  pdlBlockState.lineups = pdlUiCloneEmptyLineups();
  pdlBlockState.lockedPositions = pdlUiCloneEmptyLockedPositions();
  pdlUiState.remoteSlotLocks = {};
  pdlUiState.lastAutoBlockSig = "";

  if (pdlBlockState.hazaiCsapat && pdlBlockState.vendegCsapat) {
    pdlUiRestorePairDraftForCurrentContext();
    pdlUiSyncFromWorker({ silent: false, rerender: true, forceLive: true });
  }

  if (typeof pdlRefreshPendingSlots === "function") {
    pdlRefreshPendingSlots();
  }
  if (typeof pdlPersistBlockState === "function") {
    pdlPersistBlockState();
  }
  if (typeof pdlTouchActivity === "function") {
    pdlTouchActivity(pdlBlockState);
  }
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
  try {
    localStorage.setItem(PDL_UI_CFG.customRosterKey, JSON.stringify(mapObj || {}));
  } catch {}
}

function pdlUiGetTeamCustomPlayers(teamName) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const t = normT(teamName);
  if (!t) return [];
  const mapObj = pdlUiState.customPlayersByTeam || {};
  const arr = Array.isArray(mapObj[t]) ? mapObj[t] : [];
  return arr.filter(x => x && typeof x === "object" && x.nev);
}

function pdlUiAddCustomPlayerToTeam(teamName, playerData) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const t = normT(teamName);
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
  const exists = curList.some(item => String(item?.nev || "").trim().toLowerCase() === cleanName.toLowerCase());
  if (!exists) {
    curList.push(entry);
    nextMap[t] = curList;
    pdlUiState.customPlayersByTeam = nextMap;
    pdlUiSaveCustomRosterMap(nextMap);
  }

  if (typeof cachedContext !== "undefined" && cachedContext.teamRosterMap instanceof Map) {
    const rosterSet = cachedContext.teamRosterMap.get(t);
    if (rosterSet && typeof rosterSet.add === "function") {
      rosterSet.add(cleanName);
    } else {
      cachedContext.teamRosterMap.set(t, new Set([cleanName]));
    }
  }

  return entry;
}

function pdlUiGetRosterForTeam(teamName) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const t = normT(teamName);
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

function pdlUiGetSubstitutedOutPlayers(side, currentBlock) {
  const outSet = new Set();
  const sideLineups = pdlBlockState?.lineups?.[side] || {};

  for (let b = 1; b < currentBlock; b++) {
    const prevMap = sideLineups[b] || {};
    const nextMap = sideLineups[b + 1] || {};
    for (const pos of [1, 2, 3]) {
      const prevName = String(prevMap[pos] || "").trim().toLowerCase();
      const nextName = String(nextMap[pos] || "").trim().toLowerCase();
      if (prevName && prevName !== "???" && nextName && nextName !== prevName) {
        outSet.add(prevName);
      }
    }
  }

  if (Array.isArray(pdlBlockState?.swaps)) {
    for (const sw of pdlBlockState.swaps) {
      if (!sw || sw.side !== side) continue;
      const outName = String(sw.outPlayer || sw.oldPlayer || sw.from || "").trim().toLowerCase();
      if (outName && outName !== "???") {
        outSet.add(outName);
      }
    }
  }

  return outSet;
}

function pdlUiCollectUnregisteredPlayers(mergedObj, slotList = []) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const hTeam = normT(mergedObj?.hazai_csapat || pdlBlockState?.hazaiCsapat || "");
  const vTeam = normT(mergedObj?.vendeg_csapat || pdlBlockState?.vendegCsapat || "");

  const officialSet = new Set();
  for (const teamKey of [hTeam, vTeam]) {
    if (!teamKey) continue;
    const baseList = typeof pdlGetTeamRoster === "function" ? pdlGetTeamRoster(teamKey) : [];
    for (const p of (Array.isArray(baseList) ? baseList : [])) {
      const clean = String(p || "").trim().toLowerCase();
      if (clean && clean !== "???") officialSet.add(`${teamKey}|${clean}`);
    }
  }

  const customEntries = [
    ...pdlUiGetTeamCustomPlayers(hTeam),
    ...pdlUiGetTeamCustomPlayers(vTeam)
  ];
  const customByKey = new Map();
  for (const c of customEntries) {
    customByKey.set(`${normT(c.csapat)}|${String(c.nev || "").trim().toLowerCase()}`, c);
  }

  const foundMap = new Map();
  const addCandidate = (rawName, rawTeam, slotNum) => {
    const pName = String(rawName || "").trim();
    if (!pName || pName === "???") return;
    const pTeam = normT(rawTeam) || hTeam || vTeam || "";
    const key = `${pTeam}|${pName.toLowerCase()}`;
    if (officialSet.has(key)) return;

    const customMeta = customByKey.get(key) || {};
    const existing = foundMap.get(key) || {
      nev: pName,
      becenev: customMeta.becenev || pName.split(/\s+/).slice(-1)[0] || pName,
      csapat: pTeam,
      nem: customMeta.nem || "Ismeretlen",
      nem_nevezett: true,
      reszmeccsek: [],
      figyelmeztetes: `Figyelem: ${pName} még nem szerepelt a hivatalos névsorban (${pTeam || "ismeretlen csapat"}), felvétele a 2027/jatekosok.json listába ellenőrizendő.`
    };
    const sNum = Number(slotNum) || 0;
    if (sNum >= 1 && sNum <= 12 && !existing.reszmeccsek.includes(sNum)) {
      existing.reszmeccsek.push(sNum);
      existing.reszmeccsek.sort((a, b) => a - b);
    }
    foundMap.set(key, existing);
  };

  for (const g of (Array.isArray(mergedObj?.meccsek) ? mergedObj.meccsek : [])) {
    const sNum = Number(g?.reszmeccs_sorszam) || 0;
    for (const hName of String(g?.hazai || "").split("&").map(x => x.trim()).filter(Boolean)) {
      addCandidate(hName, hTeam, sNum);
    }
    for (const vName of String(g?.vendeg || "").split("&").map(x => x.trim()).filter(Boolean)) {
      addCandidate(vName, vTeam, sNum);
    }
  }

  for (const stRow of (Array.isArray(mergedObj?.statisztikak) ? mergedObj.statisztikak : [])) {
    addCandidate(stRow?.nev, stRow?.csapat, 0);
  }

  for (const sl of (Array.isArray(slotList) ? slotList : [])) {
    const sNum = Number(sl?.reszmeccs_sorszam) || 0;
    for (const pName of (sl?.h_jatekosok || [])) addCandidate(pName, sl?.hazai_csapat || hTeam, sNum);
    for (const pName of (sl?.v_jatekosok || [])) addCandidate(pName, sl?.vendeg_csapat || vTeam, sNum);
  }

  return Array.from(foundMap.values());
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
  try {
    localStorage.setItem(PDL_UI_CFG.uploadedSlotBadgesKey, JSON.stringify(mapObj || {}));
  } catch {}
}

function pdlUiGetCurrentMatchContextKey(metaOverride = null) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const stRef = typeof pdlBlockState !== "undefined" ? pdlBlockState : {};
  const szakasz = String(metaOverride?.szakasz || stRef.szakasz || "alapszakasz").trim().toLowerCase();
  const ag = szakasz === "rajatszas" ? String(metaOverride?.ag || stRef.ag || "felso").trim().toLowerCase() : "";
  const fordulo = String(metaOverride?.fordulo || stRef.fordulo || "").trim().toLowerCase();
  const hazai = normT(metaOverride?.hazai_csapat || stRef.hazaiCsapat || "");
  const vendeg = normT(metaOverride?.vendeg_csapat || stRef.vendegCsapat || "");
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

function pdlUiCountTeamSwaps(side) {
  const stRef = typeof pdlBlockState !== "undefined" ? pdlBlockState : null;
  if (!stRef || !stRef.lineups || !stRef.lineups[side]) return 0;

  if (Array.isArray(stRef.swaps) && stRef.swaps.length) {
    return stRef.swaps.filter(s => s && s.side === side).length;
  }

  const base1 = stRef.lineups[side][1] || {};
  let swapCount = 0;

  for (const bNum of [2, 3]) {
    const bMap = stRef.lineups[side][bNum] || {};
    for (const pos of [1, 2, 3]) {
      const baseVal = String(base1[pos] || "").trim();
      const curVal = String(bMap[pos] || "").trim();
      if (bNum === 2) {
        if (curVal && baseVal && curVal !== baseVal) swapCount += 1;
      } else if (bNum === 3) {
        const b2Val = String((stRef.lineups[side][2] || {})[pos] || "").trim();
        const refVal = b2Val || baseVal;
        if (curVal && refVal && curVal !== refVal) swapCount += 1;
      }
    }
  }

  return swapCount;
}

function pdlUiCanSwapInSlot(side, blockNum, pos, curVal) {
  if (blockNum <= 1) return true;
  const swapCount = pdlUiCountTeamSwaps(side);
  const baseVal = String((pdlBlockState?.lineups?.[side]?.[1] || {})[pos] || "").trim();
  const isModifyingExistingSwap = Boolean(curVal && baseVal && String(curVal).trim() !== baseVal);
  if (swapCount >= PDL_UI_CFG.maxSwapsPerTeamPerMatch && !isModifyingExistingSwap) {
    return false;
  }
  return true;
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
    for (const k of matchKeys) {
      localStorage.removeItem(k);
    }
  } catch {}

  pdlUiState.mergedPreview = null;
  pdlUiState.loadedSlotJsons = [];
  pdlUiState.uploadedSlotBadges = {};
  pdlUiState.manualClosedPairs = {};
  pdlUiState.remoteSlotLocks = {};
  pdlUiState.uploadingSlotNum = null;
  pdlUiState.userPickedRound = false;
  pdlUiLastLiveSignature = "";

  if (typeof pdlBlockState !== "undefined") {
    const openRounds = pdlUiGetAvailableRounds();
    pdlBlockState.fordulo = openRounds[0] || "";
    pdlBlockState.hazaiCsapat = "";
    pdlBlockState.vendegCsapat = "";
    pdlBlockState.activeSlot = 1;
    pdlBlockState.slots = {};
    pdlBlockState.lineups = pdlUiCloneEmptyLineups();
    pdlBlockState.lockedPositions = pdlUiCloneEmptyLockedPositions();
  }

  pdlUiSetStatus("Minden helyi teszt- és meccsadat törölve (a program beállításai megmaradtak).");
}

function pdlUiOpenPinModal({ title, description, confirmLabel, confirmColor, onConfirm }) {
  const fieldName = `pdl12_ephemeral_pin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  const executeConfirm = () => {
    if (typeof onConfirm === "function") onConfirm();
  };

  if (typeof openModal === "function") {
    openModal(
      title,
      `
        <div style="display:flex;flex-direction:column;gap:8px;text-align:left;">
          <div style="font-size:0.84rem;color:var(--muted,#aaa);line-height:1.4;">
            ${pdlUiEsc(description)}
          </div>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;">
            <input id="pdl12-pin-modal-input" name="${fieldName}" type="text" inputmode="numeric" maxlength="8"
              autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
              data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other"
              placeholder="••••"
              style="padding:8px 10px;border-radius:8px;border:1px solid var(--border,#666);background:var(--surface-elevated,#262626);color:var(--text,#fff);letter-spacing:0.16em;font-weight:700;" />
          </label>
          <div id="pdl12-pin-modal-err" style="display:none;color:#ef5350;font-size:0.8rem;font-weight:700;">
            Hibás PIN-kód!
          </div>
        </div>
      `,
      `
        <button type="button" class="btn-secondary" id="pdl12-pin-modal-cancel">Mégse</button>
        <button type="button" id="pdl12-pin-modal-ok"
          style="padding:8px 14px;border-radius:8px;border:none;background:${confirmColor || "#c62828"};color:#fff;font-weight:700;cursor:pointer;">
          ${pdlUiEsc(confirmLabel || "Tovább")}
        </button>
      `
    );

    const modalRoot = document.getElementById("modal-box") || document.getElementById("modal-backdrop") || document;
    const pinInp = modalRoot.querySelector("#pdl12-pin-modal-input");
    const errEl = modalRoot.querySelector("#pdl12-pin-modal-err");
    const cancelBtn = modalRoot.querySelector("#pdl12-pin-modal-cancel");
    const okBtn = modalRoot.querySelector("#pdl12-pin-modal-ok");

    if (pinInp) {
      pinInp.value = "";
      setTimeout(() => pinInp.focus(), 50);
    }

    if (cancelBtn && typeof closeModal === "function") {
      cancelBtn.onclick = ev => {
        ev.preventDefault();
        if (pinInp) pinInp.value = "";
        closeModal();
      };
    }

    const submitPin = () => {
      const val = String(pinInp?.value || "").trim();
      if (val !== PDL_UI_CFG.clearLocalPin) {
        if (errEl) errEl.style.display = "block";
        pinInp?.focus();
        pinInp?.select();
        return;
      }
      if (pinInp) pinInp.value = "";
      if (typeof closeModal === "function") closeModal();
      executeConfirm();
    };

    if (okBtn) {
      okBtn.onclick = ev => {
        ev.preventDefault();
        submitPin();
      };
    }

    pinInp?.addEventListener("keydown", ev => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        submitPin();
      }
    });
    return;
  }

  const attempt = prompt(`${description} (PIN):`);
  if (attempt === null) return;
  if (String(attempt).trim() !== PDL_UI_CFG.clearLocalPin) {
    alert("Hibás PIN-kód!");
    return;
  }
  executeConfirm();
}

function pdlUiOpenManualClosePinModal() {
  if (!pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) return;
  const h = pdlBlockState.hazaiCsapat;
  const v = pdlBlockState.vendegCsapat;
  const f = pdlBlockState.fordulo;

  pdlUiOpenPinModal({
    title: "Meccslapos lezárás megerősítése",
    description: `A(z) ${h} vs ${v} (${f}) párosítás lezárásához add meg a PIN-kódot.`,
    confirmLabel: "Lezárás",
    confirmColor: "#1565c0",
    onConfirm: () => {
      pdlUiSetPairManuallyClosed(f, h, v, true);
      pdlUiSwitchPairing("", "");
      pdlUiSetStatus("A párosítás meccslapból feltöltöttként lezárva — tovább lehet lépni a következő meccsre.");
    }
  });
}

function pdlUiOpenClearLocalPinModal() {
  pdlUiOpenPinModal({
    title: "Helyi adatok törlése",
    description: "A mentett részmeccsek gyűjtőjének és a helyi adatoknak a törléséhez add meg a PIN-kódot.",
    confirmLabel: "Törlés",
    confirmColor: "#c62828",
    onConfirm: () => {
      if (!confirm("Biztosan törlöd az összes helyben tárolt régi meccset és tesztadatot erről az eszközről?")) {
        return;
      }
      pdlUiClearAllLocalMatchData();
    }
  });
}

function pdlUiResetPairingSelection() {
  pdlUiSwitchPairing("", "");
}

const pdlUiState = {
  containerId: PDL_UI_CFG.defaultContainerId,
  sessionUnlocked: !PDL_UI_CFG.pinEnabled || pdlUiLoadPinSession(),
  userPickedRound: false,
  pinInput: "",
  pinError: "",
  statusMsg: "",
  uploadingSlotNum: null,
  remoteSlotLocks: {},
  mergedPreview: pdlUiLoadSavedMergedPreview(),
  loadedSlotJsons: pdlUiLoadUploadedJsons(),
  uploadedSlotBadges: pdlUiLoadUploadedSlotBadges(),
  manualClosedPairs: pdlUiLoadManualClosedPairs(),
  customPlayersByTeam: pdlUiLoadCustomRosterMap(),
  openBlocks: { 1: true, 2: false, 3: false },
  lastAutoBlockSig: "",
  scorerBridge: null,
  _bound: false
};

window.pdlRegisterScorerBridge = function pdlRegisterScorerBridge(bridgeObj) {
  pdlUiState.scorerBridge = bridgeObj && typeof bridgeObj === "object" ? bridgeObj : null;
};

function pdlUiEsc(val) {
  if (typeof esc === "function") return esc(val);
  return String(val || "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function pdlUiIsUnlocked() {
  if (!PDL_UI_CFG.pinEnabled) return true;
  if (!pdlUiState.sessionUnlocked) return false;
  if (typeof pdlPinState !== "undefined" && !pdlPinState.unlocked) {
    pdlPinState.unlocked = true;
  }
  return true;
}

function pdlUiClearIdleTimer() {
  if (pdlUiIdleTimerId !== null) {
    clearTimeout(pdlUiIdleTimerId);
    pdlUiIdleTimerId = null;
  }
}

function pdlUiResetIdleTimer() {
  pdlUiClearIdleTimer();
  if (!PDL_UI_CFG.pinEnabled) return;
  if (!pdlUiIsUnlocked()) return;
  pdlUiSavePinSession(true);
  pdlUiIdleTimerId = setTimeout(() => {
    pdlUiIdleTimerId = null;
    pdlUiLockOnLeave();
    const host = document.getElementById(pdlUiState.containerId);
    if (host && host.offsetParent !== null) {
      pdlRenderLeague12UI(pdlUiState.containerId);
    }
  }, PDL_UI_CFG.idleTimeoutMs);
}

function pdlUiLockOnLeave() {
  pdlUiClearIdleTimer();
  pdlUiStopLineupSyncTimer();
  if (!PDL_UI_CFG.pinEnabled) return;
  pdlUiSavePinSession(false);
  pdlUiState.sessionUnlocked = false;
  pdlUiState.userPickedRound = false;
  pdlUiState.pinInput = "";
  pdlUiState.pinError = "";
  if (typeof pdlPinState !== "undefined") {
    pdlPinState.unlocked = false;
  }
  if (typeof pdlLockNow === "function") {
    try { pdlLockNow(); } catch {}
  }
}

function pdlUiSetStatus(msg) {
  pdlUiState.statusMsg = String(msg || "");
  pdlRenderLeague12UI(pdlUiState.containerId);
}

function pdlUiRefreshLeagueViews() {
  if (typeof recomputeAndRenderAll === "function") {
    recomputeAndRenderAll();
    return;
  }
  if (typeof renderHome === "function") renderHome();
  if (typeof renderCsapat === "function") renderCsapat();
  if (typeof renderMatches === "function") renderMatches();
  if (typeof renderRanglista === "function") renderRanglista();
  if (typeof renderRekord === "function") renderRekord();
  if (typeof renderVs === "function") renderVs();
  if (typeof renderSchedule === "function") renderSchedule();
}

function pdlUiClearBrowserSelection() {
  try {
    const sel = window.getSelection ? window.getSelection() : null;
    if (sel && typeof sel.removeAllRanges === "function") sel.removeAllRanges();
  } catch {}
}

function pdlUiGetPickerBtnStyle(hasSelection, extraCss = "") {
  const activeHighlight = hasSelection
    ? "border-color:var(--accent,#8b4513);background:rgba(139,69,19,0.12);"
    : "";
  return `box-sizing:border-box;width:100%;display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:8px;border:1px solid var(--menu-border,var(--border,#555));background:var(--surface-elevated,#262626);color:var(--text,#fff);font-size:0.84rem;font-weight:700;cursor:pointer;text-align:left;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;${activeHighlight}${extraCss}`;
}

function pdlUiApplyListHighlight(btn) {
  const list = btn.parentElement;
  if (list) {
    list.querySelectorAll(".compact-round-option").forEach(el => {
      if (el.dataset.pdl12Disabled === "1") return;
      el.classList.remove("active");
      el.style.background = "";
      el.style.borderLeft = "";
      el.style.fontWeight = "";
      const mark = el.querySelector("[data-pdl12-mark]");
      if (mark) mark.textContent = "";
    });
  }
  btn.classList.add("active");
  btn.style.background = "rgba(139,69,19,0.2)";
  btn.style.borderLeft = "4px solid var(--accent,#8b4513)";
  btn.style.fontWeight = "900";
  const mark = btn.querySelector("[data-pdl12-mark]");
  if (mark) mark.textContent = "✓ Kiválasztva";
  pdlUiClearBrowserSelection();
}

function pdlUiOpenPicker(title, items, currentValue, onSelect) {
  pdlUiClearBrowserSelection();
  if (typeof openModal === "function") {
    const optionsHtml = items.map((it, idx) => {
      const val = typeof it === "string" ? it : it.value;
      const lbl = typeof it === "string" ? it : it.label;
      const badgeText = typeof it === "object" && it && it.badge ? String(it.badge) : "";
      const isDisabled = Boolean(typeof it === "object" && it && it.disabled);
      const isSpecial = Boolean(typeof it === "object" && it && it.special);
      const isSel = !isDisabled && !isSpecial && String(val) === String(currentValue) && String(val) !== "";

      const extraStyle = isDisabled
        ? "opacity:0.52;cursor:not-allowed;background:rgba(128,128,128,0.08);"
        : (isSpecial
          ? "background:rgba(33,150,243,0.14);border-left:4px solid var(--accent,#2196f3);font-weight:800;"
          : (isSel
            ? "background:rgba(139,69,19,0.2);border-left:4px solid var(--accent,#8b4513);font-weight:900;"
            : ""));

      const rightText = badgeText || (isSel ? "✓ Kiválasztva" : "");
      const rightColor = isDisabled ? "var(--muted,#888)" : "var(--accent,#8b4513)";

      return `
        <button type="button"
          class="compact-round-option ${isSel ? "active" : ""}"
          data-pdl12-pick-idx="${idx}"
          data-pdl12-disabled="${isDisabled ? "1" : "0"}"
          ${isDisabled ? 'aria-disabled="true"' : ""}
          style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;${extraStyle}">
          <span>${pdlUiEsc(lbl)}</span>
          <span data-pdl12-mark="1" style="font-weight:${isDisabled ? "700" : "900"};color:${rightColor};">${pdlUiEsc(rightText)}</span>
        </button>
      `;
    }).join("");

    openModal(
      pdlUiEsc(title),
      `<div class="compact-round-scroll" style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">${optionsHtml || `<div class="muted">Nincs elérhető elem.</div>`}</div>`,
      `<button type="button" class="btn-secondary" id="pdl12-modal-close" style="user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">Bezár</button>`
    );

    const modalRoot = document.getElementById("modal-box") || document.getElementById("modal-backdrop") || document;
    const closeBtn = modalRoot.querySelector("#pdl12-modal-close");
    if (closeBtn && typeof closeModal === "function") {
      closeBtn.onclick = ev => {
        ev.preventDefault();
        ev.stopPropagation();
        pdlUiClearBrowserSelection();
        closeModal();
      };
    }

    modalRoot.querySelectorAll("[data-pdl12-pick-idx]").forEach(btn => {
      if (btn.getAttribute("data-pdl12-disabled") === "1") {
        btn.addEventListener("pointerdown", ev => {
          ev.preventDefault();
          ev.stopPropagation();
          pdlUiClearBrowserSelection();
        });
        btn.addEventListener("click", ev => {
          ev.preventDefault();
          ev.stopPropagation();
          pdlUiClearBrowserSelection();
        });
        return;
      }

      let committed = false;
      let pointerStarted = false;
      let startY = 0;
      let moved = false;

      const markPressed = ev => {
        pdlUiClearBrowserSelection();
        pointerStarted = true;
        moved = false;
        startY = ev.clientY ?? (ev.touches?.[0]?.clientY || 0);
      };

      const trackMove = ev => {
        if (!pointerStarted) return;
        const y = ev.clientY ?? (ev.touches?.[0]?.clientY || 0);
        if (Math.abs(y - startY) > 10) moved = true;
      };

      const commitChoice = ev => {
        if (committed) return;
        if (pointerStarted && moved) {
          pointerStarted = false;
          return;
        }
        committed = true;
        pointerStarted = false;
        ev.preventDefault();
        ev.stopPropagation();
        pdlUiApplyListHighlight(btn);
        const idx = Number(btn.getAttribute("data-pdl12-pick-idx"));
        const chosen = items[idx];
        const pickedVal = typeof chosen === "string" ? chosen : (chosen?.value ?? "");
        setTimeout(() => {
          if (typeof closeModal === "function") closeModal();
          onSelect(pickedVal);
        }, PDL_UI_CFG.selectionHoldMs);
      };

      btn.addEventListener("pointerdown", markPressed);
      btn.addEventListener("pointermove", trackMove);
      btn.addEventListener("pointerup", commitChoice);
      btn.addEventListener("click", ev => {
        if (pointerStarted) return;
        commitChoice(ev);
      });
    });
    return;
  }

  const fallback = prompt(`${title}\n${items.map(i => (typeof i === "string" ? i : i.label)).join(", ")}`, currentValue || "");
  if (fallback !== null) onSelect(fallback);
}

function pdlUiOpenNewPlayerModal(teamName, onAdded) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const teamClean = normT(teamName || "");

  if (!teamClean) {
    pdlUiSetStatus("Előbb válassz csapatot, mielőtt új játékost adsz hozzá.");
    return;
  }

  if (typeof openModal === "function") {
    let selectedGender = "";

    openModal(
      `+ Új játékos megadása (${teamClean})`,
      `
        <div style="display:flex;flex-direction:column;gap:8px;text-align:left;max-width:300px;margin:0 auto;">
          <div style="font-size:0.78rem;color:var(--muted,#aaa);line-height:1.35;">
            A név bekerül a csapat aktuális névsorába, és a feltöltött JSON-ban figyelmeztetés + <strong>nem_nevezett_jatekosok</strong> jelzés is lesz róla.
          </div>
          <label style="display:flex;flex-direction:column;gap:3px;font-size:0.8rem;font-weight:700;color:var(--text,#fff);">
            <span>Teljes név *</span>
            <input id="pdl12-new-player-name" type="text" placeholder="pl. Nagy Péter"
              style="padding:7px 10px;border-radius:8px;border:1px solid var(--menu-border,var(--border,#666));background:var(--surface-elevated,#262626);color:var(--text,#fff);font-size:0.84rem;" />
          </label>
          <label style="display:flex;flex-direction:column;gap:3px;font-size:0.8rem;font-weight:700;color:var(--text,#fff);">
            <span>Becenév (opcionális)</span>
            <input id="pdl12-new-player-nick" type="text" placeholder="pl. Peti"
              style="padding:7px 10px;border-radius:8px;border:1px solid var(--menu-border,var(--border,#666));background:var(--surface-elevated,#262626);color:var(--text,#fff);font-size:0.84rem;" />
          </label>
          <div style="display:flex;flex-direction:column;gap:4px;font-size:0.8rem;font-weight:700;color:var(--text,#fff);">
            <span>Nem *</span>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" data-pdl12-gender="Férfi" aria-pressed="false"
                style="padding:7px 10px;border-radius:8px;border:1.5px solid var(--menu-border,var(--border,#666));background:var(--surface-elevated,#262626);color:var(--text,#fff);font-size:0.82rem;font-weight:700;cursor:pointer;transition:all 0.15s ease;">
                Férfi
              </button>
              <button type="button" data-pdl12-gender="Női" aria-pressed="false"
                style="padding:7px 10px;border-radius:8px;border:1.5px solid var(--menu-border,var(--border,#666));background:var(--surface-elevated,#262626);color:var(--text,#fff);font-size:0.82rem;font-weight:700;cursor:pointer;transition:all 0.15s ease;">
                Női
              </button>
            </div>
          </div>
          <div id="pdl12-new-player-err" style="color:#ef5350;font-size:0.78rem;min-height:15px;font-weight:700;"></div>
        </div>
      `,
      `
        <button type="button" class="btn-secondary" id="pdl12-new-player-cancel">Mégse</button>
        <button type="button" id="pdl12-new-player-save"
          style="padding:8px 14px;border-radius:8px;border:none;background:var(--accent,#2196f3);color:#fff;font-weight:700;cursor:pointer;">
          Hozzáadás
        </button>
      `
    );

    const modalRoot = document.getElementById("modal-box") || document.getElementById("modal-backdrop") || document;
    const cancelBtn = modalRoot.querySelector("#pdl12-new-player-cancel");
    const saveBtn = modalRoot.querySelector("#pdl12-new-player-save");
    const nameInp = modalRoot.querySelector("#pdl12-new-player-name");
    const nickInp = modalRoot.querySelector("#pdl12-new-player-nick");
    const genderBtns = modalRoot.querySelectorAll("[data-pdl12-gender]");
    const errEl = modalRoot.querySelector("#pdl12-new-player-err");

    const syncGenderButtons = () => {
      genderBtns.forEach(btn => {
        const active = btn.getAttribute("data-pdl12-gender") === selectedGender;
        btn.setAttribute("aria-pressed", String(active));
        btn.style.borderColor = active ? "var(--accent,#2196f3)" : "var(--menu-border,var(--border,#666))";
        btn.style.background = active ? "var(--accent,#2196f3)" : "var(--surface-elevated,#262626)";
        btn.style.color = active ? "#ffffff" : "var(--text,#fff)";
      });
    };

    genderBtns.forEach(btn => {
      btn.onclick = ev => {
        ev.preventDefault();
        selectedGender = btn.getAttribute("data-pdl12-gender") || "";
        if (errEl) errEl.textContent = "";
        syncGenderButtons();
      };
    });

    if (nameInp) setTimeout(() => nameInp.focus(), 50);

    if (cancelBtn && typeof closeModal === "function") {
      cancelBtn.onclick = ev => {
        ev.preventDefault();
        closeModal();
      };
    }

    if (saveBtn) {
      saveBtn.onclick = ev => {
        ev.preventDefault();
        const nev = String(nameInp?.value || "").trim();
        if (!nev) {
          if (errEl) errEl.textContent = "Add meg a játékos nevét.";
          return;
        }
        if (selectedGender !== "Férfi" && selectedGender !== "Női") {
          if (errEl) errEl.textContent = "Válaszd ki a játékos nemét (Férfi vagy Női).";
          return;
        }
        const created = pdlUiAddCustomPlayerToTeam(teamClean, {
          nev,
          becenev: String(nickInp?.value || "").trim(),
          nem: selectedGender
        });
        if (typeof closeModal === "function") closeModal();
        if (created && typeof onAdded === "function") {
          onAdded(created.nev);
        }
      };
    }
    return;
  }

  const typedName = prompt(`Új játékos neve (${teamClean}):`);
  if (!typedName || !typedName.trim()) return;
  const created = pdlUiAddCustomPlayerToTeam(teamClean, { nev: typedName.trim() });
  if (created && typeof onAdded === "function") {
    onAdded(created.nev);
  }
}

function pdlUiGetAvailableTeams() {
  const set = new Set();
  if (typeof cachedContext !== "undefined" && cachedContext.teamRosterMap) {
    for (const k of cachedContext.teamRosterMap.keys()) {
      const clean = typeof normTeam === "function" ? normTeam(k) : String(k || "").toUpperCase();
      if (clean) set.add(clean);
    }
  }
  if (typeof FULL_TEAM_DISPLAY_MAP !== "undefined") {
    for (const k of Object.keys(FULL_TEAM_DISPLAY_MAP)) set.add(k);
  }
  if (typeof pdlBlockState !== "undefined") {
    if (pdlBlockState.hazaiCsapat) set.add(pdlBlockState.hazaiCsapat);
    if (pdlBlockState.vendegCsapat) set.add(pdlBlockState.vendegCsapat);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "hu"));
}

function pdlUiIsRoundFullyCompleted(roundLabel) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());

  const pairs = pdlUiGetPairingsForRound(roundLabel);
  if (pairs.length) {
    return pairs.every(p => pdlUiGetPairProgressInfo(roundLabel, p.hazai, p.vendeg).isFinished);
  }

  if (typeof cachedContext !== "undefined" && Array.isArray(cachedContext.baseRawMatches)) {
    const rLow = String(roundLabel || "").trim().toLowerCase();
    const rIsPlayoff = pdlUiIsPlayoffText(rLow);
    const rBranch = pdlUiGetBranchFromText(rLow);
    const rNumMatch = rLow.match(/\d+/);
    const rNum = rNumMatch ? Number(rNumMatch[0]) : null;

    const roundMatches = cachedContext.baseRawMatches.filter(m => {
      const fRaw = `${m?.tipus || ""} ${m?.forduloNev || m?.fordulo || ""}`.trim().toLowerCase();
      const fLow = String(m?.forduloNev || m?.fordulo || "").trim().toLowerCase();
      if (rIsPlayoff !== pdlUiIsPlayoffText(fRaw)) return false;
      const fBranch = pdlUiGetBranchFromText(fRaw);
      if (rBranch && fBranch && rBranch !== fBranch) return false;
      const fNumMatch = fLow.match(/\d+/);
      const fNum = fNumMatch ? Number(fNumMatch[0]) : null;
      return fLow === rLow || (rNum !== null && fNum !== null && rNum === fNum);
    });

    if (roundMatches.length >= 6) {
      return roundMatches.every(m =>
        pdlUiGetPairProgressInfo(roundLabel, normT(m.hazai_csapat), normT(m.vendeg_csapat)).isFinished
      );
    }
  }

  return false;
}

function pdlUiGetAllBaseRounds() {
  const list = [];
  const seen = new Set();

  if (typeof cachedContext !== "undefined" && cachedContext.calendarByRound instanceof Map) {
    for (const [key, calEntry] of cachedContext.calendarByRound.entries()) {
      const origLabel = String(calEntry?.forduloNev || key || "").trim();
      if (!origLabel || pdlUiIsPlayoffText(origLabel)) continue;
      const low = origLabel.toLowerCase();
      if (!seen.has(low)) {
        seen.add(low);
        list.push(origLabel);
      }
    }
  }

  return list;
}

function pdlUiIsBaseSeasonFullyCompleted() {
  const baseRounds = pdlUiGetAllBaseRounds();
  if (!baseRounds.length) return false;
  return baseRounds.every(roundLabel => pdlUiIsRoundFullyCompleted(roundLabel));
}

function pdlUiIsPairingFinishedOnServer(roundLabel, hazaiTeam, vendegTeam) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const h = normT(hazaiTeam);
  const v = normT(vendegTeam);
  if (!h || !v) return false;
  if (typeof cachedContext === "undefined" || !Array.isArray(cachedContext.baseRawMatches)) return false;

  const rLow = String(roundLabel || "").trim().toLowerCase();
  const rIsPlayoff = pdlUiIsPlayoffText(rLow);
  const rBranch = pdlUiGetBranchFromText(rLow);
  const rNumMatch = rLow.match(/\d+/);
  const rNum = rNumMatch ? Number(rNumMatch[0]) : null;
  const completedSlotNums = new Set();

  for (const m of cachedContext.baseRawMatches) {
    if (normT(m?.hazai_csapat) !== h || normT(m?.vendeg_csapat) !== v) continue;
    const fRaw = `${m?.tipus || ""} ${m?.forduloNev || m?.fordulo || ""}`.trim().toLowerCase();
    const fLow = String(m?.forduloNev || m?.fordulo || "").trim().toLowerCase();
    const fIsPlayoff = pdlUiIsPlayoffText(fRaw);
    if (rIsPlayoff !== fIsPlayoff) continue;

    const fBranch = pdlUiGetBranchFromText(fRaw);
    if (rBranch && fBranch && rBranch !== fBranch) continue;

    const fNumMatch = fLow.match(/\d+/);
    const fNum = fNumMatch ? Number(fNumMatch[0]) : null;
    const sameRound = !rLow || !fLow || fLow === rLow || fLow.includes(rLow) || rLow.includes(fLow) ||
      (rNum !== null && fNum !== null && rNum === fNum);
    if (!sameRound) continue;

    const list = Array.isArray(m?.meccsek) ? m.meccsek : [];
    list.forEach((g, idx) => {
      if (g && pdlUiHasScore(g.eredmeny)) {
        const sNum = Number(g.reszmeccs_sorszam || g.szam) || (idx + 1);
        if (sNum >= 1 && sNum <= 12) completedSlotNums.add(sNum);
      }
    });
  }

  return completedSlotNums.size >= 12;
}

function pdlUiHasRoundStarted(roundLabel) {
  if (!roundLabel) return false;
  const pairs = pdlUiGetPairingsForRound(roundLabel);
  if (pairs.some(p => pdlUiGetPairProgressInfo(roundLabel, p.hazai, p.vendeg).playedCount > 0)) {
    return true;
  }
  if (
    typeof pdlBlockState !== "undefined" &&
    String(pdlBlockState.fordulo || "").trim().toLowerCase() === String(roundLabel).trim().toLowerCase() &&
    pdlUiHasAnyLineupOrSlotData(pdlBlockState)
  ) {
    return true;
  }
  return false;
}

function pdlUiGetAvailableRounds() {
  const isPlayoff = typeof pdlBlockState !== "undefined" && pdlBlockState.szakasz === "rajatszas";
  const activeBranch = isPlayoff ? (pdlBlockState.ag === "also" ? "also" : "felso") : "";
  const list = [];
  const seen = new Set();

  if (typeof cachedContext !== "undefined" && cachedContext.calendarByRound instanceof Map) {
    for (const [key, calEntry] of cachedContext.calendarByRound.entries()) {
      const origLabel = String(calEntry?.forduloNev || key || "").trim();
      const isKeyPlayoff = pdlUiIsPlayoffText(origLabel);
      if (isPlayoff !== isKeyPlayoff) continue;

      if (isPlayoff) {
        const entryBranch = pdlUiGetBranchFromText(origLabel);
        if (entryBranch && entryBranch !== activeBranch) continue;
      }

      if (origLabel && !seen.has(origLabel.toLowerCase())) {
        seen.add(origLabel.toLowerCase());
        list.push(origLabel);
      }
    }
  }

  if (!list.length) {
    if (isPlayoff) {
      const branchLabel = activeBranch === "also" ? "Alsóház" : "Felsőház";
      for (let i = 1; i <= 5; i++) {
        const def = `Rájátszás - ${i}. Forduló (${branchLabel})`;
        if (!seen.has(def.toLowerCase())) {
          seen.add(def.toLowerCase());
          list.push(def);
        }
      }
    } else {
      for (let i = 1; i <= 13; i++) {
        const def = `${i}. Forduló`;
        if (!seen.has(def.toLowerCase())) {
          seen.add(def.toLowerCase());
          list.push(def);
        }
      }
    }
  }

  return list.filter(roundLabel => !pdlUiIsRoundFullyCompleted(roundLabel));
}

function pdlUiGetPairingsForRound(roundLabel) {
  const targetRound = String(roundLabel || "").trim().toLowerCase();
  if (!targetRound) return [];

  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const targetIsPlayoff = pdlUiIsPlayoffText(targetRound);
  const targetBranch = pdlUiGetBranchFromText(targetRound);
  const targetNumMatch = targetRound.match(/\d+/);
  const targetNum = targetNumMatch ? Number(targetNumMatch[0]) : null;

  const pairs = [];
  const seen = new Set();

  const pushPair = (hRaw, vRaw) => {
    const h = normT(hRaw);
    const v = normT(vRaw);
    if (!h || !v) return;
    const key = `${h}__${v}`;
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push({
      hazai: h,
      vendeg: v,
      value: `${h}|||${v}`,
      label: `${h} vs ${v}`
    });
  };

  if (typeof cachedContext !== "undefined" && cachedContext.calendarByRound instanceof Map) {
    for (const [k, calEntry] of cachedContext.calendarByRound.entries()) {
      const keyStr = String(k || "").trim().toLowerCase();
      const entryName = String(calEntry?.forduloNev || calEntry?.nev || k || "").trim().toLowerCase();
      const entryIsPlayoff = pdlUiIsPlayoffText(entryName) || pdlUiIsPlayoffText(keyStr);
      if (targetIsPlayoff !== entryIsPlayoff) continue;

      const entryBranch = pdlUiGetBranchFromText(entryName) || pdlUiGetBranchFromText(keyStr);
      if (targetBranch && entryBranch && targetBranch !== entryBranch) continue;

      const entryNumMatch = entryName.match(/\d+/) || keyStr.match(/\d+/);
      const entryNum = entryNumMatch ? Number(entryNumMatch[0]) : (Number(calEntry?.fordulo) || null);
      const sameRound = (targetRound && (entryName === targetRound || keyStr === targetRound)) ||
        (targetNum !== null && entryNum !== null && targetNum === entryNum);
      if (!sameRound) continue;

      for (const m of (calEntry?.meccsek || [])) {
        if (typeof m === "string") {
          const parts = m.split(/\s+vs\s+/i);
          if (parts.length === 2) pushPair(parts[0], parts[1]);
        } else if (m && typeof m === "object") {
          pushPair(m.hazai_csapat || m.hazai, m.vendeg_csapat || m.vendeg);
        }
      }
      if (pairs.length) break;
    }
  }

  if (!pairs.length && typeof cachedContext !== "undefined" && Array.isArray(cachedContext.baseRawMatches)) {
    for (const m of cachedContext.baseRawMatches) {
      const fRaw = `${m?.tipus || ""} ${m?.forduloNev || m?.fordulo || ""}`.trim().toLowerCase();
      const fLow = String(m?.forduloNev || m?.fordulo || "").trim().toLowerCase();
      if (targetIsPlayoff !== pdlUiIsPlayoffText(fRaw)) continue;
      const fBranch = pdlUiGetBranchFromText(fRaw);
      if (targetBranch && fBranch && targetBranch !== fBranch) continue;
      const fNumMatch = fLow.match(/\d+/);
      const fNum = fNumMatch ? Number(fNumMatch[0]) : null;
      if (fLow === targetRound || (targetNum !== null && fNum !== null && targetNum === fNum)) {
        pushPair(m.hazai_csapat, m.vendeg_csapat);
      }
    }
  }

  return pairs;
}

function pdlUiGetPairProgressInfo(roundLabel, hazaiTeam, vendegTeam) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const h = normT(hazaiTeam);
  const v = normT(vendegTeam);
  const rLow = String(roundLabel || "").trim().toLowerCase();

  if (pdlUiIsPairManuallyClosed(roundLabel, h, v)) {
    return {
      playedCount: 12,
      totalCount: 12,
      isFinished: true,
      badge: "Meccslapból kész"
    };
  }

  const rIsPlayoff = pdlUiIsPlayoffText(rLow);
  const rBranch = pdlUiGetBranchFromText(rLow);
  const rNumMatch = rLow.match(/\d+/);
  const rNum = rNumMatch ? Number(rNumMatch[0]) : null;

  const sameRoundCheck = (rawFord, rawTipus = "") => {
    const fLow = String(rawFord || "").trim().toLowerCase();
    const combined = `${rawTipus || ""} ${fLow}`.trim().toLowerCase();
    if (!rLow || !fLow) return true;
    const fIsPlayoff = pdlUiIsPlayoffText(combined);
    if (rIsPlayoff !== fIsPlayoff) return false;
    const fBranch = pdlUiGetBranchFromText(combined);
    if (rBranch && fBranch && rBranch !== fBranch) return false;
    if (fLow === rLow || fLow.includes(rLow) || rLow.includes(fLow)) return true;
    const fNumMatch = fLow.match(/\d+/);
    const fNum = fNumMatch ? Number(fNumMatch[0]) : null;
    return rNum !== null && fNum !== null && rNum === fNum;
  };

  const completedSlotNums = new Set();

  if (typeof cachedContext !== "undefined" && Array.isArray(cachedContext.baseRawMatches)) {
    for (const m of cachedContext.baseRawMatches) {
      if (normT(m?.hazai_csapat) !== h || normT(m?.vendeg_csapat) !== v) continue;
      if (!sameRoundCheck(m?.forduloNev || m?.fordulo, m?.tipus)) continue;
      const list = Array.isArray(m?.meccsek) ? m.meccsek : [];
      list.forEach((g, idx) => {
        if (g && pdlUiHasScore(g.eredmeny)) {
          const sNum = Number(g.reszmeccs_sorszam || g.szam) || (idx + 1);
          if (sNum >= 1 && sNum <= 12) completedSlotNums.add(sNum);
        }
      });
    }
  }

  for (const item of (pdlUiState.loadedSlotJsons || [])) {
    if (!item || typeof item !== "object") continue;
    if (normT(item?.hazai_csapat) !== h || normT(item?.vendeg_csapat) !== v) continue;
    if (!sameRoundCheck(item?.fordulo || item?.forduloNev, `${item?.szakasz || ""} ${item?.ag || ""}`)) continue;

    if (Array.isArray(item.meccsek)) {
      item.meccsek.forEach((g, idx) => {
        if (g && pdlUiHasScore(g.eredmeny)) {
          const sNum = Number(g.reszmeccs_sorszam || g.szam) || (idx + 1);
          if (sNum >= 1 && sNum <= 12) completedSlotNums.add(sNum);
        }
      });
    } else {
      const sNum = Number(item.reszmeccs_sorszam) || 0;
      if (sNum >= 1 && sNum <= 12 && pdlUiHasScore(item?.meccs?.eredmeny)) {
        completedSlotNums.add(sNum);
      }
    }
  }

  if (typeof pdlBlockState !== "undefined" && pdlBlockState && pdlBlockState.slots) {
    if (
      normT(pdlBlockState.hazaiCsapat) === h &&
      normT(pdlBlockState.vendegCsapat) === v &&
      sameRoundCheck(pdlBlockState.fordulo, `${pdlBlockState.szakasz || ""} ${pdlBlockState.ag || ""}`)
    ) {
      for (let s = 1; s <= 12; s++) {
        const rec = pdlBlockState.slots[s];
        if (!rec) continue;
        if (rec.status === "completed" || rec.status === "forfeit_missing" || pdlUiHasScore(rec.eredmeny)) {
          completedSlotNums.add(s);
        }
      }
    }
  }

  const playedCount = Math.min(12, completedSlotNums.size);
  const isFinished = playedCount >= 12;

  return {
    playedCount,
    totalCount: 12,
    isFinished,
    badge: isFinished ? "Vége (12/12)" : (playedCount > 0 ? `12/${playedCount}` : "")
  };
}

function pdlUiHasScore(eredmenyStr) {
  const s = String(eredmenyStr || "").trim();
  if (!s || s === "0:0" || s === "0 : 0") return false;
  const parts = s.split(":").map(x => Number(x.trim()));
  if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return false;
  return (parts[0] > 0 || parts[1] > 0);
}

function pdlUiSyncMatchListIntoCurrentSlots(matchList) {
  if (typeof pdlBlockState === "undefined" || !pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) return false;
  if (!Array.isArray(matchList) || !matchList.length) return false;

  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());

  const h = normT(pdlBlockState.hazaiCsapat);
  const v = normT(pdlBlockState.vendegCsapat);
  const f = String(pdlBlockState.fordulo || "").trim().toLowerCase();
  const fIsPlayoff = pdlBlockState.szakasz === "rajatszas" || pdlUiIsPlayoffText(f);
  const fBranch = pdlBlockState.szakasz === "rajatszas"
    ? (pdlUiGetBranchFromText(f) || String(pdlBlockState.ag || "felso").trim().toLowerCase())
    : "";
  const fNumMatch = f.match(/\d+/);
  const fNum = fNumMatch ? Number(fNumMatch[0]) : null;
  if (!h || !v) return false;

  const matchingTeamMatches = matchList.filter(m => {
    if (!m || typeof m !== "object") return false;
    if (normT(m.hazai_csapat) !== h || normT(m.vendeg_csapat) !== v) return false;
    const mRaw = `${m.tipus || ""} ${m.szakasz || ""} ${m.ag || ""} ${m.forduloNev || m.fordulo || ""}`.trim().toLowerCase();
    const mIsPlayoff = pdlUiIsPlayoffText(mRaw);
    if (fIsPlayoff !== mIsPlayoff) return false;
    if (fIsPlayoff && fBranch) {
      const mBranch = pdlUiGetBranchFromText(mRaw) || String(m.ag || "").trim().toLowerCase();
      if (mBranch && mBranch !== fBranch) return false;
    }
    const mFord = String(m.forduloNev || m.fordulo || "").trim().toLowerCase();
    const mNumMatch = mFord.match(/\d+/);
    const mNum = mNumMatch ? Number(mNumMatch[0]) : null;
    const sameRound = !f || !mFord || mFord === f || mFord.includes(f) || f.includes(mFord) ||
      (fNum !== null && mNum !== null && fNum === mNum);
    if (!sameRound) return false;
    return Array.isArray(m.meccsek) && m.meccsek.some(g => pdlUiHasScore(g?.eredmeny));
  });

  if (!matchingTeamMatches.length) return false;

  const syncedSlotNums = [];
  let changed = false;

  for (const m of matchingTeamMatches) {
    for (let idx = 0; idx < (m.meccsek || []).length; idx++) {
      const g = m.meccsek[idx];
      if (!g || !pdlUiHasScore(g.eredmeny)) continue;
      const sNum = Number(g.reszmeccs_sorszam || g.szam) || (idx + 1);
      if (sNum < 1 || sNum > 12) continue;

      const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(sNum) : null;
      if (!rec) continue;

      const isForfeit = String(g.hazai || "").includes("???") || String(g.vendeg || "").includes("???");
      const nextStatus = isForfeit ? "forfeit_missing" : "completed";

      if (rec.status !== nextStatus || rec.eredmeny !== g.eredmeny) {
        rec.status = nextStatus;
        rec.eredmeny = g.eredmeny || "0:0";
        rec.h_atlag = Number(g.h_atlag) || 0;
        rec.v_atlag = Number(g.v_atlag) || 0;
        rec.h_max_kiszallo = Number(g.h_max_kiszallo) || 0;
        rec.v_max_kiszallo = Number(g.v_max_kiszallo) || 0;
        if (g.hazai) rec.hazai = g.hazai;
        if (g.vendeg) rec.vendeg = g.vendeg;
        changed = true;
      }

      if (!pdlUiIsSlotUploaded(sNum)) {
        syncedSlotNums.push(sNum);
      }
    }
  }

  if (syncedSlotNums.length) {
    pdlUiMarkSlotsUploaded(syncedSlotNums);
    changed = true;
  }
  if (changed) {
    pdlUiSaveCurrentPairDraft();
    if (typeof pdlPersistBlockState === "function") {
      pdlPersistBlockState();
    }
  }
  return changed;
}

function pdlUiSyncExistingMatchesIntoSlots() {
  if (typeof cachedContext === "undefined" || !Array.isArray(cachedContext.baseRawMatches)) return false;
  return pdlUiSyncMatchListIntoCurrentSlots(cachedContext.baseRawMatches);
}

function pdlUiSlotScoreWeight(slotObj) {
  let w = 0;
  if (slotObj?.started) w += 1;
  if (slotObj?.jatek_nelkul_hianyzo) w += 3;
  if (pdlUiHasScore(slotObj?.meccs?.eredmeny)) w += 5;
  if (Array.isArray(slotObj?.statisztikak) && slotObj.statisztikak.some(x =>
    (Number(x?.d_170) || 0) + (Number(x?.d_140) || 0) + (Number(x?.do_100) || 0) + (Number(x?.co_70) || 0) > 0
  )) {
    w += 2;
  }
  return w;
}

function pdlUiPutSlotIntoMap(bySlot, candidateSlot, baseMeta) {
  if (!candidateSlot || typeof candidateSlot !== "object") return;
  const slotNum = Number(candidateSlot.reszmeccs_sorszam) || 0;
  if (slotNum < 1 || slotNum > 12) return;

  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());

  const stateRef = typeof pdlBlockState !== "undefined" ? pdlBlockState : {};
  const szakasz = candidateSlot.szakasz || baseMeta.szakasz || stateRef.szakasz || "alapszakasz";
  const ag = szakasz === "rajatszas" ? (candidateSlot.ag || baseMeta.ag || stateRef.ag || "felso") : null;
  const fordulo = candidateSlot.fordulo || baseMeta.fordulo || stateRef.fordulo || "1. Forduló";
  const datum = candidateSlot.datum || baseMeta.datum || stateRef.datum || "2027-01-15";
  const hazaiCsapat = normT(candidateSlot.hazai_csapat || baseMeta.hazai_csapat || stateRef.hazaiCsapat);
  const vendegCsapat = normT(candidateSlot.vendeg_csapat || baseMeta.vendeg_csapat || stateRef.vendegCsapat);

  const normalized = {
    ...candidateSlot,
    forras: candidateSlot.forras || "web_scorer_501",
    datum,
    szakasz,
    ag,
    fordulo,
    blokk: Number(candidateSlot.blokk) || (typeof pdlGetBlockForSlot === "function" ? pdlGetBlockForSlot(slotNum) : 1),
    reszmeccs_sorszam: slotNum,
    tabla: candidateSlot.tabla || stateRef.activeBoard || "1-es tábla",
    jatek_nelkul_hianyzo: Boolean(candidateSlot.jatek_nelkul_hianyzo),
    hazai_csapat: hazaiCsapat,
    vendeg_csapat: vendegCsapat,
    meccs: {
      hazai: candidateSlot.meccs?.hazai || "",
      vendeg: candidateSlot.meccs?.vendeg || "",
      eredmeny: candidateSlot.meccs?.eredmeny || "0:0",
      h_atlag: Number(candidateSlot.meccs?.h_atlag) || 0,
      v_atlag: Number(candidateSlot.meccs?.v_atlag) || 0,
      h_max_kiszallo: Number(candidateSlot.meccs?.h_max_kiszallo) || 0,
      v_max_kiszallo: Number(candidateSlot.meccs?.v_max_kiszallo) || 0
    },
    statisztikak: Array.isArray(candidateSlot.statisztikak) ? candidateSlot.statisztikak : [],
    started: true
  };

  const existing = bySlot.get(slotNum);
  if (!existing) {
    bySlot.set(slotNum, normalized);
    return;
  }

  const existingWeight = pdlUiSlotScoreWeight(existing);
  const nextWeight = pdlUiSlotScoreWeight(normalized);
  if (nextWeight >= existingWeight) {
    bySlot.set(slotNum, normalized);
  }
}

function pdlUiExpandMergedIntoSlots(mergedObj, bySlot, baseMeta) {
  if (!mergedObj || typeof mergedObj !== "object" || !Array.isArray(mergedObj.meccsek)) return;
  const statsArr = Array.isArray(mergedObj.statisztikak) ? mergedObj.statisztikak : [];
  const meta = {
    szakasz: mergedObj.szakasz || baseMeta.szakasz,
    ag: mergedObj.ag || baseMeta.ag,
    fordulo: mergedObj.fordulo || mergedObj.forduloNev || baseMeta.fordulo,
    datum: mergedObj.datum || baseMeta.datum,
    hazai_csapat: mergedObj.hazai_csapat || baseMeta.hazai_csapat,
    vendeg_csapat: mergedObj.vendeg_csapat || baseMeta.vendeg_csapat
  };

  const assignedStatKeys = new Set();

  for (const g of mergedObj.meccsek) {
    const sNum = Number(g?.reszmeccs_sorszam) || 0;
    if (sNum < 1 || sNum > 12) continue;

    const hNames = String(g.hazai || "").split("&").map(x => x.trim().toLowerCase()).filter(Boolean);
    const vNames = String(g.vendeg || "").split("&").map(x => x.trim().toLowerCase()).filter(Boolean);
    const slotStats = [];

    for (const stRow of statsArr) {
      const nLow = String(stRow?.nev || "").trim().toLowerCase();
      const cLow = String(stRow?.csapat || "").trim().toLowerCase();
      const rowKey = `${cLow}|${nLow}`;
      if (!nLow || assignedStatKeys.has(rowKey)) continue;
      if (hNames.includes(nLow) || vNames.includes(nLow)) {
        assignedStatKeys.add(rowKey);
        slotStats.push(stRow);
      }
    }

    pdlUiPutSlotIntoMap(bySlot, {
      forras: mergedObj.forras || "merged_import",
      datum: meta.datum,
      szakasz: meta.szakasz,
      ag: meta.ag,
      fordulo: meta.fordulo,
      blokk: Number(g.blokk) || (typeof pdlGetBlockForSlot === "function" ? pdlGetBlockForSlot(sNum) : 1),
      reszmeccs_sorszam: sNum,
      hazai_csapat: meta.hazai_csapat,
      vendeg_csapat: meta.vendeg_csapat,
      meccs: {
        hazai: g.hazai || "",
        vendeg: g.vendeg || "",
        eredmeny: g.eredmeny || "0:0",
        h_atlag: Number(g.h_atlag) || 0,
        v_atlag: Number(g.v_atlag) || 0,
        h_max_kiszallo: Number(g.h_max_kiszallo) || 0,
        v_max_kiszallo: Number(g.v_max_kiszallo) || 0
      },
      statisztikak: slotStats,
      started: true
    }, meta);
  }
}

function pdlUiMatchesCurrentContext(item, baseMeta) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const ih = normT(item?.hazai_csapat || "");
  const iv = normT(item?.vendeg_csapat || "");
  const iford = String(item?.fordulo || item?.forduloNev || "").trim().toLowerCase();
  const bh = normT(baseMeta.hazai_csapat || "");
  const bv = normT(baseMeta.vendeg_csapat || "");
  const bford = String(baseMeta.fordulo || "").trim().toLowerCase();
  if (bh && ih && ih !== bh) return false;
  if (bv && iv && iv !== bv) return false;
  if (bford && iford && iford !== bford) return false;
  return true;
}

function pdlUiCollectSavedSlotJsons(remoteOrExtraMergedList = []) {
  const bySlot = new Map();
  const stateRef = typeof pdlBlockState !== "undefined" ? pdlBlockState : {};
  const baseMeta = {
    szakasz: stateRef.szakasz || "alapszakasz",
    ag: stateRef.ag || null,
    fordulo: stateRef.fordulo || "1. Forduló",
    datum: stateRef.datum || "2027-01-15",
    hazai_csapat: stateRef.hazaiCsapat || "",
    vendeg_csapat: stateRef.vendegCsapat || ""
  };

  for (const extraMerged of (Array.isArray(remoteOrExtraMergedList) ? remoteOrExtraMergedList : [])) {
    if (pdlUiMatchesCurrentContext(extraMerged, baseMeta)) {
      pdlUiExpandMergedIntoSlots(extraMerged, bySlot, baseMeta);
    }
  }

  for (const item of pdlUiState.loadedSlotJsons) {
    if (!item || typeof item !== "object") continue;
    if (!pdlUiMatchesCurrentContext(item, baseMeta)) continue;
    if (Array.isArray(item.meccsek) && !item.reszmeccs_sorszam) {
      pdlUiExpandMergedIntoSlots(item, bySlot, baseMeta);
    } else {
      pdlUiPutSlotIntoMap(bySlot, item, baseMeta);
    }
  }

  if (stateRef.slots) {
    for (let s = 1; s <= 12; s++) {
      const rec = stateRef.slots[s];
      if (!rec) continue;
      if (rec.status === "completed" || rec.status === "forfeit_missing") {
        if (typeof pdlBuildSlotJson === "function") {
          pdlUiPutSlotIntoMap(bySlot, pdlBuildSlotJson(rec), baseMeta);
        }
      }
    }
  }

  return Array.from(bySlot.values()).sort((a, b) => (Number(a.reszmeccs_sorszam) || 99) - (Number(b.reszmeccs_sorszam) || 99));
}

async function pdlUiFetchRemoteMergedIfAvailable(metaObj) {
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());
  const h = normT(metaObj?.hazai_csapat || pdlBlockState?.hazaiCsapat || "");
  const v = normT(metaObj?.vendeg_csapat || pdlBlockState?.vendegCsapat || "");
  const f = String(metaObj?.fordulo || pdlBlockState?.fordulo || "").trim();
  const isPlayoff = (metaObj?.szakasz || pdlBlockState?.szakasz) === "rajatszas" || pdlUiIsPlayoffText(f);
  if (!h || !v) return [];

  const found = [];
  if (typeof cachedContext !== "undefined" && Array.isArray(cachedContext.baseRawMatches)) {
    const existingMatches = cachedContext.baseRawMatches.filter(m => {
      if (normT(m.hazai_csapat) !== h || normT(m.vendeg_csapat) !== v) return false;
      const mIsPlayoff = pdlUiIsPlayoffText(`${m.tipus || ""} ${m.forduloNev || m.fordulo || ""}`);
      if (isPlayoff !== mIsPlayoff) return false;
      return (!f || String(m.forduloNev || m.fordulo || "").toLowerCase().includes(f.toLowerCase())) &&
        Array.isArray(m.meccsek) &&
        m.meccsek.some(g => pdlUiHasScore(g?.eredmeny));
    });
    for (const existingInSeason of existingMatches) {
      found.push({
        datum: existingInSeason.datum || metaObj?.datum || "2027-01-15",
        szakasz: existingInSeason.tipus?.startsWith("rajatszas") ? "rajatszas" : "alapszakasz",
        ag: existingInSeason.tipus?.includes("also") ? "also" : (existingInSeason.tipus?.includes("felso") ? "felso" : null),
        fordulo: existingInSeason.forduloNev || f,
        hazai_csapat: h,
        vendeg_csapat: v,
        meccsek: existingInSeason.meccsek.map((g, idx) => ({
          reszmeccs_sorszam: Number(g.reszmeccs_sorszam || g.szam) || (idx + 1),
          hazai: g.hazai || "",
          vendeg: g.vendeg || "",
          eredmeny: g.eredmeny || "0:0",
          h_atlag: Number(g.h_atlag) || 0,
          v_atlag: Number(g.v_atlag) || 0,
          h_max_kiszallo: Number(g.h_max_kiszallo) || 0,
          v_max_kiszallo: Number(g.v_max_kiszallo) || 0
        })),
        statisztikak: Array.isArray(existingInSeason.statisztikak) ? existingInSeason.statisztikak : []
      });
    }
  }

  return found;
}

function pdlUiDownloadMergedJson(mergedObj) {
  if (!mergedObj) return;
  const hPart = (typeof pdlSlugFilePart === "function" ? pdlSlugFilePart(mergedObj.hazai_csapat) : mergedObj.hazai_csapat) || "HAZAI";
  const vPart = (typeof pdlSlugFilePart === "function" ? pdlSlugFilePart(mergedObj.vendeg_csapat) : mergedObj.vendeg_csapat) || "VENDEG";
  const fileName = `Osszefuzott_12_${hPart}_vs_${vPart}.json`;
  const blob = new Blob([JSON.stringify(mergedObj, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function pdlUiSendMergedToWorker(mergedObj) {
  const payloadObj = mergedObj && mergedObj.datum
    ? mergedObj
    : { ...mergedObj, datum: "2027-01-15" };

  const res = await fetch(PDL_UI_CFG.workerUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ matchData: payloadObj })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

async function pdlUiRunMergeAndUpload(triggerSlotNum = null, opts = {}) {
  const skipDownload = opts && typeof opts.skipDownload === "boolean" ? opts.skipDownload : true;
  const slotNum = triggerSlotNum ? Number(triggerSlotNum) : null;
  if (slotNum) {
    const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(slotNum) : null;
    if (rec && (rec.status === "completed" || rec.status === "forfeit_missing") && typeof pdlBuildSlotJson === "function") {
      const slotJson = pdlBuildSlotJson(rec);
      if (slotJson && typeof pdlSaveSlotJsonLocally === "function") {
        pdlSaveSlotJsonLocally(slotJson);
      }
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

  const annotatedStats = (Array.isArray(res.mergedMatch.statisztikak) ? res.mergedMatch.statisztikak : []).map(st => {
    const isUnreg = unregKeySet.has(`${String(st?.csapat || "").toLowerCase()}|${String(st?.nev || "").toLowerCase()}`);
    return isUnreg ? { ...st, nem_nevezett: true } : st;
  });

  const mergedWith2027 = {
    ...res.mergedMatch,
    datum: res.mergedMatch.datum || pdlBlockState.datum || "2027-01-15",
    statisztikak: annotatedStats,
    nem_nevezett_jatekosok: unregisteredPlayers,
    figyelmeztetesek: unregisteredPlayers.map(u => u.figyelmeztetes)
  };

  const slotNumsText = (mergedWith2027.meccsek || [])
    .map(g => `#${Number(g.reszmeccs_sorszam) || "?"}`)
    .join(", ");
  const warnSuffix = unregisteredPlayers.length
    ? ` Figyelem: ${unregisteredPlayers.length} nem nevezett játékos (${unregisteredPlayers.map(u => u.nev).join(", ")}) a JSON-ban jelölve.`
    : "";
  const baseMsg = `Összefűzve ${mergedWith2027.reszmeccsek_szama} részmeccs (${slotNumsText}; ${mergedWith2027.papir_vegeredmeny}, ${res.playerCount} fő statisztikával)${skipDownload ? "." : " — JSON letöltve."}${warnSuffix}`;

  pdlUiState.mergedPreview = mergedWith2027;
  try {
    localStorage.setItem(PDL_UI_CFG.mergedStorageKey, JSON.stringify(mergedWith2027));
  } catch {}
  if (typeof applyMergedLeagueMatchToCurrentData === "function") {
    applyMergedLeagueMatchToCurrentData(mergedWith2027);
  }
  pdlUiRefreshLeagueViews();
  if (!skipDownload) {
    pdlUiDownloadMergedJson(mergedWith2027);
  }
  pdlUiSetStatus(`${baseMsg} Feltöltés a GitHub Inboxba...`);

  try {
    const workerRes = await pdlUiSendMergedToWorker(mergedWith2027);
    const uploadedNums = (mergedWith2027.meccsek || [])
      .map(g => Number(g.reszmeccs_sorszam))
      .filter(n => n >= 1 && n <= 12);
    if (slotNum && !uploadedNums.includes(slotNum)) uploadedNums.push(slotNum);
    if (uploadedNums.length) {
      pdlUiMarkSlotsUploaded(uploadedNums, mergedWith2027);
    }
    if (slotNum) {
      await pdlUiReleaseSlotLock(slotNum, true);
    }
    pdlUiLastLiveSignature = "";
    pdlUiState.uploadingSlotNum = null;
    pdlUiRefreshLeagueViews();
    pdlUiSetStatus(`${baseMsg} GitHub Inbox: OK (${workerRes.savedAs}).`);
  } catch (err) {
    pdlUiState.uploadingSlotNum = null;
    pdlUiRefreshLeagueViews();
    pdlUiSetStatus(`${baseMsg} GitHub Inbox hiba: ${err.message || err}.`);
  }
}

function pdlUiRandInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pdlUiSeedAll12TestMatches() {
  const roundLabel = String(pdlBlockState.fordulo || "").trim();
  if (!pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) {
    const pairs = pdlUiGetPairingsForRound(roundLabel);
    const nextOpen = pairs.find(p => !pdlUiGetPairProgressInfo(roundLabel, p.hazai, p.vendeg).isFinished);
    if (!nextOpen) {
      if (typeof openModal === "function") {
        openModal("Nincs nyitott párosítás", `<div style="font-size:0.86rem;">Ebben a fordulóban (${pdlUiEsc(roundLabel)}) nincs több lejátszatlan párosítás.</div>`);
      } else {
        pdlUiSetStatus("Előbb válassz párosítást!");
      }
      return;
    }
    pdlUiSwitchPairing(nextOpen.hazai, nextOpen.vendeg);
  } else {
    const prog = pdlUiGetPairProgressInfo(roundLabel, pdlBlockState.hazaiCsapat, pdlBlockState.vendegCsapat);
    if (prog.isFinished) {
      if (typeof openModal === "function") {
        openModal("Már lejátszott párosítás", `<div style="font-size:0.86rem;">Ez a párosítás (${pdlUiEsc(pdlBlockState.hazaiCsapat)} vs ${pdlUiEsc(pdlBlockState.vendegCsapat)}) már le van zárva (12/12).</div>`);
      } else {
        pdlUiSetStatus("Ez a párosítás már le van zárva (12/12).");
      }
      return;
    }
  }
  pdlBlockState.datum = "2027-01-15";

  const hRoster = pdlUiGetRosterForTeam(pdlBlockState.hazaiCsapat).filter(x => x && x !== "???");
  const vRoster = pdlUiGetRosterForTeam(pdlBlockState.vendegCsapat).filter(x => x && x !== "???");

  const h1 = hRoster[0] || "Hazai 1";
  const h2 = hRoster[1] || h1;
  const h3 = hRoster[2] || h1;
  const v1 = vRoster[0] || "Vendég 1";
  const v2 = vRoster[1] || v1;
  const v3 = vRoster[2] || v1;

  if (typeof pdlSetStartingLineup === "function") {
    pdlSetStartingLineup("hazai", h1, h2, h3);
    pdlSetStartingLineup("vendeg", v1, v2, v3);
  }

  const homeWinsTarget = pdlUiRandInt(0, 12);
  const awayWinsTarget = 12 - homeWinsTarget;
  const outcomes = [
    ...Array.from({ length: homeWinsTarget }, () => true),
    ...Array.from({ length: awayWinsTarget }, () => false)
  ];
  for (let i = outcomes.length - 1; i > 0; i--) {
    const j = pdlUiRandInt(0, i);
    const tmp = outcomes[i];
    outcomes[i] = outcomes[j];
    outcomes[j] = tmp;
  }

  const hTeam = typeof normTeam === "function" ? normTeam(pdlBlockState.hazaiCsapat) : pdlBlockState.hazaiCsapat;
  const vTeam = typeof normTeam === "function" ? normTeam(pdlBlockState.vendegCsapat) : pdlBlockState.vendegCsapat;

  for (let s = 1; s <= 12; s++) {
    const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(s) : null;
    if (!rec) continue;
    const hWin = Boolean(outcomes[s - 1]);
    const closeLeg = Math.random() < 0.35;

    rec.status = "completed";
    rec.eredmeny = hWin ? (closeLeg ? "2:1" : "2:0") : (closeLeg ? "1:2" : "0:2");
    rec.h_atlag = Number((pdlUiRandInt(540, 760) / 10).toFixed(1));
    rec.v_atlag = Number((pdlUiRandInt(540, 760) / 10).toFixed(1));
    rec.h_max_kiszallo = hWin ? pdlUiRandInt(40, 120) : (Math.random() < 0.3 ? pdlUiRandInt(32, 76) : 0);
    rec.v_max_kiszallo = !hWin ? pdlUiRandInt(40, 120) : (Math.random() < 0.3 ? pdlUiRandInt(32, 76) : 0);

    const statsMap = {};
    for (const pName of (rec.hPlayers || []).filter(n => n && n !== "???")) {
      const d170 = hWin && Math.random() < 0.04 ? 1 : 0;
      const d140 = Math.random() < 0.25 ? 1 : 0;
      const do100 = hWin && rec.h_max_kiszallo >= 100 ? 1 : 0;
      const co70 = hWin && rec.h_max_kiszallo >= 70 && rec.h_max_kiszallo < 100 ? 1 : 0;
      statsMap[`${hTeam}|${pName}`.toLowerCase()] = {
        nev: pName, csapat: hTeam, d_170: d170, d_140: d140, do_100: do100, co_70: co70,
        extra_pont: (d170 * 2) + (do100 * 2) + d140 + co70
      };
    }
    for (const pName of (rec.vPlayers || []).filter(n => n && n !== "???")) {
      const d170 = !hWin && Math.random() < 0.04 ? 1 : 0;
      const d140 = Math.random() < 0.25 ? 1 : 0;
      const do100 = !hWin && rec.v_max_kiszallo >= 100 ? 1 : 0;
      const co70 = !hWin && rec.v_max_kiszallo >= 70 && rec.v_max_kiszallo < 100 ? 1 : 0;
      statsMap[`${vTeam}|${pName}`.toLowerCase()] = {
        nev: pName, csapat: vTeam, d_170: d170, d_140: d140, do_100: do100, co_70: co70,
        extra_pont: (d170 * 2) + (do100 * 2) + d140 + co70
      };
    }
    rec.playerStats = statsMap;

    if (typeof pdlBuildSlotJson === "function" && typeof pdlSaveSlotJsonLocally === "function") {
      pdlSaveSlotJsonLocally(pdlBuildSlotJson(rec));
    }
  }

  pdlUiSaveCurrentPairDraft();
  if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
  pdlUiRefreshLeagueViews();
  pdlUiRunMergeAndUpload(null, { skipDownload: true });
}

async function pdlUiSeedRoundMatches() {
  if (typeof pdlBlockState === "undefined") return;
  const roundLabel = String(pdlBlockState.fordulo || "").trim();
  const pairs = pdlUiGetPairingsForRound(roundLabel);
  if (!pairs.length) {
    pdlUiSetStatus("Ebben a fordulóban nincs párosítás a naptárban.");
    return;
  }

  const origState = {
    szakasz: pdlBlockState.szakasz,
    ag: pdlBlockState.ag,
    fordulo: pdlBlockState.fordulo,
    datum: pdlBlockState.datum,
    hazaiCsapat: pdlBlockState.hazaiCsapat,
    vendegCsapat: pdlBlockState.vendegCsapat,
    activeSlot: pdlBlockState.activeSlot,
    slots: JSON.parse(JSON.stringify(pdlBlockState.slots || {})),
    lineups: JSON.parse(JSON.stringify(pdlBlockState.lineups || pdlUiCloneEmptyLineups())),
    lockedPositions: JSON.parse(JSON.stringify(pdlBlockState.lockedPositions || pdlUiCloneEmptyLockedPositions()))
  };

  const pendingPairs = pairs.filter(p => !pdlUiGetPairProgressInfo(roundLabel, p.hazai, p.vendeg).isFinished);
  if (!pendingPairs.length) {
    pdlUiSetStatus(`A(z) "${roundLabel}" forduló összes párosítása már le van zárva (12/12).`);
    return;
  }

  let savedCount = 0;
  let errorCount = 0;

  for (let idx = 0; idx < pendingPairs.length; idx++) {
    const pair = pendingPairs[idx];
    pdlUiSetStatus(`Teszt: forduló (${roundLabel}) — ${idx + 1}/${pendingPairs.length}: ${pair.hazai} vs ${pair.vendeg}...`);

    pdlBlockState.hazaiCsapat = pair.hazai;
    pdlBlockState.vendegCsapat = pair.vendeg;
    pdlBlockState.datum = "2027-01-15";
    pdlBlockState.slots = {};
    pdlBlockState.lineups = pdlUiCloneEmptyLineups();
    pdlBlockState.lockedPositions = pdlUiCloneEmptyLockedPositions();

    const hRoster = pdlUiGetRosterForTeam(pair.hazai).filter(x => x && x !== "???");
    const vRoster = pdlUiGetRosterForTeam(pair.vendeg).filter(x => x && x !== "???");
    if (typeof pdlSetStartingLineup === "function") {
      pdlSetStartingLineup(
        "hazai",
        hRoster[0] || "Hazai 1",
        hRoster[1] || hRoster[0] || "Hazai 1",
        hRoster[2] || hRoster[0] || "Hazai 1"
      );
      pdlSetStartingLineup(
        "vendeg",
        vRoster[0] || "Vendég 1",
        vRoster[1] || vRoster[0] || "Vendég 1",
        vRoster[2] || vRoster[0] || "Vendég 1"
      );
    }

    const homeWinsTarget = pdlUiRandInt(0, 12);
    const outcomes = [
      ...Array.from({ length: homeWinsTarget }, () => true),
      ...Array.from({ length: 12 - homeWinsTarget }, () => false)
    ];
    for (let i = outcomes.length - 1; i > 0; i--) {
      const j = pdlUiRandInt(0, i);
      [outcomes[i], outcomes[j]] = [outcomes[j], outcomes[i]];
    }

    const hTeam = typeof normTeam === "function" ? normTeam(pair.hazai) : pair.hazai;
    const vTeam = typeof normTeam === "function" ? normTeam(pair.vendeg) : pair.vendeg;
    const slotJsons = [];

    for (let s = 1; s <= 12; s++) {
      const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(s) : null;
      if (!rec) continue;
      const hWin = Boolean(outcomes[s - 1]);
      const closeLeg = Math.random() < 0.35;

      rec.status = "completed";
      rec.eredmeny = hWin ? (closeLeg ? "2:1" : "2:0") : (closeLeg ? "1:2" : "0:2");
      rec.h_atlag = Number((pdlUiRandInt(540, 760) / 10).toFixed(1));
      rec.v_atlag = Number((pdlUiRandInt(540, 760) / 10).toFixed(1));
      rec.h_max_kiszallo = hWin ? pdlUiRandInt(40, 120) : (Math.random() < 0.3 ? pdlUiRandInt(32, 76) : 0);
      rec.v_max_kiszallo = !hWin ? pdlUiRandInt(40, 120) : (Math.random() < 0.3 ? pdlUiRandInt(32, 76) : 0);

      const statsMap = {};
      for (const pName of (rec.hPlayers || []).filter(n => n && n !== "???")) {
        const d170 = hWin && Math.random() < 0.04 ? 1 : 0;
        const d140 = Math.random() < 0.25 ? 1 : 0;
        const do100 = hWin && rec.h_max_kiszallo >= 100 ? 1 : 0;
        const co70 = hWin && rec.h_max_kiszallo >= 70 && rec.h_max_kiszallo < 100 ? 1 : 0;
        statsMap[`${hTeam}|${pName}`.toLowerCase()] = {
          nev: pName, csapat: hTeam, d_170: d170, d_140: d140, do_100: do100, co_70: co70,
          extra_pont: (d170 * 2) + (do100 * 2) + d140 + co70
        };
      }
      for (const pName of (rec.vPlayers || []).filter(n => n && n !== "???")) {
        const d170 = !hWin && Math.random() < 0.04 ? 1 : 0;
        const d140 = Math.random() < 0.25 ? 1 : 0;
        const do100 = !hWin && rec.v_max_kiszallo >= 100 ? 1 : 0;
        const co70 = !hWin && rec.v_max_kiszallo >= 70 && rec.v_max_kiszallo < 100 ? 1 : 0;
        statsMap[`${vTeam}|${pName}`.toLowerCase()] = {
          nev: pName, csapat: vTeam, d_170: d170, d_140: d140, do_100: do100, co_70: co70,
          extra_pont: (d170 * 2) + (do100 * 2) + d140 + co70
        };
      }
      rec.playerStats = statsMap;

      if (typeof pdlBuildSlotJson === "function") {
        const sj = pdlBuildSlotJson(rec);
        if (sj) {
          slotJsons.push(sj);
          if (typeof pdlSaveSlotJsonLocally === "function") pdlSaveSlotJsonLocally(sj);
        }
      }
    }

    const mergedRes = typeof pdlMergeSlotJsonList === "function" ? pdlMergeSlotJsonList(slotJsons) : null;
    if (mergedRes?.mergedMatch) {
      const mergedObj = { ...mergedRes.mergedMatch, datum: "2027-01-15" };
      if (typeof applyMergedLeagueMatchToCurrentData === "function") {
        applyMergedLeagueMatchToCurrentData(mergedObj);
      }
      try {
        await pdlUiSendMergedToWorker(mergedObj);
        pdlUiMarkSlotsUploaded([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], mergedObj);
        savedCount += 1;
      } catch {
        errorCount += 1;
      }
    } else {
      errorCount += 1;
    }

    if (idx < pendingPairs.length - 1) {
      await new Promise(r => setTimeout(r, 350));
    }
  }

  pdlBlockState.szakasz = origState.szakasz;
  pdlBlockState.ag = origState.ag;
  pdlBlockState.fordulo = origState.fordulo;
  pdlBlockState.datum = origState.datum;
  pdlBlockState.hazaiCsapat = origState.hazaiCsapat;
  pdlBlockState.vendegCsapat = origState.vendegCsapat;
  pdlBlockState.activeSlot = origState.activeSlot;
  pdlBlockState.slots = origState.slots;
  pdlBlockState.lineups = origState.lineups;
  pdlBlockState.lockedPositions = origState.lockedPositions;
  if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();

  pdlUiLastLiveSignature = "";
  pdlUiRefreshLeagueViews();
  pdlUiSetStatus(
    `Teszt forduló (${roundLabel}) kész: ${savedCount}/${pendingPairs.length} csapatmeccs feltöltve` +
    (errorCount ? `, ${errorCount} hiba.` : ".")
  );
}

function pdlUiSyncToLegacyScorer(slotNum) {
  const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(slotNum) : null;
  if (!rec) return;

  pdlUiSaveCurrentPairDraft();

  const payload = {
    slot: Number(slotNum),
    block: rec.block,
    type: rec.type,
    hazaiCsapat: pdlBlockState.hazaiCsapat || "",
    vendegCsapat: pdlBlockState.vendegCsapat || "",
    hazaiJatekos: rec.hazai || "",
    vendegJatekos: rec.vendeg || "",
    hPlayers: [...(rec.hPlayers || [])],
    vPlayers: [...(rec.vPlayers || [])]
  };

  if (typeof window.applyLeague12MatchupToScorer === "function") {
    window.applyLeague12MatchupToScorer(payload);
  } else if (pdlUiState.scorerBridge && typeof pdlUiState.scorerBridge.setMatchup === "function") {
    pdlUiState.scorerBridge.setMatchup(payload);
  } else {
    const candidates = [window.scorerState, window.scorer, window.scState, window.sc].filter(x => x && typeof x === "object");
    for (const target of candidates) {
      if ("hazaiCsapat" in target) target.hazaiCsapat = payload.hazaiCsapat;
      if ("homeTeam" in target) target.homeTeam = payload.hazaiCsapat;
      if ("vendegCsapat" in target) target.vendegCsapat = payload.vendegCsapat;
      if ("awayTeam" in target) target.awayTeam = payload.vendegCsapat;
      if ("hazai" in target) target.hazai = payload.hazaiJatekos;
      if ("homePlayer" in target) target.homePlayer = payload.hazaiJatekos;
      if ("vendeg" in target) target.vendeg = payload.vendegJatekos;
      if ("awayPlayer" in target) target.awayPlayer = payload.vendegJatekos;
    }
  }

  pdlUiResetIdleTimer();

  if (typeof saveActiveViewInSession === "function") {
    saveActiveViewInSession("scorer");
  } else {
    try { localStorage.setItem("pdl_web_scorer_resume_v1", "1"); } catch {}
  }

  if (typeof window.setView === "function") {
    window.setView("scorer");
  } else {
    if (typeof st !== "undefined") {
      if (st.view !== "fixer" && st.view !== "scorer") st.prevView = st.view;
      st.view = "scorer";
    }
    document.body.classList.add("scorer-active");
    document.querySelectorAll(".view-panel").forEach(p => p.classList.remove("active"));
    document.getElementById("view-scorer")?.classList.add("active");
    if (typeof window.renderScorer === "function") {
      window.renderScorer();
    }
  }

  const legacyOut = document.getElementById("scorer-out");
  if (legacyOut) {
    legacyOut.style.display = "block";
    if (!legacyOut.innerHTML.trim() && typeof window.renderScorer === "function") {
      window.renderScorer();
    }
  }

  if (pdlUiState.scorerBridge && typeof pdlUiState.scorerBridge.render === "function") {
    requestAnimationFrame(() => pdlUiState.scorerBridge.render());
  } else if (typeof window.renderScorer === "function") {
    requestAnimationFrame(() => window.renderScorer());
  }
}

function pdlUiRenderLockScreen() {
  return `
    <div class="pdl12-lock-box" style="box-sizing:border-box;max-width:100%;padding:20px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);margin:12px auto;">
      <h3 style="margin-top:0;">Fordulók</h3>
      <p style="color:var(--muted,#aaa);font-size:0.92rem;">
        A Fordulók menü megnyitásához add meg a PIN-kódot. Kilépéskor vagy 5 perc inaktivitás után automatikusan újra zárol.
      </p>
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
        <input id="pdl12-pin-code-field" type="text" inputmode="numeric" maxlength="8"
          autocomplete="off" data-lpignore="true" data-form-type="other"
          placeholder="PIN-kód (alap: 1234)" value="${pdlUiEsc(pdlUiState.pinInput)}"
          style="box-sizing:border-box;flex:1;min-width:140px;padding:10px;border-radius:8px;border:1px solid var(--border,#666);background:var(--surface-elevated,#262626);color:var(--text,#fff);" />
        <button type="button" data-pdl12-action="unlock"
          style="padding:10px 16px;border-radius:8px;border:none;background:var(--accent,#2196f3);color:#fff;font-weight:600;cursor:pointer;">
          Feloldás
        </button>
      </div>
      ${pdlUiState.pinError ? `<div style="color:#ef5350;margin-top:8px;font-size:0.88rem;">${pdlUiEsc(pdlUiState.pinError)}</div>` : ""}
    </div>
  `;
}

function pdlUiApplyPickedPlayer(side, bNum, pNum, picked) {
  const cur1 = pdlBlockState.lineups?.[side]?.[1] || { 1: "", 2: "", 3: "" };
  if (bNum === 1) {
    const next1 = pNum === 1 ? picked : cur1[1];
    const next2 = pNum === 2 ? picked : cur1[2];
    const next3 = pNum === 3 ? picked : cur1[3];
    if (typeof pdlSetStartingLineup === "function") {
      pdlSetStartingLineup(side, next1, next2, next3);
    } else {
      pdlBlockState.lineups[side][1] = { 1: next1, 2: next2, 3: next3 };
    }
    if (typeof pdlRefreshPendingSlots === "function") pdlRefreshPendingSlots();
    if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
  } else if (typeof pdlSwapPlayerAtBlock === "function") {
    pdlSwapPlayerAtBlock(side, bNum, pNum, picked);
  }
  pdlUiSaveCurrentPairDraft();
  pdlUiPushLineupToWorker();
  pdlRenderLeague12UI(pdlUiState.containerId);
}

function pdlUiHasSelectedContext() {
  return Boolean(
    typeof pdlBlockState !== "undefined" &&
    pdlBlockState.szakasz &&
    pdlBlockState.fordulo &&
    pdlBlockState.hazaiCsapat &&
    pdlBlockState.vendegCsapat
  );
}

function pdlUiIsBlockLocked(blockNum) {
  const b = Number(blockNum) || 1;
  const startSlot = (b - 1) * 4 + 1;
  const endSlot = startSlot + 3;
  if (typeof pdlBlockState === "undefined" || !pdlBlockState) return false;

  for (let s = startSlot; s <= endSlot; s++) {
    if (pdlUiIsSlotLockedByOther(s)) return true;
    const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(s) : pdlBlockState.slots?.[s];
    if (!rec) continue;
    if (
      rec.status === "completed" ||
      rec.status === "forfeit_missing" ||
      rec.status === "in_progress" ||
      pdlUiHasScore(rec.eredmeny)
    ) {
      return true;
    }
  }
  return false;
}

function pdlUiSyncAutoOpenBlocks() {
  const ctxKey = pdlUiGetCurrentMatchContextKey();
  if (!pdlUiHasSelectedContext()) {
    const sig = `${ctxKey}|none`;
    if (pdlUiState.lastAutoBlockSig !== sig) {
      pdlUiState.lastAutoBlockSig = sig;
      pdlUiState.openBlocks = { 1: true, 2: false, 3: false };
    }
    return;
  }

  const b1 = pdlUiIsBlockLocked(1);
  const b2 = pdlUiIsBlockLocked(2);
  const b3 = pdlUiIsBlockLocked(3);
  const sig = `${ctxKey}|${b1 ? 1 : 0}${b2 ? 1 : 0}${b3 ? 1 : 0}`;

  if (pdlUiState.lastAutoBlockSig === sig) return;
  pdlUiState.lastAutoBlockSig = sig;

  if (b3) {
    pdlUiState.openBlocks = { 1: false, 2: false, 3: false };
  } else if (b2) {
    pdlUiState.openBlocks = { 1: false, 2: false, 3: true };
  } else if (b1) {
    pdlUiState.openBlocks = { 1: false, 2: true, 3: false };
  } else {
    pdlUiState.openBlocks = { 1: true, 2: false, 3: false };
  }
}

function pdlUiOpenPlayerPicker(side, bNum, pNum, teamName, autoAdvance = false) {
  if (!pdlUiHasSelectedContext()) {
    if (typeof openModal === "function") {
      openModal(
        "Hiányzó kiválasztás",
        `<div style="font-size:0.86rem;line-height:1.45;">Előbb válaszd ki a megfelelő <strong>szakaszt</strong>, <strong>fordulót</strong> és <strong>párosítást</strong>!</div>`,
        `<button type="button" class="btn-primary" id="pdl12-missing-pair-ok">Rendben</button>`
      );
      const okBtn = document.getElementById("pdl12-missing-pair-ok");
      if (okBtn && typeof closeModal === "function") okBtn.onclick = closeModal;
    }
    return;
  }

  if (pdlUiIsBlockLocked(bNum)) {
    pdlUiSetStatus(`A(z) ${bNum}. blokk már elindult vagy van benne lejátszott meccs, ezért a névsor zárolva van.`);
    return;
  }

  if (bNum === 3 && typeof pdlIsPositionLockedAtBlock === "function" && pdlIsPositionLockedAtBlock(side, 3, pNum)) {
    return;
  }

  const curVal = pdlBlockState.lineups?.[side]?.[bNum]?.[pNum] || "";

  if (bNum > 1 && !pdlUiCanSwapInSlot(side, bNum, pNum, curVal)) {
    pdlUiSetStatus(`Egy mérkőzésen egy csapatban legfeljebb ${PDL_UI_CFG.maxSwapsPerTeamPerMatch} csere engedélyezett.`);
    return;
  }

  const roster = pdlUiGetRosterForTeam(teamName);
  const blockLineup = pdlBlockState.lineups?.[side]?.[bNum] || {};
  const usedInOtherPositions = new Set(
    [1, 2, 3]
      .filter(pos => pos !== pNum)
      .map(pos => String(blockLineup[pos] || "").trim().toLowerCase())
      .filter(name => name && name !== "???")
  );

  const substitutedOutSet = bNum > 1 ? pdlUiGetSubstitutedOutPlayers(side, bNum) : new Set();

  const filteredRoster = roster.filter(n => {
    const clean = String(n || "").trim().toLowerCase();
    if (!clean || clean === "???") return true;
    if (usedInOtherPositions.has(clean)) return false;
    if (substitutedOutSet.has(clean)) return false;
    return true;
  });

  const opts = [
    { value: "", label: "— Válassz —" },
    ...filteredRoster.map(n => ({ value: n, label: n })),
    { value: "__ADD_NEW_PLAYER__", label: "+ Új játékos megadása...", special: true }
  ];

  const article = pNum === 1 ? "az" : "a";
  const modalTitle = `Add meg ${article} ${pNum}. játékost${teamName ? ` (${teamName})` : ""}`;

  const finishPick = chosenName => {
    pdlUiApplyPickedPlayer(side, bNum, pNum, chosenName);
    if (autoAdvance && bNum === 1 && chosenName && pNum < 3) {
      const nextPos = pNum + 1;
      const nextVal = String(pdlBlockState.lineups?.[side]?.[1]?.[nextPos] || "").trim();
      if (!nextVal) {
        pdlUiOpenPlayerPicker(side, bNum, nextPos, teamName, true);
      }
    }
  };

  pdlUiOpenPicker(modalTitle, opts, curVal, picked => {
    if (picked === "__ADD_NEW_PLAYER__") {
      pdlUiOpenNewPlayerModal(teamName, addedName => {
        finishPick(addedName);
      });
      return;
    }
    finishPick(picked);
  });
}

function pdlUiRenderLineupAndSwaps() {
  const stRef = pdlBlockState;
  const hasSelectedContext = pdlUiHasSelectedContext();
  const alreadyCompleted = typeof pdlIsCurrentTeamMatchupCompleted === "function"
    ? pdlIsCurrentTeamMatchupCompleted()
    : false;
  const roundPairings = pdlUiGetPairingsForRound(stRef.fordulo);
  const currentPairLabel = (stRef.hazaiCsapat && stRef.vendegCsapat)
    ? `${stRef.hazaiCsapat} vs ${stRef.vendegCsapat}`
    : "— Válassz párosítást —";

  const renderPosStack = (side, blockNum, canSwap) => {
    const posMap = stRef.lineups[side][blockNum] || { 1: "", 2: "", 3: "" };
    const teamName = side === "hazai" ? stRef.hazaiCsapat : stRef.vendegCsapat;
    const sideLabel = side === "hazai" ? `Hazai (${teamName || "—"})` : `Vendég (${teamName || "—"})`;
    return `
      <div style="margin-bottom:12px;max-width:100%;">
        <div style="font-size:0.85rem;font-weight:600;margin-bottom:6px;overflow-wrap:anywhere;">${pdlUiEsc(sideLabel)}</div>
        <div style="display:grid;grid-template-columns:minmax(0,1fr);gap:8px;">
          ${[1, 2, 3].map(pos => {
            const blockLocked = pdlUiIsBlockLocked(blockNum);
            const isLocked = blockNum === 3 && typeof pdlIsPositionLockedAtBlock === "function"
              ? pdlIsPositionLockedAtBlock(side, 3, pos)
              : false;
            const curVal = posMap[pos] || "";
            const allowedByCap = pdlUiCanSwapInSlot(side, blockNum, pos, curVal);
            const disabled = !hasSelectedContext || blockLocked || isLocked || (blockNum > 1 && (!canSwap || !allowedByCap));
            const pickId = `pdl12_pick_${++pdlUiPickSeq}`;
            PDL_UI_PICK_CACHE.set(pickId, { side, bNum: blockNum, pNum: pos, teamName });
            const hasVal = Boolean(curVal && curVal !== "— Válassz —");
            const lockNote = !hasSelectedContext
              ? ""
              : (blockLocked
                ? " (zárolva — megkezdett blokk)"
                : (isLocked
                  ? " (fix — már cserélve)"
                  : (blockNum > 1 && !allowedByCap ? ` (max ${PDL_UI_CFG.maxSwapsPerTeamPerMatch} csere elfogyott)` : "")));
            const btnStyle = (blockLocked || isLocked || !hasSelectedContext)
              ? `${pdlUiGetPickerBtnStyle(false, "opacity:0.48;cursor:not-allowed;background:rgba(128,128,128,0.16);border-color:rgba(128,128,128,0.35);")}`
              : `${pdlUiGetPickerBtnStyle(hasVal, `opacity:${disabled ? "0.6" : "1"};cursor:${disabled ? "default" : "pointer"};`)}`;
            return `
              <div style="display:flex;flex-direction:column;gap:3px;font-size:0.8rem;min-width:0;">
                <span>${pos}. játékos${lockNote}</span>
                <button type="button"
                  data-pdl12-pick-id="${pickId}"
                  ${disabled ? "disabled" : ""}
                  style="${btnStyle}">
                  <span>${pdlUiEsc(curVal || "— Válassz —")}</span>
                  <span>▾</span>
                </button>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  };

  const agLabel = stRef.ag === "also" ? "Alsó ág" : "Felső ág";

  return `
    <div style="box-sizing:border-box;width:100%;max-width:100%;padding:14px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);margin-bottom:14px;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;align-items:end;margin-bottom:12px;">
        <div style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;min-width:0;">
          <span>Szakasz</span>
          <button type="button" id="pdl12-szakasz-btn" style="${pdlUiGetPickerBtnStyle(Boolean(stRef.szakasz))}">
            <span>${stRef.szakasz === "rajatszas" ? "Rájátszás" : "Alapszakasz"}</span>
            <span>▾</span>
          </button>
        </div>

        ${stRef.szakasz === "rajatszas" ? `
          <div style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;min-width:0;">
            <span>Ág</span>
            <button type="button" id="pdl12-ag-btn" style="${pdlUiGetPickerBtnStyle(Boolean(stRef.ag))}">
              <span>${pdlUiEsc(agLabel)}</span>
              <span>▾</span>
            </button>
          </div>
        ` : ""}

        <div style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;min-width:0;">
          <span>Forduló <span style="font-weight:400;color:var(--muted,#aaa);font-size:0.75rem;">(Lejátszott fordulók nem jelennek meg)</span></span>
          <button type="button" id="pdl12-fordulo-btn" style="${pdlUiGetPickerBtnStyle(Boolean(stRef.fordulo))}">
            <span>${pdlUiEsc(stRef.fordulo || "Minden forduló lejátszva")}</span>
            <span>▾</span>
          </button>
        </div>

        <div style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;min-width:0;">
          <span>Párosítások</span>
          <button type="button" id="pdl12-parositas-btn" style="${pdlUiGetPickerBtnStyle(Boolean(stRef.hazaiCsapat && stRef.vendegCsapat))}">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${pdlUiEsc(roundPairings.length ? currentPairLabel : "Nincs meccs a fordulóban")}</span>
            <span>▾</span>
          </button>
        </div>

        <div style="display:${PDL_UI_CFG.showTeamFields ? "flex" : "none"};flex-direction:column;gap:4px;font-size:0.82rem;min-width:0;"${PDL_UI_CFG.showTeamFields ? "" : ' aria-hidden="true"'}>
          <span>Hazai csapat</span>
          <button type="button" id="pdl12-hazai-btn" disabled aria-readonly="true"
            style="${pdlUiGetPickerBtnStyle(Boolean(stRef.hazaiCsapat), "opacity:0.78;cursor:default;")}">
            <span>${pdlUiEsc(stRef.hazaiCsapat || "—")}</span>
          </button>
        </div>

        <div style="display:${PDL_UI_CFG.showTeamFields ? "flex" : "none"};flex-direction:column;gap:4px;font-size:0.82rem;min-width:0;"${PDL_UI_CFG.showTeamFields ? "" : ' aria-hidden="true"'}>
          <span>Vendég csapat</span>
          <button type="button" id="pdl12-vendeg-btn" disabled aria-readonly="true"
            style="${pdlUiGetPickerBtnStyle(Boolean(stRef.vendegCsapat), "opacity:0.78;cursor:default;")}">
            <span>${pdlUiEsc(stRef.vendegCsapat || "—")}</span>
          </button>
        </div>
      </div>

      ${!hasSelectedContext ? `
        <div style="padding:10px 12px;margin-bottom:12px;border-radius:8px;border:1px solid var(--accent,#2196f3);background:var(--surface-elevated,#262626);font-size:0.84rem;color:var(--text,#fff);line-height:1.4;">
          Előbb válaszd ki a megfelelő <strong>szakaszt</strong>, <strong>fordulót</strong> és <strong>párosítást</strong> a játékosok beállításához.
        </div>
      ` : ""}

      ${alreadyCompleted ? `
        <div style="padding:10px 12px;border-radius:8px;border:1px solid var(--accent,#2196f3);background:var(--surface-elevated,#262626);font-size:0.84rem;color:var(--text,#fff);">
          Ez a csapat-összeállítás (${pdlUiEsc(stRef.hazaiCsapat)} vs ${pdlUiEsc(stRef.vendegCsapat)}, ${pdlUiEsc(stRef.fordulo)}) már lejátszott — az újabb blokkbeállítás már nem szükséges.
        </div>
      ` : `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
          ${PDL_BLOCKS_CFG.blocks.map(blk => {
            const isOpen = Boolean(pdlUiState.openBlocks[blk.id]);
            const themeMap = {
              1: {
                cardBg: "rgba(25, 118, 210, 0.08)",
                cardBorder: "rgba(25, 118, 210, 0.42)",
                pillBg: "linear-gradient(135deg, #1976d2, #0288d1)"
              },
              2: {
                cardBg: "rgba(217, 119, 6, 0.09)",
                cardBorder: "rgba(217, 119, 6, 0.44)",
                pillBg: "linear-gradient(135deg, #d97706, #b45309)"
              },
              3: {
                cardBg: "rgba(46, 125, 50, 0.09)",
                cardBorder: "rgba(46, 125, 50, 0.44)",
                pillBg: "linear-gradient(135deg, #2e7d32, #1b5e20)"
              }
            };
            const theme = themeMap[blk.id] || themeMap[1];
            return `
              <div style="box-sizing:border-box;min-width:0;padding:10px;border:1.5px solid ${theme.cardBorder};border-radius:10px;background:${theme.cardBg};">
                <button type="button" data-pdl12-toggle-block="${blk.id}"
                  style="width:100%;display:flex;justify-content:space-between;align-items:center;background:transparent;border:none;color:inherit;padding:2px 0;font-weight:700;font-size:0.9rem;cursor:pointer;text-align:left;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">
                  <span style="display:inline-flex;align-items:center;padding:4px 11px;border-radius:999px;background:${theme.pillBg};color:#ffffff;font-size:0.78rem;font-weight:800;letter-spacing:0.02em;">${pdlUiEsc(blk.label)}</span>
                  <span style="padding-left:8px;">${isOpen ? "▾" : "▸"}</span>
                </button>
                ${isOpen ? `
                  <div style="margin-top:8px;">
                    ${renderPosStack("hazai", blk.id, blk.canSwap)}
                    ${renderPosStack("vendeg", blk.id, blk.canSwap)}
                  </div>
                ` : ""}
              </div>
            `;
          }).join("")}
        </div>
      `}
    </div>
  `;
}

function pdlUiRender12Grid() {
  const stRef = pdlBlockState;
  const hasSelectedContext = pdlUiHasSelectedContext();

  const blockThemes = [
    {
      id: 1,
      title: "1. BLOKK (1–4)",
      slots: [1, 2, 3, 4],
      wrapBg: "rgba(25, 118, 210, 0.08)",
      wrapBorder: "rgba(25, 118, 210, 0.42)",
      pillBg: "linear-gradient(135deg, #1976d2, #0288d1)",
      cardBorder: "rgba(25, 118, 210, 0.34)",
      selectedBorder: "#1976d2",
      btnBg: "#1976d2"
    },
    {
      id: 2,
      title: "2. BLOKK (5–8)",
      slots: [5, 6, 7, 8],
      wrapBg: "rgba(217, 119, 6, 0.09)",
      wrapBorder: "rgba(217, 119, 6, 0.44)",
      pillBg: "linear-gradient(135deg, #d97706, #b45309)",
      cardBorder: "rgba(217, 119, 6, 0.34)",
      selectedBorder: "#d97706",
      btnBg: "#c97a16"
    },
    {
      id: 3,
      title: "3. BLOKK (9–12)",
      slots: [9, 10, 11, 12],
      wrapBg: "rgba(46, 125, 50, 0.09)",
      wrapBorder: "rgba(46, 125, 50, 0.44)",
      pillBg: "linear-gradient(135deg, #2e7d32, #1b5e20)",
      cardBorder: "rgba(46, 125, 50, 0.34)",
      selectedBorder: "#2e7d32",
      btnBg: "#2e7d32"
    }
  ];

  return `
    <div style="box-sizing:border-box;width:100%;max-width:100%;padding:14px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <strong>12 részmérkőzés</strong>
        ${PDL_UI_CFG.showTestButtons ? `
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" data-pdl12-action="seed-test-12" title="Ideiglenes teszt: véletlen 12 meccs betöltése (2027)"
              style="display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:6px;border:1px solid var(--border,#666);background:var(--surface-elevated,#262626);color:var(--text,#fff);font-size:0.78rem;font-weight:700;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">
              <span>📤</span>
              <span>Teszt: 12 meccs</span>
            </button>
            <button type="button" data-pdl12-action="seed-test-round" title="Ideiglenes teszt: az aktuális forduló összes meccsének legenerálása és feltöltése"
              style="display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:6px;border:1px solid var(--accent,#2196f3);background:var(--surface-elevated,#262626);color:var(--text,#fff);font-size:0.78rem;font-weight:700;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">
              <span>⚡</span>
              <span>Teszt: forduló</span>
            </button>
          </div>
        ` : ""}
      </div>

      <div style="display:flex;flex-direction:column;gap:14px;">
        ${blockThemes.map(blk => `
          <div style="box-sizing:border-box;width:100%;padding:10px;border-radius:12px;border:1.5px solid ${blk.wrapBorder};background:${blk.wrapBg};">
            <div style="display:inline-flex;align-items:center;padding:4px 11px;border-radius:999px;background:${blk.pillBg};color:#ffffff;font-size:0.76rem;font-weight:800;letter-spacing:0.02em;margin-bottom:10px;">
              <span>${pdlUiEsc(blk.title)}</span>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;">
              ${blk.slots.map(slotNum => {
                const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(slotNum) : null;
                if (!rec) return "";
                const isSelected = Number(stRef.activeSlot) === slotNum;
                const isDone = rec.status === "completed" || rec.status === "forfeit_missing";
                const isUploaded = isDone && pdlUiIsSlotUploaded(slotNum);
                const isUploadingThis = Number(pdlUiState.uploadingSlotNum) === slotNum;
                const lockedByOther = !isDone && pdlUiIsSlotLockedByOther(slotNum);
                const hasMissing = (rec.hPlayers || []).some(pdlIsMissingPlayer) || (rec.vPlayers || []).some(pdlIsMissingPlayer);
                const statusBadge = rec.status === "forfeit_missing"
                  ? `Játék nélkül (${rec.eredmeny})`
                  : rec.status === "completed"
                    ? `Kész (${rec.eredmeny})`
                    : lockedByOther
                      ? "Másik táblán fut"
                      : rec.status === "in_progress"
                        ? `Folyamatban (${rec.eredmeny})`
                        : "Várakozik";

                return `
                  <div style="box-sizing:border-box;min-width:0;padding:10px;border-radius:8px;border:${isSelected ? "1.5px" : "1px"} solid ${isSelected ? blk.selectedBorder : blk.cardBorder};background:var(--surface-elevated,#262626);display:flex;flex-direction:column;gap:6px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.8rem;gap:6px;">
                      <strong>#${slotNum} · ${rec.type === "paros" ? "PÁROS" : "EGYES"} (B${rec.block})</strong>
                      <span>${pdlUiEsc(statusBadge)}</span>
                    </div>
                    <div style="font-size:0.88rem;line-height:1.35;overflow-wrap:anywhere;">
                      <div><strong>H:</strong> ${pdlUiEsc(rec.hazai)}</div>
                      <div><strong>V:</strong> ${pdlUiEsc(rec.vendeg)}</div>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                      ${isDone ? `
                        <button type="button" disabled
                          style="padding:5px 9px;border-radius:6px;border:1px solid var(--border,#666);background:transparent;color:var(--muted,#aaa);font-size:0.78rem;opacity:0.75;cursor:default;">
                          Lejátszott
                        </button>
                        ${isUploaded ? `
                          <button type="button" disabled
                            style="padding:5px 9px;border-radius:6px;border:1px solid var(--border,#666);background:transparent;color:var(--muted,#aaa);font-size:0.78rem;opacity:0.6;cursor:default;">
                            Szerverre feltöltve
                          </button>
                        ` : `
                          <button type="button" data-pdl12-upload-slot="${slotNum}" ${isUploadingThis ? "disabled" : ""}
                            style="padding:5px 9px;border-radius:6px;border:none;background:${blk.btnBg};color:#fff;font-size:0.78rem;opacity:${isUploadingThis ? "0.65" : "1"};cursor:${isUploadingThis ? "default" : "pointer"};">
                            ${isUploadingThis ? "Feltöltés..." : "Feltöltés"}
                          </button>
                        `}
                      ` : `
                        <button type="button" data-pdl12-select-slot="${slotNum}" ${!hasSelectedContext ? "disabled" : ""}
                          style="padding:6px 12px;border-radius:6px;border:none;background:${!hasSelectedContext ? "rgba(128,128,128,0.35)" : (lockedByOther ? "#e65100" : blk.btnBg)};color:#fff;font-size:0.8rem;font-weight:700;opacity:${!hasSelectedContext ? "0.55" : "1"};cursor:${!hasSelectedContext ? "not-allowed" : "pointer"};">
                          ${lockedByOther ? "Másik táblán (Átvétel)" : "Kiválaszt"}
                        </button>
                      `}
                      ${hasMissing && !isDone ? `
                        <button type="button" data-pdl12-forfeit-slot="${slotNum}" ${!hasSelectedContext ? "disabled" : ""}
                          style="padding:5px 9px;border-radius:6px;border:none;background:#e65100;color:#fff;font-size:0.78rem;opacity:${!hasSelectedContext ? "0.5" : "1"};cursor:${!hasSelectedContext ? "not-allowed" : "pointer"};">
                          ??? → 2:0
                        </button>
                      ` : ""}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}
function pdlUiRenderActiveSlotExtrasAndMerge() {
  const activeSlot = Number(pdlBlockState.activeSlot) || 1;
  const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(activeSlot) : null;
  const participants = [
    ...((rec?.hPlayers || []).map(nev => ({ nev, csapat: pdlBlockState.hazaiCsapat, side: "H" }))),
    ...((rec?.vPlayers || []).map(nev => ({ nev, csapat: pdlBlockState.vendegCsapat, side: "V" })))
  ].filter(x => x.nev && !pdlIsMissingPlayer(x.nev));

  const savedList = pdlUiCollectSavedSlotJsons();
  const slotSummary = savedList.map(j => `#${j.reszmeccs_sorszam}: ${j.meccs?.eredmeny || "0:0"}`).join(", ");
  const previewUnreg = Array.isArray(pdlUiState.mergedPreview?.nem_nevezett_jatekosok)
    ? pdlUiState.mergedPreview.nem_nevezett_jatekosok
    : [];
  const hasSelectedPair = Boolean(pdlBlockState.hazaiCsapat && pdlBlockState.vendegCsapat);
  const isManualClosed = hasSelectedPair && pdlUiIsPairManuallyClosed(
    pdlBlockState.fordulo,
    pdlBlockState.hazaiCsapat,
    pdlBlockState.vendegCsapat
  );
  const extraBtnStyle = "box-sizing:border-box;flex:1 1 auto;min-width:0;padding:4px 2px;font-size:0.66rem;line-height:1.15;letter-spacing:-0.02em;white-space:nowrap;text-align:center;font-variant-numeric:tabular-nums;";

  return `
    <div style="box-sizing:border-box;width:100%;max-width:100%;padding:14px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);margin-bottom:14px;">
      ${PDL_UI_CFG.showActiveSlotExtras ? `
        <h4 style="margin:0 0 8px 0;">Aktív részmeccs (#${activeSlot}) — egyéni extrák (párosban is játékosonként)</h4>
        ${participants.length ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:10px;margin-bottom:14px;">
            ${participants.map(p => {
              const cleanTeam = typeof normTeam === "function" ? normTeam(p.csapat) : String(p.csapat || "").toUpperCase();
              const key = `${cleanTeam}|${p.nev}`.toLowerCase();
              const stObj = rec?.playerStats?.[key] || { d_170: 0, d_140: 0, do_100: 0, co_70: 0, extra_pont: 0 };
              return `
                <div style="box-sizing:border-box;min-width:0;padding:9px;border-radius:8px;border:1px solid var(--border,#444);background:var(--surface-elevated,#262626);font-size:0.82rem;">
                  <div style="font-weight:700;margin-bottom:6px;overflow-wrap:anywhere;">[${p.side}] ${pdlUiEsc(p.nev)} <span style="font-weight:400;color:var(--muted,#aaa);">(${pdlUiEsc(cleanTeam)})</span></div>
                  <div style="display:flex;flex-wrap:nowrap;gap:4px;align-items:stretch;width:100%;">
                    <button type="button" data-pdl12-extra-slot="${activeSlot}" data-pdl12-extra-name="${pdlUiEsc(p.nev)}" data-pdl12-extra-team="${pdlUiEsc(cleanTeam)}" data-pdl12-extra-kind="d_170" style="${extraBtnStyle}">170+ (${stObj.d_170})</button>
                    <button type="button" data-pdl12-extra-slot="${activeSlot}" data-pdl12-extra-name="${pdlUiEsc(p.nev)}" data-pdl12-extra-team="${pdlUiEsc(cleanTeam)}" data-pdl12-extra-kind="d_140" style="${extraBtnStyle}">140+ (${stObj.d_140})</button>
                    <button type="button" data-pdl12-extra-slot="${activeSlot}" data-pdl12-extra-name="${pdlUiEsc(p.nev)}" data-pdl12-extra-team="${pdlUiEsc(cleanTeam)}" data-pdl12-extra-kind="do_100" style="${extraBtnStyle}">DO100 (${stObj.do_100})</button>
                    <button type="button" data-pdl12-extra-slot="${activeSlot}" data-pdl12-extra-name="${pdlUiEsc(p.nev)}" data-pdl12-extra-team="${pdlUiEsc(cleanTeam)}" data-pdl12-extra-kind="co_70" style="${extraBtnStyle}">CO70 (${stObj.co_70})</button>
                  </div>
                  <div style="margin-top:6px;color:var(--muted,#aaa);">Extra pont: <strong>${stObj.extra_pont}</strong></div>
                </div>
              `;
            }).join("")}
          </div>
        ` : `<div style="color:var(--muted,#aaa);font-size:0.85rem;margin-bottom:12px;">Válassz csapatokat és játékosokat az extrák rögzítéséhez.</div>`}

        <hr style="border:none;border-top:1px solid var(--border,#444);margin:12px 0;" />
      ` : ""}

      ${PDL_UI_CFG.showSavedSlotsSummary ? `
        <h4 style="margin:0 0 6px 0;">Mentett részmeccsek gyűjtője (${savedList.length} / 12 részmeccs)</h4>
        <div style="font-size:0.8rem;color:var(--muted,#aaa);margin-bottom:10px;overflow-wrap:anywhere;">
          ${savedList.length ? `Mentett: ${pdlUiEsc(slotSummary)}` : "Még nincs lezárt vagy feltöltött részmeccs-JSON a gyűjtőben."}
        </div>
      ` : ""}
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        ${hasSelectedPair ? (
          isManualClosed
            ? `<button type="button" data-pdl12-action="unmark-manual-closed"
                style="padding:8px 12px;border-radius:8px;border:1px solid var(--border,#666);background:transparent;color:var(--text,#fff);font-weight:600;cursor:pointer;">
                ↩ Meccslapos lezárás visszavonása
              </button>`
            : `<button type="button" data-pdl12-action="mark-manual-closed"
                style="padding:8px 12px;border-radius:8px;border:1px solid var(--accent,#2196f3);background:rgba(33,150,243,0.14);color:var(--text,#fff);font-weight:700;cursor:pointer;">
                ✅ Meccslapból feltöltve (tovább)
              </button>`
        ) : ""}
        <button type="button" data-pdl12-action="clear-local-data"
          style="padding:8px 12px;border-radius:8px;border:1px solid #d32f2f;background:transparent;color:#ef5350;font-weight:600;cursor:pointer;">
          🧹 Helyi adatok törlése
        </button>
      </div>

      ${PDL_UI_CFG.showDebugInfo && pdlUiState.statusMsg ? `<div style="margin-top:10px;font-size:0.85rem;color:var(--accent,#2196f3);">${pdlUiEsc(pdlUiState.statusMsg)}</div>` : ""}

      ${PDL_UI_CFG.showDebugInfo && pdlUiState.mergedPreview ? `
        <div style="margin-top:12px;padding:10px;border-radius:8px;background:var(--surface-elevated,#262626);font-size:0.82rem;">
          <div><strong>Összefűzött csapatmeccs:</strong> ${pdlUiEsc(pdlUiState.mergedPreview.hazai_csapat)} vs ${pdlUiEsc(pdlUiState.mergedPreview.vendeg_csapat)} · Végeredmény: <strong>${pdlUiEsc(pdlUiState.mergedPreview.papir_vegeredmeny)}</strong> · Részmeccsek: <strong>${pdlUiEsc(pdlUiState.mergedPreview.reszmeccsek_szama)} db</strong> · Statisztikában szereplő játékosok: <strong>${pdlUiEsc(pdlUiState.mergedPreview.statisztikak.length)} fő</strong></div>
          ${previewUnreg.length ? `
            <div style="margin-top:6px;color:#ffb74d;">
              <strong>Nem nevezett játékosok (${previewUnreg.length} fő):</strong> ${pdlUiEsc(previewUnreg.map(u => `${u.nev} (${u.csapat})`).join(", "))}
            </div>
          ` : ""}
        </div>
      ` : ""}
    </div>
  `;
}

function pdlUiBindEventsOnce(containerId) {
  if (pdlUiState._bound) return;
  pdlUiState._bound = true;

  const markActive = () => {
    if (pdlUiIsUnlocked()) {
      pdlUiResetIdleTimer();
    }
  };

  window.addEventListener("pointerdown", markActive, { passive: true });
  window.addEventListener("keydown", markActive, { passive: true });
  window.addEventListener("wheel", markActive, { passive: true });
  window.addEventListener("touchstart", markActive, { passive: true });

  window.addEventListener("hashchange", () => {
    pdlUiLockOnLeave();
  });
  window.addEventListener("popstate", () => {
    pdlUiLockOnLeave();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && pdlUiIsUnlocked()) {
      if (PDL_UI_CFG.pinEnabled && !pdlUiLoadPinSession()) {
        pdlUiLockOnLeave();
        pdlRenderLeague12UI(pdlUiState.containerId);
        return;
      }
      pdlUiSyncFromWorker({ silent: false, rerender: true, forceLive: true });
    }
  });

  document.addEventListener("selectstart", ev => {
    if (ev.target && ev.target.closest("input, textarea, select, [contenteditable='true']")) return;
    const root = document.getElementById(pdlUiState.containerId || containerId);
    const inPicker = ev.target && ev.target.closest(".compact-round-scroll, .compact-round-option, .round-picker-btn");
    if ((root && root.contains(ev.target)) || inPicker) {
      ev.preventDefault();
      pdlUiClearBrowserSelection();
    }
  });

  document.addEventListener("contextmenu", ev => {
    if (ev.target && ev.target.closest("input, textarea, select, [contenteditable='true']")) return;
    const root = document.getElementById(pdlUiState.containerId || containerId);
    const inPicker = ev.target && ev.target.closest(".compact-round-scroll, .compact-round-option, .round-picker-btn");
    if ((root && root.contains(ev.target)) || inPicker) {
      pdlUiClearBrowserSelection();
    }
  });

  document.addEventListener("click", async ev => {
    if (ev.target && ev.target.closest("#scorer-back-btn")) {
      if (typeof window.scorerStopLockWatch === "function") {
        window.scorerStopLockWatch();
      }
      const activeS = (typeof sc !== "undefined" && sc?.leagueSlotNum)
        ? Number(sc.leagueSlotNum)
        : (typeof pdlBlockState !== "undefined" ? Number(pdlBlockState.activeSlot) : 0);
      if (activeS >= 1 && activeS <= 12) {
        pdlUiReleaseSlotLock(activeS, false);
      }
      return;
    }

    const root = document.getElementById(pdlUiState.containerId || containerId);
    const inModal = ev.target && ev.target.closest("#modal-backdrop, #modal-box, .modal-backdrop, .modal-box");
    const inScorer = ev.target && ev.target.closest("#view-scorer");
    if (root && !root.contains(ev.target) && !inModal && !inScorer) {
      const navTrigger = ev.target.closest("[data-view], [data-nav], nav a, nav button, header a, header button, .nav-btn, .tab-btn");
      if (navTrigger) {
        const targetView = navTrigger.getAttribute("data-view");
        if (targetView !== "league12" && targetView !== "scorer") {
          pdlUiLockOnLeave();
        }
      }
    }
    if (!root || !root.contains(ev.target)) return;

    const toggleBlkEl = ev.target.closest("[data-pdl12-toggle-block]");
    if (toggleBlkEl) {
      const bId = Number(toggleBlkEl.getAttribute("data-pdl12-toggle-block")) || 1;
      pdlUiState.openBlocks[bId] = !pdlUiState.openBlocks[bId];
      pdlRenderLeague12UI(pdlUiState.containerId);
      return;
    }

    if (ev.target.closest("#pdl12-szakasz-btn")) {
      const baseDone = pdlUiIsBaseSeasonFullyCompleted();
      const stageItems = [];
      if (!baseDone) {
        stageItems.push({ value: "alapszakasz", label: "Alapszakasz" });
      }
      stageItems.push({ value: "rajatszas", label: "Rájátszás" });

      pdlUiOpenPicker("Szakasz választása", stageItems, pdlBlockState.szakasz, picked => {
        if (!picked) return;
        const nextSzakasz = picked === "rajatszas" ? "rajatszas" : "alapszakasz";
        const changed = pdlBlockState.szakasz !== nextSzakasz;
        if (changed) pdlUiSaveCurrentPairDraft();
        pdlBlockState.szakasz = nextSzakasz;
        if (pdlBlockState.szakasz === "rajatszas" && !pdlBlockState.ag) pdlBlockState.ag = "felso";
        if (pdlBlockState.szakasz === "alapszakasz") pdlBlockState.ag = "";
        if (changed) {
          pdlUiState.userPickedRound = false;
          const openRounds = pdlUiGetAvailableRounds();
          pdlBlockState.fordulo = openRounds.length ? openRounds[0] : "";
          pdlUiResetPairingSelection();
        } else {
          if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
          if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
        }
        pdlRenderLeague12UI(pdlUiState.containerId);
      });
      return;
    }

    if (ev.target.closest("#pdl12-ag-btn")) {
      pdlUiOpenPicker("Ág választása", [
        { value: "felso", label: "Felső ág" },
        { value: "also", label: "Alsó ág" }
      ], pdlBlockState.ag || "felso", picked => {
        if (!picked) return;
        const nextAg = picked === "also" ? "also" : "felso";
        const changed = (pdlBlockState.ag || "felso") !== nextAg;
        if (changed) pdlUiSaveCurrentPairDraft();
        pdlBlockState.ag = nextAg;
        if (changed) {
          pdlUiState.userPickedRound = false;
          const openRounds = pdlUiGetAvailableRounds();
          pdlBlockState.fordulo = openRounds.length ? openRounds[0] : "";
          pdlUiResetPairingSelection();
        } else {
          if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
          if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
        }
        pdlRenderLeague12UI(pdlUiState.containerId);
      });
      return;
    }

    if (ev.target.closest("#pdl12-fordulo-btn")) {
      const openRounds = pdlUiGetAvailableRounds();
      const roundItems = openRounds.length
        ? openRounds
        : [{ value: "", label: "Minden forduló lejátszva (12/12)", disabled: true }];
      pdlUiOpenPicker("Forduló választása", roundItems, pdlBlockState.fordulo, picked => {
        if (!picked) return;
        const changed = pdlBlockState.fordulo !== picked;
        if (changed) pdlUiSaveCurrentPairDraft();
        pdlBlockState.fordulo = picked;
        pdlUiState.userPickedRound = true;
        if (changed) {
          pdlUiResetPairingSelection();
        } else if (typeof pdlOnTeamOrRoundChanged === "function") {
          pdlOnTeamOrRoundChanged(null, null);
        }
        pdlRenderLeague12UI(pdlUiState.containerId);
      });
      return;
    }

    if (ev.target.closest("#pdl12-parositas-btn")) {
      const pairs = pdlUiGetPairingsForRound(pdlBlockState.fordulo);
      const curPairVal = (pdlBlockState.hazaiCsapat && pdlBlockState.vendegCsapat)
        ? `${pdlBlockState.hazaiCsapat}|||${pdlBlockState.vendegCsapat}`
        : "";
      const pickerItems = pairs.map(p => {
        const prog = pdlUiGetPairProgressInfo(pdlBlockState.fordulo, p.hazai, p.vendeg);
        return { value: p.value, label: p.label, badge: prog.badge, disabled: prog.isFinished };
      });
      pdlUiOpenPicker(
        `Párosítások (${pdlBlockState.fordulo || "—"})`,
        pickerItems,
        curPairVal,
        picked => {
          if (!picked || !picked.includes("|||")) return;
          const [hPicked, vPicked] = picked.split("|||");
          const prog = pdlUiGetPairProgressInfo(pdlBlockState.fordulo, hPicked, vPicked);
          if (prog.isFinished) return;
          pdlUiSwitchPairing(hPicked, vPicked);
          pdlRenderLeague12UI(pdlUiState.containerId);
        }
      );
      return;
    }

    const pickPlayerBtn = ev.target.closest("[data-pdl12-pick-id]");
    if (pickPlayerBtn && !pickPlayerBtn.disabled) {
      if (!pdlUiHasSelectedContext()) return;
      const pickId = pickPlayerBtn.getAttribute("data-pdl12-pick-id");
      const meta = PDL_UI_PICK_CACHE.get(pickId);
      if (!meta) return;
      const { side, bNum, pNum, teamName } = meta;
      pdlUiOpenPlayerPicker(side, bNum, pNum, teamName, bNum === 1);
      return;
    }

    const actionEl = ev.target.closest("[data-pdl12-action]");
    if (actionEl) {
      const act = actionEl.getAttribute("data-pdl12-action");
      if (act === "mark-manual-closed") {
        pdlUiOpenManualClosePinModal();
        return;
      }
      if (act === "unmark-manual-closed") {
        if (!pdlBlockState.hazaiCsapat || !pdlBlockState.vendegCsapat) return;
        pdlUiSetPairManuallyClosed(pdlBlockState.fordulo, pdlBlockState.hazaiCsapat, pdlBlockState.vendegCsapat, false);
        pdlUiSetStatus("A párosítás meccslapos lezárása visszavonva.");
        return;
      }
      if (act === "seed-test-12") {
        pdlUiSeedAll12TestMatches();
        return;
      }
      if (act === "seed-test-round") {
        await pdlUiSeedRoundMatches();
        return;
      }
      if (act === "clear-local-data") {
        pdlUiOpenClearLocalPinModal();
        return;
      }
      if (act === "unlock") {
        const inp = document.getElementById("pdl12-pin-code-field");
        const attempt = inp ? inp.value : pdlUiState.pinInput;
        pdlUiState.pinInput = attempt;
        const pinOk = typeof pdlUnlock === "function"
          ? Boolean(pdlUnlock(attempt, () => {}))
          : (String(attempt).trim() === "1234");
        if (pinOk) {
          pdlUiState.sessionUnlocked = true;
          pdlUiSavePinSession(true);
          pdlUiState.pinError = "";
          pdlUiState.pinInput = "";
          pdlUiResetIdleTimer();
          pdlUiStartLineupSyncTimer();
          pdlUiSyncFromWorker({ silent: false, rerender: true, forceLive: true });
        } else {
          pdlUiState.sessionUnlocked = false;
          pdlUiSavePinSession(false);
          pdlUiState.pinError = "Hibás PIN-kód.";
          pdlUiClearIdleTimer();
          pdlUiStopLineupSyncTimer();
        }
        pdlRenderLeague12UI(pdlUiState.containerId);
        return;
      }
    }

    const uploadSlotEl = ev.target.closest("[data-pdl12-upload-slot]");
    if (uploadSlotEl && !uploadSlotEl.disabled) {
      const sNum = Number(uploadSlotEl.getAttribute("data-pdl12-upload-slot")) || 1;
      if (pdlUiIsSlotUploaded(sNum)) return;
      pdlUiRunMergeAndUpload(sNum, { skipDownload: true });
      return;
    }

    const selSlotEl = ev.target.closest("[data-pdl12-select-slot]");
    if (selSlotEl) {
      if (!pdlUiHasSelectedContext() || selSlotEl.disabled) return;
      const sNum = Number(selSlotEl.getAttribute("data-pdl12-select-slot")) || 1;
      const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(sNum) : null;
      if (rec && (rec.status === "completed" || rec.status === "forfeit_missing")) return;

      await pdlUiSyncFromWorker({ silent: false, rerender: false, forceLive: true });

      const latestRec = typeof pdlGetSlot === "function" ? pdlGetSlot(sNum) : null;
      if (latestRec && (latestRec.status === "completed" || latestRec.status === "forfeit_missing")) {
        pdlRenderLeague12UI(pdlUiState.containerId);
        return;
      }

      const openSlotInScorer = () => {
        pdlBlockState.activeSlot = sNum;
        pdlUiSaveCurrentPairDraft();
        if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
        if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
        pdlUiSyncToLegacyScorer(sNum);
      };

      const lockRes = await pdlUiAcquireSlotLock(sNum, false);
      if (!lockRes.ok && lockRes.locked) {
        pdlRenderLeague12UI(pdlUiState.containerId);
        pdlUiOpenTakeoverModal(sNum, async () => {
          await pdlUiAcquireSlotLock(sNum, true);
          openSlotInScorer();
        });
        return;
      }

      openSlotInScorer();
      return;
    }

    const forfeitSlotEl = ev.target.closest("[data-pdl12-forfeit-slot]");
    if (forfeitSlotEl) {
      if (!pdlUiHasSelectedContext() || forfeitSlotEl.disabled) return;
      const sNum = Number(forfeitSlotEl.getAttribute("data-pdl12-forfeit-slot")) || 1;
      if (typeof pdlApplyMissingForfeit === "function") {
        const r = pdlApplyMissingForfeit(sNum);
        if (r.ok) {
          const rec = pdlGetSlot(sNum);
          const jsonObj = typeof pdlBuildSlotJson === "function" ? pdlBuildSlotJson(rec) : null;
          if (jsonObj && typeof pdlSaveSlotJsonLocally === "function") pdlSaveSlotJsonLocally(jsonObj);
          pdlUiSaveCurrentPairDraft();
          pdlUiPushLineupToWorker();
          pdlUiReleaseSlotLock(sNum, true);
          pdlUiSetStatus(`#${sNum}. részmeccs lezárva játék nélkül (${r.eredmeny}).`);
        }
      }
      return;
    }

    const extraEl = ev.target.closest("[data-pdl12-extra-slot]");
    if (extraEl && typeof pdlAddPlayerExtra === "function") {
      const sNum = Number(extraEl.getAttribute("data-pdl12-extra-slot")) || 1;
      const pName = extraEl.getAttribute("data-pdl12-extra-name") || "";
      const pTeam = extraEl.getAttribute("data-pdl12-extra-team") || "";
      const kind = extraEl.getAttribute("data-pdl12-extra-kind") || "";
      pdlAddPlayerExtra(sNum, pName, pTeam, kind, 1);
      pdlUiSaveCurrentPairDraft();
      pdlRenderLeague12UI(pdlUiState.containerId);
    }
  });
}

function pdlRenderLeague12UI(containerId = PDL_UI_CFG.defaultContainerId) {
  PDL_UI_PICK_CACHE.clear();
  pdlUiState.containerId = containerId;
  pdlUiBindEventsOnce(containerId);
  const host = document.getElementById(containerId);
  if (!host) return;
  host.style.display = "block";

  if (!pdlUiIsUnlocked()) {
    pdlUiClearIdleTimer();
    pdlUiStopLineupSyncTimer();
    host.innerHTML = pdlUiRenderLockScreen();
    return;
  }

  pdlUiResetIdleTimer();
  pdlUiStartLineupSyncTimer();

  if (typeof pdlBlockState !== "undefined") {
    if (pdlBlockState.szakasz !== "rajatszas" && pdlUiIsBaseSeasonFullyCompleted()) {
      const hasPlayoffRounds = Array.from(cachedContext?.calendarByRound?.keys?.() || [])
        .some(k => pdlUiIsPlayoffText(k));
      if (hasPlayoffRounds) {
        pdlBlockState.szakasz = "rajatszas";
        if (!pdlBlockState.ag) pdlBlockState.ag = "felso";
        pdlUiState.userPickedRound = false;
        pdlUiSwitchPairing("", "");
      }
    }

    const openRounds = pdlUiGetAvailableRounds();
    const curRound = pdlBlockState.fordulo || "";
    const curRoundDone = curRound ? pdlUiIsRoundFullyCompleted(curRound) : false;
    const curRoundInOpen = openRounds.some(r => r.toLowerCase() === curRound.toLowerCase());

    if (!curRound || curRoundDone || !curRoundInOpen) {
      if (openRounds.length) {
        pdlBlockState.fordulo = openRounds[0];
        pdlUiSwitchPairing("", "");
      } else {
        pdlBlockState.fordulo = "";
        if (pdlBlockState.hazaiCsapat || pdlBlockState.vendegCsapat) {
          pdlUiSwitchPairing("", "");
        } else if (typeof pdlPersistBlockState === "function") {
          pdlPersistBlockState();
        }
        pdlUiState.statusMsg = "Ebben a szakaszban / ágban már minden forduló lejátszásra került (12/12).";
      }
    } else if (
      !pdlUiState.userPickedRound &&
      openRounds.length &&
      curRound.toLowerCase() !== openRounds[0].toLowerCase() &&
      !pdlUiHasRoundStarted(curRound)
    ) {
      pdlBlockState.fordulo = openRounds[0];
      pdlUiSwitchPairing("", "");
    } else if (pdlBlockState.hazaiCsapat && pdlBlockState.vendegCsapat) {
      const finishedOnServer = pdlUiIsPairingFinishedOnServer(
        pdlBlockState.fordulo,
        pdlBlockState.hazaiCsapat,
        pdlBlockState.vendegCsapat
      );
      if (finishedOnServer) {
        pdlUiSwitchPairing("", "");
        pdlUiState.statusMsg = "A korábban megnyitott párosítás időközben lezárult (12/12) — válassz új párosítást.";
      }
    }
  }

  pdlUiSyncExistingMatchesIntoSlots();
  pdlUiSyncAutoOpenBlocks();

  host.innerHTML = `
    <div class="pdl12-wrapper" style="box-sizing:border-box;width:100%;max-width:100%;overflow-x:clip;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">
      ${pdlUiRenderLineupAndSwaps()}
      ${pdlUiRender12Grid()}
      ${pdlUiRenderActiveSlotExtrasAndMerge()}
    </div>
  `;
}
