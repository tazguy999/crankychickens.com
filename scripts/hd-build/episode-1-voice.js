// ══ VOICE ENGINE (Web Speech API) ══
// Each character gets a pitch/rate personality. Device voices vary — that's part of the charm.
const VOICE_PROFILES={
  'SCRATCHY':   {pitch:0.7, rate:0.95},
  'PEARL':      {pitch:1.5, rate:1.15},
  'EL JAGUAR':  {pitch:0.5, rate:0.85},
  'AUNT BARB':  {pitch:1.2, rate:0.9},
  'REGINALD':   {pitch:0.85,rate:0.7},
  'CRAB':       {pitch:1.3, rate:0.8},
  'NARRATOR':   {pitch:1.0, rate:0.92},
};
// Pin each character to an accent, so every device casts the same voices.
// The five accents and their order come from the reference phone (see /voice-check.html).
const CC_ACCENTS=['en-au','en-gb','en-us','en-gb','en-us'];
const CC_FALLBACK={'en-au':['en-gb','en-us'],'en-gb':['en-au','en-us'],'en-ng':['en-gb','en-us'],'en-us':['en-gb','en-au']};
function ccPickVoice(who,pool){
  if(!pool||!pool.length)return null;
  const h=Math.abs(who.split('').reduce((a,ch)=>a+ch.charCodeAt(0),0));
  const want=CC_ACCENTS[h%CC_ACCENTS.length];
  const tries=[want].concat(CC_FALLBACK[want]||[]);
  for(const loc of tries){
    const m=pool.filter(v=>(v.lang||'').replace('_','-').toLowerCase()===loc);
    if(m.length)return m.find(v=>/google/i.test(v.name))||m[0];
  }
  return pool[h%pool.length];
}
let voicePool=[];
function loadVoices(){
  voicePool=(speechSynthesis.getVoices()||[]).filter(v=>v.lang&&v.lang.startsWith('en'));
}
if('speechSynthesis' in window){
  loadVoices();
  speechSynthesis.onvoiceschanged=loadVoices;
}
function speakLine(who,text){
  if(!voicesOn||!('speechSynthesis' in window))return;
  // Kevin only barks — the sfx handles him
  if(who==='KEVIN')return;
  // Strip stage directions like (to the rake) and asterisk actions like *GASP*
  let clean=text.replace(/\([^)]*\)/g,'').replace(/\*[^*]*\*/g,'').trim();
  if(!clean||clean==='...')return;
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(clean);
  const prof=VOICE_PROFILES[who]||{pitch:1,rate:1};
  u.pitch=prof.pitch;u.rate=prof.rate;u.volume=0.9;
  // Spread characters across available device voices for variety
  if(voicePool.length>0){
    const pv=ccPickVoice(who,voicePool);if(pv)u.voice=pv;
  }
  if(!u.lang)u.lang=(u.voice&&u.voice.lang?u.voice.lang.replace('_','-'):'en-US');speechSynthesis.speak(u);
}
function stopSpeech(){if('speechSynthesis' in window)speechSynthesis.cancel();}
