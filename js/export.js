function getPoiStyles() {
  const borderThin = { style: "thin", color: { rgb: "D0D7DE" } };
  const allBorders = { top: borderThin, bottom: borderThin, left: borderThin, right: borderThin };
  const centerAlign = { horizontal: "center", vertical: "center" };
  const leftAlign = { horizontal: "left", vertical: "center" };

  return {
    header: {
      font: { bold: true, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "006400" } },
      alignment: centerAlign,
      border: allBorders
    },
    subHeader: {
      font: { bold: true, color: { rgb: "000000" } },
      fill: { fgColor: { rgb: "D9D9D9" } },
      alignment: centerAlign,
      border: allBorders
    },
    section: {
      font: { bold: true, color: { rgb: "000000" } },
      fill: { fgColor: { rgb: "A6A6A6" } },
      alignment: leftAlign
    },
    relegated: {
      font: { bold: true, color: { rgb: "D32F2F" } },
      alignment: leftAlign
    },
    center: {
      font: { bold: false, color: { rgb: "000000" } },
      alignment: centerAlign,
      border: allBorders
    },
    zebra: {
      font: { bold: false, color: { rgb: "000000" } },
      fill: { fgColor: { rgb: "D9E1F2" } },
      alignment: centerAlign,
      border: allBorders
    },
    decimal: {
      font: { bold: false, color: { rgb: "000000" } },
      alignment: centerAlign,
      numFmt: "0.00",
      border: allBorders
    },
    zebraDecimal: {
      font: { bold: false, color: { rgb: "000000" } },
      fill: { fgColor: { rgb: "D9E1F2" } },
      alignment: centerAlign,
      numFmt: "0.00",
      border: allBorders
    },
    win: {
      font: { bold: true, color: { rgb: "006400" } },
      alignment: centerAlign,
      border: allBorders
    },
    winZebra: {
      font: { bold: true, color: { rgb: "006400" } },
      fill: { fgColor: { rgb: "D9E1F2" } },
      alignment: centerAlign,
      border: allBorders
    },
    changed: {
      font: { bold: true, color: { rgb: "8B0000" } },
      alignment: centerAlign,
      border: allBorders
    }
  };
}

function styledCell(val, style, numFmt) {
  const isNum = typeof val === "number" && Number.isFinite(val);
  const cell = {
    v: isNum ? val : String(val ?? ""),
    t: isNum ? "n" : "s",
    s: style
  };
  if (isNum && numFmt) cell.z = numFmt;
  return cell;
}

function makeSheetFromStyledRows(aoaRows, colWidths) {
  const ws = {};
  const maxR = aoaRows.length;
  let maxC = 0;

  aoaRows.forEach((rowArr, rIdx) => {
    if (rowArr.length > maxC) maxC = rowArr.length;
    rowArr.forEach((cellObj, cIdx) => {
      if (!cellObj) return;
      const addr = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
      ws[addr] = cellObj;
    });
  });

  ws["!ref"] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: Math.max(0, maxR - 1), c: Math.max(0, maxC - 1) }
  });
  ws["!cols"] = colWidths.map(wch => ({ wch }));
  return ws;
}

function buildTabellaExcelRow(rank, sor, isZebra, styles) {
  const s = isZebra ? styles.zebra : styles.center;
  const szettDiff = (sor.sw || 0) - (sor.sl || 0);
  const legDiff = (sor.lw || 0) - (sor.ll || 0);
  return [
    styledCell(Number(rank), s),
    styledCell(sor.team || "", s),
    styledCell(Number(sor.m || 0), s),
    styledCell(Number(sor.gy || 0), s),
    styledCell(Number(sor.d || 0), s),
    styledCell(Number(sor.v || 0), s),
    styledCell(Number(sor.sw || 0), s),
    styledCell(Number(sor.sl || 0), s),
    styledCell(szettDiff >= 0 ? `+${szettDiff}` : `${szettDiff}`, s),
    styledCell(Number(sor.lw || 0), s),
    styledCell(Number(sor.ll || 0), s),
    styledCell(legDiff >= 0 ? `+${legDiff}` : `${legDiff}`, s),
    styledCell(Number(sor.pts || 0), s)
  ];
}

