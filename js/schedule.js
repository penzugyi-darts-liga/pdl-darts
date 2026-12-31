function getScheduleRoundGroupName(rawName, rawType, forduloNum) {
  const baseName = String(rawName || "Forduló").trim();
  const combined = `${rawType || ""} ${baseName}`.toLowerCase();
  const isPlayoff = typeof isPlayoffRoundLabel === "function"
    ? isPlayoffRoundLabel(combined)
    : /rájátszás|rajatszas|alsóház|alsohaz|felsőház|felsohaz|\br\s*\d+/i.test(combined);

  if (isPlayoff) {
    const numMatch = baseName.match(/\d+/);
    const num = numMatch ? Number(numMatch[0]) : (Number(forduloNum) || 0);
    return num > 0 ? `Rájátszás - ${num}. forduló` : "Rájátszás";
  }

  return baseName.replace(/\s*\((?:felsőház|felsohaz|alsóház|alsohaz)\)\s*$/i, "").trim() || "Forduló";
}

function getCanonicalRoundKey(rawName, rawType, forduloNum) {
  const s = String(rawName || "").trim();
  const combined = `${rawType || ""} ${s}`.toLowerCase();
  const numMatch = s.match(/\d+/);
  const num = numMatch ? Number(numMatch[0]) : (Number(forduloNum) || 0);
  const isPlayoff = typeof isPlayoffRoundLabel === "function"
    ? isPlayoffRoundLabel(combined)
    : /rájátszás|rajatszas|alsóház|alsohaz|felsőház|felsohaz|\br\s*\d+/i.test(combined);

  return `${isPlayoff ? "playoff" : "base"}_${num}`;
}

function formatScheduleRoundTitle(rName) {
  const s = String(rName || "").trim();
  const isPlayoff = typeof isPlayoffRoundLabel === "function"
    ? isPlayoffRoundLabel(s)
    : /rájátszás|rajatszas|alsóház|alsohaz|felsőház|felsohaz|\br\s*\d+/i.test(s);

  if (isPlayoff) {
    const numMatch = s.match(/\d+/);
    const num = numMatch ? Number(numMatch[0]) : 0;
    return num > 0 ? `Rájátszás - ${num}. forduló` : "Rájátszás";
  }

  const cleanBase = s.replace(/\s*\([^)]*\)\s*$/, "").trim();
  return typeof formatShortRoundHeader === "function"
    ? formatShortRoundHeader(cleanBase)
    : cleanBase;
}

