import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTACTS_SCOPE, contactsAccess, parseCards, deviceCandidates} from '../contacts-access.mjs';
const clientId='123-example.apps.googleusercontent.com';
function make(opts={}){
  let config,prompt;const calls=[];const states=[];
  const oauth=()=>({initTokenClient(x){config=x;return {requestAccessToken(options){prompt=options;}}}});
  const request=async(u,i)=>{calls.push({u,i});return new Response(JSON.stringify(u.searchParams.get('query')?{results:[{person:{names:[{displayName:'Taylor Test'}],phoneNumbers:[{canonicalForm:'+15550101234'}],emailAddresses:[{value:'taylor@example.test'}]}}]}:{}),{headers:{'Content-Type':'application/json'}});};
  const c=contactsAccess({clientId,oauth,request,onState:x=>states.push(x),...opts});
  return {c,calls,states,config:()=>config,prompt:()=>prompt,grant:(scope=CONTACTS_SCOPE)=>config.callback({access_token:'synthetic',scope,expires_in:120})};
}
test('consent is contacts only and does not read. Explicit search uses a cache warmup and limited fields',async()=>{
  const a=make();try{a.c.connect();assert.equal(a.config().scope,CONTACTS_SCOPE);assert.equal(a.prompt().include_granted_scopes,false);a.grant();assert(a.c.connected());assert.equal(a.calls.length,0);await assert.rejects(a.c.search('x'),/2 to 80/);assert.equal(a.calls.length,0);
  assert.deepEqual(await a.c.search('Taylor'),[{name:'Taylor Test',tel:['+15550101234'],mail:['taylor@example.test']}]);
  assert.deepEqual(a.calls.map(({u,i})=>[u.origin,u.pathname,u.searchParams.get('query'),u.searchParams.get('readMask'),i.method,i.cache,i.credentials,i.redirect]),[
    ['https://people.googleapis.com','/v1/people:searchContacts','','names,phoneNumbers,emailAddresses','GET','no-store','omit','error'],
    ['https://people.googleapis.com','/v1/people:searchContacts','Taylor','names,phoneNumbers,emailAddresses','GET','no-store','omit','error']]);
  assert.equal(a.calls[1].i.headers.Authorization,'Bearer synthetic');assert(!a.calls[1].u.href.includes('synthetic'));
  }finally{a.c.forget();}
});
test('another, broader, or stale consent cannot connect Contacts',()=>{
  const a=make();a.c.connect();a.grant('https://www.googleapis.com/auth/calendar.events.owned.readonly');assert(!a.c.connected());a.c.connect();a.grant(`${CONTACTS_SCOPE} https://www.googleapis.com/auth/contacts`);assert(!a.c.connected());a.c.connect();const callback=a.config().callback;a.c.forget();callback({access_token:'synthetic',scope:CONTACTS_SCOPE,expires_in:120});assert(!a.c.connected());
});
test('disconnect cancels a read and cannot reveal late results',async()=>{
  let resolve;const a=make({request:()=>new Promise(r=>{resolve=r;})});a.c.connect();a.grant();const pending=a.c.search('Taylor');a.c.forget();resolve(new Response('{}'));await assert.rejects(pending,{name:'AbortError'});assert(!a.c.connected());
});
test('local vCard and device data return only valid selectable names and handles',()=>{
  const file='\ufeffBEGIN:VCARD\r\nVERSION:3.0\r\nFN:Alex\\, Jr\r\nitem1.TEL;TYPE=CELL:+1 (555) 010-1234\r\nTEL;VALUE=uri:tel:+15550101235\r\nitem2.EMAIL;TYPE=HOME:alex@exa\r\n mple.test\r\nNOTE:private\r\nPHOTO;ENCODING=b:fake\r\nEND:VCARD\r\n';
  assert.deepEqual(parseCards(file),[{name:'Alex, Jr',tel:['+15550101234','+15550101235'],mail:['alex@example.test']}]);
  assert.deepEqual(parseCards('BEGIN:VCARD\nFN:Invalid\nTEL:javascript:123456789\nEND:VCARD'),[]);
  assert.deepEqual(deviceCandidates([{name:['Taylor'],tel:['tel:+15550101234','+15550101234','+15550101234;ext=55'],email:['test@example.test','x\ny@example.test']}]),[{name:'Taylor',tel:['+15550101234'],mail:['test@example.test']}]);
  assert.deepEqual(parseCards('x'.repeat(131073)),[]);
});
test('explicit reconnect asks Google to reuse consent without broadening scope or searching',()=>{
  const a=make();try{a.c.connect({reuse:true});assert.deepEqual(a.prompt(),{prompt:'',include_granted_scopes:false});assert.equal(a.config().scope,CONTACTS_SCOPE);a.grant();assert(a.c.connected());assert.deepEqual(a.calls,[]);}finally{a.c.forget();}
});
