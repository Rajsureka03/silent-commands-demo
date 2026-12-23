const cities=Object.freeze({
  dallas:Object.freeze({label:'Dallas, TX',lat:32.7767,lon:-96.797}),
  austin:Object.freeze({label:'Austin, TX',lat:30.2672,lon:-97.7431}),
  atlanta:Object.freeze({label:'Atlanta, GA',lat:33.749,lon:-84.388}),
  chicago:Object.freeze({label:'Chicago, IL',lat:41.8781,lon:-87.6298}),
  newyork:Object.freeze({label:'New York, NY',lat:40.7128,lon:-74.006}),
  sanfrancisco:Object.freeze({label:'San Francisco, CA',lat:37.7749,lon:-122.4194})
});
export const CITIES=Object.entries(cities).map(([key,{label}])=>Object.freeze({key,label}));
const bytes=s=>encodeURIComponent(s.toWellFormed?s.toWellFormed():s);
const bodyText=s=>s.replace(/\r\n?|\n/g,'\n');
export function draft(kind,input){
  if(kind==='weather'){
    if(!Object.hasOwn(cities,input.city))throw Error('Choose a city for this preview.');
    const {label,lat,lon}=cities[input.city];const url=new URL('https://api.open-meteo.com/v1/forecast');
    url.search=new URLSearchParams({latitude:lat,longitude:lon,current:'temperature_2m,apparent_temperature,weather_code',temperature_unit:'fahrenheit'});
    return Object.freeze({kind,city:label,href:url.href});
  }
  if(!['text','email'].includes(kind))throw Error('Choose a supported task.');
  const to=(input.to||'').trim(),body=bodyText(input.body||'');
  if(!body.trim()||body.length>700||/[\x00-\x08\x0b-\x1f\x7f]/.test(body.replace(/\n/g,'')))throw Error('Enter a message of 1 to 700 characters.');
  if(kind==='text'){
    const phone=to.replace(/[ ().-]/g,'');
    if(!/^\+[1-9]\d{6,14}$/.test(phone))throw Error('Enter one phone number with its country code, such as +1 for the U.S.');
    return Object.freeze({kind,to:phone,body,href:`sms:${phone}`});
  }
  if(to.length>254||!/^[A-Za-z0-9_+%-]+(?:\.[A-Za-z0-9_+%-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(to))throw Error('Enter one email address, with no display name or extra recipients.');
  const subject=(input.subject||'').trim();
  if(subject.length>140||/[\x00-\x1f\x7f]/.test(subject))throw Error('Enter a one-line subject of up to 140 characters.');
  const href=`mailto:${bytes(to).replace('%40','@')}?subject=${bytes(subject)}&body=${bytes(body.replace(/\n/g,'\r\n'))}`;
  return Object.freeze({kind,to,subject,body,href:href.length<=1800?href:null});
}
const weatherCode=Object.freeze({0:'Clear',1:'Mostly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',48:'Freezing fog',51:'Light drizzle',53:'Drizzle',55:'Heavy drizzle',56:'Freezing drizzle',57:'Freezing drizzle',61:'Light rain',63:'Rain',65:'Heavy rain',66:'Freezing rain',67:'Freezing rain',71:'Light snow',73:'Snow',75:'Heavy snow',77:'Snow grains',80:'Light showers',81:'Showers',82:'Heavy showers',85:'Snow showers',86:'Snow showers',95:'Thunderstorms',96:'Thunderstorms with hail',99:'Thunderstorms with hail'});
export function weatherResult(payload){
  const c=payload?.current,u=payload?.current_units;
  if(!Number.isFinite(c?.temperature_2m)||!Number.isFinite(c?.apparent_temperature)||u?.temperature_2m!=='°F')throw Error('The weather provider did not return a current temperature.');
  return `${Math.round(c.temperature_2m)}°F, ${weatherCode[c.weather_code]||'conditions not reported'}. Feels like ${Math.round(c.apparent_temperature)}°F.`;
}
