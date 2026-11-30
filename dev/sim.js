// Geulgam simulator: a greedy bot playing the real rules.
const fs=require('fs');
const H=require('./hangul.js');
const atomsOf=j=>({'ㄲ':['ㄱ','ㄱ'],'ㄸ':['ㄷ','ㄷ'],'ㅃ':['ㅂ','ㅂ'],'ㅆ':['ㅅ','ㅅ'],'ㅉ':['ㅈ','ㅈ'],'ㅘ':['ㅗ','ㅏ'],'ㅙ':['ㅗ','ㅐ'],'ㅚ':['ㅗ','ㅣ'],'ㅝ':['ㅜ','ㅓ'],'ㅞ':['ㅜ','ㅔ'],'ㅟ':['ㅜ','ㅣ'],'ㅢ':['ㅡ','ㅣ'],'ㅒ':['ㅑ','ㅣ'],'ㅖ':['ㅕ','ㅣ'],'ㄳ':['ㄱ','ㅅ'],'ㄵ':['ㄴ','ㅈ'],'ㄶ':['ㄴ','ㅎ'],'ㄺ':['ㄹ','ㄱ'],'ㄻ':['ㄹ','ㅁ'],'ㄼ':['ㄹ','ㅂ'],'ㄽ':['ㄹ','ㅅ'],'ㄾ':['ㄹ','ㅌ'],'ㄿ':['ㄹ','ㅍ'],'ㅀ':['ㄹ','ㅎ'],'ㅄ':['ㅂ','ㅅ']}[j]||[j]);
const {wordAtoms,syllableAtoms,countAtoms,fits,CONS,VOWS}=H;
const D=JSON.parse(fs.readFileSync(__dirname+'/pub/data.json','utf8'));
const GL=new Map(D.G.map(x=>[x[0],x[1]])), VALID=new Set(D.V.split(' '));
const isWord=w=>GL.has(w)||VALID.has(w);
const cache=new Map();
function chainSplit(w){
  if(cache.has(w)) return cache.get(w);
  const syl=[...w],n=syl.length; let res=null;
  if(n>=2&&isWord(w)) res=1;
  else if(n>=3 && !OPTS.nochain){ const best=new Array(n).fill(Infinity);
    for(let e=1;e<n;e++) if(isWord(syl.slice(0,e+1).join(''))) best[e]=1;
    for(let e=1;e<n;e++){ if(best[e]===Infinity) continue; for(let f=e+1;f<n;f++) if(best[e]+1<best[f]&&isWord(syl.slice(e,f+1).join(''))) best[f]=best[e]+1; }
    if(best[n-1]<Infinity) res=best[n-1]; }
  cache.set(w,res); return res;
}
// candidate words the bot knows: common glossed words (like the hint list)
const OPTS=JSON.parse(process.env.OPTS||'{}');
const VOCAB=D.G.filter((x,i)=>x[2]<=3||i<(OPTS.vocab||6000)).map(x=>x[0]).filter(w=>w.length>=2)
  .map(w=>({w,syl:[...w],need:countAtoms(wordAtoms(w)),n:wordAtoms(w).length}));
function distribution(total, tweak, floor=2){
  const freq={}; for(const a of [...CONS,...VOWS]) freq[a]=0;
  for(const [w,,s] of D.G.slice(0,5000)) if(s<=3) for(const a of wordAtoms(w)) if(a in freq) freq[a]++;
  if(tweak) tweak(freq);
  const sum=Object.values(freq).reduce((a,b)=>a+b,0), dist={};
  for(const a in freq) dist[a]=Math.max(floor,Math.round(freq[a]/sum*total));
  return dist;
}
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

