// js/league12_ui.js
// Vékony UI-réteg: PIN-zárolás, modálok, pickerek, 3 blokk / 12 slot renderelés és eseménykezelés.

const pdlUiState = {
  containerId: PDL_UI_CFG.defaultContainerId,
  sessionUnlocked: pdlUiLoadPinSession(),
  userPickedRound: false,
  pinInput: "",
  pinError: "",
  statusMsg: "",
  uploadingSlotNum: null,
  mergedPreview: pdlUiLoadSavedMergedPreview(),
  loadedSlotJsons: pdlUiLoadUploadedJsons(),
  uploadedSlotBadges: pdlUiLoadUploadedSlotBadges(),
  manualClosedPairs: pdlUiLoadManualClosedPairs(),
  customPlayersByTeam: pdlUiLoadCustomRosterMap(),
  openBlocks: { 1: true, 2: false, 3: false },
  scorerBridge: null,
  _bound: false
};

window.pdlRegisterScorerBridge = function pdlRegisterScorerBridge(bridgeObj) {
  pdlUiState.scorerBridge = bridgeObj && typeof bridgeObj === "object" ? bridgeObj : null;
};

function pdlUiEsc(val) {
  if (typeof esc === "function") return esc(val);
  return String(val || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function pdlUiIsUnlocked() {
  if (!pdlUiState.sessionUnlocked) return false;
  if (typeof pdlPinState !== "undefined" && !pdlPinState.unlocked) pdlPinState.unlocked = true;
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
  if (!pdlUiIsUnlocked()) return;
  pdlUiSavePinSession(true);
  pdlUiIdleTimerId = setTimeout(() => {
    pdlUiIdleTimerId = null;
    pdlUiLockOnLeave();
    const host = document.getElementById(pdlUiState.containerId);
    if (host && host.offsetParent !== null) pdlRenderLeague12UI(pdlUiState.containerId);
  }, PDL_UI_CFG.idleTimeoutMs);
}

function pdlUiLockOnLeave() {
  pdlUiClearIdleTimer();
  pdlUiStopLineupSyncTimer();
  pdlUiSavePinSession(false);
  pdlUiState.sessionUnlocked = false;
  pdlUiState.userPickedRound = false;
  pdlUiState.pinInput = "";
  pdlUiState.pinError = "";
  if (typeof pdlPinState !== "undefined") pdlPinState.unlocked = false;
  if (typeof pdlLockNow === "function") { try { pdlLockNow(); } catch {} }
}

function pdlUiSetStatus(msg) {
  pdlUiState.statusMsg = String(msg || "");
  pdlRenderLeague12UI(pdlUiState.containerId);
}

function pdlUiRefreshLeagueViews() {
  if (typeof recomputeAndRenderAll === "function") { recomputeAndRenderAll(); return; }
  for (const fn of [renderHome, renderCsapat, renderMatches, renderRanglista, renderRekord, renderVs, renderSchedule]) {
    if (typeof fn === "function") fn();
  }
}

function pdlUiClearBrowserSelection() {
  try {
    const sel = window.getSelection ? window.getSelection() : null;
    if (sel && typeof sel.removeAllRanges === "function") sel.removeAllRanges();
  } catch {}
}

function pdlUiGetPickerBtnStyle(hasSelection, extraCss = "") {
  const activeHighlight = hasSelection ? "border-color:var(--accent,#8b4513);background:rgba(139,69,19,0.12);" : "";
  return `box-sizing:border-box;width:100%;display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:8px;border:1px solid var(--menu-border,var(--border,#555));background:var(--surface-elevated,#262626);color:var(--text,#fff);font-size:0.84rem;font-weight:700;cursor:pointer;text-align:left;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;${activeHighlight}${extraCss}`;
}

function pdlUiHasScore(eredmenyStr) {
  const s = String(eredmenyStr || "").trim();
  if (!s || s === "0:0" || s === "0 : 0") return false;
  const parts = s.split(":").map(x => Number(x.trim()));
  return parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1]) && (parts[0] > 0 || parts[1] > 0);
}

