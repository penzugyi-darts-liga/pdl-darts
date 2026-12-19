function renderTeamCardHtml(pos, t) {
  const isOpen = st.expandedTeam === t.team;
  const favCls = isFavoriteMatch("", t.team) ? "fav-highlight" : "";
  const szDiff = t.sw - t.sl;
  const lDiff = t.lw - t.ll;
  const szStr = szDiff > 0 ? `+${szDiff}` : `${szDiff}`;
  const szCls = szDiff >= 0 ? "pos" : "neg";

  if (!st.teamDetailed) {
    const historyItems = [...t.matchesPlayedList].reverse().map(m => `
      <div class="team-sub-item">
        <div class="team-sub-left">
          <span class="team-sub-dot"></span>
          <span class="team-sub-opp">${esc(m.opp)}</span>
        </div>
        <span class="team-sub-score">${esc(m.score)}</span>
      </div>
    `).join("");

    return `
      <div class="team-card neu-card ${favCls}" data-team="${esc(t.team)}">
        <div class="team-row-compact">
          <div class="rank-wrap">
            <div class="rank-main">${medal(pos)}</div>
            ${trendHtml(t.trend)}
          </div>
          <div class="team-name-txt">${esc(t.team)}</div>
          <div class="tc-m">${t.m}</div>
          <div class="tc-gy">${t.gy}</div>
          <div class="tc-d">${t.d}</div>
          <div class="tc-v">${t.v}</div>
          <div class="tc-sz ${szCls}">${szStr}</div>
          <div class="tc-l">${lDiff}</div>
          <div class="tc-pts">${t.pts}</div>
        </div>
        ${isOpen ? `
          <div class="team-expand-box">
            <div class="team-expand-title">MÉRKŐZÉSEK</div>
            <div class="team-sub-list">${historyItems || `<div class="muted">Nincs lejátszott meccs.</div>`}</div>
          </div>
        ` : ""}
      </div>
    `;
  }

  const winPct = t.m > 0 ? Math.round((t.gy / t.m) * 100) : 0;
  const drawPct = t.m > 0 ? Math.round((t.d / t.m) * 100) : 0;
  const rosterItems = (t.players || []).map(pName => `
    <div class="team-sub-item">
      <div class="team-sub-left">
        <span class="team-sub-dot"></span>
        <span class="team-sub-opp">${esc(pName)}</span>
      </div>
    </div>
  `).join("");

  return `
    <div class="team-card neu-card ${favCls}" data-team="${esc(t.team)}">
      <div class="team-detail-top">
        <div class="rank-wrap">
          <div class="rank-main">${medal(pos)}</div>
          ${trendHtml(t.trend)}
          <span class="team-detail-name">${esc(t.team)}</span>
        </div>
        <span class="team-detail-pts">${t.pts} pont</span>
      </div>
      <div class="team-detail-stats">
        <div><div class="tds-lbl">MÉRKŐZÉS</div><div class="tds-val">${t.m}</div></div>
        <div><div class="tds-lbl">GY / D / V</div><div class="tds-val">${t.gy} / ${t.d} / ${t.v}</div></div>
        <div><div class="tds-lbl">SZETTEK</div><div class="tds-val">${t.sw}:${t.sl}</div><div class="tds-sub">(${szStr})</div></div>
        <div><div class="tds-lbl">LEGEK</div><div class="tds-val">${t.lw}:${t.ll}</div><div class="tds-sub">(${lDiff > 0 ? "+" : ""}${lDiff})</div></div>
      </div>
      <div class="wr-head">
        <span class="muted">Győzelmi arány</span>
        <span style="color:var(--accent);">${winPct}%</span>
      </div>
      <div class="wr-track">
        <div class="wr-fill-win" style="width:${winPct}%;"></div>
        <div class="wr-fill-draw" style="width:${drawPct}%;"></div>
      </div>
      ${isOpen ? `
        <div class="team-expand-box">
          <div class="team-expand-title">CSAPATTAGOK</div>
          <div class="team-sub-list">${rosterItems || `<div class="muted">Nincs rögzített játékosnév.</div>`}</div>
        </div>
      ` : ""}
    </div>
  `;
}

