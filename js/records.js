let cachedRecordTypeOptions = [];

function cleanRecordRoundLabel(rawLabel) {
  return String(rawLabel || "")
    .replace(/\s*\((?:Felsőház|Alsóház|Felsohaz|Alsohaz)\)/gi, "")
    .replace(/\s*\((?:Felső ág|Alsó ág|Felso ag|Also ag)\)/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function fillRecordSelectors(players) {
  const showAvg = isThreeDartAvgEnabled();
  const baseTypes = st.recTab === "individual" ? IND_RECORD_TYPES : TEAM_RECORD_TYPES;
  const types = showAvg
    ? baseTypes
    : baseTypes.filter(t => t !== "Legmagasabb átlag (össz. mérk.)" && t !== "Legmagasabb meccsátlag");

  if (!types.includes(st.recType)) st.recType = types[0];
  cachedRecordTypeOptions = types.map(t => ({ value: t, label: t }));
  const typeLbl = document.getElementById("rec-type-label");
  if (typeLbl) typeLbl.textContent = st.recType;

  const pFilter = document.getElementById("rec-player-filter");
  if (pFilter) pFilter.style.display = st.recTab === "individual" ? "block" : "none";
}

function updateRecordPlayerSuggestions() {
  const inp = document.getElementById("rec-player-search");
  const listEl = document.getElementById("rec-player-suggest");
  const clearBtn = document.getElementById("rec-player-clear-btn");
  const players = st.data?.players || [];
  if (!inp || !listEl) return;

  const raw = inp.value;
  const q = raw.trim().toLowerCase();
  if (clearBtn) clearBtn.classList.toggle("visible", raw.length > 0);

  if (!q) {
    listEl.classList.remove("open");
    listEl.innerHTML = "";
    if (st.recSelectedPlayer) {
      st.recSelectedPlayer = "";
      renderRekord();
    }
    return;
  }

  const matches = players
    .filter(p => `${p.name} ${p.team}`.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, "hu") || a.team.localeCompare(b.team, "hu"))
    .slice(0, 12);

  if (!matches.length) {
    listEl.classList.remove("open");
    listEl.innerHTML = "";
    return;
  }

  listEl.innerHTML = matches.map(p => {
    const pk = makePlayerKey(p.name, p.team);
    return `
      <button type="button" class="suggest-item" data-recpick="${esc(pk)}" data-recname="${esc(p.name)}">
        <span>${esc(p.name)}</span>
        <span class="suggest-sub">${esc(p.team || "Játékos")}</span>
      </button>
    `;
  }).join("");
  listEl.classList.add("open");

  listEl.querySelectorAll(".suggest-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const pk = btn.dataset.recpick || "";
      const pName = btn.dataset.recname || "";
      inp.value = pName;
      st.recPlayerQuery = pName;
      st.recSelectedPlayer = pk;
      st.expandedRecordKey = null;
      if (clearBtn) clearBtn.classList.toggle("visible", pName.length > 0);
      listEl.classList.remove("open");
      listEl.innerHTML = "";
      renderRekord();
    });
  });
}

