import {createGestureGate} from './gesture-gate.mjs';
import {average,faceFeatures,MouthGate,assessPracticeTake,classify,neutralNoise} from './mouth-core.mjs';
import {CITIES,draft,weatherResult} from './actions.mjs';
const $=id=>document.getElementById(id), video=$('video');
const labels={text:'Text draft',email:'Email draft',weather:'Weather'};
const words=['text','email','weather'];
const handLabels={Thumb_Up:{key:'text',title:'Thumbs up'},Victory:{key:'email',title:'Two-finger V'},Pointing_Up:{key:'weather',title:'One finger up'}};
const say=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text;};
const add=(parent,tag,text)=>{const item=document.createElement(tag);item.textContent=text;parent.append(item);return item;};
for(const {key,label} of CITIES){const option=add($('city'),'option',label);option.value=key;}
const handGate=createGestureGate();
const bank=Object.fromEntries(words.map(key=>[key,[]]));
let input='hands',stream,engine,loading=false,generation=0,raf,previous=-1,lastAt=0;
let stable=[],neutral=null,mouthGate=null,rec=null,lastTracking=0,mouthPresence=false;
let suggested=null,cueTimer=0,task=null,reviewed=null,reviewTimer=0,request=null;
const currentWord=()=>words.find(key=>bank[key].length<3);
const resetFace=()=>{mouthGate?.reset();mouthGate=null;neutral=null;stable=[];rec=null;lastTracking=0;mouthPresence=false;};
function clearCue(message){clearTimeout(cueTimer);suggested=null;$('suggestion').hidden=true;if(message)say('status',message);}
function stop(message){
  ++generation;loading=false;cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());stream=null;
  if(engine){try{engine.close();}catch{}engine=null;}
  video.pause();video.srcObject=null;video.hidden=true;$('cameraOff').hidden=false;
  $('training').hidden=true;resetFace();handGate.reset();clearCue();say('camera',input==='hands'?'Start hand tracking':'Start mouth tracking');
  say('status',message??'Camera is off. Turn it on when you’re ready.');
}
function setInput(next){
  if(input===next)return;input=next;stop(next==='hands'?'Hold one supported hand sign, then lower it out of view.':'Center your face in good light. Record three practice samples per word.');
  $('hints').hidden=next!=='hands';for(const key of ['hands','mouth'])$(key).setAttribute('aria-pressed',String(key===next));
}
for(const key of ['hands','mouth'])$(key).addEventListener('click',()=>setInput(key));
function cue(key,description){
  if(!Object.hasOwn(labels,key)||suggested||task||document.hidden||!stream?.active)return;
  suggested=key;$('suggestion').hidden=false;say('cueTitle',`Start ${key==='weather'?'a weather check':`a ${labels[key].toLowerCase()}`}?`);
  say('cueDetail',description+'. This only selects a task.');say('status','Check the suggested task.');
  cueTimer=setTimeout(()=>clearCue('Suggestion expired. Try another cue when ready.'),15000);
  $('suggestion').scrollIntoView({block:'nearest'});
}
function handFrame(now){
  const raw=engine.recognizeForVideo(video,now);const hands=raw.landmarks.map((_,i)=>raw.gestures[i]??[]);
  const hit=handGate.feed(hands,now);const pose=handLabels[hit.key];
  if(hit.state==='match'&&pose)cue(pose.key,`Detected: ${pose.title}`);
  if(suggested)return;
  const status={ready:'Ready. Hold one sign about a second.',neutral:'Lower both hands briefly to get ready.',unknown:'No supported sign yet. Try one of the signs below.',multiple:'Only one hand at a time, please.',release:'Lower your hand out of view between signs.'};
  say('status',hit.state==='holding'?`Hold ${pose.title.toLowerCase()}…`:status[hit.state]||'Ready for a sign.');
}
function renderTraining(note){
  const key=currentWord();$('training').hidden=!key;
  if(!key)return;
  say('trainingText',`${key.toUpperCase()} · ${bank[key].length} of 3 samples${note?'. '+note:''}`);
  $('record').disabled=!neutral||Boolean(rec)||!mouthPresence;
}
function mouthFrame(now){
  const raw=engine.detectForVideo(video,now);const f=faceFeatures(raw.faceLandmarks[0],video.videoWidth,video.videoHeight,false);
  const key=currentWord();
  if(!f||f.partial){
    const wasRecording=!!rec;rec=null;mouthGate?.reset();mouthPresence=false;if(!neutral)stable=[];
    if(now-lastTracking>1000){stable=[];neutral=null;mouthGate=null;}
    if(suggested)clearCue();renderTraining(wasRecording?'Face tracking stopped. Try recording again.':'Keep your eyes and mouth fully in view.');
    say('status','Keep your eyes and mouth in frame in good light.');return;
  }
  mouthPresence=true;lastTracking=now;
  if(!neutral){
    stable.push({values:f.values,time:now});say('status','Hold still with your lips relaxed.');
    if(stable.at(-1).time-stable[0].time<950||stable.length<9){renderTraining('Wait for the camera to get ready.');return;}
    const data=stable.map(x=>x.values),center=average(data),noise=neutralNoise(data,center);stable=[];
    if(noise>.020)return;
    neutral=center;mouthGate=new MouthGate(neutral,Math.max(.020,noise*2.6+.008),2700);
    renderTraining('Tap Record a sample. Wait for Go, mouth the word, then relax.');
    if(!key)say('status','Ready. Silently mouth TEXT, EMAIL or WEATHER.');return;
  }
  if(key){
    if(!rec){$('record').disabled=false;say('status','Camera ready for mouth practice.');return;}
    const event=mouthGate.feed(f.values,now);
    if(now>rec.end||event?.rejected||event&&now<rec.go){rec=null;mouthGate.reset();renderTraining('Try again. Start relaxed, wait for Go, and end relaxed.');return;}
    if(!event){renderTraining(now>=rec.go?'Go. Mouth it once, then relax.':'Relax. Get ready…');return;}
    const result=assessPracticeTake(bank[key],event);bank[key]=result.keep;rec=null;mouthGate.reset();
    renderTraining(result.retry||(result.done?'Practice this next word.':'Sample kept. Record another.'));
    say('status',currentWord()?'Camera ready for mouth practice.':'Ready. Silently mouth TEXT, EMAIL or WEATHER.');return;
  }
  const event=mouthGate.feed(f.values,now);
  if(!event){if(!suggested)say('status','Ready. Silently mouth TEXT, EMAIL or WEATHER.');return;}
  const result=classify(event,bank);
  if(result?.key&&!result.alternatives.length)cue(result.key,`Mouth cue: ${result.key.toUpperCase()}`);
  else say('status','No clear match. Rest your lips and try again.');
}
$('record').addEventListener('click',()=>{
  if(input!=='mouth'||!engine||!mouthPresence||!neutral||rec||!currentWord())return;
  const now=performance.now();mouthGate.reset();rec={go:now+850,end:now+4900};renderTraining('Relax. Get ready…');
});
async function detector(mode){
  const {FaceLandmarker,GestureRecognizer}=await import('./assets/vision-runtime.mjs');
  const asset=name=>new URL('./assets/'+name,import.meta.url).href;
  const files={wasmLoaderPath:asset('vision-wasm.js'),wasmBinaryPath:asset('vision-wasm.wasm')};
  const options={baseOptions:{modelAssetPath:asset(mode==='hands'?'gesture-recognizer-v1.task':'face-landmarker.task'),delegate:'CPU'},runningMode:'VIDEO'};
  return mode==='hands'?GestureRecognizer.createFromOptions(files,{...options,numHands:2,minHandDetectionConfidence:.60,minHandPresenceConfidence:.60,minTrackingConfidence:.60}):FaceLandmarker.createFromOptions(files,{...options,numFaces:1,minFaceDetectionConfidence:.62,minFacePresenceConfidence:.62,minTrackingConfidence:.65});
}
async function start(){
  if(task){say('status','Clear the active task before starting the camera.');return;}
  if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){say('status','Open the full HTTPS page in your phone browser to use the camera.');return;}
  const token=++generation,mode=input;loading=true;say('camera','Cancel camera start');say('status','Allow camera access when asked. No microphone needed.');
  try{
    const selected=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:480},height:{ideal:360}}});
    if(token!==generation||document.hidden){selected.getTracks().forEach(t=>t.stop());return;}
    stream=selected;for(const t of stream.getVideoTracks())t.addEventListener('ended',()=>{if(token===generation)stop('Camera was disconnected. Try starting again.');});
    video.srcObject=stream;await video.play();if(token!==generation)return;
    video.hidden=false;$('cameraOff').hidden=true;say('status','Loading the on-device model…');
    const running=await detector(mode);if(token!==generation||document.hidden){running.close();return;}
    engine=running;loading=false;say('camera','Stop camera');handGate.reset();resetFace();previous=-1;lastAt=performance.now();
    const loop=now=>{
      if(token!==generation||document.hidden||!stream?.active)return;
      if(now-lastAt>700){handGate.reset();resetFace();clearCue('Camera paused. Bring the subject back into view.');}
      if(now-lastAt>=(mode==='hands'?90:42)&&video.readyState>=2&&video.currentTime!==previous){
        previous=video.currentTime;lastAt=now;
        try{if(mode==='hands')handFrame(now);else mouthFrame(now);}catch{stop('Tracking stopped. Restart the camera to try again.');return;}
      }
      raf=requestAnimationFrame(loop);
    };
    raf=requestAnimationFrame(loop);
  }catch(error){if(token===generation)stop(error?.name==='NotAllowedError'?'Camera permission was not granted. You can still choose a task by touch.':'Could not start the camera model. Try a current browser, or choose a task by touch.');}
}
$('camera').addEventListener('click',()=>{if(stream||loading)stop();else void start();});
$('ignore').addEventListener('click',()=>clearCue('Ignored. No task opened.'));
function clearReview(){
  clearTimeout(reviewTimer);request?.abort();request=null;reviewed=null;$('confirm').hidden=true;$('details').replaceChildren();$('open').removeAttribute('href');$('weatherCredit').hidden=true;say('actionStatus','');
}
function clearTask(){clearReview();task=null;$('task').hidden=true;for(const id of ['to','subject','message','city'])$(id).value='';say('validation','');}
function pick(key){
  if(!Object.hasOwn(labels,key))return;
  stop('Camera off while you review the task.');clearTask();task=key;$('task').hidden=false;$('edit').hidden=false;$('manual').open=false;
  $('toWrap').hidden=$('bodyWrap').hidden=key==='weather';$('subjectWrap').hidden=key!=='email';$('cityWrap').hidden=key!=='weather';
  $('to').inputMode=key==='text'?'tel':'email';$('to').placeholder=key==='text'?'+1 followed by the phone number':'name@example.com';
  say('taskTitle',labels[key]);$('task').scrollIntoView({block:'start'});
}
$('useCue').addEventListener('click',event=>{if(event.isTrusted&&suggested)pick(suggested);});
for(const b of document.querySelectorAll('button[data-task]'))b.addEventListener('click',event=>{if(event.isTrusted)pick(b.dataset.task);});
for(const id of ['discard','close'])$(id).addEventListener('click',clearTask);
$('revise').addEventListener('click',()=>{clearReview();$('edit').hidden=false;});
const field=(name,value)=>{add($('details'),'dt',name);add($('details'),'dd',value);};
$('reviewTask').addEventListener('click',event=>{
  if(!event.isTrusted||!task||document.hidden)return;
  let frozen;try{frozen=draft(task,{to:$('to').value,subject:$('subject').value,body:$('message').value,city:$('city').value});}catch(error){say('validation',error.message);return;}
  clearReview();reviewed=frozen;$('edit').hidden=true;$('confirm').hidden=false;
  $('copy').hidden=frozen.kind==='weather';$('open').hidden=frozen.kind==='weather';$('fetchWeather').hidden=frozen.kind!=='weather';
  if(frozen.kind==='weather'){
    field('City',frozen.city);say('handoff','Check Weather sends this city’s coordinates to Open-Meteo. The phone’s location permission isn’t used.');
  }else{
    field('To',frozen.to);if(frozen.kind==='email')field('Subject',frozen.subject||'(no subject)');field('Message',frozen.body);
    if(frozen.kind==='text'){
      $('open').href=frozen.href;say('open','Open Messages');say('handoff','Copy the reviewed message, open Messages, then paste and tap Send yourself. The phone number opens without the message text.');
    }else{
      $('open').href=frozen.href||`mailto:${encodeURIComponent(frozen.to).replace('%40','@')}`;
      say('open','Open mail app');say('handoff',frozen.href?'Your default mail app should open the draft. Review the sender and details there and tap Send yourself.':'This draft is too long to pass in a mail link. Copy the message, then open your mail app and paste it. Type the subject if needed.');
    }
  }
  reviewTimer=setTimeout(()=>{if(reviewed===frozen){clearReview();$('edit').hidden=false;say('validation','Review expired. Check the details again.');}},120000);
});
$('open').addEventListener('click',event=>{if(!event.isTrusted||!reviewed||document.hidden||reviewed.kind==='weather')event.preventDefault();});
$('copy').addEventListener('click',async event=>{
  if(!event.isTrusted||!reviewed?.body||document.hidden)return;
  const frozen=reviewed;
  try{await navigator.clipboard.writeText(frozen.body);if(reviewed===frozen)say('actionStatus','Copied. Paste into your composer, check the recipient, and tap Send when ready.');}
  catch{if(reviewed===frozen)say('actionStatus','Copy was not available. Select and copy the message above.');}
});
$('fetchWeather').addEventListener('click',async event=>{
  const frozen=reviewed;if(!event.isTrusted||frozen?.kind!=='weather'||request||document.hidden)return;
  const controller=new AbortController();request=controller;const timer=setTimeout(()=>controller.abort('timeout'),10000);
  say('actionStatus','Checking weather…');$('weatherCredit').hidden=true;
  try{const response=await fetch(frozen.href,{signal:controller.signal,credentials:'omit',cache:'no-store',redirect:'error'});if(!response.ok)throw Error('Weather provider returned an error.');const result=weatherResult(await response.json());if(reviewed===frozen&&!document.hidden){say('actionStatus',`${frozen.city}: ${result}`);$('weatherCredit').hidden=false;}}
  catch{if(reviewed===frozen&&!document.hidden)say('actionStatus','Weather could not load. Try Check weather again.');}
  finally{clearTimeout(timer);if(request===controller)request=null;}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)return;if(stream||loading)stop('Camera stopped when you left this page.');request?.abort();});
addEventListener('pagehide',()=>{stop();clearTask();});
