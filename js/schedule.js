function getScheduleRoundGroupName(rawName, rawType) {
  const baseName = String(rawName || "Forduló").trim();
  const combined = `${rawType || ""} ${baseName}`.toLowerCase();
  const isUpper = /felsőház|felsohaz|rajatszas_felso|\bfelso\b|\bfelső\b|upper/i.test(combined);
  const isLower = /alsóház|alsohaz|rajatszas_also|\balso\b|\balsó\b|lower/i.test(combined);
  const hasBranchSuffix = /\((felsőház|felsohaz|alsóház|alsohaz)\)/i.test(baseName);

  if (!hasBranchSuffix && isUpper) {
    return `${baseName} (Felsőház)`;
  }
  if (!hasBranchSuffix && isLower) {
    return `${baseName} (Alsóház)`;
  }
  return baseName;
}

function getCanonicalRoundKey(rawName, rawType, forduloNum) {
  const s = String(rawName || "").trim();
  const combined = `${rawType || ""} ${s}`.toLowerCase();
  const numMatch = s.match(/\d+/);
  const num = numMatch ? Number(numMatch[0]) : (Number(forduloNum) || 0);
  const isPlayoff = isPlayoffRoundLabel(combined);

  let branch = "base";
  if (/felsőház|felsohaz|rajatszas_felso|\bfelso\b|\bfelső\b|upper/i.test(combined)) {
    branch = "upper";
  } else if (/alsóház|alsohaz|rajatszas_also|\balso\b|\balsó\b|lower/i.test(combined)) {
    branch = "lower";
  }

  return `${isPlayoff ? "playoff" : "base"}_${num}_${branch}`;
}

function formatScheduleRoundTitle(rName) {
  const s = String(rName || "").trim();
  const branchMatch = s.match(/\(([^)]*(?:felsőház|felsohaz|alsóház|alsohaz)[^)]*)\)/i);
  const branchSuffix = branchMatch ? ` (${branchMatch[1]})` : "";
  const cleanBase = s.replace(/\s*\([^)]*\)\s*$/, "").trim();
  const shortBase = typeof formatShortRoundHeader === "function"
    ? formatShortRoundHeader(cleanBase)
    : cleanBase;
  return `${shortBase}${branchSuffix}`;
}

