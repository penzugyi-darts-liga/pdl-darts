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

  const groups = new Map();

  const calMap = cachedContext?.calendarByRound;
  if (calMap && typeof calMap.entries === "function") {
    const calEntries = Array.from(calMap.entries()).sort((a, b) =>
      getRoundSortKey(b[1]?.forduloNev || b[0], b[1]?.fordulo) - getRoundSortKey(a[1]?.forduloNev || a[0], a[1]?.fordulo)
    );
    for (const [, calItem] of calEntries) {
      const rn = String(calItem?.forduloNev || calItem?.nev || "").trim();
      if (!rn) continue;
      if (!groups.has(rn)) groups.set(rn, []);
    }
  }

  for (const m of allRaw) {
    const rn = String(m.forduloNev || "Forduló").trim();
    if (!groups.has(rn)) groups.set(rn, []);
    groups.get(rn).push(m);
  }

  const knownTeams = new Set([
    ...(d.teamStandings?.baseRows || []).map(x => normTeam(x.team)),
    ...(d.players || []).map(x => normTeam(x.team))
  ].filter(Boolean));

  const roundEntries = Array.from(groups.entries())
    .map(([rn, items]) => {
      const calMeta = cachedContext?.calendarByRound?.get(rn.toLowerCase());
      const effectiveItems = items.length
        ? items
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

      return {
        rn,
        items: effectiveItems,
        dt: effectiveItems[0]?.datum || calMeta?.datum || "",
        isFinished: hasAnyResult,
        byeFullNames,
        sortKey: getRoundSortKey(rn, effectiveItems[0]?.fordulo ?? calMeta?.fordulo)
      };
    });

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
                <div class="cal-round-title">${esc(formatShortRoundHeader(r.rn))}</div>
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
