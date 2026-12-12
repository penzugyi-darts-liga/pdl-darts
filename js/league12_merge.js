// js/league12_merge.js
// Egyedi részmeccs-JSON előállítása, letöltése és több részmeccs-JSON (1..12) összefűzése
// teljes csapatmeccs-jelentéssé (csere esetén akár 10 játékos egyéni statisztikájával).
// Visszafelé kompatibilis: önálló modul, a meglévő nézeteket és adatbetöltést nem írja felül.

const PDL_MERGE_CFG = Object.freeze({
  storagePrefix: "pdl_slot_json_v1_"
});

function pdlSlugFilePart(raw) {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function pdlBuildSlotJsonFileName(slotJson) {
  const isPlayoff = slotJson?.szakasz === "rajatszas";
  const branchPrefix = isPlayoff
    ? (slotJson?.ag === "also" ? "PO-Also" : "PO-Felso")
    : "Alap";

  const roundMatch = String(slotJson?.fordulo || "").match(/\d+/);
  const roundCode = roundMatch
    ? `F${String(roundMatch[0]).padStart(2, "0")}`
    : (pdlSlugFilePart(slotJson?.fordulo) || "F00");

  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());

  const homeCode = pdlSlugFilePart(normT(slotJson?.hazai_csapat)) || "HAZAI";
  const awayCode = pdlSlugFilePart(normT(slotJson?.vendeg_csapat)) || "VENDEG";
  const slotNum = String(Number(slotJson?.reszmeccs_sorszam) || 1).padStart(2, "0");

  return `${branchPrefix}_${roundCode}_${homeCode}_vs_${awayCode}_${slotNum}.json`;
}

function pdlBuildSlotJson(slotRec, metaOverride = {}) {
  const stateRef = typeof pdlBlockState !== "undefined" ? pdlBlockState : {};
  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());

  const szakasz = metaOverride.szakasz || stateRef.szakasz || "alapszakasz";
  const ag = szakasz === "rajatszas"
    ? (metaOverride.ag || stateRef.ag || "felso")
    : null;
  const fordulo = metaOverride.fordulo || stateRef.fordulo || "1. Forduló";
  const datum = metaOverride.datum || stateRef.datum || new Date().toISOString().slice(0, 10);
  const hazaiCsapat = normT(metaOverride.hazai_csapat || stateRef.hazaiCsapat);
  const vendegCsapat = normT(metaOverride.vendeg_csapat || stateRef.vendegCsapat);

  const slotNum = Number(slotRec?.slot) || 1;
  const blockNum = Number(slotRec?.block) || (typeof pdlGetBlockForSlot === "function" ? pdlGetBlockForSlot(slotNum) : 1);
  const isForfeitMissing = slotRec?.status === "forfeit_missing";

  const statisztikak = isForfeitMissing
    ? []
    : Object.values(slotRec?.playerStats || {})
        .filter(item => item && item.nev && item.nev !== "???")
        .map(item => {
          const d170 = Number(item.d_170) || 0;
          const d140 = Number(item.d_140) || 0;
          const do100 = Number(item.do_100) || 0;
          const co70 = Number(item.co_70) || 0;
          return {
            nev: item.nev,
            csapat: normT(item.csapat) || "",
            d_170: d170,
            d_140: d140,
            do_100: do100,
            co_70: co70,
            extra_pont: (d170 * 2) + (do100 * 2) + (d140 * 1) + (co70 * 1)
          };
        });

  return {
    forras: "web_scorer_501",
    datum,
    szakasz,
    ag,
    fordulo,
    blokk: blockNum,
    reszmeccs_sorszam: slotNum,
    tabla: slotRec?.board || stateRef.activeBoard || "1-es tábla",
    jatek_nelkul_hianyzo: isForfeitMissing,
    hazai_csapat: hazaiCsapat,
    vendeg_csapat: vendegCsapat,
    meccs: {
      hazai: slotRec?.hazai || "",
      vendeg: slotRec?.vendeg || "",
      eredmeny: slotRec?.eredmeny || "0:0",
      h_atlag: isForfeitMissing ? 0 : (Number(slotRec?.h_atlag) || 0),
      v_atlag: isForfeitMissing ? 0 : (Number(slotRec?.v_atlag) || 0),
      h_max_kiszallo: isForfeitMissing ? 0 : (Number(slotRec?.h_max_kiszallo) || 0),
      v_max_kiszallo: isForfeitMissing ? 0 : (Number(slotRec?.v_max_kiszallo) || 0)
    },
    statisztikak,
    started: true
  };
}

function pdlSaveSlotJsonLocally(slotJson) {
  try {
    const fileName = pdlBuildSlotJsonFileName(slotJson);
    localStorage.setItem(`${PDL_MERGE_CFG.storagePrefix}${fileName}`, JSON.stringify(slotJson));
    return fileName;
  } catch {
    return "";
  }
}

