export const CUE_KEYS=Object.freeze(['yes','no','call','text','email','calendar','navigate','music','note','reminder','weather','photo','news','watch']);
export const CUE_PROFILE_KEY='silent-commands.cue-profile.v1';
export const MAX_PROFILE_BYTES=131072;
const FORMAT='silent-commands-cues';
const empty=()=>Object.create(null);
const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function cleanCueExample(x){
  if(!record(x)||x.degraded||!Number.isFinite(x.duration)||x.duration<145||x.duration>2700||!Array.isArray(x.sample)||x.sample.length!==14)return null;
  if(x.sample.some(row=>!Array.isArray(row)||row.length!==6||row.some(v=>!Number.isFinite(v)||Math.abs(v)>1.5)))return null;
  const sample=x.sample.map(row=>row.map(v=>Math.round(v*100000)/100000));
  if(!sample.some(row=>row.some(v=>Math.abs(v)>=.008)))return null;
  return {duration:Math.round(x.duration),sample};
}
function bankFrom(x,strict){
  if(!record(x))throw new Error('No cue templates found.');
  const cues=empty();
  for(const [key,rows] of Object.entries(x)){
    if(!CUE_KEYS.includes(key)||!Array.isArray(rows)||rows.length!==3)throw new Error('This profile has an unsupported cue or sample count.');
    const clean=rows.map(row=>{
      if(strict&&!exact(row,['sample','duration']))throw new Error('This file contains unsupported sample data.');
      return cleanCueExample(row);
    });
    if(clean.some(row=>!row))throw new Error('This profile has an invalid cue sample.');
    cues[key]=clean;
  }
  return cues;
}
export function encodeCueProfile(cues){return JSON.stringify({format:FORMAT,version:1,cues:bankFrom(cues,false)});}
export function decodeCueProfile(text){
  if(typeof text!=='string'||text.length>MAX_PROFILE_BYTES)throw new Error('This cue profile is too large.');
  let value;try{value=JSON.parse(text);}catch{throw new Error('This file is not a readable cue profile.');}
  if(!exact(value,['format','version','cues'])||value.format!==FORMAT||value.version!==1)throw new Error('This file is not a supported Silent Commands cue profile.');
  const cues=bankFrom(value.cues,true);
  if(!Object.keys(cues).length)throw new Error('This profile has no trained words.');
  return cues;
}
export function readCueStore(storage){
  try{
    const raw=storage.getItem(CUE_PROFILE_KEY);if(raw===null)return{cues:empty(),yesLocal:false};
    if(raw.length>MAX_PROFILE_BYTES)throw new Error('Too large');
    const value=JSON.parse(raw);if(!exact(value,['version','cues','yesLocal'])||value.version!==1||typeof value.yesLocal!=='boolean')throw new Error('Unsupported');
    const cues=bankFrom(value.cues,true);return{cues,yesLocal:value.yesLocal&&!!cues.yes};
  }catch{return{cues:empty(),yesLocal:false,unavailable:true};}
}
export function writeCueStore(storage,cues,yesLocal){
  try{const clean=bankFrom(cues,false);
    const raw=JSON.stringify({version:1,cues:clean,yesLocal:yesLocal===true&&!!clean.yes});
    if(raw.length>MAX_PROFILE_BYTES)return false;
    if(Object.keys(clean).length)storage.setItem(CUE_PROFILE_KEY,raw);else storage.removeItem(CUE_PROFILE_KEY);
    return true;
  }catch{return false;}
}
