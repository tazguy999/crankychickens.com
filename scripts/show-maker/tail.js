
// ════════════════════════════════════════════════════════════════════
//  THE SHOW MAKER
//  The writer returns a story as plain data. cook() checks every field
//  against the lists below and builds scenes for the engine above.
//  The writer never sends code, and nothing it sends is used as markup.
// ════════════════════════════════════════════════════════════════════
let KID='Cannon Master';   // the byline; the page sets it
Object.assign(WHO,{'PENGUIN':'penguin','THE MONSTER':'monster','MONSTER':'monster','SNOWMAN':'snowman','ELEPHANT':'elephant','WAFFLE':'waffle'});
Object.assign(VOICE_PROFILES,{'PENGUIN':{pitch:1.1,rate:0.85},'THE MONSTER':{pitch:0.3,rate:0.8},'MONSTER':{pitch:0.3,rate:0.8}});
Object.assign(TALLM,{monster:100,snowman:60,elephant:48,penguin:40});
BGS.city=function(){city(0,{},true,false);};
BGS.cityDusk=function(){city(0,{},true,true);};

const CAST={
  scratchy:['SCRATCHY','the cranky rooster, the hero'],
  pearl:['PEARL','the cheerful, clever hen'],
  kevin:['KEVIN','the dog. He only ever says "Bark." He loves sticks'],
  jaguar:['EL JAGUAR','the villain. Very dramatic. His plans always backfire'],
  barb:['AUNT BARB','the stern aunt hen who makes everybody clean up'],
  king:['KING SQUIRRELINGTON','the squirrel king'],
  nut:['NUT','the squirrel king\'s helper'],
  penguin:['PENGUIN','a calm penguin'],
  monster:['THE MONSTER','a big green monster, any size'],
  dragon:['THE DRAGON','a dragon'],
  mouse:['THE MOUSE','a tiny mouse'],
  goat:['THE GOAT','a floating ghost goat'],
  rat:['PIE RAT','a pirate rat who loves pie'],
  graydorn:['GRAYDORN','a brave kid hero'],
  charlie:['CHARLIESCOPE','a kid hero who knows dragons'],
  wagon:['THE WAGON','a fearsome wagon that only roars'],
  waffle:[null,'a giant waffle (does not talk)'],
  snowman:[null,'a snowman (does not talk)'],
  elephant:[null,'an elephant (does not talk)'],
  box:[null,'a mystery box'],door:[null,'a door'],sticks:[null,'a pile of sticks'],trophy:[null,'a trophy'],
  popcorn:[null,'popcorn'],plant:[null,'a plant in a pot'],pencil:[null,'a giant pencil'],chair:[null,'a chair']
};
const BG_INFO={farmDay:'the farm, daytime',farmNight:'the farm at night',city:'the city (buildings can be knocked over)',cityDusk:'the city at sunset',
  space:'outer space',shipInt:'inside a spaceship',throne:'the squirrel king\'s throne room',studio:'El Jaguar\'s lair',
  dessert:'a desert made of dessert',sea:'the deck of a pirate ship',spooky:'a spooky hill at night',stage:'a theater stage',
  snowDay:'the farm in snow',snowNight:'the snowy farm at night',premiere:'an outdoor movie night',blank:'a blank notebook page'};
const MUSIC=['theme','calm','adventure','villain','spooky','heart','stomp','battle','pirate','western','spacey','showtime','none'];
const SFX=['pop','zap','boing','whoosh','roar','thunder','splash','sneeze','munch','clap','fanfare','win','sad','alarm','pew','boo','cluck','launch'];
const HATS=['cowboy','helmet','pirate','tophat','beret','santa','crown'];
const MOMENTS={gold:'something wonderful appears',menace:'something scary wakes up',blast:'a big blast',hero:'the hero arrives',heart:'a warm moment',finale:'fireworks',show:'showtime',portal:'pulled through a portal'};
const NATIVE_S={monster:1,waffle:1,rat:1,boat:1,blooper:1,pencil:1};
const LIMITS={scenes:8,lines:14,text:150,cast:6};

