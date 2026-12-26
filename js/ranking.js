let ranglistaResizeObserver = null;
let lastRanglistaOutWidth = 0;

function fitRanglistaPlayerNames(outEl) {
  if (!outEl) return;
  const outW = Math.round(outEl.getBoundingClientRect().width || 0);
  if (outW <= 0) return;
  lastRanglistaOutWidth = outW;

  const minSize = 10.5;
  outEl.querySelectorAll(".p-name").forEach(el => {
    el.style.fontSize = "";
    el.style.whiteSpace = "nowrap";
    el.style.overflow = "hidden";
    el.style.textOverflow = "clip";
    el.style.wordBreak = "normal";
    el.style.overflowWrap = "normal";
    el.style.display = "block";
    el.style.lineHeight = "1.15";
    el.style.webkitLineClamp = "";
    el.style.webkitBoxOrient = "";

    const availW = el.clientWidth;
    if (!availW || availW <= 0) return;

    const baseSize = parseFloat(window.getComputedStyle(el).fontSize) || 14;
    let size = baseSize;

    while (el.scrollWidth > availW + 0.5 && size > minSize) {
      size = Math.max(minSize, size - 0.5);
      el.style.fontSize = `${size}px`;
    }

    if (el.scrollWidth > availW + 0.5) {
      el.style.whiteSpace = "normal";
      el.style.lineHeight = "1.12";
      el.style.overflow = "hidden";
      el.style.textOverflow = "clip";
      el.style.overflowWrap = "anywhere";
      el.style.wordBreak = "break-word";
      el.style.display = "-webkit-box";
      el.style.webkitBoxOrient = "vertical";
      el.style.webkitLineClamp = "2";
    }
  });
}

function ensureRanglistaNameObserver(outEl) {
  if (!outEl) return;
  if (typeof ResizeObserver === "function") {
    if (ranglistaResizeObserver) {
      ranglistaResizeObserver.disconnect();
    }
    ranglistaResizeObserver = new ResizeObserver(entries => {
      const w = Math.round(entries[0]?.contentRect?.width || 0);
      if (w > 0 && w !== lastRanglistaOutWidth) {
        lastRanglistaOutWidth = w;
        fitRanglistaPlayerNames(outEl);
      }
    });
    ranglistaResizeObserver.observe(outEl);
  } else if (!window._pdlRanglistaResizeBound) {
    window._pdlRanglistaResizeBound = true;
    window.addEventListener("resize", () => {
      const curOut = document.getElementById("ranglista-out");
      if (curOut) fitRanglistaPlayerNames(curOut);
    });
  }
}