function renderCsapat() {
  const out = document.getElementById("csapat-out");
  const playoffRow = document.getElementById("playoff-toggle-row");
  const playoffBtn = document.getElementById("playoff-mode-btn");
  const playoffLbl = document.getElementById("playoff-mode-label");
  const d = st.data;

  if (!d || !d.teamStandings) {
    out.textContent = "Nem sikerült betölteni.";
    if (playoffRow) playoffRow.style.display = "none";
    return;
  }

  const ts = d.teamStandings;
  if (playoffRow) {
    playoffRow.style.display = ts.hasPlayoff ? "flex" : "none";
    if (playoffBtn) {
      playoffBtn.classList.toggle("on", st.showBaseArchive);
      playoffBtn.setAttribute("aria-pressed", String(st.showBaseArchive));
    }
    if (playoffLbl) {
      playoffLbl.textContent = st.showBaseArchive ? "Alapszakasz" : "Rájátszás";
    }
  }

  const headHtml = !st.teamDetailed ? `
    <div class="team-col-head">
      <div>#</div>
      <div>Csapat</div>
      <div class="tc-num">M</div>
      <div class="tc-num">GY</div>
      <div class="tc-num">D</div>
      <div class="tc-num">V</div>
      <div class="tc-num">SZ</div>
      <div class="tc-num">L</div>
      <div class="tc-num">P</div>
    </div>
  ` : "";

  let html = headHtml;

  if (!ts.hasPlayoff || st.showBaseArchive) {
    const rows = ts.baseRows || [];
    const total = rows.length;
    const relCount = st.leagueRelegated > 0 && total > st.leagueRelegated ? st.leagueRelegated : 0;
    const activeCount = Math.max(0, total - relCount);
    const upperCount = Math.floor(activeCount / 2) + (activeCount % 2);
    const lowerStart = upperCount + 1;
    const relStart = total - relCount + 1;

    html += `<div class="team-list">`;
    rows.forEach((t, idx) => {
      const pos = idx + 1;
      if (pos === 1 && upperCount > 0) {
        html += `<div class="team-section-divider"><span class="team-section-bar"></span><span>FELSŐHÁZ (1-${upperCount}. HELY)</span></div>`;
      } else if (pos === lowerStart && activeCount > upperCount) {
        html += `<div class="team-section-divider"><span class="team-section-bar"></span><span>ALSÓHÁZ (${lowerStart}-${activeCount}. HELY)</span></div>`;
      } else if (relCount > 0 && pos === relStart) {
        html += `<div class="team-section-divider relegation"><span class="team-section-bar"></span><span>KIESŐ</span></div>`;
      }
      html += renderTeamCardHtml(pos, t);
    });
    html += `</div>`;
  } else {
    const relCount = st.leagueRelegated > 0 ? st.leagueRelegated : 0;
    const baseSorted = [...(ts.baseRows || [])];
    const fallbackRelegated = !ts.relegatedTeam && relCount > 0 && baseSorted.length > relCount
      ? baseSorted.slice(-relCount).map(r => r.team).join(", ")
      : "";

    const upper = ts.playoffUpper || [];
    const lower = ts.playoffLower || [];
    const relegatedLabel = ts.relegatedTeam || fallbackRelegated;

    if (upper.length) {
      html += `<div class="team-section-divider"><span class="team-section-bar"></span><span>FELSŐ ÁG (1-${upper.length}. HELY)</span></div>`;
      html += `<div class="team-list">${upper.map((t, i) => renderTeamCardHtml(i + 1, t)).join("")}</div>`;
    }
    if (lower.length) {
      const startIdx = upper.length;
      html += `<div class="team-section-divider"><span class="team-section-bar"></span><span>ALSÓ ÁG (${startIdx + 1}-${startIdx + lower.length}. HELY)</span></div>`;
      html += `<div class="team-list">${lower.map((t, i) => renderTeamCardHtml(startIdx + i + 1, t)).join("")}</div>`;
    }
    if (relegatedLabel) {
      html += `
        <div class="relegated-box neu-inset">
          <div class="relegated-lbl">KIESETT CSAPAT</div>
          <div class="relegated-val">${esc(relegatedLabel)}</div>
        </div>
      `;
    }
  }

  out.innerHTML = html;

  out.querySelectorAll(".team-card").forEach(card => {
    card.addEventListener("click", () => {
      const tName = card.dataset.team;
      st.expandedTeam = st.expandedTeam === tName ? null : tName;
      renderCsapat();
    });
  });
}
