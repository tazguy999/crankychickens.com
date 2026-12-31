// ══ Birthday special "Eight" ══ Paris at night and Graydorn's World in the snow, repainted to the Episode 1 standard.
// Layouts kept so the original staging lines up: the quay ends at x=330 and the tower stands at x=470;
// in Graydorn's World the houses, pines, banner and balloons are where the original put them.
// The portal, cake, croissant, card, banner, balloons and every character are the original drawings.
const S8R=seeded(88);
function s8C(hex,k){const n=parseInt(hex.slice(1),16);return 'rgb('+Math.min(255,Math.round((n>>16)*k))+','+Math.min(255,Math.round(((n>>8)&255)*k))+','+Math.min(255,Math.round((n&255)*k))+')';}

// ── Paris ──
const S8CITY=(function(){const a=[];let x=-330;while(x<980){const w=34+S8R()*46,h=30+S8R()*52,wn=[];for(let wy=8;wy<h-8;wy+=11)for(let wx=5;wx<w-7;wx+=9)if(S8R()<0.3)wn.push([wx,wy,S8R()]);a.push([x,w,h,S8R()<0.45,wn]);x+=w+1;}return a;})();
const S8RIP=(function(){const a=[];for(let i=0;i<34;i++)a.push([S8R()*1000,GY+8+S8R()*84,8+S8R()*18,0.2+S8R()*0.5,S8R()*7]);return a;})();
function s8Tower(){const tx=470,ty=GY;
  const body=()=>{ctx.beginPath();ctx.moveTo(tx-58,ty);ctx.quadraticCurveTo(tx-16,ty-70,tx-7,ty-230);ctx.lineTo(tx+7,ty-230);ctx.quadraticCurveTo(tx+16,ty-70,tx+58,ty);ctx.lineTo(tx+34,ty);ctx.quadraticCurveTo(tx,ty-58,tx-34,ty);ctx.closePath();};
  // searchlight from the top
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(tx,ty-256);ctx.rotate(Math.sin(fr_g*0.012)*1.15);ctx.fillStyle=lg(0,0,0,-300,0,'rgba(255,240,190,0.26)',1,'rgba(255,240,190,0)');ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-30,-300);ctx.lineTo(30,-300);ctx.closePath();ctx.fill();ctx.restore();
  ctx.fillStyle=rg(tx,ty-120,10,170,'rgba(255,196,110,0.3)','rgba(255,196,110,0)');ctx.fillRect(tx-170,ty-290,340,300);
  body();ctx.fillStyle=lg(tx-58,0,tx+58,0,0,'#4e3a1c',0.5,'#8a6a2c',1,'#463316');ctx.fill();
  ctx.save();body();ctx.clip();ctx.strokeStyle='rgba(255,220,140,0.5)';ctx.lineWidth=0.7;ctx.beginPath();
  for(let k=-320;k<=320;k+=8){ctx.moveTo(tx+k,ty);ctx.lineTo(tx+k+260,ty-260);ctx.moveTo(tx+k,ty);ctx.lineTo(tx+k-260,ty-260);}ctx.stroke();
  ctx.fillStyle=lg(0,ty-230,0,ty,0,'rgba(255,230,160,0.35)',1,'rgba(255,230,160,0)');ctx.fillRect(tx-60,ty-232,120,232);ctx.restore();
  body();ctx.strokeStyle='#e8c063';ctx.lineWidth=1.6;ctx.lineJoin='round';ctx.stroke();
  [[tx-30,ty-78,60,5],[tx-17,ty-150,34,4]].forEach(p=>{ctx.fillStyle=lg(0,p[1],0,p[1]+p[3],0,'#ffe29a',1,'#c99a3c');ctx.fillRect(p[0],p[1],p[2],p[3]);
    for(let x=p[0]+3;x<p[0]+p[2];x+=6){el(x,p[1]+p[3]+1.5,0.9,0.9);fs('#fff3c4');}});
  ctx.fillStyle='#f0cc74';ctx.fillRect(tx-1.5,ty-256,3,28);el(tx,ty-257,2.2,2.2);fs('#fff7d6');
}
MB.parisNight=function(){
  ctx.fillStyle=lg(0,-200,0,GY,0,'#05071c',0.5,'#141446',0.82,'#33276a',1,'#5a3a78');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.06,()=>stars(0.95));
  par(0.08,()=>{ctx.fillStyle=rg(96,62,8,100,'rgba(220,225,255,0.32)','rgba(220,225,255,0)');ctx.fillRect(-10,-44,220,214);el(96,62,16,16);fs(rg(91,57,2,18,'#fffbe8','#e4dcc4'));});
  par(0.18,()=>clouds('#3a3470',0.45));
  // rooftops across the river, a few windows still lit
  par(0.35,()=>{S8CITY.forEach(b=>{const x=b[0],w=b[1],h=b[2],top=GY-h;
      ctx.fillStyle=lg(0,top,0,GY,0,'#17183f',1,'#24204f');ctx.fillRect(x,top,w,h+8);
      if(b[3]){ctx.fillStyle='#111136';ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x+4,top-9);ctx.lineTo(x+w-4,top-9);ctx.lineTo(x+w,top);ctx.closePath();ctx.fill();ctx.fillRect(x+w*0.3,top-15,4,7);}
      b[4].forEach(q=>{ctx.globalAlpha=0.5+0.35*Math.sin(fr_g*0.01+q[2]*20);ctx.fillStyle=q[2]>0.5?'#ffd98a':'#ffc46a';ctx.fillRect(x+q[0],top+q[1],3,5);});ctx.globalAlpha=1;});
    ctx.fillStyle=lg(0,GY-70,0,GY,0,'rgba(150,110,190,0)',1,'rgba(150,110,190,0.38)');ctx.fillRect(-320,GY-70,1280,70);});
  // the tower and the far bank
  par(0.6,()=>{s8Tower();towerSparkle(true);
    ctx.fillStyle=lg(0,GY-10,0,GY+2,0,'#1a1a44',1,'#0c0c26');ctx.fillRect(-320,GY-10,1280,13);
    for(let i=-7;i<22;i++){const lx=i*46+12;if(Math.abs(lx-470)<62)continue;el(lx,GY-12,1.4,1.4);fs('#ffe2a0');ctx.globalAlpha=0.3;el(lx,GY-12,4,4);fs('#ffd98a');ctx.globalAlpha=1;}});
  // the river
  const px=(CAM.cx-320)*0.4;
  ctx.fillStyle=lg(0,GY,0,H+10,0,'#1d2652',0.4,'#131a3c',1,'#090d22');ctx.fillRect(-320,GY,1280,H-GY+60);
  for(let i=0;i<21;i++){const y=GY+4+i*4.4,w=(40-i*1.3)*(0.7+0.3*Math.sin(fr_g*0.05+i*1.3)),x=470+px+Math.sin(fr_g*0.03+i*0.9)*(2+i*0.3);ctx.globalAlpha=Math.max(0,0.36-i*0.014);ctx.fillStyle='#ffcf7a';ctx.fillRect(x-w/2,y,w,1.7);}
  for(let i=-7;i<22;i++){const lx=i*46+12+px;if(Math.abs(lx-px-470)<62)continue;for(let k=0;k<5;k++){ctx.globalAlpha=0.24-k*0.045;ctx.fillStyle='#ffd98a';ctx.fillRect(lx-1.5+Math.sin(fr_g*0.06+i+k)*1.2,GY+4+k*5,3,2);}}
  ctx.strokeStyle='#aabcff';ctx.lineWidth=1;S8RIP.forEach(r=>{const x=((r[0]+fr_g*0.12*r[3])%1000)-180;ctx.globalAlpha=0.1+0.08*Math.sin(fr_g*0.04+r[4]);ctx.beginPath();ctx.moveTo(x,r[1]);ctx.quadraticCurveTo(x+r[2]/2,r[1]-1.6,x+r[2],r[1]);ctx.stroke();});ctx.globalAlpha=1;
  // the quay: a stone terrace on the left, its river wall at x=330 as in the original
  ctx.fillStyle=lg(0,GY-10,0,H+10,0,'#4c4c69',0.14,'#3b3b54',1,'#20202d');ctx.fillRect(-320,GY-10,650,H-GY+70);
  ctx.strokeStyle='rgba(0,0,0,0.2)';ctx.lineWidth=1;
  for(let r=0;r<6;r++){const y=GY-2+r*9+r*r*1.6,y2=GY-2+(r+1)*9+(r+1)*(r+1)*1.6,st=34+r*8;ctx.beginPath();ctx.moveTo(-320,y);ctx.lineTo(330,y);ctx.stroke();
    for(let x=-320+(r%2)*st/2;x<326;x+=st){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y2);ctx.stroke();}}
  ctx.fillStyle=lg(0,GY-13,0,GY-8,0,'#70708f',1,'#55556f');ctx.fillRect(-320,GY-13,652,5);
  ctx.fillStyle=lg(316,0,332,0,0,'rgba(0,0,0,0)',1,'rgba(0,0,0,0.5)');ctx.fillRect(316,GY-8,16,H-GY+70);
  ctx.fillStyle=rg(84,GY+22,6,150,'rgba(255,208,130,0.22)','rgba(255,208,130,0)');ctx.fillRect(-70,GY-12,310,104);
  // lamp post and a mooring bollard
  ctx.fillStyle='#12122a';ctx.fillRect(82,GY-98,4,94);rr(77,GY-7,14,7,2);fs('#12122a');ctx.fillRect(73,GY-100,22,3);
  [75,93].forEach(lx=>{rr(lx-4,GY-113,8,13,2);fs(lg(0,GY-113,0,GY-100,0,'#fff8d8',1,'#ffc860'));ctx.fillStyle='#12122a';ctx.fillRect(lx-5,GY-115,10,2.5);});
  softShadow(312,GY+11,9,3,0.3);rr(307,GY-4,10,15,3);fs(lg(307,0,317,0,0,'#5a5a72',1,'#2a2a3a'));el(312,GY-4,6.5,3);fs('#6a6a86');
};
MFG.parisNight=function(){grade('rgba(176,184,242,0.42)');glow(75,GY-106,60,'rgba(255,214,130,0.95)',0.6);glow(93,GY-106,60,'rgba(255,214,130,0.95)',0.6);glow(470,GY-130,150,'rgba(255,196,110,0.5)',0.25);};

