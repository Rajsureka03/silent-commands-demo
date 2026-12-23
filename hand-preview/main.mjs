import {POSES,createGestureGate} from './gesture-gate.mjs';
const $=id=>document.getElementById(id);
const video=$('video'), status=$('status'), camera=$('camera'), review=$('review');
const gate=createGestureGate();
let generation=0,stream=null,frame=0,task=null,loading=false,previous=-1,lastAt=0,lastFrame=0,proposal=null,timer=null;
function say(text){if(status.textContent!==text)status.textContent=text;}
const words={neutral:'Lower your hands out of view to get ready.',ready:'Ready. Hold one supported sign in view.',release:'Lower your hand briefly before the next sign.',multiple:'Show just one hand at a time.',unknown:'No supported sign yet. Try one of the three below.'};
async function model(){
  const {GestureRecognizer}=await import('./assets/gesture-runtime.mjs');
  const asset=name=>new URL('./assets/'+name,import.meta.url).href;
  return GestureRecognizer.createFromOptions({wasmLoaderPath:asset('vision-wasm.js'),wasmBinaryPath:asset('vision-wasm.wasm')},{baseOptions:{modelAssetPath:asset('gesture-recognizer-v1.task'),delegate:'CPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.6,minHandPresenceConfidence:.6,minTrackingConfidence:.6});
}
function clearPreview(text){clearTimeout(timer);timer=null;proposal=null;review.hidden=true;if(text)say(text);}
function suggest(key){
  const pose=POSES[key];
  if(!pose||document.hidden||!stream?.active||proposal)return;
  proposal=Object.freeze({color:pose.color,until:performance.now()+15000});
  $('previewTitle').textContent=`Change the practice color to ${pose.color.toLowerCase()}?`;
  $('previewDetail').textContent=`Detected: ${pose.name}. This is a local practice action.`;
  review.hidden=false;review.scrollIntoView({block:'nearest'});
  timer=setTimeout(()=>clearPreview('Preview expired. No color changed. Lower your hand to try again.'),15000);
  say('A sign matched. Check the preview below.');
}
function stop(message='Camera is off. Start it again when you’re ready.'){
  generation++;loading=false;cancelAnimationFrame(frame);frame=0;gate.reset();clearPreview();
  stream?.getTracks().forEach(track=>track.stop());stream=null;
  if(task){try{task.close();}catch{}task=null;}
  video.pause();video.srcObject=null;video.hidden=true;$('cameraOff').hidden=false;camera.textContent='Start hand tracking';say(message);
}
function loop(now,token){
  if(token!==generation||document.hidden||!stream?.active||!task)return;
  if(now-lastFrame>650){gate.reset();if(proposal)clearPreview('Camera paused. No color changed.');}
  if(video.readyState>=2&&video.currentTime!==previous&&now-lastAt>=90){
    previous=video.currentTime;lastAt=lastFrame=now;
    try{
      const raw=task.recognizeForVideo(video,now);
      // Use detected hands, including an unclassified second hand, for the one-hand check.
      const hands=raw.landmarks.map((_,i)=>raw.gestures[i]??[]);
      const hit=gate.feed(hands,now);
      if(hit.state==='match')suggest(hit.key);
      else if(!proposal)say(hit.state==='holding'?`Hold ${POSES[hit.key].name.toLowerCase()}…`:words[hit.state]);
    }catch{stop('Hand tracking stopped. Restart the camera or try a current browser.');return;}
  }
  frame=requestAnimationFrame(time=>loop(time,token));
}
async function start(){
  if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){say('Open the full HTTPS page in your phone browser to use the camera.');return;}
  if(document.hidden)return;
  const token=++generation;loading=true;camera.textContent='Cancel camera start';say('Allow camera access when asked. Microphone access is not needed.');
  try{
    const selected=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:480},height:{ideal:360}}});
    if(token!==generation||document.hidden){selected.getTracks().forEach(track=>track.stop());return;}
    stream=selected;for(const track of stream.getVideoTracks())track.addEventListener('ended',()=>{if(token===generation)stop('Camera was disconnected. Restart it to try again.');});
    video.srcObject=stream;await video.play();if(token!==generation)return;
    video.hidden=false;$('cameraOff').hidden=true;say('Loading the hand model. The first load may take a moment.');
    const engine=await model();if(token!==generation||document.hidden){engine.close();return;}
    task=engine;loading=false;camera.textContent='Stop camera';previous=-1;lastAt=0;lastFrame=performance.now();gate.reset();
    frame=requestAnimationFrame(time=>loop(time,token));
  }catch(error){
    if(token!==generation)return;
    stop(error?.name==='NotAllowedError'?'Camera permission was not granted. Allow camera access in browser settings and try again.':error?.name==='NotFoundError'?'No camera was found. Try a device with a front camera.':'Could not start hand tracking. Keep the app open and try a current version of Safari or Chrome.');
  }
}
camera.addEventListener('click',()=>{if(stream||loading)stop();else void start();});
$('cancel').addEventListener('click',()=>clearPreview('Canceled. No color changed. Lower your hand to try again.'));
$('approve').addEventListener('click',event=>{
  if(!event.isTrusted||!proposal||document.hidden||!stream?.active||performance.now()>=proposal.until||performance.now()-lastFrame>650)return;
  const {color}=proposal;clearPreview('Color changed after approval. Lower your hand to try again.');
  $('result').dataset.color=color.toLowerCase();$('resultText').textContent=`Approved color: ${color}.`;
});
addEventListener('pagehide',()=>stop());document.addEventListener('visibilitychange',()=>{if(document.hidden&&(loading||stream))stop('The camera stopped when you left this page. Start it again when ready.');});
