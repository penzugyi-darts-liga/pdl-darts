function renderFixer() {
  const rLbl = document.getElementById("fixer-round-label");
  const out = document.getElementById("fixer-out");
  const d = st.data;
  if (!out || !d) return;

  const rounds = Array.from(new Set(d.rawMatches.map(m => m.forduloNev || "").filter(Boolean)))
    .sort((a, b) => getRoundSortKey(a) - getRoundSortKey(b));

  if (!st.fixerRound || !rounds.includes(st.fixerRound)) {
    st.fixerRound = rounds[0] || "";
  }

  if (rLbl) {
    rLbl.textContent = st.fixerRound || "Forduló";
  }

  const groupMatches = d.rawMatches.filter(m => (m.forduloNev || "") === st.fixerRound);
  if (!groupMatches.length) {
    out.innerHTML = `<div class="muted">Nincs mérkőzés a kiválasztott fordulóban.</div>`;
    return;
  }

  out.innerHTML = groupMatches.map((m, gIdx) => {
    const gKey = `${gIdx}__${m.hazai_csapat}__${m.vendeg_csapat}`;
    const isOpen = st.fixerExpandedGroup === gKey;
    const rowsHtml = (m.meccsek || []).map(row => {
      const editKey = `${m.forduloNev}|${m.hazai_csapat}|${m.vendeg_csapat}|${row.hazai}|${row.vendeg}`;
      const cur = st.fixerEdits[editKey] || {
        result: row.eredmeny || "",
        hAvg: String(row.h_atlag ?? ""),
        vAvg: String(row.v_atlag ?? "")
      };
      const isChanged = cur.result !== (row.eredmeny || "") ||
        String(cur.hAvg) !== String(row.h_atlag ?? "") ||
        String(cur.vAvg) !== String(row.v_atlag ?? "");

      return `
        <div class="fixer-item ${isChanged ? "changed" : ""}">
          <div style="font-size:0.78rem;font-weight:800;">${esc(normName(row.hazai))} — ${esc(normName(row.vendeg))}</div>
          <div class="fixer-inputs">
            <input type="text" data-ekey="${esc(editKey)}" data-efield="hAvg" value="${esc(cur.hAvg)}" placeholder="H. átlag" />
            <input type="text" data-ekey="${esc(editKey)}" data-efield="result" value="${esc(cur.result)}" placeholder="Eredmény" />
            <input type="text" data-ekey="${esc(editKey)}" data-efield="vAvg" value="${esc(cur.vAvg)}" placeholder="V. átlag" />
          </div>
        </div>
      `;
    }).join("");

    return `
      <div class="fixer-group neu-inset" data-gkey="${esc(gKey)}">
        <div class="fixer-group-head">
          <span>${esc(normTeam(m.hazai_csapat))} — ${esc(normTeam(m.vendeg_csapat))}</span>
          <span class="muted">${esc(m.papir_vegeredmeny || "")}</span>
        </div>
        ${isOpen ? `<div class="fixer-rows" onclick="event.stopPropagation();">${rowsHtml}</div>` : ""}
      </div>
    `;
  }).join("");

  out.querySelectorAll(".fixer-group").forEach(el => {
    el.addEventListener("click", () => {
      const gk = el.dataset.gkey;
      st.fixerExpandedGroup = st.fixerExpandedGroup === gk ? null : gk;
      renderFixer();
    });
  });

  out.querySelectorAll(".fixer-inputs input").forEach(inp => {
    inp.addEventListener("change", e => {
      const ekey = e.target.dataset.ekey;
      const efield = e.target.dataset.efield;
      const groupInputs = out.querySelectorAll(`.fixer-inputs input[data-ekey="${CSS.escape(ekey)}"]`);
      const nextRow = { ...(st.fixerEdits[ekey] || {}) };
      groupInputs.forEach(item => {
        const f = item.dataset.efield;
        if (f) nextRow[f] = item.value;
      });
      if (efield) nextRow[efield] = e.target.value;
      st.fixerEdits[ekey] = nextRow;
      recomputeAndRenderAll();
    });
  });
}