function pdlUiOpenClearLocalPinModal() {
  const executeClear = () => {
    if (!confirm("Biztosan törlöd az összes helyben tárolt régi meccset és tesztadatot erről az eszközről?")) return;
    pdlUiClearAllLocalMatchData();
  };

  if (typeof openModal === "function") {
    openModal(
      "Helyi adatok törlése",
      `
        <div style="display:flex;flex-direction:column;gap:8px;text-align:left;">
          <div style="font-size:0.84rem;color:var(--muted,#aaa);line-height:1.4;">A mentett részmeccsek gyűjtőjének és a helyi adatoknak a törléséhez add meg a jelszót.</div>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;">
            <span>Jelszó</span>
            <input id="pdl12-clear-local-pin" type="text" inputmode="numeric" maxlength="8"
              autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
              data-lpignore="true" data-form-type="other" placeholder="••••"
              style="padding:8px 10px;border-radius:8px;border:1px solid var(--border,#666);background:var(--surface-elevated,#262626);color:var(--text,#fff);" />
          </label>
          <div id="pdl12-clear-local-err" style="display:none;color:#ef5350;font-size:0.8rem;font-weight:700;">Hibás jelszó!</div>
        </div>
      `,
      `<button type="button" class="btn-secondary" id="pdl12-clear-local-cancel">Mégse</button><button type="button" id="pdl12-clear-local-ok" style="padding:8px 14px;border-radius:8px;border:none;background:#c62828;color:#fff;font-weight:700;cursor:pointer;">Tovább</button>`
    );

    const modalRoot = document.getElementById("modal-box") || document.getElementById("modal-backdrop") || document;
    const pinInp = modalRoot.querySelector("#pdl12-clear-local-pin");
    const errEl = modalRoot.querySelector("#pdl12-clear-local-err");
    if (pinInp) setTimeout(() => pinInp.focus(), 50);
    modalRoot.querySelector("#pdl12-clear-local-cancel")?.addEventListener("click", ev => { ev.preventDefault(); if (typeof closeModal === "function") closeModal(); });
    const submitPin = () => {
      if (String(pinInp?.value || "").trim() !== PDL_UI_CFG.clearLocalPin) {
        if (errEl) errEl.style.display = "block";
        pinInp?.focus();
        pinInp?.select();
        return;
      }
      if (typeof closeModal === "function") closeModal();
      executeClear();
    };
    modalRoot.querySelector("#pdl12-clear-local-ok")?.addEventListener("click", ev => { ev.preventDefault(); submitPin(); });
    pinInp?.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); submitPin(); } });
    return;
  }

  const attempt = prompt("A helyi adatok törléséhez add meg a jelszót:");
  if (attempt === null) return;
  if (String(attempt).trim() !== PDL_UI_CFG.clearLocalPin) { alert("Hibás jelszó!"); return; }
  executeClear();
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
        : (isSpecial ? "background:rgba(33,150,243,0.14);border-left:4px solid var(--accent,#2196f3);font-weight:800;"
          : (isSel ? "background:rgba(139,69,19,0.2);border-left:4px solid var(--accent,#8b4513);font-weight:900;" : ""));
      return `<button type="button" class="compact-round-option ${isSel ? "active" : ""}" data-pdl12-pick-idx="${idx}" data-pdl12-disabled="${isDisabled ? "1" : "0"}" style="${extraStyle}"><span>${pdlUiEsc(lbl)}</span><span data-pdl12-mark="1">${pdlUiEsc(badgeText || (isSel ? "✓ Kiválasztva" : ""))}</span></button>`;
    }).join("");

    openModal(pdlUiEsc(title), `<div class="compact-round-scroll">${optionsHtml || `<div class="muted">Nincs elérhető elem.</div>`}</div>`, `<button type="button" class="btn-secondary" id="pdl12-modal-close">Bezár</button>`);
    const modalRoot = document.getElementById("modal-box") || document.getElementById("modal-backdrop") || document;
    modalRoot.querySelector("#pdl12-modal-close")?.addEventListener("click", ev => { ev.preventDefault(); if (typeof closeModal === "function") closeModal(); });
    modalRoot.querySelectorAll("[data-pdl12-pick-idx]").forEach(btn => {
      if (btn.getAttribute("data-pdl12-disabled") === "1") return;
      btn.addEventListener("click", ev => {
        ev.preventDefault();
        const chosen = items[Number(btn.getAttribute("data-pdl12-pick-idx"))];
        const pickedVal = typeof chosen === "string" ? chosen : (chosen?.value ?? "");
        setTimeout(() => { if (typeof closeModal === "function") closeModal(); onSelect(pickedVal); }, PDL_UI_CFG.selectionHoldMs);
      });
    });
    return;
  }
  const fallback = prompt(`${title}\n${items.map(i => (typeof i === "string" ? i : i.label)).join(", ")}`, currentValue || "");
  if (fallback !== null) onSelect(fallback);
}

