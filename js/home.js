function findHighlightedPlayer() {
  const fav = String(st.favoriteName || "").trim().toLowerCase();
  const players = st.data?.players || [];
  if (!fav || !players.length) return null;

  const allTeamNames = new Set([
    ...(st.data?.teamStandings?.baseRows || []).map(x => String(x.team || "").trim().toLowerCase()),
    ...players.map(x => String(x.team || "").trim().toLowerCase())
  ]);
  if (allTeamNames.has(fav)) return null;

  const exact = players.find(p => String(p.name || "").trim().toLowerCase() === fav);
  if (exact) return exact;

  return players.find(p => String(p.name || "").toLowerCase().includes(fav)) || null;
}

function findHighlightedTeam(activeTeamTable) {
  const fav = String(st.favoriteName || "").trim().toLowerCase();
  if (!fav) return null;

  const exactInTable = activeTeamTable.find(t => String(t.team || "").trim().toLowerCase() === fav);
  if (exactInTable) return normTeam(exactInTable.team);

  const partialInTable = activeTeamTable.find(t => String(t.team || "").toLowerCase().includes(fav));
  if (partialInTable) return normTeam(partialInTable.team);

  const allTeams = Array.from(new Set([
    ...(st.data?.teamStandings?.baseRows || []).map(x => normTeam(x.team)),
    ...(st.data?.players || []).map(x => normTeam(x.team))
  ])).filter(Boolean);

  return allTeams.find(t => t.toLowerCase().includes(fav)) || null;
}

function renderRingSvg(val, maxVal, strokeColor) {
  const r = 19;
  const circ = 2 * Math.PI * r;
  const ratio = Math.max(0, Math.min(1, Number(val || 0) / (maxVal || 100)));
  const dash = (circ * ratio).toFixed(1);
  return `
    <svg viewBox="0 0 46 46" width="46" height="46" style="position:absolute;inset:0;transform:rotate(-90deg);">
      <circle cx="23" cy="23" r="${r}" fill="none" stroke="rgba(121,85,72,0.18)" stroke-width="4.5" />
      <circle cx="23" cy="23" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="4.5" stroke-dasharray="${dash} ${circ.toFixed(1)}" stroke-linecap="round" />
    </svg>
  `;
}

function renderFormBadges(codes) {
  const list = (codes || []).slice(-5);
  if (!list.length) return `<span class="muted">-</span>`;
  return `<div class="my-form-badges">` + list.map(code => {
    const normalized = String(code || "").trim().toUpperCase();
    const cls = normalized === "GY" ? "gy" : (normalized === "V" ? "v" : "d");
    const bg = normalized === "GY" ? "#2e7d32" : (normalized === "V" ? "#c62828" : "#8c96a6");
    return `<span class="my-form-badge ${cls}" data-res="${esc(normalized)}" style="background:${bg};">${esc(normalized)}</span>`;
  }).join("") + `</div>`;
}

function getTeamRecentForm(tName, rawMatches) {
  const resList = [];
  for (const m of (rawMatches || [])) {
    const ht = normTeam(m.hazai_csapat);
    const vt = normTeam(m.vendeg_csapat);
    const pr = parsePair(m.papir_vegeredmeny);
    if (!pr) continue;
    if (ht === tName) resList.push(pr.a > pr.b ? "GY" : (pr.a < pr.b ? "V" : "D"));
    else if (vt === tName) resList.push(pr.b > pr.a ? "GY" : (pr.b < pr.a ? "V" : "D"));
  }
  return resList.slice(-5);
}

