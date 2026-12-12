// js/league12_ui.js
// Önáló UI-réteg a 12 meccses, 3 zárt blokkos (1-4, 5-8, 9-12), blokkhatári cserés,
// "???" hiányzó játékos (2:0), PIN-zárolós és JSON-összefűzős funkciókhoz.
// Visszafelé kompatibilis: nem írja felül a meglévő nézeteket és adatbetöltést.

const PDL_UI_CFG = Object.freeze({
  defaultContainerId: "pdl-league12-root",
  mergedStorageKey: "pdl_merged_12_latest_v1"
});

const pdlUiState = {
  containerId: PDL_UI_CFG.defaultContainerId,
  pinInput: "",
  pinError: "",
  newPinInput: "",
  newPinMsg: "",
  statusMsg: "",
  mergedPreview: null,
  loadedSlotJsons: [],
  openBlocks: { 1: true, 2: false, 3: false },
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
  if (typeof pdlPinState !== "undefined") return Boolean(pdlPinState.unlocked);
  return true;
}

function pdlUiSetStatus(msg) {
  pdlUiState.statusMsg = String(msg || "");
  pdlRenderLeague12UI(pdlUiState.containerId);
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

function pdlUiGetAvailableRounds() {
  const list = [];
  const seen = new Set();
  if (typeof cachedContext !== "undefined" && cachedContext.calendarByRound) {
    for (const key of cachedContext.calendarByRound.keys()) {
      const label = key.replace(/\b\w/g, ch => ch.toLocaleUpperCase("hu"));
      if (!seen.has(label.toLowerCase())) {
        seen.add(label.toLowerCase());
        list.push(label);
      }
    }
  }
  for (let i = 1; i <= 13; i++) {
    const def = `${i}. Forduló`;
    if (!seen.has(def.toLowerCase())) {
      seen.add(def.toLowerCase());
      list.push(def);
    }
  }
  return list;
}

function pdlUiCollectSavedSlotJsons() {
  const bySlot = new Map();
  if (typeof pdlBlockState !== "undefined" && pdlBlockState.slots) {
    for (let s = 1; s <= 12; s++) {
      const rec = pdlBlockState.slots[s];
      if (!rec) continue;
      if (rec.status === "completed" || rec.status === "forfeit_missing") {
        if (typeof pdlBuildSlotJson === "function") {
          bySlot.set(s, pdlBuildSlotJson(rec));
        }
      }
    }
  }
  for (const item of pdlUiState.loadedSlotJsons) {
    if (item && item.reszmeccs_sorszam) {
      bySlot.set(Number(item.reszmeccs_sorszam), item);
    }
  }
  return Array.from(bySlot.values()).sort((a, b) => (Number(a.reszmeccs_sorszam) || 99) - (Number(b.reszmeccs_sorszam) || 99));
}

function pdlUiSyncToLegacyScorer(slotNum) {
  const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(slotNum) : null;
  if (!rec) return;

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

  const root = document.getElementById(pdlUiState.containerId);
  const legacyOut = document.getElementById("scorer-out");
  if (root) root.style.display = "none";
  if (legacyOut) {
    legacyOut.style.display = "block";
    if (!legacyOut.innerHTML.trim() && typeof window.renderScorer === "function") {
      window.renderScorer();
    }
  }

  if (typeof window.setView === "function" && typeof st !== "undefined" && st.view !== "scorer") {
    window.setView("scorer");
  }

  if (pdlUiState.scorerBridge && typeof pdlUiState.scorerBridge.render === "function") {
    requestAnimationFrame(() => pdlUiState.scorerBridge.render());
  } else if (typeof window.renderScorer === "function") {
    requestAnimationFrame(() => window.renderScorer());
  }
}

function pdlUiRenderLockScreen() {
  const remainingSec = typeof pdlPinState !== "undefined"
    ? Math.max(0, Math.ceil((PDL_PIN_CFG.idleTimeoutMs - (Date.now() - pdlPinState.lastActivityAt)) / 1000))
    : 0;

  return `
    <div class="pdl12-lock-box" style="box-sizing:border-box;max-width:100%;padding:20px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);margin:12px auto;">
      <h3 style="margin-top:0;">12 meccses ligamód — PIN-zárolva</h3>
      <p style="color:var(--muted,#aaa);font-size:0.92rem;">
        Nyilvános helyen a véletlen vagy illetéktelen módosítás megelőzése érdekében a rögzítő zárolva van.
        ${remainingSec > 0 ? `<br><span>Legutóbbi aktivitás óta eltelt idő védett.</span>` : ""}
      </p>
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
        <input id="pdl12-pin-input" type="password" inputmode="numeric" maxlength="8"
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

function pdlUiRenderLineupAndSwaps() {
  const stRef = pdlBlockState;
  const teams = pdlUiGetAvailableTeams();
  const rounds = pdlUiGetAvailableRounds();
  const hRoster = typeof pdlGetTeamRoster === "function" ? pdlGetTeamRoster(stRef.hazaiCsapat) : ["???"];
  const vRoster = typeof pdlGetTeamRoster === "function" ? pdlGetTeamRoster(stRef.vendegCsapat) : ["???"];

  const renderSelectOpts = (opts, currentVal, includeEmpty = false) => {
    const arr = includeEmpty ? ["", ...opts] : opts;
    return arr.map(opt => {
      const sel = String(opt) === String(currentVal) ? "selected" : "";
      const label = opt === "" ? "— Válassz —" : opt;
      return `<option value="${pdlUiEsc(opt)}" ${sel}>${pdlUiEsc(label)}</option>`;
    }).join("");
  };

  const renderPosStack = (side, blockNum, canSwap) => {
    const roster = side === "hazai" ? hRoster : vRoster;
    const posMap = stRef.lineups[side][blockNum] || { 1: "", 2: "", 3: "" };
    const sideLabel = side === "hazai" ? `Hazai (${stRef.hazaiCsapat || "—"})` : `Vendég (${stRef.vendegCsapat || "—"})`;
    const hintText = blockNum === 1
      ? "Kezdő (1–4. meccs, csere nélkül)"
      : blockNum === 2
        ? "2. blokk (5–8.) — csere ezen a sorszámon"
        : "3. blokk (9–12.) — a már cserélt pozíció fix";

    return `
      <div style="margin-bottom:12px;max-width:100%;">
        <div style="font-size:0.85rem;font-weight:600;margin-bottom:6px;overflow-wrap:anywhere;">${pdlUiEsc(sideLabel)} — <span style="font-weight:400;color:var(--muted,#aaa);">${pdlUiEsc(hintText)}</span></div>
        <div style="display:grid;grid-template-columns:minmax(0,1fr);gap:8px;">
          ${[1, 2, 3].map(pos => {
            const isLocked = blockNum === 3 && typeof pdlIsPositionLockedAtBlock === "function"
              ? pdlIsPositionLockedAtBlock(side, 3, pos)
              : false;
            const disabledAttr = (blockNum > 1 && (!canSwap || isLocked)) ? "disabled" : "";
            return `
              <label style="display:flex;flex-direction:column;gap:3px;font-size:0.8rem;min-width:0;">
                <span>${pos}. játékos${isLocked ? " (fix — már cserélve)" : ""}</span>
                <select data-pdl12-lineup-side="${side}" data-pdl12-lineup-block="${blockNum}" data-pdl12-lineup-pos="${pos}" ${disabledAttr}
                  style="box-sizing:border-box;width:100%;max-width:100%;padding:7px;border-radius:6px;border:1px solid var(--border,#555);background:var(--surface-elevated,#262626);color:var(--text,#fff);">
                  ${renderSelectOpts(roster, posMap[pos], true)}
                </select>
              </label>
            `;
          }).join("")}
        </div>
      </div>
    `;
  };

  return `
    <div style="box-sizing:border-box;width:100%;max-width:100%;padding:14px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);margin-bottom:14px;">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;align-items:end;margin-bottom:12px;">
        <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;min-width:0;">
          <span>Szakasz</span>
          <select id="pdl12-szakasz" style="box-sizing:border-box;width:100%;padding:7px;border-radius:6px;border:1px solid var(--border,#555);background:var(--surface-elevated,#262626);color:var(--text,#fff);">
            <option value="alapszakasz" ${stRef.szakasz === "alapszakasz" ? "selected" : ""}>Alapszakasz</option>
            <option value="rajatszas" ${stRef.szakasz === "rajatszas" ? "selected" : ""}>Rájátszás</option>
          </select>
        </label>

        ${stRef.szakasz === "rajatszas" ? `
          <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;min-width:0;">
            <span>Ág</span>
            <select id="pdl12-ag" style="box-sizing:border-box;width:100%;padding:7px;border-radius:6px;border:1px solid var(--border,#555);background:var(--surface-elevated,#262626);color:var(--text,#fff);">
              <option value="felso" ${stRef.ag === "felso" ? "selected" : ""}>Felső ág</option>
              <option value="also" ${stRef.ag === "also" ? "selected" : ""}>Alsó ág</option>
            </select>
          </label>
        ` : ""}

        <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;min-width:0;">
          <span>Forduló</span>
          <select id="pdl12-fordulo" style="box-sizing:border-box;width:100%;padding:7px;border-radius:6px;border:1px solid var(--border,#555);background:var(--surface-elevated,#262626);color:var(--text,#fff);">
            ${renderSelectOpts(rounds, stRef.fordulo, false)}
          </select>
        </label>

        <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;min-width:0;">
          <span>Hazai csapat</span>
          <select id="pdl12-hazai" style="box-sizing:border-box;width:100%;padding:7px;border-radius:6px;border:1px solid var(--border,#555);background:var(--surface-elevated,#262626);color:var(--text,#fff);">
            ${renderSelectOpts(teams, stRef.hazaiCsapat, true)}
          </select>
        </label>

        <label style="display:flex;flex-direction:column;gap:4px;font-size:0.82rem;min-width:0;">
          <span>Vendég csapat</span>
          <select id="pdl12-vendeg" style="box-sizing:border-box;width:100%;padding:7px;border-radius:6px;border:1px solid var(--border,#555);background:var(--surface-elevated,#262626);color:var(--text,#fff);">
            ${renderSelectOpts(teams, stRef.vendegCsapat, true)}
          </select>
        </label>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
        ${PDL_BLOCKS_CFG.blocks.map(blk => {
          const isOpen = Boolean(pdlUiState.openBlocks[blk.id]);
          return `
            <div style="box-sizing:border-box;min-width:0;padding:10px;border:1px solid var(--border,#383838);border-radius:8px;background:var(--surface-elevated,#262626);">
              <button type="button" data-pdl12-toggle-block="${blk.id}"
                style="width:100%;display:flex;justify-content:space-between;align-items:center;background:transparent;border:none;color:inherit;padding:2px 0;font-weight:700;font-size:0.9rem;cursor:pointer;text-align:left;">
                <span>${pdlUiEsc(blk.label)}</span>
                <span>${isOpen ? "▾" : "▸"}</span>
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
    </div>
  `;
}

function pdlUiRender12Grid() {
  const stRef = pdlBlockState;
  return `
    <div style="box-sizing:border-box;width:100%;max-width:100%;padding:14px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <strong>12 részmeccs (3 zárt blokk: 1–4, 5–8, 9–12)</strong>
        <span style="font-size:0.82rem;color:var(--muted,#aaa);">„Kiválaszt”: betölti a számlálóba · „??? → 2:0”: játék nélküli lezárás</span>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;">
        ${Array.from({ length: 12 }, (_, idx) => idx + 1).map(slotNum => {
          const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(slotNum) : null;
          if (!rec) return "";
          const isSelected = Number(stRef.activeSlot) === slotNum;
          const isDone = rec.status === "completed" || rec.status === "forfeit_missing";
          const hasMissing = (rec.hPlayers || []).some(pdlIsMissingPlayer) || (rec.vPlayers || []).some(pdlIsMissingPlayer);
          const statusBadge = rec.status === "forfeit_missing"
            ? `Játék nélkül (${rec.eredmeny})`
            : rec.status === "completed"
              ? `Kész (${rec.eredmeny})`
              : rec.status === "in_progress"
                ? `Folyamatban (${rec.eredmeny})`
                : "Várakozik";

          return `
            <div style="box-sizing:border-box;min-width:0;padding:10px;border-radius:8px;border:1px solid ${isSelected ? "var(--accent,#2196f3)" : "var(--border,#444)"};background:var(--surface-elevated,#262626);display:flex;flex-direction:column;gap:6px;">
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
                ` : `
                  <button type="button" data-pdl12-select-slot="${slotNum}"
                    style="padding:5px 9px;border-radius:6px;border:1px solid var(--border,#666);background:transparent;color:var(--text,#fff);font-size:0.78rem;cursor:pointer;">
                    Kiválaszt
                  </button>
                `}
                <button type="button" data-pdl12-save-slot="${slotNum}"
                  style="padding:5px 9px;border-radius:6px;border:none;background:var(--accent,#2196f3);color:#fff;font-size:0.78rem;cursor:pointer;">
                  JSON mentés
                </button>
                ${hasMissing && !isDone ? `
                  <button type="button" data-pdl12-forfeit-slot="${slotNum}"
                    style="padding:5px 9px;border-radius:6px;border:none;background:#e65100;color:#fff;font-size:0.78rem;cursor:pointer;">
                    ??? → 2:0
                  </button>
                ` : ""}
              </div>
            </div>
          `;
        }).join("")}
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

  return `
    <div style="box-sizing:border-box;width:100%;max-width:100%;padding:14px;border:1px solid var(--border,#444);border-radius:12px;background:var(--card,#1e1e1e);margin-bottom:14px;">
      <h4 style="margin:0 0 8px 0;">Aktív részmeccs (#${activeSlot}) — egyéni extrák (párosban is játékosonként)</h4>
      ${participants.length ? `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:14px;">
          ${participants.map(p => {
            const cleanTeam = typeof normTeam === "function" ? normTeam(p.csapat) : String(p.csapat || "").toUpperCase();
            const key = `${cleanTeam}|${p.nev}`.toLowerCase();
            const stObj = rec?.playerStats?.[key] || { d_170: 0, d_140: 0, do_100: 0, co_70: 0, extra_pont: 0 };
            return `
              <div style="box-sizing:border-box;min-width:0;padding:9px;border-radius:8px;border:1px solid var(--border,#444);background:var(--surface-elevated,#262626);font-size:0.82rem;">
                <div style="font-weight:700;margin-bottom:6px;overflow-wrap:anywhere;">[${p.side}] ${pdlUiEsc(p.nev)} <span style="font-weight:400;color:var(--muted,#aaa);">(${pdlUiEsc(cleanTeam)})</span></div>
                <div style="display:flex;flex-wrap:wrap;gap:5px;">
                  <button type="button" data-pdl12-extra-slot="${activeSlot}" data-pdl12-extra-name="${pdlUiEsc(p.nev)}" data-pdl12-extra-team="${pdlUiEsc(cleanTeam)}" data-pdl12-extra-kind="d_170">+170+ (${stObj.d_170})</button>
                  <button type="button" data-pdl12-extra-slot="${activeSlot}" data-pdl12-extra-name="${pdlUiEsc(p.nev)}" data-pdl12-extra-team="${pdlUiEsc(cleanTeam)}" data-pdl12-extra-kind="d_140">+140+ (${stObj.d_140})</button>
                  <button type="button" data-pdl12-extra-slot="${activeSlot}" data-pdl12-extra-name="${pdlUiEsc(p.nev)}" data-pdl12-extra-team="${pdlUiEsc(cleanTeam)}" data-pdl12-extra-kind="do_100">+DO100 (${stObj.do_100})</button>
                  <button type="button" data-pdl12-extra-slot="${activeSlot}" data-pdl12-extra-name="${pdlUiEsc(p.nev)}" data-pdl12-extra-team="${pdlUiEsc(cleanTeam)}" data-pdl12-extra-kind="co_70">+CO70 (${stObj.co_70})</button>
                </div>
                <div style="margin-top:6px;color:var(--muted,#aaa);">Extra pont: <strong>${stObj.extra_pont}</strong></div>
              </div>
            `;
          }).join("")}
        </div>
      ` : `<div style="color:var(--muted,#aaa);font-size:0.85rem;margin-bottom:12px;">Válassz csapatokat és játékosokat az extrák rögzítéséhez.</div>`}

      <hr style="border:none;border-top:1px solid var(--border,#444);margin:12px 0;" />

      <h4 style="margin:0 0 8px 0;">Részmeccs-JSON fájlok összefűzése (${savedList.length} db kész részmeccs)</h4>
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        <button type="button" data-pdl12-action="merge-now"
          style="padding:8px 14px;border-radius:8px;border:none;background:var(--accent,#2196f3);color:#fff;font-weight:600;cursor:pointer;">
          Összefűzés (1–12)
        </button>
        <label style="padding:7px 12px;border-radius:8px;border:1px solid var(--border,#666);cursor:pointer;font-size:0.85rem;">
          JSON fájlok betöltése
          <input id="pdl12-json-upload" type="file" accept=".json,application/json" multiple style="display:none;" />
        </label>
        <button type="button" data-pdl12-action="lock-now"
          style="padding:8px 12px;border-radius:8px;border:1px solid var(--border,#666);background:transparent;color:var(--text,#fff);cursor:pointer;">
          PIN-zárolás most
        </button>
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px;">
        <input id="pdl12-new-pin" type="password" inputmode="numeric" maxlength="8" placeholder="Új PIN (4–8 számjegy)"
          value="${pdlUiEsc(pdlUiState.newPinInput)}"
          style="box-sizing:border-box;max-width:100%;padding:7px 10px;border-radius:6px;border:1px solid var(--border,#555);background:var(--surface-elevated,#262626);color:var(--text,#fff);" />
        <button type="button" data-pdl12-action="save-pin"
          style="padding:7px 12px;border-radius:6px;border:1px solid var(--border,#666);background:transparent;color:var(--text,#fff);cursor:pointer;">
          PIN mentése
        </button>
        ${pdlUiState.newPinMsg ? `<span style="font-size:0.82rem;color:var(--muted,#aaa);">${pdlUiEsc(pdlUiState.newPinMsg)}</span>` : ""}
      </div>

      ${pdlUiState.statusMsg ? `<div style="margin-top:10px;font-size:0.85rem;color:var(--accent,#2196f3);">${pdlUiEsc(pdlUiState.statusMsg)}</div>` : ""}

      ${pdlUiState.mergedPreview ? `
        <div style="margin-top:12px;padding:10px;border-radius:8px;background:var(--surface-elevated,#262626);font-size:0.82rem;">
          <div><strong>Összefűzve:</strong> ${pdlUiEsc(pdlUiState.mergedPreview.hazai_csapat)} vs ${pdlUiEsc(pdlUiState.mergedPreview.vendeg_csapat)} · Végeredmény: <strong>${pdlUiEsc(pdlUiState.mergedPreview.papir_vegeredmeny)}</strong> · Statisztikában szereplő játékosok: <strong>${pdlUiState.mergedPreview.statisztikak.length} fő</strong></div>
        </div>
      ` : ""}
    </div>
  `;
}

function pdlUiBindEventsOnce(containerId) {
  if (pdlUiState._bound) return;
  pdlUiState._bound = true;

  document.addEventListener("click", ev => {
    const root = document.getElementById(pdlUiState.containerId || containerId);
    if (!root || !root.contains(ev.target)) return;

    const toggleBlkEl = ev.target.closest("[data-pdl12-toggle-block]");
    if (toggleBlkEl) {
      const bId = Number(toggleBlkEl.getAttribute("data-pdl12-toggle-block")) || 1;
      pdlUiState.openBlocks[bId] = !pdlUiState.openBlocks[bId];
      pdlRenderLeague12UI(pdlUiState.containerId);
      return;
    }

    const actionEl = ev.target.closest("[data-pdl12-action]");
    if (actionEl) {
      const act = actionEl.getAttribute("data-pdl12-action");
      if (act === "unlock") {
        const inp = document.getElementById("pdl12-pin-input");
        const attempt = inp ? inp.value : pdlUiState.pinInput;
        pdlUiState.pinInput = attempt;
        const ok = typeof pdlUnlock === "function"
          ? pdlUnlock(attempt, () => pdlRenderLeague12UI(pdlUiState.containerId))
          : true;
        pdlUiState.pinError = ok ? "" : "Hibás PIN-kód.";
        pdlRenderLeague12UI(pdlUiState.containerId);
        return;
      }
      if (act === "lock-now") {
        if (typeof pdlLockNow === "function") pdlLockNow();
        pdlUiState.pinInput = "";
        pdlUiState.pinError = "";
        pdlRenderLeague12UI(pdlUiState.containerId);
        return;
      }
      if (act === "save-pin") {
        const inp = document.getElementById("pdl12-new-pin");
        const val = inp ? inp.value : pdlUiState.newPinInput;
        pdlUiState.newPinInput = val;
        const ok = typeof pdlSetPin === "function" ? pdlSetPin(val) : false;
        pdlUiState.newPinMsg = ok ? "PIN frissítve." : "4–8 számjegyű PIN szükséges.";
        if (ok) pdlUiState.newPinInput = "";
        pdlRenderLeague12UI(pdlUiState.containerId);
        return;
      }
      if (act === "merge-now") {
        const list = pdlUiCollectSavedSlotJsons();
        if (!list.length) {
          pdlUiSetStatus("Nincs összefűzhető részmeccs-JSON.");
          return;
        }
        const res = typeof pdlMergeSlotJsonList === "function" ? pdlMergeSlotJsonList(list) : null;
        if (res?.mergedMatch) {
          pdlUiState.mergedPreview = res.mergedMatch;
          try {
            localStorage.setItem(PDL_UI_CFG.mergedStorageKey, JSON.stringify(res.mergedMatch));
          } catch {}
          if (typeof applyMergedLeagueMatchToCurrentData === "function") {
            applyMergedLeagueMatchToCurrentData(res.mergedMatch);
          }
          pdlUiSetStatus(`Összefűzve ${res.mergedMatch.reszmeccsek_szama} részmeccs (${res.playerCount} játékos statisztikával).`);
        }
        return;
      }
    }

    const selSlotEl = ev.target.closest("[data-pdl12-select-slot]");
    if (selSlotEl) {
      const sNum = Number(selSlotEl.getAttribute("data-pdl12-select-slot")) || 1;
      const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(sNum) : null;
      if (rec && (rec.status === "completed" || rec.status === "forfeit_missing")) return;
      pdlBlockState.activeSlot = sNum;
      if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
      if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
      pdlUiSyncToLegacyScorer(sNum);
      return;
    }

    const saveSlotEl = ev.target.closest("[data-pdl12-save-slot]");
    if (saveSlotEl) {
      const sNum = Number(saveSlotEl.getAttribute("data-pdl12-save-slot")) || 1;
      const rec = typeof pdlGetSlot === "function" ? pdlGetSlot(sNum) : null;
      if (rec && typeof pdlBuildSlotJson === "function") {
        const jsonObj = pdlBuildSlotJson(rec);
        if (typeof pdlSaveSlotJsonLocally === "function") pdlSaveSlotJsonLocally(jsonObj);
        if (typeof pdlDownloadSlotJson === "function") pdlDownloadSlotJson(jsonObj);
        pdlUiSetStatus(`#${sNum}. részmeccs JSON mentve és letöltve.`);
      }
      return;
    }

    const forfeitSlotEl = ev.target.closest("[data-pdl12-forfeit-slot]");
    if (forfeitSlotEl) {
      const sNum = Number(forfeitSlotEl.getAttribute("data-pdl12-forfeit-slot")) || 1;
      if (typeof pdlApplyMissingForfeit === "function") {
        const r = pdlApplyMissingForfeit(sNum);
        if (r.ok) {
          const rec = pdlGetSlot(sNum);
          const jsonObj = typeof pdlBuildSlotJson === "function" ? pdlBuildSlotJson(rec) : null;
          if (jsonObj && typeof pdlSaveSlotJsonLocally === "function") pdlSaveSlotJsonLocally(jsonObj);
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
      pdlRenderLeague12UI(pdlUiState.containerId);
    }
  });

  document.addEventListener("change", ev => {
    const root = document.getElementById(pdlUiState.containerId || containerId);
    if (!root || !root.contains(ev.target)) return;

    if (ev.target.id === "pdl12-szakasz") {
      pdlBlockState.szakasz = ev.target.value === "rajatszas" ? "rajatszas" : "alapszakasz";
      if (pdlBlockState.szakasz === "rajatszas" && !pdlBlockState.ag) pdlBlockState.ag = "felso";
      if (pdlBlockState.szakasz === "alapszakasz") pdlBlockState.ag = "";
      if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
      if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
      pdlRenderLeague12UI(pdlUiState.containerId);
      return;
    }
    if (ev.target.id === "pdl12-ag") {
      pdlBlockState.ag = ev.target.value === "also" ? "also" : "felso";
      if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
      if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
      pdlRenderLeague12UI(pdlUiState.containerId);
      return;
    }
    if (ev.target.id === "pdl12-fordulo") {
      pdlBlockState.fordulo = ev.target.value;
      if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
      if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
      pdlRenderLeague12UI(pdlUiState.containerId);
      return;
    }
    if (ev.target.id === "pdl12-hazai") {
      pdlBlockState.hazaiCsapat = ev.target.value;
      if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
      if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
      pdlRenderLeague12UI(pdlUiState.containerId);
      return;
    }
    if (ev.target.id === "pdl12-vendeg") {
      pdlBlockState.vendegCsapat = ev.target.value;
      if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
      if (typeof pdlTouchActivity === "function") pdlTouchActivity(pdlBlockState);
      pdlRenderLeague12UI(pdlUiState.containerId);
      return;
    }

    const lineupEl = ev.target.closest("[data-pdl12-lineup-side]");
    if (lineupEl) {
      const side = lineupEl.getAttribute("data-pdl12-lineup-side");
      const bNum = Number(lineupEl.getAttribute("data-pdl12-lineup-block"));
      const pNum = Number(lineupEl.getAttribute("data-pdl12-lineup-pos"));
      const val = ev.target.value;
      if (bNum === 1 && typeof pdlSetStartingLineup === "function") {
        const cur = pdlBlockState.lineups[side][1];
        pdlSetStartingLineup(
          side,
          pNum === 1 ? val : cur[1],
          pNum === 2 ? val : cur[2],
          pNum === 3 ? val : cur[3]
        );
      } else if (typeof pdlSwapPlayerAtBlock === "function") {
        pdlSwapPlayerAtBlock(side, bNum, pNum, val);
      }
      pdlRenderLeague12UI(pdlUiState.containerId);
      return;
    }

    if (ev.target.id === "pdl12-json-upload" && ev.target.files?.length) {
      Promise.all(Array.from(ev.target.files).map(f => f.text().then(t => JSON.parse(t)).catch(() => null)))
        .then(parsed => {
          const valid = parsed.filter(Boolean);
          pdlUiState.loadedSlotJsons = [...pdlUiState.loadedSlotJsons, ...valid];
          pdlUiSetStatus(`Betöltve ${valid.length} részmeccs-JSON fájl.`);
        });
    }
  });
}

function pdlRenderLeague12UI(containerId = PDL_UI_CFG.defaultContainerId) {
  pdlUiState.containerId = containerId;
  pdlUiBindEventsOnce(containerId);
  const host = document.getElementById(containerId);
  if (!host) return;

  if (!pdlUiIsUnlocked()) {
    host.innerHTML = pdlUiRenderLockScreen();
    return;
  }

  host.innerHTML = `
    <div class="pdl12-wrapper" style="box-sizing:border-box;width:100%;max-width:100%;overflow-x:clip;">
      ${pdlUiRenderLineupAndSwaps()}
      ${pdlUiRender12Grid()}
      ${pdlUiRenderActiveSlotExtrasAndMerge()}
    </div>
  `;
}