// ── Graydorn's World ──
const S8HC=['#c9b79a','#a9b3a1','#b8a6a0','#9fb0bf'];
const S8GLINT=(function(){const a=[];for(let i=0;i<46;i++)a.push([S8R()*960,GY+6+S8R()*84,S8R()*7]);return a;})();
function s8Hills(yb,amp,col,off,k){ctx.beginPath();ctx.moveTo(-320,GY+6);for(let x=-320;x<=960;x+=16){const u=(x+off)*Math.PI*2/960;ctx.lineTo(x,yb-Math.sin(u*k+1.3)*amp-Math.sin(u*(k+2)+0.4)*amp*0.4);}ctx.lineTo(960,GY+6);ctx.closePath();ctx.fillStyle=col;ctx.fill();}
function s8Clouds(col,al,off){ctx.globalAlpha=al;CLOUDS.forEach(([cx,cy,s],i)=>{const x=((((cx+40+fr_g*0.035*(0.6+i*0.15)-off+300)%1100)+1100)%1100)-300;ctx.fillStyle=col;[[0,0,30,11],[22,-7,22,11],[-20,-4,18,9],[4,-11,16,9]].forEach(([dx,dy,rx,ry])=>{el(x+dx*s,cy+30+dy*s,rx*s,ry*s);ctx.fill();});});ctx.globalAlpha=1;}
function s8Pine(x,base,h,c1,c2,snow){
  ctx.fillStyle='#5a3a22';ctx.fillRect(x-h*0.04,base-h*0.15,h*0.08,h*0.15);
  for(let i=0;i<3;i++){const w=h*0.34*(0.5+i*0.25),top=base-h+i*h*0.23,bot=top+h*0.42;
    ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x-w,bot);ctx.lineTo(x+w,bot);ctx.closePath();ctx.fillStyle=lg(x-w,0,x+w,0,0,c1,1,c2);ctx.fill();
    if(snow){const m=top+(bot-top)*0.58;ctx.beginPath();ctx.moveTo(x,top-1);ctx.lineTo(x-w*0.6,m+2);ctx.quadraticCurveTo(x-w*0.3,m-5,x,m);ctx.quadraticCurveTo(x+w*0.3,m-5,x+w*0.6,m+2);ctx.closePath();ctx.fillStyle=snow;ctx.fill();}}
}
function s8House(hx,hh,col,sun,i){const top=GY-hh;
  softShadow(hx+35,GY+3,50,5,0.14);
  ctx.fillStyle=lg(hx,0,hx+70,0,0,s8C(col,1.08),1,s8C(col,0.82));ctx.fillRect(hx,top,70,hh);
  ctx.strokeStyle='rgba(0,0,0,0.07)';ctx.lineWidth=1;for(let y=top+6;y<GY;y+=6){ctx.beginPath();ctx.moveTo(hx,y);ctx.lineTo(hx+70,y);ctx.stroke();}
  ctx.fillStyle=lg(0,top,0,top+10,0,'rgba(0,0,0,0.22)',1,'rgba(0,0,0,0)');ctx.fillRect(hx,top,70,10);
  // chimney and its smoke
  ctx.fillStyle=lg(hx+50,0,hx+59,0,0,'#a55a44',1,'#70382c');ctx.fillRect(hx+50,top-27,9,20);rr(hx+48,top-31,13,5,2);fs('#ffffff');
  for(let k=0;k<4;k++){const u=(fr_g*0.012+k*0.25+i*0.13)%1;ctx.globalAlpha=0.32*(1-u);el(hx+54.5+Math.sin(u*5+i)*5,top-34-u*36,4+u*7,3+u*5);fs('#ffffff');}ctx.globalAlpha=1;
  // red roof under a thick cap of snow
  ctx.beginPath();ctx.moveTo(hx-8,top);ctx.lineTo(hx+35,top-30);ctx.lineTo(hx+78,top);ctx.closePath();ctx.fillStyle=lg(0,top-30,0,top,0,'#cf5644',1,'#8f2f2a');ctx.fill();
  ctx.beginPath();ctx.moveTo(hx-10,top+1);ctx.lineTo(hx+35,top-34);ctx.lineTo(hx+80,top+1);ctx.lineTo(hx+65,top+1);ctx.lineTo(hx+35,top-21);ctx.lineTo(hx+5,top+1);ctx.closePath();ctx.lineJoin='round';
  ctx.fillStyle=lg(0,top-34,0,top+1,0,'#ffffff',1,sun?'#f0d6e4':'#d6e5f5');ctx.fill();
  ctx.fillStyle='rgba(238,247,255,0.9)';[2,7,13,58,64,70].forEach((dx,k)=>{ctx.beginPath();ctx.moveTo(hx+dx-1.3,top+1);ctx.lineTo(hx+dx+1.3,top+1);ctx.lineTo(hx+dx,top+5+(k*7%4));ctx.closePath();ctx.fill();});
  // windows, lit from inside
  [hx+10,hx+44].forEach(wx=>{const wy=top+12;ctx.fillStyle=lg(0,wy,0,wy+14,0,sun?'#fff0a8':'#fff6cf',1,sun?'#ffc04a':'#ffdc8a');ctx.fillRect(wx,wy,16,14);
    ctx.strokeStyle='#f6efe0';ctx.lineWidth=1.6;ctx.strokeRect(wx,wy,16,14);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(wx+8,wy);ctx.lineTo(wx+8,wy+14);ctx.moveTo(wx,wy+7);ctx.lineTo(wx+16,wy+7);ctx.stroke();
    rr(wx-2,wy+13,20,3.5,1.5);fs('#ffffff');});
  // door with a wreath, and a drift against the wall
  ctx.fillStyle=lg(hx+27,0,hx+43,0,0,'#6e4a34',1,'#4a3020');ctx.fillRect(hx+27,GY-24,16,24);el(hx+40,GY-11,1.3,1.3);fs('#e3b54a');
  ctx.strokeStyle='#2f8a50';ctx.lineWidth=2.4;el(hx+35,GY-17,3.4,3.4);ctx.stroke();el(hx+35,GY-13.4,1.3,1.3);fs('#e0384f');
  el(hx+35,GY+1,48,5);fs(sun?'#f3e3f0':'#ffffff');
}
function gworldHD(scroll,o){o=o||{};scroll=scroll||0;const sun=!!o.sunset;
  ctx.fillStyle=sun?lg(0,-200,0,GY,0,'#2f2568',0.5,'#7a4a9a',0.72,'#e8795a',0.9,'#ffb86a',1,'#ffe0aa'):lg(0,-200,0,GY,0,'#3f8fdc',0.6,'#86c6f3',1,'#e6f5ff');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.08,()=>{
    if(sun){ctx.fillStyle=rg(600,GY-70,14,240,'rgba(255,214,130,0.8)','rgba(255,190,110,0)');ctx.fillRect(280,-80,640,460);el(600,GY-70,32,32);fs(rg(592,GY-78,4,38,'#fff3c0','#ffc862'));}
    else{ctx.fillStyle=rg(560,56,12,130,'rgba(255,252,220,0.65)','rgba(255,252,220,0)');ctx.fillRect(410,-90,300,300);el(560,56,22,22);fs('#fffbe0');}});
  par(0.2,()=>s8Clouds(sun?'#ffb59a':'#ffffff',sun?0.7:0.9,scroll*0.1));
  // far mountains, nearer snowy hills, a line of woods
  par(0.3,()=>s8Hills(GY-44,34,sun?'#a888c4':'#b3d0ee',scroll*0.15,2));
  par(0.42,()=>s8Hills(GY-18,22,sun?'#cfaed2':'#d3e5f7',scroll*0.3+200,3));
  par(0.5,()=>{for(let i=0;i<32;i++){const x=((i*42+11-scroll*0.45)%1344+1344)%1344-340;s8Pine(x,GY+2,26+(i*37%5)*5,sun?'#9a7aa8':'#8fb0c4',sun?'#7a5e90':'#6f94ae',null);}
    ctx.fillStyle=lg(0,GY-60,0,GY,0,'rgba(255,255,255,0)',1,sun?'rgba(255,214,200,0.5)':'rgba(255,255,255,0.6)');ctx.fillRect(-320,GY-60,1280,62);});
  for(let i=0;i<4;i++){const hx=((i*230+30-scroll*0.6)%920+920)%920-140;s8House(hx,54+(i%2)*14,S8HC[i],sun,i);}
  // the snow
  ctx.fillStyle=lg(0,GY,0,H+10,0,sun?'#f8e8f2':'#ffffff',1,sun?'#c6afd8':'#c4d8ee');ctx.fillRect(-320,GY,1280,H-GY+60);
  ctx.fillStyle=lg(0,GY,0,GY+10,0,sun?'rgba(255,190,150,0.45)':'rgba(170,200,235,0.45)',1,'rgba(255,255,255,0)');ctx.fillRect(-320,GY,1280,10);
  [[90,GY+34,150,16],[330,GY+58,190,18],[560,GY+30,140,14],[810,GY+52,170,16]].forEach(d=>{const x=((d[0]-scroll+200)%960+960)%960-200;ctx.fillStyle=sun?'rgba(190,160,215,0.45)':'rgba(190,212,238,0.6)';el(x,d[1],d[2],d[3]);ctx.fill();ctx.fillStyle='rgba(255,255,255,0.7)';el(x-8,d[1]-d[3]*0.55,d[2]*0.8,d[3]*0.45);ctx.fill();});
  S8GLINT.forEach(p=>{const x=((p[0]-scroll)%960+960)%960-160,a=Math.sin(fr_g*0.07+p[2]);if(a<0.55)return;ctx.globalAlpha=(a-0.55)*2;el(x,p[1],1.1,1.1);fs('#ffffff');});ctx.globalAlpha=1;
  for(let i=0;i<5;i++){const tx=((i*190+150-scroll)%950+950)%950-150;softShadow(tx,GY+3,20,4,0.14);s8Pine(tx,GY+1,66,sun?'#3f7a55':'#2f8a50',sun?'#1f4a3a':'#155a38',sun?'#fbe6ee':'#ffffff');el(tx,GY+1,16,3.5);fs(sun?'#f3e3f0':'#ffffff');}
  if(o.banner){ctx.strokeStyle='#8a5a3a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(140,40);ctx.lineTo(96,-70);ctx.moveTo(500,40);ctx.lineTo(544,-70);ctx.stroke();
    banner(140,40,360,'HAPPY BIRTHDAY');[90,120,520,550].forEach((bx,i)=>balloon(bx,74+(i%2)*14,['#ff4d6d','#ffd23d','#4fd1ff','#8a5bd6'][i],fr_g));}
}
// snow falling in front of the cast, near flakes and far ones
function s8Snow(n,al){for(let i=0;i<n;i++){const near=i%4===0,sp=near?1.25:0.7+(i%3)*0.14;
    const x=((i*97.3+fr_g*(0.3+(i%3)*0.12)+Math.sin(fr_g*0.02+i)*9)%700+700)%700-30,y=(i*53.7+fr_g*sp)%(H+20)-10;
    ctx.globalAlpha=(near?0.85:0.5+(i%5)*0.08)*al;el(x,y,near?2.5:1.3,near?2.5:1.3);fs('#ffffff');}ctx.globalAlpha=1;}
