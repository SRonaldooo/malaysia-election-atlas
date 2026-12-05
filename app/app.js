"use strict";
(function(){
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
  function esc(value){return String(value==null?"":value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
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
  function fmt(value){return value==null?"—":Number(value).toLocaleString("en-MY",{maximumFractionDigits:2});}
  function auditMessages(row){
    const flags=Array.isArray(row&&row.auditFlags)?row.auditFlags:[];
    return flags.map(flag=>{
      if(flag.type==="candidate_votes_do_not_sum_to_valid_votes"){
        return "Candidate votes total "+fmt(flag.candidateVotesTotal)+"; the source records "+fmt(flag.sourceValidVotes)+" valid votes (difference "+fmt(flag.difference)+").";
      }
      if(flag.type==="recorded_majority_differs_from_candidate_votes"){
        return "Candidate votes imply a majority of "+fmt(flag.calculatedMajority)+"; the source records "+fmt(flag.sourceMajority)+" (difference "+fmt(flag.difference)+").";
      }
      if(flag.type==="duplicate_constituency_code")return "This source contains a duplicate constituency code.";
      if(flag.type==="missing_constituency_code")return "The source row has no constituency code.";
      return "A source-data audit flag is attached to this constituency.";
    });
  }
  function auditBadge(row){
    const messages=auditMessages(row);
    if(!messages.length)return "";
    return '<span class="audit-badge" role="img" aria-label="Source-data audit flag" title="'+esc(messages.join(" "))+'">!</span>';
  }
  function auditPanel(row){
    const messages=auditMessages(row);
    if(!messages.length)return "";
    return '<aside class="audit-panel" role="note"><strong>Source-data audit</strong><ul>'+
      messages.map(message=>'<li>'+esc(message)+'</li>').join("")+
      '</ul><p>These values are shown as supplied by the source. The Atlas does not silently correct arithmetic discrepancies; consult the cited source before drawing conclusions.</p></aside>';
  }
  function correctionBadge(row){
    const notes=Array.isArray(row&&row.correctionNotes)?row.correctionNotes:[];
    if(!notes.length)return "";
    return '<span class="correction-badge" role="img" aria-label="Documented source correction" title="'+esc(notes.map(note=>note.description||"Documented correction").join(" "))+'">C</span>';
  }
  function correctionPanel(row){
    const notes=Array.isArray(row&&row.correctionNotes)?row.correctionNotes:[];
    if(!notes.length)return "";
    return '<aside class="correction-panel" role="note"><strong>Documented source correction</strong>'+
      notes.map(note=>'<p>'+esc(note.description||"A documented correction has been applied.")+'</p>'+
        (Array.isArray(note.sources)&&note.sources.length
          ?'<ul>'+note.sources.map(source=>'<li><a href="'+esc(source.url)+'" target="_blank" rel="noopener">'+esc(source.label||source.url)+'</a></li>').join("")+'</ul>'
          :"")
      ).join("")+
      '<p>Original source files are preserved. This correction is applied as a separate, value-guarded build-time overlay.</p></aside>';
  }
  function candidateVoteShare(candidate,row){
    if(!candidate||candidate.votes==null||!row||row.validVotes==null)return null;
    const votes=Number(candidate.votes),validVotes=Number(row.validVotes);
    if(!Number.isFinite(votes)||!Number.isFinite(validVotes)||votes<0||validVotes<=0)return null;
    return votes/validVotes*100;
  }
  function formatShare(value){return value==null?"—":value.toFixed(2)+"%";}
  function winnerVoteShare(row){
    if(!row||!Array.isArray(row.candidates))return null;
    const winnerName=String(row.winnerCandidate||"").trim().replace(/\s+/g," ").toUpperCase();
    if(!winnerName)return null;
    const matches=row.candidates.filter(candidate=>String(candidate.name||"").trim().replace(/\s+/g," ").toUpperCase()===winnerName);
    return matches.length===1?candidateVoteShare(matches[0],row):null;
  }
  function renderCandidateRows(row,candidates){
    return candidates.map(candidate=>{
      const share=candidateVoteShare(candidate,row);
      const barWidth=share==null?0:Math.max(0,Math.min(100,share));
      return '<div class="candidate-row"><span class="candidate-mark" style="background:'+partyColour(normalizePartyName(candidate.party))+'"></span><div class="candidate-identity"><div class="candidate-name">'+esc(candidate.name)+'</div><div class="candidate-party">'+esc(normalizePartyName(candidate.party))+(candidate.coalition&&String(candidate.coalition).toUpperCase()!==String(candidate.party||"").toUpperCase()?" · "+esc(candidate.coalition):"")+'</div>'+(share==null?"":'<div class="candidate-share-track" aria-hidden="true"><div class="candidate-share-fill" style="width:'+barWidth.toFixed(2)+'%"></div></div>')+'</div><div class="candidate-result"><span class="candidate-votes">'+esc(fmt(candidate.votes))+'</span><span class="candidate-share">Vote share: '+esc(formatShare(share))+'</span></div></div>';
    }).join("");
  }
  function cleanParty(value){return String(value||"Not recorded").trim()||"Not recorded";}
  function groupParty(value){const text=cleanParty(value);return text.includes(" - ")?text.split(" - ")[0].trim():text;}
  function normalizePartyName(value){
    const text=String(value||"").trim();
    if(!text)return "Not recorded";
    if(/^DIRECT$/i.test(text))return "Direct (no party)";
    if(/^(?:INDEPENDENT|BEBAS)(?:\s*-.*)?$/i.test(text))return "Independent";
    return text;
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
      url:boundaryAssetUrl(slug,vintage,type)
    };
  }
  function boundaryAssetUrl(region,vintage,type){
    const key=region+"_"+vintage+"_"+type+".topojson";
    const asset=state.boundaryAssets&&state.boundaryAssets.assets&&state.boundaryAssets.assets[key];
    return asset&&asset.file?"./data/boundaries/assets/"+asset.file:null;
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
    const payload=await response.json();
    const data=payload&&payload.type==="Topology"
      ?(window.AtlasTopoJSON&&window.AtlasTopoJSON.featureCollection(payload))
      :payload;
    if(!data||data.type!=="FeatureCollection"||!Array.isArray(data.features))
      throw new Error("The local boundary asset is not a valid TopoJSON or GeoJSON feature collection.");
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
  function normalizeMapName(value){
    return String(value||"").trim().toUpperCase()
      .replace(/[^\p{L}\p{N}]+/gu," ")
      .replace(/\s+/g," ").trim();
  }
  function bareMapSeatName(value){
    return String(value||"").replace(/^[A-Z][.]?[ ]*[0-9]+[ ]*/i,"").trim();
  }
  function federalFeatureMatch(feature){
    if(!federalFeatureCompatible(feature))return null;
    const code=featureCode(feature,"federal");
    const codeMatch=code?state.rows.find(row=>normalizeMapCode(row.code)===code):null;
    if(codeMatch)return {row:codeMatch,method:"code"};

    // The 1955 Federal Legislative Council source uses legacy "NO. x" seat
    // identifiers, while the matching 1954 boundary layer uses P.xxx codes.
    // Its 52 seat names match the boundary names one-to-one, so permit only
    // an exact, unique name match for this election (never fuzzy matching).
    if(Number(state.year)!==1955)return null;
    const properties=featureProperties(feature);
    const boundaryName=bareMapSeatName(properties.parlimen||properties.parliamentary_name||properties.name||"");
    const key=normalizeMapName(boundaryName);
    if(!key)return null;
    const matches=state.rows.filter(row=>normalizeMapName(row.name)===key);
    return matches.length===1?{row:matches[0],method:"exact-name"}:null;
  }
  function stateFeatureMatch(feature){
    if(!stateMapCompatible(state.stateSelectedYear)||feature._atlasBoundaryProxy)return null;
    const code=featureCode(feature,"state");
    const codeMatch=code?state.stateRows.find(row=>normalizeMapCode(row.code)===code):null;
    if(codeMatch)return {row:codeMatch,method:"code"};

    // 1959, 1964 and 1969 source files use legacy NO./S. seat identifiers.
    // The 1958/1968 boundary layers use N.xx. Match only exact, unique seat
    // names within the same state; never infer a result from the seat number.
    const selectedYear=Number(state.stateSelectedYear);
    const sabahLegacyNameJoin=canonicalState(state.currentState)==="SABAH"&&[1967,1971].includes(selectedYear);
    if(![1959,1964,1969].includes(selectedYear)&&!sabahLegacyNameJoin)return null;
    const key=feature._atlasBoundarySeatName||normalizeMapName(bareMapSeatName(featureName(feature,"state")));
    if(!key||feature._atlasBoundarySeatNameUnique!==true)return null;
    const featureStateName=canonicalState(featureState(feature));
    const matches=state.stateRows.filter(row=>
      canonicalState(row.state||state.currentState)===featureStateName&&normalizeMapName(row.name)===key
    );
    return matches.length===1?{row:matches[0],method:"exact-name"}:null;
  }
  function stateFeatureRow(feature){
    const match=stateFeatureMatch(feature);
    return match?match.row:null;
  }
  function federalFeatureRow(feature){
    const match=federalFeatureMatch(feature);
    return match?match.row:null;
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
    const p=featureProperties(feature),match=federalFeatureMatch(feature),row=match&&match.row;
    const name=featureName(feature,"federal"),code=featureCode(feature,"federal");
    const parts=["<b>"+esc(name)+"</b>","<span>"+esc(code)+" · "+esc(p.state||"Malaysia")+"</span>"];
    if(feature._atlasBoundaryProxy)parts.push("<span>Nearest available historical geography reference; no result has been projected onto it</span>");
    else if(row){
      if(match.method==="exact-name")parts.push("<span>Matched by exact, unique historical seat name to the 1955 Federal Legislative Council result</span>");
      parts.push("<span>Coalition: "+esc(row.group||row.winner||"Not recorded")+" · "+(row.winnerParty==="Independent"||row.winnerParty==="Direct (no party)"?"Winner category: ":"Party: ")+esc(row.winnerParty||"Not recorded")+"</span>");
    }else parts.push("<span>No direct constituency-code match or documented 1955 exact-name match in the selected election file</span>");
    return parts.join("<br>");
  }
  function stateTooltip(feature){
    const p=featureProperties(feature),match=stateFeatureMatch(feature),row=match&&match.row;
    const name=featureName(feature,"state"),code=featureCode(feature,"state");
    const parts=["<b>"+esc(name)+"</b>","<span>"+esc(code)+" · "+esc(p.state||"")+"</span>"];
    if(feature._atlasBoundaryProxy)parts.push("<span>Nearest available DUN boundary reference; this pre-1958 constituency geography is approximate</span>");
    else if(row){
      if(match.method==="exact-name")parts.push("<span>Matched by exact, unique historical DUN seat name for the 1959/1964/1969 source format</span>");
      parts.push("<span>Coalition: "+esc(row.group||row.winner||"Not recorded")+" · "+(row.winnerParty==="Independent"||row.winnerParty==="Direct (no party)"?"Winner category: ":"Party: ")+esc(row.winnerParty||"Not recorded")+"</span>");
    }else parts.push("<span>No direct constituency-code or documented exact-name match in the selected election file</span>");
    return parts.join("<br>");
  }
  function updateFederalMap(){
    if(!mapState.federalFeatures.length)return;
    mapState.federalFeatures.forEach(entry=>{
      entry.layer.setStyle(federalFeatureStyle(entry.feature));
      if(entry.layer.setTooltipContent)entry.layer.setTooltipContent(federalTooltip(entry.feature));
    });
    const labels=mapState.federalVintages.map(boundaryLabel);
    const matches=mapState.federalFeatures.map(entry=>federalFeatureMatch(entry.feature));
    const matched=matches.filter(Boolean).length;
    const exactNameMatches=matches.filter(match=>match&&match.method==="exact-name").length;
    const proxyCount=mapState.federalFeatures.filter(entry=>entry.feature._atlasBoundaryProxy).length;
    setMapMessage("federalMapNote",
      "Election "+state.year+" · "+labels.join(" · ")+". "+matched+" polygons have direct source-seat matches"+
      (exactNameMatches?" ("+exactNameMatches+" exact, unique 1955 seat-name matches).":"")+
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
    const matches=mapState.stateFeatures.map(entry=>stateFeatureMatch(entry.feature));
    const matched=matches.filter(Boolean).length;
    const exactNameMatches=matches.filter(match=>match&&match.method==="exact-name").length;
    if(vintage&&vintage.proxy){
      setMapMessage("stateMapNote","Election "+state.stateSelectedYear+" · "+boundaryLabel(vintage)+". This is the closest digitised boundary reference for pre-1958 contests; results remain in the table and are not projected onto these polygons.");
    }else{
      setMapMessage("stateMapNote","Election "+state.stateSelectedYear+" · "+boundaryLabel(vintage)+". "+matched+" polygons have result matches"+
        (exactNameMatches?" ("+exactNameMatches+" exact, unique historical seat-name matches).":"")+
        "; unmatched constituencies remain neutral.");
    }
    const badge=$("stateBoundaryBadge");
    if(badge)badge.textContent=vintage?(vintage.proxy?"Approx. "+vintage.year:"Boundary "+vintage.year):"Boundary unavailable";
    renderMapLegend("stateMapLegend",state.stateRows,!!(vintage&&!vintage.proxy&&matched>0),state.stateTallyMode);
  }
  function focusFederalFeature(row){
    if(!mapState.federalMap||!row)return;
    const entry=mapState.federalFeatures.find(item=>{
      const match=federalFeatureMatch(item.feature);
      return match&&match.row===row;
    });
    if(entry&&entry.layer.getBounds)mapState.federalMap.fitBounds(entry.layer.getBounds(),{padding:[28,28],maxZoom:10});
  }
  function focusStateFeature(row){
    if(!mapState.stateMap||!row)return;
    const entry=mapState.stateFeatures.find(item=>{
      const match=stateFeatureMatch(item.feature);
      return match&&match.row===row;
    });
    if(entry&&entry.layer.getBounds)mapState.stateMap.fitBounds(entry.layer.getBounds(),{padding:[28,28],maxZoom:12});
  }
  function selectFederalMapRow(row){
    if(!row)return;
    state.selectedCode=row.code;renderRows();renderDetail();focusFederalFeature(row);syncUrlState();
  }
  function selectStateMapRow(row){
    if(!row)return;
    state.stateSelectedCode=row.code;renderStateRows();renderStateDetail();focusStateFeature(row);syncUrlState();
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
        if(!source.url)throw new Error("This historical boundary asset is not present in the local build.");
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
                const message=feature._atlasBoundaryProxy?"This is a reference-only boundary because an earlier digital delimitation is not available.": "No direct source-seat match; consult the original constituency table.";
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
      if(state.selectedCode){const selectedRow=state.rows.find(row=>row.code===state.selectedCode);if(selectedRow)focusFederalFeature(selectedRow);}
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
    if(cfg.boundaryStatus==="not_digitised"||cfg.boundaries===false){
      if(mapState.stateLayer){mapState.stateMap.removeLayer(mapState.stateLayer);mapState.stateLayer=null;}
      mapState.stateFeatures=[];mapState.currentState=cfg.name;mapState.stateVintage=null;
      $("stateMapTitle").textContent=cfg.name+" · geographic context only";
      $("stateBoundaryBadge").textContent="No verified 1963 polygons";
      setMapMessage("stateMapNote","Contemporary geographic basemap only. No verified 1963 electoral-division polygons are available; modern constituency boundaries are not substituted.");
      mapState.stateMap.setView([1.3521,103.8198],11);
      $("stateMapLegend").innerHTML='<span class="legend-muted">No 1963 electoral divisions are drawn. Constituency results remain available in the original-name table; the basemap is geographic context only.</span>';
      setTimeout(()=>mapState.stateMap.invalidateSize(),100);
      return;
    }
    const source=boundaryDescriptor("dun",regionForState(cfg.name),dataset.year);
    if(!source){setMapMessage("stateMapNote","No published DUN boundary vintage is recorded for this election.",true);return;}
    try{
      if(!source.url)throw new Error("This historical boundary asset is not present in the local build.");
      const data=await loadBoundary(source.url);
      if(token!==state.stateLoadToken)return;
      const target=canonicalState(cfg.name);
      const stateBoundaryFeatures=data.features.filter(feature=>featureState(feature)===target);
      const boundaryNameCounts=new Map();
      stateBoundaryFeatures.forEach(feature=>{
        const key=normalizeMapName(bareMapSeatName(featureName(feature,"state")));
        feature._atlasBoundarySeatName=key;
        if(key)boundaryNameCounts.set(key,(boundaryNameCounts.get(key)||0)+1);
      });
      data.features.forEach(feature=>{
        feature._atlasBoundaryProxy=source.proxy;
        feature._atlasBoundaryYear=source.year;
        feature._atlasBoundarySeatNameUnique=!!feature._atlasBoundarySeatName&&boundaryNameCounts.get(feature._atlasBoundarySeatName)===1;
      });
      if(mapState.stateLayer){mapState.stateMap.removeLayer(mapState.stateLayer);mapState.stateLayer=null;}
      mapState.stateFeatures=[];mapState.currentState=cfg.name;mapState.stateVintage=source;
      $("stateMapTitle").textContent=cfg.name+" DUN constituency map";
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
              const message=source.proxy?"Approximate boundary reference only; the earliest published digitised layer is 1958.":"No direct code or exact-name match. The original source-seat result remains available in the table.";
              layer.bindPopup("<b>"+esc(featureName(feature,"state"))+"</b><br>"+message).openPopup(event.latlng);
            }
          });
        }
      }).addTo(mapState.stateMap);
      const bounds=mapState.stateLayer.getBounds();
      if(bounds.isValid())mapState.stateMap.fitBounds(bounds,{padding:[22,22]});
      updateStateMap();
      if(state.stateSelectedCode){const selectedRow=state.stateRows.find(row=>row.code===state.stateSelectedCode);if(selectedRow)focusStateFeature(selectedRow);}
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
    if(stateReset)stateReset.addEventListener("click",()=>{if(mapState.currentState==="Singapore")mapState.stateMap.setView([1.3521,103.8198],11);else if(mapState.stateLayer&&mapState.stateLayer.getBounds().isValid())mapState.stateMap.fitBounds(mapState.stateLayer.getBounds(),{padding:[22,22]});});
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
  function canonicalState(value){
    const s=String(value||"").trim().toUpperCase().replace(/\s+/g," ");
    const aliases={"JOHORE":"JOHOR","PENANG":"PULAU PINANG","PENANG (SETTLEMENT OF)":"PULAU PINANG","PULAU PINANG (SETTLEMENT OF)":"PULAU PINANG","TRENGGANU":"TERENGGANU","NEGRI SEMBILAN":"NEGERI SEMBILAN","MALACCA":"MELAKA","MALACCA (SETTLEMENT OF MALACCA)":"MELAKA"};
    return aliases[s]||s;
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
      $("federalYear").addEventListener("change",e=>loadFederal(e.target.value));$("federalSearch").addEventListener("input",renderRows);$("stateSelect").addEventListener("change",renderState);$("stateYear").addEventListener("change",e=>{const cfg=state.stateManifest.find(s=>s.name===$("stateSelect").value);if(cfg)loadStateResults(e.target.value,cfg);});$("stateSearch").addEventListener("input",renderStateRows);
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
