// The detector reports guesses. A single hand, stable pose, and release are required.
export const POSES=Object.freeze({
  Thumb_Up:Object.freeze({name:'Thumbs up',color:'Blue',rgb:'#2459a8'}),
  Pointing_Up:Object.freeze({name:'One finger up',color:'Amber',rgb:'#b45c12'}),
  Victory:Object.freeze({name:'Two-finger V',color:'Violet',rgb:'#6639a8'})
});
export function createGestureGate({threshold=.65,hold=625,release=420,maxGap=480,minFrames=5}={}){
  let first=null,last=null,clear=null,candidate='',count=0,armed=false;
  function reset(){first=null;last=null;clear=null;candidate='';count=0;armed=false;}
  return {reset, feed(hands,t){
    if(!Number.isFinite(t))return {state:'neutral'};
    if(last!==null&&(t<=last||t-last>maxGap))reset();
    last=t;
    if(hands.length!==1){
      first=null;candidate='';count=0;
      if(hands.length>1){armed=false;clear=null;return {state:'multiple'};}
      clear??=t;
      if(t-clear>=release)armed=true;
      return {state:armed?'ready':'neutral'};
    }
    clear=null;
    const guess=hands[0]?.[0];
    if(!armed)return {state:'release'};
    if(!guess||!Object.hasOwn(POSES,guess.categoryName)||!Number.isFinite(guess.score)||guess.score<threshold){
      first=null;candidate='';count=0;return {state:'unknown'};
    }
    if(candidate!==guess.categoryName){candidate=guess.categoryName;first=t;count=0;}
    count++;
    if(count>=minFrames&&t-first>=hold){armed=false;const key=candidate;first=null;candidate='';count=0;return {state:'match',key};}
    return {state:'holding',key:candidate};
  }};
}
