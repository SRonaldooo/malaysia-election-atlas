"use strict";
/* Leaflet map layer for the Atlas: boundary loading, seat-to-polygon joins, styling,
   tooltips and map/table selection. Created by app.js with the shared UI state. */
(function(root){
  function create(ctx){
    const {state,mapState,$,renderRows,renderDetail,syncUrlState,renderStateRows,renderStateDetail}=ctx;
    const {esc,partyTallyValue,partyColour,normalizeMapCode,normalizeMapName,bareMapSeatName,canonicalState}=root.AtlasLib;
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
      if(typeof row==="string")row=state.rows.find(item=>item.code===row);
      if(!mapState.federalMap||!row)return;
      const entry=mapState.federalFeatures.find(item=>{
        const match=federalFeatureMatch(item.feature);
        return match&&match.row===row;
      });
      if(entry&&entry.layer.getBounds)mapState.federalMap.fitBounds(entry.layer.getBounds(),{padding:[28,28],maxZoom:10});
    }
    function focusStateFeature(row){
      if(typeof row==="string")row=state.stateRows.find(item=>item.code===row);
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

    function getMapView(kind){
      const map=kind==='state'?mapState.stateMap:mapState.federalMap;
      if(!map)return null;
      const c=map.getCenter();
      return {lat:c.lat,lng:c.lng,zoom:map.getZoom()};
    }
    return {getMapView,updateFederalMap,updateStateMap,focusFederalFeature,focusStateFeature,renderFederalMap,renderStateMap,initMaps};
  }
  root.AtlasMaps={create};
})(window);