function getHomeRoundGroupInfo(m) {
  const rawLabel = String(m?.forduloNev || "").trim();
  const metaText = `${m?.tipus || ""} ${m?.szakasz || ""} ${rawLabel}`;
  const isPlayoff = /rájátszás|rajatszas|alsóház|alsohaz|felsőház|felsohaz|felso|also|\br\s*\d+/i.test(metaText);
  const numMatch = rawLabel.match(/\d+/);
  const num = numMatch ? Number(numMatch[0]) : (Number(m?.fordulo) || 0);

  if (isPlayoff) {
    return {
      isPlayoff: true,
      sortKey: 1000 + (num > 0 ? num : 999),
      label: num > 0 ? `Rájátszás - ${num}. forduló` : "Rájátszás"
    };
  }

  return {
    isPlayoff: false,
    sortKey: num > 0 ? num : 999,
    label: num > 0 ? `${num}. forduló` : (rawLabel || "Forduló")
  };
}

function hasPlayedHomeMatchData(m) {
  if (!m || typeof m !== "object") return false;
  const pr = parsePair(m.papir_vegeredmeny);
  if (pr && (pr.a > 0 || pr.b > 0)) return true;
  if (Array.isArray(m.meccsek) && m.meccsek.some(g => {
    const lr = parsePair(g?.eredmeny);
    return (lr && (lr.a > 0 || lr.b > 0)) || Number(g?.h_atlag || 0) > 0 || Number(g?.v_atlag || 0) > 0;
  })) return true;
  if (Array.isArray(m.statisztikak) && m.statisztikak.some(s =>
    Number(s?.d_170 || 0) > 0 || Number(s?.d_140 || 0) > 0 || Number(s?.do_100 || 0) > 0 || Number(s?.co_70 || 0) > 0
  )) return true;
  return false;
}

function renderHeroWinnersHtml(winners, categoryLabel) {
  if (!winners || !winners.length) return "";
  return `
    ${winners.map((w, idx) => `
      <div style="${idx > 0 ? "margin-top:6px;" : ""}">
        <div class="hero-name" style="line-height:1.15;">${esc(w.name)}</div>
        ${w.team ? `<div class="hero-sub-team" style="font-weight:400;font-size:0.64rem;line-height:1.15;opacity:0.82;">${esc(w.team)}</div>` : ""}
      </div>
    `).join("")}
    <div class="hero-sub-cat" style="margin-top:3px;">${esc(categoryLabel)}</div>
  `;
}

function renderTop3RankBadge(rank) {
  if (rank === 1) return `<span class="top3-rank-cell"><span class="medal">🥇</span></span>`;
  if (rank === 2) return `<span class="top3-rank-cell"><span class="medal">🥈</span></span>`;
  if (rank === 3) return `<span class="top3-rank-cell"><span class="medal">🥉</span></span>`;
  return `<span class="top3-rank-cell top3-fav-rank">${rank}.</span>`;
}

function renderHomeNextRoundCardHtml() {
  if (typeof isSeasonClosed === "function" && isSeasonClosed()) return "";
  if (typeof getNextUpcomingScheduleRound !== "function") return "";

  const nextRound = getNextUpcomingScheduleRound();
  if (!nextRound) return "";

  const isOpen = Boolean(st.homeNextRoundExpanded);
  const fullMap = cachedContext?.fullTeamNameMap || new Map();
  const toFull = rawT => formatFullTeamName(rawT, fullMap);
  const titleText = typeof formatScheduleRoundTitle === "function"
    ? formatScheduleRoundTitle(nextRound.rn)
    : nextRound.rn;
  const statusPillHtml = typeof renderScheduleStatusPill === "function"
    ? renderScheduleStatusPill(nextRound.dt, false)
    : `<span class="cal-status-pill active">Aktuális</span>`;

  const matchesHtml = nextRound.items && nextRound.items.length
    ? nextRound.items.map(it => `
        <div class="cal-match-row">
          <div class="cal-m-home">${esc(toFull(it.hazai_csapat))}</div>
          <div class="cal-m-vs">vs</div>
          <div class="cal-m-away">${esc(toFull(it.vendeg_csapat))}</div>
        </div>
      `).join("")
    : `<div class="muted" style="font-size:0.8rem;">Még nincsenek rögzített mérkőzések ehhez a fordulóhoz.</div>`;

  const byeHtml = nextRound.byeFullNames && nextRound.byeFullNames.length
    ? `<div class="cal-bye-row">Pihenőnapos: ${esc(nextRound.byeFullNames.join(", "))}</div>`
    : "";

  const bodyHtml = isOpen
    ? `<div class="cal-round-body">${matchesHtml}${byeHtml}</div>`
    : (byeHtml ? `<div class="cal-round-body">${byeHtml}</div>` : "");

  return `
    <div class="dash-stack" style="margin-bottom:12px;">
      <div class="cal-round-card" id="home-next-round-card">
        <div class="cal-round-head" id="home-next-round-head">
          <div class="cal-round-left">
            <div class="cal-round-title">${esc(titleText)}</div>
            ${nextRound.dt ? `<div class="cal-round-date">${esc(nextRound.dt)}</div>` : ""}
          </div>
          <div class="cal-round-right">
            ${statusPillHtml}
            <span class="mc-arrow">${isOpen ? "▴" : "▾"}</span>
          </div>
        </div>
        ${bodyHtml}
      </div>
    </div>
  `;
}