function pdlUiOpenNewPlayerModal(teamName, onAdded) {
  const teamClean = pdlUiNormTeam(teamName || "");
  if (!teamClean) { pdlUiSetStatus("Előbb válassz csapatot."); return; }
  if (typeof openModal === "function") {
    openModal(
      `+ Új játékos megadása (${teamClean})`,
      `<div style="display:flex;flex-direction:column;gap:8px;text-align:left;"><input id="pdl12-new-player-name" type="text" placeholder="Teljes név *" /><input id="pdl12-new-player-nick" type="text" placeholder="Becenév" /><div id="pdl12-new-player-err" style="color:#ef5350;font-size:0.8rem;"></div></div>`,
      `<button type="button" class="btn-secondary" id="pdl12-new-player-cancel">Mégse</button><button type="button" class="btn-primary" id="pdl12-new-player-save">Hozzáadás</button>`
    );
    const modalRoot = document.getElementById("modal-box") || document.getElementById("modal-backdrop") || document;
    modalRoot.querySelector("#pdl12-new-player-cancel")?.addEventListener("click", () => closeModal && closeModal());
    modalRoot.querySelector("#pdl12-new-player-save")?.addEventListener("click", () => {
      const nev = String(modalRoot.querySelector("#pdl12-new-player-name")?.value || "").trim();
      if (!nev) { const e = modalRoot.querySelector("#pdl12-new-player-err"); if (e) e.textContent = "Add meg a nevet."; return; }
      const created = pdlUiAddCustomPlayerToTeam(teamClean, { nev, becenev: modalRoot.querySelector("#pdl12-new-player-nick")?.value || "" });
      if (typeof closeModal === "function") closeModal();
      if (created && typeof onAdded === "function") onAdded(created.nev);
    });
  }
}

function pdlUiRenderLockScreen() {
  return `
    <div class="pdl12-lock-box" style="padding:20px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);margin:12px auto;">
      <h3 style="margin-top:0;">Fordulók</h3>
      <p style="color:var(--muted,#aaa);font-size:0.92rem;">A Fordulók menü megnyitásához add meg a PIN-kódot.</p>
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
        <input id="pdl12-pin-code-field" type="text" inputmode="numeric" maxlength="8" autocomplete="off" data-lpignore="true" data-form-type="other" placeholder="PIN-kód (alap: 1234)" value="${pdlUiEsc(pdlUiState.pinInput)}" style="flex:1;min-width:140px;padding:10px;border-radius:8px;" />
        <button type="button" data-pdl12-action="unlock" style="padding:10px 16px;border-radius:8px;border:none;background:var(--accent,#2196f3);color:#fff;font-weight:600;cursor:pointer;">Feloldás</button>
      </div>
      ${pdlUiState.pinError ? `<div style="color:#ef5350;margin-top:8px;">${pdlUiEsc(pdlUiState.pinError)}</div>` : ""}
    </div>
  `;
}