function renderRekord() {
  const out = document.getElementById("rekord-out");
  const d = st.data;
  if (!d || !d.players.length) {
    out.textContent = "Nincs adat.";
    return;
  }

  const showAvg = isThreeDartAvgEnabled();
  const rb = d.recordsBundle;

  if (st.recTab === "individual" && st.recSelectedPlayer) {
    const p = d.players.find(x =>
      makePlayerKey(x.name, x.team) === st.recSelectedPlayer || x.name === st.recSelectedPlayer
    );
    if (!p) {
      out.textContent = "Nincs találat erre a játékosra.";
      return;
    }
    const pk = makePlayerKey(p.name, p.team);
    const histList = d.rankHistory?.["Összes"]?.get(pk) || d.rankHistory?.["Összes"]?.get(p.name.toLowerCase()) || [];
    const matchRows = p.historyMatches.map(m => `
      <div class="mh-row">
        <div class="mh-round">${esc(cleanRecordRoundLabel(extractRoundLabel(m.round, 0)))}</div>
        <div class="mh-opp">${esc(m.oppTeam || m.opp)}</div>
        <div class="mh-res ${m.win ? "win" : ""}">${esc(m.res)}</div>
        ${showAvg ? `<div class="mh-avg">${fmtAvg(m.avg)}</div>` : ""}
      </div>
    `).join("");

    out.innerHTML = `
      <div class="player-profile-card neu-inset">
        <div class="ppc-head-row">
          <div class="ppc-name">${esc(p.name)}</div>
          <div class="ppc-rank">#${p.rank}.</div>
        </div>
        <div class="ppc-team">${esc(p.team || "-")}</div>
        <div class="badges-row">
          <div class="stat-badge sb-matches"><div class="sb-lbl">MECCS</div><div class="sb-val">${p.matchesPlayed}</div></div>
          <div class="stat-badge sb-gy"><div class="sb-lbl">GYŐZELEM</div><div class="sb-val">${p.wins}</div></div>
          ${showAvg ? `<div class="stat-badge sb-avg"><div class="sb-lbl">ÁTLAG</div><div class="sb-val">${fmtAvg(p.avg)}</div></div>` : ""}
          ${showAvg ? `<div class="stat-badge sb-maxavg"><div class="sb-lbl">MAX ÁTLAG</div><div class="sb-val">${fmtAvg(p.maxMatchAvg)}</div></div>` : ""}
          <div class="stat-badge sb-pts"><div class="sb-lbl">PONT</div><div class="sb-val">${p.pts}</div></div>
        </div>
        <div class="badges-row">
          <div class="stat-badge sb-170"><div class="sb-lbl">170+</div><div class="sb-val">${p.d170}</div></div>
          <div class="stat-badge sb-140"><div class="sb-lbl">140+</div><div class="sb-val">${p.d140}</div></div>
          <div class="stat-badge sb-do100"><div class="sb-lbl">DO 100+</div><div class="sb-val">${p.do100}</div></div>
          <div class="stat-badge sb-co70"><div class="sb-lbl">DO 70+</div><div class="sb-val">${p.co70}</div></div>
          <div class="stat-badge sb-win"><div class="sb-lbl">L+/-</div><div class="sb-val">${fmtDiff(p.diff)}</div></div>
        </div>
        ${renderRankSvg(histList)}
      </div>
      <div class="team-expand-title">MÉRKŐZÉSTÖRTÉNET</div>
      <div class="match-history-list">${matchRows || `<div class="muted">Nincs mérkőzés.</div>`}</div>
    `;
    return;
  }

  if (st.recTab === "individual") {
    const type = st.recType;
    let list = [...d.players];

    if (type === "Legtöbb győzelem") list.sort((a, b) => (b.wins - a.wins) || (a.matchesPlayed - b.matchesPlayed));
    else if (type === "Súlyozott győzelmi arány") list.sort((a, b) => (b.weightedWinPct - a.weightedWinPct) || (b.wins - a.wins) || (a.matchesPlayed - b.matchesPlayed));
    else if (type === "Összes extra pont") list = list.filter(p => p.extraPts > 0).sort((a, b) => b.extraPts - a.extraPts);
    else if (type === "Legtöbb 170+") list = list.filter(p => p.d170 > 0).sort((a, b) => b.d170 - a.d170);
    else if (type === "Legtöbb 140+") list = list.filter(p => p.d140 > 0).sort((a, b) => b.d140 - a.d140);
    else if (type === "Legtöbb DO 100+") list = list.filter(p => p.do100 > 0).sort((a, b) => b.do100 - a.do100);
    else if (type === "Legtöbb DO 70+") list = list.filter(p => p.co70 > 0).sort((a, b) => b.co70 - a.co70);
    else if (type === "Legmagasabb átlag (össz. mérk.)") list = list.filter(p => p.avg > 0).sort((a, b) => b.avg - a.avg);
    else if (type === "Legmagasabb meccsátlag") list = list.filter(p => p.maxMatchAvg > 0).sort((a, b) => b.maxMatchAvg - a.maxMatchAvg);
    else if (type === "Leghosszabb győzelmi sorozat") list = list.filter(p => p.maxStreak > 0).sort((a, b) => (b.maxStreak - a.maxStreak) || (b.wins - a.wins));
    else if (type === "Legtöbb 2:0-s győzelem") list = list.filter(p => p.clean20Wins > 0).sort((a, b) => (b.clean20Wins - a.clean20Wins) || (b.wins - a.wins));

    const clickableTypes = new Set(["Összes extra pont", "Legtöbb 170+", "Legtöbb 140+", "Legtöbb DO 100+", "Legtöbb DO 70+", "Legmagasabb meccsátlag"]);
    const isClickable = clickableTypes.has(type);

    out.innerHTML = `<div class="p-list">` + list.map((p, idx) => {
      const pos = idx + 1;
      const pk = makePlayerKey(p.name, p.team);
      const key = `ind__${pk}`;
      const isOpen = isClickable && st.expandedRecordKey === key;
      const favCls = isFavoriteMatch(p.name, p.team) ? "fav-highlight" : "";

      let rightHtml = `<div class="rec-badge">${p.wins}</div>`;
      if (type === "Legtöbb győzelem") {
        rightHtml = `<div class="rec-badge"><span class="rec-played-sub">${p.matchesPlayed}/</span><span>${p.wins}</span></div>`;
      } else if (type === "Súlyozott győzelmi arány") {
        rightHtml = `<div><div class="rec-badge">${p.weightedWinPct.toFixed(1).replace(".", ",")}%</div><div class="rec-badge-sub">(${p.matchesPlayed}/${p.wins})</div></div>`;
      } else if (type === "Összes extra pont") {
        rightHtml = `<div class="rec-badge">${p.extraPts}</div>`;
      } else if (type === "Legtöbb 170+") {
        rightHtml = `<div class="rec-badge">${p.d170}</div>`;
      } else if (type === "Legtöbb 140+") {
        rightHtml = `<div class="rec-badge">${p.d140}</div>`;
      } else if (type === "Legtöbb DO 100+") {
        rightHtml = `<div class="rec-badge">${p.do100}</div>`;
      } else if (type === "Legtöbb DO 70+") {
        rightHtml = `<div class="rec-badge">${p.co70}</div>`;
      } else if (type === "Legmagasabb átlag (össz. mérk.)") {
        rightHtml = `<div class="rec-badge">${fmtAvg(p.avg)}</div>`;
      } else if (type === "Legmagasabb meccsátlag") {
        rightHtml = `<div class="rec-badge">${fmtAvg(p.maxMatchAvg)}</div>`;
      } else if (type === "Leghosszabb győzelmi sorozat") {
        rightHtml = `<div class="rec-badge">${p.maxStreak}</div>`;
      } else if (type === "Legtöbb 2:0-s győzelem") {
        rightHtml = `<div class="rec-badge">${p.clean20Wins}</div>`;
      }

      let expandHtml = "";
      if (isOpen) {
        if (type === "Összes extra pont") {
          expandHtml = `
            <div class="team-expand-box">
              <div class="team-expand-title">AZ EXTRA PONTOK ÖSSZETÉTELE</div>
              <div class="badges-row" style="margin-bottom:0;">
                <div class="stat-badge sb-170"><div class="sb-lbl">170+</div><div class="sb-val">${p.d170}</div></div>
                <div class="stat-badge sb-140"><div class="sb-lbl">140+</div><div class="sb-val">${p.d140}</div></div>
                <div class="stat-badge sb-do100"><div class="sb-lbl">DO 100+</div><div class="sb-val">${p.do100}</div></div>
                <div class="stat-badge sb-co70"><div class="sb-lbl">DO 70+</div><div class="sb-val">${p.co70}</div></div>
                <div class="stat-badge sb-win"><div class="sb-lbl">Pont</div><div class="sb-val">${p.extraPts}</div></div>
              </div>
            </div>
          `;
        } else if (type === "Legmagasabb meccsátlag") {
          const info = rb?.playerMaxAvgCtx?.get(pk);
          const roundTxt = cleanRecordRoundLabel(info?.roundName || "");
          expandHtml = `
            <div class="team-expand-box">
              <div class="team-expand-title">ELÉRVE</div>
              <div class="rec-ctx-item"><span>${esc(info ? `${roundTxt}, ${info.oppTeam} ellen` : "Nincs adat")}</span></div>
            </div>
          `;
        } else {
          const ctxArr = rb?.playerCtx?.get(pk)?.get(type) || [];
          expandHtml = `
            <div class="team-expand-box">
              <div class="team-expand-title">RÉSZLETEZÉS</div>
              ${ctxArr.length ? ctxArr.map(c => {
                const roundTxt = cleanRecordRoundLabel(c.roundName);
                return `
                  <div class="rec-ctx-item">
                    <span>• ${esc(`${roundTxt}, ${c.oppTeam} ellen`)}</span>
                    <strong>${c.count} db</strong>
                  </div>
                `;
              }).join("") : `<div class="muted">Nincs adat.</div>`}
            </div>
          `;
        }
      }

      return `
        <div class="p-card neu-card ${favCls}" data-rkey="${isClickable ? esc(key) : ""}">
          <div class="p-row-top">
            <div class="rank-wrap">
              <div class="rank-main">${medal(pos)}</div>
              ${trendHtml(p.trend)}
            </div>
            <div class="p-info">
              <div class="p-name">${esc(p.name)}</div>
              <div class="p-team">${esc(p.team || "-")}</div>
            </div>
            ${rightHtml}
          </div>
          ${expandHtml}
        </div>
      `;
    }).join("") + `</div>`;

    out.querySelectorAll(".p-card[data-rkey]").forEach(card => {
      const rk = card.dataset.rkey;
      if (!rk) return;
      card.addEventListener("click", () => {
        st.expandedRecordKey = st.expandedRecordKey === rk ? null : rk;
        renderRekord();
      });
    });
    return;
  }

  const type = st.recType;
  if (type === "Legjobb párosok") {
    const pairs = rb?.pairs || [];
    out.innerHTML = `<div class="p-list">` + pairs.map((pr, idx) => {
      const members = String(pr.pairName || "")
        .split(/\s*-\s*/)
        .map(x => x.trim())
        .filter(Boolean);
      const namesHtml = members.length >= 2
        ? members.map(mName => `<div class="p-name">${esc(mName)}</div>`).join("")
        : `<div class="p-name">${esc(pr.pairName)}</div>`;

      return `
        <div class="p-card neu-card ${isFavoriteMatch(pr.pairName, pr.team) ? "fav-highlight" : ""}">
          <div class="p-row-top" style="align-items:center;">
            <div class="rank-wrap">
              <div class="rank-main">${medal(idx + 1)}</div>
              ${trendHtml(pr.trend)}
            </div>
            <div class="p-info">
              ${namesHtml}
              <div class="p-team" style="margin-top:3px;">${esc(pr.team || "-")}</div>
              <div class="p-team" style="text-transform:none;opacity:0.85;margin-top:2px;">Legarány: ${pr.lw}:${pr.ll}</div>
            </div>
            <div class="rec-badge" style="text-align:center;padding:8px 10px;line-height:1.15;">
              <div>
                <span style="font-size:1.15rem;font-weight:900;">${pr.wins}</span>
                <span style="font-size:0.74rem;font-weight:700;margin-left:2px;">győzelem</span>
              </div>
              <div class="rec-played-sub" style="margin-top:3px;">(${pr.played} meccs)</div>
            </div>
          </div>
        </div>
      `;
    }).join("") + `</div>`;
    return;
  }

  let tList = [...(rb?.teamExtras || [])];
  if (type === "Összes extra pont") tList = tList.filter(t => t.extraPts > 0).sort((a, b) => b.extraPts - a.extraPts);
  else if (type === "Legmagasabb meccsátlag") tList = tList.filter(t => t.maxAvg > 0).sort((a, b) => b.maxAvg - a.maxAvg);
  else if (type === "Legtöbb 170+") tList = tList.filter(t => t.d170 > 0).sort((a, b) => b.d170 - a.d170);
  else if (type === "Legtöbb 140+") tList = tList.filter(t => t.d140 > 0).sort((a, b) => b.d140 - a.d140);
  else if (type === "Legtöbb DO 100+") tList = tList.filter(t => t.do100 > 0).sort((a, b) => b.do100 - a.do100);
  else if (type === "Legtöbb DO 70+") tList = tList.filter(t => t.co70 > 0).sort((a, b) => b.co70 - a.co70);

  out.innerHTML = `<div class="p-list">` + tList.map((t, idx) => {
    const key = `team__${t.team}`;
    const isOpen = st.expandedRecordKey === key;
    const favCls = isFavoriteMatch("", t.team) ? "fav-highlight" : "";

    let valStr = `${t.extraPts}`;
    if (type === "Legmagasabb meccsátlag") valStr = fmtAvg(t.maxAvg);
    else if (type === "Legtöbb 170+") valStr = `${t.d170}`;
    else if (type === "Legtöbb 140+") valStr = `${t.d140}`;
    else if (type === "Legtöbb DO 100+") valStr = `${t.do100}`;
    else if (type === "Legtöbb DO 70+") valStr = `${t.co70}`;

    let expandHtml = "";
    if (isOpen) {
      if (type === "Összes extra pont") {
        expandHtml = `
          <div class="team-expand-box">
            <div class="team-expand-title">AZ EXTRA PONTOK ÖSSZETÉTELE</div>
            <div class="badges-row" style="margin-bottom:0;">
              <div class="stat-badge sb-170"><div class="sb-lbl">170+</div><div class="sb-val">${t.d170}</div></div>
              <div class="stat-badge sb-140"><div class="sb-lbl">140+</div><div class="sb-val">${t.d140}</div></div>
              <div class="stat-badge sb-do100"><div class="sb-lbl">DO 100+</div><div class="sb-val">${t.do100}</div></div>
              <div class="stat-badge sb-co70"><div class="sb-lbl">DO 70+</div><div class="sb-val">${t.co70}</div></div>
              <div class="stat-badge sb-win"><div class="sb-lbl">Pont</div><div class="sb-val">${t.extraPts}</div></div>
            </div>
          </div>
        `;
      } else if (type === "Legmagasabb meccsátlag") {
        const info = rb?.teamMaxAvgCtx?.get(t.team);
        const roundTxt = cleanRecordRoundLabel(info?.roundName || "");
        expandHtml = `
          <div class="team-expand-box">
            <div class="team-expand-title">ELÉRVE</div>
            <div class="rec-ctx-item"><span>${esc(info ? `${roundTxt}, ${info.oppTeam} ellen` : "Nincs adat")}</span></div>
          </div>
        `;
      } else {
        const mMap = rb?.teamExtraCtx?.get(t.team)?.get(type);
        const entries = mMap ? Array.from(mMap.values()) : [];
        expandHtml = `
          <div class="team-expand-box">
            <div class="team-expand-title">RÉSZLETEZÉS CSAPATSZINTEN</div>
            ${entries.length ? entries.map(e => {
              const roundTxt = cleanRecordRoundLabel(e.roundName);
              const bLines = Array.from(e.breakdown.entries()).map(([pName, cnt]) =>
                `<div class="rec-ctx-breakdown">• ${esc(pName)}: ${cnt}</div>`
              ).join("");
              return `
                <div style="margin-bottom:6px;">
                  <div class="rec-ctx-item">
                    <span>• ${esc(`${roundTxt}, ${e.oppTeam} ellen`)}</span>
                    <strong>${e.count} db</strong>
                  </div>
                  ${bLines}
                </div>
              `;
            }).join("") : `<div class="muted">Nincs adat.</div>`}
          </div>
        `;
      }
    }

    return `
      <div class="p-card neu-card ${favCls}" data-rkey="${esc(key)}">
        <div class="p-row-top">
          <div class="rank-wrap">
            <div class="rank-main">${medal(idx + 1)}</div>
            ${trendHtml(t.trend)}
          </div>
          <div class="p-info">
            <div class="p-name">${esc(t.team)}</div>
          </div>
          <div class="rec-badge">${esc(valStr)}</div>
        </div>
        ${expandHtml}
      </div>
    `;
  }).join("") + `</div>`;

  out.querySelectorAll(".p-card[data-rkey]").forEach(card => {
    const rk = card.dataset.rkey;
    if (!rk) return;
    card.addEventListener("click", () => {
      st.expandedRecordKey = st.expandedRecordKey === rk ? null : rk;
      renderRekord();
    });
  });
}
