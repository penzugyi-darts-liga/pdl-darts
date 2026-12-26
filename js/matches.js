let currentRoundOptions = [];
let matchesResizeObserver = null;
let lastMatchesOutWidth = 0;

function formatMatchRoundHeader(rName) {
  const base = typeof formatShortRoundHeader === "function"
    ? formatShortRoundHeader(rName)
    : String(rName || "").trim();
  return base
    .replace(/\s*\(\s*(?:felsőház|felsohaz|alsóház|alsohaz)\s*\)/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function fitMatchPlayerNames(outEl) {
  if (!outEl) return;
  const outW = Math.round(outEl.getBoundingClientRect().width || 0);
  if (outW <= 0) {
    lastMatchesOutWidth = 0;
    return;
  }
  lastMatchesOutWidth = outW;

  const minSize = 10;
  outEl.querySelectorAll(".mc-p-line").forEach(el => {
    el.style.boxSizing = "border-box";
    el.style.width = "100%";
    el.style.maxWidth = "100%";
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

    const parent = el.parentElement;
    let availW = el.clientWidth;
    if (parent) {
      const pStyle = window.getComputedStyle(parent);
      const pPadX = (parseFloat(pStyle.paddingLeft) || 0) + (parseFloat(pStyle.paddingRight) || 0);
      const pInnerW = parent.clientWidth - pPadX;
      if (pInnerW > 0) {
        availW = availW > 0 ? Math.min(availW, pInnerW) : pInnerW;
      }
    }
    if (!availW || availW <= 0) return;

    const baseSize = parseFloat(window.getComputedStyle(el).fontSize) || 13;
    let size = baseSize;

    while (el.scrollWidth > availW + 0.5 && size > minSize) {
      size = Math.max(minSize, size - 0.5);
      el.style.fontSize = `${size}px`;
    }

    if (el.scrollWidth > availW + 0.5) {
      el.style.whiteSpace = "normal";
      el.style.lineHeight = "1.14";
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

function ensureMatchesNameObserver(outEl) {
  if (!outEl) return;
  if (typeof ResizeObserver === "function") {
    if (matchesResizeObserver) {
      matchesResizeObserver.disconnect();
    }
    matchesResizeObserver = new ResizeObserver(entries => {
      const w = Math.round(entries[0]?.contentRect?.width || 0);
      if (w > 0 && w !== lastMatchesOutWidth) {
        lastMatchesOutWidth = w;
        fitMatchPlayerNames(outEl);
      }
    });
    matchesResizeObserver.observe(outEl);
  } else if (!window._pdlMatchesResizeBound) {
    window._pdlMatchesResizeBound = true;
    window.addEventListener("resize", () => {
      const curOut = document.getElementById("matches-out");
      if (curOut) fitMatchPlayerNames(curOut);
    });
  }
}

function openCompactRoundModal() {
  const optionsHtml = [`<button type="button" class="compact-round-option ${!st.matchRound ? "active" : ""}" data-pick-round=""><span>Összes forduló</span><span>${!st.matchRound ? "✓" : ""}</span></button>`]
    .concat(currentRoundOptions.map(rn => `
      <button type="button" class="compact-round-option ${st.matchRound === rn ? "active" : ""}" data-pick-round="${esc(rn)}">
        <span>${esc(formatMatchRoundHeader(rn))}</span>
        <span>${st.matchRound === rn ? "✓" : ""}</span>
      </button>
    `)).join("");

  openModal("Forduló választása", `<div class="compact-round-scroll">${optionsHtml}</div>`, `<button type="button" class="btn-secondary" id="modal-cancel-btn">Bezár</button>`);
  document.getElementById("modal-cancel-btn")?.addEventListener("click", closeModal);
  document.querySelectorAll("[data-pick-round]").forEach(btn => {
    btn.addEventListener("click", () => {
      st.matchRound = btn.dataset.pickRound || "";
      st.expandedMatchKey = null;
      closeModal();
      renderMatches();
    });
  });
}

function renderMatches() {
  const mOut = document.getElementById("matches-out");
  const rLbl = document.getElementById("matches-round-label");
  const branchChipsEl = document.getElementById("matches-branch-chips");
  const d = st.data;
  if (!d) return;

  const showAvg = isThreeDartAvgEnabled();

  const allRaw = [...(d.rawMatches || [])].sort((a, b) =>
    (getRoundSortKey(b.forduloNev, b.fordulo) - getRoundSortKey(a.forduloNev, a.fordulo)) ||
    String(b.datum || "").localeCompare(String(a.datum || ""))
  );

  const hasPlayoffFromMatches = allRaw.some(m => {
    const tip = String(m.tipus || "").toLowerCase();
    const fn = String(m.forduloNev || "").toLowerCase();
    return tip.includes("felso") || tip.includes("also") || fn.includes("felsőház") || fn.includes("alsóház");
  });

  const playoffStartedActive = !st.playoffCleared && (Boolean(st.playoffStarted) || Boolean(d.teamStandings?.hasPlayoff));
  const hasPlayoffBranches = hasPlayoffFromMatches || playoffStartedActive;

  if (branchChipsEl) {
    branchChipsEl.style.display = hasPlayoffBranches ? "" : "none";
  }

  if (!hasPlayoffBranches && st.matchBranch !== "all") {
    st.matchBranch = "all";
    branchChipsEl?.querySelectorAll(".m-chip").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.mbranch === "all");
    });
  }

  let branchFiltered = allRaw;
  if (hasPlayoffFromMatches && st.matchBranch === "upper") {
    branchFiltered = allRaw.filter(m => String(m.tipus || "").toLowerCase().includes("felso") || String(m.forduloNev || "").toLowerCase().includes("felsőház"));
  } else if (hasPlayoffFromMatches && st.matchBranch === "lower") {
    branchFiltered = allRaw.filter(m => String(m.tipus || "").toLowerCase().includes("also") || String(m.forduloNev || "").toLowerCase().includes("alsóház"));
  }

  const roundNames = Array.from(new Set(branchFiltered.map(m => String(m.forduloNev || "Forduló").trim())));
  currentRoundOptions = roundNames;
  const prevR = st.matchRound && roundNames.includes(st.matchRound) ? st.matchRound : "";
  st.matchRound = prevR;
  if (rLbl) {
    rLbl.textContent = st.matchRound ? formatMatchRoundHeader(st.matchRound) : "Összes forduló";
  }

  const finalMatches = st.matchRound
    ? branchFiltered.filter(m => String(m.forduloNev || "Forduló").trim() === st.matchRound)
    : branchFiltered;

  if (!mOut) return;

  if (!finalMatches.length) {
    mOut.innerHTML = `<div class="muted">Nincs megjeleníthető mérkőzés.</div>`;
    return;
  }

  const grouped = new Map();
  for (const m of finalMatches) {
    const rn = String(m.forduloNev || "Forduló").trim();
    if (!grouped.has(rn)) grouped.set(rn, []);
    grouped.get(rn).push(m);
  }

  let html = "";
  grouped.forEach((items, rn) => {
    html += `<div class="round-group-title">${esc(formatMatchRoundHeader(rn))}</div>`;
    items.forEach((m, idx) => {
      const mKey = `${rn}__${idx}__${m.hazai_csapat}__${m.vendeg_csapat}`;
      const isOpen = st.expandedMatchKey === mKey;
      const hName = normTeam(m.hazai_csapat);
      const vName = normTeam(m.vendeg_csapat);
      const resStr = String(m.papir_vegeredmeny || "-").replace(/\s*:\s*/, " : ");

      const subRows = (m.meccsek || []).map(g => {
        const isPair = isPairName(g.hazai) || isPairName(g.vendeg);
        const pr = parsePair(g.eredmeny);
        const hWin = pr ? pr.a > pr.b : false;
        const vWin = pr ? pr.b > pr.a : false;
        const hStyle = `min-width:0;overflow:hidden;${vWin ? "opacity:0.6;" : ""}`;
        const vStyle = `min-width:0;overflow:hidden;${hWin ? "opacity:0.6;" : ""}`;
        const hLines = String(g.hazai || "").split(/[-–—−/&]/).map(x => normName(x)).filter(Boolean);
        const vLines = String(g.vendeg || "").split(/[-–—−/&]/).map(x => normName(x)).filter(Boolean);
        const ha = Number(g.h_atlag || 0);
        const va = Number(g.v_atlag || 0);

        return `
          <div class="mc-sub-row ${isPair ? "pair" : ""}">
            <div class="mc-p-home" style="${hStyle}">
              ${hLines.map(l => `<div class="mc-p-line ${hWin ? "win" : ""}" style="${hWin ? "font-weight:900;opacity:1;" : ""}">${esc(l)}</div>`).join("")}
              ${showAvg && !isPair && ha > 0 ? `<div class="mc-p-avg">Átl: ${fmtAvg(ha)}</div>` : ""}
            </div>
            <div class="mc-sub-score">${esc(g.eredmeny || "")}</div>
            <div class="mc-p-away" style="${vStyle}">
              ${vLines.map(l => `<div class="mc-p-line ${vWin ? "win" : ""}" style="${vWin ? "font-weight:900;opacity:1;" : ""}">${esc(l)}</div>`).join("")}
              ${showAvg && !isPair && va > 0 ? `<div class="mc-p-avg">Átl: ${fmtAvg(va)}</div>` : ""}
            </div>
          </div>
        `;
      }).join("");

      html += `
        <div class="match-card" data-mkey="${esc(mKey)}">
          <div class="match-card-top" style="position:relative;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;">
            <div class="mc-home">${esc(hName)}</div>
            <div class="mc-score-box">${esc(resStr)}</div>
            <div class="mc-away" style="padding-right:18px;">${esc(vName)}</div>
            <div class="mc-arrow" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);pointer-events:none;">${isOpen ? "▴" : "▾"}</div>
          </div>
          ${isOpen ? `<div class="match-card-body">${subRows || `<div class="muted">Nincs adat.</div>`}</div>` : ""}
        </div>
      `;
    });
  });

  mOut.innerHTML = html;

  mOut.querySelectorAll(".match-card").forEach(card => {
    card.addEventListener("click", () => {
      const mk = card.dataset.mkey;
      st.expandedMatchKey = st.expandedMatchKey === mk ? null : mk;
      renderMatches();
    });
  });

  fitMatchPlayerNames(mOut);
  ensureMatchesNameObserver(mOut);
}