function parseScheduleDateLocal(dateStr) {
  const m = String(dateStr || "").trim().match(/(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d);
  dt.setHours(0, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function getScheduleDaysUntil(dateStr) {
  const target = parseScheduleDateLocal(dateStr);
  if (!target) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function renderScheduleStatusPill(dateStr, isFinished) {
  if (isFinished) {
    return `<span class="cal-status-pill">Véget ért</span>`;
  }
  const days = getScheduleDaysUntil(dateStr);
  if (days === 0) {
    return `<span class="cal-status-pill active" style="background:rgba(211,47,47,0.18);color:#ef5350;font-weight:800;">Ma</span>`;
  }
  if (days === 1) {
    return `<span class="cal-status-pill active">Holnap</span>`;
  }
  if (days !== null && days > 1) {
    return `<span class="cal-status-pill active">${days} nap</span>`;
  }
  return `<span class="cal-status-pill active">Aktuális</span>`;
}

function buildScheduleRoundEntries() {
  const d = st.data || {};
  const allRaw = [...(d.rawMatches || [])].sort((a, b) =>
    (getRoundSortKey(b.forduloNev, b.fordulo) - getRoundSortKey(a.forduloNev, a.fordulo)) ||
    String(b.datum || "").localeCompare(String(a.datum || ""))
  );

  const fullMap = cachedContext?.fullTeamNameMap || new Map();
  const toFull = rawT => formatFullTeamName(rawT, fullMap);

  const rawByCanonKey = new Map();
  for (const m of allRaw) {
    const cKey = getCanonicalRoundKey(m.forduloNev, m.tipus, m.fordulo);
    if (!rawByCanonKey.has(cKey)) rawByCanonKey.set(cKey, []);
    rawByCanonKey.get(cKey).push(m);
  }

  const groupsByCanon = new Map();

  const ensureGroup = (cKey, rn, forduloNum) => {
    if (!groupsByCanon.has(cKey)) {
      groupsByCanon.set(cKey, {
        cKey,
        rn,
        rawItems: [...(rawByCanonKey.get(cKey) || [])],
        calMatches: [],
        calBye: [],
        calDatum: "",
        forduloNum
      });
    }
    return groupsByCanon.get(cKey);
  };

  const calMap = cachedContext?.calendarByRound;
  if (calMap && typeof calMap.entries === "function") {
    const calEntries = Array.from(calMap.entries()).sort((a, b) =>
      getRoundSortKey(b[1]?.forduloNev || b[0], b[1]?.fordulo) - getRoundSortKey(a[1]?.forduloNev || a[0], a[1]?.fordulo)
    );
    for (const [, calItem] of calEntries) {
      const rawRn = String(calItem?.forduloNev || calItem?.nev || "").trim();
      const rn = getScheduleRoundGroupName(rawRn, calItem?.tipus, calItem?.fordulo);
      if (!rn) continue;
      const cKey = getCanonicalRoundKey(rawRn, calItem?.tipus, calItem?.fordulo);
      const grp = ensureGroup(cKey, rn, calItem?.fordulo);
      if (!grp.calDatum && calItem?.datum) grp.calDatum = calItem.datum;
      if (Array.isArray(calItem?.meccsek)) {
        grp.calMatches.push(...calItem.meccsek);
      }
      if (Array.isArray(calItem?.bye)) {
        grp.calBye.push(...calItem.bye);
      }
    }
  }

  for (const m of allRaw) {
    const cKey = getCanonicalRoundKey(m.forduloNev, m.tipus, m.fordulo);
    if (groupsByCanon.has(cKey)) continue;
    const rn = getScheduleRoundGroupName(m.forduloNev || "Forduló", m.tipus, m.fordulo);
    ensureGroup(cKey, rn, m.fordulo);
  }

  const knownTeams = new Set([
    ...(d.teamStandings?.baseRows || []).map(x => normTeam(x.team)),
    ...(d.players || []).map(x => normTeam(x.team))
  ].filter(Boolean));

  if (cachedContext?.teamRosterMap instanceof Map) {
    for (const tKey of cachedContext.teamRosterMap.keys()) {
      const nt = normTeam(tKey);
      if (nt) knownTeams.add(nt);
    }
  }

  return Array.from(groupsByCanon.values()).map(({ rn, rawItems, calMatches, calBye, calDatum, forduloNum }) => {
    const combinedItems = [];
    const seenPairs = new Set();

    const pushItem = it => {
      const ht = normTeam(it.hazai_csapat || it.hazai || "");
      const vt = normTeam(it.vendeg_csapat || it.vendeg || "");
      const pKey = `${ht}|${vt}`.toLowerCase();
      if (ht && vt && seenPairs.has(pKey)) return;
      if (ht && vt) seenPairs.add(pKey);
      combinedItems.push(it);
    };

    rawItems.forEach(pushItem);
    calMatches.forEach(cm => pushItem({
      hazai_csapat: cm.hazai_csapat || cm.hazai || "",
      vendeg_csapat: cm.vendeg_csapat || cm.vendeg || "",
      datum: cm.datum || calDatum || "",
      forduloNev: rn,
      fordulo: forduloNum,
      papir_vegeredmeny: cm.papir_vegeredmeny || cm.eredmeny || "",
      meccsek: cm.meccsek || []
    }));

    const hasAnyResult = combinedItems.some(it => {
      const pr = parsePair(it.papir_vegeredmeny);
      if (pr && (pr.a > 0 || pr.b > 0)) return true;
      return Array.isArray(it.meccsek) && it.meccsek.some(g => {
        const lr = parsePair(g?.eredmeny);
        return lr && (lr.a > 0 || lr.b > 0);
      });
    });

    const playingTeams = new Set();
    combinedItems.forEach(it => {
      const ht = normTeam(it.hazai_csapat);
      const vt = normTeam(it.vendeg_csapat);
      if (ht) playingTeams.add(ht);
      if (vt) playingTeams.add(vt);
    });

    const isPlayoff = typeof isPlayoffRoundLabel === "function"
      ? isPlayoffRoundLabel(rn)
      : /rájátszás|rajatszas/i.test(rn);

    let byeFullNames = [];
    if (!isPlayoff) {
      const uniqueBye = Array.from(new Set(calBye.map(t => normTeam(t)).filter(Boolean)));
      if (uniqueBye.length) {
        byeFullNames = uniqueBye.map(t => toFull(t)).sort((a, b) => a.localeCompare(b, "hu"));
      } else if (playingTeams.size > 0 && knownTeams.size % 2 === 1) {
        byeFullNames = Array.from(knownTeams)
          .filter(t => !playingTeams.has(t))
          .map(t => toFull(t))
          .sort((a, b) => a.localeCompare(b, "hu"));
      }
    }

    const dt = calDatum || combinedItems.find(it => it.datum)?.datum || "";

    return {
      rn,
      items: combinedItems,
      dt,
      isFinished: hasAnyResult,
      isPlayoff,
      byeFullNames,
      sortKey: getRoundSortKey(rn, combinedItems[0]?.fordulo ?? forduloNum)
    };
  });
}

function getNextUpcomingScheduleRound() {
  const entries = buildScheduleRoundEntries();
  const upcoming = entries
    .filter(r => !r.isFinished)
    .sort((a, b) => a.sortKey - b.sortKey);
  return upcoming.length ? upcoming[0] : null;
}

function renderSchedule() {
  const sOut = document.getElementById("schedule-out");
  const d = st.data;
  if (!sOut || !d) return;

  if (typeof st.calTab === "undefined") st.calTab = "current";
  if (!(st.expandedCalRounds instanceof Set)) st.expandedCalRounds = new Set();

  const fullMap = cachedContext?.fullTeamNameMap || new Map();
  const toFull = rawT => formatFullTeamName(rawT, fullMap);
  const roundEntries = buildScheduleRoundEntries();

  const isActiveTab = st.calTab === "current";
  const visibleRounds = roundEntries
    .filter(r => (isActiveTab ? !r.isFinished : r.isFinished))
    .sort((a, b) => isActiveTab ? (a.sortKey - b.sortKey) : (b.sortKey - a.sortKey));

  const tabsHtml = `
    <div class="cal-tabs">
      <button type="button" class="cal-tab-btn ${isActiveTab ? "active" : ""}" data-caltab="current">Aktuális</button>
      <button type="button" class="cal-tab-btn ${!isActiveTab ? "active" : ""}" data-caltab="finished">Véget ért</button>
    </div>
  `;

  const listHtml = !visibleRounds.length
    ? `<div class="muted">${isActiveTab ? "Nincs hátralévő / aktuális forduló." : "Nincs még véget ért forduló."}</div>`
    : `<div class="dash-stack">` + visibleRounds.map(r => {
        const isOpen = st.expandedCalRounds.has(r.rn);
        const matchesHtml = r.items.length
          ? r.items.map(it => `
              <div class="cal-match-row">
                <div class="cal-m-home">${esc(toFull(it.hazai_csapat))}</div>
                <div class="cal-m-vs">vs</div>
                <div class="cal-m-away">${esc(toFull(it.vendeg_csapat))}</div>
              </div>
            `).join("")
          : `<div class="muted" style="font-size:0.8rem;">Még nincsenek rögzített mérkőzések ehhez a fordulóhoz.</div>`;

        const byeHtml = r.byeFullNames.length
          ? `<div class="cal-bye-row">Pihenő: ${esc(r.byeFullNames.join(", "))}</div>`
          : "";

        return `
          <div class="cal-round-card" data-calround="${esc(r.rn)}">
            <div class="cal-round-head">
              <div class="cal-round-left">
                <div class="cal-round-title">${esc(formatScheduleRoundTitle(r.rn))}</div>
                ${r.dt ? `<div class="cal-round-date">${esc(r.dt)}</div>` : ""}
              </div>
              <div class="cal-round-right">
                ${renderScheduleStatusPill(r.dt, r.isFinished)}
                <span class="mc-arrow">${isOpen ? "▴" : "▾"}</span>
              </div>
            </div>
            ${isOpen ? `<div class="cal-round-body">${matchesHtml}${byeHtml}</div>` : ""}
          </div>
        `;
      }).join("") + `</div>`;

  sOut.innerHTML = tabsHtml + listHtml;

  sOut.querySelectorAll("[data-caltab]").forEach(btn => {
    btn.addEventListener("click", () => {
      st.calTab = btn.dataset.caltab;
      renderSchedule();
    });
  });

  sOut.querySelectorAll(".cal-round-card .cal-round-head").forEach(head => {
    head.addEventListener("click", () => {
      const card = head.closest(".cal-round-card");
      const rn = card?.dataset.calround;
      if (!rn) return;
      if (st.expandedCalRounds.has(rn)) st.expandedCalRounds.delete(rn);
      else st.expandedCalRounds.add(rn);
      renderSchedule();
    });
  });
}
