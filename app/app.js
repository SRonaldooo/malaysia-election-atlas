"use strict";
(function(){
  const $ = id => document.getElementById(id);
  const state = {mode:"federal",federal:[],stateManifest:[],rows:[],selectedCode:null,year:2022};
  const STATES = ["Perlis","Kedah","Kelantan","Terengganu","Pulau Pinang","Perak","Selangor","Negeri Sembilan","Melaka","Johor","Pahang","Sabah","Sarawak"];
  function esc(value){return String(value==null?"":value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
  function num(value){if(value==null||String(value).trim()==="")return null;const n=Number(String(value).replace(/,/g,"").replace(/%/g,"").trim());return Number.isFinite(n)?n:null;}
  function fmt(value){return value==null?"—":Number(value).toLocaleString("en-MY",{maximumFractionDigits:2});}
  function cleanParty(value){return String(value||"Not recorded").trim()||"Not recorded";}
  function groupParty(value){const text=cleanParty(value);return text.includes(" - ")?text.split(" - ")[0].trim():text;}
  function partyColour(value){
    const known={BN:"#4f6d9e",PH:"#d16b76",PN:"#7862a1",GPS:"#39866e",GRS:"#28795c",WARISAN:"#3d8bb9",DAP:"#3382bc",PAS:"#4f9a70",UMNO:"#3e669d",ALLIANCE:"#8d9baf",INDEPENDENT:"#75869a"};
    const key=groupParty(value).toUpperCase();if(known[key])return known[key];
    let h=0;for(let i=0;i<key.length;i++)h=(h*31+key.charCodeAt(i))%360;return "hsl("+h+" 32% 55%)";
  }
  function parseCSV(text){
    const rows=[];let row=[];let field="";let quoted=false;
    if(text.charCodeAt(0)===0xFEFF)text=text.slice(1);
    for(let i=0;i<text.length;i++){const ch=text[i];
      if(quoted){if(ch==='"'&&text[i+1]==='"'){field+='"';i++;}else if(ch==='"')quoted=false;else field+=ch;}
      else if(ch==='"'&&field==="")quoted=true;
      else if(ch===","){row.push(field);field="";}
      else if(ch==="\n"){row.push(field);rows.push(row);row=[];field="";}
      else if(ch!=="\r")field+=ch;
    }
    if(field.length||row.length){row.push(field);rows.push(row);}
    return rows.filter(r=>r.some(v=>String(v).trim()!==""));
  }
  function findHeader(headers,choices){for(const choice of choices){const ix=headers.findIndex(h=>h.trim().toUpperCase()===choice.toUpperCase());if(ix>=0)return ix;}return -1;}
  function normalizeFederalCSV(text,year){
    const matrix=parseCSV(text);if(matrix.length<2)throw new Error("The source file contains no constituency rows.");
    const headers=matrix[0].map(h=>String(h).trim());
    const codeIx=findHeader(headers,["PARLIAMENTARY CONSTITUENCY CODE","FEDERAL LEGISLATIVE CONSTITUENCY CODE","UNIQUE CODE"]);
    const nameIx=findHeader(headers,["PARLIAMENTARY CONSTITUENCY NAME","FEDERAL LEGISLATIVE COUNCIL CONSTITUENCY NAME"]);
    const stateIx=findHeader(headers,["STATE"]),winnerIx=findHeader(headers,["WINNING PARTY"]),majorityIx=findHeader(headers,["WINNING MAJORITY"]);
    const turnoutIx=findHeader(headers,["TURNOUT (%)","TURNOUT"]),electorateIx=findHeader(headers,["TOTAL ELECTORATE"]);
    const validIx=findHeader(headers,["TOTAL VALID VOTES"]),uncontestedIx=findHeader(headers,["UNCONTESTED VICTORY"]);
    const candidateFields=headers.map((h,i)=>({h,i})).filter(x=>/ CANDIDATE$/i.test(x.h)&&!/^WINNING CANDIDATE$/i.test(x.h));
    const rows=[];
    for(let r=1;r<matrix.length;r++){
      const raw=matrix[r];if(!raw||!raw.some(v=>String(v).trim()!==""))continue;
      const cell=ix=>ix>=0?String(raw[ix]==null?"":raw[ix]).trim():"";
      const winner=cell(winnerIx);const candidates=[];
      for(const f of candidateFields){
        const name=cell(f.i);if(!name)continue;
        const party=f.h.replace(/ CANDIDATE$/i,"").trim();
        const voteIx=headers.findIndex(h=>h.trim().toUpperCase()===(party+" VOTE").toUpperCase()||h.trim().toUpperCase()===(party+" VOTES").toUpperCase());
        candidates.push({name:name,party:party,votes:num(voteIx>=0?cell(voteIx):null)});
      }
      const winningGroup=groupParty(winner).toUpperCase();
      let winnerCandidate=candidates.find(c=>c.party.toUpperCase()===winningGroup);
      if(!winnerCandidate&&candidates.length){const withVotes=candidates.filter(c=>c.votes!=null).sort((a,b)=>b.votes-a.votes);winnerCandidate=withVotes[0]||candidates[0];}
      const code=cell(codeIx)||"Seat "+r;const name=cell(nameIx)||code;
      rows.push({id:code,code:code,name:name,state:cell(stateIx),winner:winner,group:groupParty(winner),winnerCandidate:winnerCandidate?winnerCandidate.name:"",majority:num(cell(majorityIx)),turnout:num(cell(turnoutIx)),electorate:num(cell(electorateIx)),validVotes:num(cell(validIx)),uncontested:/^(Y|YES|TRUE|1)$/i.test(cell(uncontestedIx)),candidates:candidates,year:year});
    }
    return rows;
  }
  function populateSelects(){
    $("federalYear").innerHTML=state.federal.map(e=>'<option value="'+e.year+'">'+esc(e.label)+'</option>').join("");
    $("federalYear").value=String(state.year);
    $("stateSelect").innerHTML=STATES.map(s=>'<option value="'+esc(s)+'">'+esc(s)+'</option>').join("");
  }
  function setMode(mode){
    state.mode=mode;$("federalPanel").classList.toggle("hidden",mode!=="federal");$("statePanel").classList.toggle("hidden",mode!=="state");
    $("federalMode").classList.toggle("active",mode==="federal");$("stateMode").classList.toggle("active",mode==="state");if(mode==="state")renderState();
  }
  function renderStats(rows,election){
    const seats=rows.length;const parties=new Set(rows.map(r=>r.group).filter(p=>p&&p!=="Not recorded")).size;
    const valid=rows.reduce((s,r)=>s+(r.validVotes||0),0);const candidateCount=rows.reduce((s,r)=>s+r.candidates.length,0);
    const turnoutRows=rows.filter(r=>r.turnout!=null);const avg=turnoutRows.length?turnoutRows.reduce((s,r)=>s+r.turnout,0)/turnoutRows.length:null;
    const cards=[["Constituencies",fmt(seats)],["Winning labels",fmt(parties)],["Valid votes recorded",fmt(valid||null)],["Candidate entries",fmt(candidateCount)],["Mean turnout",avg==null?"—":avg.toFixed(2)+"%"]];
    $("federalStats").innerHTML=cards.map(c=>'<div class="stat-card"><b>'+esc(c[1])+'</b><span>'+esc(c[0])+'</span></div>').join("");
    $("federalTableSubtitle").textContent=election.label+" · "+seats+" source constituencies";
  }
  function renderPartyChart(rows){
    const counts={};rows.forEach(r=>{if(r.group&&r.group!=="Not recorded")counts[r.group]=(counts[r.group]||0)+1;});
    const sorted=Object.entries(counts).sort((a,b)=>b[1]-a[1]);if(!sorted.length){$("federalPartyChart").innerHTML='<p class="muted">No winning-party labels were recorded in this source file.</p>';return;}
    const max=sorted[0][1];$("federalPartyChart").innerHTML=sorted.slice(0,12).map(([party,count])=>'<div class="party-row"><span class="party-name" title="'+esc(party)+'">'+esc(party)+'</span><div class="party-track"><div class="party-fill" style="width:'+(count/max*100).toFixed(1)+'%;background:'+partyColour(party)+'"></div></div><span class="party-count">'+count+'</span></div>').join("");
  }
  function renderRows(){
    const query=$("federalSearch").value.trim().toLowerCase();
    const filtered=state.rows.filter(r=>[r.code,r.name,r.state,r.winner,r.winnerCandidate].concat(r.candidates.map(c=>c.name+" "+c.party)).join(" ").toLowerCase().includes(query));
    const visible=filtered.slice(0,500);
    $("federalRows").innerHTML=visible.length?visible.map(r=>'<tr class="'+(r.code===state.selectedCode?"selected":"")+'" data-code="'+esc(r.code)+'"><td><span class="seat-code">'+esc(r.code)+'</span><span class="seat-name">'+esc(r.name)+'</span></td><td class="muted-cell">'+esc(r.state||"—")+'</td><td><span class="party-pill">'+esc(r.winner||"Not recorded")+'</span></td><td>'+esc(r.winnerCandidate||"—")+'</td><td class="numeric">'+esc(fmt(r.majority))+'</td><td class="numeric">'+(r.turnout==null?"—":esc(r.turnout.toFixed(2)+"%"))+'</td></tr>').join(""):'<tr><td colspan="6" class="empty-cell">No constituencies match your search.</td></tr>';
    $("federalFootnote").textContent="Showing "+visible.length+" of "+filtered.length+" matching source-seat records. Historical results retain their original election-year constituency identifiers.";
    $("federalRows").querySelectorAll("tr[data-code]").forEach(tr=>tr.addEventListener("click",()=>{state.selectedCode=tr.dataset.code;renderRows();renderDetail();}));
  }
  function renderDetail(){
    const row=state.rows.find(r=>r.code===state.selectedCode);if(!row){$("federalDetail").innerHTML='<p class="muted">Choose a constituency row to inspect its candidates.</p>';return;}
    const candidates=row.candidates.slice().sort((a,b)=>(b.votes||-1)-(a.votes||-1));
    $("federalDetail").innerHTML='<div class="detail-title">'+esc(row.name)+'</div><div class="detail-sub">'+esc(row.code)+' · '+esc(row.state||"State not recorded")+'</div><span class="party-pill">'+esc(row.winner||"Winning party not recorded")+'</span>'+
      '<div class="detail-stats"><div class="detail-stat"><b>'+esc(fmt(row.majority))+'</b><small>Winning majority</small></div><div class="detail-stat"><b>'+(row.turnout==null?"—":esc(row.turnout.toFixed(2)+"%"))+'</b><small>Turnout</small></div><div class="detail-stat"><b>'+esc(fmt(row.electorate))+'</b><small>Electorate</small></div><div class="detail-stat"><b>'+esc(fmt(row.validVotes))+'</b><small>Valid votes</small></div></div>'+
      (row.uncontested?'<p class="muted">Source marks this constituency as uncontested.</p>':"")+'<div class="candidate-list"><div class="eyebrow">Candidates recorded in source</div>'+
      (candidates.length?candidates.map(c=>'<div class="candidate-row"><span class="candidate-mark" style="background:'+partyColour(c.party)+'"></span><div><div class="candidate-name">'+esc(c.name)+'</div><div class="candidate-party">'+esc(c.party)+'</div></div><div class="candidate-votes">'+esc(fmt(c.votes))+'</div></div>').join(""):'<p class="muted">Candidate-level rows are not available in this file format.</p>')+'</div>';
  }
  async function loadFederal(year){
    const election=state.federal.find(e=>String(e.year)===String(year));if(!election)return;state.year=Number(year);state.selectedCode=null;
    $("federalStatus").classList.remove("error");$("federalStatus").textContent="Loading "+election.label+" source data…";$("federalRows").innerHTML='<tr><td colspan="6" class="empty-cell">Loading source file…</td></tr>';
    try{
      const response=await fetch("./data/federal/source/"+year+".csv");if(!response.ok)throw new Error("Source CSV request returned HTTP "+response.status+".");
      state.rows=normalizeFederalCSV(await response.text(),Number(year));renderStats(state.rows,election);renderPartyChart(state.rows);renderRows();renderDetail();
      $("federalStatus").textContent="Loaded "+state.rows.length+" constituency records · source import, validation in progress.";
    }catch(error){$("federalStatus").textContent="Could not load this election: "+error.message;$("federalStatus").classList.add("error");$("federalRows").innerHTML='<tr><td colspan="6" class="empty-cell">The source file could not be loaded.</td></tr>';}
  }
  function renderState(){
    const selected=$("stateSelect").value;const cfg=state.stateManifest.find(s=>s.name===selected);if(!cfg)return;
    $("stateSummary").innerHTML='<div class="state-summary-card"><div class="state-symbol">MY</div><div><strong>'+esc(cfg.name)+' · Dewan Undangan Negeri</strong><span>'+(cfg.status==="available"?"Interactive atlas migrated into this repository.":"State is registered; historical results and map integration have not yet been imported.")+'</span></div></div>';
    const pending=$("statePending"),wrap=$("stateAtlasWrap"),frame=$("stateAtlas");
    if(cfg.status==="available"){
      pending.classList.add("hidden");wrap.classList.remove("hidden");$("embeddedTitle").textContent=cfg.name+" Election Atlas";$("embeddedMeta").textContent=cfg.yearsLabel||"";
      const src="./states/"+cfg.slug+"/index.html";if(frame.getAttribute("src")!==src)frame.setAttribute("src",src);$("openStandalone").href=src;frame.title=cfg.name+" Election Atlas";
    }else{
      wrap.classList.add("hidden");frame.removeAttribute("src");pending.classList.remove("hidden");
      pending.innerHTML='<span class="pending-tag">Data integration pending</span><h3>'+esc(cfg.name)+' is on the atlas roadmap</h3><p>This state is already available in the selector, but its election results, historical constituency crosswalks and boundary layer have not yet been imported into the unified project. Historical coverage and boundary limitations will be documented before comparisons are enabled.</p><p class="muted">No election results are displayed for this state yet; nothing has been estimated or filled with placeholder figures.</p>';
    }
  }
  async function init(){
    try{
      const responses=await Promise.all([fetch("./data/federal/elections.json"),fetch("./data/states/manifest.json")]);
      if(!responses[0].ok||!responses[1].ok)throw new Error("Could not load the project data manifests.");
      state.federal=await responses[0].json();state.stateManifest=await responses[1].json();populateSelects();
      $("federalMode").addEventListener("click",()=>setMode("federal"));$("stateMode").addEventListener("click",()=>setMode("state"));
      $("federalYear").addEventListener("change",e=>loadFederal(e.target.value));$("federalSearch").addEventListener("input",renderRows);$("stateSelect").addEventListener("change",renderState);
      await loadFederal(state.year);
    }catch(error){$("federalStatus").textContent="The atlas could not initialise: "+error.message;$("federalStatus").classList.add("error");}
  }
  init();
})();