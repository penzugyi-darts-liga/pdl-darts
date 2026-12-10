function renderVs() {
  const out = document.getElementById("vs-out");
  const d = st.data;
  if (!out || !d) return;
  if (!st.vsHome || !st.vsAway) {
    out.innerHTML = `<div class="muted">Válassz hazai és vendég csapatot az összehasonlításhoz.</div>`;
    return;
  }

  const tableRows = d.teamStandings?.baseRows || [];
  const hStat = tableRows.find(x => x.team === st.vsHome);
  const aStat = tableRows.find(x => x.team === st.vsAway);
  const hRank = hStat ? (tableRows.indexOf(hStat) + 1) : 0;
  const aRank = aStat ? (tableRows.indexOf(aStat) + 1) : 0;

  const calcForm = tName => {
    const resList = [];
    for (const m of (d.rawMatches || [])) {
      const ht = normTeam(m.hazai_csapat);
      const vt = normTeam(m.vendeg_csapat);
      const pr = parsePair(m.papir_vegeredmeny);
      if (!pr) continue;
      if (ht === tName) resList.push(pr.a > pr.b ? "GY" : (pr.a < pr.b ? "V" : "D"));
      else if (vt === tName) resList.push(pr.b > pr.a ? "GY" : (pr.b < pr.a ? "V" : "D"));
    }
    return resList.slice(-5).map(code => {
      const cls = code === "GY" ? "fd-gy" : (code === "V" ? "fd-v" : "fd-d");
      return `<span class="form-dot ${cls}">${code}</span>`;
    }).join("") || `<span class="muted">-</span>`;
  };

  const renderRosterCol = tName => {
    const roster = d.players.filter(p => p.team === tName);
    if (!roster.length) return `<div class="muted">Nincs játékosadat.</div>`;
    return roster.map(p => `
      <div class="vs-p-card neu-inset">
        <div class="vs-p-head">
          <span class="vs-p-rank">#${p.rank}</span>
          <span class="vs-p-name">${esc(p.name)}</span>
        </div>
        <div class="vs-p-mini">
          <div><div class="tds-lbl">PONT</div><div class="tds-val">${p.pts}</div></div>
          <div><div class="tds-lbl">EXTRA</div><div class="tds-val">${p.extraPts}</div></div>
          <div><div class="tds-lbl">ÁTLAG</div><div class="tds-val" style="color:var(--accent);">${fmtAvg(p.avg)}</div></div>
        </div>
      </div>
    `).join("");
  };

  out.innerHTML = `
    <div class="vs-summary-card neu-inset">
      <div>
        <div class="vs-pill">${hRank || "-"}. hely • ${hStat ? hStat.pts : 0} pont</div>
        <div class="vs-avg-val">${fmtAvg(calcRealTeamAvg(st.vsHome, d.rawMatches))}</div>
        <div class="tds-lbl">ÁTLAG</div>
        <div class="vs-form-row">${calcForm(st.vsHome)}</div>
      </div>
      <div class="vs-divider"></div>
      <div>
        <div class="vs-pill">${aRank || "-"}. hely • ${aStat ? aStat.pts : 0} pont</div>
        <div class="vs-avg-val">${fmtAvg(calcRealTeamAvg(st.vsAway, d.rawMatches))}</div>
        <div class="tds-lbl">ÁTLAG</div>
        <div class="vs-form-row">${calcForm(st.vsAway)}</div>
      </div>
    </div>
    <div class="vs-cols">
      <div class="vs-col-list">${renderRosterCol(st.vsHome)}</div>
      <div class="vs-col-list">${renderRosterCol(st.vsAway)}</div>
    </div>
  `;
}
