export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events.owned.readonly';
const LIB = 'https://accounts.google.com/gsi/client';
const EVENTS = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const CLIENT_ID = /^[\w-]+\.apps\.googleusercontent\.com$/;
const scopeOK = reply => (reply.scope || '').split(/\s+/).includes(CALENDAR_SCOPE);
let library;

export function loadGoogleAuthorization(){
  if(globalThis.google?.accounts?.oauth2)return Promise.resolve(google.accounts.oauth2);
  if(library)return library;
  library=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    const fail=()=>{clearTimeout(timer);script.remove();reject(new Error('Google authorization could not load. Try again in your browser while online.'));};
    const timer=setTimeout(fail,12000);
    script.src=LIB;script.async=true;script.referrerPolicy='strict-origin-when-cross-origin';
    script.addEventListener('load',()=>{const api=globalThis.google?.accounts?.oauth2;if(!api){fail();return;}clearTimeout(timer);resolve(api);},{once:true});
    script.addEventListener('error',fail,{once:true});document.head.append(script);
  }).catch(e=>{library=null;throw e;});
  return library;
}

export function calendarAccess({clientId,oauth=()=>globalThis.google?.accounts?.oauth2,request=(...x)=>fetch(...x),now=()=>Date.now(),onState=()=>{}}){
  const configured=typeof clientId==='string'&&CLIENT_ID.test(clientId);
  let grant=null,epoch=0,popup=false,timer=null,popupTimer=null,active=null;
  const connected=()=>!!grant&&grant.until>now();
  function clear(message){
    ++epoch;popup=false;grant=null;clearTimeout(timer);clearTimeout(popupTimer);active?.abort();active=null;
    onState({status:'disconnected',message});
  }
  function connect({reuse=false}={}){
    if(!configured)throw new Error('Google Calendar access has not been set up.');
    if(popup)return;
    const google=oauth();if(!google?.initTokenClient)throw new Error('Open Google authorization first.');
    clear(reuse?'Checking your earlier permission with Google.':'Choose your account in the Google window.');
    const version=epoch;popup=true;
    const reject=(msg)=>{if(version===epoch)clear(msg);};
    popupTimer=setTimeout(()=>reject('Google authorization timed out. Try again.'),120000);
    try{
      const client=google.initTokenClient({
        client_id:clientId,scope:CALENDAR_SCOPE,include_granted_scopes:false,
        callback:reply=>{
          if(version!==epoch||!popup)return;
          clearTimeout(popupTimer);popup=false;
          if(reply?.error==='access_denied'){reject('Calendar access was not granted. You can still use the other actions.');return;}
          const seconds=Number(reply?.expires_in);
          if(reply?.error||typeof reply?.access_token!=='string'||!reply.access_token||!scopeOK(reply)||!Number.isFinite(seconds)||seconds<=30){
            reject('Could not connect with read-only Calendar permission. Check the account and try again.');return;
          }
          const ttl=Math.min(seconds-15,3600)*1000;
          grant={token:reply.access_token,until:now()+ttl};
          timer=setTimeout(()=>{if(version===epoch)clear('Google Calendar access expired. Connect again to view events.');},ttl);
          onState({status:'connected',message:'Google Calendar connected in this tab. No events have been loaded.'});
        },
        error_callback:err=>reject(err?.type==='popup_failed_to_open'?'The Google window was blocked. Try in Safari or Chrome and allow the popup.':'The Google window closed or failed. You can try again.')
      });
      // This must be called directly by the Connect click, not after an await.
      client.requestAccessToken({prompt:reuse?'':'select_account',include_granted_scopes:false});
    }catch{reject('Google authorization could not start. Try again in your browser.');}
  }
  async function disconnect(){
    const previous=grant?.token;
    clear('Google Calendar is disconnected in this tab.');
    const version=epoch;
    if(previous&&oauth()?.revoke)try{
      oauth().revoke(previous,response=>{
        if(!response?.successful&&version===epoch)onState({status:'disconnected',message:'Disconnected here. To remove Google permission too, open Google Account connections.'});
      });
    }catch{onState({status:'disconnected',message:'Disconnected here. To remove Google permission too, open Google Account connections.'});}
  }
  async function readUpcoming({signal}={}){
    if(!connected()){clear('Connect Google Calendar first.');throw new Error('Connect Google Calendar first.');}
    if(signal?.aborted)throw new DOMException('Aborted','AbortError');
    const version=epoch;
    active?.abort();const job=new AbortController();active=job;
    const cancel=()=>job.abort();signal?.addEventListener('abort',cancel,{once:true});
    const timeout=setTimeout(cancel,10000);
    try{
      const start=now(),url=new URL(EVENTS);
      url.search=new URLSearchParams({timeMin:new Date(start).toISOString(),timeMax:new Date(start+7*86400000).toISOString(),singleEvents:'true',orderBy:'startTime',showDeleted:'false',maxResults:'12',fields:'nextPageToken,timeZone,items(summary,start,end,status)'});
      const res=await request(url,{method:'GET',headers:{Authorization:`Bearer ${grant.token}`,Accept:'application/json'},cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:job.signal});
      if(version!==epoch||job.signal.aborted)throw new DOMException('Aborted','AbortError');
      if(res.status===401){clear('Google Calendar access expired or was revoked. Connect again.');throw new Error('Calendar access expired or was revoked. Connect again.');}
      if(res.status===403)throw new Error('Google denied Calendar access. Check the permission, API setup, and account policy.');
      if(!res.ok)throw new Error('Google Calendar could not load. Check the connection and try again.');
      const data=await res.json();
      if(version!==epoch||job.signal.aborted)throw new DOMException('Aborted','AbortError');
      return {zone:typeof data.timeZone==='string'?data.timeZone:null,more:!!data.nextPageToken,items:(Array.isArray(data.items)?data.items:[]).filter(e=>e?.status!=='cancelled'&&(e?.start?.date||e?.start?.dateTime)).slice(0,12).map(e=>({title:typeof e.summary==='string'?e.summary.slice(0,220):'Untitled event',date:e.start.date||null,dateTime:e.start.dateTime||null}))};
    }finally{clearTimeout(timeout);signal?.removeEventListener('abort',cancel);if(active===job)active=null;}
  }
  return {configured,connected,connect,disconnect,readUpcoming,forget:()=>clear('Google Calendar disconnected in this tab.')};
}