function pdlUiRenderLineupAndSwaps() {
  const stRef = pdlBlockState;
  const alreadyCompleted = typeof pdlIsCurrentTeamMatchupCompleted === "function" ? pdlIsCurrentTeamMatchupCompleted() : false;
  const currentPairLabel = (stRef.hazaiCsapat && stRef.vendegCsapat) ? `${stRef.hazaiCsapat} vs ${stRef.vendegCsapat}` : "— Válassz párosítást —";

  return `
    <div style="padding:14px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);margin-bottom:14px;">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:12px;">
        <button type="button" id="pdl12-szakasz-btn" style="${pdlUiGetPickerBtnStyle(true)}"><span>${stRef.szakasz === "rajatszas" ? "Rájátszás" : "Alapszakasz"}</span><span>▾</span></button>
        ${stRef.szakasz === "rajatszas" ? `<button type="button" id="pdl12-ag-btn" style="${pdlUiGetPickerBtnStyle(true)}"><span>${stRef.ag === "also" ? "Alsó ág" : "Felső ág"}</span><span>▾</span></button>` : ""}
        <button type="button" id="pdl12-fordulo-btn" style="${pdlUiGetPickerBtnStyle(Boolean(stRef.fordulo))}"><span>${pdlUiEsc(stRef.fordulo)}</span><span>▾</span></button>
        <button type="button" id="pdl12-parositas-btn" style="${pdlUiGetPickerBtnStyle(Boolean(stRef.hazaiCsapat && stRef.vendegCsapat))}"><span>${pdlUiEsc(currentPairLabel)}</span><span>▾</span></button>
      </div>
      ${alreadyCompleted ? `<div style="padding:10px;border-radius:8px;background:var(--surface-elevated,#262626);">Ez a párosítás már lejátszott.</div>` : PDL_BLOCKS_CFG.blocks.map(blk => {
        const isOpen = Boolean(pdlUiState.openBlocks[blk.id]);
        return `<div style="padding:10px;border:1px solid var(--border,#383838);border-radius:8px;background:var(--surface-elevated,#262626);margin-bottom:8px;">
          <button type="button" data-pdl12-toggle-block="${blk.id}" style="width:100%;display:flex;justify-content:space-between;background:transparent;border:none;color:inherit;font-weight:700;cursor:pointer;"><span>${pdlUiEsc(blk.label)}</span><span>${isOpen ? "▾" : "▸"}</span></button>
          ${isOpen ? ["hazai", "vendeg"].map(side => [1, 2, 3].map(pos => {
            const teamName = side === "hazai" ? stRef.hazaiCsapat : stRef.vendegCsapat;
            const curVal = stRef.lineups?.[side]?.[blk.id]?.[pos] || "";
            const pickId = `pdl12_pick_${++pdlUiPickSeq}`;
            PDL_UI_PICK_CACHE.set(pickId, { side, bNum: blk.id, pNum: pos, teamName });
            return `<button type="button" data-pdl12-pick-id="${pickId}" style="${pdlUiGetPickerBtnStyle(Boolean(curVal), "margin-top:6px;")}"><span>${side.toUpperCase()} ${pos}.: ${pdlUiEsc(curVal || "— Válassz —")}</span><span>▾</span></button>`;
          }).join("")).join("") : ""}
        </div>`;
      }).join("")}
    </div>
  `;
}

function pdlUiRender12Grid() {
  const stRef = pdlBlockState;
  return `
    <div style="padding:14px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <strong>12 részmeccs</strong>
        ${PDL_UI_CFG.showTestButtons ? `<div style="display:flex;gap:6px;"><button type="button" data-pdl12-action="seed-test-12">📤 Teszt: 12 meccs</button><button type="button" data-pdl12-action="seed-test-round">⚡ Teszt: forduló</button></div>` : ""}
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;">
        ${Array.from({ length: 12 }, (_, i) => i + 1).map(slotNum => {
          const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(slotNum) : null;
          if (!rec) return "";
          const isDone = rec.status === "completed" || rec.status === "forfeit_missing";
          const isUploaded = isDone && pdlUiIsSlotUploaded(slotNum);
          return `<div style="padding:10px;border-radius:8px;border:1px solid var(--border,#444);background:var(--surface-elevated,#262626);">
            <div><strong>#${slotNum}</strong> · ${pdlUiEsc(rec.eredmeny || "0:0")}</div>
            <div style="font-size:0.84rem;">${pdlUiEsc(rec.hazai)} vs ${pdlUiEsc(rec.vendeg)}</div>
            <div style="margin-top:6px;">${isDone ? (isUploaded ? "Szerverre feltöltve" : `<button type="button" data-pdl12-upload-slot="${slotNum}">Feltöltés</button>`) : `<button type="button" data-pdl12-select-slot="${slotNum}">Kiválaszt</button>`}</div>
          </div>`;
        }).join("")}
      </div>
    </div>
  `;
}

function pdlUiRenderActiveSlotExtrasAndMerge() {
  const hasSelectedPair = Boolean(pdlBlockState.hazaiCsapat && pdlBlockState.vendegCsapat);
  const isManualClosed = hasSelectedPair && pdlUiIsPairManuallyClosed(pdlBlockState.fordulo, pdlBlockState.hazaiCsapat, pdlBlockState.vendegCsapat);
  return `
    <div style="padding:14px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);">
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        ${hasSelectedPair ? `<button type="button" data-pdl12-action="${isManualClosed ? "unmark-manual-closed" : "mark-manual-closed"}">${isManualClosed ? "↩ Meccslapos lezárás visszavonása" : "✅ Meccslapból feltöltve (tovább)"}</button>` : ""}
        <button type="button" data-pdl12-action="clear-local-data" style="padding:8px 12px;border-radius:8px;border:1px solid #d32f2f;background:transparent;color:#ef5350;font-weight:600;cursor:pointer;">🧹 Helyi adatok törlése</button>
      </div>
      ${PDL_UI_CFG.showDebugInfo && pdlUiState.statusMsg ? `<div style="margin-top:8px;">${pdlUiEsc(pdlUiState.statusMsg)}</div>` : ""}
    </div>
  `;
}