function buildPlayerExcelRow(rank, stat, isZebra, styles, showAvg) {
  const s = isZebra ? styles.zebra : styles.center;
  const ds = isZebra ? styles.zebraDecimal : styles.decimal;
  const legDiff = (stat.legW || 0) - (stat.legL || 0);
  const diffStr = legDiff > 0 ? `+${legDiff}` : (legDiff < 0 ? `${legDiff}` : "0");
  const row = [
    styledCell(Number(rank), s),
    styledCell(stat.name || "", s),
    styledCell(stat.team || "", s),
    styledCell(Number(stat.matchesPlayed || 0), s),
    styledCell(Number(stat.pts || 0), s),
    styledCell(Number(stat.legW || 0), s),
    styledCell(Number(stat.legL || 0), s),
    styledCell(diffStr, s)
  ];
  if (showAvg) {
    row.push(styledCell(Number(Number(stat.avg || 0).toFixed(2)), ds, "0.00"));
  }
  row.push(
    styledCell(Number(stat.d170 || 0), s),
    styledCell(Number(stat.d140 || 0), s),
    styledCell(Number(stat.do100 || 0), s),
    styledCell(Number(stat.co70 || 0), s)
  );
  return row;
}

function formatXlsxTimestamp() {
  const now = new Date();
  const pad = n => String(n).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function isInAppBrowser() {
  const ua = (typeof navigator !== "undefined" && navigator.userAgent)
    ? navigator.userAgent
    : "";
  return /FBAN|FBAV|Messenger|Instagram|Line\/|wv\)/i.test(ua);
}

function triggerDataUriDownload(dataUrl, fileName) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
  }, 1500);
}

function base64ToUint8Array(base64Str) {
  const binaryStr = atob(base64Str);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes;
}

