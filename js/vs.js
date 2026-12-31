function getTeamRecentCodes(teamName, rawMatches) {
  const target = normTeam(teamName).toLowerCase();
  const codes = [];
  for (const m of (rawMatches || [])) {
    const ht = normTeam(m.hazai_csapat).toLowerCase();
    const vt = normTeam(m.vendeg_csapat).toLowerCase();
    const pr = parsePair(m.papir_vegeredmeny);
    if (!pr) continue;
    if (ht === target) codes.push(pr.a > pr.b ? "GY" : (pr.a < pr.b ? "V" : "D"));
    else if (vt === target) codes.push(pr.b > pr.a ? "GY" : (pr.b < pr.a ? "V" : "D"));
  }
  return codes.slice(-5);
}

function getVsPlayerNameFontSize(name) {
  const len = String(name || "").trim().length;
  if (len >= 24) return "0.70rem";
  if (len >= 18) return "0.75rem";
  if (len >= 14) return "0.79rem";
  return "0.82rem";
}

function syncVsColumnsScrollHeight() {
  const panel = document.getElementById("view-vs");
  if (!panel || !panel.classList.contains("active")) return;
  const colsEl = document.querySelector("#vs-out .vs-cols");
  if (!colsEl) return;
  const rect = colsEl.getBoundingClientRect();
  const avail = Math.max(220, Math.floor(window.innerHeight - rect.top - 16));
  colsEl.style.setProperty("--vs-cols-height", `${avail}px`);
}

if (!window._pdlVsResizeBound) {
  window._pdlVsResizeBound = true;
  window.addEventListener("resize", () => {
    requestAnimationFrame(syncVsColumnsScrollHeight);
  });
  const vsPanel = document.getElementById("view-vs");
  if (vsPanel && typeof MutationObserver !== "undefined") {
    new MutationObserver(() => {
      if (vsPanel.classList.contains("active")) {
        requestAnimationFrame(syncVsColumnsScrollHeight);
      }
    }).observe(vsPanel, { attributes: true, attributeFilter: ["class"] });
  }
}

function renderVs() {
  const out = document.getElementById("vs-out");
  const d = st.data;
  if (!d) {
    out.textContent = "Nem sikerült betölteni.";
    return;
  }

  const h = st.vsHome;
  const a = st.vsAway;
  if (!h || !a) {
    out.innerHTML = `<div class="muted">Válassz két csapatot az összehasonlításhoz.</div>`;
    return;
  }
  if (h === a) {
    out.innerHTML = `<div class="muted">Különböző csapatokat válassz ki.</div>`;
    return;
  }

  const showAvg = isThreeDartAvgEnabled();
  const hPlayers = d.players.filter(p => p.team === h);
  const aPlayers = d.players.filter(p => p.team === a);

  const hAvg = showAvg ? calcRealTeamAvg(h, d.rawMatches) : 0;
  const aAvg = showAvg ? calcRealTeamAvg(a, d.rawMatches) : 0;

  const hForm = getTeamRecentCodes(h, d.rawMatches);
  const aForm = getTeamRecentCodes(a, d.rawMatches);

  const formHtml = list => list.length
    ? list.map(c => {
      const code = String(c || "").trim().toUpperCase();
      const cls = code === "GY" ? "fd-gy" : (code === "V" ? "fd-v" : "fd-d");
      return `<span class="form-dot ${cls}" data-res="${esc(code)}">${esc(code)}</span>`;
    }).join("")
    : `<span class="muted">-</span>`;

  const renderCol = list => list.map(p => {
    const nameFontSize = getVsPlayerNameFontSize(p.name);
    return `
      <div class="vs-p-card neu-card ${isFavoriteMatch(p.name, p.team) ? "fav-highlight" : ""}" style="min-width:0;box-sizing:border-box;">
        <div class="vs-p-head" style="min-width:0;align-items:flex-start;">
          <span class="vs-p-rank" style="font-size:0.72rem;flex-shrink:0;">#${p.rank}</span>
          <span class="vs-p-name" style="font-size:${nameFontSize};line-height:1.22;min-width:0;white-space:normal;word-break:normal;overflow-wrap:break-word;text-overflow:clip;">${esc(p.name)}</span>
        </div>
        <div class="vs-p-mini">
          <div><div class="tds-lbl" style="font-size:0.62rem;">PONT</div><div class="tds-val" style="font-size:0.84rem;">${p.pts}</div></div>
          ${showAvg
            ? `<div><div class="tds-lbl" style="font-size:0.62rem;">ÁTLAG</div><div class="tds-val" style="font-size:0.84rem;">${fmtOneDec(p.avg)}</div></div>`
            : `<div><div class="tds-lbl" style="font-size:0.62rem;">GYŐZ</div><div class="tds-val" style="font-size:0.84rem;">${p.wins}</div></div>`}
          <div><div class="tds-lbl" style="font-size:0.62rem;">L+/-</div><div class="tds-val" style="font-size:0.84rem;">${fmtDiff(p.diff)}</div></div>
        </div>
      </div>
    `;
  }).join("");

  out.innerHTML = `
    <div class="vs-summary-card neu-card">
      <div>
        <div class="vs-pill">HAZAI</div>
        <div style="font-weight:900;font-size:0.82rem;line-height:1.15;">${esc(h)}</div>
        ${showAvg ? `<div class="vs-avg-val">${fmtAvg(hAvg)}</div>` : `<div class="vs-avg-val">${hPlayers.length} fő</div>`}
        <div class="vs-form-row">${formHtml(hForm)}</div>
      </div>
      <div class="vs-divider"></div>
      <div>
        <div class="vs-pill">VENDÉG</div>
        <div style="font-weight:900;font-size:0.82rem;line-height:1.15;">${esc(a)}</div>
        ${showAvg ? `<div class="vs-avg-val">${fmtAvg(aAvg)}</div>` : `<div class="vs-avg-val">${aPlayers.length} fő</div>`}
        <div class="vs-form-row">${formHtml(aForm)}</div>
      </div>
    </div>
    <div class="vs-cols" style="grid-template-columns:repeat(2,minmax(0,1fr));">
      <div class="vs-col-list" style="min-width:0;">${renderCol(hPlayers)}</div>
      <div class="vs-col-list" style="min-width:0;">${renderCol(aPlayers)}</div>
    </div>
  `;

  requestAnimationFrame(syncVsColumnsScrollHeight);
}