function play(seed, cfg){
  const R=rng(seed);
  const bag=[]; for(const a in cfg.dist) for(let i=0;i<cfg.dist[a];i++) bag.push(a);
  for(let i=bag.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
  const hand={}; const add=a=>hand[a]=(hand[a]||0)+1;
  const drawN=n=>{let k=0;while(k<n&&bag.length){add(bag.pop());k++;}return k;};
  drawN(cfg.start);
  const board=new Map(); // "x,y" -> syllable
  const at=(x,y)=>board.get(x+','+y);
  let reforges=0, dumps=0, peels=0, turns=0, words=0, chains=0; const log=[];
  const handSize=()=>Object.values(hand).reduce((a,b)=>a+b,0);
  function linesValid(cells){ // check runs through changed cells
    const seen=new Set();
    for(const [x,y] of cells){
      for(const [dx,dy] of [[1,0],[0,1]]){
        let sx=x,sy=y; while(at(sx-dx,sy-dy)) {sx-=dx;sy-=dy;}
        const key=sx+','+sy+','+dx; if(seen.has(key)) continue; seen.add(key);
        let w='',cx=sx,cy=sy; while(at(cx,cy)){w+=at(cx,cy);cx+=dx;cy+=dy;}
        if([...w].length>=2 && !chainSplit(w)) return false;
      }
    }
    return true;
  }
  function tryPlace(c, x0,y0,dx,dy){ // returns {cells,used} or null
    const cells=[], need={}; let touches=false, fresh=0;
    for(let i=0;i<c.syl.length;i++){
      const x=x0+i*dx,y=y0+i*dy, ex=at(x,y);
      if(ex){ if(ex!==c.syl[i]) return null; touches=true; continue; }
      for(const a of syllableAtoms(c.syl[i])) need[a]=(need[a]||0)+1;
      cells.push([x,y,c.syl[i]]); fresh++;
    }
    if(!fresh || (board.size && !touches && !cells.some(([x,y])=>at(x+1,y)||at(x-1,y)||at(x,y+1)||at(x,y-1)))) return null;
    if(board.size && !touches) return null; // only crossings/extensions through existing syllables
    if(!fits(need,hand)) return null;
    for(const [x,y,s] of cells) board.set(x+','+y,s);
    const ok=linesValid(cells.map(([x,y])=>[x,y]));
    for(const [x,y] of cells) board.delete(x+','+y);
    return ok?{cells,need}:null;
  }
  function bestMove(){
    let best=null, bestScore=-1;
    if(!board.size){
      for(const c of VOCAB){ if(!fits(c.need,hand)) continue; const sc=c.n; if(sc>bestScore){bestScore=sc;best={c,x:0,y:0,dx:1,dy:0,need:c.need,cells:c.syl.map((s,i)=>[i,0,s])};} }
      return best;
    }
    const entries=[...board.entries()].map(([k,s])=>{const [x,y]=k.split(',').map(Number);return {x,y,s};});
    const bySyl=new Map(); for(const e of entries){ if(!bySyl.has(e.s)) bySyl.set(e.s,[]); bySyl.get(e.s).push(e); }
    for(const c of VOCAB){
      if(c.n<=bestScore) continue;
      for(let i=0;i<c.syl.length;i++){
        const es=bySyl.get(c.syl[i]); if(!es) continue;
        // quick fit: need minus this syllable
        const nd={...c.need}; for(const a of syllableAtoms(c.syl[i])) nd[a]--;
        if(!fits(nd,hand)) continue;
        for(const e of es) for(const [dx,dy] of [[1,0],[0,1]]){
          const r=tryPlace(c,e.x-i*dx,e.y-i*dy,dx,dy); if(!r) continue;
          const sc=Object.values(r.need).reduce((a,b)=>a+b,0);
          if(sc>bestScore){bestScore=sc;best={c,cells:r.cells,need:r.need};}
        }
      }
    }
    return best;
  }
  while(turns<400){
    turns++;
    if(handSize()===0){
      if(!bag.length) return {win:true,reforges,dumps,peels,words,turns,left:0,board:board.size,chains};
      drawN(cfg.peel); peels++; continue;
    }
    const m=bestMove();
    if(m){
      for(const [x,y,s] of m.cells) board.set(x+','+y,s);
      for(const a in m.need) hand[a]-=m.need[a];
      words++; if(m.c && chainSplit(m.c.w)===1){} continue;
    }
    if(cfg.reforge){ // merge one hand jamo into a board block (가+ㄴ→간), keeping every line valid
      let done=false;
      for(const [k,s0] of board){ if(done) break;
        const [c,v,f]=H.decompose(s0); const base=[...(c==='ㅇ'?[]:atomsOf(c)),...atomsOf(v),...(f?atomsOf(f):[])];
        for(const a in hand){ if(done||hand[a]<=0) continue;
          for(let p=0;p<=base.length;p++){ const t=[...base]; t.splice(p,0,a); const r=H.compose(t); if(!r.ch||r.ch===s0) continue;
            if(c==='ㅇ' && !r.silent && p===0) continue;
            board.set(k,r.ch); const [x,y]=k.split(',').map(Number);
            if(linesValid([[x,y]])){ hand[a]--; done=true; reforges++; break; } board.set(k,s0); }
        }
      }
      if(done) continue;
    }
    // stuck: dump the tile type the bot holds most of (relative to its basket share)
    if((cfg.finalCompost?false:bag.length<(cfg.compost?1:3)) || dumps>=cfg.maxDumps || handSize()===0){
      return {win:false,reforges,dumps,peels,words,turns,left:handSize(),hand:{...hand},board:board.size};
    }
    let worst=null,wv=-1; for(const a in hand) if(hand[a]>0){ const v=hand[a]/cfg.dist[a]; if(v>wv){wv=v;worst=a;} }
    hand[worst]--; if(!cfg.compost) bag.splice(Math.floor(R()*(bag.length+1)),0,worst); drawN(3); dumps++;
  }
  return {win:false,dumps,peels,words,turns,left:handSize(),hand:{...hand},board:board.size,timeout:true};
}
module.exports={play,distribution};
if(require.main===module){
  const N=+process.argv[2]||20;
  const TOT=OPTS.total||130;
  const FL=OPTS.floor??2;
  const cfg={dist:distribution(TOT,null,FL), start:20, peel:2, maxDumps:30, reforge:!!OPTS.reforge, ...OPTS.cfg};
  if(OPTS.vowelBoost){ cfg.dist=distribution(TOT,f=>{for(const v of VOWS) f[v]*=OPTS.vowelBoost;},FL); }
  if(OPTS.dScale){ const t=cfg.dist; t['ㄷ']=Math.max(2,Math.round(t['ㄷ']*OPTS.dScale)); }
  const res=[]; const t0=Date.now();
  for(let s=1;s<=N;s++) res.push(play(s*7919,cfg));
  const wins=res.filter(r=>r.win).length;
  const avg=k=>(res.reduce((a,r)=>a+(r[k]||0),0)/N).toFixed(1);
  const stranded={}; for(const r of res) if(!r.win&&r.hand) for(const a in r.hand) if(r.hand[a]>0) stranded[a]=(stranded[a]||0)+r.hand[a];
  let lv=0,lc=0; for(const r of res) if(!r.win&&r.hand) for(const a in r.hand){ if(VOWS.includes(a)) lv+=r.hand[a]; else lc+=r.hand[a]; }
  console.log(JSON.stringify({N,wins,winRate:wins/N,avgDumps:avg('dumps'),avgPeels:avg('peels'),avgWords:avg('words'),avgLeft:avg('left'),avgReforges:avg('reforges'),strandedVowels:lv,strandedCons:lc,
    topStranded:Object.entries(stranded).sort((a,b)=>b[1]-a[1]).slice(0,8),secs:((Date.now()-t0)/1000).toFixed(1),tiles:Object.values(cfg.dist).reduce((a,b)=>a+b,0)}));
}