function renderSchedule() {
  const sOut = document.getElementById("schedule-out");
  const d = st.data;
  if (!sOut || !d) return;

  const allRaw = [...(d.rawMatches || [])].sort((a, b) =>
    (getRoundSortKey(b.forduloNev, b.fordulo) - getRoundSortKey(a.forduloNev, a.fordulo)) ||
    String(b.datum || "").localeCompare(String(a.datum || ""))
  );

  if (typeof st.calTab === "undefined") st.calTab = "current";
  if (!(st.expandedCalRounds instanceof Set)) st.expandedCalRounds = new Set();

  const fullMap = cachedContext?.fullTeamNameMap || new Map();
  const toFull = rawT => formatFullTeamName(rawT, fullMap);

  const rawByCanonKey = new Map();
  for (const m of allRaw) {
    const cKey = getCanonicalRoundKey(m.forduloNev, m.tipus, m.fordulo);
    if (!rawByCanonKey.has(cKey)) rawByCanonKey.set(cKey, []);
    rawByCanonKey.get(cKey).push(m);
  }

  const groups = new Map();
  const seenCanonKeys = new Set();

  const calMap = cachedContext?.calendarByRound;
  if (calMap && typeof calMap.entries === "function") {
    const calEntries = Array.from(calMap.entries()).sort((a, b) =>
      getRoundSortKey(b[1]?.forduloNev || b[0], b[1]?.fordulo) - getRoundSortKey(a[1]?.forduloNev || a[0], a[1]?.fordulo)
    );
    for (const [, calItem] of calEntries) {
      const rawRn = String(calItem?.forduloNev || calItem?.nev || "").trim();
      const rn = getScheduleRoundGroupName(rawRn, calItem?.tipus);
      if (!rn) continue;
      const cKey = getCanonicalRoundKey(rn, calItem?.tipus, calItem?.fordulo);
      seenCanonKeys.add(cKey);
      const matchedRaw = rawByCanonKey.get(cKey) || [];
      groups.set(rn, {
        rn,
        rawItems: matchedRaw,
        calMeta: calItem,
        forduloNum: calItem?.fordulo
      });
    }
  }

  for (const m of allRaw) {
    const rn = getScheduleRoundGroupName(m.forduloNev || "Forduló", m.tipus);
    const cKey = getCanonicalRoundKey(rn, m.tipus, m.fordulo);
    if (seenCanonKeys.has(cKey)) continue;
    if (!groups.has(rn)) {
      groups.set(rn, {
        rn,
        rawItems: [],
        calMeta: null,
        forduloNum: m.fordulo
      });
    }
    groups.get(rn).rawItems.push(m);
  }

  const knownTeams = new Set([
    ...(d.teamStandings?.baseRows || []).map(x => normTeam(x.team)),
    ...(d.players || []).map(x => normTeam(x.team))
  ].filter(Boolean));

  const roundEntries = Array.from(groups.values())
    .map(({ rn, rawItems, calMeta, forduloNum }) => {
      const effectiveItems = rawItems.length
        ? rawItems
        : (Array.isArray(calMeta?.meccsek)
            ? calMeta.meccsek.map(cm => ({
                hazai_csapat: cm.hazai_csapat || cm.hazai || "",
                vendeg_csapat: cm.vendeg_csapat || cm.vendeg || "",
                datum: cm.datum || calMeta?.datum || "",
                forduloNev: rn,
                fordulo: calMeta?.fordulo,
                papir_vegeredmeny: cm.papir_vegeredmeny || cm.eredmeny || "",
                meccsek: cm.meccsek || []
              }))
            : []);

      const hasAnyResult = effectiveItems.some(it => {
        const pr = parsePair(it.papir_vegeredmeny);
        if (pr && (pr.a > 0 || pr.b > 0)) return true;
        return Array.isArray(it.meccsek) && it.meccsek.some(g => {
          const lr = parsePair(g?.eredmeny);
          return lr && (lr.a > 0 || lr.b > 0);
        });
      });

      const playingTeams = new Set();
      effectiveItems.forEach(it => {
        const ht = normTeam(it.hazai_csapat);
        const vt = normTeam(it.vendeg_csapat);
        if (ht) playingTeams.add(ht);
        if (vt) playingTeams.add(vt);
      });

      const isPlayoff = isPlayoffRoundLabel(rn);
      let byeFullNames = [];

      if (!isPlayoff) {
        if (calMeta && Array.isArray(calMeta.bye) && calMeta.bye.length) {
          byeFullNames = calMeta.bye.map(t => toFull(t));
        } else if (playingTeams.size > 0) {
          byeFullNames = Array.from(knownTeams)
            .filter(t => !playingTeams.has(t))
            .map(t => toFull(t))
            .sort((a, b) => a.localeCompare(b, "hu"));
        }
      }

      const branchOrder = /\(felsőház|\(felsohaz/i.test(rn) ? 1 : (/\(alsóház|\(alsohaz/i.test(rn) ? 2 : 0);

      return {
        rn,
        items: effectiveItems,
        dt: effectiveItems[0]?.datum || calMeta?.datum || "",
        isFinished: hasAnyResult,
        byeFullNames,
        sortKey: getRoundSortKey(rn, effectiveItems[0]?.fordulo ?? forduloNum ?? calMeta?.fordulo),
        branchOrder
      };
    });

  const isActiveTab = st.calTab === "current";
  const visibleRounds = roundEntries
    .filter(r => (isActiveTab ? !r.isFinished : r.isFinished))
    .sort((a, b) => isActiveTab
      ? ((a.sortKey - b.sortKey) || (a.branchOrder - b.branchOrder))
      : ((b.sortKey - a.sortKey) || (a.branchOrder - b.branchOrder)));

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
                <span class="cal-status-pill ${r.isFinished ? "" : "active"}">${r.isFinished ? "Véget ért" : "Aktuális"}</span>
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
