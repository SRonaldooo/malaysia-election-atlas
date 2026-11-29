(() => {
  const panel = document.getElementById("detail");
  if (!panel) return;

  const style = document.createElement("style");
  style.textContent = `
    .history-section{margin-top:20px;padding-top:14px;border-top:1px solid var(--line)}
    .history-section>.listhead{margin:0 0 6px}
    .history-intro{font-size:10px;color:var(--muted);line-height:1.5;margin-bottom:10px}
    .history-state{font-size:10px;color:var(--muted);padding:10px;border:1px dashed #34495f;border-radius:9px;background:#0d1723}
    .history-year{margin:7px 0;border:1px solid #2b4055;border-radius:10px;background:#0d1723;overflow:hidden}
    .history-year>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:9px;padding:10px 11px;font-weight:800;font-size:12px}
    .history-year>summary::-webkit-details-marker{display:none}
    .history-year>summary:after{content:'＋';margin-left:auto;color:#9db9d8;font-size:13px}
    .history-year[open]>summary:after{content:'−'}
    .history-year>summary:hover{background:#142234}
    .history-year .year{font-size:13px;color:#dceafa;min-width:38px}
    .history-year .yearmeta{font-size:9px;color:var(--muted);font-weight:500}
    .history-record{padding:11px;border-top:1px solid #26394d}
    .history-record+.history-record{border-top:1px dashed #33485e}
    .history-recordhead{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;margin-bottom:7px}
    .history-seat{font-size:11px;color:#c9def4;font-weight:850}
    .history-relation{font-size:9px;color:var(--muted);text-align:right}
    .history-winner{font-size:12px;font-weight:800;line-height:1.35}
    .history-winnerparty{font-size:10px;color:#b8c9da;margin-top:2px}
    .history-metrics{display:flex;gap:5px;flex-wrap:wrap;margin:8px 0}
    .history-metrics span{font-size:9px;color:#b7c7d7;background:#172637;border:1px solid #2b4055;border-radius:6px;padding:4px 6px}
    .history-candidates{width:100%;border-collapse:collapse;font-size:10px;margin-top:7px}
    .history-candidates th{text-align:left;color:#9fb3c8;font-size:9px;font-weight:700;padding:5px 4px;border-bottom:1px solid #2b4055}
    .history-candidates td{padding:6px 4px;border-bottom:1px solid #1f3042;vertical-align:top}
    .history-candidates tr:last-child td{border-bottom:0}
    .history-candidates td:last-child,.history-candidates th:last-child{text-align:right;white-space:nowrap}
    .history-candidates .historical-winner td:first-child{color:#e5f0fb;font-weight:800}
    .history-candidates .historic-party{color:#9fb4c8;white-space:nowrap}
    .history-note{font-size:9px;color:#b9c8d8;line-height:1.45;background:#142234;border-left:2px solid #6688ad;border-radius:0 6px 6px 0;padding:7px 8px;margin-top:8px}
    .history-footnote{font-size:9px;line-height:1.5;color:var(--muted);margin:9px 1px 0}
    .history-source-link{color:#a9cfff;text-decoration:none;border-bottom:1px dotted #567696}
  `;
  document.head.appendChild(style);

  let historyData = null;
  let historyError = null;

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));

  function number(value) {
    if (value === null || value === undefined || value === "") return "Not recorded";
    const n = Number(value);
    return Number.isFinite(n) ? new Intl.NumberFormat("en-MY").format(n) : "Not recorded";
  }

  function era(year) {
    if (year >= 2016) return "Same 82-seat layout";
    if (year >= 2006) return "Pre-2015 constituency layout";
    if (year >= 1996) return "Pre-2005 constituency layout";
    if (year >= 1991) return "Pre-1996 constituency layout";
    return "Earlier constituency layout";
  }

  function renderRecord(record, year) {
    const result = record.result || {};
    const candidates = Array.isArray(result.candidates) ? result.candidates : [];
    const candidateRows = candidates.map(candidate => {
      const won = Boolean(result.winnerCandidate) && candidate.name === result.winnerCandidate;
      const votes = number(candidate.votes);
      const share = candidate.votes !== null && candidate.votes !== undefined &&
        result.validVotes !== null && result.validVotes !== undefined && Number(result.validVotes) > 0
          ? " · " + (Number(candidate.votes) / Number(result.validVotes) * 100).toFixed(1) + "%"
          : "";
      const party = [candidate.party, candidate.coalition && candidate.coalition !== candidate.party ? candidate.coalition : null]
        .filter(Boolean).join(" · ");
      return `<tr class="${won ? "historical-winner" : ""}">
        <td>${escapeHtml(candidate.name || "Name not recorded")}${won ? ' <span style="color:#9ec9f8">★</span>' : ""}</td>
        <td class="historic-party">${escapeHtml(party || "Party not recorded")}</td>
        <td>${escapeHtml(votes + share)}</td>
      </tr>`;
    }).join("");

    const metrics = [
      ["Majority", number(result.majority)],
      ["Turnout", result.turnout === null || result.turnout === undefined ? "Not recorded" : Number(result.turnout).toFixed(2) + "%"],
      ["Electorate", number(result.electorate)],
      ["Valid votes", number(result.validVotes)]
    ].filter(([, value]) => value !== "Not recorded");

    const note = record.note || "";
    const oneCandidate = candidates.length === 1;
    const unopposed = Boolean(result.uncontested) || oneCandidate;

    return `<article class="history-record">
      <div class="history-recordhead">
        <div class="history-seat">Historical seat: ${escapeHtml(record.sourceSeat || result.seatName || "Seat name not recorded")}</div>
        <div class="history-relation">${escapeHtml(era(year))}</div>
      </div>
      <div class="history-winner">${escapeHtml(result.winnerCandidate || "Winning candidate not recorded")}</div>
      <div class="history-winnerparty">${escapeHtml(result.winningParty || "Winning party not recorded")}${unopposed ? " · unopposed" : ""}</div>
      ${metrics.length ? `<div class="history-metrics">${metrics.map(([key,value]) => `<span>${escapeHtml(key)}: ${escapeHtml(value)}</span>`).join("")}</div>` : ""}
      ${candidateRows
        ? `<table class="history-candidates"><thead><tr><th>Candidate</th><th>Party</th><th>Votes · share</th></tr></thead><tbody>${candidateRows}</tbody></table>`
        : '<div class="history-state">Candidate-level vote detail is not recorded for this historical return.</div>'}
      ${note ? `<div class="history-note"><strong>Boundary note:</strong> ${escapeHtml(note)}</div>` : ""}
    </article>`;
  }

  function renderSection(code) {
    if (!historyData) {
      return `<section class="history-section" data-history-key="${code}:pending">
        <div class="listhead">Election history · 1979–2021</div>
        <div class="history-state">${historyError ? "Historical records could not be loaded. Refresh the page to try again." : "Loading historical election records…"}</div>
      </section>`;
    }

    const seatHistory = historyData.seats?.[code] || {};
    const sections = (historyData.elections || []).map(year => {
      const records = seatHistory[String(year)] || [];
      if (!records.length) {
        return `<details class="history-year">
          <summary><span class="year">${year}</span><span class="yearmeta">No linked historical return</span></summary>
          <div class="history-record"><div class="history-state">The source dataset does not provide a linked result for this constituency in ${year}.</div></div>
        </details>`;
      }
      const label = records.length === 1 ? era(year) : records.length + " predecessor seats · " + era(year);
      return `<details class="history-year" ${year === 2021 ? "open" : ""}>
        <summary><span class="year">${year}</span><span class="yearmeta">${records.length} historical result${records.length === 1 ? "" : "s"} · ${escapeHtml(label)}</span></summary>
        ${records.map(record => renderRecord(record, year)).join("")}
      </details>`;
    }).join("");

    return `<section class="history-section" data-history-key="${code}:ready">
      <div class="listhead">Election history · 1979–2021</div>
      <div class="history-intro">Results below belong to the constituency boundaries used at the time. Where today’s seat covers multiple predecessor constituencies, each old seat is listed separately. Historical vote totals are not added together or recalculated for today’s boundary.</div>
      ${sections}
      <div class="history-footnote">Source: <a class="history-source-link" href="https://github.com/TindakMalaysia/HISTORICAL-ELECTION-RESULTS" target="_blank" rel="noopener">Tindak Malaysia historical election results</a> and its boundary-impact tables. Blank source fields are shown as “Not recorded”, not as zero.</div>
    </section>`;
  }

  function mountHistory() {
    const seatCode = panel.querySelector(".seatcode");
    const candidates = panel.querySelector(".candidate-list");
    if (!seatCode || !candidates) return;
    const match = seatCode.textContent.match(/N\s*0*(\d{1,2})/i);
    if (!match) return;
    const code = String(Number(match[1])).padStart(2, "0");
    const key = code + ":" + (historyData ? "ready" : historyError ? "error" : "pending");
    const existing = panel.querySelector(".history-section");
    if (existing && existing.dataset.historyKey === key) return;
    if (existing) existing.remove();
    candidates.insertAdjacentHTML("afterend", renderSection(code));
  }

  const observer = new MutationObserver(mountHistory);
  observer.observe(panel, { childList: true, subtree: true });
  mountHistory();

  fetch("./history.json", { cache: "no-cache" })
    .then(response => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(data => {
      historyData = data;
      window.__sarawakHistoryData = data;
      window.dispatchEvent(new Event("sarawak-history-ready"));
      mountHistory();
    })
    .catch(error => {
      historyError = error;
      mountHistory();
    });
})();