MB.gworldParty=function(){gworldHD(0,{banner:true});};
MFG.gworldParty=function(){glow(560,56,200,'rgba(255,250,210,0.35)',0.45);s8Snow(46,0.9);};
MB.gworldSunset=function(){gworldHD(0,{banner:true,sunset:true});};
MFG.gworldSunset=function(){grade('rgba(255,218,200,0.5)');glow(600,GY-70,240,'rgba(255,190,110,0.6)',0.4);
  for(let i=0;i<4;i++){const hx=i*230+30-140,top=GY-54-(i%2)*14;glow(hx+18,top+19,24,'rgba(255,206,110,0.9)',0.45);glow(hx+52,top+19,24,'rgba(255,206,110,0.9)',0.45);}
  s8Snow(34,0.85);};
// The chase was one moving backdrop drawn by the scene itself. Here it becomes a set like the others, scrolling at the same speed,
// so the camera can follow the cast. The scene's own script, cast and props are untouched.
(function(){const ch=SC.find(s=>s.fx&&s.cast);if(!ch)return;ch.fx=undefined;ch.bg='gworldChase';
  BGS.gworldChase=function(){gworldHD(Math.min(LT,ch.pow)*150,{});};MFG.gworldChase=function(){glow(560,56,200,'rgba(255,250,210,0.35)',0.45);s8Snow(46,0.9);};})();
