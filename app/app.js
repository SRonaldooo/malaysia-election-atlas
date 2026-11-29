"use strict";
(function(){
  const $ = id => document.getElementById(id);
  const state = {mode:"federal",federal:[],stateManifest:[],boundaries:null,rows:[],selectedCode:null,year:2022,stateRows:[],stateSelectedCode:null,stateSelectedYear:null,federalLoadToken:0,stateLoadToken:0,federalTallyMode:"coalition",stateTallyMode:"coalition"};
  const mapState = {
    federalMap:null,stateMap:null,federalFeatures:[],stateFeatures:[],
    federalLayers:[],stateLayer:null,boundaryCache:new Map(),
    federalVintages:[],stateVintage:null,currentState:""
  };
  const STATES = ["Perlis","Kedah","Kelantan","Terengganu","Pulau Pinang","Perak","Selangor","Negeri Sembilan","Melaka","Johor","Pahang","Sabah","Sarawak"];
  function esc(value){return String(value==null?"":value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
  function num(value){if(value==null||String(value).trim()==="")return null;const n=Number(String(value).replace(/,/g,"").replace(/%/g,"").trim());return Number.isFinite(n)?n:null;}
  function fmt(value){return value==null?"—":Number(value).toLocaleString("en-MY",{maximumFractionDigits:2});}
  function cleanParty(value){return String(value||"Not recorded").trim()||"Not recorded";}
  function groupParty(value){const text=cleanParty(value);return text.includes(" - ")?text.split(" - ")[0].trim():text;}
  function normalizePartyName(value){
    const text=String(value||"").trim();
    if(!text)return "Not recorded";
    if(/^DIRECT$/i.test(text))return "Direct (no party)";
    if(/^(?:INDEPENDENT|BEBAS)(?:\s*-.*)?$/i.test(text))return "Independent";
    return text;
  }
  function winningPartyName(winner,candidate){
    const label=String(winner||"").trim();
    if(/^INDEPENDENT(?:\s*-|$)|^BEBAS(?:\s*-|$)/i.test(label))return "Independent";
    const parts=label.split(/\s+-\s+/);
    if(parts.length>1)return normalizePartyName(parts.slice(1).join(" - "));
    const candidateParty=normalizePartyName(candidate&&candidate.party);
    const coalitionLabels=["BN","PH","PN","GPS","GRS","PR","SABAH ALLIANCE"];
    if(candidateParty!=="Not recorded"&&!coalitionLabels.includes(candidateParty.toUpperCase()))return candidateParty;
    if(coalitionLabels.includes(label.toUpperCase()))return "Not recorded";
    return normalizePartyName(label);
  }
  function partyTallyValue(row,mode){return mode==="party"?row.winnerParty:(row.group||groupParty(row.winner));}
  function partyDisplay(row){
    const group=row.group||groupParty(row.winner),party=row.winnerParty;
    const same=String(group||"").trim().toUpperCase()===String(party||"").trim().toUpperCase();
    const identityCaption=party==="Independent"||party==="Direct (no party)"?"Winner category: ":"Party: ";
    return '<span class="party-pill">'+esc(group||row.winner||"Not recorded")+'</span>'+
      (party&&party!=="Not recorded"&&!same?'<small class="winner-party-sub">'+identityCaption+esc(party)+'</small>':"");
  }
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
  function normalizeFederalCSV(text,year,kind){
    const matrix=parseCSV(text);if(matrix.length<2)throw new Error("The source file contains no constituency rows.");
    const headers=matrix[0].map(h=>String(h).trim());
    const isState=kind==="state";
    const codeIx=findHeader(headers,isState?["STATE CONSTITUENCY CODE","DUN CONSTITUENCY CODE","UNIQUE CODE"]:["PARLIAMENTARY CONSTITUENCY CODE","FEDERAL LEGISLATIVE CONSTITUENCY CODE","UNIQUE CODE"]);
    const nameIx=findHeader(headers,isState?["STATE CONSTITUENCY NAME","DUN CONSTITUENCY NAME","STATE CONSTITUENCY"]:["PARLIAMENTARY CONSTITUENCY NAME","FEDERAL LEGISLATIVE COUNCIL CONSTITUENCY NAME"]);
    const parentCodeIx=findHeader(headers,["PARLIAMENTARY CONSTITUENCY CODE","PARLIAMENTARY CODE"]);
    const parentNameIx=findHeader(headers,["PARLIAMENTARY CONSTITUENCY NAME","PARLIAMENTARY NAME","PARLIAMENTARY SEAT"]);
    const stateIx=findHeader(headers,["STATE"]),winnerIx=findHeader(headers,["WINNING PARTY"]),majorityIx=findHeader(headers,["WINNING MAJORITY"]);
    const turnoutIx=findHeader(headers,["TURNOUT (%)","TURNOUT"]),electorateIx=findHeader(headers,["TOTAL ELECTORATE"]);
    const validIx=findHeader(headers,["TOTAL VALID VOTES"]),uncontestedIx=findHeader(headers,["UNCONTESTED VICTORY"]);
    const candidateFields=headers.map((h,i)=>({h,i})).filter(x=>!/^(?:WINNING )?CANDIDATE(?: NAME)?$/i.test(x.h)&&/ CANDIDATE(?: NAME)?$/i.test(x.h));
    const normHeader=s=>String(s||"").trim().toUpperCase().replace(/\s+/g," ").replace(/\.$/,"");
    const rows=[];
    for(let r=1;r<matrix.length;r++){
      const raw=matrix[r];if(!raw||!raw.some(v=>String(v).trim()!==""))continue;
      const cell=ix=>ix>=0?String(raw[ix]==null?"":raw[ix]).trim():"";
      const winner=cell(winnerIx),candidates=[];
      for(const f of candidateFields){
        const candidateName=cell(f.i);if(!candidateName)continue;
        const party=f.h.replace(/ CANDIDATE(?: NAME)?$/i,"").replace(/\.$/,"").trim();
        const p=normHeader(party);
        const voteIx=headers.findIndex(h=>{const n=normHeader(h);return n===p+" VOTE"||n===p+" CANDIDATE VOTE";});
        candidates.push({name:candidateName,party:party,votes:num(voteIx>=0?cell(voteIx):null)});
      }
      const winningGroup=groupParty(winner).toUpperCase();
      let winnerCandidate=candidates.find(c=>c.party.toUpperCase()===winningGroup);
      if(!winnerCandidate&&candidates.length){const withVotes=candidates.filter(c=>c.votes!=null).sort((a,b)=>b.votes-a.votes);winnerCandidate=withVotes[0]||candidates[0];}
      const code=cell(codeIx)||"Seat "+r,name=cell(nameIx)||code;
      rows.push({id:code,code:code,name:name,state:cell(stateIx),parentCode:cell(parentCodeIx),parentName:cell(parentNameIx),winner:winner,group:groupParty(winner),winnerCandidate:winnerCandidate?winnerCandidate.name:"",winnerParty:winningPartyName(winner,winnerCandidate),majority:num(cell(majorityIx)),turnout:num(cell(turnoutIx)),electorate:num(cell(electorateIx)),validVotes:num(cell(validIx)),uncontested:/^(Y|YES|TRUE|1)$/i.test(cell(uncontestedIx)),candidates:candidates,year:year});
    }
    return rows;
  }
  function normalizeMapCode(value){
    const raw=String(value||"").trim().toUpperCase().replace(/\s+/g,"");
    const p=raw.match(/^P\.?0*(\d+)$/);
    if(p)return "P."+String(Number(p[1])).padStart(3,"0");
    const n=raw.match(/^N\.?0*(\d+)$/);
    if(n)return "N."+String(Number(n[1])).padStart(2,"0");
    const sabah=raw.match(/^S\.?0*(\d+)$/);
    if(sabah)return "S"+String(Number(sabah[1]));
    return raw;
  }
  function featureProperties(feature){return feature&&feature.properties?feature.properties:{};}
  function featureCode(feature,kind){
    const p=featureProperties(feature);
    if(kind==="federal")return normalizeMapCode(p.code_parlimen||p.parliamentary_code||p.parlimen_code||"");
    return normalizeMapCode(p.code_dun||p.dun_code||"");
  }
  function featureName(feature,kind){
    const p=featureProperties(feature);
    return kind==="federal"?(p.parlimen||p.parliamentary_name||p.name||featureCode(feature,kind)):(p.dun||p.dun_name||p.name||featureCode(feature,kind));
  }
  function featureState(feature){return canonicalState(featureProperties(feature).state||"");}
  function regionForState(value){
    const s=canonicalState(value);
    if(s==="SABAH")return "sabah";
    if(s==="SARAWAK")return "sarawak";
    return "peninsular";
  }
  function boundaryDescriptor(kind,region,electionYear){
    const catalogue=state.boundaries&&state.boundaries.kinds&&state.boundaries.kinds[kind];
    const regional=catalogue&&catalogue[region];
    if(!regional||!regional.years||!regional.years.length)return null;
    const years=regional.years.slice().sort((a,b)=>a-b);
    let vintage=years.filter(y=>y<=Number(electionYear)).pop();
    let proxy=false;
    if(vintage==null){vintage=years[0];proxy=true;}
    const slug=region;
    const type=kind==="parliament"?"parlimen":"dun";
    return {
      kind,region,label:regional.label,year:vintage,proxy,
      url:"https://lake.electiondata.my/maps/delimitations/"+slug+"_"+vintage+"_"+type+".geojson"
    };
  }
  function boundaryLabel(vintage){
    if(!vintage)return "Boundary vintage unavailable";
    return vintage.label+" "+vintage.year+(vintage.proxy?" (nearest available reference)":"");
  }
  function addBaseTiles(map){
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
      maxZoom:18,
      attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
    }).addTo(map);
  }
  function setMapMessage(id,message,isError){
    const el=$(id);if(!el)return;
    el.textContent=message;el.classList.toggle("error",!!isError);
  }
  async function readGeoJSON(url){
    const response=await fetch(url);
    if(!response.ok)throw new Error("Boundary request failed ("+response.status+").");
    const data=await response.json();
    if(!data||!Array.isArray(data.features))throw new Error("Boundary source did not return a GeoJSON FeatureCollection.");
    return data;
  }
  function loadBoundary(url){
    if(!mapState.boundaryCache.has(url)){
      const promise=readGeoJSON(url).catch(error=>{mapState.boundaryCache.delete(url);throw error;});
      mapState.boundaryCache.set(url,promise);
    }
    return mapState.boundaryCache.get(url);
  }
  function federalFeatureCompatible(feature){return !feature._atlasBoundaryProxy;}
  function stateMapCompatible(year){return !!mapState.stateVintage&&!mapState.stateVintage.proxy;}
  function federalMapCompatible(){return mapState.federalVintages.some(v=>!v.proxy);}
  function federalFeatureRow(feature){
    if(!federalFeatureCompatible(feature))return null;
    const code=featureCode(feature,"federal");
    return code?state.rows.find(row=>normalizeMapCode(row.code)===code)||null:null;
  }
  function stateFeatureRow(feature){
    if(!stateMapCompatible(state.stateSelectedYear)||feature._atlasBoundaryProxy)return null;
    const code=featureCode(feature,"state");
    return code?state.stateRows.find(row=>normalizeMapCode(row.code)===code)||null:null;
  }
  function federalFeatureStyle(feature){
    const row=federalFeatureRow(feature);
    return {
      color:"#d6e2ee",weight:0.9,opacity:0.95,
      fillColor:row&&(state.federalTallyMode!=="party"?(row.group||row.winner):row.winnerParty)?partyColour(state.federalTallyMode==="party"?row.winnerParty:(row.group||row.winner)):"#71869a",
      fillOpacity:row&&(state.federalTallyMode!=="party"?(row.group||row.winner):row.winnerParty)?0.82:(feature._atlasBoundaryProxy?0.3:0.2)
    };
  }
  function stateFeatureStyle(feature){
    const row=stateFeatureRow(feature);
    return {
      color:"#d6e2ee",weight:1,opacity:0.96,
      fillColor:row&&(state.stateTallyMode!=="party"?(row.group||row.winner):row.winnerParty)?partyColour(state.stateTallyMode==="party"?row.winnerParty:(row.group||row.winner)):"#71869a",
      fillOpacity:row&&(state.stateTallyMode!=="party"?(row.group||row.winner):row.winnerParty)?0.86:(feature._atlasBoundaryProxy?0.3:0.2)
    };
  }
  function federalTooltip(feature){
    const p=featureProperties(feature),row=federalFeatureRow(feature);
    const name=featureName(feature,"federal"),code=featureCode(feature,"federal");
    const parts=["<b>"+esc(name)+"</b>","<span>"+esc(code)+" · "+esc(p.state||"Malaysia")+"</span>"];
    if(feature._atlasBoundaryProxy)parts.push("<span>Nearest available historical geography reference; no result has been projected onto it</span>");
    else if(row)parts.push("<span>Coalition: "+esc(row.group||row.winner||"Not recorded")+" · "+(row.winnerParty==="Independent"||row.winnerParty==="Direct (no party)"?"Winner category: ":"Party: ")+esc(row.winnerParty||"Not recorded")+"</span>");
    else parts.push("<span>No direct constituency-code match in the selected election file</span>");
    return parts.join("<br>");
  }
  function stateTooltip(feature){
    const p=featureProperties(feature),row=stateFeatureRow(feature);
    const name=featureName(feature,"state"),code=featureCode(feature,"state");
    const parts=["<b>"+esc(name)+"</b>","<span>"+esc(code)+" · "+esc(p.state||"")+"</span>"];
    if(feature._atlasBoundaryProxy)parts.push("<span>Nearest available DUN boundary reference; this pre-1958 constituency geography is approximate</span>");
    else if(row)parts.push("<span>Coalition: "+esc(row.group||row.winner||"Not recorded")+" · "+(row.winnerParty==="Independent"||row.winnerParty==="Direct (no party)"?"Winner category: ":"Party: ")+esc(row.winnerParty||"Not recorded")+"</span>");
    else parts.push("<span>No direct constituency-code match in the selected election file</span>");
    return parts.join("<br>");
  }
  function updateFederalMap(){
    if(!mapState.federalFeatures.length)return;
    mapState.federalFeatures.forEach(entry=>{
      entry.layer.setStyle(federalFeatureStyle(entry.feature));
      if(entry.layer.setTooltipContent)entry.layer.setTooltipContent(federalTooltip(entry.feature));
    });
    const labels=mapState.federalVintages.map(boundaryLabel);
    const matched=mapState.federalFeatures.filter(entry=>federalFeatureRow(entry.feature)).length;
    const proxyCount=mapState.federalFeatures.filter(entry=>entry.feature._atlasBoundaryProxy).length;
    setMapMessage("federalMapNote",
      "Election "+state.year+" · "+labels.join(" · ")+". "+matched+" polygons have direct result-code matches"+
      (proxyCount?"; "+proxyCount+" use a nearest-vintage reference only.":"; unmatched seats stay neutral."));
    const badge=$("federalBoundaryBadge");
    if(badge)badge.textContent=mapState.federalVintages.map(v=>v.region==="peninsular"?"P"+v.year:v.region==="sabah"?"SB"+v.year:"SR"+v.year).join(" / ")||"No boundary";
    renderMapLegend("federalMapLegend",state.rows,matched>0,state.federalTallyMode);
  }
  function updateStateMap(){
    if(!mapState.stateFeatures.length)return;
    mapState.stateFeatures.forEach(entry=>{
      entry.layer.setStyle(stateFeatureStyle(entry.feature));
      if(entry.layer.setTooltipContent)entry.layer.setTooltipContent(stateTooltip(entry.feature));
    });
    const vintage=mapState.stateVintage;
    const matched=mapState.stateFeatures.filter(entry=>stateFeatureRow(entry.feature)).length;
    if(vintage&&vintage.proxy){
      setMapMessage("stateMapNote","Election "+state.stateSelectedYear+" · "+boundaryLabel(vintage)+". This is the closest digitised boundary reference for pre-1958 contests; results remain in the table and are not projected onto these polygons.");
    }else{
      setMapMessage("stateMapNote","Election "+state.stateSelectedYear+" · "+boundaryLabel(vintage)+". "+matched+" polygons have direct DUN-code matches; unmatched constituencies remain neutral.");
    }
    const badge=$("stateBoundaryBadge");
    if(badge)badge.textContent=vintage?(vintage.proxy?"Approx. "+vintage.year:"Boundary "+vintage.year):"Boundary unavailable";
    renderMapLegend("stateMapLegend",state.stateRows,!!(vintage&&!vintage.proxy&&matched>0),state.stateTallyMode);
  }
  function focusFederalFeature(code){
    if(!mapState.federalMap)return;
    const normalized=normalizeMapCode(code);
    const entry=mapState.federalFeatures.find(item=>featureCode(item.feature,"federal")===normalized);
    if(entry&&entry.layer.getBounds)mapState.federalMap.fitBounds(entry.layer.getBounds(),{padding:[28,28],maxZoom:10});
  }
  function focusStateFeature(code){
    if(!mapState.stateMap)return;
    const normalized=normalizeMapCode(code);
    const entry=mapState.stateFeatures.find(item=>featureCode(item.feature,"state")===normalized);
    if(entry&&entry.layer.getBounds)mapState.stateMap.fitBounds(entry.layer.getBounds(),{padding:[28,28],maxZoom:12});
  }
  function selectFederalMapRow(row){
    if(!row)return;
    state.selectedCode=row.code;renderRows();renderDetail();focusFederalFeature(row.code);
  }
  function selectStateMapRow(row){
    if(!row)return;
    state.stateSelectedCode=row.code;renderStateRows();renderStateDetail();focusStateFeature(row.code);
  }
  async function renderFederalMap(token){
    if(!window.L||!mapState.federalMap)return;
    if(mapState.federalLayers.length)mapState.federalLayers.forEach(layer=>mapState.federalMap.removeLayer(layer));
    mapState.federalLayers=[];mapState.federalFeatures=[];mapState.federalVintages=[];
    const regions=[...new Set(state.rows.map(row=>regionForState(row.state)))];
    if(!regions.length)regions.push("peninsular");
    const sources=regions.map(region=>boundaryDescriptor("parliament",region,state.year)).filter(Boolean);
    const failures=[];
    for(const source of sources){
      try{
        const data=await loadBoundary(source.url);
        if(token!==state.federalLoadToken)return;
        data.features.forEach(feature=>{feature._atlasBoundaryProxy=source.proxy;feature._atlasBoundaryYear=source.year;});
        const layer=L.geoJSON(data,{
          style:federalFeatureStyle,
          onEachFeature:(feature,featureLayer)=>{
            mapState.federalFeatures.push({feature,layer:featureLayer,region:source.region});
            featureLayer.bindTooltip(federalTooltip(feature),{sticky:true,direction:"auto",opacity:0.98});
            featureLayer.on("mouseover",()=>featureLayer.setStyle({weight:2,color:"#ffffff",fillOpacity:0.96}));
            featureLayer.on("mouseout",()=>featureLayer.setStyle(federalFeatureStyle(feature)));
            featureLayer.on("click",event=>{
              const row=federalFeatureRow(feature);
              if(row)selectFederalMapRow(row);
              else{
                const message=feature._atlasBoundaryProxy?"This is a reference-only boundary because an earlier digital delimitation is not available.": "No direct source-seat code match; consult the original constituency table.";
                featureLayer.bindPopup("<b>"+esc(featureName(feature,"federal"))+"</b><br>"+message).openPopup(event.latlng);
              }
            });
          }
        }).addTo(mapState.federalMap);
        mapState.federalLayers.push(layer);mapState.federalVintages.push(source);
      }catch(error){failures.push(source.label+" "+source.year+": "+error.message);}
    }
    if(token!==state.federalLoadToken)return;
    if(mapState.federalFeatures.length){
      const group=L.featureGroup(mapState.federalLayers);
      if(group.getBounds().isValid())mapState.federalMap.fitBounds(group.getBounds(),{padding:[18,18]});
      updateFederalMap();
      if(failures.length)setMapMessage("federalMapNote",$("federalMapNote").textContent+" Boundary load warning: "+failures.join(" | "),true);
    }else{
      setMapMessage("federalMapNote","Historical boundary layers could not be loaded. "+failures.join(" | "),true);
    }
    setTimeout(()=>mapState.federalMap.invalidateSize(),80);
  }
  async function renderStateMap(cfg,dataset,token){
    if(!window.L)return;
    if(!mapState.stateMap){
      mapState.stateMap=L.map("stateMap",{preferCanvas:true,scrollWheelZoom:true}).setView([4.2,102.2],7);
      addBaseTiles(mapState.stateMap);
    }
    const source=boundaryDescriptor("dun",regionForState(cfg.name),dataset.year);
    if(!source){setMapMessage("stateMapNote","No published DUN boundary vintage is recorded for this election.",true);return;}
    try{
      const data=await loadBoundary(source.url);
      if(token!==state.stateLoadToken)return;
      data.features.forEach(feature=>{feature._atlasBoundaryProxy=source.proxy;feature._atlasBoundaryYear=source.year;});
      if(mapState.stateLayer){mapState.stateMap.removeLayer(mapState.stateLayer);mapState.stateLayer=null;}
      mapState.stateFeatures=[];mapState.currentState=cfg.name;mapState.stateVintage=source;
      $("stateMapTitle").textContent=cfg.name+" DUN constituency map";
      const target=canonicalState(cfg.name);
      mapState.stateLayer=L.geoJSON(data,{
        filter:feature=>featureState(feature)===target,
        style:stateFeatureStyle,
        onEachFeature:(feature,layer)=>{
          mapState.stateFeatures.push({feature,layer});
          layer.bindTooltip(stateTooltip(feature),{sticky:true,direction:"auto",opacity:0.98});
          layer.on("mouseover",()=>layer.setStyle({weight:2,color:"#ffffff",fillOpacity:0.97}));
          layer.on("mouseout",()=>layer.setStyle(stateFeatureStyle(feature)));
          layer.on("click",event=>{
            const row=stateFeatureRow(feature);
            if(row)selectStateMapRow(row);
            else{
              const message=source.proxy?"Approximate boundary reference only; the earliest published digitised layer is 1958.":"No direct DUN-code match. The original source-seat result remains available in the table.";
              layer.bindPopup("<b>"+esc(featureName(feature,"state"))+"</b><br>"+message).openPopup(event.latlng);
            }
          });
        }
      }).addTo(mapState.stateMap);
      const bounds=mapState.stateLayer.getBounds();
      if(bounds.isValid())mapState.stateMap.fitBounds(bounds,{padding:[22,22]});
      updateStateMap();
      setTimeout(()=>mapState.stateMap.invalidateSize(),100);
    }catch(error){
      if(token===state.stateLoadToken)setMapMessage("stateMapNote","Could not load "+source.label+" "+source.year+" DUN boundaries: "+error.message,true);
    }
  }
  function initMaps(){
    if(!window.L){
      setMapMessage("federalMapNote","Leaflet could not load. Check the map library connection.",true);
      setMapMessage("stateMapNote","Leaflet could not load. Check the map library connection.",true);
      return;
    }
    if(!mapState.federalMap){
      mapState.federalMap=L.map("federalMap",{preferCanvas:true,scrollWheelZoom:true}).setView([4.1,109.2],5);
      addBaseTiles(mapState.federalMap);
    }
    const federalReset=$("federalResetMap");
    if(federalReset)federalReset.addEventListener("click",()=>mapState.federalMap.fitBounds(L.latLngBounds([[0.7,99.5],[7.5,119.8]]),{padding:[15,15]}));
    const stateReset=$("stateResetMap");
    if(stateReset)stateReset.addEventListener("click",()=>{if(mapState.stateLayer&&mapState.stateLayer.getBounds().isValid())mapState.stateMap.fitBounds(mapState.stateLayer.getBounds(),{padding:[22,22]});});
  }
  function renderMapLegend(id,rows,showResults,mode){
    const el=$(id);if(!el)return;
    if(!showResults){
      el.innerHTML='<span class="legend-muted">Neutral grey-blue = unmatched or approximate boundary; historical results are never projected onto a different vintage.</span>';
      return;
    }
    const counts={};
    rows.forEach(row=>{const label=partyTallyValue(row,mode);if(label&&label!=="Not recorded")counts[label]=(counts[label]||0)+1;});
    const entries=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,14);
    if(!entries.length){
      el.innerHTML='<span class="legend-muted">Individual party identity is not recorded for the matched source seats; polygons remain neutral in party view.</span>';
      return;
    }
    el.innerHTML=entries.map(([party,count])=>'<span class="legend-item"><i class="legend-swatch" style="background:'+partyColour(party)+'"></i>'+esc(party)+' <b>'+count+'</b></span>').join("")+
      '<span class="legend-muted">Colour indicates '+(mode==="party"?"individual party / winner category":"coalition")+'; unmatched polygons remain neutral.</span>';
  }

  function populateSelects(){
    $("federalYear").innerHTML=state.federal.map(e=>'<option value="'+e.year+'">'+esc(e.label)+'</option>').join("");
    $("federalYear").value=String(state.year);
    $("stateSelect").innerHTML=STATES.map(s=>'<option value="'+esc(s)+'">'+esc(s)+'</option>').join("");
  }
  function setMode(mode){
    state.mode=mode;$("federalPanel").classList.toggle("hidden",mode!=="federal");$("statePanel").classList.toggle("hidden",mode!=="state");
    $("federalMode").classList.toggle("active",mode==="federal");$("stateMode").classList.toggle("active",mode==="state");if(mode==="state")renderState();setTimeout(()=>{if(mode==="federal"&&mapState.federalMap)mapState.federalMap.invalidateSize();if(mode==="state"&&mapState.stateMap)mapState.stateMap.invalidateSize();},100);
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
    $("federalRows").innerHTML=visible.length?visible.map(r=>'<tr class="'+(r.code===state.selectedCode?"selected":"")+'" data-code="'+esc(r.code)+'"><td><span class="seat-code">'+esc(r.code)+'</span><span class="seat-name">'+esc(r.name)+'</span></td><td class="muted-cell">'+esc(r.state||"—")+'</td><td>'+partyDisplay(r)+'</td><td>'+esc(r.winnerCandidate||"—")+'</td><td class="numeric">'+esc(fmt(r.majority))+'</td><td class="numeric">'+(r.turnout==null?"—":esc(r.turnout.toFixed(2)+"%"))+'</td></tr>').join(""):'<tr><td colspan="6" class="empty-cell">No constituencies match your search.</td></tr>';
    $("federalFootnote").textContent="Showing "+visible.length+" of "+filtered.length+" matching source-seat records. Historical results retain their original election-year constituency identifiers.";
    $("federalRows").querySelectorAll("tr[data-code]").forEach(tr=>tr.addEventListener("click",()=>{state.selectedCode=tr.dataset.code;renderRows();renderDetail();focusFederalFeature(state.selectedCode);}));
  }
  function renderDetail(){
    const row=state.rows.find(r=>r.code===state.selectedCode);
    if(!row){$("federalDetail").innerHTML='<p class="muted">Choose a constituency row to inspect its candidates.</p>';return;}
    const candidates=row.candidates.slice().sort((a,b)=>(b.votes||-1)-(a.votes||-1));
    $("federalDetail").innerHTML='<div class="detail-title">'+esc(row.name)+'</div><div class="detail-sub">'+esc(row.code)+' · '+esc(row.state||"State not recorded")+'</div>'+partyDisplay(row)+(row.winnerParty?'<div class="detail-sub">'+(row.winnerParty==="Independent"||row.winnerParty==="Direct (no party)"?"Winner category: ":"Individual winning party: ")+ ''+esc(row.winnerParty)+'</div>':"")+
      '<div class="detail-stats"><div class="detail-stat"><b>'+esc(fmt(row.majority))+'</b><small>Winning majority</small></div><div class="detail-stat"><b>'+(row.turnout==null?"—":esc(row.turnout.toFixed(2)+"%"))+'</b><small>Turnout</small></div><div class="detail-stat"><b>'+esc(fmt(row.electorate))+'</b><small>Electorate</small></div><div class="detail-stat"><b>'+esc(fmt(row.validVotes))+'</b><small>Valid votes</small></div></div>'+
      (row.uncontested?'<p class="muted">Source marks this constituency as uncontested.</p>':"")+'<div class="candidate-list"><div class="eyebrow">Candidates recorded in source</div>'+
      (candidates.length?candidates.map(c=>'<div class="candidate-row"><span class="candidate-mark" style="background:'+partyColour(normalizePartyName(c.party))+'"></span><div><div class="candidate-name">'+esc(c.name)+'</div><div class="candidate-party">'+esc(normalizePartyName(c.party))+(c.coalition&&String(c.coalition).toUpperCase()!==String(c.party||"").toUpperCase()?" · "+esc(c.coalition):"")+'</div></div><div class="candidate-votes">'+esc(fmt(c.votes))+'</div></div>').join(""):'<p class="muted">Candidate-level rows are not available in this file format.</p>')+'</div>';
  }

  async function loadFederal(year){
    const token=++state.federalLoadToken;
    const election=state.federal.find(e=>String(e.year)===String(year));if(!election)return;state.year=Number(year);state.selectedCode=null;
    $("federalStatus").classList.remove("error");$("federalStatus").textContent="Loading "+election.label+" source data…";$("federalRows").innerHTML='<tr><td colspan="6" class="empty-cell">Loading source file…</td></tr>';
    try{
      const response=await fetch("./data/federal/source/"+year+".csv");if(!response.ok)throw new Error("Source CSV request returned HTTP "+response.status+".");
      const csv=await response.text();if(token!==state.federalLoadToken)return;
      state.rows=normalizeFederalCSV(csv,Number(year));renderStats(state.rows,election);renderPartyChart(state.rows);renderRows();renderDetail();await renderFederalMap(token);
      $("federalStatus").textContent="Loaded "+state.rows.length+" constituency records · source import, validation in progress.";
    }catch(error){if(token!==state.federalLoadToken)return;$("federalStatus").textContent="Could not load this election: "+error.message;$("federalStatus").classList.add("error");$("federalRows").innerHTML='<tr><td colspan="6" class="empty-cell">The source file could not be loaded.</td></tr>';}
  }
  function canonicalState(value){
    const s=String(value||"").trim().toUpperCase().replace(/\s+/g," ");
    const aliases={"JOHORE":"JOHOR","PENANG":"PULAU PINANG","PENANG (SETTLEMENT OF)":"PULAU PINANG","PULAU PINANG (SETTLEMENT OF)":"PULAU PINANG","TRENGGANU":"TERENGGANU","NEGRI SEMBILAN":"NEGERI SEMBILAN","MALACCA":"MELAKA","MALACCA (SETTLEMENT OF MALACCA)":"MELAKA"};
    return aliases[s]||s;
  }
  function renderStateStats(rows,dataset){
    const seats=rows.length,parties=new Set(rows.map(r=>r.winnerParty).filter(p=>p&&p!=="Not recorded"&&p!=="Independent"&&p!=="Direct (no party)")).size;
    const valid=rows.reduce((s,r)=>s+(r.validVotes||0),0),candidates=rows.reduce((s,r)=>s+r.candidates.length,0);
    const turns=rows.filter(r=>r.turnout!=null),avg=turns.length?turns.reduce((s,r)=>s+r.turnout,0)/turns.length:null;
    const cards=[["DUN seats in source",fmt(seats)],["Distinct winning parties",fmt(parties)],["Valid votes recorded",fmt(valid||null)],["Candidate entries",fmt(candidates)],["Mean turnout",avg==null?"—":avg.toFixed(2)+"%"]];
    $("stateStats").innerHTML=cards.map(c=>'<div class="stat-card"><b>'+esc(c[1])+'</b><span>'+esc(c[0])+'</span></div>').join("");
    $("stateTableSubtitle").textContent=dataset.label+" · "+seats+" source DUN constituencies";
  }
  function renderStatePartyChart(rows,mode=state.stateTallyMode){renderTallyChart("statePartyChart","stateTallyNote",rows,mode);}

  function renderStateRows(){
    const query=$("stateSearch").value.trim().toLowerCase();
    const filtered=state.stateRows.filter(r=>[r.code,r.name,r.parentCode,r.parentName,r.state,r.winner,r.group,r.winnerParty,r.winnerCandidate].concat(r.candidates.map(c=>c.name+" "+c.party)).join(" ").toLowerCase().includes(query));
    const visible=filtered.slice(0,500);
    $("stateRows").innerHTML=visible.length?visible.map(r=>'<tr class="'+(r.code===state.stateSelectedCode?"selected":"")+'" data-code="'+esc(r.code)+'"><td><span class="seat-code">'+esc(r.code)+'</span><span class="seat-name">'+esc(r.name)+'</span></td><td class="muted-cell">'+esc(r.parentCode?(r.parentCode+" "+r.parentName):"—")+'</td><td>'+partyDisplay(r)+'</td><td>'+esc(r.winnerCandidate||"—")+'</td><td class="numeric">'+esc(fmt(r.majority))+'</td><td class="numeric">'+(r.turnout==null?"—":esc(r.turnout.toFixed(2)+"%"))+'</td></tr>').join(""):'<tr><td colspan="6" class="empty-cell">No DUN results are recorded for this state and election in the selected source file.</td></tr>';
    $("stateFootnote").textContent="Showing "+visible.length+" of "+filtered.length+" matching original source-seat records. These are not reconstructed on present-day boundaries.";
    $("stateRows").querySelectorAll("tr[data-code]").forEach(tr=>tr.addEventListener("click",()=>{state.stateSelectedCode=tr.dataset.code;renderStateRows();renderStateDetail();focusStateFeature(state.stateSelectedCode);}));
  }
  function renderStateDetail(){
    const row=state.stateRows.find(r=>r.code===state.stateSelectedCode);
    if(!row){$("stateDetail").innerHTML='<p class="muted">Choose a DUN row to inspect its candidates.</p>';return;}
    const candidates=row.candidates.slice().sort((a,b)=>(b.votes||-1)-(a.votes||-1));
    $("stateDetail").innerHTML='<div class="detail-title">'+esc(row.name)+'</div><div class="detail-sub">'+esc(row.code)+' · '+esc(row.state||"State not recorded")+'</div>'+partyDisplay(row)+(row.winnerParty?'<div class="detail-sub">'+(row.winnerParty==="Independent"||row.winnerParty==="Direct (no party)"?"Winner category: ":"Individual winning party: ")+ ''+esc(row.winnerParty)+'</div>':"")+
      '<div class="detail-stats"><div class="detail-stat"><b>'+esc(fmt(row.majority))+'</b><small>Winning majority</small></div><div class="detail-stat"><b>'+(row.turnout==null?"—":esc(row.turnout.toFixed(2)+"%"))+'</b><small>Turnout</small></div><div class="detail-stat"><b>'+esc(fmt(row.electorate))+'</b><small>Electorate</small></div><div class="detail-stat"><b>'+esc(fmt(row.validVotes))+'</b><small>Valid votes</small></div></div>'+
      (row.uncontested?'<p class="muted">Source marks this constituency as uncontested.</p>':"")+
      '<div class="candidate-list"><div class="eyebrow">Candidates recorded in source</div>'+
      (candidates.length?candidates.map(c=>'<div class="candidate-row"><span class="candidate-mark" style="background:'+partyColour(normalizePartyName(c.party))+'"></span><div><div class="candidate-name">'+esc(c.name)+'</div><div class="candidate-party">'+esc(normalizePartyName(c.party))+(c.coalition&&String(c.coalition).toUpperCase()!==String(c.party||"").toUpperCase()?" · "+esc(c.coalition):"")+'</div></div><div class="candidate-votes">'+esc(fmt(c.votes))+'</div></div>').join(""):'<p class="muted">Candidate-level rows are not available in this file format.</p>')+'</div>';
  }

  async function loadStateResults(key,cfg){
    const token=++state.stateLoadToken;
    const dataset=cfg.datasets.find(d=>d.key===key);if(!dataset)return;
    state.stateSelectedYear=key;state.stateSelectedCode=null;state.stateRows=[];
    $("stateStatus").classList.remove("error");$("stateStatus").textContent="Loading "+dataset.label+" source data…";
    $("stateRows").innerHTML='<tr><td colspan="6" class="empty-cell">Loading source file…</td></tr>';
    try{
      const response=await fetch("./data/states/"+dataset.file);if(!response.ok)throw new Error("State source request returned HTTP "+response.status+".");
      let parsed;
      if(dataset.format==="json"){
        const document=await response.json();if(token!==state.stateLoadToken)return;
        parsed=Array.isArray(document.elections&&document.elections[String(dataset.year)])?document.elections[String(dataset.year)]:[];
      }else{
        const csv=await response.text();if(token!==state.stateLoadToken)return;
        parsed=normalizeFederalCSV(csv,dataset.year,"state");
      }

      const wanted=canonicalState(cfg.name);
      state.stateRows=parsed.filter(r=>canonicalState(r.state)===wanted);
      renderStateStats(state.stateRows,dataset);renderStatePartyChart(state.stateRows);renderStateRows();renderStateDetail();renderStateMap(cfg,dataset,token);
      $("stateStatus").textContent="Loaded "+state.stateRows.length+" original DUN-seat records for "+cfg.name+" · "+dataset.label+". Candidate parties are counted separately from coalition labels.";
    }catch(error){
      if(token!==state.stateLoadToken)return;
      $("stateStatus").textContent="Could not load this state election: "+error.message;$("stateStatus").classList.add("error");
      $("stateRows").innerHTML='<tr><td colspan="6" class="empty-cell">The state source file could not be loaded.</td></tr>';
    }
  }
  function renderState(){
    state.stateLoadToken++;
    const selected=$("stateSelect").value,cfg=state.stateManifest.find(s=>s.name===selected);if(!cfg)return;
    const detailLink=cfg.detailAtlasUrl?'<a class="state-detail-link" href="'+esc(cfg.detailAtlasUrl)+'" target="_blank" rel="noopener">'+esc(cfg.detailAtlasLabel||"Open detailed historical research")+' ↗</a>':"";
    $("stateSummary").innerHTML='<div class="state-summary-card"><div class="state-symbol">MY</div><div><strong>'+esc(cfg.name)+' · Dewan Undangan Negeri</strong><span>'+esc(cfg.summary||"Explore state election data and original constituency results.")+'</span>'+detailLink+'</div></div>';
    const pending=$("statePending"),results=$("stateResultsWrap"),yearWrap=$("stateYearWrap");
    pending.classList.add("hidden");results.classList.add("hidden");
    if(cfg.status==="results"&&Array.isArray(cfg.datasets)&&cfg.datasets.length){
      yearWrap.classList.remove("hidden");results.classList.remove("hidden");
      $("stateYear").innerHTML=cfg.datasets.map(d=>'<option value="'+esc(d.key)+'">'+esc(d.label)+'</option>').join("");
      const preferred=cfg.datasets.find(d=>d.year===2026)||cfg.datasets.find(d=>d.year===2023)||cfg.datasets[cfg.datasets.length-1];
      $("stateYear").value=preferred.key;loadStateResults(preferred.key,cfg);
    }else{
      yearWrap.classList.add("hidden");pending.classList.remove("hidden");
      pending.innerHTML='<span class="pending-tag">Data integration pending</span><h3>'+esc(cfg.name)+' data is not yet available in the shared explorer</h3><p>Its results, constituency history and source files have not yet been integrated. No results are fabricated or estimated.</p>';
    }
  }
  async function init(){
    try{
      const responses=await Promise.all([fetch("./data/federal/elections.json"),fetch("./data/states/manifest.json"),fetch("./data/boundaries/catalogue.json")]);
      if(!responses[0].ok||!responses[1].ok||!responses[2].ok)throw new Error("Could not load the project data manifests.");
      state.federal=await responses[0].json();state.stateManifest=await responses[1].json();state.boundaries=await responses[2].json();populateSelects();
      $("federalMode").addEventListener("click",()=>setMode("federal"));$("stateMode").addEventListener("click",()=>setMode("state"));
      document.querySelectorAll(".tally-button").forEach(button=>button.addEventListener("click",()=>{
        const scope=button.dataset.scope,mode=button.dataset.tally;
        if(scope==="federal"){
          state.federalTallyMode=mode;
          document.querySelectorAll('.tally-button[data-scope="federal"]').forEach(b=>b.classList.toggle("active",b===button));
          renderPartyChart(state.rows,mode);updateFederalMap();
        }else if(scope==="state"){
          state.stateTallyMode=mode;
          document.querySelectorAll('.tally-button[data-scope="state"]').forEach(b=>b.classList.toggle("active",b===button));
          renderStatePartyChart(state.stateRows,mode);updateStateMap();
        }
      }));
      $("federalYear").addEventListener("change",e=>loadFederal(e.target.value));$("federalSearch").addEventListener("input",renderRows);$("stateSelect").addEventListener("change",renderState);$("stateYear").addEventListener("change",e=>{const cfg=state.stateManifest.find(s=>s.name===$("stateSelect").value);if(cfg)loadStateResults(e.target.value,cfg);});$("stateSearch").addEventListener("input",renderStateRows);
      initMaps();await loadFederal(state.year);
    }catch(error){$("federalStatus").textContent="The atlas could not initialise: "+error.message;$("federalStatus").classList.add("error");}
  }
  init();
})();