function str(v,max){let t=String(v==null||typeof v==='object'?'':v).replace(/[<>*_`#]/g,'').replace(/\s+/g,' ').trim();if(t.length>max){t=t.slice(0,max);const i=t.lastIndexOf(' ');if(i>max*0.6)t=t.slice(0,i);}return t;}
function num(v,lo,hi,d){v=+v;return isFinite(v)?Math.max(lo,Math.min(hi,v)):d;}
function list(v){return Array.isArray(v)?v:(v==null?[]:[v]);}

// ── one scene, from data ──
function cookScene(s){
  const bg=BG_INFO[s.bg]?s.bg:'farmDay',music=MUSIC.indexOf(s.music)>=0?s.music:'theme';
  const cast=[],seen={};
  function add(c){const k=String(c.who||'').toLowerCase();if(!CAST[k]||seen[k]||cast.length>=LIMITS.cast)return;seen[k]=1;
    let fx=c.x;if(!isFinite(+fx)||c.x==null||c.x===''){let best=-1;[320,180,460,100,540,250,390].forEach(px=>{const d=Math.min.apply(null,cast.map(a=>Math.abs(a.x-px)).concat([999]));if(d>best){best=d;fx=px;}});}
    cast.push({k:k,x:num(fx,50,590,320),fc:c.left?-1:1,hat:HATS.indexOf(c.hat)>=0&&HATM[k]?c.hat:null,hidden:!!c.hidden,z0:num(c.size,0.25,5,1)});}
  list(s.cast).forEach(c=>{if(c&&typeof c==='object')add(c);});
  const rows=[],extra=[],clean=[];
  list(s.lines).slice(0,LIMITS.lines).forEach(l=>{if(!l||typeof l!=='object')return;
    let who=str(l.who,24).toUpperCase()||'NARRATOR';const text=str(l.text,LIMITS.text);if(!text)return;
    if(who!=='NARRATOR'){const k=WHO[who];if(!k||!CAST[k]||!CAST[k][0])who='NARRATOR';else if(!seen[k])add({who:k});}
    const ids=o=>Object.keys(o&&typeof o==='object'&&!Array.isArray(o)?o:{}).map(k=>k.toLowerCase()).filter(k=>seen[k]);
    const x={},e={};
    const go={};ids(l.go).forEach(k=>{go[k]=num(l.go[k],-80,720,320);});if(Object.keys(go).length)x.go=go;
    const sh=list(l.show).map(v=>String(v).toLowerCase()).filter(k=>seen[k]);if(sh.length)x.show=sh;
    const hi=list(l.hide).map(v=>String(v).toLowerCase()).filter(k=>seen[k]);if(hi.length)x.hide=hi;
    const hat={};ids(l.hat).forEach(k=>{if(HATM[k])hat[k]=HATS.indexOf(l.hat[k])>=0?l.hat[k]:null;});if(Object.keys(hat).length)x.hat=hat;
    if(SFX.indexOf(l.sfx)>=0)x.sfx=l.sfx;
    if(l.shake)x.shake=1;if(l.flash)x.flash=1;
    const card=str(l.card,40).toUpperCase();if(card)x.card=card;
    const sz={};ids(l.size).forEach(k=>{sz[k]=num(l.size[k],0.25,5,1);});if(Object.keys(sz).length)e.size=sz;
    if(MOMENTS[l.moment])e.moment=[l.moment,seen[String(l.on||'').toLowerCase()]?String(l.on).toLowerCase():null];
    if(/^city/.test(bg)&&l.knock)e.knock=num(l.knock,1,8,1)-1;
    rows.push([who,text,x]);extra.push(e);
    const c={who:who,text:text};['go','show','hide','hat','sfx','shake','flash','card'].forEach(k=>{if(x[k]!==undefined)c[k]=x[k]===1?true:x[k];});if(e.size)c.size=e.size;if(e.moment){c.moment=e.moment[0];if(e.moment[1])c.on=e.moment[1];}if(e.knock!==undefined)c.knock=e.knock+1;clean.push(c);});
  if(!rows.length)return null;
  const sc=M({bg:bg,music:music,cast:cast,script:rows});
  sc.sizes=[];sc.falls={};
  sc.lines.forEach((ln,i)=>{const e=extra[i];
    if(e.size)Object.keys(e.size).forEach(id=>sc.sizes.push({t:ln.t+0.15,id:id,z:e.size[id]}));
    if(e.knock!==undefined&&!sc.falls[e.knock]){sc.falls[e.knock]=[ln.t+0.3,e.knock<4?-1:1];sc.events.push({t:ln.t+0.9,sfx:'thunder'});}
    if(e.moment){const F=OFX[e.moment[0]],t0=ln.t+ln.d*0.1,id=e.moment[1],prev=sc.over;
      sc.over=function(lt){if(prev)prev.call(sc,lt);const p=lt-t0;if(p<0||p>=F.dur)return;let x=W/2,y=220;const a=id&&sc.byId[id];if(a&&!a.hidden){x=a.x;y=a.y-30*(a.s||1);}
        ctx.save();if(F.dim)oWash('rgba(10,6,28,A)',F.dim*clamp01(p/0.18)*clamp01((F.dur-p)/0.7));F.draw(p,x,y,{});ctx.restore();ctx.globalAlpha=1;};
      oEvents(F.cue({}).map(n=>[n[0]+t0,n[1]]),Math.ceil(t0+F.dur+3)).forEach(ev=>sc.events.push(ev));
      sc.dur=Math.max(sc.dur,Math.ceil(t0+F.dur+0.4));}});
  if(/^city/.test(bg)){const dusk=bg==='cityDusk';sc.fx=function(lt){city(lt,sc.falls,true,dusk);};}
  sc.clean={bg:bg,music:music,cast:cast.map(a=>{const c={who:a.k,x:Math.round(a.x)};if(a.fc<0)c.left=true;if(a.hat)c.hat=a.hat;if(a.hidden)c.hidden=true;if(a.z0!==1)c.size=a.z0;return c;}),lines:clean};
  return sc;}

// sizes are worked out from the time, so seeking back and forth always shows the right size
function applySizes(sc,lt){if(!sc.cast||!sc.byId)return;
  sc.cast.forEach(a=>{let z=a.z0||1;(sc.sizes||[]).forEach(h=>{if(h.id===a.id&&lt>=h.t)z=z+(h.z-z)*ease((lt-h.t)/0.9);});a.s=z;});}
function drawActors(sc,lt,talkId){(sc.cast||[]).forEach(a=>{if(a.hidden)return;const fn=DRAW[a.who];if(!fn)return;const talk=talkId===a.id,z=a.s||1,wrap=z!==1&&!NATIVE_S[a.who];
  ctx.save();if(wrap){ctx.translate(a.x,a.y);ctx.scale(z,z);ctx.translate(-a.x,-a.y);}
  if(fn===dChicken||fn===dHen)fn(a.x,a.y,fr_g,a.fc,talk,a._walk);
  else if(fn===dKevin)fn(a.x,a.y,fr_g,a.fc,a.excited||a._walk||talk);
  else fn(a.x,a.y,fr_g,a.fc,talk,a);
  if(a.hat&&HATM[a.who]){const h=HATM[a.who];hatDraw(a.hat,a.x+h[0]*a.fc,a.y+h[1],a.fc);}
  ctx.restore();a._x=a.x;a._y=a.y;});}

function dimAll(a){ctx.fillStyle='rgba(12,6,30,'+a+')';ctx.fillRect(0,0,W,H);}
function titleScene(title){const L=wrapText(title.toUpperCase(),18).slice(0,3),size=L.length>2?30:L.length>1?36:44;
  return {dur:4.2,music:'theme',events:[{t:0.3,sfx:'fanfare'}],fx(lt){BGS.farmDay();dimAll(0.62);
    const a=clamp01(lt/0.4)*clamp01((4.2-lt)/0.5);ctx.globalAlpha=a;
    txt('A '+KID.toUpperCase()+' MINISODE',W/2,96,14,'#bfffbf',true);
    L.forEach((s,i)=>oMetal(s,W/2,170+i*(size+10)-(L.length-1)*(size+10)/2+20,size,{sweep:(lt-0.8)/1.4-i*0.25}));
    ctx.globalAlpha=1;dKevin(W/2-40+Math.sin(lt*2)*6,H-36,fr_g,1,true);dChicken(W/2+40,H-36,fr_g,-1,false,false);}};}
function endScene(){return {dur:5,music:'theme',events:[{t:0.2,sfx:'win'}],fx(lt){BGS.farmNight();dimAll(0.45);
    const a=clamp01(lt/0.4);ctx.globalAlpha=a;oMetal('THE END',W/2,170,52,{sweep:(lt-0.6)/1.4});
    txt('Story by '+KID,W/2,222,18,'#fff6dc',true);ctx.globalAlpha=1;
    dChicken(250,GY,fr_g,1,false,false);dHen(320,GY,fr_g,1,false,false);dKevin(390,GY,fr_g,-1,true);}};}

let SHOW=null;   // the story now on screen, as checked data
function cook(story){
  const title=str(story&&story.title,60)||'A Cranky Minisode';
  const scenes=list(story&&story.scenes).slice(0,LIMITS.scenes).map(s=>s&&typeof s==='object'?cookScene(s):null).filter(Boolean);
  if(!scenes.length)throw new Error('no scenes');
  const out=[titleScene(title)].concat(scenes,[endScene()]);
  let acc=0;out.forEach(s=>{s.start=acc;acc+=s.dur;});
  SC=out;TOTAL=acc;T=0;lastSpokenLine=null;
  return {title:title,scenes:scenes.map(s=>s.clean),kept:list(story.kept).map(v=>str(v,160)).filter(Boolean).slice(0,12),added:list(story.added).map(v=>str(v,160)).filter(Boolean).slice(0,12)};}

// ── the waiting screen ──
const WAITS=['Scratchy is reading your idea...','Kevin is fetching sticks for it...','El Jaguar is practicing his evil laugh...','Pearl is painting the sets...','Aunt Barb is checking for mess...','Almost ready...'];
let mode='idle',waitT=0;
function idleScreen(dt){BGS.farmDay();
  if(mode==='cooking'){waitT+=dt;dimAll(0.35);
    const kx=W/2+Math.sin(waitT*1.6)*200,dir=Math.cos(waitT*1.6)>0?1:-1;dKevin(kx,GY,fr_g,dir,true);dChicken(120,GY,fr_g,1,false,false);dHen(520,GY,fr_g,-1,false,false);
    txt('MAKING YOUR SHOW',W/2,120,30,'#ffd24a',true);txt(WAITS[Math.floor(waitT/3.2)%WAITS.length],W/2,158,16,'#fff',true);
    for(let i=0;i<3;i++){ctx.globalAlpha=0.35+0.65*Math.abs(Math.sin(waitT*3-i*0.7));ell(W/2-24+i*24,190,6,6,'#ffd24a');}ctx.globalAlpha=1;}
  else{dChicken(250,GY,fr_g,1,false,false);dHen(330,GY,fr_g,-1,false,false);dKevin(420,GY,fr_g,-1,false);
    ctx.fillStyle='rgba(255,255,255,0.96)';ctx.beginPath();ctx.roundRect(150,150,236,54,12);ctx.fill();
    ctx.beginPath();ctx.moveTo(236,203);ctx.lineTo(246,216);ctx.lineTo(256,203);ctx.closePath();ctx.fill();
    txt('SCRATCHY',200,168,9,'#cc5500',true);txt('What should happen today?',268,190,15,'#1a1a2e');}}

/*RENDER*/

function fmtTime(s){const m=Math.floor(s/60),ss=Math.floor(s%60);return m+':'+String(ss).padStart(2,'0');}
const $=id=>document.getElementById(id);
function updateUI(){$('seekFill').style.width=(SC.length?T/TOTAL*100:0)+'%';$('timeLbl').textContent=SC.length?fmtTime(T)+' / '+fmtTime(TOTAL):'0:00';}
function render(dt){if(mode==='show'&&SC.length)renderShow();else{fr_g++;ctx.clearRect(0,0,W,H);idleScreen(dt);updateUI();}}
function loop(ts){if(lastTs===null)lastTs=ts;const dt=Math.min(0.1,(ts-lastTs)/1000);lastTs=ts;
  if(playing&&mode==='show'){T+=dt;if(T>=TOTAL){T=TOTAL;playing=false;$('playBtn').textContent='↻ AGAIN';setMood('none');stopSpeech();}}
  render(dt);requestAnimationFrame(loop);}
function unlockSound(){try{ac();}catch(e){}try{if('speechSynthesis' in window){const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u);}}catch(e){}}
function setPlaying(p){if(mode!=='show'||!SC.length)return;ac();if(p&&T>=TOTAL){T=0;SC.forEach(s=>(s.events||[]).forEach(ev=>ev._fired=false));}
  playing=p;$('playBtn').textContent=playing?'⏸ PAUSE':'▶ PLAY';if(!playing){setMood('none');stopSpeech();}}
function jumpTo(t){T=Math.max(0,Math.min(TOTAL-0.01,t));stopSpeech();lastSpokenLine=null;SC.forEach(s=>{(s.events||[]).forEach(ev=>ev._fired=T-s.start>ev.t);});}
$('playBtn').addEventListener('click',()=>setPlaying(!playing));
C.addEventListener('click',()=>setPlaying(!playing));
$('muteBtn').addEventListener('click',()=>{muted=!muted;$('muteBtn').textContent=muted?'🔇':'🔊';});
$('voiceBtn').addEventListener('click',()=>{voicesOn=!voicesOn;$('voiceBtn').textContent=voicesOn?'🗣 ON':'🗣 OFF';if(!voicesOn)stopSpeech();});
$('fullBtn').addEventListener('click',()=>{try{const el=$('stageWrap');if(document.fullscreenElement)document.exitFullscreen();else if(el.requestFullscreen)el.requestFullscreen().catch(()=>{});else if(el.webkitRequestFullscreen)el.webkitRequestFullscreen();}catch(e){}});
const seekWrap=$('seekWrap');
function seekTo(cx){if(!SC.length)return;const r=seekWrap.getBoundingClientRect();jumpTo(Math.max(0,Math.min(1,(cx-r.left)/r.width))*TOTAL);}
seekWrap.addEventListener('click',e=>seekTo(e.clientX));
seekWrap.addEventListener('touchstart',e=>{e.preventDefault();seekTo(e.touches[0].clientX);},{passive:false});


// ── a ready-made show, so the player can be tried without the writer ──
const EXAMPLE={title:'The Forty-First Stick',scenes:[
 {bg:'farmDay',music:'calm',cast:[{who:'kevin',x:200},{who:'scratchy',x:320,left:true},{who:'sticks',x:120}],lines:[
  {who:'NARRATOR',text:'It was a quiet day on the farm. Kevin had forty sticks.'},
  {who:'KEVIN',text:'Bark.'},
  {who:'SCRATCHY',text:'He says forty is not enough.'},
  {who:'NARRATOR',text:'Nobody asked how Scratchy knew that.'}]},
 {bg:'studio',music:'villain',cast:[{who:'jaguar',x:220},{who:'box',x:420,hidden:true}],lines:[
  {who:'EL JAGUAR',text:'Behold! My Stick-o-tron 2000. It makes any stick bigger.',show:['box'],sfx:'pop',moment:'gold',on:'box'},
  {who:'EL JAGUAR',text:'I will make one stick so big that Kevin cannot carry it. Then he will be sad. It is a perfect plan.'},
  {who:'NARRATOR',text:'It was not a perfect plan.'}]},
 {bg:'farmDay',music:'adventure',cast:[{who:'kevin',x:160},{who:'scratchy',x:260},{who:'pearl',x:360,left:true},{who:'jaguar',x:520,left:true,hidden:true},{who:'sticks',x:440}],lines:[
  {who:'EL JAGUAR',text:'Surprise! Say goodbye to carrying sticks!',show:['jaguar'],sfx:'zap',flash:true},
  {who:'NARRATOR',text:'He missed the stick. He hit the dog.',size:{kevin:3.4},shake:true,sfx:'boing',card:'OOPS'},
  {who:'KEVIN',text:'Bark.'},
  {who:'PEARL',text:'He says he can carry all the sticks now!'},
  {who:'EL JAGUAR',text:'That is the opposite of my plan.',go:{jaguar:720}},
  {who:'SCRATCHY',text:'Forty-one sticks. I am counting the villain as a stick.',moment:'finale'}]}],
 kept:[],added:[]};

// ════════ the page ════════
// Four ways in: the maker (a tablet or computer), ?phone=LINK (a phone that is the eyes and ears),
// ?watch=ID (one show from Cranky Kids TV) and ?review=1 (Uncle Nick's pile).
const API='/.netlify/functions/show-maker',API_BG='/.netlify/functions/show-maker-background';
const Q=new URLSearchParams(location.search);
const PHONE=Q.get('phone'),WATCH=Q.get('watch'),REVIEW=Q.get('review')==='1';
const S={pic:null,busy:false,said:'',sent:{}};
function msg(t,bad){const m=$('msg');m.textContent=t||'';m.className=bad?'bad':'';}
function show(id,on){$(id).hidden=!on;}
function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||'null');if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v));}catch(e){}return null;}
function deviceId(){let d=store('cc_maker_device');if(typeof d!=='string'||!/^[a-z0-9]{16}$/.test(d)){d='';const a='abcdefghijklmnopqrstuvwxyz0123456789';for(let i=0;i<16;i++)d+=a[Math.floor(Math.random()*a.length)];store('cc_maker_device',d);}return d;}
const BYLINES=['Cannon Master','Dragon Scribe'];
(function(){const k=Q.get('kid');const pick=k==='dragon-scribe'?'Dragon Scribe':k==='cannon-master'?'Cannon Master':null;if(pick)store('cc_maker_kid',pick);const s=store('cc_maker_kid');KID=BYLINES.indexOf(s)>=0?s:'Cannon Master';})();
function setBusy(b){S.busy=b;['goBtn','tweakGo','demoBtn','newBtn','sendBtn','pGo'].forEach(i=>{if($(i))$(i).disabled=b;});document.querySelectorAll('.chip').forEach(c=>{c.disabled=b;});}
async function api(method,body,query,key){const o={method:method,headers:{}};if(body){o.body=JSON.stringify(body);o.headers['Content-Type']='application/json';}if(key)o.headers['x-mc-key']=key;
  let res;try{res=await fetch(API+(query||''),o);}catch(e){return {ok:false,error:'The farm could not be reached. Check the wifi.'};}
  let d=null;try{d=await res.json();}catch(e){}
  if(!d||typeof d!=='object')return {ok:false,status:res.status,error:'That did not work. Try again.'};d.status=res.status;return d;}

// ── my shows (kept on this device) ──
function shelf(){const a=store('cc_maker_shows');return Array.isArray(a)?a:[];}
function shelfSave(show,idea){const a=shelf().filter(x=>x&&x.show&&x.show.title!==show.title);a.unshift({show:show,idea:idea,by:KID,when:Date.now()});store('cc_maker_shows',a.slice(0,12));drawShelf();}
function tape(label,fn){const b=document.createElement('button');b.className='tape';b.textContent=label;b.addEventListener('click',fn);return b;}
function drawShelf(){const a=shelf(),box=$('shelfList');box.textContent='';show('shelf',a.length>0&&!PHONE&&!REVIEW&&!WATCH);
  a.forEach(it=>box.appendChild(tape('▶ '+str(it.show&&it.show.title,60),()=>{unlockSound();try{start(it.show,str(it.idea,3000),false,true,BYLINES.indexOf(it.by)>=0?it.by:KID);}catch(e){msg('That one would not open.',true);}})));}

function start(story,idea,save,autoplay,by){if(by)KID=by;const checked=cook(story);SHOW=checked;S.said=idea||'';mode='show';show('nick',false);
  show('after',!PHONE&&!WATCH&&!REVIEW);$('nowTitle').textContent=checked.title;$('sendBtn').textContent=S.sent[JSON.stringify(checked.scenes)]?'✅ SENT TO UNCLE NICK':'📨 SEND TO UNCLE NICK';
  if(save)shelfSave(checked,S.said);playing=false;$('playBtn').textContent='▶ PLAY';if(autoplay)setPlaying(true);$('stageWrap').scrollIntoView({behavior:'smooth',block:'start'});}

// ── asking the writers ──
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitFor(id){for(let i=0;i<190;i++){await sleep(i<20?1500:2500);const r=await api('GET',null,'?job='+encodeURIComponent(id));
    if(r.ok&&r.state==='done')return r.result;if(!r.ok&&r.status===404)return {problem:r.error};}
  return {problem:'The writers took too long over that one. Try again.'};}
function kick(r){try{fetch(API_BG,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({id:r.id,ticket:r.ticket}),keepalive:true}).catch(()=>{});}catch(e){}}
async function playJob(id){mode='cooking';waitT=0;playing=false;setMood('none');stopSpeech();$('stageWrap').scrollIntoView({behavior:'smooth',block:'start'});
  const res=await waitFor(id);
  if(res&&res.show){try{start(res.show,str(res.said,3000),true,true);msg(res.show.crossed?'A line or two got left out.':'');return true;}catch(e){}}
  mode=SHOW?'show':'idle';msg((res&&res.problem)||'That one did not work. Try again.',true);return false;}
async function make(body){if(S.busy)return;unlockSound();setBusy(true);msg('');
  try{body.device=deviceId();body.by=KID;body.checkup=checkup();const r=await api('POST',body);
    if(!r.ok){msg((r.error||'That did not work. Try again.')+' The Story Machine below always works.',r.status!==429);return;}
    kick(r);if(!(await playJob(r.id)))msg($('msg').textContent+' The Story Machine below always works.',true);}
  finally{setBusy(false);}}

async function picData(file){const url=URL.createObjectURL(file);try{const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src=url;});
    for(const [side,q] of [[1280,0.8],[1000,0.7],[800,0.6]]){const k=Math.min(1,side/Math.max(im.width,im.height)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.width*k));cv.height=Math.max(1,Math.round(im.height*k));
      const c2=cv.getContext('2d');c2.fillStyle='#fff';c2.fillRect(0,0,cv.width,cv.height);c2.drawImage(im,0,0,cv.width,cv.height);const d=cv.toDataURL('image/jpeg',q);if(d.length<590000)return d;}
    return null;}finally{URL.revokeObjectURL(url);}}
function wirePic(input,thumb,row,x){function clear(){S.pic=null;show(row,false);$(input).value='';$(thumb).removeAttribute('src');}
  $(input).addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;try{const d=await picData(f);if(!d)throw 0;S.pic=d;$(thumb).src=d;show(row,true);msg('');}catch(err){clear();msg('That picture would not open. Try another.',true);}});
  $(x).addEventListener('click',clear);return clear;}

// ── talking, where this browser can turn speech into words by itself ──
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec=null;
function wireMics(){document.querySelectorAll('.mic').forEach(b=>{if(!SR)return;b.hidden=false;const lab=b.querySelector('span');b.dataset.label=lab.textContent;
  b.addEventListener('click',()=>{if(rec){try{rec.stop();}catch(e){}return;}const to=$(b.dataset.to),base=to.value?to.value.trim()+' ':'';let fin='';
    try{rec=new SR();rec.lang='en-US';rec.interimResults=true;rec.continuous=false;
      rec.onresult=e=>{let inter='';for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i];if(r.isFinal)fin+=r[0].transcript+' ';else inter+=r[0].transcript;}to.value=(base+fin+inter).replace(/\s+/g,' ').trim();};
      rec.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed')msg('The microphone is switched off here. Type it instead.');};
      rec.onend=()=>{rec=null;b.classList.remove('on');lab.textContent=b.dataset.label;};
      b.classList.add('on');lab.textContent='LISTENING...';msg('');rec.start();}catch(e){rec=null;b.classList.remove('on');lab.textContent=b.dataset.label;msg('The microphone did not start. Type it instead.');}});});
  if(SR&&$('orType'))$('orType').hidden=false;}

  // A scan code, drawn by this page. One fixed size (version 5, 37 squares a side, lowest error correction, up to
  // 106 characters), which is all a link to this page needs. Returns rows of true (dark) and false, or null if too long.
  function scanCode(text) {
    var bytes = []; for (var i = 0; i < text.length; i++) { var ch = text.charCodeAt(i); if (ch > 126 || ch < 32) return null; bytes.push(ch); }
    var N = 37, DATA = 108, EC = 26; if (bytes.length > DATA - 2) return null;
    var bits = []; var put = function (v, n) { for (var b = n - 1; b >= 0; b--) bits.push((v >>> b) & 1); };
    put(4, 4); put(bytes.length, 8); bytes.forEach(function (b) { put(b, 8); });
    put(0, Math.min(4, DATA * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    var cw = []; for (i = 0; i < bits.length; i += 8) { var v = 0; for (var k = 0; k < 8; k++) v = (v << 1) | bits[i + k]; cw.push(v); }
    for (var pad = 0xEC; cw.length < DATA; pad ^= 0xEC ^ 0x11) cw.push(pad);
    var mul = function (x, y) { var z = 0; for (var b = 7; b >= 0; b--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> b) & 1) * x; } return z; };
    var gen = []; for (i = 0; i < EC - 1; i++) gen.push(0); gen.push(1);
    var rootv = 1; for (i = 0; i < EC; i++) { for (var j = 0; j < EC; j++) { gen[j] = mul(gen[j], rootv); if (j + 1 < EC) gen[j] ^= gen[j + 1]; } rootv = mul(rootv, 2); }
    var rem = []; for (i = 0; i < EC; i++) rem.push(0);
    cw.forEach(function (b) { var f = b ^ rem.shift(); rem.push(0); gen.forEach(function (c, x) { rem[x] ^= mul(c, f); }); });
    var all = cw.concat(rem);
    var m = [], fn = []; for (i = 0; i < N; i++) { m.push([]); fn.push([]); for (j = 0; j < N; j++) { m[i].push(false); fn[i].push(false); } }
    var set = function (x, y, dark) { m[y][x] = !!dark; fn[y][x] = true; };
    for (i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [N - 4, 3], [3, N - 4]].forEach(function (c) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var x = c[0] + dx, y = c[1] + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && x < N && y >= 0 && y < N) set(x, y, d !== 2 && d !== 4); }
    });
    for (var ay = -2; ay <= 2; ay++) for (var ax = -2; ax <= 2; ax++) set(30 + ax, 30 + ay, Math.max(Math.abs(ax), Math.abs(ay)) !== 1);
    var fmt = 1 << 3, r = fmt; for (i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);   // error level L, mask 0
    var f15 = ((fmt << 10) | r) ^ 0x5412, bit = function (n) { return ((f15 >>> n) & 1) === 1; };
    for (i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (i = 0; i < 8; i++) set(N - 1 - i, 8, bit(i));
    for (i = 8; i < 15; i++) set(8, N - 15 + i, bit(i));
    set(8, N - 8, true);
    var n = 0;
    for (var right = N - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < N; vert++) for (j = 0; j < 2; j++) {
        var x = right - j, up = ((right + 1) & 2) === 0, y = up ? N - 1 - vert : vert;
        if (!fn[y][x]) { if (n < all.length * 8) m[y][x] = ((all[n >>> 3] >>> (7 - (n & 7))) & 1) === 1; n++; }
      }
    }
    for (var yy = 0; yy < N; yy++) for (var xx = 0; xx < N; xx++) if (!fn[yy][xx] && (xx + yy) % 2 === 0) m[yy][xx] = !m[yy][xx];
    return m;
  }


// ════════ Coop Support for the kids ════════
// The page checks its own sound, voices and connection, says what it found in plain words, and can send that
// check-up to Uncle Nick. No model is asked anything.
const HELP_PICKS=['NO VOICES','NO SOUND','IT IS STUCK','THE PHONE WILL NOT LINK','SOMETHING ELSE'];
// The steps for each fix Scratchy can pick. The server holds the same ids (lib/show-maker.mjs FIXES).
const FIX_STEPS={
  sound_off:['Tap the button below.','Then play your show again.'],
  voices_off:['Tap the button below.','Then play your show again.'],
  wake_sound:['Tap TEST THE SOUND.','If you hear me, play your show again.'],
  volume:['Find the volume buttons on the side of the tablet.','Press the UP one five times.','Tap TEST THE SOUND.'],
  no_voice_device:['The words are in the bubbles, so you can still read the show.','To hear the voices, watch it on a phone or a computer.','Uncle Nick is working on this one.'],
  wifi:['Ask a grown-up to check the wifi.','Then try again.','While you wait, the Story Machine always works.'],
  stuck:['If Kevin is still running back and forth, wait for one whole minute.','Still stuck after two minutes? Start the page over.','Your shows are safe in MY SHOWS.'],
  reload:['Tap the button below to start the page over.','Your shows are safe in MY SHOWS.'],
  phone_rescan:['Tap USE A PHONE on the big screen.','Tap NEW CODE.','Point the phone camera at the new square.'],
  story_wrong:['Tap a CHANGE IT button under the show.','Or type what to change and tap CHANGE.','Or make it again and say more about what happens.'],
  drawing:['Take the picture again.','Hold the drawing flat, in bright light.','Fill the whole screen with it.'],
  cap:['The writers are done for today. More tomorrow.','You can still watch MY SHOWS.','And the Story Machine always works.'],
  talk_none:['This tablet cannot listen.','Tap USE A PHONE and talk to the phone instead.'],
  tell_nick:['I told Uncle Nick everything.','He will look when he can.','Until then, the Story Machine always works.']
};
let soundOpen=false;
addEventListener('pointerdown',()=>{if(!soundOpen){soundOpen=true;unlockSound();}else{try{ac();}catch(e){}}},true);   // a show sent from a phone starts with no tap, so the first tap anywhere opens the sound
function checkup(){const sy='speechSynthesis' in window;let v=[];try{v=sy?(speechSynthesis.getVoices()||[]):[];}catch(e){}
  return {sound:AC?AC.state:'none',speech:sy,voices:v.length,enVoices:v.filter(x=>x.lang&&x.lang.toLowerCase().indexOf('en')===0).length,talk:!!SR,muted:!!muted,voicesOn:!!voicesOn,
    touch:'ontouchstart' in window,w:innerWidth,h:innerHeight,mode:PHONE?'phone':mode,shows:shelf().length,linked:!!(PHONE||store('cc_maker_link'))};}
function bootHelp(){
  const H={farm:null,heard:null,pick:null};
  function row(good,label,text,fixLabel,fix){const r=el('div','chk '+(good===true?'good':good===false?'bad':'meh'));r.appendChild(el('span','dot',good===true?'✅':good===false?'❌':'➖'));
    const t=el('div','');t.appendChild(el('b','',label));t.appendChild(el('div','',text));if(fixLabel){const b=el('button','',fixLabel);b.addEventListener('click',()=>{fix();draw();});t.appendChild(b);}r.appendChild(t);return r;}
  function draw(){const c=checkup(),box=$('checks');box.textContent='';
    if(c.muted)box.appendChild(row(false,'SOUND','The sound is switched off.','TURN IT ON',()=>{muted=false;$('muteBtn').textContent='🔊';}));
    else if(H.heard===false)box.appendChild(row(false,'SOUND','You did not hear the test. Turn the volume up on the side of the tablet, then test again.'));
    else box.appendChild(row(c.sound==='running'||H.heard===true?true:null,'SOUND',c.sound==='running'||H.heard===true?'The sound is on.':'Tap TEST THE SOUND to wake it up.'));
    if(!c.voicesOn)box.appendChild(row(false,'VOICES','The voices are switched off.','TURN THEM ON',()=>{voicesOn=true;$('voiceBtn').textContent='🗣 ON';}));
    else if(!c.speech||c.voices===0)box.appendChild(row(false,'VOICES','This device has no talking voice of its own. The words still show in the bubbles. Tell Uncle Nick.'));
    else box.appendChild(row(true,'VOICES','This device has '+c.voices+' voice'+(c.voices===1?'':'s')+'.'));
    box.appendChild(row(H.farm,'THE FARM',H.farm===null?'Checking...':H.farm?'The farm can hear you.':'The farm cannot be reached. Check the wifi.'));
    if(!PHONE)box.appendChild(row(c.talk?true:null,'TALKING',c.talk?'This device can listen.':'This device cannot listen. Use a phone for talking.'));}
  function open(){show('help',true);H.farm=null;draw();$('help').scrollIntoView({behavior:'smooth',block:'start'});
    api('GET',null,'').then(r=>{H.farm=!!r.ok;draw();});[800,2200].forEach(ms=>setTimeout(()=>{if(!$('help').hidden)draw();},ms));}
  // Ask Scratchy: the kid says it in their own words, Scratchy picks one fix, the page shows its steps
  let thread=null;
  function machineBtn(){return (!PHONE&&!WATCH&&$('machine'))?['OPEN THE STORY MACHINE',()=>{show('help',false);$('machine').scrollIntoView({behavior:'smooth',block:'start'});}]:null;}
  const FIX_DO={sound_off:()=>['TURN THE SOUND ON',()=>{muted=false;$('muteBtn').textContent='🔊';draw();}],voices_off:()=>['TURN THE VOICES ON',()=>{voicesOn=true;$('voiceBtn').textContent='🗣 ON';draw();}],
    wake_sound:()=>['TEST THE SOUND',()=>$('testSound').click()],volume:()=>['TEST THE SOUND',()=>$('testSound').click()],
    stuck:()=>['START THE PAGE OVER',()=>location.reload()],reload:()=>['START THE PAGE OVER',()=>location.reload()],
    phone_rescan:()=>(!PHONE&&!WATCH)?['GET A NEW CODE',()=>{show('help',false);$('linkNew').click();}]:null,talk_none:()=>(!PHONE&&!WATCH)?['USE A PHONE',()=>{show('help',false);$('phoneBtn').click();}]:null,
    wifi:machineBtn,cap:machineBtn,tell_nick:machineBtn,no_voice_device:()=>null,story_wrong:()=>null,drawing:()=>null};
  function showFix(r,local){thread=local?null:r.thread;$('fixSay').textContent=r.say||'';const st=$('fixSteps');st.textContent='';(FIX_STEPS[r.fix]||[]).forEach(t=>st.appendChild(el('li','',t)));
    const d=FIX_DO[r.fix]?FIX_DO[r.fix]():null,b=$('fixDo');if(d){b.textContent=d[0];b.onclick=d[1];b.hidden=false;}else b.hidden=true;
    show('fixAsk',!local&&!r.done);show('fix',true);$('helpMsg').textContent=r.nick?'Uncle Nick knows now.':'';$('fix').scrollIntoView({behavior:'smooth',block:'nearest'});}
  function full(){const c=checkup();if(H.farm!==null)c.farm=H.farm;if(H.heard!==null)c.heardTest=H.heard;return c;}
  async function turn(body){$('askGo').disabled=true;$('fixYes').disabled=true;$('fixNo').disabled=true;$('helpMsg').textContent='Scratchy is thinking...';
    try{body.action='ask';body.checkup=full();const r=await api('POST',body);
      if(r.ok&&r.fix){showFix(r,false);}
      else if(r.ok&&r.done){show('fix',false);thread=null;$('helpMsg').textContent='Scratchy says: '+(r.say||'Good.');$('helpWords').value='';}
      else if(!r.status){showFix({fix:'wifi',say:'I cannot reach the farm. It might be the wifi.'},true);}
      else $('helpMsg').textContent=r.error||'That did not work. Tell a grown-up out loud.';}
    finally{$('askGo').disabled=false;$('fixYes').disabled=false;$('fixNo').disabled=false;}}
  function ask(){const w=str($('helpWords').value,300);if(!w){$('helpMsg').textContent='Tell Scratchy what is wrong first.';$('helpWords').focus();return;}turn({words:w,by:KID,agent:String(navigator.userAgent||'')});}
  $('askGo').addEventListener('click',ask);
  $('helpWords').addEventListener('keydown',e=>{if(e.key==='Enter')ask();});
  $('fixYes').addEventListener('click',()=>{if(thread)turn({thread:thread,worked:true});});
  $('fixNo').addEventListener('click',()=>{if(thread)turn({thread:thread,worked:false});});
  [['No voices','Nobody is talking. There are no voices.'],['No sound','There is no sound at all.'],['It is stuck','It is stuck and nothing is happening.'],['Phone will not link','The phone will not link to the big screen.'],['Wrong story','The story is not what I said.']].forEach(q=>{const b=el('button','chip',q[0].toUpperCase());b.addEventListener('click',()=>{$('helpWords').value=q[1];ask();});$('picks').appendChild(b);});
  $('helpBtn').addEventListener('click',open);
  $('helpClose').addEventListener('click',()=>show('help',false));
  $('testSound').addEventListener('click',()=>{soundOpen=true;unlockSound();const wasM=muted,wasV=voicesOn;muted=false;voicesOn=true;try{sfx('fanfare');}catch(e){}
    setTimeout(()=>{try{speakLine('SCRATCHY','Bawk. This is Scratchy. Can you hear me?');}catch(e){}muted=wasM;voicesOn=wasV;},900);show('heard',true);setTimeout(draw,400);});
  $('heardYes').addEventListener('click',()=>{H.heard=true;show('heard',false);draw();});
  $('heardNo').addEventListener('click',()=>{H.heard=false;show('heard',false);draw();});
  $('helpSend').addEventListener('click',async()=>{const w=str($('helpWords').value,300);if(!w){$('helpMsg').textContent='Type or say what is wrong first.';$('helpWords').focus();return;}$('helpSend').disabled=true;
    try{const r=await api('POST',{action:'help',by:KID,pick:'SOMETHING ELSE',words:w,checkup:full(),agent:String(navigator.userAgent||'')});
      $('helpMsg').textContent=r.ok?'Sent! Uncle Nick knows.':(r.error||'That did not send. Tell a grown-up out loud.');if(r.ok){$('helpWords').value='';}}
    finally{$('helpSend').disabled=false;}});
  show('helpBtn',true);if(Q.get('help')==='1')open();
}

// ════════ the Story Machine: when all else fails ════════
// Makes a show with no writer, no server and no wifi: the kid picks a hero, a bad guy, a place, a problem and an
// ending, and the page builds the show itself. Once the page is open it always works.
const M_HERO=[['scratchy','🐓','SCRATCHY'],['pearl','🐔','PEARL'],['kevin','🐶','KEVIN'],['graydorn','🦸','GRAYDORN'],['charlie','🐉','CHARLIESCOPE'],['penguin','🐧','PENGUIN'],['mouse','🐭','THE MOUSE']];
const M_BAD=[['jaguar','😼','EL JAGUAR'],['monster','👹','THE MONSTER'],['king','🐿️','THE SQUIRREL KING'],['rat','🏴‍☠️','PIE RAT'],['dragon','🔥','THE DRAGON'],['goat','👻','THE GHOST GOAT']];
const M_PLACE=[['farmDay','🌞','THE FARM'],['city','🏙️','THE CITY'],['space','🚀','SPACE'],['sea','⛵','A PIRATE SHIP'],['spooky','🦇','SPOOKY HILL'],['dessert','🍰','DESSERT DESERT'],['snowDay','⛄','SNOW'],['stage','🎭','A STAGE'],['farmNight','🌙','NIGHT TIME']];
const M_PLOT=[['giant','🦖','GETS GIANT'],['tiny','🐜','SHRINKS'],['sticks','🪵','STEALS THE STICKS'],['box','📦','MYSTERY BOX'],['race','🏁','A RACE'],['vanish','🫥','THINGS VANISH'],['hats','👑','THE BOSSY CROWN'],['pet','🦠','A PET GETS LOOSE']];
const M_END=[['bonk','💥','A BIG BONK'],['barb','🧹','AUNT BARB SHOWS UP'],['kevin','🦴','KEVIN FIXES IT'],['party','🎉','A PARTY'],['cliff','😱','TO BE CONTINUED']];
const M_LISTS={hero:M_HERO,bad:M_BAD,place:M_PLACE,plot:M_PLOT,end:M_END};
function machineShow(P,rnd){rnd=rnd||Math.random;const pick=a=>a[Math.floor(rnd()*a.length)];
  const h=P.hero,v=P.bad,bg=P.place,side=h==='kevin'?'pearl':'kevin',H=CAST[h][0],V=CAST[v][0],S=CAST[side][0],city=bg==='city';
  // Kevin only barks, so when he has a line somebody says what he meant
  const say=(k,text,x)=>k==='kevin'?[Object.assign({who:'KEVIN',text:'Bark.'},x||{}),{who:h==='kevin'?S:'NARRATOR',text:(h==='kevin'?'He says: ':'Kevin meant: ')+text}]:[Object.assign({who:CAST[k][0],text:text},x||{})];
  const N=(text,x)=>Object.assign({who:'NARRATOR',text:text},x||{});
  const tron=pick(['2000','3000','9000','2000 and a Half']),hn={scratchy:'Scratchy',pearl:'Pearl',kevin:'Kevin',graydorn:'Graydorn',charlie:'Charliescope',penguin:'the penguin',mouse:'the mouse'}[h],vn={jaguar:'El Jaguar',monster:'the monster',king:'King Squirrelington',rat:'Pie Rat',dragon:'the dragon',goat:'the ghost goat'}[v],cap=t=>t[0].toUpperCase()+t.slice(1);
  const open=pick(['It was a quiet day. Too quiet.','It was a normal day. That never lasts.','Nothing was happening. Then something happened.','Everybody was busy doing nothing.']);
  const music1=pick(['calm','theme']),A={who:h,x:230},B={who:side,x:130},C={who:v,x:470,left:true};
  let title,s1=[N(open)],s2=[],s3=[],cast2=[A,B,C],extra=[];
  if(P.plot==='giant'){title=cap(vn)+' Gets Giant';
    s1=s1.concat(say(v,'Behold! My Grow-o-tron '+tron+'. It makes anything bigger.',{sfx:'pop'}),say(v,'I will make myself a tiny bit bigger. Just a tiny bit.'),[N(pick(['It was not a tiny bit.','The dial only had one setting. The setting was "a lot".','Nobody had read the instructions.']),{size:{[v]:4},shake:true,sfx:'zap',flash:true,card:'BIG'})]);
    s2=[].concat(say(v,'I am enormous! Look at my enormous feet!',city?{knock:3}:{sfx:'thunder',shake:true}),say(h,'You are standing on my lunch.'),say(side,'Do something about this!'),[N(pick(['Things were getting squished.','It was a bad day to be small.','The ground did not enjoy this.']),city?{knock:6}:{shake:true})]);
    C.size=1;cast2=[A,B,Object.assign({},C,{size:4})];
  }else if(P.plot==='tiny'){title=cap(hn)+' Gets Tiny';
    s1=s1.concat(say(v,'Behold! My Shrink-o-tron '+tron+'.',{sfx:'pop'}),say(h,'Please do not point that at me.'),[N('It was pointed at '+hn+'.',{size:{[h]:0.35},sfx:'zap',flash:true,card:'OOPS'})]);
    s2=[].concat(say(v,'Ha! Now you are too small to stop me!'),say(h,'I can still hear you. You are very loud.'),say(side,'Where did '+hn+' go?'),[N(pick(['Being tiny had one good thing about it. Nobody saw what came next.','Tiny heroes are hard to step on. They are also hard to find.']),{go:{[h]:420}})]);
    cast2=[Object.assign({},A,{size:0.35}),B,C];
  }else if(P.plot==='sticks'){title='The Great Stick Robbery';extra=[{who:'sticks',x:60}];
    s1=s1.concat([N('Kevin had forty sticks. He had counted them twice.')],say(v,'Forty sticks. Soon they will be my sticks.',{sfx:'whoosh'}),[N('And then the sticks were gone.',{hide:['sticks'],sfx:'pop',card:'GONE'})]);
    s2=[].concat(say(side==='kevin'?'kevin':h,'Somebody took the sticks.'),say(v,'It was not me. I am holding these for a friend.',{show:['sticks']}),say(h,'Those are the sticks.'),[N(pick(['It was a very short mystery.','The bad guy was bad at hiding things.']))]);
    cast2=[A,B,C,{who:'sticks',x:550,hidden:true}];
  }else if(P.plot==='box'){title='The Mystery Box';extra=[{who:'box',x:380,hidden:true}];const inside=pick(['a smaller box','forty sticks','one single pretzel','a note that said "Gotcha"','another, angrier box']);
    s1=s1.concat([N('A mystery box arrived. Nobody had ordered it.',{show:['box'],sfx:'pop',moment:'gold',on:'box'})],say(h,'Do not open it.'),say(side,'We should open it.'),say(v,'That box is mine! Probably!',{sfx:'alarm'}));
    s2=[].concat(say(v,'Give me the box and nobody gets confused.'),say(h,'What is even in it?'),[N('Inside the box was '+inside+'.',{sfx:'boing',card:'HUH'})],say(v,'That is not what I ordered.'));
    cast2=[A,B,C,{who:'box',x:350}];
  }else if(P.plot==='race'){title='The Big Race';
    s1=s1.concat(say(v,'I challenge you to a race. First one to the other side wins.'),say(h,'Fine. No cheating.'),say(v,'I would never cheat.'),[N(cap(vn)+' was going to cheat.',{card:'READY  SET'})]);
    s2=[N('Go!',{go:{[h]:560,[v]:90},sfx:'launch',card:'GO'})].concat(say(v,'I am winning! I started early!'),say(side,'They went the wrong way.'),[N(pick(['Both of them ran the wrong way. It was a tie for last.','Nobody had said which side was the other side.']),{sfx:'sad'})]);
  }else if(P.plot==='vanish'){title='The Vanishing';
    s1=s1.concat(say(v,'Behold! My Vanish-o-tron '+tron+'. Watch this.',{sfx:'pop'}),[N('The sidekick vanished.',{hide:[side],sfx:'zap',flash:true})],say(h,'Bring them back.'),say(v,'I did not read that part of the instructions.'));
    s2=[].concat(say(v,'Let me try another button.',{sfx:'zap'}),[N('Now the bad guy vanished too.',{hide:[v],flash:true})],say(h,'Hello? Anybody?'),[N(pick(['It was very quiet. '+cap(hn)+' kind of liked it.','For one moment, it was peaceful.']),{show:[side,v],sfx:'boing',card:'POP'})]);
    cast2=[A,Object.assign({},B,{hidden:true}),C];
  }else if(P.plot==='hats'){title='The Bossy Crown';
    s1=s1.concat(say(v,'I found a crown. Whoever wears it is the boss of everything.',HATM[v]?{hat:{[v]:'crown'},sfx:'fanfare'}:{sfx:'fanfare'}),say(v,'As the boss, my first rule is: no more fun.'),say(h,'That is a terrible rule.'),[N('It was a terrible rule.')]);
    s2=[].concat(say(v,'Rule two. Everybody has to clap for me.',{sfx:'clap'}),say(side,'I am not clapping.'),[N('The crown fell off and landed on somebody else.',HATM[h]?{hat:Object.assign({[h]:'crown'},HATM[v]?{[v]:null}:{}),sfx:'boing'}:{sfx:'boing'})],say(h,'New rule. Snacks.'));
  }else{title='The Pet That Got Loose';const pet=v==='monster'?'elephant':'monster';extra=[];
    s1=s1.concat(say(v,'Meet my new pet. He is very small and very good.',{show:[pet]}),say(h,'He is looking at my lunch.'),[N('The pet ate the lunch. Then the pet got bigger.',pet==='monster'?{size:{monster:1.6},sfx:'munch'}:{sfx:'munch'})],say(v,'He has never done that before.'));
    s2=[N('The pet got loose.',{go:{[pet]:120},sfx:'roar',shake:true})].concat(say(side,'It is coming this way!'),say(v,'Come back! I have not named you yet!'),[N(pick(['The pet did not come back. The pet was having a great time.','It is hard to call a pet that has no name.']),city?{knock:2}:{sfx:'thunder'})]);
    s1.cast=[A,B,C,{who:pet,x:560,left:true,hidden:true,size:pet==='monster'?0.5:1}];cast2=[A,B,C,{who:pet,x:360,size:pet==='monster'?1.6:1}];
  }
  const back={};back[v]=1;back[h]=1;
  if(P.end==='bonk'){s3=[].concat(say(h,pick(['That is enough of that.','I have had it.','Okay. Bonk time.'])),[N(cap(hn)+' did a big bonk.',{go:{[v]:720},size:back,sfx:'boing',shake:true,card:'BONK',moment:'blast',on:v})],say(v,'I will be back! Probably Tuesday!'),say(side,'That was a good bonk.'),[N('The end.')]);}
  else if(P.end==='barb'){s3=[N('And then Aunt Barb showed up.',{show:['barb'],sfx:'thunder'}),{who:'AUNT BARB',text:'What is all this mess.',size:back},{who:'AUNT BARB',text:'Everybody say sorry. Then everybody clean up.'}].concat(say(v,'Sorry.'),say(h,'Sorry.'),[N('They cleaned up. It took the rest of the day. The end.',{sfx:'sad'})]);}
  else if(P.end==='kevin'){s3=[N('Kevin had an idea. Kevin always has the same idea.'),{who:'KEVIN',text:'Bark.',show:['sticks']},N('He fixed everything with a stick. Nobody knows how.',{size:back,moment:'gold',on:'kevin',sfx:'win'})].concat(say(v,'Beaten by a stick. Again.',{go:{[v]:720}}),[N('Forty-one sticks. The end.')]);}
  else if(P.end==='party'){s3=[].concat(say(h,'You know what? Let us just have a party.'),say(v,'I love parties. I mean, I hate them. Is there cake?',{size:back}),[N('There was cake.',{moment:'finale',sfx:'fanfare',card:'PARTY',hat:Object.assign({},HATM[h]?{[h]:'tophat'}:{},HATM[side]?{[side]:'cowboy'}:{})})],say(side,'Best day ever.'),[N('The bad guy ate four pieces. The end.')]);}
  else{s3=[].concat(say(h,'I think we fixed it.'),[N('They had not fixed it.',{sfx:'alarm',shake:true})],say(v,'Now for part two of my plan!',{moment:'menace',on:v}),say(side,'There is a part two?'),[N('To be continued. Probably.',{card:'TO BE CONTINUED'})]);}
  const c3=cast2.map(c=>Object.assign({},c)).concat(P.end==='barb'?[{who:'barb',x:60,hidden:true}]:[],P.end==='kevin'&&!cast2.some(c=>c.who==='sticks')?[{who:'sticks',x:300,hidden:true}]:[],P.end==='kevin'&&h==='kevin'?[]:[]);
  if(P.end==='kevin'&&!c3.some(c=>c.who==='kevin'))c3.push({who:'kevin',x:90});
  c3.forEach(c=>{if(P.plot==='vanish'&&c.who===side)delete c.hidden;if(c.who===h&&P.plot==='race')c.x=560;if(c.who===v&&P.plot==='race')c.x=90;if(c.who==='sticks')c.hidden=P.end==='kevin'?true:c.hidden;});
  const c1=(s1.cast||[A,B,C].concat(extra)).map(c=>Object.assign({},c));
  return {title:title,scenes:[{bg:bg,music:music1,cast:c1,lines:s1.slice()},{bg:bg,music:pick(['adventure','villain','stomp','battle']),cast:cast2,lines:s2},{bg:bg,music:P.end==='party'?'showtime':P.end==='barb'?'calm':'theme',cast:c3,lines:s3}],kept:[],added:[]};}
function bootMachine(){const P={};function rollAll(){Object.keys(M_LISTS).forEach(k=>{const a=M_LISTS[k];P[k]=a[Math.floor(Math.random()*a.length)][0];});}
  function drawPick(){Object.keys(M_LISTS).forEach(k=>{document.querySelectorAll('#m_'+k+' button').forEach(b=>b.classList.toggle('on',b.dataset.v===P[k]));});}
  Object.keys(M_LISTS).forEach(k=>{const box=$('m_'+k);M_LISTS[k].forEach(o=>{const b=el('button','mchip');b.dataset.v=o[0];b.appendChild(el('span','em',o[1]));b.appendChild(el('span','',o[2]));b.addEventListener('click',()=>{P[k]=o[0];drawPick();});box.appendChild(b);});});
  function go(){unlockSound();msg('');try{start(machineShow(P),'(the Story Machine: '+Object.keys(M_LISTS).map(k=>M_LISTS[k].find(o=>o[0]===P[k])[2].toLowerCase()).join(', ')+')',true,true);}catch(e){msg('The machine jammed. Tap SURPRISE ME.',true);}}
  $('mGo').addEventListener('click',go);$('mRoll').addEventListener('click',()=>{rollAll();drawPick();go();});
  rollAll();drawPick();show('machine',true);}

// ════════ the maker (the big screen) ════════
function bootMaker(){
  const clearPic=wirePic('pic','picThumb','picRow','picX');
  $('goBtn').addEventListener('click',()=>{const idea=str($('idea').value,1500);if(!idea&&!S.pic){msg('Tell me what should happen first.');$('idea').focus();return;}
    const b={idea:idea};if(S.pic)b.picture=S.pic;make(b);});
  function tweak(what){if(!SHOW)return;what=str(what,300);if(!what)return;make({show:{title:SHOW.title,scenes:SHOW.scenes},change:what,idea:S.said});}
  document.querySelectorAll('.chip').forEach(c=>c.addEventListener('click',()=>tweak(c.dataset.t)));
  $('tweakGo').addEventListener('click',()=>{const v=$('tweak').value;if(!str(v,300)){$('tweak').focus();return;}$('tweak').value='';tweak(v);});
  $('demoBtn').addEventListener('click',()=>{unlockSound();msg('');start(EXAMPLE,'(ready-made example)',false,true);});
  $('newBtn').addEventListener('click',()=>{playing=false;setMood('none');stopSpeech();SHOW=null;SC=[];mode='idle';show('after',false);show('nick',false);$('idea').value='';clearPic();msg('');$('make').scrollIntoView({behavior:'smooth',block:'start'});$('playBtn').textContent='▶ PLAY';});
  $('sendBtn').addEventListener('click',async()=>{if(!SHOW||S.busy)return;const k=JSON.stringify(SHOW.scenes);if(S.sent[k]){msg('Uncle Nick already has that one.');return;}
    setBusy(true);try{const r=await api('POST',{action:'send',show:SHOW,said:S.said,by:KID});
      if(r.ok){S.sent[k]=1;$('sendBtn').textContent='✅ SENT TO UNCLE NICK';msg('Sent! Uncle Nick will watch it. If he says yes, it goes on Cranky Kids TV.');}else msg(r.error||'That did not send. Try again.',true);}finally{setBusy(false);}});
  wireMics();

  // a phone as the eyes and ears
  let link=store('cc_maker_link'),awakeUntil=Date.now()+20*60000,polling=false;
  if(!link||typeof link.room!=='string'||Date.now()-link.at>16*3600000){link=null;store('cc_maker_link',null);}
  function drawLink(){$('phoneBtn').querySelector('span').textContent=link&&link.joined?'PHONE LINKED':'USE A PHONE';$('phoneBtn').classList.toggle('linked',!!(link&&link.joined));}
  function showCode(){const url=location.origin+location.pathname+'?phone='+link.room,m=scanCode(url),cv=$('qr');if(!m){msg('The code could not be drawn.',true);return;}
    const N=m.length,cell=8,pad=4*cell;cv.width=cv.height=N*cell+pad*2;const q=cv.getContext('2d');q.fillStyle='#fff';q.fillRect(0,0,cv.width,cv.height);q.fillStyle='#000';
    for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(m[y][x])q.fillRect(pad+x*cell,pad+y*cell,cell,cell);
    $('linkState').textContent=link.joined?'✅ A phone is linked. You can close this.':'Waiting for a phone...';show('link',true);$('link').scrollIntoView({behavior:'smooth',block:'start'});}
  $('phoneBtn').addEventListener('click',async()=>{unlockSound();awakeUntil=Date.now()+20*60000;if(link){showCode();return;}
    const r=await api('POST',{action:'room',device:deviceId()});if(!r.ok){msg(r.error||'The phone link did not open. Try again.',true);return;}
    link={room:r.room,at:Date.now(),seen:[],joined:false};store('cc_maker_link',link);drawLink();showCode();});
  $('linkClose').addEventListener('click',()=>show('link',false));
  $('linkNew').addEventListener('click',()=>{link=null;store('cc_maker_link',null);drawLink();show('link',false);$('phoneBtn').click();});
  ['pointerdown','keydown'].forEach(ev=>addEventListener(ev,()=>{awakeUntil=Date.now()+20*60000;},true));
  async function poll(){if(polling||!link||document.hidden||Date.now()>awakeUntil||S.busy)return;polling=true;
    try{const r=await api('GET',null,'?room='+encodeURIComponent(link.room));
      if(!r.ok){if(r.status===404){link=null;store('cc_maker_link',null);drawLink();show('link',false);}return;}
      if(r.joined&&!link.joined){link.joined=true;store('cc_maker_link',link);drawLink();if(!$('link').hidden){$('linkState').textContent='✅ A phone is linked. You can close this.';}msg('The phone is linked!');}
      const fresh=(r.turns||[]).filter(id=>link.seen.indexOf(id)<0);
      if(fresh.length){link.seen=link.seen.concat(fresh).slice(-80);store('cc_maker_link',link);awakeUntil=Date.now()+20*60000;show('link',false);
        setBusy(true);try{msg('');await playJob(fresh[fresh.length-1]);}finally{setBusy(false);}}}
    finally{polling=false;}}
  setInterval(poll,4000);drawLink();bootMachine();

  // Cranky Kids TV: only shows Uncle Nick said yes to
  api('GET',null,'?tv=1').then(r=>{if(!r.ok||!Array.isArray(r.shows)||!r.shows.length)return;const box=$('tvList');box.textContent='';
    r.shows.forEach(it=>box.appendChild(tape('▶ '+str(it.title,60)+'  ·  by '+str(it.by,20),async()=>{unlockSound();const w=await api('GET',null,'?watch='+encodeURIComponent(it.id));
      if(w.ok&&w.show){try{start(w.show,'',false,true,BYLINES.indexOf(w.by)>=0?w.by:null);show('after',false);}catch(e){msg('That one would not open.',true);}}else msg(w.error||'That one would not open.',true);})));
    show('tv',true);});
  drawShelf();
}

// ════════ the phone (eyes and ears) ════════
function bootPhone(){
  document.body.classList.add('phone');show('make',false);show('phone',true);
  const clearPic=wirePic('pPic','pThumb','pPicRow','pPicX');wireMics();let joined=false;
  api('POST',{action:'join',room:PHONE}).then(r=>{joined=!!r.ok;$('pState').textContent=r.ok?'✅ Linked to the big screen':'❌ '+(r.error||'This link did not work. Scan the code again.');$('pState').className=r.ok?'':'bad';$('pGo').disabled=!r.ok;});
  $('pGo').disabled=true;
  $('pGo').addEventListener('click',async()=>{if(S.busy||!joined)return;const idea=str($('pIdea').value,1500);if(!idea&&!S.pic){msg('Say it, type it or snap a drawing first.');return;}
    setBusy(true);msg('Sending...');try{const b={idea:idea,room:PHONE,by:KID,checkup:checkup()};if(S.pic)b.picture=S.pic;const r=await api('POST',b);
      if(!r.ok){msg(r.error||'That did not send. Try again.',true);return;}kick(r);$('pIdea').value='';clearPic();msg('🎉 Sent! Look at the big screen.');}
    finally{setBusy(false);}});
}

// ════════ watching one show ════════
async function bootWatch(){show('make',false);const w=await api('GET',null,'?watch='+encodeURIComponent(WATCH),store('cc_maker_key')||sessionKey());
  if(w.ok&&w.show){try{start(w.show,'',false,false,BYLINES.indexOf(w.by)>=0?w.by:null);msg('Tap ▶ PLAY.');}catch(e){msg('That show would not open.',true);}}else msg(w.error||'That show would not open.',true);}

// ════════ Uncle Nick's pile ════════
const VAPID_PUBLIC='BERqbNvZy1hEYZwXmo7ulSwQhdG2hj9fKr0Ndj6WPoz1gtemBpnpEg-JMazp_WJIUG1k64x2_-bDcRz5JSeZ_1o';
function sessionKey(){try{return sessionStorage.getItem('mc_key')||'';}catch(e){return '';}}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function scriptOf(s){return list(s.scenes).map((sc,i)=>'SCENE '+(i+1)+' ('+(BG_INFO[sc.bg]||'the farm').split(' (')[0]+')\n'+list(sc.lines).map(l=>str(l.who,24).toUpperCase()+': '+str(l.text,LIMITS.text)).join('\n')).join('\n\n');}
function bootReview(){show('make',false);show('review',true);let key=sessionKey();
  function card(it){const c=el('div','pileCard '+it.state);c.appendChild(el('h3','',str(it.show.title,60)));
    c.appendChild(el('div','meta',str(it.by,20)+' · '+new Date(it.at).toLocaleString()+(it.state==='waiting'?'':it.state==='yes'?' · ON TV':' · not this one')));
    c.appendChild(el('h4','','What they said'));c.appendChild(el('p','',it.said||'(a drawing)'));
    [['Their ideas that are in it',it.show.kept],['What the writer added',it.show.added]].forEach(p=>{c.appendChild(el('h4','',p[0]));const ul=el('ul');(list(p[1]).length?list(p[1]):['Not listed.']).forEach(t=>ul.appendChild(el('li','',str(t,160))));c.appendChild(ul);});
    const d=el('details');d.appendChild(el('summary','','The script'));d.appendChild(el('div','script',scriptOf(it.show)));c.appendChild(d);
    const row=el('div','row');
    const w=el('button','','▶ WATCH');w.addEventListener('click',()=>{unlockSound();try{start(it.show,it.said,false,true,BYLINES.indexOf(it.by)>=0?it.by:null);}catch(e){msg('That one would not open.',true);}});row.appendChild(w);
    if(it.state!=='yes'){const y=el('button','yes','✅ PUT IT ON TV');y.addEventListener('click',()=>decide(it.id,true));row.appendChild(y);}
    if(it.state!=='no'){const n=el('button','no',it.state==='yes'?'TAKE IT OFF TV':'NOT THIS ONE');n.addEventListener('click',()=>decide(it.id,false));row.appendChild(n);}
    c.appendChild(row);return c;}
  function helpCard(h){const solved=h.state==='solved',trying=h.state==='trying';const c=el('div','pileCard help '+(solved||trying?'':'waiting'));c.appendChild(el('h3','',(solved?'✅ Scratchy fixed it':trying?'… Scratchy was trying':'🔧 NEEDS YOU')+(h.pick&&h.pick!=='ASKED SCRATCHY'&&h.pick!=='SOMETHING ELSE'?': '+str(h.pick,40):'')));c.appendChild(el('div','meta',str(h.by,20)+' · '+new Date(h.at).toLocaleString()));
    if(h.words){c.appendChild(el('h4','','What they said'));c.appendChild(el('p','',str(h.words,300)));}
    const k=h.checkup||{},L=[];
    L.push('Sound: '+(k.muted?'switched off on the page':k.sound==='running'?'on':k.sound==='suspended'?'asleep (no tap yet)':'never started')+(k.heardTest===true?', heard the test':k.heardTest===false?', did NOT hear the test':''));
    L.push('Voices: '+(k.voicesOn===false?'switched off on the page':k.speech===false?'this browser has no speech at all':(k.voices||0)+' on the device ('+(k.enVoices||0)+' English)'));
    L.push('Farm: '+(k.farm===false?'could not be reached':'reached')+' · Listening: '+(k.talk?'yes':'no')+' · Phone link: '+(k.linked?'yes':'no'));
    L.push('Screen: '+(k.w||'?')+' by '+(k.h||'?')+(k.touch?', touch':'')+' · Doing: '+(k.mode||'?')+' · Shows saved: '+(k.shows||0));
    if(Array.isArray(h.fixes)&&h.fixes.length){c.appendChild(el('h4','','What Scratchy tried, in order'));const ol=el('ol');h.fixes.forEach((f,i)=>ol.appendChild(el('li','',str(String(f).replace(/_/g,' '),30)+' ('+str((h.how||[])[i]||'',12)+')'+(i===h.fixes.length-1&&solved?' ← this worked':'')))); c.appendChild(ol);}
    c.appendChild(el('h4','','The check-up'));const ul=el('ul');L.forEach(t=>ul.appendChild(el('li','',t)));c.appendChild(ul);
    if(h.agent){c.appendChild(el('h4','','The device says it is'));c.appendChild(el('p','',str(h.agent,240)));}
    const row=el('div','row'),b=el('button','yes',solved?'CLEAR':'✅ FIXED');b.addEventListener('click',async()=>{const r=await api('POST',{action:'helped',id:h.id},'',key);if(!r.ok){msg(r.error||'That did not save.',true);return;}msg('Cleared.');load();});row.appendChild(b);c.appendChild(row);return c;}
  function drawLog(a){const box=$('logList');box.textContent='';$('logCount').textContent=a.length?a.length+' made in the last 30 days (newest first)':'Nothing has been made yet.';
    a.forEach(l=>{const r=el('div','logRow'+(l.title?'':' bad'));const top=el('div','logTop');top.appendChild(el('b','',l.title?str(l.title,60):'❌ no show'));
      top.appendChild(el('span','meta',new Date(l.at).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' · '+str(l.by,20)+' · '+(l.via==='phone'?'from a phone':'on the screen')+(l.drawing?' · a drawing':'')+(l.change?' · a change':'')));r.appendChild(top);
      r.appendChild(el('p','',l.said||'(a drawing)'));
      const bits=[];if(l.title)bits.push(l.scenes+(l.scenes===1?' scene, ':' scenes, ')+l.lines+(l.lines===1?' line, ':' lines, ')+Math.round((l.took||0)/1000)+' seconds to write');if(l.crossed)bits.push(l.crossed+' line'+(l.crossed===1?'':'s')+' crossed out');if(l.problem)bits.push(str(l.problem,160));
      const e=l.env||{};if(e.speech===false||e.voices===0)bits.push('no voices found on that device');else if(typeof e.voices==='number')bits.push(e.voices+(e.voices===1?' voice':' voices')+' on that device');
      r.appendChild(el('div','meta',bits.join(' · ')));
      if(l.playable){const w=el('button','','▶ WATCH');w.addEventListener('click',async()=>{unlockSound();const g=await api('GET',null,'?logshow='+encodeURIComponent(l.id),key);
          if(g.ok&&g.show){try{start(g.show,str(g.said,3000),false,true,BYLINES.indexOf(g.by)>=0?g.by:null);}catch(x){msg('That one would not open.',true);}}else msg(g.error||'That one would not open.',true);});r.appendChild(w);}
      box.appendChild(r);});}
  async function decide(id,yes){const r=await api('POST',{action:'decide',id:id,yes:yes},'',key);if(!r.ok){msg(r.error||'That did not save.',true);return;}msg(yes?'It is on Cranky Kids TV.':'Done. It is not on TV.');load();}
  async function load(){const r=await api('GET',null,'?pile=1',key);
    if(r.status===401){try{sessionStorage.removeItem('mc_key');}catch(e){}key='';show('keyRow',true);show('pileWrap',false);if($('keyIn').value)msg('That key did not work.',true);return;}
    if(!r.ok){msg(r.error||'The pile could not be fetched.',true);return;}
    show('keyRow',false);show('pileWrap',true);const box=$('pile');box.textContent='';(r.help||[]).forEach(h=>box.appendChild(helpCard(h)));drawLog(r.log||[]);const a=r.shows||[],wait=a.filter(x=>x.state==='waiting');
    const nh=(r.help||[]).length;$('pileCount').textContent=(nh?nh+' help note'+(nh===1?'':'s')+' · ':'')+(wait.length?wait.length+' waiting for your yes':'No shows are waiting.');
    wait.concat(a.filter(x=>x.state!=='waiting')).forEach(it=>{if(it&&it.show)box.appendChild(card(it));});}
  $('keyGo').addEventListener('click',()=>{key=$('keyIn').value.trim();try{sessionStorage.setItem('mc_key',key);}catch(e){}msg('');load();});
  $('keyIn').addEventListener('keydown',e=>{if(e.key==='Enter')$('keyGo').click();});
  $('pingBtn').addEventListener('click',async()=>{try{if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){msg('This browser cannot be pinged. On an iPhone, add this page to the Home Screen first.',true);return;}
      const perm=await Notification.requestPermission();if(perm!=='granted'){msg('Pings are switched off for this site in this browser.',true);return;}
      const reg=await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;
      const p='='.repeat((4-VAPID_PUBLIC.length%4)%4),raw=atob((VAPID_PUBLIC+p).replace(/-/g,'+').replace(/_/g,'/')),k=Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));
      const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k});
      const r=await api('POST',{action:'phone',sub:sub.toJSON()},'',key);msg(r.ok?'This phone will be pinged when a show is sent.':(r.error||'That did not save.'),!r.ok);}catch(e){msg('The ping could not be set up here.',true);}});
  if(key)load();else{show('keyRow',true);show('pileWrap',false);}
}

$('byline').textContent=PHONE?'':'Story by '+KID;
if(REVIEW)bootReview();else if(PHONE)bootPhone();else if(WATCH)bootWatch();else bootMaker();
if(!REVIEW)bootHelp();
requestAnimationFrame(loop);
