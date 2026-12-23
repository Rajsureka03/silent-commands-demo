// Reuses the deployed Silent Commands feature extraction, motion gate and template scoring.
const practiceMode=false;
const average = rows => rows[0].map((_,i) => rows.reduce((s,row)=>s+row[i],0)/rows.length);
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const norm = a => Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);
const weight = [1.5,2.5,1.1,1.2,1.2,1.5];
const mag = a => norm(a.map((x,i)=>x*weight[i]));
const clamp = (a,l,h)=>Math.min(h,Math.max(l,a));
function faceFeatures(points,w,h,tolerant=false,baseline=null){
  const needed=[33,263,1,13,14,61,291,17,0,152];
  if(!w||!h||needed.some(i=>!Number.isFinite(points?.[i]?.x)||!Number.isFinite(points?.[i]?.y)))return null;
  const p=i=>[points[i].x*w,points[i].y*h];
  const l=p(33),r=p(263),n=p(1),span=Math.hypot(r[0]-l[0],r[1]-l[1]);
  const top=p(13),bot=p(14),left=p(61),right=p(291),lo=p(17),up=p(0),chin=p(152);
  const out=([a,b],edge)=>a<w*edge||a>w*(1-edge)||b<h*edge||b>h*(1-edge);
  const essential=[l,r,n,top,bot,left,right,lo,up];
  if(essential.some(pt=>out(pt,.005))||span<w*.125||span>w*(tolerant?.77:.69)||Math.abs(r[1]-l[1])/span>(tolerant?.53:.43))return null;
  const ux=(r[0]-l[0])/span,uy=(r[1]-l[1])/span;
  const x=([a,b])=>((a-n[0])*ux+(b-n[1])*uy)/span;
  const y=([a,b])=>(-(a-n[0])*uy+(b-n[1])*ux)/span;
  const asymmetry=Math.abs(x(l)+x(r));
  if(asymmetry>(tolerant?.38:.28))return null;
  const unreliableChin=out(chin,.035);
  const degraded=unreliableChin||essential.some(pt=>out(pt,.018))||span>w*.69||Math.abs(uy)>.43||asymmetry>.28;
  if(degraded&&!tolerant)return null;
  const fore=points[10];
  const partial=degraded||(Number.isFinite(fore?.x)&&Number.isFinite(fore?.y)&&out(p(10),.015));
  const values=[Math.abs(x(right)-x(left)),Math.max(0,y(bot)-y(top)),y(lo)-y(up),(y(left)+y(right)-y(top)-y(bot))*.5,unreliableChin&&baseline?baseline[4]:y(chin),y(bot)];
  return {values,partial,degraded};
}
class MouthGate {
  constructor(neutral, threshold=.021, max=1550){this.n=neutral;this.threshold=threshold;this.max=max;this.reset();}
  reset(){this.readyAt=null;this.start=null;this.end=null;this.rows=[];this.smooth=null;}
  feed(f,t,degraded=false){
    if(!f){this.reset();return null;}
    const delta=sub(f,this.n);
    this.smooth=this.smooth?this.smooth.map((x,i)=>x*.32+delta[i]*.68):delta;
    const dist=mag(this.smooth), low=this.threshold*.68;
    if(this.start===null){
      if(dist<=low) this.readyAt??=t;
      else if(this.readyAt!==null && (t-this.readyAt>=200) && dist>=this.threshold){this.start=t;this.readyAt=null;this.rows=[{t,f:this.smooth,degraded}];}
      else if(dist>low && (this.readyAt===null || t-this.readyAt<200)) this.readyAt=null;
      return null;
    }
    this.rows.push({t,f:this.smooth,degraded});
    if(dist<=low) this.end??=t; else this.end=null;
    if(t-this.start>this.max){this.reset();return {rejected:true};}
    if(this.end!==null && t-this.end>=155){
      const rows=this.rows.filter(row=>row.t<=this.end+55), duration=this.end-this.start;
      this.reset();
      if(rows.length<5 || duration<145) return {rejected:true};
      return {sample:resample(rows),duration,degraded:rows.some(row=>row.degraded),quality:{frames:rows.length,peak:Math.max(...rows.map(row=>mag(row.f)))/this.threshold}};
    }
    return null;
  }
}
function resample(rows){
  let k=0;const first=rows[0].t,last=rows.at(-1).t;
  return Array.from({length:14},(_,i)=>{
    const t=first+(last-first)*i/13;
    while(k<rows.length-2 && rows[k+1].t<t) k++;
    const a=rows[k],b=rows[k+1],f=clamp((t-a.t)/Math.max(1,b.t-a.t),0,1);
    return a.f.map((v,j)=>v+(b.f[j]-v)*f);
  });
}
function distance(a,b){
  const n=a.sample.length;
  const grid=Array.from({length:n+1},()=>Array(n+1).fill(Infinity));grid[0][0]=0;
  for(let i=1;i<=n;i++)for(let j=Math.max(1,i-2);j<=Math.min(n,i+2);j++){
    const diff=sub(a.sample[i-1],b.sample[j-1]);if(a.degraded)diff[4]=0;
    grid[i][j]=mag(diff)+Math.min(grid[i-1][j]+.006,grid[i][j-1]+.006,grid[i-1][j-1]);
  }
  return grid[n][n]/n + .008*Math.abs(Math.log(a.duration/b.duration));
}
// Publish a replacement profile only after a complete, consistent set. Keep a good pair if one take differs.
function assessPracticeTake(samples,event){
  if(event.degraded||event.quality?.frames<5||event.quality?.peak<1.12)return {keep:samples,done:false,retry:'That shape was too faint or off-center. Keep your eyes and mouth visible, make the shape a little clearer, then relax.'};
  const all=[...samples,event];if(all.length<3)return {keep:all,done:false};
  const pairs=[[0,1],[0,2],[1,2]].map(([i,j])=>({i,j,d:distance(all[i],all[j])})).sort((a,b)=>a.d-b.d);
  const limit=.070;
  if(pairs[2].d<=limit)return {keep:all,done:true};
  if(pairs[0].d<=limit){const {i,j}=pairs[0];return {keep:[all[i],all[j]],done:false,retry:'Two samples matched. Repeat the word at the same speed and finish with relaxed lips.'};}
  return {keep:[],done:false,retry:'Those samples were too different. Try this word again from a relaxed starting position.'};
}
function classify(candidate,bank){
  if(!candidate?.sample) return null;
  const entries=Object.entries(bank).map(([key,samples])=>[key,samples,false]);
  const scores=entries.filter(([,x])=>x.length>=2).map(([key,examples,starter])=>{
    const nearest=examples.map(e=>distance(candidate,e)).sort((a,b)=>a-b);
    const consistency=examples.map((a,i)=>Math.min(...examples.filter((_,j)=>j!==i).map(b=>distance(a,b)))).sort((a,b)=>a-b);
    const limit=clamp(consistency[Math.floor(consistency.length/2)]*1.75 + .015,.024,.070);
    return {key,d:(nearest[0]*.72+nearest[1]*.28)*(starter?1:.91),limit,starter};
  }).sort((a,b)=>a.d-b.d);
  if(scores.length<(practiceMode?4:3)) return null;
  const [a,b]=scores, margin=(b.d-a.d)/Math.max(.014,b.d);
  const isAction=key=>!['yes','no','ee','oo','pop','ah'].includes(key);
  const alternatives=!practiceMode&&isAction(a.key)&&isAction(b.key)&&b.d<=b.limit*1.2&&margin<.26?[b.key]:[];
  const closeChoice=()=>alternatives.length&&a.d<=a.limit*1.15&&margin>=0?{key:a.key,strength:'Guess',degraded:!!candidate.degraded,starter:a.starter,alternatives}:null;
  if(candidate.degraded){
    if(a.d>a.limit*1.2||margin<.09||b.d-a.d<.004)return closeChoice();
    return {key:a.key,strength:'Guess',degraded:true,alternatives};
  }
  if(a.starter){
    if(a.d>a.limit*1.40||margin<.09||b.d-a.d<.0035)return closeChoice();
    return {key:a.key,strength:'Guess',starter:true,degraded:false,alternatives};
  }
  if(a.d>a.limit || margin<.17 || b.d-a.d<.006) return closeChoice();
  return {key:a.key,strength:margin>=.38 && a.d<a.limit*.7?'Strong':'Fair',degraded:false,alternatives};
}
function neutralNoise(frames,baseline){return frames.map(f=>mag(sub(f,baseline))).sort((a,b)=>a-b)[Math.floor(frames.length*.9)] ?? 1;}

export {average,faceFeatures,MouthGate,assessPracticeTake,classify,neutralNoise};
