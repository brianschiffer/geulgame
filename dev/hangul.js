// ---------- Hangul core (shared by game + tests) ----------
const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
const JONG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const CONS = ['ㄱ','ㄴ','ㄷ','ㄹ','ㅁ','ㅂ','ㅅ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const VOWS = ['ㅏ','ㅑ','ㅓ','ㅕ','ㅗ','ㅛ','ㅜ','ㅠ','ㅡ','ㅣ','ㅐ','ㅔ'];
const SPLIT = { // compound -> atoms
  'ㄲ':['ㄱ','ㄱ'],'ㄸ':['ㄷ','ㄷ'],'ㅃ':['ㅂ','ㅂ'],'ㅆ':['ㅅ','ㅅ'],'ㅉ':['ㅈ','ㅈ'],
  'ㅘ':['ㅗ','ㅏ'],'ㅙ':['ㅗ','ㅐ'],'ㅚ':['ㅗ','ㅣ'],'ㅝ':['ㅜ','ㅓ'],'ㅞ':['ㅜ','ㅔ'],'ㅟ':['ㅜ','ㅣ'],'ㅢ':['ㅡ','ㅣ'],'ㅒ':['ㅑ','ㅣ'],'ㅖ':['ㅕ','ㅣ'],
  'ㄳ':['ㄱ','ㅅ'],'ㄵ':['ㄴ','ㅈ'],'ㄶ':['ㄴ','ㅎ'],'ㄺ':['ㄹ','ㄱ'],'ㄻ':['ㄹ','ㅁ'],'ㄼ':['ㄹ','ㅂ'],'ㄽ':['ㄹ','ㅅ'],'ㄾ':['ㄹ','ㅌ'],'ㄿ':['ㄹ','ㅍ'],'ㅀ':['ㄹ','ㅎ'],'ㅄ':['ㅂ','ㅅ']
};
const JOIN = {}; for (const [k,[a,b]] of Object.entries(SPLIT)) { JOIN[a+b]=k; if(!JOIN[b+a]) JOIN[b+a]=k; }
const isCons = j => CONS.includes(j), isVow = j => VOWS.includes(j);
const atomsOf = j => SPLIT[j] || [j];

function decompose(ch){
  const c = ch.charCodeAt(0)-0xAC00; if (c<0||c>11171) return null;
  return [CHO[Math.floor(c/588)], JUNG[Math.floor((c%588)/28)], JONG[c%28]];
}
// atoms needed to build a syllable; initial ㅇ is free (silent)
function syllableAtoms(ch){
  const [c,v,f] = decompose(ch);
  const out = [];
  if (c!=='ㅇ') out.push(...atomsOf(c));
  out.push(...atomsOf(v));
  if (f) out.push(...atomsOf(f));
  return out;
}
// compose ordered list of basic jamo -> {ch, silent} or {err}
function compose(js){
  let i=0; const n=js.length, lead=[], vow=[], tail=[];
  while(i<n && isCons(js[i])) lead.push(js[i++]);
  while(i<n && isVow(js[i])) vow.push(js[i++]);
  while(i<n && isCons(js[i])) tail.push(js[i++]);
  if (!n) return {err:'Tap tiles to build a syllable'};
  if (i<n) return {err:'Order: first consonant → vowel → final'};
  if (!vow.length) return {err:'Add a vowel'};
  let cho, silent=false;
  if (lead.length===0){ cho='ㅇ'; silent=true; }
  else if (lead.length===1) cho=lead[0];
  else if (lead.length===2 && lead[0]===lead[1] && CHO.includes(JOIN[lead[0]+lead[1]])) cho=JOIN[lead[0]+lead[1]];
  else return {err: lead.length===2 ? `${lead.join('+')} can't start a syllable` : 'Too many first consonants'};
  let jung;
  if (vow.length===1) jung=vow[0];
  else if (vow.length===2 && JUNG.includes(JOIN[vow[0]+vow[1]])) jung=JOIN[vow[0]+vow[1]];
  else return {err:`${vow.join('+')} isn't a vowel`};
  let jong='';
  if (tail.length===1) jong=tail[0];
  else if (tail.length===2){ jong=JOIN[tail[0]+tail[1]]; if(!jong||!JONG.includes(jong)) return {err:`${tail.join('+')} isn't a final`}; }
  else if (tail.length>2) return {err:'Too many final consonants'};
  const code = 0xAC00 + (CHO.indexOf(cho)*21 + JUNG.indexOf(jung))*28 + JONG.indexOf(jong);
  return {ch:String.fromCharCode(code), silent};
}
// IME-style: split a tapped jamo stream into syllables.
// Returns {syls:[{ch, idx:[positions], silent}], err}
function segment(js, choice){
  choice=choice||new Map(); const amb=[];
  const n=js.length; if(!n) return {syls:[], err:null};
  // runs of consonants / vowels
  const runs=[]; for(let i=0;i<n;i++){ const t=isVow(js[i])?'V':'C'; if(runs.length&&runs[runs.length-1].t===t) runs[runs.length-1].ix.push(i); else runs.push({t,ix:[i]}); }
  const groups=[]; let lead=[], err=null; // groups: {lead:[], vow:[], fin:[]}
  for(let r=0;r<runs.length;r++){
    const run=runs[r], next=runs[r+1];
    if(run.t==='C'){
      if(!groups.length){ // before first vowel
        if(!next){ err='Add a vowel'; lead=run.ix; break; }
        lead=run.ix; continue;
      }
      const prev=groups[groups.length-1];
      if(!next){
        // trailing consonants: keep the longest valid final, the rest wait for a vowel (깈 + ㅇ → 깈, ㅇ…)
        const jn=run.ix.length>=2 && JOIN[js[run.ix[0]]+js[run.ix[1]]], two=!!jn && JONG.includes(jn);
        const k=two?2:1;
        prev.fin=run.ix.slice(0,k);
        if(run.ix.length>k){ lead=run.ix.slice(k); err='Add a vowel'; }
        continue;
      }
      // followed by a vowel. Options: 1 = last consonant starts the next syllable (keyboard default),
      // 0 = all stay as final and the next syllable gets a silent ㅇ, 2 = last two form a double initial
      const m=run.ix.length;
      const restOk=k=>{ const fin=run.ix.slice(0,m-k).map(i=>js[i]); return fin.length===0 || fin.length===1 || (fin.length===2 && JONG.includes(JOIN[fin[0]+fin[1]]||'')); };
      const opts=[];
      if(restOk(1)) opts.push(1);
      if(restOk(0)) opts.push(0);
      if(m>=2 && js[run.ix[m-1]]===js[run.ix[m-2]] && CHO.includes(JOIN[js[run.ix[m-1]]+js[run.ix[m-1]]]||'') && restOk(2)) opts.push(2);
      let take = opts.length ? opts[0] : 1;
      if(choice.has(r) && opts.includes(choice.get(r))) take=choice.get(r);
      if(opts.length>1) amb.push({r,opts});
      prev.fin=run.ix.slice(0,m-take); lead=run.ix.slice(m-take);
    } else {
      // vowels: pair greedily when they combine
      const ix=run.ix; let k=0, first=true;
      while(k<ix.length){
        let v=[ix[k]];
        if(k+1<ix.length && JUNG.includes(JOIN[js[ix[k]]+js[ix[k+1]]]||'')) v=[ix[k],ix[k+1]];
        groups.push({lead:first?lead:[], vow:v, fin:[]}); first=false; lead=[]; k+=v.length;
      }
    }
  }
  const syls=[];
  for(const g of groups){
    const idx=[...g.lead,...g.vow,...g.fin];
    const r=compose(idx.map(i=>js[i]));
    if(!r.ch){ err=r.err; break; }
    syls.push({ch:r.ch, idx, silent:r.silent});
  }
  return {syls, err, amb, pending: lead.length&&err==='Add a vowel' ? lead : null};
}
function countAtoms(list){ const m={}; for(const a of list) m[a]=(m[a]||0)+1; return m; }
function wordAtoms(w){ const out=[]; for(const ch of w) out.push(...syllableAtoms(ch)); return out; }
function fits(need, have){ for(const k in need) if((have[k]||0)<need[k]) return false; return true; }

if (typeof module!=='undefined') module.exports={segment,compose,decompose,syllableAtoms,wordAtoms,countAtoms,fits,CONS,VOWS};
