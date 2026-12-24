// js/league12_dev_seed.js
// Ideiglenes tesztgenerátorok (12 meccs és teljes forduló).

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
      } else pdlUiSetStatus("Előbb válassz párosítást!");
      return;
    }
    pdlUiSwitchPairing(nextOpen.hazai, nextOpen.vendeg);
  } else {
    const prog = pdlUiGetPairProgressInfo(roundLabel, pdlBlockState.hazaiCsapat, pdlBlockState.vendegCsapat);
    if (prog.isFinished) {
      if (typeof openModal === "function") {
        openModal("Már lejátszott párosítás", `<div style="font-size:0.86rem;">Ez a párosítás (${pdlUiEsc(pdlBlockState.hazaiCsapat)} vs ${pdlUiEsc(pdlBlockState.vendegCsapat)}) már le van zárva (12/12).</div>`);
      } else pdlUiSetStatus("Ez a párosítás már le van zárva (12/12).");
      return;
    }
  }
  pdlBlockState.datum = "2027-01-15";

  const hRoster = pdlUiGetRosterForTeam(pdlBlockState.hazaiCsapat).filter(x => x && x !== "???");
  const vRoster = pdlUiGetRosterForTeam(pdlBlockState.vendegCsapat).filter(x => x && x !== "???");
  if (typeof pdlSetStartingLineup === "function") {
    pdlSetStartingLineup("hazai", hRoster[0] || "Hazai 1", hRoster[1] || hRoster[0] || "Hazai 1", hRoster[2] || hRoster[0] || "Hazai 1");
    pdlSetStartingLineup("vendeg", vRoster[0] || "Vendég 1", vRoster[1] || vRoster[0] || "Vendég 1", vRoster[2] || vRoster[0] || "Vendég 1");
  }

  const homeWinsTarget = pdlUiRandInt(0, 12);
  const outcomes = [...Array.from({ length: homeWinsTarget }, () => true), ...Array.from({ length: 12 - homeWinsTarget }, () => false)];
  for (let i = outcomes.length - 1; i > 0; i--) {
    const j = pdlUiRandInt(0, i);
    [outcomes[i], outcomes[j]] = [outcomes[j], outcomes[i]];
  }

  const hTeam = pdlUiNormTeam(pdlBlockState.hazaiCsapat);
  const vTeam = pdlUiNormTeam(pdlBlockState.vendegCsapat);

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
      statsMap[`${hTeam}|${pName}`.toLowerCase()] = { nev: pName, csapat: hTeam, d_170: d170, d_140: d140, do_100: do100, co_70: co70, extra_pont: (d170 * 2) + (do100 * 2) + d140 + co70 };
    }
    for (const pName of (rec.vPlayers || []).filter(n => n && n !== "???")) {
      const d170 = !hWin && Math.random() < 0.04 ? 1 : 0;
      const d140 = Math.random() < 0.25 ? 1 : 0;
      const do100 = !hWin && rec.v_max_kiszallo >= 100 ? 1 : 0;
      const co70 = !hWin && rec.v_max_kiszallo >= 70 && rec.v_max_kiszallo < 100 ? 1 : 0;
      statsMap[`${vTeam}|${pName}`.toLowerCase()] = { nev: pName, csapat: vTeam, d_170: d170, d_140: d140, do_100: do100, co_70: co70, extra_pont: (d170 * 2) + (do100 * 2) + d140 + co70 };
    }
    rec.playerStats = statsMap;
    if (typeof pdlBuildSlotJson === "function" && typeof pdlSaveSlotJsonLocally === "function") pdlSaveSlotJsonLocally(pdlBuildSlotJson(rec));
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
      pdlSetStartingLineup("hazai", hRoster[0] || "Hazai 1", hRoster[1] || hRoster[0] || "Hazai 1", hRoster[2] || hRoster[0] || "Hazai 1");
      pdlSetStartingLineup("vendeg", vRoster[0] || "Vendég 1", vRoster[1] || vRoster[0] || "Vendég 1", vRoster[2] || vRoster[0] || "Vendég 1");
    }

    const homeWinsTarget = pdlUiRandInt(0, 12);
    const outcomes = [...Array.from({ length: homeWinsTarget }, () => true), ...Array.from({ length: 12 - homeWinsTarget }, () => false)];
    for (let i = outcomes.length - 1; i > 0; i--) {
      const j = pdlUiRandInt(0, i);
      [outcomes[i], outcomes[j]] = [outcomes[j], outcomes[i]];
    }

    const hTeam = pdlUiNormTeam(pair.hazai);
    const vTeam = pdlUiNormTeam(pair.vendeg);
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
        statsMap[`${hTeam}|${pName}`.toLowerCase()] = { nev: pName, csapat: hTeam, d_170: d170, d_140: d140, do_100: do100, co_70: co70, extra_pont: (d170 * 2) + (do100 * 2) + d140 + co70 };
      }
      for (const pName of (rec.vPlayers || []).filter(n => n && n !== "???")) {
        const d170 = !hWin && Math.random() < 0.04 ? 1 : 0;
        const d140 = Math.random() < 0.25 ? 1 : 0;
        const do100 = !hWin && rec.v_max_kiszallo >= 100 ? 1 : 0;
        const co70 = !hWin && rec.v_max_kiszallo >= 70 && rec.v_max_kiszallo < 100 ? 1 : 0;
        statsMap[`${vTeam}|${pName}`.toLowerCase()] = { nev: pName, csapat: vTeam, d_170: d170, d_140: d140, do_100: do100, co_70: co70, extra_pont: (d170 * 2) + (do100 * 2) + d140 + co70 };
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
      if (typeof applyMergedLeagueMatchToCurrentData === "function") applyMergedLeagueMatchToCurrentData(mergedObj);
      try {
        await pdlUiSendMergedToWorker(mergedObj);
        pdlUiMarkSlotsUploaded([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], mergedObj);
        savedCount += 1;
      } catch {
        errorCount += 1;
      }
    } else errorCount += 1;

    if (idx < pendingPairs.length - 1) await new Promise(r => setTimeout(r, 350));
  }

  Object.assign(pdlBlockState, origState);
  if (typeof pdlPersistBlockState === "function") pdlPersistBlockState();
  pdlUiRefreshLeagueViews();
  pdlUiSetStatus(`Teszt forduló (${roundLabel}) kész: ${savedCount}/${pendingPairs.length} csapatmeccs feltöltve` + (errorCount ? `, ${errorCount} hiba.` : "."));
}
