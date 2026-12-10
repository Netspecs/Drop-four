/* Letter Towers rules: board, moves, scoring and a computer player. Plain script: sets window.WT (or globalThis.WT in tests). */
(function(root){
const N=9,MAXH=5,RACK=7,CENTER=[4,4];
const GOLD=new Set(['1,1','1,7','7,1','7,7','4,0','0,4','4,8','8,4']);
const BAG_MIX='E12 A9 I8 O9 N6 R6 T7 L4 S6 U4 D4 G3 B2 C2 M2 P2 F2 H2 V1 W2 Y2 K1 J1 X1 Q1 Z1';
let DICT=null;
function setDict(text){DICT=new Set(text.split(/\r?\n/).map(w=>w.trim().toLowerCase()).filter(w=>w.length>=2));return DICT.size}
const isWord=w=>!!DICT&&DICT.has(w.toLowerCase());
function newBag(rnd=Math.random){const b=[];let id=0;for(const p of BAG_MIX.split(' ')){const l=p[0],n=+p.slice(1);for(let i=0;i<n;i++)b.push({id:'t'+(id++),l})}
  for(let i=b.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
const emptyBoard=()=>Array.from({length:N},()=>Array(N).fill(''));
const top=s=>s?s[s.length-1]:'';
const boardEmpty=B=>B.every(r=>r.every(c=>!c));
const inB=(r,c)=>r>=0&&c>=0&&r<N&&c<N;
/* evaluate a move: placements [{r,c,l}] → {ok, err, words:[{w,cells,pts,gold}], score, bonus, board} */
function evaluate(B,pl){
  if(!pl.length)return{ok:false,err:'Put some letters on the board first.'};
  const seen=new Set();
  for(const p of pl){const k=p.r+','+p.c;if(!inB(p.r,p.c))return{ok:false,err:'That spot is off the board.'};if(seen.has(k))return{ok:false,err:'Only one new letter per square each turn.'};seen.add(k);
    const s=B[p.r][p.c];if(s){if(s.length>=MAXH)return{ok:false,err:'That tower is already '+MAXH+' tall.'};if(top(s)===p.l)return{ok:false,err:'You can’t stack a letter on the same letter.'}}}
  const rows=new Set(pl.map(p=>p.r)),cols=new Set(pl.map(p=>p.c));
  if(rows.size>1&&cols.size>1)return{ok:false,err:'New letters must all be in one row or one column.'};
  const B2=B.map(r=>r.slice());for(const p of pl)B2[p.r][p.c]+=p.l;
  const first=boardEmpty(B);
  // direction of the main word
  let dir=rows.size===1&&pl.length>1?[0,1]:cols.size===1&&pl.length>1?[1,0]:null;
  const run=(r,c,[dr,dc])=>{while(inB(r-dr,c-dc)&&B2[r-dr][c-dc])r-=dr,c-=dc;const cells=[];while(inB(r,c)&&B2[r][c]){cells.push([r,c]);r+=dr;c+=dc}return cells};
  if(!dir){const p=pl[0];dir=run(p.r,p.c,[0,1]).length>1?[0,1]:[1,0]}
  const main=run(pl[0].r,pl[0].c,dir);
  const key=([r,c])=>r+','+c,mainSet=new Set(main.map(key));
  for(const p of pl)if(!mainSet.has(p.r+','+p.c))return{ok:false,err:'Your letters need to join up into one word, with no gaps.'};
  if(main.length<2)return{ok:false,err:'Words need at least 2 letters.'};
  const runs=[main];
  for(const p of pl){const o=[dir[1],dir[0]],x=run(p.r,p.c,o);if(x.length>1)runs.push(x)}
  if(first){if(!seen.has(CENTER.join(',')))return{ok:false,err:'The first word must cover the star in the middle.'}}
  else{const touches=pl.some(p=>B[p.r][p.c])||runs.some(cells=>cells.some(cl=>!seen.has(key(cl))));
    if(!touches)return{ok:false,err:'Your word must connect to letters already on the board.'}}
  // a move that only stacks can't leave the main word unchanged in shape AND identical letters is impossible; but forbid covering a whole word with no new spot only if nothing changes
  const words=runs.map(cells=>{const w=cells.map(([r,c])=>top(B2[r][c])).join('');let pts=cells.reduce((a,[r,c])=>a+B2[r][c].length,0);
    const gold=cells.some(cl=>seen.has(key(cl))&&GOLD.has(key(cl)));if(gold)pts*=2;return{w,cells,pts,gold}});
  const bad=words.filter(x=>!isWord(x.w));
  const bonus=pl.length===RACK?10:0,score=words.reduce((a,x)=>a+x.pts,0)+bonus;
  if(bad.length)return{ok:false,err:(bad.length>1?'Not in the word list: ':'Not in the word list: ')+bad.map(x=>x.w.toUpperCase()).join(', '),words,bad:bad.map(x=>x.w),score,bonus};
  return{ok:true,words,score,bonus,board:B2};
}
/* computer player: all legal moves up to 7 letters, best first */
let byLen=null;
function lists(){if(byLen)return byLen;byLen={};for(const w of DICT){if(w.length>7||/[^a-z]/.test(w))continue;(byLen[w.length]=byLen[w.length]||[]).push(w.toUpperCase())}return byLen}
function findMoves(B,rack,limit=4000){
  if(!DICT)return[];const L=lists(),first=boardEmpty(B),moves=[],seenM=new Set();
  const rc={};for(const t of rack)rc[t.l]=(rc[t.l]||0)+1;
  for(const dir of[[0,1],[1,0]])for(let i=0;i<N;i++){
    const cell=k=>dir[1]?[i,k]:[k,i];
    const tops=[];for(let k=0;k<N;k++){const[r,c]=cell(k);tops.push(top(B[r][c]))}
    if(!first&&tops.every(t=>!t)){/* a word in an empty line can still touch via cross words: check neighbours */
      let near=false;for(let k=0;k<N;k++){const[r,c]=cell(k);for(const[a,b]of[[r-dir[0]*0+dir[1],c+dir[0]],[r-dir[1],c-dir[0]]])if(inB(a,b)&&B[a][b])near=true}if(!near)continue}
    if(first&&i!==4)continue;
    const avail={...rc};for(const t of tops)if(t)avail[t]=(avail[t]||0)+1;
    for(let len=2;len<=7;len++){const ws=L[len];if(!ws)continue;
      for(const w of ws){let ok=true;const need={};for(const ch of w){need[ch]=(need[ch]||0)+1;if(need[ch]>(avail[ch]||0)){ok=false;break}}if(!ok)continue;
        for(let s=0;s+len<=N;s++){
          if(s>0&&tops[s-1])continue;if(s+len<N&&tops[s+len])continue;
          const use={},pl=[];let good=true;
          for(let k=0;k<len;k++){const[r,c]=cell(s+k),st=B[r][c],ch=w[k];
            if(st&&top(st)===ch)continue;
            if(st&&st.length>=MAXH){good=false;break}
            use[ch]=(use[ch]||0)+1;if(use[ch]>(rc[ch]||0)){good=false;break}pl.push({r,c,l:ch})}
          if(!good||!pl.length)continue;
          const key=pl.map(p=>p.r+','+p.c+p.l).sort().join('|');if(seenM.has(key))continue;seenM.add(key);
          const e=evaluate(B,pl);if(e.ok){moves.push({pl,score:e.score,words:e.words.map(x=>x.w)});if(moves.length>=limit)return moves.sort((a,b)=>b.score-a.score)}}}}}
  return moves.sort((a,b)=>b.score-a.score);
}
function botMove(B,rack,skill=0.6,rnd=Math.random){
  const ms=findMoves(B,rack);if(!ms.length)return null;
  const k=Math.max(1,Math.ceil(ms.length*(1-skill)*0.35));return ms[Math.min(ms.length-1,Math.floor(rnd()*k))];
}
root.WT={N,MAXH,RACK,CENTER,GOLD,setDict,isWord,newBag,emptyBoard,top,boardEmpty,evaluate,findMoves,botMove,get ready(){return!!DICT}};
})(typeof window!=='undefined'?window:globalThis);
