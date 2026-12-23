import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarAccess, CALENDAR_SCOPE } from '../calendar-access.mjs';
function setup(){
  const state={init:null,options:null,reply:{},revoked:null,requests:[],status:200,messages:[],now:Date.parse('2027-01-05T15:30:00Z')};
  const gis={initTokenClient(options){state.init=options;return {requestAccessToken(value){state.options=value;}};},revoke(value,done){state.revoked=value;done({successful:true});}};
  const api=calendarAccess({clientId:'example.apps.googleusercontent.com',oauth:()=>gis,now:()=>state.now,onState:event=>state.messages.push(event),request:async(url,opts)=>{
    state.requests.push({url,opts});return {status:state.status,ok:state.status===200,json:async()=>state.reply};
  }});
  const grant=(overrides={})=>{api.connect();state.init.callback({access_token:'mock-not-a-real-token',expires_in:3600,scope:CALENDAR_SCOPE,...overrides});};
  return {state,api,grant};
}
test('blank client ID never connects',()=>assert.throws(calendarAccess({clientId:''}).connect,/not been set up/));
test('connect is read only, chooser first, and never fetches events automatically',async()=>{
  const {state,api,grant}=setup();await assert.rejects(api.readUpcoming(),/Connect/);grant();
  assert.equal(state.init.scope,CALENDAR_SCOPE);assert.equal(state.options.prompt,'select_account');assert.equal(state.options.include_granted_scopes,false);
  assert(api.connected());assert.deepEqual(state.requests,[]);await api.disconnect();assert.equal(state.revoked,'mock-not-a-real-token');assert(!api.connected());
});
test('denied, canceled, and wrong-scope popups leave no connection',()=>{
  const {state,api,grant}=setup();grant({scope:'openid email'});assert(!api.connected());
  grant({error:'access_denied'});assert(!api.connected());api.connect();state.init.error_callback({type:'popup_closed'});assert(!api.connected());
});
test('only the approved caller requests the primary calendar, with no caching or cookies',async()=>{
  const {state,api,grant}=setup();grant();try{
    state.reply={timeZone:'America/Chicago',nextPageToken:'mock-page',items:[{summary:'All day',start:{date:'2027-01-06'}},{summary:'Ignore canceled',status:'cancelled',start:{date:'2027-01-07'}}, {start:{dateTime:'2027-01-07T20:00:00-06:00'}}]};
    const data=await api.readUpcoming();const [{url,opts}]=state.requests;
    assert.equal(url.origin,'https://www.googleapis.com');assert.equal(url.pathname,'/calendar/v3/calendars/primary/events');
    assert.equal(url.searchParams.get('timeMin'),'2027-01-05T15:30:00.000Z');assert.equal(url.searchParams.get('timeMax'),'2027-01-12T15:30:00.000Z');
    assert.equal(url.searchParams.get('maxResults'),'12');assert.equal(url.searchParams.get('singleEvents'),'true');
    assert.equal(opts.method,'GET');assert.equal(opts.headers.Authorization,'Bearer mock-not-a-real-token');assert.equal(opts.cache,'no-store');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
    assert.deepEqual(data.items,[{title:'All day',date:'2027-01-06',dateTime:null},{title:'Untitled event',date:null,dateTime:'2027-01-07T20:00:00-06:00'}]);assert(data.more);
  }finally{api.forget();}
});
test('revocation or expiry must reconnect before any new read',async()=>{
  const {state,api,grant}=setup();grant();state.status=401;await assert.rejects(api.readUpcoming(),/expired/);assert(!api.connected());
  grant();state.now+=3650000;await assert.rejects(api.readUpcoming(),/Connect/);assert(!api.connected());assert.equal(state.requests.length,1);
});
test('late consent result cannot reconnect after tab forget',()=>{
  const {state,api}=setup();api.connect();const callback=state.init.callback;api.forget();callback({access_token:'late-token',expires_in:3600,scope:CALENDAR_SCOPE});assert(!api.connected());
});
test('explicit reconnect asks Google to reuse consent, with an account chooser fallback',()=>{
  const {state,api}=setup();api.connect({reuse:true});assert.deepEqual(state.options,{prompt:'',include_granted_scopes:false});
  state.init.error_callback({type:'popup_closed'});assert(!api.connected());api.connect();assert.equal(state.options.prompt,'select_account');assert.deepEqual(state.requests,[]);api.forget();
});