function deliverXlsxWorkbook(wb, fileName) {
  const mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const base64Str = XLSX.write(wb, { bookType: "xlsx", type: "base64" });
  const dataUrl = `data:${mimeType};base64,${base64Str}`;

  let shareFileObj = null;
  let canShareFiles = false;

  // Az Excel-fájl File objektumának létrehozása.
  try {
    if (typeof File !== "undefined") {
      const bytes = base64ToUint8Array(base64Str);
      const xlsxBlob = new Blob([bytes], { type: mimeType });
      shareFileObj = new File([xlsxBlob], fileName, { type: mimeType });

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function"
      ) {
        canShareFiles = Boolean(navigator.canShare({ files: [shareFileObj] }));
      }
    }
  } catch (err) {
    console.error("Excel-megosztási fájl létrehozási hiba:", err);
    shareFileObj = null;
    canShareFiles = false;
  }

  const hasShareMethod =
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function";

  const canUseShare = hasShareMethod && canShareFiles;

  const inAppHint = isInAppBrowser()
    ? `<div style="margin-top:8px;padding:8px;border-radius:8px;background:rgba(211,47,47,0.12);color:#c62828;font-size:0.8rem;">
         Alkalmazáson belüli böngészőben a megosztás korlátozott lehet. Ha nem működik, a <b>⋮ / …</b> menüben válaszd a <b>Megnyitás böngészőben</b> lehetőséget!
       </div>`
    : "";

  const shareUnavailableHint = !canUseShare
    ? `<div style="margin-top:8px;font-size:0.78rem;color:#8a5a00;">
         Ebben a böngészőben az Excel-fájl közvetlen megosztása nem támogatott. A fájlt a Letöltés gombbal tudod elmenteni, majd más alkalmazásból megosztani.
       </div>`
    : "";

  // A letöltési lehetőség változatlanul megmarad.
  triggerDataUriDownload(dataUrl, fileName);

  openModal(
    "Excel letöltés",
    `
      <div style="font-size:0.85rem;line-height:1.45;">
        <div>A fájl elkészült: <b>${esc(fileName)}</b></div>
        <div class="muted" style="margin-top:4px;">Ha a letöltés nem indult el automatikusan, válassz az alábbiak közül:</div>
        <div style="margin-top:12px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
          <a href="${dataUrl}" download="${esc(fileName)}" class="btn-primary" style="display:inline-block;text-decoration:none;padding:9px 16px;">Letöltés</a>
          ${canUseShare ? `<button type="button" class="btn-secondary" id="xlsx-share-btn" style="padding:9px 16px;font-weight:800;">Megosztás</button>` : ""}
        </div>
        <div id="xlsx-share-status" class="muted" style="margin-top:8px;text-align:center;font-size:0.78rem;word-break:break-word;"></div>
        ${shareUnavailableHint}
        ${inAppHint}
      </div>
    `,
    `<button type="button" class="btn-secondary" id="modal-ok-btn">Bezár</button>`
  );

  if (canUseShare) {
    const shareBtn = document.getElementById("xlsx-share-btn");
    const statusEl = document.getElementById("xlsx-share-status");

    if (shareBtn) {
      shareBtn.addEventListener("click", async ev => {
        ev.preventDefault();
        ev.stopPropagation();

        if (!shareFileObj) {
          if (statusEl) {
            statusEl.textContent = "Hiba: Az Excel-fájl nem jött létre.";
          }
          return;
        }

        if (!window.isSecureContext) {
          if (statusEl) {
            statusEl.textContent = "A fájlmegosztáshoz biztonságos HTTPS-kapcsolat szükséges.";
          }
          return;
        }

        // Diagnosztikai adatok a böngészőkonzolhoz.
        const isIframe = window.top !== window.self;
        const policy = document.permissionsPolicy || document.featurePolicy;
        let webShareAllowed = "nem ellenőrizhető";

        try {
          if (policy && typeof policy.allowsFeature === "function") {
            webShareAllowed = String(policy.allowsFeature("web-share"));
          }
        } catch (policyError) {
          console.warn("A web-share jogosultság nem kérdezhető le:", policyError);
        }

        console.log("Excel-megosztás diagnosztika:", {
          secureContext: window.isSecureContext,
          isIframe,
          userActivation: navigator.userActivation
            ? navigator.userActivation.isActive
            : "nem támogatott",
          canShareFiles,
          webShareAllowed
        });

        try {
          shareBtn.disabled = true;
          shareBtn.textContent = "Megosztás...";

          // Fontos: a navigator.share() közvetlenül a felhasználói kattintás
          // eseménykezelőjében indul el, nem egy későbbi időzített műveletből.
          const sharePromise = navigator.share({
            files: [shareFileObj],
            title: fileName
          });

          await sharePromise;

          if (statusEl) {
            statusEl.textContent = "A megosztás sikeresen elindult.";
          }
        } catch (err) {
          console.error("Excel-megosztási hiba:", err);

          if (err && err.name === "AbortError") {
            if (statusEl) {
              statusEl.textContent = "A megosztást megszakítottad.";
            }
          } else {
            let reason = "";

            if (err && err.name === "NotAllowedError") {
              reason = "A böngésző vagy az oldal környezete megtagadta a megosztási engedélyt. ";
              if (isIframe) {
                reason += "Mivel az oldal iframe-ben fut, a beágyazó oldalnak engedélyeznie kell a web-share funkciót. ";
              }
              if (webShareAllowed === "false") {
                reason += "A web-share jogosultsági szabályzat tiltja a megosztást. ";
              }
            } else if (err && err.name === "TypeError") {
              reason = "A böngésző nem tudta feldolgozni a megosztandó fájlt. ";
            }

            if (statusEl) {
              statusEl.textContent =
                `Hiba (${err?.name || "Ismeretlen hiba"}): ` +
                reason +
                `${err?.message || String(err)}. ` +
                "A fájl ettől függetlenül letölthető.";
            }
          }
        } finally {
          shareBtn.disabled = false;
          shareBtn.textContent = "Megosztás";
        }
      });
    }
  }
}
async function exportExcelData() {
  const d = st.data;
  if (!d) {
    openModal("Értesítés", `<div style="font-size:0.84rem;">Nincs betöltött adat az exportáláshoz.</div>`);
    return;
  }
  if (typeof XLSX === "undefined") {
    openModal("Hiba", `<div style="font-size:0.84rem;">Az Excel exportáló modul még nem töltődött be. Frissíts rá az oldalra!</div>`);
    return;
  }

  try {
    const showAvg = typeof isThreeDartAvgEnabled === "function" ? isThreeDartAvgEnabled() : true;
    const styles = getPoiStyles();
    const wb = XLSX.utils.book_new();
    const ts = d.teamStandings || {};
    const isPlayoffActive = Boolean(ts.hasPlayoff && !st.playoffCleared);

    const h1Labels = [
      "Helyezés", "Csapat", "Mérkőzés", "Győzelem", "Döntetlen", "Vereség",
      "Nyert szett", "Vesztett szett", "Szett különbség",
      "Nyert leg", "Vesztett leg", "Leg különbség", "Pont"
    ];
    const headerRow1 = h1Labels.map(lbl => styledCell(lbl, styles.header));

    const sheet1Name = isPlayoffActive ? "Rájátszás Állása" : "Csapat Tabella";
    const rows1 = [headerRow1];

    if (!isPlayoffActive) {
      (ts.baseRows || []).forEach((sor, idx) => {
        rows1.push(buildTabellaExcelRow(idx + 1, sor, idx % 2 === 1, styles));
      });
    } else {
      const upper = ts.playoffUpper || [];
      const lower = ts.playoffLower || [];

      rows1.push([styledCell(`FELSŐ ÁG (1-${upper.length}. HELY)`, styles.section)]);
      upper.forEach((sor, idx) => {
        rows1.push(buildTabellaExcelRow(idx + 1, sor, idx % 2 === 1, styles));
      });

      rows1.push([]);
      rows1.push([styledCell(`ALSÓ ÁG (${upper.length + 1}-${upper.length + lower.length}. HELY)`, styles.section)]);
      lower.forEach((sor, idx) => {
        rows1.push(buildTabellaExcelRow(upper.length + idx + 1, sor, idx % 2 === 1, styles));
      });

      if (ts.relegatedTeam) {
        rows1.push([]);
        rows1.push([styledCell(`KIESETT CSAPAT: ${ts.relegatedTeam}`, styles.relegated)]);
      }
    }
    XLSX.utils.book_append_sheet(wb, makeSheetFromStyledRows(rows1, Array(13).fill(18)), sheet1Name);

    const rowsArchive = [headerRow1];
    (ts.baseRows || []).forEach((sor, idx) => {
      rowsArchive.push(buildTabellaExcelRow(idx + 1, sor, idx % 2 === 1, styles));
    });
    XLSX.utils.book_append_sheet(wb, makeSheetFromStyledRows(rowsArchive, Array(13).fill(18)), "Alapszakasz Archívum");

    const h2Labels = showAvg
      ? ["Helyezés", "Név", "Csapat", "Mérkőzés", "Pont", "Nyert leg", "Vesztett leg", "Leg különbség", "Átlag", "170+", "140+", "DO 100+", "DO 70+"]
      : ["Helyezés", "Név", "Csapat", "Mérkőzés", "Pont", "Nyert leg", "Vesztett leg", "Leg különbség", "170+", "140+", "DO 100+", "DO 70+"];
    const h2Widths = showAvg
      ? [12, 24, 18, 13, 11, 13, 14, 15, 12, 10, 10, 11, 11]
      : [12, 24, 18, 13, 11, 13, 14, 15, 10, 10, 11, 11];
    const headerRow2 = h2Labels.map(lbl => styledCell(lbl, styles.header));
    const jatekosok = d.players || [];

    const rowsRank = [headerRow2];
    jatekosok.forEach((stat, idx) => {
      rowsRank.push(buildPlayerExcelRow(idx + 1, stat, idx % 2 === 1, styles, showAvg));
    });
    XLSX.utils.book_append_sheet(wb, makeSheetFromStyledRows(rowsRank, h2Widths), "Egyéni Ranglista");

    const rowsAlpha = [headerRow2];
    const nevsorJatekosok = [...jatekosok].sort((a, b) => a.name.localeCompare(b.name, "hu"));
    nevsorJatekosok.forEach((stat, idx) => {
      const origRank = jatekosok.findIndex(x => makePlayerKey(x.name, x.team) === makePlayerKey(stat.name, stat.team)) + 1;
      rowsAlpha.push(buildPlayerExcelRow(origRank, stat, idx % 2 === 1, styles, showAvg));
    });
    XLSX.utils.book_append_sheet(wb, makeSheetFromStyledRows(rowsAlpha, h2Widths), "Névsor");

    const resolver = (typeof cachedContext !== "undefined" && cachedContext?.resolver) ? cachedContext.resolver : (n => normName(n));
    const groupedRounds = new Map();
    for (const m of (d.rawMatches || [])) {
      const rName = String(m.forduloNev || "Forduló").trim();
      if (!groupedRounds.has(rName)) groupedRounds.set(rName, []);
      groupedRounds.get(rName).push(m);
    }

    const usedSheetNames = new Set(wb.SheetNames);
    groupedRounds.forEach((meccsek, rName) => {
      let safeName = rName.replace(/[\*\?\/\\\:\[\]]/g, " ").trim().slice(0, 31) || "Forduló";
      let suffix = 2;
      while (usedSheetNames.has(safeName)) {
        const tail = `_${suffix++}`;
        safeName = `${rName.replace(/[\*\?\/\\\:\[\]]/g, " ").trim().slice(0, 31 - tail.length)}${tail}`;
      }
      usedSheetNames.add(safeName);

      const roundRows = [];
      for (const meccs of meccsek) {
        let hLegs = 0;
        let vLegs = 0;
        for (const reszlet of (meccs.meccsek || [])) {
          const lr = parsePair(reszlet?.eredmeny);
          if (lr) {
            hLegs += lr.a;
            vLegs += lr.b;
          }
        }
        const legArany = `${hLegs} : ${vLegs}`;
        const hTeam = normTeam(meccs.hazai_csapat);
        const vTeam = normTeam(meccs.vendeg_csapat);

        if (showAvg) {
          roundRows.push([
            styledCell(`${hTeam} vs ${vTeam}`, styles.header),
            styledCell("", styles.header),
            styledCell("", styles.header),
            styledCell(legArany, styles.header),
            styledCell("", styles.header),
            styledCell("", styles.header),
            styledCell(meccs.papir_vegeredmeny || "", styles.header)
          ]);
        } else {
          roundRows.push([
            styledCell(`${hTeam} vs ${vTeam}`, styles.header),
            styledCell("", styles.header),
            styledCell(legArany, styles.header),
            styledCell("", styles.header),
            styledCell(meccs.papir_vegeredmeny || "", styles.header)
          ]);
        }

        const subLabels = showAvg
          ? ["Hazai játékos", "Hazai extrák", "Hazai átlag", "Eredmény", "Vendég játékos", "Vendég extrák", "Vendég átlag"]
          : ["Hazai játékos", "Hazai extrák", "Eredmény", "Vendég játékos", "Vendég extrák"];
        roundRows.push(subLabels.map(lbl => styledCell(lbl, styles.subHeader)));

        const kiirottHazaiExtrak = new Set();
        const kiirottVendegExtrak = new Set();
        const extrasList = Array.isArray(meccs.statisztikak) ? meccs.statisztikak : [];

        const formatExtraForPlayer = (rawPlayer, teamHint, writtenSet) => {
          if (!rawPlayer || isPairName(rawPlayer)) return "";
          const hivatalos = resolver(rawPlayer, teamHint);
          if (!hivatalos || writtenSet.has(hivatalos)) return "";
          writtenSet.add(hivatalos);
          const stat = extrasList.find(s =>
            resolver(s.nev, s.csapat).trim() === hivatalos.trim() &&
            (!s.csapat || normTeam(s.csapat) === teamHint)
          );
          if (!stat) return "";
          const parts = [];
          if (Number(stat.d_170 || 0) > 0) parts.push(Number(stat.d_170) > 1 ? `${stat.d_170}x 170+` : "170+");
          if (Number(stat.d_140 || 0) > 0) parts.push(Number(stat.d_140) > 1 ? `${stat.d_140}x 140+` : "140+");
          if (Number(stat.do_100 || 0) > 0) parts.push(Number(stat.do_100) > 1 ? `${stat.do_100}x DO100+` : "DO100+");
          if (Number(stat.co_70 || 0) > 0) parts.push(Number(stat.co_70) > 1 ? `${stat.co_70}x DO70+` : "DO70+");
          return parts.join(", ");
        };

        (meccs.meccsek || []).forEach((reszlet, mIdx) => {
          const isZebra = mIdx % 2 === 1;
          const baseStyle = isZebra ? styles.zebra : styles.center;
          const baseDecStyle = isZebra ? styles.zebraDecimal : styles.decimal;
          const lr = parsePair(reszlet?.eredmeny);
          const hWin = lr ? lr.a > lr.b : false;
          const vWin = lr ? lr.b > lr.a : false;

          const hStyle = hWin ? (isZebra ? styles.winZebra : styles.win) : baseStyle;
          const vStyle = vWin ? (isZebra ? styles.winZebra : styles.win) : baseStyle;

          const hNameDisp = isPairName(reszlet.hazai) ? normName(reszlet.hazai) : resolver(reszlet.hazai, hTeam);
          const vNameDisp = isPairName(reszlet.vendeg) ? normName(reszlet.vendeg) : resolver(reszlet.vendeg, vTeam);

          const hExtraText = formatExtraForPlayer(reszlet.hazai, hTeam, kiirottHazaiExtrak);
          const vExtraText = formatExtraForPlayer(reszlet.vendeg, vTeam, kiirottVendegExtrak);

          if (showAvg) {
            roundRows.push([
              styledCell(hNameDisp || "", hStyle),
              styledCell(hExtraText, baseStyle),
              styledCell(Number(Number(reszlet.h_atlag || 0).toFixed(2)), baseDecStyle, "0.00"),
              styledCell(reszlet.eredmeny || "", baseStyle),
              styledCell(vNameDisp || "", vStyle),
              styledCell(vExtraText, baseStyle),
              styledCell(Number(Number(reszlet.v_atlag || 0).toFixed(2)), baseDecStyle, "0.00")
            ]);
          } else {
            roundRows.push([
              styledCell(hNameDisp || "", hStyle),
              styledCell(hExtraText, baseStyle),
              styledCell(reszlet.eredmeny || "", baseStyle),
              styledCell(vNameDisp || "", vStyle),
              styledCell(vExtraText, baseStyle)
            ]);
          }
        });

        roundRows.push([]);
      }

      XLSX.utils.book_append_sheet(
        wb,
        makeSheetFromStyledRows(roundRows, showAvg ? [26, 22, 14, 14, 26, 22, 14] : [26, 22, 14, 26, 22]),
        safeName
      );
    });

    deliverXlsxWorkbook(wb, `PDL_${st.season || "2026"}_Export_${formatXlsxTimestamp()}.xlsx`);
  } catch (err) {
    openModal(
      "Exportálási hiba",
      `<div style="font-size:0.84rem;color:#c62828;">Hiba történt az Excel fájl készítése közben:<br><b>${esc(err?.message || String(err))}</b></div>`
    );
  }
}