function pdlDownloadSlotJson(slotJson) {
  const fileName = pdlBuildSlotJsonFileName(slotJson);
  const blob = new Blob([JSON.stringify(slotJson, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Összefűzi a részmeccs-JSON tömböt (akár 1..12 darabot) egyetlen csapatmeccs-objektummá.
// Csere esetén mindkét csapat összes érintett játékosa (pl. 5 hazai + 5 vendég = 10 fő) külön névként szerepel.
function pdlMergeSlotJsonList(slotJsonList) {
  const list = Array.isArray(slotJsonList) ? slotJsonList.filter(x => x && typeof x === "object") : [];
  const sorted = [...list].sort((a, b) => (Number(a.reszmeccs_sorszam) || 99) - (Number(b.reszmeccs_sorszam) || 99));

  const normT = typeof normTeam === "function"
    ? normTeam
    : (t => String(t || "").trim().toUpperCase());

  const parseScore = typeof parsePair === "function"
    ? parsePair
    : (str => {
        if (!str || typeof str !== "string") return null;
        const parts = str.split(":").map(x => Number(x.trim()));
        if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
        return { a: parts[0], b: parts[1] };
      });

  const seenSlots = new Set();
  const duplicateSlots = [];
  for (const item of sorted) {
    const sNum = Number(item.reszmeccs_sorszam) || 0;
    if (seenSlots.has(sNum)) duplicateSlots.push(sNum);
    else seenSlots.add(sNum);
  }

  const head = sorted[0] || {};
  const hazaiCsapat = normT(head.hazai_csapat);
  const vendegCsapat = normT(head.vendeg_csapat);
  const szakasz = head.szakasz || "alapszakasz";
  const ag = szakasz === "rajatszas" ? (head.ag || "felso") : null;
  const fordulo = head.fordulo || "1. Forduló";

  let hazaiNyertMeccs = 0;
  let vendegNyertMeccs = 0;
  let hazaiOsszLeg = 0;
  let vendegOsszLeg = 0;

  const meccsek = [];
  const playerTotals = new Map();

  const ensurePlayerEntry = (rawNev, rawCsapat) => {
    const cleanNev = typeof pdlNormalizePlayer === "function"
      ? pdlNormalizePlayer(rawNev, rawCsapat)
      : String(rawNev || "").trim();
    if (!cleanNev || cleanNev === "???") return null;
    const cleanCsapat = normT(rawCsapat);
    const key = `${cleanCsapat}|${cleanNev}`.toLowerCase();
    if (!playerTotals.has(key)) {
      playerTotals.set(key, {
        nev: cleanNev,
        csapat: cleanCsapat,
        d_170: 0,
        d_140: 0,
        do_100: 0,
        co_70: 0,
        extra_pont: 0
      });
    }
    return playerTotals.get(key);
  };

  for (const item of sorted) {
    const mc = item.meccs || {};
    const lr = parseScore(mc.eredmeny);
    if (lr) {
      hazaiOsszLeg += lr.a;
      vendegOsszLeg += lr.b;
      if (lr.a > lr.b) hazaiNyertMeccs += 1;
      else if (lr.b > lr.a) vendegNyertMeccs += 1;
    }

    meccsek.push({
      reszmeccs_sorszam: Number(item.reszmeccs_sorszam) || 0,
      blokk: Number(item.blokk) || (typeof pdlGetBlockForSlot === "function" ? pdlGetBlockForSlot(item.reszmeccs_sorszam) : 1),
      hazai: mc.hazai || "",
      vendeg: mc.vendeg || "",
      eredmeny: mc.eredmeny || "0:0",
      h_atlag: Number(mc.h_atlag) || 0,
      v_atlag: Number(mc.v_atlag) || 0,
      h_max_kiszallo: Number(mc.h_max_kiszallo) || 0,
      v_max_kiszallo: Number(mc.v_max_kiszallo) || 0
    });

    const hParticipants = String(mc.hazai || "").split("&").map(x => x.trim()).filter(Boolean);
    const vParticipants = String(mc.vendeg || "").split("&").map(x => x.trim()).filter(Boolean);
    hParticipants.forEach(p => ensurePlayerEntry(p, hazaiCsapat));
    vParticipants.forEach(p => ensurePlayerEntry(p, vendegCsapat));

    for (const stRow of (item.statisztikak || [])) {
      const target = ensurePlayerEntry(stRow.nev, stRow.csapat);
      if (!target) continue;
      target.d_170 += Number(stRow.d_170) || 0;
      target.d_140 += Number(stRow.d_140) || 0;
      target.do_100 += Number(stRow.do_100) || 0;
      target.co_70 += Number(stRow.co_70) || 0;
      target.extra_pont = (target.d_170 * 2) + (target.do_100 * 2) + (target.d_140 * 1) + (target.co_70 * 1);
    }
  }

  const agFelirat = szakasz === "rajatszas"
    ? (ag === "also" ? "Alsó ág" : "Felső ág")
    : "";
  const forduloNev = szakasz === "rajatszas"
    ? `${fordulo} (${agFelirat})`
    : fordulo;

  const mergedMatch = {
    forras: "web_scorer_501_merged_12",
    datum: head.datum || new Date().toISOString().slice(0, 10),
    szakasz,
    ag,
    fordulo,
    forduloNev,
    tipus: szakasz === "rajatszas" ? `rajatszas_${ag || "felso"}` : "alapszakasz",
    hazai_csapat: hazaiCsapat,
    vendeg_csapat: vendegCsapat,
    papir_vegeredmeny: `${hazaiNyertMeccs}:${vendegNyertMeccs}`,
    osszes_leg: `${hazaiOsszLeg}:${vendegOsszLeg}`,
    reszmeccsek_szama: sorted.length,
    meccsek,
    statisztikak: Array.from(playerTotals.values())
  };

  return {
    mergedMatch,
    duplicateSlots,
    playerCount: mergedMatch.statisztikak.length
  };
}