function renderHome() {
  const out = document.getElementById("home-out");
  const d = st.data;
  if (!out) return;

  if (typeof syncResetPlayoffMenuItem === "function") {
    syncResetPlayoffMenuItem();
  }

  const scorerBannerHtml = ((typeof SHOW_STANDALONE_SCORER !== "undefined" ? SHOW_STANDALONE_SCORER : false) && st.showScorerBtn) ? `
    <div class="scorer-launch-banner">
      <button type="button" class="scorer-launch-btn" id="home-open-scorer-btn">
        <span class="scorer-btn-content">
          <span class="scorer-btn-text">DARTS SZÁMLÁLÓ</span>
        </span>
        <img src="img/scorer-dartboard.webp" alt="" class="scorer-btn-dartboard" aria-hidden="true" />
      </button>
    </div>
  ` : "";

  const nextRoundCardHtml = renderHomeNextRoundCardHtml();

  if (!d || !Array.isArray(d.players) || !d.players.length) {
    out.innerHTML = `
      ${scorerBannerHtml}
      ${nextRoundCardHtml}
      <div class="muted" style="text-align:center;padding:18px 8px;">
        A(z) ${esc(st.season || "")}. évi szezonhoz még nincs elérhető adat.
      </div>
    `;
    document.getElementById("home-open-scorer-btn")?.addEventListener("click", () => switchView("scorer"));
    document.getElementById("home-next-round-head")?.addEventListener("click", () => {
      st.homeNextRoundExpanded = !st.homeNextRoundExpanded;
      renderHome();
    });
    return;
  }

  const showAvg = isThreeDartAvgEnabled();
  const candidateMatches = (d.rawMatches || []).filter(m => {
    const info = getHomeRoundGroupInfo(m);
    if (st.playoffCleared && info.isPlayoff) return false;
    return hasPlayedHomeMatchData(m);
  });
  const pool = candidateMatches.length ? candidateMatches : (d.rawMatches || []);

  let lastRoundSortKey = -1;
  let lastRound = "";
  for (const m of pool) {
    const info = getHomeRoundGroupInfo(m);
    if (info.sortKey > lastRoundSortKey) {
      lastRoundSortKey = info.sortKey;
      lastRound = info.label;
    }
  }

  const lastRoundMatches = lastRoundSortKey >= 0
    ? pool.filter(m => getHomeRoundGroupInfo(m).sortKey === lastRoundSortKey)
    : [];

  const avgByPlayer = new Map();
  const extraByPlayer = new Map();
  const c140ByPlayer = new Map();

  for (const m of lastRoundMatches) {
    const ht = normTeam(m.hazai_csapat);
    const vt = normTeam(m.vendeg_csapat);

    if (showAvg) {
      for (const g of (m.meccsek || [])) {
        if (isPairName(g.hazai) || isPairName(g.vendeg)) continue;
        const ha = Number(g.h_atlag || 0);
        const va = Number(g.v_atlag || 0);

        if (ha > 0) {
          const hName = normName(g.hazai);
          const hKey = `${ht}|${hName}`.toLowerCase();
          const prev = avgByPlayer.get(hKey);
          if (!prev || ha > prev.val) {
            avgByPlayer.set(hKey, { name: hName, team: ht, val: ha });
          }
        }
        if (va > 0) {
          const vName = normName(g.vendeg);
          const vKey = `${vt}|${vName}`.toLowerCase();
          const prev = avgByPlayer.get(vKey);
          if (!prev || va > prev.val) {
            avgByPlayer.set(vKey, { name: vName, team: vt, val: va });
          }
        }
      }
    }

    for (const s of (m.statisztikak || [])) {
      const pName = normName(s.nev);
      const pTeam = normTeam(s.csapat);
      if (!pName) continue;
      const pKey = `${pTeam}|${pName}`.toLowerCase();

      const ex = (Number(s.d_170 || 0) * 2) + (Number(s.do_100 || 0) * 2) + (Number(s.d_140 || 0) * 1) + (Number(s.co_70 || 0) * 1);
      if (ex > 0) {
        const prev = extraByPlayer.get(pKey) || { name: pName, team: pTeam, val: 0 };
        prev.val += ex;
        extraByPlayer.set(pKey, prev);
      }

      const c140 = Number(s.d_140 || 0);
      if (c140 > 0) {
        const prev = c140ByPlayer.get(pKey) || { name: pName, team: pTeam, val: 0 };
        prev.val += c140;
        c140ByPlayer.set(pKey, prev);
      }
    }
  }

  const pickBestGroup = (mapObj, isFloat = false) => {
    const list = Array.from(mapObj.values()).filter(x => x.val > 0);
    if (!list.length) return null;
    const maxVal = Math.max(...list.map(x => x.val));
    const winners = list
      .filter(x => isFloat ? Math.abs(x.val - maxVal) < 0.005 : x.val === maxVal)
      .sort((a, b) => a.name.localeCompare(b.name, "hu"));
    return { val: maxVal, winners };
  };

  const bestRoundAvg = showAvg ? pickBestGroup(avgByPlayer, true) : null;
  const bestRoundExtra = pickBestGroup(extraByPlayer, false);
  const bestRound140 = pickBestGroup(c140ByPlayer, false);

  const top3 = d.players.slice(0, 3);
  const playoffAlreadyActive = !st.playoffCleared && Boolean(st.playoffStarted);
  const showPlayoffBanner = !(typeof isSeasonClosed === "function" && isSeasonClosed()) && !playoffAlreadyActive && isRegularSeasonFinished();
  const favPlayer = findHighlightedPlayer();
  const favInTop3 = favPlayer ? top3.some(p => makePlayerKey(p.name, p.team) === makePlayerKey(favPlayer.name, favPlayer.team)) : false;

  const favForm = favPlayer
    ? [...(favPlayer.historyMatches || [])].reverse().slice(-5).map(m => m.win ? "GY" : "V")
    : [];

  const activeTeamTable = (d.teamStandings?.hasPlayoff && !st.showBaseArchive)
    ? [...(d.teamStandings?.playoffUpper || []), ...(d.teamStandings?.playoffLower || [])]
    : (d.teamStandings?.baseRows || []);

  const selectedTeamOnly = !favPlayer ? findHighlightedTeam(activeTeamTable) : null;
  const favTeamName = favPlayer ? normTeam(favPlayer.team) : (selectedTeamOnly || "");
  const favTeamIdx = favTeamName
    ? activeTeamTable.findIndex(t => normTeam(t.team).toLowerCase() === favTeamName.toLowerCase())
    : -1;
  const favTeamRow = favTeamIdx >= 0 ? activeTeamTable[favTeamIdx] : { team: favTeamName };
  const favTeamRank = favTeamIdx >= 0 ? favTeamIdx + 1 : 1;

  const favTeamAvg = (showAvg && favTeamName) ? calcRealTeamAvg(favTeamName, d.rawMatches) : 0;
  const favTeamForm = favTeamName ? getTeamRecentForm(favTeamName, d.rawMatches) : [];

  const teammates = favTeamName
    ? d.players
        .filter(p => normTeam(p.team).toLowerCase() === favTeamName.toLowerCase())
        .sort((a, b) => (b.pts - a.pts) || (b.diff - a.diff) || (b.avg - a.avg) || a.name.localeCompare(b.name, "hu"))
    : [];

  const hasAnyFav = Boolean(favPlayer || favTeamName);
  const myStatSectionHtml = hasAnyFav ? `
    <div class="dash-sec-title">SAJÁT STATISZTIKA</div>
    <div class="dash-stack">
      ${favPlayer ? `
        <div class="my-stat-card" data-jump="ranking">
          ${showAvg ? `
            <div class="my-ring-wrap">
              <div class="my-ring-box">
                ${renderRingSvg(favPlayer.avg, 100, "#6d4c41")}
                <span class="my-ring-val">${fmtOneDec(favPlayer.avg)}</span>
              </div>
              <div class="my-ring-lbl">ÁTLAG</div>
            </div>
          ` : `
            <div class="my-ring-wrap">
              <div class="my-ring-box">
                ${renderRingSvg(favPlayer.pts, Math.max(10, top3[0]?.pts || 100), "#6d4c41")}
                <span class="my-ring-val">${favPlayer.pts}</span>
              </div>
              <div class="my-ring-lbl">PONT</div>
            </div>
          `}
          <div class="my-stat-main">
            <div class="my-stat-title">${esc(favPlayer.name)}</div>
            ${renderFormBadges(favForm)}
          </div>
          <div class="my-rank-side">
            <div class="my-rank-num">${favPlayer.rank}.</div>
            <div class="my-rank-lbl">Hely</div>
          </div>
        </div>
      ` : ""}

      ${favTeamName ? `
        <div class="my-stat-card" data-jump="standings">
          ${showAvg ? `
            <div class="my-ring-wrap">
              <div class="my-ring-box">
                ${renderRingSvg(favTeamAvg, 100, "#6d4c41")}
                <span class="my-ring-val">${fmtOneDec(favTeamAvg)}</span>
              </div>
              <div class="my-ring-lbl">CSAPAT ÁTLAG</div>
            </div>
          ` : `
            <div class="my-ring-wrap">
              <div class="my-ring-box">
                ${renderRingSvg(favTeamRow.pts || 0, Math.max(10, activeTeamTable[0]?.pts || 30), "#6d4c41")}
                <span class="my-ring-val">${favTeamRow.pts || 0}</span>
              </div>
              <div class="my-ring-lbl">CSAPAT PONT</div>
            </div>
          `}
          <div class="my-stat-main">
            <div class="my-stat-title" style="font-size:0.74rem;font-weight:500;opacity:0.86;">${esc(favTeamRow.team || favTeamName)}</div>
            ${renderFormBadges(favTeamForm)}
          </div>
          <div class="my-rank-side">
            <div class="my-rank-num">${favTeamRank}.</div>
            <div class="my-rank-lbl">Hely</div>
          </div>
        </div>
      ` : ""}
    </div>
  ` : "";

  const hasWeekCards = Boolean(bestRoundAvg || bestRoundExtra || bestRound140);
  const weekSectionHtml = hasWeekCards ? `
    <div class="dash-sec-title">A HÉT JÁTÉKOSAI (${esc(lastRound)})</div>
    <div class="dash-stack">
      ${bestRoundAvg ? `
        <div class="hero-card grad-gold" data-jump="records">
          <div class="hero-left">
            <div style="min-width:0;">
              ${renderHeroWinnersHtml(bestRoundAvg.winners, "Legmagasabb Átlag")}
            </div>
          </div>
          <div class="hero-val">${fmtAvg(bestRoundAvg.val)}</div>
        </div>
      ` : ""}
      ${bestRoundExtra ? `
        <div class="hero-card grad-red" data-jump="records">
          <div class="hero-left">
            <div style="min-width:0;">
              ${renderHeroWinnersHtml(bestRoundExtra.winners, "Legtöbb Extra Pont")}
            </div>
          </div>
          <div class="hero-val">${bestRoundExtra.val} pont</div>
        </div>
      ` : ""}
      ${bestRound140 ? `
        <div class="hero-card grad-green" data-jump="records">
          <div class="hero-left">
            <div style="min-width:0;">
              ${renderHeroWinnersHtml(bestRound140.winners, "Legtöbb 140+")}
            </div>
          </div>
          <div class="hero-val">${bestRound140.val} db</div>
        </div>
      ` : ""}
    </div>
  ` : "";

  out.innerHTML = `
    ${showPlayoffBanner ? `
      <div class="start-playoff-banner">
        <button type="button" class="start-playoff-btn" id="home-start-playoff-btn">
          <span>▶</span>
          <span>RÁJÁTSZÁS INDÍTÁSA</span>
        </button>
      </div>
    ` : ""}

    ${scorerBannerHtml}

    ${nextRoundCardHtml}

    ${myStatSectionHtml}

    ${weekSectionHtml}

    <div class="dash-sec-title">LIGA LEGJOBBJAI (TOP 3)</div>
    <div class="top3-card grad-purple" data-jump="ranking">
      <div class="top3-header-row">
        <div class="top3-header-icon">⚑</div>
        <span>Egyéni Ranglista</span>
      </div>
      ${top3.map((p, i) => `
        <div class="top3-row">
          <div class="top3-left">
            ${renderTop3RankBadge(i + 1)}
            <div style="display:flex;flex-direction:column;min-width:0;line-height:1.2;">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.name)}</span>
              ${p.team ? `<span style="font-weight:400;font-size:0.62rem;opacity:0.82;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.team)}</span>` : ""}
            </div>
          </div>
          <div class="hero-val">${p.pts} pont</div>
        </div>
      `).join("")}
      ${favPlayer && !favInTop3 ? `
        <div class="top3-fav-divider"></div>
        <div class="top3-row" style="padding-bottom:0;">
          <div class="top3-left">
            ${renderTop3RankBadge(favPlayer.rank)}
            <div style="display:flex;flex-direction:column;min-width:0;line-height:1.2;">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(favPlayer.name)}</span>
              ${favPlayer.team ? `<span style="font-weight:400;font-size:0.62rem;opacity:0.82;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(favPlayer.team)}</span>` : ""}
            </div>
          </div>
          <div class="top3-fav-pill">${favPlayer.pts} pont</div>
        </div>
      ` : ""}
    </div>

    ${favTeamName && teammates.length ? `
      <div class="dash-sec-title">CSAPATTÁRSAK RANGSORA</div>
      <div class="top3-card grad-slate" data-jump="ranking">
        <div class="top3-header-row">
          <div class="top3-header-icon">👥</div>
          <span style="font-size:0.74rem;font-weight:500;opacity:0.88;">${esc(favTeamRow.team || favTeamName)}</span>
        </div>
        ${teammates.map(tm => `
          <div class="mate-row">
            <div class="mate-left">
              <span class="mate-rank">${tm.rank}.</span>
              <span class="mate-name">${esc(tm.name)}</span>
            </div>
            <div class="mate-right">
              <div class="mate-pts">${tm.pts} pont</div>
              <div class="mate-legs">${tm.legW}:${tm.legL} (${fmtDiff(tm.diff)})</div>
            </div>
          </div>
        `).join("")}
      </div>
    ` : ""}
  `;

  document.getElementById("home-start-playoff-btn")?.addEventListener("click", triggerStartPlayoff);
  document.getElementById("home-open-scorer-btn")?.addEventListener("click", () => switchView("scorer"));
  document.getElementById("home-next-round-head")?.addEventListener("click", () => {
    st.homeNextRoundExpanded = !st.homeNextRoundExpanded;
    renderHome();
  });

  out.querySelectorAll("[data-jump]").forEach(el => {
    el.addEventListener("click", () => switchView(el.dataset.jump));
  });
}
