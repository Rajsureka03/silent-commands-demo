import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workspaceRead,GMAIL_SCOPE,PHOTOS_SCOPE} from '../workspace-read.mjs';
function setup(scope,reply){let conf,opts;const calls=[];const service=workspaceRead({clientId:'demo.apps.googleusercontent.com',scope,name:'fixture',oauth:()=>({initTokenClient(c){conf=c;return{requestAccessToken(o){opts=o;}};}}),request:async(u,o)=>{calls.push([new URL(u),o]);return reply?.(u,o)||Response.json({});}});
  const grant=(sc=scope)=>{service.connect();assert.equal(conf.scope,scope);assert.deepEqual(opts,{prompt:'select_account',include_granted_scopes:false});conf.callback({scope:sc,access_token:'mock-readonly',expires_in:3600});};return {service,calls,grant};}
test('Gmail grants only the specific metadata scope and always requires explicit functional invocation',async()=>{
  const {service,calls,grant}=setup(GMAIL_SCOPE,(u)=>new URL(u).pathname.endsWith('/messages')?Response.json({messages:[{id:'abc_123'},{id:'https://invalid'}]}):Response.json({internalDate:'1592110000000',payload:{headers:[{name:'From',value:'Example'},{name:'Subject',value:'Metadata only'}],body:{data:'IGNORE'}},snippet:'IGNORE'}));
  grant('https://www.googleapis.com/auth/gmail.modify');assert(!service.connected());
  try{grant();assert(service.connected());assert.equal(calls.length,0);assert.deepEqual(await service.inbox(),[{sender:'Example',subject:'Metadata only',when:1592110000000}]);assert.equal(calls.length,2);const [[list],[one,opts]]=calls;
    assert.equal(list.searchParams.get('labelIds'),'INBOX');assert.equal(list.searchParams.get('maxResults'),'5');assert(!list.searchParams.has('q'));assert.equal(one.searchParams.get('format'),'metadata');assert.deepEqual(one.searchParams.getAll('metadataHeaders'),['From','Subject']);assert.equal(one.searchParams.get('fields'),'internalDate,payload(headers(name,value))');assert.equal(opts.method,'GET');assert.equal(opts.cache,'no-store');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,'Bearer mock-readonly');
  }finally{service.forget();}
});
test('Photos picker provides up to only six selected items, no media bytes until explicitly requested',async()=>{
  let ready=false;const {service,calls,grant}=setup(PHOTOS_SCOPE,(u,o)=>{const url=new URL(u);if(o.method==='POST')return Response.json({id:'test_123',pickerUri:'https://photos.google.com/picker/test_123'});if(url.pathname.includes('/sessions/'))return Response.json({mediaItemsSet:ready});if(url.pathname.includes('/mediaItems'))return Response.json({mediaItems:[{type:'PHOTO',mediaFile:{filename:'Example.jpg',mimeType:'image/jpeg',baseUrl:'https://lh3.googleusercontent.com/p/example'}}]});return new Response('placeholder',{headers:{'Content-Type':'image/jpeg'}});});
  try{grant();assert.equal(calls.length,0);assert.equal(await service.startPicker(),'https://photos.google.com/picker/test_123');assert.equal(calls[0][0].href,'https://photospicker.googleapis.com/v1/sessions');assert.deepEqual(JSON.parse(calls[0][1].body),{pickingConfig:{maxItemCount:'6'}});
    assert.equal(await service.picked(),null);assert.equal(calls.length,2);ready=true;assert.deepEqual(await service.picked(),[{name:'Example.jpg',type:'Photo'}]);assert.equal(calls.length,4);assert.equal(calls[3][0].searchParams.get('sessionId'),'test_123');assert(!calls.some(([u])=>u.host==='lh3.googleusercontent.com'));
    assert.match(await service.thumbnail(0),/^blob:/);assert.equal(calls.at(-1)[0].href,'https://lh3.googleusercontent.com/p/example=w480-h480');assert.equal(calls.at(-1)[1].redirect,'error');
  }finally{service.forget();}
});
test('Photos rejects links off Google Photos and refuses requests with an invalid session',async()=>{
  const {service,calls,grant}=setup(PHOTOS_SCOPE,()=>Response.json({id:'test_123',pickerUri:'https://example.com/picker/test_123'}));try{grant();await assert.rejects(service.startPicker(),/supported Photos Picker/);await assert.rejects(service.picked(),/Start a Google Photos/);assert.equal(calls.length,1);}finally{service.forget();}
});
test('disconnect discards delayed Gmail results without fetching metadata',async()=>{
  let finish;const {service,calls,grant}=setup(GMAIL_SCOPE,()=>new Promise(resolve=>{finish=resolve;}));grant();const result=service.inbox();service.forget();finish(Response.json({messages:[{id:'abc'}]}));await assert.rejects(result,{name:'AbortError'});assert.equal(calls.length,1);
});
