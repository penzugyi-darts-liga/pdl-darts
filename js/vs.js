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
    ? list.map(c => `<span class="form-dot ${c === "GY" ? "fd-gy" : (c === "V" ? "fd-v" : "fd-d")}">${c}</span>`).join("")
    : `<span class="muted">-</span>`;

  const renderCol = list => list.map(p => `
    <div class="vs-p-card neu-card ${isFavoriteMatch(p.name, p.team) ? "fav-highlight" : ""}">
      <div class="vs-p-head">
        <span class="vs-p-rank">#${p.rank}</span>
        <span class="vs-p-name">${esc(p.name)}</span>
      </div>
      <div class="vs-p-mini">
        <div><div class="tds-lbl">PONT</div><div class="tds-val">${p.pts}</div></div>
        ${showAvg
          ? `<div><div class="tds-lbl">ÁTLAG</div><div class="tds-val">${fmtOneDec(p.avg)}</div></div>`
          : `<div><div class="tds-lbl">GYŐZ</div><div class="tds-val">${p.wins}</div></div>`}
        <div><div class="tds-lbl">L+/-</div><div class="tds-val">${fmtDiff(p.diff)}</div></div>
      </div>
    </div>
  `).join("");

  out.innerHTML = `
    <div class="vs-summary-card neu-card">
      <div>
        <div class="vs-pill">HAZAI</div>
        <div style="font-weight:900;font-size:0.9rem;">${esc(h)}</div>
        ${showAvg ? `<div class="vs-avg-val">${fmtAvg(hAvg)}</div>` : `<div class="vs-avg-val">${hPlayers.length} fő</div>`}
        <div class="vs-form-row">${formHtml(hForm)}</div>
      </div>
      <div class="vs-divider"></div>
      <div>
        <div class="vs-pill">VENDÉG</div>
        <div style="font-weight:900;font-size:0.9rem;">${esc(a)}</div>
        ${showAvg ? `<div class="vs-avg-val">${fmtAvg(aAvg)}</div>` : `<div class="vs-avg-val">${aPlayers.length} fő</div>`}
        <div class="vs-form-row">${formHtml(aForm)}</div>
      </div>
    </div>
    <div class="vs-cols">
      <div class="vs-col-list">${renderCol(hPlayers)}</div>
      <div class="vs-col-list">${renderCol(aPlayers)}</div>
    </div>
  `;
}
