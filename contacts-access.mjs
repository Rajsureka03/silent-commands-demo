export const CONTACTS_SCOPE='https://www.googleapis.com/auth/contacts.readonly';
const ENDPOINT='https://people.googleapis.com/v1/people:searchContacts';
const MAX_HITS=10;
const str=x=>typeof x==='string'?x.trim():'';
export function normalPhone(raw){
  const s=str(raw).replace(/^tel:/i,'').replace(/[\s().-]/g,'');return /^\+?[0-9]{7,15}$/.test(s)?s:'';
}
export function normalEmail(raw){
  const s=str(raw).replace(/^mailto:/i,'');return s.length<=160&&/^[a-z\d.!'+_-]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(s)&&!/[\r\n]/.test(s)?s:'';
}
function cleanName(x){return str(x).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/ +/g,' ').slice(0,45);}
export function candidate(name,phones,emails){
  const tel=[...new Set((Array.isArray(phones)?phones:[]).map(normalPhone).filter(Boolean))].slice(0,12);
  const mail=[...new Set((Array.isArray(emails)?emails:[]).map(normalEmail).filter(Boolean))].slice(0,12);
  return tel.length||mail.length?{name:cleanName(name),tel,mail}:null;
}
export function deviceCandidates(rows){return (Array.isArray(rows)?rows:[]).slice(0,MAX_HITS).map(x=>candidate(x?.name?.[0],x?.tel,x?.email)).filter(Boolean);}
const unescapeCard=s=>s.replace(/\\([nN,;\\])/g,(_,c)=>/^n$/i.test(c)?' ':c);
export function parseCards(body){
  if(typeof body!=='string'||body.length>131072)return [];
  const rows=body.replace(/^\uFEFF/,'').replace(/\r\n|\r/g,'\n').replace(/\n[ \t]/g,'').split('\n');
  let active=null;const out=[];
  for(const row of rows){
    if(/^BEGIN:VCARD\s*$/i.test(row)){active={name:'',tel:[],mail:[]};continue;}
    if(/^END:VCARD\s*$/i.test(row)){
      if(active){const pick=candidate(active.name,active.tel,active.mail);if(pick)out.push(pick);active=null;}
      if(out.length===MAX_HITS)break;continue;
    }
    if(!active)continue;
    const cut=row.indexOf(':');if(cut<0)continue;
    const meta=row.slice(0,cut),key=meta.split(';')[0].split('.').at(-1).toUpperCase();
    if(/ENCODING=(?:BASE64|B|QUOTED-PRINTABLE)/i.test(meta))continue;
    const value=unescapeCard(row.slice(cut+1));
    if(key==='FN'&&!active.name)active.name=value;
    if(key==='TEL')active.tel.push(value);
    if(key==='EMAIL')active.mail.push(value);
  }
  return out;
}
function googleCandidates(rows){
  return (Array.isArray(rows)?rows:[]).slice(0,MAX_HITS).map(r=>{
    const p=r?.person;
    return candidate(p?.names?.[0]?.displayName,Array.isArray(p?.phoneNumbers)?p.phoneNumbers.map(x=>x?.canonicalForm||x?.value):[],Array.isArray(p?.emailAddresses)?p.emailAddresses.map(x=>x?.value):[]);
  }).filter(Boolean);
}
export function contactsAccess({clientId,oauth=()=>globalThis.google?.accounts?.oauth2,request=(...args)=>fetch(...args),now=()=>Date.now(),onState=()=>{}}){
  let grant=null, epoch=0, inPopup=false, expires=null, popupTimer=null, active=null;
  function connected(){return !!grant&&grant.until>now();}
  function cancelSearch(){if(active)active.abort();active=null;}
  function clear(message){epoch++;grant=null;inPopup=false;cancelSearch();clearTimeout(expires);clearTimeout(popupTimer);onState({status:'disconnected',message});}
  function connect({reuse=false}={}){
    if(inPopup)return;
    if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId||''))throw new Error('Google Contacts is not configured.');
    const api=oauth();if(!api?.initTokenClient)throw new Error('Enable the Google Contacts connection first.');
    clear(reuse?'Checking your earlier permission with Google.':'Choose your account and review the read-only permission in Google.');const version=epoch;inPopup=true;
    const fail=message=>{if(version===epoch)clear(message);};
    popupTimer=setTimeout(()=>fail('Google Contacts authorization timed out. Try again.'),120000);
    try{
      const client=api.initTokenClient({client_id:clientId,scope:CONTACTS_SCOPE,include_granted_scopes:false,callback:reply=>{
        if(!inPopup||version!==epoch)return;
        const scopes=new Set(str(reply?.scope).split(/\s+/));const seconds=Number(reply?.expires_in);
        if(reply?.error||scopes.size!==1||!scopes.has(CONTACTS_SCOPE)||!str(reply?.access_token)||!Number.isFinite(seconds)||seconds<=30){fail('Read-only Contacts permission was not granted. No contacts were read.');return;}
        inPopup=false;clearTimeout(popupTimer);const ttl=Math.min(seconds-15,3600)*1000;
        grant={token:reply.access_token,until:now()+ttl};expires=setTimeout(()=>fail('Google Contacts access expired. Reconnect to search again.'),ttl);
        onState({status:'connected',message:'Google Contacts is connected in this tab. Nothing has been read.'});
      },error_callback:()=>fail('The Google window closed or was blocked. Try a normal browser tab.')});
      client.requestAccessToken({prompt:reuse?'':'select_account',include_granted_scopes:false});
    }catch{fail('Could not open Google Contacts authorization. Try again.');}
  }
  async function search(raw){
    const query=str(raw);if(query.length<2||query.length>80)throw new Error('Enter 2 to 80 characters to search.');
    if(!connected()){clear('Connect Google Contacts first.');throw new Error('Connect Google Contacts first.');}
    const version=epoch,token=grant.token;
    cancelSearch();const job=new AbortController();active=job;let timedOut=false;const timeout=setTimeout(()=>{timedOut=true;job.abort();},12000);
    const assertActive=()=>{if(job.signal.aborted||version!==epoch)throw new DOMException('Aborted','AbortError');};
    const read=async(q,size)=>{
      const url=new URL(ENDPOINT);url.search=new URLSearchParams({query:q,pageSize:String(size),readMask:'names,phoneNumbers,emailAddresses'});
      const response=await request(url,{method:'GET',headers:{Authorization:`Bearer ${token}`,Accept:'application/json'},signal:job.signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'});
      assertActive();
      if(response.status===401){clear('Google Contacts permission expired or was revoked. Reconnect to search.');throw new Error('Google Contacts permission expired or was revoked.');}
      if(response.status===403)throw new Error('Google denied the read. Check Contacts permission and try again.');
      if(!response.ok)throw new Error('Google Contacts could not load. Try again.');
      return response;
    };
    try{
      // Google documents an empty-query cache warmup before the user-requested search.
      const warmup=await read('',1);await warmup.body?.cancel();assertActive();
      const response=await read(query,MAX_HITS);const data=await response.json();assertActive();return googleCandidates(data.results);
    }catch(e){if(timedOut&&version===epoch)throw new Error('Google Contacts timed out. Try again.');throw e;}finally{clearTimeout(timeout);if(active===job)active=null;}
  }
  return {connect,connected,search,cancelSearch,forget:message=>clear(message||'Contacts disconnected in this tab. Local copies stay until removed.')};
}
