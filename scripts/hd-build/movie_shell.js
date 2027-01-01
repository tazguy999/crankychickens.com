
// ══════════════════════════════════════════════════════════════════════
//  HD SHELL. Everything above this line is the original movie, unchanged:
//  its script, timing, scenes, backgrounds and character drawings.
//  The shell only changes how it is shown and heard: widescreen at full
//  sharpness, a camera, captions, a fuller sound mix, studio voices, TV mode.
// ══════════════════════════════════════════════════════════════════════
(function(){
const VH=360;let PW=1280,PH=720,captions=true;
/*__TV__*/
/*__HELPERS__*/
/*__BGS__*/
/*__VO__*/
/*__AUDIOCORE__*/
// the movie's own sound effects and tunes now play through the HD mix (softer edges, a little room)
window.ac=ac;
window.tone=function(f,d,v,tp,when){if(muted)return;ac();voice(sfxBus,f,when,d,v*0.85,tp,{cut:tp==='square'?2400:tp==='sawtooth'?2800:9000});};
const STYLE={
  theme:{kit:'full',lead:'brass',walk:[0,0,5,0,7,5,0,0]},calm:{lead:'marimba',walk:[0,0,5,0,0,-3,5,0],pad:1},
  spooky:{lead:'pizz',kit:'tick',walk:[0,0,0,3,0,0,-2,0],pad:1,dark:true},villain:{lead:'brass',kit:'march',walk:[0,0,3,0,0,0,-2,0],dark:true},
  adventure:{lead:'brass',kit:'march',walk:[0,0,3,0,5,3,0,0],pad:1},hypno:{lead:'bell',walk:[0,0,0,0,1,0,0,-1],pad:1,dark:true},
  heart:{lead:'keys',walk:[0,0,5,0,-3,5,0,0],pad:1},carol:{lead:'bell',kit:'tick',walk:[0,0,5,0,7,5,0,0],pad:1},
  stomp:{lead:'brass',kit:'full',walk:[0,0,0,3,0,0,5,3]},western:{lead:'pizz',kit:'march',walk:[0,0,5,0,0,7,5,0]},
  spacey:{lead:'bell',walk:[0,0,-2,0,3,0,-2,0],pad:1},pirate:{lead:'brass',kit:'march',walk:[0,0,-2,0,3,0,-2,0]},
  showtime:{lead:'brass',kit:'full',walk:[0,0,5,0,7,5,0,0],pad:1},blank:{lead:'marimba',walk:[0,0,0,0,0,0,0,0]},
  battle:{lead:'brass',kit:'full',walk:[0,0,3,0,-2,0,3,5],dark:true},sadv:{lead:'keys',walk:[0,0,-2,0,-4,0,-2,0],pad:1,dark:true}
};
const HDCACHE={};
function HDM(m){
  if(!m||m==='none'||!MOODS[m])return null;
  if(!HDCACHE[m]){const b=MOODS[m],st=STYLE[m]||{lead:'keys',walk:[0,0,0,0,0,0,0,0]};let root=0;b.bass.forEach(x=>{if(!root&&x)root=x;});while(root&&root<180)root*=2;
    HDCACHE[m]={bpm:b.bpm,bass:b.bass,mel:b.mel,kit:st.kit||null,lead:st.lead,walk:st.walk,dark:!!st.dark,pad:st.pad&&root?[root,root*(st.dark?1.189:1.26),root*1.498]:null};}
  return HDCACHE[m];
}
/*__MUSIC__*/
window.setMood=setMood;

// ══ CAMERA ══ works out a shot for every line from where the actors are standing
const WIDE={cx:320,cy:220,z:1};
function clampShot(s){const hw=320/s.z,hh=VH/2/s.z;s.cx=Math.max(hw,Math.min(W-hw,s.cx));s.cy=Math.max(hh,Math.min(H-hh,s.cy));return s;}
function tallOf(a){return Math.max(30,(TALLM[a.who]||46)*(a.s||1));}
function fitActors(list,maxZ){
  let mn=1e9,mx=-1e9,top=1e9,bot=-1e9;list.forEach(a=>{mn=Math.min(mn,a.x);mx=Math.max(mx,a.x);top=Math.min(top,a.y-tallOf(a));bot=Math.max(bot,a.y);});
  top-=30;bot+=30;const w=Math.max(mx-mn+200,W/maxZ),h=Math.max(bot-top,VH/maxZ);
  const z=Math.max(1,Math.min(maxZ,W/w,VH*0.7/h)),vh=VH/z;
  const feet=bot-30;let cy=feet-vh*0.15;if(cy-vh/2>top)cy=top+vh/2;   // feet about two thirds down, so captions sit under the cast, not on them
  return clampShot({cx:(mn+mx)/2,cy:cy,z:z});
}
function lineShot(sc,line){
  if(line.who==='NARRATOR'||(line.x&&(line.x.page||line.x.card)))return null;
  const a=speakerActor(sc,line.who);
  if(a){const grp=[a];let L=null,Rr=null;(sc.cast||[]).forEach(b=>{if(b===a||b.hidden||!DRAW[b.who])return;const d=b.x-a.x;if(Math.abs(d)>150||Math.abs(b.y-a.y)>90)return;if(d<0&&(!L||b.x>L.x))L=b;if(d>=0&&(!Rr||b.x<Rr.x))Rr=b;});if(L)grp.push(L);if(Rr)grp.push(Rr);return fitActors(grp,grp.length>1?1.9:2.05);}
  if(sc.ride&&sc.byId&&sc.byId[sc.ride]&&!sc.byId[sc.ride].hidden)return fitActors([sc.byId[sc.ride]],1.7);
  if(sc.anchor&&sc.anchor[line.who]){const p=sc.anchor[line.who];return clampShot({cx:p[0],cy:p[1]+10,z:1.5});}
  return null;
}
function smooth(p){p=Math.max(0,Math.min(1,p));return p*p*(3-2*p);}
function shotAt(sc,lt){
  const ls=sc.lines||[];let i=-1;for(let k=0;k<ls.length;k++){if(ls[k].t<=lt)i=k;}
  const drift=1+0.05*Math.min(1,lt/Math.max(8,sc.dur));
  if(i<0)return clampShot({cx:WIDE.cx,cy:WIDE.cy,z:drift});
  const cur=lineShot(sc,ls[i])||WIDE;const prev=i>0?(lineShot(sc,ls[i-1])||WIDE):WIDE;
  const d=lt-ls[i].t;let p=smooth(d/0.85);
  if(prev!==WIDE&&cur!==WIDE&&Math.abs(prev.cx-cur.cx)>150)p=1;
  return clampShot({cx:prev.cx+(cur.cx-prev.cx)*p,cy:prev.cy+(cur.cy-prev.cy)*p,z:(prev.z+(cur.z-prev.z)*p)*(cur===WIDE?drift:1+0.03*Math.min(1,d/5))});
}
const NAMECOL={'SCRATCHY':'#ffb347','PEARL':'#ffd6e0','EL JAGUAR':'#f7a866','AUNT BARB':'#a9c6f5','KEVIN':'#e0aa78','REGINALD':'#a8e07c','CRAB':'#ff9382','MOVIE-MAKER':'#9fe3ff','THE BLOOPER':'#c9a6ff','CAPTAIN CRUST':'#ffd27a','GRAYDORN':'#8fe0a0','CHARLIESCOPE':'#ff9fd0'};
const NAMEPAL=['#ffcc02','#9fe3ff','#ffb0a0','#b8f0a0','#e0b8ff','#ffd27a','#a0e8d8'];
function nameCol(w){if(NAMECOL[w])return NAMECOL[w];let h=0;for(let i=0;i<w.length;i++)h+=w.charCodeAt(i);return NAMEPAL[h%NAMEPAL.length];}
/*__CAPTION__*/

// ══ RENDER ══
function sceneIdxAt(t){for(let i=0;i<SC.length;i++){const s=SC[i];if(t>=s.start&&t<s.start+s.dur)return i;}return SC.length-1;}
function sceneKind(s,i){return s.fx?'fx'+i:(s.bg||'');}
function estSpeak(line){const w=sayText(line.text).split(/\s+/).filter(Boolean).length;return Math.min(line.d||3.2,0.4+w*0.33);}
function fitT(){const k=PH/H;ctx.setTransform(k,0,0,k,(PW-W*k)/2,0);}
function world(sc,lt,talkId){if(sc.fx)sc.fx(lt);else if(sc.bg&&BGS[sc.bg])BGS[sc.bg]();if(sc.extra)sc.extra(lt);drawActors(sc,lt,talkId);
  if(!sc.fx&&MFG[sc.bg]){MFG[sc.bg]();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';}   // the set's light, over the cast
  if(sc.over)sc.over(lt);}
function render(){
  const idx=sceneIdxAt(T),sc=SC[idx];curSceneIdx=idx;
  const lt=T-sc.start;
  if(sc.music!==undefined)setMood(playing?sc.music:curMood);
  stateAt(sc,lt);
  const line=activeLine(sc.lines,lt);const X=line?line.x:null;const lp=line?(lt-line.t)/line.d:0;
  let shake=false;if(X&&X.shake){const st=line.t+line.d*(X.at||0);shake=lt>=st&&lt<st+0.7;}
  if(playing&&line&&line!==lastSpokenLine){
    lastSpokenLine=line;sayLine(sc,line,lt);
    if(line.who==='KEVIN'&&!muted&&!(sc.events||[]).some(ev=>ev.sfx==='bark'&&Math.abs(ev.t-line.t)<0.4)){const a=ac(),t=a.currentTime+0.01;voice(sfxBus,260,t,0.14,0.2,'sawtooth',{cut:1100,q:6,slide:150});noise(sfxBus,t,0.1,0.14,'bandpass',800,2);}
  }
  if(!line)lastSpokenLine=null;
  if(playing){voPreload(idx,lt);if(voWait&&line===voWait.line&&lt-line.t<0.7&&voBuf[voWait.key]){voPlay(voWait.key);voWait=null;}}
  duck(!!line&&playing);
  // who is talking right now (drives the beaks)
  let talkId=null;
  if(line&&line.who!=='NARRATOR'&&sayText(line.text)){
    const vm=voiceMode(),d=lt-line.t;
    const speaking=vm==='studio'&&playing?(lastSpokenLine===line&&voTalking()):(d<estSpeak(line)||(playing&&vm==='device'&&('speechSynthesis' in window)&&speechSynthesis.speaking&&lastSpokenLine===line));
    if(speaking){const a=speakerActor(sc,line.who);if(a)talkId=a.id;}
  }
  ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.shadowBlur=0;ctx.textAlign='left';
  ctx.fillStyle='#000';ctx.fillRect(0,0,PW,PH);
  const sx=shake?Math.sin(fr_g*1.7)*4:0,sy=shake?Math.cos(fr_g*2.3)*3:0;
  if(sc.fx&&sc.wide){
    // a full-frame sequence made for the wide picture: fill the width, trim a sliver top and bottom
    CAM.cx=320;CAM.cy=200;CAM.z=1;const k2=PW/W;ctx.setTransform(k2,0,0,k2,0,(PH-H*k2)/2);world(sc,lt,talkId);
  }else if(sc.fx){
    // full-frame graphics (titles, credits): show the whole original frame, with a dimmed copy filling the sides
    CAM.cx=320;CAM.cy=200;CAM.z=1;
    const k2=PW/W;ctx.setTransform(k2,0,0,k2,0,(PH-H*k2)/2);world(sc,lt,talkId);
    ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.fillStyle='rgba(0,0,0,0.62)';ctx.fillRect(0,0,PW,PH);
    const k=PH/H,ox=(PW-W*k)/2;ctx.save();ctx.beginPath();ctx.rect(ox,0,W*k,PH);ctx.clip();fitT();ctx.translate(sx,sy);world(sc,lt,talkId);ctx.restore();
  }else{
    const cam=shotAt(sc,lt),s=PW/W*cam.z;CAM.cx=cam.cx;CAM.cy=cam.cy;CAM.z=cam.z;
    ctx.setTransform(s,0,0,s,PW/2-cam.cx*s,PH/2-cam.cy*s);ctx.translate(sx,sy);
    world(sc,lt,talkId);
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.shadowBlur=0;
  if(X){
    fitT();
    if(X.page)pageOverlay(X.page,lp,X.pen);
    if(X.card)cardOverlay(X.card,lp);
    if(X.tag)tagOverlay(X.tag,lp);
    if(X.stick)stickBadge(X.stick,lp);
    ctx.globalAlpha=1;
    if(X.flash){const ft=line.t+line.d*(X.at||0);if(lt>=ft){ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='rgba(255,255,255,'+Math.max(0,1-(lt-ft)/0.6)+')';ctx.fillRect(0,0,PW,PH);}}
  }
  (sc.events||[]).forEach(ev=>{
    if(!ev._fired&&lt>=ev.t&&lt<ev.t+0.5&&playing){ev._fired=true;sfx(ev.sfx);}
    if(lt<ev.t)ev._fired=false;
  });
  ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.textAlign='left';
  const vg=ctx.createRadialGradient(PW/2,PH/2,PH*0.45,PW/2,PH/2,PH*1.02);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,0.38)');ctx.fillStyle=vg;ctx.fillRect(0,0,PW,PH);
  const prev=SC[idx-1],next=SC[idx+1];let fade=0;
  if((!prev||sceneKind(prev,idx-1)!==sceneKind(sc,idx))&&(playing||T>0.01))fade=Math.max(fade,1-lt/0.45);
  if(!next||sceneKind(next,idx+1)!==sceneKind(sc,idx))fade=Math.max(fade,1-(sc.dur-lt)/0.3);
  if(fade>0){ctx.fillStyle='rgba(0,0,0,'+Math.min(1,fade)+')';ctx.fillRect(0,0,PW,PH);}
  if(line&&captions&&line.text.replace(/\([^)]*\)/g,'').trim())caption(line,lt);
  updateUI();
}

// chapters come from the movie itself
(function(){const ch=document.getElementById('chapters');SC.forEach(s=>{if(!s.ch)return;const b=document.createElement('button');b.textContent=s.ch;b.setAttribute('data-t',String(Math.round(s.start*10)/10));ch.appendChild(b);});})();
/*__CONTROLS__*/
// remember the spot, so a one-hour movie can be watched in pieces (shared with the original version)
const RESUME_KEY='cc_movie3_t';
setInterval(()=>{if(playing){try{localStorage.setItem(RESUME_KEY,String(Math.floor(T)));}catch(e){}}},5000);
(function(){let saved=0;try{saved=parseFloat(localStorage.getItem(RESUME_KEY)||'0')||0;}catch(e){}
  if(saved>30&&saved<TOTAL-30){const b=document.getElementById('resumeBtn');b.textContent='\u25B6 KEEP WATCHING FROM '+fmtTime(saved);b.style.display='inline-block';
    b.addEventListener('click',()=>{jump(saved);b.style.display='none';if(!playing){ac();setPlaying(true);}});if(TV)document.getElementById('bigTxt').textContent='Press OK to play. Down, then choose KEEP WATCHING to carry on from '+fmtTime(saved)+'.';}
})();
window.__hd={TV:TV,voiceMode:voiceMode,voTalking:voTalking,voBuf:voBuf,voPending:function(){return voActive;}};   // for the automated checks
})();
