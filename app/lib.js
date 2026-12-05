"use strict";
/* Pure helpers shared by the Atlas UI and its unit tests (no DOM access).
   Loaded as a classic script (window.AtlasLib) and as a CommonJS module in Node. */
(function(root){
  function esc(value){return String(value==null?"":value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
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
      if(flag.type==="winner_is_not_top_vote_getter"){
        return "The source names a winner with "+fmt(flag.winnerVotes)+" votes, but another candidate has "+fmt(flag.topVotes)+". The recorded winner or vote counts may be wrong; verify against the gazetted return.";
      }
      if(flag.type==="contested_candidate_votes_missing"){
        return fmt(flag.missingCount)+" of "+fmt(flag.candidateCount)+" candidate vote counts are missing in the source.";
      }
      if(flag.type==="negative_candidate_votes")return "A candidate has a negative vote count in the source.";
      if(flag.type==="turnout_out_of_range")return "The recorded turnout ("+fmt(flag.turnout)+"%) is outside 0–100%.";
      if(flag.type==="valid_votes_exceed_electorate")return "Valid votes ("+fmt(flag.validVotes)+") exceed the recorded electorate ("+fmt(flag.electorate)+").";
      if(flag.type==="duplicate_candidate_record")return "The same candidate and party appear more than once in this contest.";
      if(flag.type==="negative_majority")return "The recorded majority ("+fmt(flag.sourceMajority)+") is negative.";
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
  function normalizeMapName(value){
    return String(value||"").trim().toUpperCase()
      .replace(/[^\p{L}\p{N}]+/gu," ")
      .replace(/\s+/g," ").trim();
  }
  function bareMapSeatName(value){
    return String(value||"").replace(/^[A-Z][.]?[ ]*[0-9]+[ ]*/i,"").trim();
  }
  function canonicalState(value){
    const s=String(value||"").trim().toUpperCase().replace(/\s+/g," ");
    const aliases={"JOHORE":"JOHOR","PENANG":"PULAU PINANG","PENANG (SETTLEMENT OF)":"PULAU PINANG","PULAU PINANG (SETTLEMENT OF)":"PULAU PINANG","TRENGGANU":"TERENGGANU","NEGRI SEMBILAN":"NEGERI SEMBILAN","MALACCA":"MELAKA","MALACCA (SETTLEMENT OF MALACCA)":"MELAKA"};
    return aliases[s]||s;
  }
  const api={esc,fmt,auditMessages,auditBadge,auditPanel,correctionBadge,correctionPanel,candidateVoteShare,formatShare,winnerVoteShare,cleanParty,groupParty,normalizePartyName,partyTallyValue,partyDisplay,partyColour,normalizeMapCode,normalizeMapName,bareMapSeatName,canonicalState};
  if(typeof module==="object"&&module.exports)module.exports=api;else root.AtlasLib=api;
})(typeof window!=="undefined"?window:globalThis);
