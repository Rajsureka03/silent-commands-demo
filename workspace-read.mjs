export const GMAIL_SCOPE='https://www.googleapis.com/auth/gmail.metadata';
export const PHOTOS_SCOPE='https://www.googleapis.com/auth/photospicker.mediaitems.readonly';
const MAIL='https://gmail.googleapis.com/gmail/v1/users/me/messages';
const PICKER='https://photospicker.googleapis.com/v1';
const text=(x,n)=>typeof x==='string'?x.replace(/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g,' ').slice(0,n):'';
const safeId=x=>typeof x==='string'&&/^[\w-]{1,512}$/.test(x);
const photoType=x=>['image/jpeg','image/png','image/webp','image/gif','image/avif'].includes(x);
function pickerURL(value){
  const url=new URL(value);if(url.origin!=='https://photos.google.com'||url.username||url.password||url.hash||!url.pathname.startsWith('/picker/'))throw Error('Google did not return a supported Photos Picker link.');return url.href;
}
function imageURL(value){
  const url=new URL(value);if(url.origin!=='https://lh3.googleusercontent.com'||url.username||url.password||url.search||url.hash||url.pathname.length<2)throw Error('Google did not return a supported photo preview.');
  url.pathname+='=w480-h480';return url;
}
export function workspaceRead({clientId,scope,name,onState=()=>{},oauth=()=>globalThis.google?.accounts?.oauth2,request=(...args)=>fetch(...args),now=()=>Date.now()}){
  if(![GMAIL_SCOPE,PHOTOS_SCOPE].includes(scope))throw Error('Unsupported Google scope.');
  let current=null,epoch=0,pending=false,timer,popupTimer,active,selection=null,thumbURLs=[];
  const connected=()=>!!current&&current.until>now();
  function clearThumbnails(){thumbURLs.forEach(u=>URL.revokeObjectURL(u));thumbURLs=[];}
  function clearView(){active?.abort();active=null;selection=null;clearThumbnails();}
  function forget(message=`${name} is disconnected in this tab.`){++epoch;current=null;pending=false;clearTimeout(timer);clearTimeout(popupTimer);clearView();onState(false,message);}
  function connect(){
    if(pending)return;
    const api=oauth();if(!api?.initTokenClient)throw Error('Enable Google authorization first.');
    forget(`Choose your account and review ${name} permission in Google.`);
    const version=epoch;pending=true;
    const fail=m=>{if(epoch===version)forget(m);};
    popupTimer=setTimeout(()=>fail('Google authorization timed out. Try again.'),120000);
    try{api.initTokenClient({client_id:clientId,scope,include_granted_scopes:false,callback:reply=>{
      if(epoch!==version||!pending)return;
      const scopes=String(reply?.scope||'').trim().split(/\s+/),ttl=Math.min(Number(reply?.expires_in)-15,3600)*1000;
      if(reply?.error||typeof reply?.access_token!=='string'||!reply.access_token||scopes.length!==1||scopes[0]!==scope||!Number.isFinite(ttl)||ttl<=15000)return fail(`Read-only ${name} permission was not granted. No data was read.`);
      pending=false;clearTimeout(popupTimer);current={token:reply.access_token,until:now()+ttl};timer=setTimeout(()=>fail(`${name} access expired. Reconnect when needed.`),ttl);onState(true,`${name} connected in this tab. Nothing was read.`);
    },error_callback:()=>fail('The Google window closed or was blocked. Try a normal browser tab.')}).requestAccessToken({prompt:'select_account',include_granted_scopes:false});}catch{fail('Could not open Google authorization.');}
  }
  async function run(fun){
    if(!connected()){forget(`${name} is not connected. Connect again to continue.`);throw Error(`Connect ${name} first.`);}
    if(active)throw Error('A request is already running.');
    const version=epoch,token=current.token,job=new AbortController();active=job;
    const timeout=setTimeout(()=>job.abort(),16000);
    const check=()=>{if(epoch!==version||job.signal.aborted)throw new DOMException('Request canceled','AbortError');};
    const hit=async(url,{method='GET',body}={})=>{
      check();const res=await request(url,{method,body:body===undefined?undefined:JSON.stringify(body),headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:job.signal});check();
      if(res.status===401){forget(`${name} access expired or was revoked. Reconnect to continue.`);throw Error('Access expired or was revoked.');}
      if(res.status===403)throw Error(`Google denied ${name} access. Check the account and Google permission.`);
      if(res.status===429)throw Error('Google rate-limited this request. Stop and try again later.');
      if(!res.ok)throw Error(`${name} could not load. Check the connection and try again.`);return res;
    };
    const json=async(url,opts)=>{const res=await hit(url,opts),data=await res.json();check();return data;};
    try{return await fun(json,hit,check);}finally{clearTimeout(timeout);if(active===job)active=null;}
  }
  async function inbox(){
    if(scope!==GMAIL_SCOPE)throw Error('Gmail permission is required.');
    return run(async json=>{
      const u=new URL(MAIL);u.search=new URLSearchParams({labelIds:'INBOX',maxResults:'5',fields:'messages(id),nextPageToken'});
      const page=await json(u),ids=(Array.isArray(page.messages)?page.messages:[]).slice(0,5).map(r=>r?.id).filter(safeId);
      return Promise.all(ids.map(async id=>{
        const u=new URL(`${MAIL}/${id}`);u.search=new URLSearchParams([['format','metadata'],['metadataHeaders','From'],['metadataHeaders','Subject'],['fields','internalDate,payload(headers(name,value))']]);
        const data=await json(u),headers=Array.isArray(data.payload?.headers)?data.payload.headers:[],pick=name=>headers.find(r=>String(r?.name).toLowerCase()===name)?.value;
        const stamp=Number(data.internalDate),when=Number.isFinite(stamp)&&stamp>0&&stamp<=8640000000000000?stamp:null;
        return {sender:text(pick('from'),180)||'Unknown sender',subject:text(pick('subject'),220)||'(No subject)',when};
      }));
    });
  }
  async function startPicker(){
    if(scope!==PHOTOS_SCOPE)throw Error('Google Photos permission is required.');
    clearView();return run(async json=>{
      const data=await json(`${PICKER}/sessions`,{method:'POST',body:{pickingConfig:{maxItemCount:'6'}}});
      if(!safeId(data.id))throw Error('Google did not return a valid Photos Picker session.');
      const href=pickerURL(data.pickerUri);selection={id:data.id,items:[],listed:false};return href;
    });
  }
  async function picked(){
    if(scope!==PHOTOS_SCOPE||!selection)throw Error('Start a Google Photos selection first.');
    if(selection.listed)return selection.items.map(({name,type})=>({name,type}));
    const s=selection;return run(async json=>{
      const session=await json(`${PICKER}/sessions/${s.id}`);if(session.mediaItemsSet!==true)return null;
      const u=new URL(`${PICKER}/mediaItems`);u.search=new URLSearchParams({sessionId:s.id,pageSize:'6',fields:'mediaItems(type,mediaFile(filename,mimeType,baseUrl))'});
      const data=await json(u);s.items=(Array.isArray(data.mediaItems)?data.mediaItems:[]).slice(0,6).map(row=>({type:row.type==='PHOTO'?'Photo':row.type==='VIDEO'?'Video':'Item',name:text(row.mediaFile?.filename,170)||'Unnamed item',mime:row.mediaFile?.mimeType,url:row.mediaFile?.baseUrl}));s.listed=true;
      return s.items.map(({name,type})=>({name,type}));
    });
  }
  async function thumbnail(index){
    if(scope!==PHOTOS_SCOPE||!selection?.listed)throw Error('Check your Google Photos selection first.');
    const row=selection.items[index];if(!row||row.type!=='Photo'||!photoType(row.mime))throw Error('This item cannot be previewed here.');
    const url=imageURL(row.url);return run(async (_json,hit,check)=>{
      const res=await hit(url),blob=await res.blob();check();if(blob.size>3145728||!photoType(blob.type))throw Error('This item cannot be previewed here.');
      const link=URL.createObjectURL(blob);thumbURLs.push(link);return link;
    });
  }
  function stopReading(){active?.abort();active=null;}
  return {connect,forget,connected,inbox,startPicker,picked,thumbnail,clearView,clearThumbnails,stopReading};
}
