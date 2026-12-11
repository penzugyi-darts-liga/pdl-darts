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
  const ua = (typeof navigator !== "undefined" && navigator.userAgent) ? navigator.userAgent : "";
  return /FBAN|FBAV|Messenger|Instagram|Line\/|wv\)/i.test(ua);
}

function canShareFilesNative() {
  return Boolean(
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof File === "function"
  );
}

function triggerBlobDownload(outBuf, fileName, mimeType) {
  const blob = new Blob([outBuf], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    URL.revokeObjectURL(url);
  }, 45000);

  return url;
}

function deliverXlsxWorkbook(wb, fileName) {
  const mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const fallbackMimeType = "application/octet-stream";
  const outBuf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const supportsFileShare = canShareFilesNative();

  const shareFilePrimary = supportsFileShare ? new File([outBuf], fileName, { type: mimeType }) : null;
  const shareFileFallback = supportsFileShare ? new File([outBuf], fileName, { type: fallbackMimeType }) : null;

  const inAppHint = isInAppBrowser()
    ? `<div style="margin-top:8px;padding:8px;border-radius:8px;background:rgba(211,47,47,0.12);color:#c62828;font-size:0.8rem;">
         Alkalmazáson belüli (pl. Messenger) böngészőben a letöltés vagy megosztás korlátozott lehet. Ha nem működik, a <b>⋮ / …</b> menüben válaszd a <b>Megnyitás böngészőben</b> (Chrome) opciót!
       </div>`
    : "";

  const shareBtnHtml = supportsFileShare
    ? `<button type="button" class="btn-primary" id="xlsx-share-btn" style="flex:1;">Megosztás</button>`
    : "";

  openModal(
    "Excel exportálás",
    `
      <div style="font-size:0.85rem;line-height:1.45;">
        <div>A fájl elkészült: <b>${esc(fileName)}</b></div>
        <div class="muted" style="margin-top:4px;">Válaszd ki, hogyan szeretnéd menteni vagy elküldeni:</div>
        <div style="display:flex;gap:8px;margin-top:12px;">
          ${shareBtnHtml}
          <button type="button" class="${supportsFileShare ? "btn-secondary" : "btn-primary"}" id="xlsx-download-btn" style="flex:1;font-weight:800;">Letöltés</button>
        </div>
        <div id="xlsx-fallback-link" style="margin-top:10px;text-align:center;"></div>
        ${inAppHint}
      </div>
    `,
    `<button type="button" class="btn-secondary" id="modal-cancel-btn">Bezár</button>`
  );

  document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);

  document.getElementById("xlsx-download-btn")?.addEventListener("click", () => {
    const blobUrl = triggerBlobDownload(outBuf, fileName, mimeType);
    const fb = document.getElementById("xlsx-fallback-link");
    if (fb) {
      fb.innerHTML = `<a href="${blobUrl}" download="${esc(fileName)}" style="font-size:0.82rem;font-weight:700;">Ha nem indult el, kattints ide a letöltéshez</a>`;
    }
  });

  const shareBtn = document.getElementById("xlsx-share-btn");
  if (shareBtn && shareFilePrimary) {
    shareBtn.addEventListener("click", () => {
      const payload1 = { files: [shareFilePrimary], title: fileName };
      const payload2 = shareFileFallback ? { files: [shareFileFallback], title: fileName } : null;

      // Közvetlen hívás a kattintás eseményében a user gesture megőrzéséhez
      let sharePromise;
      try {
        sharePromise = navigator.share(payload1);
      } catch (syncErr1) {
        if (syncErr1 && syncErr1.name === "AbortError") return;
        if (payload2) {
          try {
            sharePromise = navigator.share(payload2);
          } catch (syncErr2) {
            if (syncErr2 && syncErr2.name === "AbortError") return;
            sharePromise = Promise.reject(syncErr2);
          }
        } else {
          sharePromise = Promise.reject(syncErr1);
        }
      }

      sharePromise
        .then(() => {
          closeModal();
        })
        .catch(err1 => {
          if (err1 && err1.name === "AbortError") return;
          if (payload2) {
            let retryPromise;
            try {
              retryPromise = navigator.share(payload2);
            } catch (syncRetryErr) {
              if (syncRetryErr && syncRetryErr.name === "AbortError") return;
              retryPromise = Promise.reject(syncRetryErr);
            }
            retryPromise
              .then(() => {
                closeModal();
              })
              .catch(err2 => {
                if (err2 && err2.name === "AbortError") return;
                const blobUrl = triggerBlobDownload(outBuf, fileName, mimeType);
                const fb = document.getElementById("xlsx-fallback-link");
                if (fb) {
                  fb.innerHTML = `
                    <div style="font-size:0.8rem;color:#c62828;margin-bottom:6px;">
                      A megosztó ablak ebben a böngészőben nem nyílt meg (${esc(err2?.message || err1?.message || String(err2 || err1))}). A letöltés elindult.
                    </div>
                    <a href="${blobUrl}" download="${esc(fileName)}" class="btn-primary" style="display:inline-block;text-decoration:none;padding:7px 12px;">Fájl letöltése</a>
                  `;
                }
              });
            return;
          }

          const blobUrl = triggerBlobDownload(outBuf, fileName, mimeType);
          const fb = document.getElementById("xlsx-fallback-link");
          if (fb) {
            fb.innerHTML = `
              <div style="font-size:0.8rem;color:#c62828;margin-bottom:6px;">
                A megosztó ablak ebben a böngészőben nem nyílt meg (${esc(err1?.message || String(err1))}). A letöltés elindult.
              </div>
              <a href="${blobUrl}" download="${esc(fileName)}" class="btn-primary" style="display:inline-block;text-decoration:none;padding:7px 12px;">Fájl letöltése</a>
            `;
          }
        });
    });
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