function pdlUiBindEventsOnce(containerId) {
  if (pdlUiState._bound) return;
  pdlUiState._bound = true;

  document.addEventListener("click", async ev => {
    const root = document.getElementById(pdlUiState.containerId || containerId);
    if (!root || !root.contains(ev.target)) return;

    const toggleBlkEl = ev.target.closest("[data-pdl12-toggle-block]");
    if (toggleBlkEl) {
      const bId = Number(toggleBlkEl.getAttribute("data-pdl12-toggle-block")) || 1;
      pdlUiState.openBlocks[bId] = !pdlUiState.openBlocks[bId];
      pdlRenderLeague12UI(pdlUiState.containerId);
      return;
    }

    const pickPlayerBtn = ev.target.closest("[data-pdl12-pick-id]");
    if (pickPlayerBtn) {
      const meta = PDL_UI_PICK_CACHE.get(pickPlayerBtn.getAttribute("data-pdl12-pick-id"));
      if (!meta) return;
      const roster = pdlUiGetRosterForTeam(meta.teamName);
      pdlUiOpenPicker("Játékos választása", [...roster.map(n => ({ value: n, label: n })), { value: "__ADD_NEW_PLAYER__", label: "+ Új játékos megadása...", special: true }], "", picked => {
        if (picked === "__ADD_NEW_PLAYER__") {
          pdlUiOpenNewPlayerModal(meta.teamName, added => { pdlBlockState.lineups[meta.side][meta.bNum][meta.pNum] = added; pdlUiSaveCurrentPairDraft(); pdlUiPushLineupToWorker(); pdlRenderLeague12UI(pdlUiState.containerId); });
          return;
        }
        pdlBlockState.lineups[meta.side][meta.bNum][meta.pNum] = picked;
        pdlUiSaveCurrentPairDraft();
        pdlUiPushLineupToWorker();
        pdlRenderLeague12UI(pdlUiState.containerId);
      });
      return;
    }

    const actionEl = ev.target.closest("[data-pdl12-action]");
    if (actionEl) {
      const act = actionEl.getAttribute("data-pdl12-action");
      if (act === "clear-local-data") { pdlUiOpenClearLocalPinModal(); return; }
      if (act === "seed-test-12") { pdlUiSeedAll12TestMatches(); return; }
      if (act === "seed-test-round") { await pdlUiSeedRoundMatches(); return; }
      if (act === "mark-manual-closed") { pdlUiSetPairManuallyClosed(pdlBlockState.fordulo, pdlBlockState.hazaiCsapat, pdlBlockState.vendegCsapat, true); pdlUiSwitchPairing("", ""); return; }
      if (act === "unmark-manual-closed") { pdlUiSetPairManuallyClosed(pdlBlockState.fordulo, pdlBlockState.hazaiCsapat, pdlBlockState.vendegCsapat, false); pdlRenderLeague12UI(pdlUiState.containerId); return; }
      if (act === "unlock") {
        const attempt = document.getElementById("pdl12-pin-code-field")?.value || "";
        const pinOk = typeof pdlUnlock === "function" ? Boolean(pdlUnlock(attempt, () => {})) : (String(attempt).trim() === "1234");
        if (pinOk) { pdlUiState.sessionUnlocked = true; pdlUiSavePinSession(true); pdlUiState.pinError = ""; pdlUiResetIdleTimer(); pdlUiStartLineupSyncTimer(); }
        else { pdlUiState.sessionUnlocked = false; pdlUiSavePinSession(false); pdlUiState.pinError = "Hibás PIN-kód."; }
        pdlRenderLeague12UI(pdlUiState.containerId);
      }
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
  if (!pdlUiIsUnlocked()) { pdlUiClearIdleTimer(); pdlUiStopLineupSyncTimer(); host.innerHTML = pdlUiRenderLockScreen(); return; }
  pdlUiResetIdleTimer();
  pdlUiStartLineupSyncTimer();
  host.innerHTML = `<div>${pdlUiRenderLineupAndSwaps()}${pdlUiRender12Grid()}${pdlUiRenderActiveSlotExtrasAndMerge()}</div>`;
}
