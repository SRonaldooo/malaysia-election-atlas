"use strict";
(function(){
  const {esc,fmt,auditMessages,auditBadge,auditPanel,correctionBadge,correctionPanel,candidateVoteShare,formatShare,winnerVoteShare,cleanParty,groupParty,normalizePartyName,partyTallyValue,partyDisplay,partyColour,normalizeMapCode,normalizeMapName,bareMapSeatName,canonicalState}=window.AtlasLib;
  const $ = id => document.getElementById(id);
  const state = {mode:"federal",federal:[],stateManifest:[],boundaries:null,boundaryAssets:null,rows:[],selectedCode:null,year:2022,stateRows:[],stateSelectedCode:null,stateSelectedYear:null,federalLoadToken:0,stateLoadToken:0,federalTallyMode:"coalition",stateTallyMode:"coalition"};
  const initialUrlParams=new URLSearchParams(window.location.search);
  const initialUrlState={
    mode:initialUrlParams.get("mode")==="state"?"state":"federal",
    year:initialUrlParams.get("year"),
    state:initialUrlParams.get("state"),
    seat:initialUrlParams.get("seat")
  };
  let initialStateLinkPending=initialUrlState.mode==="state";
  const mapState = {
    federalMap:null,stateMap:null,federalFeatures:[],stateFeatures:[],
    federalLayers:[],stateLayer:null,boundaryCache:new Map(),
    federalVintages:[],stateVintage:null,currentState:""
  };
  function onRowActivate(tr,handler){
    const code=tr.dataset.code,body=tr.parentNode;
    tr.addEventListener("click",handler);
    tr.addEventListener("keydown",event=>{
      if(event.target!==tr||(event.key!=="Enter"&&event.key!==" "))return;
      event.preventDefault();handler();
      const next=body.querySelector('tr[data-code="'+CSS.escape(code)+'"]');
      if(next)next.focus({preventScroll:true});
    });
  }
  function renderCandidateRows(row,candidates){
    return candidates.map(candidate=>{
      const share=candidateVoteShare(candidate,row);
      const barWidth=share==null?0:Math.max(0,Math.min(100,share));
      return '<div class="candidate-row"><span class="candidate-mark" style="background:'+partyColour(normalizePartyName(candidate.party))+'"></span><div class="candidate-identity"><div class="candidate-name">'+esc(candidate.name)+'</div><div class="candidate-party">'+esc(normalizePartyName(candidate.party))+(candidate.coalition&&String(candidate.coalition).toUpperCase()!==String(candidate.party||"").toUpperCase()?" · "+esc(candidate.coalition):"")+'</div>'+(share==null?"":'<div class="candidate-share-track" aria-hidden="true"><div class="candidate-share-fill" style="width:'+barWidth.toFixed(2)+'%"></div></div>')+'</div><div class="candidate-result"><span class="candidate-votes">'+esc(fmt(candidate.votes))+'</span><span class="candidate-share">Vote share: '+esc(formatShare(share))+'</span></div></div>';
    }).join("");
  }
  const {getMapView,updateFederalMap,updateStateMap,focusFederalFeature,focusStateFeature,renderFederalMap,renderStateMap,initMaps}=window.AtlasMaps.create({state,mapState,$,renderRows,renderDetail,syncUrlState,renderStateRows,renderStateDetail});
  window.AtlasApp={getMapView};// read-only hook used by the browser smoke test
  function populateSelects(){
    $("federalYear").innerHTML=state.federal.map(e=>'<option value="'+e.year+'">'+esc(e.label)+'</option>').join("");
    $("federalYear").value=String(state.year);
    $("stateSelect").innerHTML=state.stateManifest.map(item=>'<option value="'+esc(item.name)+'">'+esc(item.name+(item.jurisdictionType==="historical"?" · Historical":""))+'</option>').join("");
  }
  function syncUrlState(){
    const url=new URL(window.location.href);
    url.searchParams.set("mode",state.mode);
    url.searchParams.delete("seat");
    if(state.mode==="federal"){
      url.searchParams.delete("state");
      url.searchParams.set("year",String(state.year));
      if(state.selectedCode)url.searchParams.set("seat",state.selectedCode);
    }else{
      const selectedState=$("stateSelect").value;
      if(selectedState)url.searchParams.set("state",selectedState);
      else url.searchParams.delete("state");
      const cfg=state.stateManifest.find(item=>item.name===selectedState);
      const selectedYear=cfg&&cfg.datasets&&cfg.datasets.some(item=>String(item.key)===String(state.stateSelectedYear))
        ?state.stateSelectedYear:null;
      if(selectedYear!=null)url.searchParams.set("year",String(selectedYear));
      else url.searchParams.delete("year");
      if(state.stateSelectedCode)url.searchParams.set("seat",state.stateSelectedCode);
    }
    const next=url.pathname+url.search+url.hash;
    const current=window.location.pathname+window.location.search+window.location.hash;
    if(next!==current)window.history.replaceState({atlas:true},"",next);
  }
  function setMode(mode){
    state.mode=mode;$("federalPanel").classList.toggle("hidden",mode!=="federal");$("statePanel").classList.toggle("hidden",mode!=="state");
    $("federalMode").classList.toggle("active",mode==="federal");$("stateMode").classList.toggle("active",mode==="state");
    $("federalMode").setAttribute("aria-pressed",String(mode==="federal"));$("stateMode").setAttribute("aria-pressed",String(mode==="state"));
    if(mode==="state")renderState();
    setTimeout(()=>{if(mode==="federal"&&mapState.federalMap)mapState.federalMap.invalidateSize();if(mode==="state"&&mapState.stateMap)mapState.stateMap.invalidateSize();},100);
    syncUrlState();
  }
  function renderStats(rows,election){
    const seats=rows.length;const parties=new Set(rows.map(r=>r.winnerParty).filter(p=>p&&p!=="Not recorded"&&p!=="Independent"&&p!=="Direct (no party)")).size;
    const valid=rows.reduce((s,r)=>s+(r.validVotes||0),0);const candidateCount=rows.reduce((s,r)=>s+r.candidates.length,0);
    const turnoutRows=rows.filter(r=>r.turnout!=null);const avg=turnoutRows.length?turnoutRows.reduce((s,r)=>s+r.turnout,0)/turnoutRows.length:null;
    const cards=[["Constituencies",fmt(seats)],["Distinct winning parties",fmt(parties)],["Valid votes recorded",fmt(valid||null)],["Candidate entries",fmt(candidateCount)],["Mean turnout",avg==null?"—":avg.toFixed(2)+"%"]];
    $("federalStats").innerHTML=cards.map(c=>'<div class="stat-card"><b>'+esc(c[1])+'</b><span>'+esc(c[0])+'</span></div>').join("");
    $("federalTableSubtitle").textContent=election.label+" · "+seats+" source constituencies";
  }
  function renderTallyChart(chartId,noteId,rows,mode){
    const chart=$(chartId),note=$(noteId);
    let classified=0;
    if(mode==="party"){
      const hierarchy={};
      rows.forEach(row=>{
        const party=row.winnerParty;
        if(!party||party==="Not recorded")return;
        const coalition=row.group||groupParty(row.winner)||"Affiliation not recorded";
        if(!hierarchy[coalition])hierarchy[coalition]={};
        hierarchy[coalition][party]=(hierarchy[coalition][party]||0)+1;
        classified++;
      });
      const groups=Object.entries(hierarchy).map(([coalition,parties])=>({
        coalition,parties,total:Object.values(parties).reduce((sum,count)=>sum+count,0)
      })).sort((a,b)=>b.total-a.total||a.coalition.localeCompare(b.coalition));
      if(!groups.length){
        chart.innerHTML='<p class="muted">No individual winning-party labels were recorded in this source file.</p>';
      }else{
        chart.innerHTML=groups.map(group=>{
          const entries=Object.entries(group.parties).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
          const max=entries[0][1];
          return '<section class="tally-group"><div class="tally-group-head"><strong>'+esc(group.coalition)+'</strong><b>'+group.total+' seats</b></div>'+
            entries.map(([party,count])=>'<div class="party-row tally-party-row"><span class="party-name" title="'+esc(party)+'">'+esc(party)+'</span><div class="party-track"><div class="party-fill" style="width:'+(count/max*100).toFixed(1)+'%;background:'+partyColour(party)+'"></div></div><span class="party-count">'+count+'</span></div>').join("")+
          '</section>';
        }).join("");
      }
    }else{
      const counts={};
      rows.forEach(row=>{
        const label=partyTallyValue(row,mode);
        if(label&&label!=="Not recorded"){counts[label]=(counts[label]||0)+1;classified++;}
      });
      const sorted=Object.entries(counts).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
      if(!sorted.length){
        chart.innerHTML='<p class="muted">No coalition labels were recorded in this source file.</p>';
      }else{
        const max=sorted[0][1];
        chart.innerHTML=sorted.map(([party,count])=>'<div class="party-row"><span class="party-name" title="'+esc(party)+'">'+esc(party)+'</span><div class="party-track"><div class="party-fill" style="width:'+(count/max*100).toFixed(1)+'%;background:'+partyColour(party)+'"></div></div><span class="party-count">'+count+'</span></div>').join("");
      }
    }
    if(note){
      const missing=rows.length-classified;
      note.textContent=mode==="party"
        ?"Party view nests winning parties under their coalition/affiliation. Independent and Direct (no party) winners are shown as separate non-party labels; "+missing+" seats have no identifiable party label."
        :"Coalition view groups each seat by the coalition label recorded in the source. "+missing+" of "+rows.length+" seats have no coalition label.";
    }
  }
  function renderPartyChart(rows,mode=state.federalTallyMode){renderTallyChart("federalPartyChart","federalTallyNote",rows,mode);}

  function renderRows(){
    const query=$("federalSearch").value.trim().toLowerCase();
    const filtered=state.rows.filter(r=>[r.code,r.name,r.state,r.winner,r.group,r.winnerParty,r.winnerCandidate].concat(r.candidates.map(c=>c.name+" "+c.party)).join(" ").toLowerCase().includes(query));
    const visible=filtered.slice(0,500);
    $("federalRows").innerHTML=visible.length?visible.map(r=>'<tr class="'+(r.code===state.selectedCode?"selected":"")+'"'+(r.code===state.selectedCode?' aria-current="true"':'')+' tabindex="0" data-code="'+esc(r.code)+'"><td><span class="seat-code">'+esc(r.code)+'</span><span class="seat-name">'+esc(r.name)+'</span>'+auditBadge(r)+correctionBadge(r)+'</td><td class="muted-cell">'+esc(r.state||"—")+'</td><td>'+partyDisplay(r)+'</td><td>'+esc(r.winnerCandidate||"—")+'</td><td class="numeric">'+esc(formatShare(winnerVoteShare(r)))+'</td><td class="numeric">'+esc(fmt(r.majority))+'</td><td class="numeric">'+(r.turnout==null?"—":esc(r.turnout.toFixed(2)+"%"))+'</td></tr>').join(""):'<tr><td colspan="7" class="empty-cell">No constituencies match your search.</td></tr>';
    const flaggedRows=filtered.filter(row=>auditMessages(row).length).length;
    $("federalFootnote").textContent="Showing "+visible.length+" of "+filtered.length+" matching source-seat records. Winner vote share = winning-candidate votes ÷ source-reported valid votes; unavailable figures are shown as —. "+flaggedRows+" matching rows carry source-data audit flags (marked !).";
    $("federalRows").querySelectorAll("tr[data-code]").forEach(tr=>onRowActivate(tr,()=>{state.selectedCode=tr.dataset.code;renderRows();renderDetail();focusFederalFeature(state.selectedCode);syncUrlState();}));
  }
  function renderDetail(){
    const row=state.rows.find(r=>r.code===state.selectedCode);
    if(!row){$("federalDetail").innerHTML='<p class="muted">Choose a constituency row to inspect its candidates.</p>';return;}
    const candidates=row.candidates.slice().sort((a,b)=>(b.votes||-1)-(a.votes||-1));
    $("federalDetail").innerHTML='<div class="detail-title">'+esc(row.name)+'</div><div class="detail-sub">'+esc(row.code)+' · '+esc(row.state||"State not recorded")+'</div>'+partyDisplay(row)+(row.winnerParty?'<div class="detail-sub">'+(row.winnerParty==="Independent"||row.winnerParty==="Direct (no party)"?"Winner category: ":"Individual winning party: ")+ ''+esc(row.winnerParty)+'</div>':"")+
      '<div class="detail-stats"><div class="detail-stat"><b>'+esc(fmt(row.majority))+'</b><small>Winning majority</small></div><div class="detail-stat"><b>'+(row.turnout==null?"—":esc(row.turnout.toFixed(2)+"%"))+'</b><small>Turnout</small></div><div class="detail-stat"><b>'+esc(fmt(row.electorate))+'</b><small>Electorate</small></div><div class="detail-stat"><b>'+esc(fmt(row.validVotes))+'</b><small>Valid votes</small></div></div>'+auditPanel(row)+correctionPanel(row)+
      (row.uncontested?'<p class="muted">Source marks this constituency as uncontested.</p>':"")+'<div class="candidate-list"><div class="eyebrow">Candidates recorded in source · votes and vote share</div>'+
      (candidates.length?renderCandidateRows(row,candidates):'<p class="muted">Candidate-level rows are not available in this file format.</p>')+'<p class="candidate-share-note">Vote share = candidate votes ÷ source-reported valid votes. A dash means the required figures are unavailable; source discrepancies may mean shares do not total 100%.</p></div>';
  }

  async function loadFederal(year,selectedSeat=null){
    const token=++state.federalLoadToken;
    const election=state.federal.find(e=>String(e.year)===String(year));if(!election)return;state.year=Number(year);state.selectedCode=null;
    $("federalStatus").classList.remove("error");$("federalStatus").textContent="Loading "+election.label+" source data…";$("federalRows").innerHTML='<tr><td colspan="7" class="empty-cell">Loading source file…</td></tr>';
    try{
      const response=await fetch("./data/build/federal/"+year+".json");if(!response.ok)throw new Error("Built dataset request returned HTTP "+response.status+".");
      const document=await response.json();if(token!==state.federalLoadToken)return;
      state.rows=Array.isArray(document.rows)?document.rows:[];
      if(selectedSeat&&state.rows.some(row=>String(row.code)===String(selectedSeat)))state.selectedCode=selectedSeat;
      renderStats(state.rows,election);renderPartyChart(state.rows);renderRows();renderDetail();await renderFederalMap(token);
      $("federalStatus").textContent="Loaded "+state.rows.length+" precompiled constituency records · source imports are not independently audited SPR returns.";
      syncUrlState();
    }catch(error){if(token!==state.federalLoadToken)return;$("federalStatus").textContent="Could not load this election: "+error.message;$("federalStatus").classList.add("error");$("federalRows").innerHTML='<tr><td colspan="7" class="empty-cell">The source file could not be loaded.</td></tr>';}
  }
  function renderStateStats(rows,dataset,cfg){
    const historical=cfg&&cfg.jurisdictionType==="historical";
    const seats=rows.length,parties=new Set(rows.map(r=>r.winnerParty).filter(p=>p&&p!=="Not recorded"&&p!=="Independent"&&p!=="Direct (no party)")).size;
    const valid=rows.reduce((s,r)=>s+(r.validVotes||0),0),candidates=rows.reduce((s,r)=>s+r.candidates.length,0);
    const turns=rows.filter(r=>r.turnout!=null),avg=turns.length?turns.reduce((s,r)=>s+r.turnout,0)/turns.length:null;
    const cards=[[historical?"Constituencies":"DUN seats in source",fmt(seats)],["Distinct winning parties",fmt(parties)],["Valid votes "+(historical?"(calculated)":"recorded"),fmt(valid||null)],["Candidate entries",fmt(candidates)],["Mean turnout",avg==null?(historical?"Not published":"—"):avg.toFixed(2)+"%"]];
    $("stateStats").innerHTML=cards.map(c=>'<div class="stat-card"><b>'+esc(c[1])+'</b><span>'+esc(c[0])+'</span></div>').join("");
    $("stateTableSubtitle").textContent=dataset.label+" · "+seats+(historical?" original constituencies":" source DUN constituencies");
  }
  function renderStatePartyChart(rows,mode=state.stateTallyMode){renderTallyChart("statePartyChart","stateTallyNote",rows,mode);}

  function renderStateRows(){
    const cfg=state.stateManifest.find(item=>item.name===$("stateSelect").value);
    const historical=cfg&&cfg.jurisdictionType==="historical";
    const query=$("stateSearch").value.trim().toLowerCase();
    const filtered=state.stateRows.filter(r=>[r.code,r.name,r.parentCode,r.parentName,r.state,r.winner,r.group,r.winnerParty,r.winnerCandidate].concat(r.candidates.map(c=>c.name+" "+c.party)).join(" ").toLowerCase().includes(query));
    const visible=filtered.slice(0,500);
    $("stateRows").innerHTML=visible.length?visible.map(r=>'<tr class="'+(r.code===state.stateSelectedCode?"selected":"")+'"'+(r.code===state.stateSelectedCode?' aria-current="true"':'')+' tabindex="0" data-code="'+esc(r.code)+'"><td><span class="seat-code">'+(historical?"Atlas ID ":"")+esc(r.code)+'</span><span class="seat-name">'+esc(r.name)+'</span>'+auditBadge(r)+correctionBadge(r)+'</td>'+(historical?"":'<td class="muted-cell">'+esc(r.parentCode?(r.parentCode+" "+r.parentName):"—")+'</td>')+'<td>'+partyDisplay(r)+'</td><td>'+esc(r.winnerCandidate||"—")+'</td><td class="numeric">'+esc(formatShare(winnerVoteShare(r)))+'</td><td class="numeric">'+esc(fmt(r.majority))+'</td><td class="numeric">'+(r.turnout==null?"—":esc(r.turnout.toFixed(2)+"%"))+'</td></tr>').join(""):'<tr><td colspan="'+(historical?6:7)+'" class="empty-cell">No constituency results match your search.</td></tr>';
    const flaggedRows=filtered.filter(row=>auditMessages(row).length).length;
    $("stateFootnote").textContent=historical
      ?"Showing "+visible.length+" of "+filtered.length+" original Singapore constituencies. Elector counts and candidate votes are transcribed from ELD; valid votes and winning margin are calculated from candidate totals. Turnout is not published on the cited results page and is left blank. Atlas IDs are not historical official codes."
      :"Showing "+visible.length+" of "+filtered.length+" original source-seat records. Winner vote share = winning-candidate votes ÷ source-reported valid votes; unavailable figures are shown as —. "+flaggedRows+" matching rows carry source-data audit flags (marked !).";
    $("stateRows").querySelectorAll("tr[data-code]").forEach(tr=>onRowActivate(tr,()=>{state.stateSelectedCode=tr.dataset.code;renderStateRows();renderStateDetail();focusStateFeature(state.stateSelectedCode);syncUrlState();}));
  }
  function renderStateDetail(){
    const row=state.stateRows.find(r=>r.code===state.stateSelectedCode);
    if(!row){$("stateDetail").innerHTML='<p class="muted">Choose a constituency row to inspect its candidates.</p>';return;}
    const cfg=state.stateManifest.find(item=>item.name===$("stateSelect").value);
    const historical=cfg&&cfg.jurisdictionType==="historical";
    const candidates=row.candidates.slice().sort((a,b)=>(b.votes||-1)-(a.votes||-1));
    const codeLine=historical?"Atlas ID "+row.code+" · Singapore · 21 September 1963":row.code+" · "+(row.state||"State not recorded");
    const majorityLabel=historical?"Winning margin (calculated)":"Winning majority";
    const turnoutValue=row.turnout==null?(historical?"Not published":"—"):row.turnout.toFixed(2)+"%";
    const electorateLabel=historical?"Electors (ELD)":"Electorate";
    const validLabel=historical?"Valid votes (candidate sum)":"Valid votes";
    const candidateHeading=historical?"Official ELD candidate returns · votes and calculated vote share":"Candidates recorded in source · votes and vote share";
    const shareNote=historical
      ?"Vote share = candidate votes ÷ the sum of candidate votes in this constituency. ELD also publishes its own candidate percentages on the source page."
      :"Vote share = candidate votes ÷ source-reported valid votes. A dash means the required figures are unavailable; source discrepancies may mean shares do not total 100%.";
    $("stateDetail").innerHTML='<div class="detail-title">'+esc(row.name)+'</div><div class="detail-sub">'+esc(codeLine)+'</div>'+partyDisplay(row)+(row.winnerParty?'<div class="detail-sub">'+(row.winnerParty==="Independent"||row.winnerParty==="Direct (no party)"?"Winner category: ":"Winning party: ")+esc(row.winnerParty)+'</div>':"")+
      '<div class="detail-stats"><div class="detail-stat"><b>'+esc(fmt(row.majority))+'</b><small>'+esc(majorityLabel)+'</small></div><div class="detail-stat"><b>'+esc(turnoutValue)+'</b><small>Turnout</small></div><div class="detail-stat"><b>'+esc(fmt(row.electorate))+'</b><small>'+esc(electorateLabel)+'</small></div><div class="detail-stat"><b>'+esc(fmt(row.validVotes))+'</b><small>'+esc(validLabel)+'</small></div></div>'+auditPanel(row)+correctionPanel(row)+
      (row.uncontested?'<p class="muted">Source marks this constituency as uncontested.</p>':"")+
      '<div class="candidate-list"><div class="eyebrow">'+esc(candidateHeading)+'</div>'+
      (candidates.length?renderCandidateRows(row,candidates):'<p class="muted">Candidate-level rows are not available in this file format.</p>')+'<p class="candidate-share-note">'+esc(shareNote)+'</p></div>';
  }
  async function loadStateResults(key,cfg,selectedSeat=null){
    const token=++state.stateLoadToken;
    const dataset=cfg.datasets.find(d=>d.key===key);if(!dataset)return;
    const historical=cfg.jurisdictionType==="historical";
    state.stateSelectedYear=key;state.stateSelectedCode=null;state.stateRows=[];
    $("stateStatus").classList.remove("error");$("stateStatus").textContent="Loading "+dataset.label+" source data…";
    $("stateRows").innerHTML='<tr><td colspan="'+(historical?6:7)+'" class="empty-cell">Loading source file…</td></tr>';
    try{
      const response=await fetch("./data/build/states/"+cfg.slug+"/"+dataset.year+".json");if(!response.ok)throw new Error("Built state dataset request returned HTTP "+response.status+".");
      const document=await response.json();if(token!==state.stateLoadToken)return;
      state.stateRows=Array.isArray(document.rows)?document.rows:[];
      if(selectedSeat&&state.stateRows.some(row=>String(row.code)===String(selectedSeat)))state.stateSelectedCode=selectedSeat;

      renderStateStats(state.stateRows,dataset,cfg);
      renderStatePartyChart(state.stateRows,historical?"coalition":state.stateTallyMode);
      if(historical)$("stateTallyNote").textContent="Seat totals are grouped by the party label published in the official Singapore Elections Department results.";
      renderStateRows();renderStateDetail();renderStateMap(cfg,dataset,token);
      $("stateStatus").textContent=historical
        ?"Loaded "+state.stateRows.length+" original Singapore Legislative Assembly constituency records · 21 September 1963. Candidate vote shares and winning margins are calculated from the published candidate totals; turnout is not supplied."
        :"Loaded "+state.stateRows.length+" precompiled original DUN-seat records for "+cfg.name+" · "+dataset.label+". Candidate parties are counted separately from coalition labels.";
      syncUrlState();
    }catch(error){
      if(token!==state.stateLoadToken)return;
      $("stateStatus").textContent="Could not load this election: "+error.message;$("stateStatus").classList.add("error");
      $("stateRows").innerHTML='<tr><td colspan="'+(historical?6:7)+'" class="empty-cell">The source file could not be loaded.</td></tr>';
    }
  }
  function renderState(){
    state.stateLoadToken++;state.stateSelectedYear=null;state.stateSelectedCode=null;state.stateRows=[];
    const useInitialLink=initialStateLinkPending;
    initialStateLinkPending=false;
    const selected=$("stateSelect").value,cfg=state.stateManifest.find(s=>s.name===selected);if(!cfg)return;
    const historical=cfg.jurisdictionType==="historical";
    const detailLink=cfg.detailAtlasUrl?'<a class="state-detail-link" href="'+esc(cfg.detailAtlasUrl)+'" target="_blank" rel="noopener">'+esc(cfg.detailAtlasLabel||"Open detailed historical research")+' ↗</a>':"";
    const sourceDataset=(cfg.datasets||[]).find(item=>item.sourceUrl);
    const sourceLink=sourceDataset?'<a class="state-source-link" href="'+esc(sourceDataset.sourceUrl)+'" target="_blank" rel="noopener">Official election source ↗</a>':"";
    const title=historical?cfg.name+" · Historical Malaysian jurisdiction ("+(cfg.period||"")+")":cfg.name+" · Dewan Undangan Negeri";
    $("stateSummary").innerHTML='<div class="state-summary-card"><div class="state-symbol">'+esc(cfg.symbol||(historical?"H":"MY"))+'</div><div><strong>'+esc(title)+'</strong><span>'+esc(cfg.summary||"Explore election data and original constituency results.")+'</span><div class="state-summary-links">'+sourceLink+detailLink+'</div></div></div>';
    $("stateMapTitle").textContent=historical?cfg.name+" · geographic context only":cfg.name+" DUN constituency map";
    $("stateMapInstruction").innerHTML=historical?'<span class="map-instruction-dot"></span> No 1963 constituency polygons are available · use the results table below · Scroll to zoom the geographic context map':'<span class="map-instruction-dot"></span> Hover for seat details · Click a constituency to open its candidate profile · Scroll to zoom';
    $("stateBoundaryBadge").textContent=historical?"No verified 1963 polygons":"Historical boundaries";
    $("stateSeatHeading").textContent=historical?"Constituency":"DUN seat";
    $("stateParentHeading").hidden=historical;
    $("statePartyHeading").textContent=historical?"Party":"Coalition / party";
    $("stateWinnerHeading").textContent=historical?"Candidate":"Winner";
    $("stateMajorityHeading").textContent=historical?"Margin (calculated)":"Majority";
    $("stateSearch").placeholder=historical?"Search constituency, candidate or party…":"Search DUN, candidate or party…";
    $("stateResultsTitle").textContent=historical?"Constituency results":"DUN constituency results";
    $("stateProfileTitle").textContent=historical?"Constituency profile":"DUN profile";
    $("stateTallyHeading").textContent=historical?"Seats by party":"Seats won";
    $("stateTallyDescription").textContent=historical?"Winning party in each 1963 constituency":"Switch between coalition totals and each winning party";
    $("stateTallyToggle").classList.toggle("hidden",historical);
    const pending=$("statePending"),results=$("stateResultsWrap"),yearWrap=$("stateYearWrap");
    pending.classList.add("hidden");results.classList.add("hidden");
    if(cfg.status==="results"&&Array.isArray(cfg.datasets)&&cfg.datasets.length){
      yearWrap.classList.remove("hidden");results.classList.remove("hidden");
      $("stateYear").innerHTML=cfg.datasets.map(d=>'<option value="'+esc(d.key)+'">'+esc(d.label)+'</option>').join("");
      const linkMatchesState=useInitialLink&&initialUrlState.state&&canonicalState(initialUrlState.state)===canonicalState(cfg.name);
      const requestedYear=linkMatchesState?initialUrlState.year:null;
      const yearMatch=requestedYear!=null?cfg.datasets.find(d=>String(d.key)===String(requestedYear)||String(d.year)===String(requestedYear)):null;
      const preferred=yearMatch||(cfg.datasets.find(d=>d.year===2026)||cfg.datasets.find(d=>d.year===2023)||cfg.datasets[cfg.datasets.length-1]);
      const requestedSeat=linkMatchesState&&yearMatch?initialUrlState.seat:null;
      $("stateYear").value=preferred.key;loadStateResults(preferred.key,cfg,requestedSeat);
    }else{
      yearWrap.classList.add("hidden");pending.classList.remove("hidden");
      pending.innerHTML='<span class="pending-tag">Data integration pending</span><h3>'+esc(cfg.name)+' data is not yet available in the shared explorer</h3><p>Its results, constituency history and source files have not yet been integrated. No results are fabricated or estimated.</p>';
    }
  }
  function renderTrend(trends){
    const elections=(trends&&trends.elections)||[];
    const host=$("federalTrend");
    if(!elections.length){host.innerHTML='<p class="muted">National seat totals are unavailable.</p>';return;}
    const totals={};
    elections.forEach(e=>Object.entries(e.seatsByGroup).forEach(([g,n])=>{totals[g]=(totals[g]||0)+n;}));
    const major=Object.entries(totals).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([g])=>g);
    host.innerHTML=elections.map(e=>{
      const parts=Object.entries(e.seatsByGroup);
      const segs=parts.map(([g,n])=>'<span class="trend-seg" style="width:'+(n/e.seatCount*100)+'%;background:'+(major.includes(g)?partyColour(g):"#4b5d70")+'" title="'+esc(g+": "+n)+'"></span>').join("");
      const summary=parts.slice(0,4).map(([g,n])=>g+" "+n).join(", ");
      return '<button type="button" class="trend-row" data-year="'+e.year+'"><span class="trend-year">'+e.year+'</span><span class="trend-bar" aria-hidden="true">'+segs+'</span><span class="trend-seats">'+e.seatCount+' seats</span><span class="trend-sr">Winning groups: '+esc(summary)+'. Open this election.</span></button>';
    }).join("");
    host.querySelectorAll(".trend-row").forEach(button=>button.addEventListener("click",()=>{
      $("federalYear").value=button.dataset.year;loadFederal(button.dataset.year);
      $("federalPanel").scrollIntoView({behavior:"smooth",block:"start"});
    }));
    $("federalTrendLegend").innerHTML=major.map(g=>'<span class="legend-item"><i class="legend-swatch" style="background:'+partyColour(g)+'"></i>'+esc(g)+'</span>').join("")+'<span class="legend-item"><i class="legend-swatch" style="background:#4b5d70"></i>Other</span>';
    $("trendNote").textContent=(trends.note||"")+" Select an election to open it.";
  }
  function markTrendYear(year){
    document.querySelectorAll(".trend-row").forEach(b=>{if(String(b.dataset.year)===String(year))b.setAttribute("aria-current","true");else b.removeAttribute("aria-current");});
  }
  async function init(){
    try{
      const responses=await Promise.all([
        fetch("./data/federal/elections.json"),
        fetch("./data/states/manifest.json"),
        fetch("./data/boundaries/catalogue.json"),
        fetch("./data/boundaries/assets-manifest.json")
      ]);
      if(!responses[0].ok||!responses[1].ok||!responses[2].ok)
        throw new Error("Could not load the project data manifests.");
      state.federal=await responses[0].json();
      state.stateManifest=await responses[1].json();
      state.boundaries=await responses[2].json();
      state.boundaryAssets=responses[3].ok?await responses[3].json():{assets:{}};
      populateSelects();
      fetch("./data/build/federal/trends.json").then(r=>r.ok?r.json():null).then(t=>{renderTrend(t);markTrendYear($("federalYear").value);}).catch(()=>renderTrend(null));
      const requestedState=state.stateManifest.find(item=>canonicalState(item.name)===canonicalState(initialUrlState.state));
      if(initialUrlState.mode==="state"&&requestedState)$("stateSelect").value=requestedState.name;
      $("federalMode").addEventListener("click",()=>setMode("federal"));$("stateMode").addEventListener("click",()=>setMode("state"));
      document.querySelectorAll(".tally-button").forEach(button=>button.addEventListener("click",()=>{
        const scope=button.dataset.scope,mode=button.dataset.tally;
        if(scope==="federal"){
          state.federalTallyMode=mode;
          document.querySelectorAll('.tally-button[data-scope="federal"]').forEach(b=>b.classList.toggle("active",b===button));
          renderPartyChart(state.rows,mode);updateFederalMap();
        }else if(scope==="state"){
          const selectedConfig=state.stateManifest.find(item=>item.name===$("stateSelect").value);
          if(selectedConfig&&selectedConfig.jurisdictionType==="historical")return;
          state.stateTallyMode=mode;
          document.querySelectorAll('.tally-button[data-scope="state"]').forEach(b=>b.classList.toggle("active",b===button));
          renderStatePartyChart(state.stateRows,mode);updateStateMap();
        }
      }));
      $("federalYear").addEventListener("change",e=>{markTrendYear(e.target.value);loadFederal(e.target.value);});$("federalSearch").addEventListener("input",renderRows);$("stateSelect").addEventListener("change",renderState);$("stateYear").addEventListener("change",e=>{const cfg=state.stateManifest.find(s=>s.name===$("stateSelect").value);if(cfg)loadStateResults(e.target.value,cfg);});$("stateSearch").addEventListener("input",renderStateRows);
      initMaps();
      if(initialUrlState.mode==="state"){
        setMode("state");
      }else{
        const requestedElection=state.federal.find(item=>String(item.year)===String(initialUrlState.year));
        const selectedYear=requestedElection?requestedElection.year:state.year;
        $("federalYear").value=String(selectedYear);
        await loadFederal(selectedYear,requestedElection?initialUrlState.seat:null);
      }
    }catch(error){$("federalStatus").textContent="The atlas could not initialise: "+error.message;$("federalStatus").classList.add("error");}
  }
  init();
})();