async function exportManualFixesToExcel() {
  const edits = st.fixerEdits || {};
  const baseMatches = (typeof cachedContext !== "undefined" && cachedContext?.baseRawMatches) ? cachedContext.baseRawMatches : [];
  if (typeof XLSX === "undefined") {
    openModal("Hiba", `<div style="font-size:0.84rem;">Az Excel exportáló modul még nem töltődött be.</div>`);
    return;
  }

  try {
    const changes = [];
    for (const m of baseMatches) {
      const rName = m.forduloNev || "";
      const hCs = m.hazai_csapat || "";
      const vCs = m.vendeg_csapat || "";
      for (const g of (m.meccsek || [])) {
        const key = `${rName}|${hCs}|${vCs}|${g.hazai}|${g.vendeg}`;
        const ov = edits[key];
        if (!ov) continue;
        const origRes = String(g.eredmeny || "");
        const newRes = ov.result !== undefined ? String(ov.result) : origRes;
        const origH = Number(g.h_atlag || 0);
        const newH = ov.hAvg !== undefined ? (Number(String(ov.hAvg).replace(",", ".")) || 0) : origH;
        const origV = Number(g.v_atlag || 0);
        const newV = ov.vAvg !== undefined ? (Number(String(ov.vAvg).replace(",", ".")) || 0) : origV;

        if (origRes !== newRes || origH !== newH || origV !== newV) {
          changes.push({
            fordulo: rName,
            csapatok: `${normTeam(hCs)} vs ${normTeam(vCs)}`,
            jatekosok: `${normName(g.hazai)} - ${normName(g.vendeg)}`,
            origRes,
            newRes,
            origH,
            newH,
            origV,
            newV
          });
        }
      }
    }

    if (!changes.length) {
      openModal("Értesítés", `<div style="font-size:0.84rem;">Nincs rögzített kézi módosítás az exportáláshoz.</div>`);
      return;
    }

    const styles = getPoiStyles();
    const wb = XLSX.utils.book_new();
    const headers = [
      "Forduló", "Csapatok", "Játékosok",
      "Meccslap eredmény", "Módosított eredmény",
      "Meccslap hazai átlag", "Módosított hazai átlag",
      "Meccslap vendég átlag", "Módosított vendég átlag"
    ];
    const rows = [headers.map(h => styledCell(h, styles.header))];

    changes.forEach((c, idx) => {
      const s = idx % 2 === 1 ? styles.zebra : styles.center;
      rows.push([
        styledCell(c.fordulo, s),
        styledCell(c.csapatok, s),
        styledCell(c.jatekosok, s),
        styledCell(c.origRes, s),
        styledCell(c.newRes, c.origRes !== c.newRes ? styles.changed : s),
        styledCell(c.origH, s),
        styledCell(c.newH, c.origH !== c.newH ? styles.changed : s),
        styledCell(c.origV, s),
        styledCell(c.newV, c.origV !== c.newV ? styles.changed : s)
      ]);
    });

    XLSX.utils.book_append_sheet(wb, makeSheetFromStyledRows(rows, Array(9).fill(22)), "Adatjavítások");
    deliverXlsxWorkbook(wb, `PDL_${st.season || "2026"}_Javitasok_${formatXlsxTimestamp()}.xlsx`);
  } catch (err) {
    openModal(
      "Exportálási hiba",
      `<div style="font-size:0.84rem;color:#c62828;">Hiba történt az exportálás közben:<br><b>${esc(err?.message || String(err))}</b></div>`
    );
  }
}
