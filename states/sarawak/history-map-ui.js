(() => {
  if (window.__sarawakHistoryMapUIInstalled) return;
  window.__sarawakHistoryMapUIInstalled = true;
  const context = window.__sarawakMapContext;
  if (!context) {
    console.error("Sarawak history map: map context was not exposed by the atlas loader.");
    return;
  }
  const { state, map, byCode, styleFor } = context;

  const YEARS = [2026, 2021, 2016, 2011, 2006, 2001, 1996, 1991, 1987, 1983, 1979];
  const PALETTE = {
    BN: { label: "Barisan Nasional (BN)", color: "#315f91" },
    GPS: { label: "GPS", color: "#217a5b" },
    PH: { label: "Pakatan Harapan (PH)", color: "#c64b4b" },
    PR: { label: "Pakatan Rakyat (PR)", color: "#9457a5" },
    PSB: { label: "PSB", color: "#d18a2e" },
    DAP: { label: "DAP", color: "#2379b8" },
    PKR: { label: "PKR", color: "#d65b65" },
    PBDS: { label: "PBDS", color: "#7d5bb8" },
    PBDSB: { label: "PBDSB", color: "#8967b5" },
    SNAP: { label: "SNAP", color: "#547c8e" },
    PERMAS: { label: "PERMAS", color: "#9b78a8" },
    PBK: { label: "PBK", color: "#bb7b32" },
    PBM: { label: "PBM", color: "#9a596d" },
    ASPIRASI: { label: "ASPIRASI", color: "#9a8a35" },
    BEBAS: { label: "Independent", color: "#687789" },
    Independent: { label: "Independent", color: "#687789" },
    OTHER: { label: "Other / party not classified", color: "#87939e" },
    MIXED: { label: "Mixed predecessor winners", color: "#c89d42" },
    MISSING: { label: "No linked historical return", color: "#394657" }
  };

  let historyData = window.__sarawakHistoryData || null;
  let control = null;
  let root = null;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));

  function classFromWinner(label) {
    const value = String(label || "").trim().toUpperCase();
    if (!value) return "OTHER";
    for (const coalition of ["BN", "GPS", "PH", "PR"]) {
      if (value === coalition || value.startsWith(coalition + " -")) return coalition;
    }
    if (value.includes("INDEPENDENT")) return "Independent";
    const party = value.split(/\s+-\s+/).pop().trim();
    if (["PSB", "DAP", "PKR", "PBDS", "SNAP", "PERMAS"].includes(party)) return party;
    return "OTHER";
  }

  function seatClass(code, year) {
    const records = historyData?.seats?.[String(code).padStart(2, "0")]?.[String(year)] || [];
    if (!records.length) return "MISSING";
    const classes = [...new Set(records.map(record => classFromWinner(record.result?.winningParty)))];
    return classes.length === 1 ? classes[0] : "MIXED";
  }

  window.__sarawakHistoryColor = (code, year) => {
    const key = seatClass(code, year);
    return (PALETTE[key] || PALETTE.OTHER).color;
  };

  window.__sarawakHistoryTooltip = (code, year) => {
    const seat = byCode[String(code).padStart(2, "0")];
    const records = historyData?.seats?.[String(code).padStart(2, "0")]?.[String(year)] || [];
    const heading = '<div style="font-weight:800;color:#a9cfff">N' + esc(code) + ' ' + esc(seat?.seat || "") + '</div>' +
      '<div style="font-size:10px;color:#aabacc;margin:2px 0 5px">Historical result · ' + esc(year) + '</div>';
    if (!records.length) return heading + '<div style="font-size:11px">No linked historical return.</div>';
    const rows = records.map(record => {
      const result = record.result || {};
      return '<div style="font-size:11px;margin-top:3px"><b>' +
        esc(record.sourceSeat || result.seatName || "Predecessor seat") + '</b><br>' +
        esc(result.winnerCandidate || "Winner not recorded") + ' · ' +
        esc(result.winningParty || "Party not recorded") + '</div>';
    }).join("");
    const relation = records.length > 1
      ? '<div style="font-size:10px;color:#d7b56b;margin:3px 0">Linked predecessor seats: ' + records.length + '</div>'
      : "";
    return heading + relation + rows;
  };

  const style = document.createElement("style");
  style.textContent =
    ".history-map-control{width:270px;max-width:calc(100vw - 64px);max-height:calc(100vh - 36px);overflow-y:auto;padding:10px 11px;background:#111c29;color:#e8eef6;border:1px solid #43566b;border-radius:10px;box-shadow:0 3px 14px #0005;font:11px/1.45 system-ui,sans-serif}" +
    ".history-map-control .hm-summary{margin-top:9px;padding-top:8px;border-top:1px solid #34485d}" +
    ".history-map-control .hm-section-title{font-size:10px;letter-spacing:.07em;font-weight:800;color:#a9cfff;text-transform:uppercase;margin:0 0 6px}" +
    ".history-map-control .hm-kpis{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:8px}" +
    ".history-map-control .hm-kpi{background:#182637;border:1px solid #2b4055;border-radius:7px;padding:6px 7px;min-width:0}" +
    ".history-map-control .hm-kpi b{display:block;font-size:15px;line-height:1.25;color:#f0f6fc;font-variant-numeric:tabular-nums}" +
    ".history-map-control .hm-kpi span{display:block;font-size:9px;color:#9fb3c8;margin-top:2px}" +
    ".history-map-control .hm-tally{display:grid;gap:5px;margin:5px 0 8px}" +
    ".history-map-control .hm-tallyrow{display:flex;align-items:center;gap:6px;font-size:10px}" +
    ".history-map-control .hm-dot{width:9px;height:9px;border-radius:3px;flex:0 0 9px;border:1px solid #ffffff44}" +
    ".history-map-control .hm-tallyrow b{margin-left:auto;font-variant-numeric:tabular-nums}" +
    ".history-map-control .hm-votes{display:grid;gap:6px;margin:5px 0 8px}" +
    ".history-map-control .hm-votehead{display:flex;align-items:baseline;gap:6px;font-size:9px;color:#d6e1ec}" +
    ".history-map-control .hm-votehead b{margin-left:auto;font-variant-numeric:tabular-nums}" +
    ".history-map-control .hm-votetrack{height:5px;background:#25374a;border-radius:99px;overflow:hidden}" +
    ".history-map-control .hm-votefill{height:100%;border-radius:99px}" +
    ".history-map-control .hm-summary-note{font-size:9px;line-height:1.4;color:#93a7bb;margin-top:6px}" +
    ".history-map-control .hm-title{font-size:10px;letter-spacing:.09em;font-weight:800;color:#a9cfff;margin:0 0 6px}" +
    ".history-map-control select{display:block;width:100%;padding:7px 8px;border:1px solid #455c73;border-radius:7px;background:#0a1420;color:#f1f5f9;font:12px system-ui,sans-serif}" +
    ".history-map-control select:focus{outline:2px solid #80a9d4;outline-offset:1px}" +
    ".history-map-control .hm-meta{font-size:10px;color:#b8c8d8;margin:7px 0 6px}" +
    ".history-map-control .hm-legend{display:grid;gap:4px}" +
    ".history-map-control .hm-legendrow{display:flex;align-items:center;gap:6px;font-size:10px;color:#d8e2ec}" +
    ".history-map-control .hm-swatch{width:10px;height:10px;border:1px solid #ffffff66;border-radius:3px;flex:0 0 10px}" +
    ".history-map-control .hm-count{margin-left:auto;color:#aabacc;font-variant-numeric:tabular-nums}" +
    ".history-map-control .hm-note{font-size:9px;line-height:1.4;color:#93a7bb;margin:8px 0 0;padding-top:7px;border-top:1px solid #34485d}" +
    ".history-map-control select option:disabled{color:#718096}" +
    "@media(max-width:650px){.history-map-control{width:196px;padding:8px}.history-map-control .hm-note{display:none}}";
  document.head.appendChild(style);

  function legendRow(color, label, count) {
    return '<div class="hm-legendrow"><span class="hm-swatch" style="background:' + esc(color) +
      '"></span><span>' + esc(label) + '</span><span class="hm-count">' + count + '</span></div>';
  }

  function winningGroup(label) {
    const value = String(label || "").trim();
    if (!value) return "OTHER";
    for (const coalition of ["BN", "GPS", "PH", "PR"]) {
      if (new RegExp("^" + coalition + "(?:\\s*-|$)", "i").test(value)) return coalition;
    }
    if (/^INDEPENDENT/i.test(value)) return "Independent";
    return value.toUpperCase();
  }

  function voteGroup(candidate) {
    const coalition = String(candidate.coalition || "").trim();
    if (coalition) return winningGroup(coalition);
    const party = String(candidate.party || "OTHER").trim();
    if (/^INDEPENDENT|^BEBAS/i.test(party)) return "Independent";
    return party.toUpperCase();
  }

  function uniqueElectionRecords(year) {
    const unique = new Map();
    for (const seat of Object.values(historyData?.seats || {})) {
      for (const record of seat[String(year)] || []) {
        const result = record.result || {};
        const id = result.uniqueCode ||
          [result.parliamentaryCode, result.seatCode, record.sourceSeat].join("|");
        if (!unique.has(id)) unique.set(id, record);
      }
    }
    return [...unique.values()];
  }

  function colourFor(key) {
    return (PALETTE[key] || PALETTE.OTHER).color;
  }

  function renderSummary(year) {
    if (year === "2026") {
      const seats = Object.values(byCode);
      const partyCandidates = {};
      let nominees = 0;
      for (const seat of seats) {
        for (const candidate of seat.candidates || []) {
          nominees++;
          const party = candidate.party || "OTHER";
          partyCandidates[party] = (partyCandidates[party] || 0) + 1;
        }
      }
      const unopposed = seats.filter(seat => seat.candidates.length === 1).length;
      const contested = seats.length - unopposed;
      const partyRows = Object.entries(partyCandidates).sort((a,b) => b[1]-a[1])
        .map(([party,count]) => '<div class="hm-tallyrow"><span class="hm-dot" style="background:' +
          colourFor(party) + '"></span><span>' + esc(party === "BEBAS" ? "Independent" : party) +
          '</span><b>' + count + '</b></div>').join("");
      return '<div class="hm-summary"><div class="hm-section-title">Overall nomination snapshot</div>' +
        '<div class="hm-kpis">' +
        '<div class="hm-kpi"><b>' + seats.length + '</b><span>Constituencies</span></div>' +
        '<div class="hm-kpi"><b>' + nominees + '</b><span>Nominees</span></div>' +
        '<div class="hm-kpi"><b>' + unopposed + '</b><span>Returned unopposed</span></div>' +
        '<div class="hm-kpi"><b>' + contested + '</b><span>Contested on polling day</span></div></div>' +
        '<div class="hm-section-title">Candidates by party</div><div class="hm-tally">' + partyRows + '</div>' +
        '<div class="hm-summary-note">This is the nomination snapshot, not an election result. Seats returned unopposed have no polling-day contest; results for contested seats are not available yet.</div></div>';
    }

    if (!historyData) return '<div class="hm-summary"><div class="hm-summary-note">Loading overall election results…</div></div>';

    const records = uniqueElectionRecords(year);
    const seatTally = {};
    const voteTally = {};
    let validVotes = 0;
    let candidateVotes = 0;
    let candidates = 0;
    for (const record of records) {
      const result = record.result || {};
      const winner = winningGroup(result.winningParty);
      seatTally[winner] = (seatTally[winner] || 0) + 1;
      validVotes += Number(result.validVotes) || 0;
      for (const candidate of result.candidates || []) {
        candidates++;
        const votes = Number(candidate.votes);
        if (!Number.isFinite(votes)) continue;
        candidateVotes += votes;
        const group = voteGroup(candidate);
        voteTally[group] = (voteTally[group] || 0) + votes;
      }
    }

    const totalSeats = records.length;
    const majority = Math.floor(totalSeats / 2) + 1;
    const topWinner = Object.entries(seatTally).sort((a,b) => b[1]-a[1])[0];
    const seatRows = Object.entries(seatTally).sort((a,b) => b[1]-a[1])
      .map(([group,count]) => '<div class="hm-tallyrow"><span class="hm-dot" style="background:' +
        colourFor(group) + '"></span><span>' + esc(PALETTE[group]?.label || group) +
        '</span><b>' + count + '</b></div>').join("");

    const voteRows = Object.entries(voteTally).sort((a,b) => b[1]-a[1]);
    const topVotes = voteRows.slice(0,5);
    const restVotes = voteRows.slice(5).reduce((sum,row) => sum + row[1],0);
    if (restVotes) topVotes.push(["Other parties", restVotes]);
    const voteTotal = candidateVotes || validVotes;
    const voteMarkup = topVotes.map(([group,votes]) => {
      const share = voteTotal ? votes / voteTotal * 100 : 0;
      return '<div><div class="hm-votehead"><span>' + esc(PALETTE[group]?.label || group) +
        '</span><b>' + share.toFixed(1) + '%</b></div><div class="hm-votetrack"><div class="hm-votefill" style="width:' +
        Math.min(100,share).toFixed(2) + '%;background:' + (group === "Other parties" ? PALETTE.OTHER.color : colourFor(group)) +
        '"></div></div></div>';
    }).join("");
    const voteMatch = validVotes === candidateVotes;
    const winnerLabel = topWinner ? (PALETTE[topWinner[0]]?.label || topWinner[0]) : "Not recorded";

    return '<div class="hm-summary"><div class="hm-section-title">Overall election result</div>' +
      '<div class="hm-kpis">' +
      '<div class="hm-kpi"><b>' + totalSeats + '</b><span>Seats in that election</span></div>' +
      '<div class="hm-kpi"><b>' + candidates + '</b><span>Candidates recorded</span></div>' +
      '<div class="hm-kpi"><b>' + validVotes.toLocaleString("en-MY") + '</b><span>Valid votes</span></div>' +
      '<div class="hm-kpi"><b>' + majority + '</b><span>Seats for a majority</span></div></div>' +
      '<div class="hm-section-title">Seats won</div><div class="hm-tally">' + seatRows + '</div>' +
      '<div class="hm-summary-note">Largest seat winner: ' + esc(winnerLabel) + (topWinner ? ' (' + topWinner[1] + ' seats)' : '') + '.</div>' +
      '<div class="hm-section-title" style="margin-top:8px">Share of valid votes</div><div class="hm-votes">' + voteMarkup + '</div>' +
      '<div class="hm-summary-note">Vote shares are calculated from candidate votes grouped by coalition where recorded; otherwise by party. ' +
      (voteMatch ? 'Candidate vote totals reconcile exactly with the recorded valid-vote totals.' : 'Some candidate vote totals do not reconcile with the recorded valid-vote totals.') +
      ' Historical seat totals use original constituencies and are deduplicated before aggregation.</div></div>';
  }

  function renderControl() {
    if (!root) return;
    const select = root.querySelector("#historyMapYear");
    const legend = root.querySelector("#historyMapLegend");
    const meta = root.querySelector("#historyMapMeta");
    const note = root.querySelector("#historyMapNote");
    const year = String(state.mapYear || "2026");
    select.value = year;

    if (year === "2026") {
      const seats = Object.values(byCode);
      const unopposed = seats.filter(seat => seat.candidates.length === 1).length;
      const contested = seats.length - unopposed;
      meta.textContent = "2026 nomination snapshot · not election results";
      legend.innerHTML =
        legendRow("#16866c", "Returned unopposed", unopposed) +
        legendRow("#4f789e", "Contested", contested);
      note.textContent = "2026 shows nomination status only. Past election years show the party or coalition that won.";
      const summary = root.querySelector("#historyMapSummary");
      if (summary) summary.innerHTML = renderSummary(year);
      return;
    }

    if (!historyData) {
      meta.textContent = "Loading historical results…";
      legend.innerHTML = "";
      note.textContent = "Historical results are loading. If this persists, check history.json.";
      const summary = root.querySelector("#historyMapSummary");
      if (summary) summary.innerHTML = renderSummary(year);
      return;
    }

    const counts = {};
    for (const code of Object.keys(byCode)) {
      const key = seatClass(code, year);
      counts[key] = (counts[key] || 0) + 1;
    }
    const order = ["GPS", "BN", "PH", "PR", "PSB", "DAP", "PKR", "PBDS", "SNAP", "PERMAS", "Independent", "OTHER", "MIXED", "MISSING"];
    const rows = order.filter(key => counts[key]).map(key =>
      legendRow(PALETTE[key].color, PALETTE[key].label, counts[key])
    );
    const total = Object.keys(byCode).length;
    const linked = total - (counts.MISSING || 0);
    meta.textContent = year + " historical results · " + linked + "/" + total + " current seats linked";
    legend.innerHTML = rows.join("");
    note.textContent = "Older results are linked predecessor-seat returns, not reconstructed vote totals for today's boundaries. Amber means linked predecessors had different winners.";
    const summary = root.querySelector("#historyMapSummary");
    if (summary) summary.innerHTML = renderSummary(year);
  }

  function syncFilters() {
    const historical = String(state.mapYear || "2026") !== "2026";
    for (const id of ["partyFilter", "statusFilter"]) {
      const input = document.getElementById(id);
      if (input) {
        input.disabled = historical;
        input.title = historical ? "This filter applies to the 2026 candidate roster." : "";
      }
    }
  }

  function openSelectedHistoryYear() {
    const year = String(state.mapYear || "2026");
    if (year === "2026") return;
    const panel = document.getElementById("detail");
    if (!panel) return;
    panel.querySelectorAll(".history-year").forEach(item => {
      const label = item.querySelector(".year")?.textContent.trim();
      item.open = label === year;
    });
  }


  const historicalBoundaryCache = new Map();
  let historicalBoundaryLayer = null;
  let historicalBoundaryYear = null;
  let historicalBoundaryToken = 0;
  let historicalBaseGuardInstalled = false;

  function boundaryVintage(year) {
    const value = Number(year);
    if (value >= 2016) return 2015;
    if (value >= 2006) return 2005;
    if (value >= 1996) return 1996;
    if (value >= 1991) return 1987;
    if (value >= 1987) return 1987;
    if (value >= 1983) return 1977;
    return 1977;
  }

  function normalizeHistoricCode(value) {
    const raw = String(value || "").trim().toUpperCase().replace(/\s+/g, "");
    const m = raw.match(/^N\.?0*(\d+)$/);
    return m ? "N." + String(Number(m[1])) : raw;
  }

  function normalizeHistoricName(value) {
    return String(value || "").trim().toUpperCase()
      .replace(/[^A-Z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  }

  function recordsForHistoricalBoundary(year) {
    const byCode = new Map();
    const byName = new Map();
    const seen = new Set();
    for (const [currentCode, seat] of Object.entries(historyData?.seats || {})) {
      for (const item of seat[String(year)] || []) {
        const result = item.result || {};
        const unique = result.uniqueCode || [
          result.year, result.seatCode, result.seatName, result.winnerCandidate
        ].join("|");
        if (seen.has(unique)) continue;
        seen.add(unique);
        const record = { ...item, result, currentCode };
        const code = normalizeHistoricCode(result.seatCode || "");
        const name = normalizeHistoricName(item.sourceSeat || result.seatName || "");
        if (code) {
          if (!byCode.has(code)) byCode.set(code, []);
          byCode.get(code).push(record);
        }
        if (name) {
          if (!byName.has(name)) byName.set(name, []);
          byName.get(name).push(record);
        }
      }
    }
    return { byCode, byName };
  }

  function historicalFeatureRecord(feature, records) {
    const properties = feature?.properties || {};
    const rawCode = properties.code_dun || properties.dun_code || properties.code || "";
    const code = normalizeHistoricCode(rawCode);
    const byCode = records.byCode.get(code) || [];
    if (byCode.length === 1) return byCode[0];
    if (byCode.length > 1) {
      const name = normalizeHistoricName(properties.dun || properties.dun_name || properties.name || "");
      const exact = byCode.filter(record =>
        normalizeHistoricName(record.sourceSeat || record.result.seatName) === name
      );
      if (exact.length === 1) return exact[0];
      return null;
    }
    const name = normalizeHistoricName(properties.dun || properties.dun_name || properties.name || "");
    const byName = records.byName.get(name) || [];
    return byName.length === 1 ? byName[0] : null;
  }

  function historicalBoundaryStyle(feature, records) {
    const record = historicalFeatureRecord(feature, records);
    const party = record?.result?.winningParty;
    const key = record ? classFromWinner(party) : "MISSING";
    return {
      color: "#e6edf5",
      weight: 1.15,
      opacity: 0.98,
      fillColor: (PALETTE[key] || PALETTE.MISSING).color,
      fillOpacity: record ? 0.82 : 0.25
    };
  }

  function historicalBoundaryTooltip(feature, records, vintage) {
    const properties = feature?.properties || {};
    const record = historicalFeatureRecord(feature, records);
    const code = properties.code_dun || properties.dun_code || "";
    const name = properties.dun || properties.dun_name || properties.name || code || "Unknown constituency";
    const heading = "<b>" + esc(name) + "</b><br><span>Historical boundary · " + esc(vintage) + "</span>";
    if (!record) return heading + "<br><span>No direct historical result-code match.</span>";
    const result = record.result;
    return heading +
      "<br><b>" + esc(result.winnerCandidate || "Winner not recorded") + "</b>" +
      "<br>" + esc(result.winningParty || "Party not recorded") +
      "<br>Majority: " + esc(numberText(result.majority));
  }

  function numberText(value) {
    if (value === null || value === undefined || value === "") return "—";
    const n = Number(value);
    return Number.isFinite(n) ? new Intl.NumberFormat("en-MY").format(n) : "—";
  }

  function installHistoricalBaseLayerGuard() {
    if (historicalBaseGuardInstalled || !map) return;
    historicalBaseGuardInstalled = true;
    map.on("layeradd", event => {
      Promise.resolve().then(() => {
        const currentMode = ["2026", "2021", "2016"].includes(String(state.mapYear || "2026"));
        if (!currentMode && state.layer && event.layer === state.layer && map.hasLayer(state.layer)) {
          map.removeLayer(state.layer);
        }
      });
    });
  }

  let boundaryManifestPromise = null;
  // Local, hash-verified copies built by scripts/build_boundaries.py (no runtime third-party fetch).
  async function localBoundaryUrl(vintage) {
    boundaryManifestPromise = boundaryManifestPromise || fetch("../../data/boundaries/assets-manifest.json").then(response => {
      if (!response.ok) throw new Error("Boundary manifest HTTP " + response.status);
      return response.json();
    });
    const manifest = await boundaryManifestPromise;
    const asset = manifest.assets && manifest.assets["sarawak_" + vintage + "_dun.topojson"];
    if (!asset || !asset.file) throw new Error("No local Sarawak " + vintage + " DUN boundary asset");
    return "../../data/boundaries/assets/" + asset.file;
  }

  async function loadHistoricalBoundary(year, token) {
    const vintage = boundaryVintage(year);
    const url = await localBoundaryUrl(vintage);
    if (!historicalBoundaryCache.has(url)) {
      const promise = fetch(url).then(response => {
        if (!response.ok) throw new Error("Boundary asset HTTP " + response.status);
        return response.json();
      }).then(payload => payload && payload.type === "Topology" ? window.AtlasTopoJSON.featureCollection(payload) : payload).catch(error => {
        historicalBoundaryCache.delete(url);
        throw error;
      });
      historicalBoundaryCache.set(url, promise);
    }
    const geo = await historicalBoundaryCache.get(url);
    if (token !== historicalBoundaryToken) return;

    const records = recordsForHistoricalBoundary(year);
    if (historicalBoundaryLayer) {
      map.removeLayer(historicalBoundaryLayer);
      historicalBoundaryLayer = null;
    }
    if (state.layer && map.hasLayer(state.layer)) map.removeLayer(state.layer);

    historicalBoundaryLayer = L.geoJSON(geo, {
      style: feature => historicalBoundaryStyle(feature, records),
      onEachFeature: (feature, layer) => {
        layer.bindTooltip(
          () => historicalBoundaryTooltip(feature, records, vintage),
          { sticky: true, direction: "auto", opacity: 0.98 }
        );
        layer.on("mouseover", () => layer.setStyle({ weight: 2.5, color: "#ffffff", fillOpacity: 0.94 }));
        layer.on("mouseout", () => layer.setStyle(historicalBoundaryStyle(feature, records)));
        layer.on("click", event => {
          const record = historicalFeatureRecord(feature, records);
          if (!record) {
            layer.bindPopup(historicalBoundaryTooltip(feature, records, vintage)).openPopup(event.latlng);
            return;
          }
          const result = record.result || {};
          const candidates = Array.isArray(result.candidates) ? result.candidates : [];
          const candidateRows = candidates.map(candidate =>
            "<div style='margin-top:4px'>" + esc(candidate.name || "Candidate") + " · " +
            esc(candidate.party || candidate.coalition || "Party not recorded") + " · " +
            numberText(candidate.votes) + "</div>"
          ).join("");
          const html = historicalBoundaryTooltip(feature, records, vintage) +
            "<div style='margin-top:7px'>Electorate: " + numberText(result.electorate) +
            "<br>Valid votes: " + numberText(result.validVotes) +
            "<br>Turnout: " + (result.turnout == null ? "—" : Number(result.turnout).toFixed(2) + "%") +
            "<div style='margin-top:7px'><b>Candidate results</b>" + candidateRows + "</div></div>";
          layer.bindPopup(html).openPopup(event.latlng);
        });
      }
    }).addTo(map);

    const matched = geo.features.filter(feature => historicalFeatureRecord(feature, records)).length;
    const total = geo.features.length;
    historicalBoundaryYear = String(year);
    const bounds = historicalBoundaryLayer.getBounds();
    if (bounds.isValid()) map.fitBounds(bounds.pad(0.025));
    const note = root?.querySelector("#historyMapNote");
    if (note) note.textContent =
      "Historical " + vintage + " DUN boundaries · " + matched + "/" + total +
      " polygons linked by original constituency code/name. Unmatched shapes remain neutral; no votes are redistributed.";
  }

  async function switchBoundaryGeometry(year) {
    installHistoricalBaseLayerGuard();
    const value = String(year);
    const token = ++historicalBoundaryToken;
    if (value === "2026" || value === "2021" || value === "2016") {
      if (historicalBoundaryLayer) {
        map.removeLayer(historicalBoundaryLayer);
        historicalBoundaryLayer = null;
      }
      if (state.layer && !map.hasLayer(state.layer)) state.layer.addTo(map);
      historicalBoundaryYear = null;
      if (state.layer && String(value) !== "2026") state.layer.setStyle(styleFor);
      if (state.layer?.getBounds?.().isValid()) map.fitBounds(state.layer.getBounds().pad(0.025));
      const note = root?.querySelector("#historyMapNote");
      if (note) note.textContent = value === "2026"
        ? "2026 is a nomination snapshot on the current 2015 boundary layout; it is not an election result."
        : "Showing the 2015 DUN delimitation, which matches the 2016/2021 seat layout. Earlier elections use their own archived boundary layers.";
      return;
    }
    try {
      await loadHistoricalBoundary(value, token);
    } catch (error) {
      if (token !== historicalBoundaryToken) return;
      const note = root?.querySelector("#historyMapNote");
      if (note) note.textContent =
        "Could not load the " + boundaryVintage(value) + " historical boundaries (" + error.message +
        "). The historical results and predecessor-seat detail remain available; the current map is not being presented as an old boundary.";
    }
  }

  function chooseYear(year) {
    state.mapYear = String(year);
    window.__sarawakMapYear = state.mapYear;
    if (state.layer && ["2026","2021","2016"].includes(state.mapYear)) state.layer.setStyle(styleFor);
    syncFilters();
    renderControl();
    openSelectedHistoryYear();
    switchBoundaryGeometry(state.mapYear);
  }

  function installControl() {
    // The year selector is useful even when the external boundary source is
    // unavailable. Do not make the control depend on state.layer existing.
    if (control || !map) return;
    control = L.control({ position: "topright" });
    control.onAdd = () => {
      root = L.DomUtil.create("div", "history-map-control");
      const options = YEARS.map(year =>
        '<option value="' + year + '">' +
        (year === 2026 ? "2026 · nomination snapshot" : year + " · election results") + '</option>'
      ).join("");
      root.innerHTML = '<div class="hm-title">MAP ELECTION YEAR</div>' +
        '<select id="historyMapYear" aria-label="Select election year">' + options + '</select>' +
        '<div id="historyMapMeta" class="hm-meta"></div>' +
        '<div id="historyMapSummary"></div>' +
        '<div class="hm-section-title" style="margin-top:8px">Map colour key</div>' +
        '<div id="historyMapLegend" class="hm-legend"></div>' +
        '<div id="historyMapNote" class="hm-note"></div>';
      L.DomEvent.disableClickPropagation(root);
      L.DomEvent.disableScrollPropagation(root);
      root.querySelector("#historyMapYear").addEventListener("change", event => chooseYear(event.target.value));
      renderControl();
      return root;
    };
    control.addTo(map);
    syncFilters();
    renderControl();
  }

  function refreshHistoricalData() {
    historyData = window.__sarawakHistoryData || historyData;
    if (!historyData) return;
    if (root) {
      const select = root.querySelector("#historyMapYear");
      if (select) {
        [...select.options].forEach(option => {
          option.disabled = option.value !== "2026" && !historyData.elections.includes(Number(option.value));
        });
      }
    }
    renderControl();
    if (state.layer && ["2026","2021","2016"].includes(String(state.mapYear))) state.layer.setStyle(styleFor);
    switchBoundaryGeometry(String(state.mapYear || "2026"));
  }

  window.addEventListener("sarawak-history-ready", refreshHistoricalData);

  // Load independently of the detail-panel script so the map selector cannot
  // remain locked merely because the other script's fetch/event failed.
  if (!historyData) {
    fetch("./history.json", { cache: "no-cache" })
      .then(response => {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(data => {
        historyData = data;
        window.__sarawakHistoryData = data;
        refreshHistoricalData();
      })
      .catch(error => {
        console.error("Sarawak history map data failed to load:", error);
        if (root) root.querySelector("#historyMapNote").textContent =
          "Historical results could not be loaded (" + error.message + "). Refresh the page or check the history.json file.";
      });
  } else {
    refreshHistoricalData();
  }
  map.on("layeradd", () => queueMicrotask(installControl));
  // Install immediately; polygon loading is asynchronous and may fail.
  installControl();

  const detail = document.getElementById("detail");
  if (detail) new MutationObserver(openSelectedHistoryYear).observe(detail, { childList: true, subtree: true });
  const partyFilter = document.getElementById("partyFilter");
  if (partyFilter) partyFilter.addEventListener("change", renderControl);
  window.__sarawakChooseMapYear = chooseYear;
  chooseYear(state.mapYear || "2026");
})();