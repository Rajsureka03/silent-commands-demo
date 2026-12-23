import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CUE_PROFILE_KEY,MAX_PROFILE_BYTES,cleanCueExample,encodeCueProfile,decodeCueProfile,readCueStore,writeCueStore} from '../cue-profile.mjs';
const sample=(n=.045)=>({duration:499.5,sample:Array.from({length:14},(_,i)=>Array.from({length:6},(_,j)=>n*(i+1)/(j+1))),quality:{peak:42},degraded:false,note:'not portable'});
const values=()=>({yes:[sample(),sample(.044),sample(.045)]});
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
test('export includes only versioned normalized patterns, not device trust or other data',()=>{
  const text=encodeCueProfile(values()), parsed=JSON.parse(text);
  assert.equal(parsed.format,'silent-commands-cues');assert.equal(parsed.version,1);
  assert.deepEqual(Object.keys(parsed.cues.yes[0]).sort(),['duration','sample']);assert.equal(parsed.cues.yes[0].duration,500);assert(!text.includes('yesLocal'));assert(!text.includes('not portable'));
  assert.deepEqual(decodeCueProfile(text).yes,parsed.cues.yes);
});
test('disallows unrelated input, oversized buffers, unsafe names, near-empty examples, invalid and incomplete arrays',()=>{
  const model=()=>JSON.parse(encodeCueProfile(values()));
  for(const edit of [x=>x.version++,x=>x.cues.yes[0].sample[0].push(5),x=>x.cues.yes[0].sample[0][0]=100,x=>x.cues.yes[0].duration=20,x=>x.cues.yes.pop(),x=>x.cues.yes[0].unknown=true,x=>x.account='test',x=>x.cues.UNKNOWN=x.cues.yes,x=>x.cues.yes[0].sample.forEach(r=>r.fill(0))]){
    const v=model();edit(v);assert.throws(()=>decodeCueProfile(JSON.stringify(v)));
  }
  assert.throws(()=>decodeCueProfile('x'.repeat(MAX_PROFILE_BYTES+1)),/large/);
  assert.throws(()=>decodeCueProfile('{"format":"silent-commands-cues","version":1,"cues":{"__proto__":[]}}'),/unsupported/);
  assert.equal(cleanCueExample({...sample(),degraded:true}),null);
});
test('persistence and local silent YES trust reset, absent or corrupted storage fails closed',()=>{
  const store=memory();assert.equal(readCueStore(store).yesLocal,false);assert(writeCueStore(store,values(),true));assert(readCueStore(store).yesLocal);
  const imported=decodeCueProfile(encodeCueProfile(values()));assert(writeCueStore(store,imported,false));assert.equal(readCueStore(store).yesLocal,false);
  assert(writeCueStore(store,{},true));assert.equal(store.getItem(CUE_PROFILE_KEY),null);
  store.setItem(CUE_PROFILE_KEY,'{"version":2,"cues":{},"yesLocal":true}');assert(readCueStore(store).unavailable);assert(!readCueStore(store).yesLocal);
  assert.equal(writeCueStore({setItem:()=>{throw Error('quota');}},values(),true),false);
});