function renderRanglista() {
  const out = document.getElementById("ranglista-out");
  const d = st.data;
  if (!d) {
    out.textContent = "Nem sikerült betölteni.";
    return;
  }

  const showAvg = isThreeDartAvgEnabled();
  const q = st.q.trim().toLowerCase();
  let rows = d.players.filter(p => {
    if (st.tab === "Férfi" && p.sex !== "Férfi") return false;
    if (st.tab === "Női" && p.sex !== "Női") return false;
    if (st.team && p.team !== st.team) return false;
    if (q && !`${p.name} ${p.team}`.toLowerCase().includes(q)) return false;
    return true;
  });

  if (st.tab === "Névsor") {
    rows = [...rows].sort((a, b) => a.name.localeCompare(b.name, "hu") || a.team.localeCompare(b.team, "hu"));
  }

  if (!rows.length) {
    out.textContent = "Nincs találat.";
    return;
  }

  const histCat = st.tab === "Névsor" ? "Összes" : st.tab;
  const catHistMap = d.rankHistory?.[histCat] || new Map();

  const metricsWrapStyle = "display:flex;align-items:center;justify-content:flex-end;gap:4px;flex-shrink:0;";
  const mDiffColStyle = "box-sizing:border-box;flex:0 0 32px;width:32px;min-width:0;padding:0;text-align:right;white-space:nowrap;";
  const mAvgColStyle = "box-sizing:border-box;flex:0 0 44px;width:44px;min-width:0;padding:0;text-align:right;white-space:nowrap;";
  const mPtsColStyle = "box-sizing:border-box;flex:0 0 25px;width:25px;min-width:0;padding:0;text-align:right;white-space:nowrap;";
  const mHeadBaseStyle = "font-size:0.72rem;line-height:1;";
  const mNumBaseStyle = "font-size:0.75rem;font-weight:800;line-height:1;font-variant-numeric:tabular-nums;";

  const head = `
    <div class="col-head" style="padding-left:10px;padding-right:10px;gap:6px;align-items:center;">
      <div>#</div>
      <div>Név</div>
      <div class="metrics" style="${metricsWrapStyle}">
        <div class="m-diff" style="${mDiffColStyle}${mHeadBaseStyle}">L+/-</div>
        ${showAvg ? `<div class="m-avg" style="${mAvgColStyle}${mHeadBaseStyle}">Átl</div>` : ""}
        <div class="m-pts" style="${mPtsColStyle}${mHeadBaseStyle}">P</div>
      </div>
    </div>
  `;

  const body = rows.map((p, idx) => {
    const pos = st.tab === "Névsor" ? p.rank : (idx + 1);
    const pk = makePlayerKey(p.name, p.team);
    const isOpen = st.expandedName === pk;
    const ptsHistory = catHistMap.get(pk) || catHistMap.get(p.name.toLowerCase()) || [];
    const favCls = isFavoriteMatch(p.name, p.team) ? "fav-highlight" : "";

    let detailsHtml = "";
    if (isOpen) {
      const topBlock = st.showMatchesInCard
        ? `<div class="match-history-list">${p.historyMatches.map(m => `
            <div class="mh-row">
              <div class="mh-round">${esc(extractRoundLabel(m.round, 0))}</div>
              <div class="mh-opp">${esc(m.opp)}</div>
              <div class="mh-res ${m.win ? "win" : ""}">${esc(m.res)}</div>
              ${showAvg ? `<div class="mh-avg">${fmtAvg(m.avg)}</div>` : ""}
            </div>
          `).join("")}</div>`
        : `<div class="badges-row">
            <div class="stat-badge sb-win"><div class="sb-lbl">Győzelem</div><div class="sb-val">${p.wins}/${p.matchesPlayed}</div></div>
            <div class="stat-badge sb-170"><div class="sb-lbl">170+</div><div class="sb-val">${p.d170}</div></div>
            <div class="stat-badge sb-140"><div class="sb-lbl">140+</div><div class="sb-val">${p.d140}</div></div>
            <div class="stat-badge sb-do100"><div class="sb-lbl">DO 100+</div><div class="sb-val">${p.do100}</div></div>
            <div class="stat-badge sb-co70"><div class="sb-lbl">DO 70+</div><div class="sb-val">${p.co70}</div></div>
          </div>`;

      detailsHtml = `
        <div class="p-details">
          ${topBlock}
          ${renderRankSvg(ptsHistory)}
        </div>
      `;
    }

    return `
      <div class="p-card neu-card ${favCls}" data-player="${esc(pk)}" style="padding:6px 10px;height:auto;min-height:0;">
        <div class="p-row-top" style="align-items:center;gap:6px;height:auto;min-height:0;">
          <div class="rank-wrap">
            <div class="rank-main">${medal(pos)}</div>
            ${trendHtml(p.trend)}
          </div>
          <div class="p-info" style="flex:1;min-width:0;overflow:hidden;">
            <div class="p-name" style="line-height:1.15;">${esc(p.name)}</div>
            <div class="p-team" style="line-height:1.15;margin-top:1px;">${esc(p.team || "-")}</div>
          </div>
          <div class="metrics" style="${metricsWrapStyle}">
            <div class="m-diff" style="${mDiffColStyle}${mNumBaseStyle}color:var(--muted);">${fmtDiff(p.diff)}</div>
            ${showAvg ? `<div class="m-avg" style="${mAvgColStyle}${mNumBaseStyle}color:var(--text);">${fmtAvg(p.avg)}</div>` : ""}
            <div class="m-pts" style="${mPtsColStyle}${mNumBaseStyle}color:var(--accent);">${p.pts}</div>
          </div>
        </div>
        ${detailsHtml}
      </div>
    `;
  }).join("");

  out.innerHTML = head + `<div class="p-list">${body}</div>`;

  out.querySelectorAll(".p-card").forEach(card => {
    card.addEventListener("click", () => {
      const pk = card.dataset.player;
      st.expandedName = st.expandedName === pk ? null : pk;
      renderRanglista();
    });
  });

  fitRanglistaPlayerNames(out);
  ensureRanglistaNameObserver(out);
}
