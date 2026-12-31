
// ══ HD SETS ══ the movie's backgrounds repainted to the Episode 1 standard: depth, shading, light.
// Every set keeps the original layout (ground line, doors, shelves, masts, screens are where the
// scenes expect them), so the original staging and props still line up. Characters are untouched.
/*__FARM__*/
const MB={};                 // HD painters, by set name
const MFG={};                // light passes drawn over the cast
function grade(col){ctx.save();ctx.globalCompositeOperation='multiply';ctx.fillStyle=col;ctx.fillRect(-320,-200,1280,800);ctx.restore();}
function floorGrad(a,b,edge){ctx.fillStyle=lg(0,GY,0,H+10,0,a,1,b);ctx.fillRect(-320,GY,1280,H-GY+60);if(edge){ctx.fillStyle=lg(0,GY,0,GY+14,0,edge,1,'rgba(0,0,0,0)');ctx.fillRect(-320,GY,1280,14);}}
function softShadow(x,y,rx,ry,al){ctx.globalAlpha=al||0.25;el(x,y,rx,ry);fs('#000');ctx.globalAlpha=1;}
const MOTES=(function(){const r=seeded(41),a=[];for(let i=0;i<26;i++)a.push([r()*640,40+r()*250,r()*7,0.4+r()]);return a;})();
function motes(col,al){MOTES.forEach(m=>{const x=(m[0]+Math.sin(fr_g*0.006*m[3]+m[2])*26+640)%640,y=m[1]+Math.cos(fr_g*0.008*m[3]+m[2])*14;ctx.globalAlpha=al*(0.4+0.6*Math.abs(Math.sin(fr_g*0.02+m[2])));el(x,y,1.1,1.1);fs(col);});ctx.globalAlpha=1;}

MB.farmDay=function(){NOPALM=false;farm('day');};
MFG.farmDay=function(){glow(540,58,300,'rgba(255,250,200,0.35)',0.5);};
MB.farmNight=function(){NOPALM=true;farm('night');};
MFG.farmNight=function(){grade('rgba(165,178,240,0.42)');glow(78,GY-50,46,'rgba(255,214,120,0.9)',0.7);glow(135,GY-50,46,'rgba(255,214,120,0.9)',0.7);glow(520,70,120,'rgba(190,200,255,0.5)',0.4);};

// The studio: El Jaguar's garage with the Movie-Maker 3000
MB.studio=function(){
  ctx.fillStyle=lg(0,0,0,GY,0,'#0f0a19',1,'#1d1530');ctx.fillRect(-320,-200,1280,GY+200);
  // back wall: garage panels and a rolled-up door
  ctx.strokeStyle='rgba(255,255,255,0.035)';ctx.lineWidth=1;ctx.beginPath();for(let x=-300;x<960;x+=44){ctx.moveTo(x,-40);ctx.lineTo(x,GY);}for(let y=20;y<GY;y+=38){ctx.moveTo(-320,y);ctx.lineTo(960,y);}ctx.stroke();
  par(0.85,()=>{rr(214,96,232,GY-96,4);fs(lg(0,96,0,GY,0,'#1b1430',1,'#241b3a'),'rgba(255,255,255,0.06)',1.5);ctx.strokeStyle='rgba(0,0,0,0.3)';ctx.lineWidth=1.2;ctx.beginPath();for(let y=112;y<GY;y+=16){ctx.moveTo(216,y);ctx.lineTo(444,y);}ctx.stroke();rr(320,GY-22,20,6,2);fs('#3a2c50');});
  // hanging work lamp and its cone
  ctx.strokeStyle='#0a0612';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(330,-40);ctx.lineTo(330,44);ctx.stroke();
  ctx.beginPath();ctx.moveTo(314,58);ctx.quadraticCurveTo(330,36,346,58);ctx.closePath();fs('#3a2c50','#0a0612',1);el(330,58,9,3);fs('#ffe9b0');
  ctx.fillStyle=rg(330,GY,20,340,'rgba(255,220,150,0.3)','rgba(255,220,150,0)');ctx.fillRect(-320,-200,1280,800);
  floorGrad('#2c2040','#150e22','rgba(255,210,140,0.16)');
  ctx.strokeStyle='rgba(0,0,0,0.22)';ctx.lineWidth=1;ctx.beginPath();for(let i=-6;i<22;i++){ctx.moveTo(320+(i*46-320),GY);ctx.lineTo(320+(i*46-320)*1.8,H+20);}ctx.moveTo(-320,GY+30);ctx.lineTo(960,GY+30);ctx.moveTo(-320,GY+66);ctx.lineTo(960,GY+66);ctx.stroke();
  // shelves with the old Movie-Makers (same places as the original)
  [112,192].forEach(y=>{softShadow(104,y+12,86,5,0.3);rr(24,y,160,8,2);fs(lg(0,y,0,y+8,0,'#4a3a64',1,'#2f2344'));ctx.fillStyle='#241a36';ctx.fillRect(36,y+8,4,10);ctx.fillRect(168,y+8,4,10);});
  [['#8892a6',40],['#b56576',92],['#6d9f71',144]].forEach(b=>{
    rr(b[1],86,30,26,4);fs(lg(b[1],0,b[1]+30,0,0,b[0],1,'rgba(0,0,0,0.25)'));rr(b[1],86,30,26,4);ctx.globalAlpha=0.75;fs(b[0]);ctx.globalAlpha=1;ctx.fillStyle='rgba(255,255,255,0.22)';ctx.fillRect(b[1]+3,88,24,3);txt('2000',b[1]+15,103,8,'#fff',true);
    rr(b[1]+3,168,24,24,4);fs(b[0]);ctx.fillStyle='rgba(255,255,255,0.2)';ctx.fillRect(b[1]+6,170,18,3);ctx.fillStyle='rgba(0,0,0,0.2)';ctx.fillRect(b[1]+3,186,24,6);});
  // the poster (drawn exactly as in the original)
  R(476,70,124,150,'#2b2140',6);ctx.strokeStyle='#ffd24a';ctx.lineWidth=2;ctx.strokeRect(482,76,112,138);
  txt('EL JAGUAR',538,104,13,'#ffd24a',true);txt('WINS',538,124,16,'#ffd24a',true);txt('(someday)',538,200,9,'rgba(255,255,255,0.55)');
  ell(538,158,20,18,'#f4a261');poly([[522,146],[518,132],[530,142]],'#f4a261');poly([[554,146],[558,132],[546,142]],'#f4a261');ell(531,156,3,3,INK);ell(545,156,3,3,INK);
  ctx.textAlign='left';
};
MFG.studio=function(){
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.1;ctx.fillStyle=lg(0,58,0,GY+30,0,'rgba(255,226,160,1)',1,'rgba(255,226,160,0)');ctx.beginPath();ctx.moveTo(320,58);ctx.lineTo(340,58);ctx.lineTo(500,GY+40);ctx.lineTo(160,GY+40);ctx.closePath();ctx.fill();ctx.restore();
  glow(330,58,26,'rgba(255,230,170,0.9)',0.7);glow(538,145,90,'rgba(255,210,74,0.5)',0.22);motes('#ffe9b0',0.5);
};

// The stage
MB.stage=function(){
  ctx.fillStyle=lg(0,0,0,GY,0,'#22060e',1,'#4a1020');ctx.fillRect(-320,-200,1280,GY+200);
  ctx.fillStyle='rgba(0,0,0,0.12)';for(let x=-300;x<960;x+=30){ctx.fillRect(x,0,12,GY);}
  // floor boards
  floorGrad('#c08344','#7c4d20','rgba(255,236,170,0.22)');
  ctx.strokeStyle='#8f5c28';ctx.lineWidth=2;ctx.beginPath();for(let x=-320;x<960;x+=64){ctx.moveTo(x,GY);ctx.lineTo(320+(x-320)*1.25,H+10);}ctx.stroke();
  ctx.strokeStyle='rgba(0,0,0,0.12)';ctx.lineWidth=1;ctx.beginPath();[GY+22,GY+50].forEach(y=>{ctx.moveTo(-320,y);ctx.lineTo(960,y);});ctx.stroke();
  // side curtains with folds (same edges as the original)
  [[0,1],[W,-1]].forEach(s=>{for(let k=0;k<4;k++){const x=s[0]+s[1]*k*22-(s[1]<0?22:0);ctx.fillStyle=lg(x,0,x+22,0,0,k%2?'#7d1020':'#a3172b',0.5,k%2?'#b01c30':'#d42843',1,k%2?'#7d1020':'#a3172b');ctx.fillRect(x,0,22,GY+10);}
    ctx.fillStyle='#ffd24a';ctx.fillRect(s[1]>0?0:W-88,GY+4,88,5);ctx.fillStyle='rgba(0,0,0,0.3)';ctx.fillRect(s[1]>0?88:W-92,0,4,GY+10);});
  ctx.fillStyle=lg(0,-200,0,0,0,'#7d1020',1,'#a3172b');ctx.fillRect(-320,-200,1280,202);
  // valance
  ctx.fillStyle=lg(0,0,0,56,0,'#d42843',1,'#9c1528');ctx.beginPath();ctx.moveTo(-40,0);for(let x=-40;x<=W+40;x+=40){ctx.quadraticCurveTo(x+20,56,x+40,30);}ctx.lineTo(W+40,0);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,0.18)';ctx.lineWidth=1.2;ctx.beginPath();for(let x=0;x<=W;x+=40){ctx.moveTo(x,0);ctx.lineTo(x,30);}ctx.stroke();
  ctx.strokeStyle='#ffd24a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-40,30);for(let x=-40;x<=W+40;x+=40){ctx.quadraticCurveTo(x+20,56,x+40,30);}ctx.stroke();
  ctx.fillStyle='#ffd24a';for(let x=20;x<W;x+=40){ctx.beginPath();ctx.arc(x+20,44,3,0,Math.PI*2);ctx.fill();}
  // footlights
  for(let x=100;x<W-90;x+=34){ell(x,H-6,7,5,'#ffe9a0');}
};
MFG.stage=function(){
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=0;i<3;i++){const x=140+i*180,sw=Math.sin(fr_g*0.02+i*2)*30;ctx.fillStyle=lg(0,0,0,GY+20,0,'rgba(255,240,180,0.26)',1,'rgba(255,240,180,0)');ctx.beginPath();ctx.moveTo(x-8,0);ctx.lineTo(x+8,0);ctx.lineTo(x+70+sw,GY+20);ctx.lineTo(x-70+sw,GY+20);ctx.closePath();ctx.fill();
    ctx.globalAlpha=0.16;el(x+sw,GY+16,74,13);fs('#fff0b4');ctx.globalAlpha=1;}
  ctx.restore();
  for(let x=100;x<W-90;x+=68)glow(x,H-6,30,'rgba(255,233,160,0.8)',0.35);motes('#ffe9b0',0.4);
};

// The spooky hill (the Fool Moon is a character: drawn exactly as in the original)
MB.spooky=function(){
  ctx.fillStyle=lg(0,-40,0,GY,0,'#0a0620',0.6,'#2a1548',1,'#4a2468');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.1,()=>stars(0.75));
  par(0.3,()=>{ctx.fillStyle='rgba(60,30,90,0.6)';[[60,150,120,40],[300,170,160,36],[560,150,130,44],[-120,170,150,30],[780,160,140,36]].forEach(c=>{el(c[0],c[1],c[2],c[3]);ctx.fill();});});
  ctx.fillStyle=rg(110,80,20,130,'rgba(243,236,200,0.32)','rgba(243,236,200,0)');ctx.fillRect(-30,-60,280,280);
  ell(110,80,30,30,'#f3ecc8');ell(100,74,3.5,4.5,INK);ell(120,74,3.5,4.5,INK);ctx.strokeStyle=INK;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(110,84,13,0.15,Math.PI-0.15);ctx.stroke();
  [['#e02b3a',-22,-0.5],['#3fa9f5',0,0],['#49c96d',22,0.5]].forEach(h=>{ctx.save();ctx.translate(110+h[1],56);ctx.rotate(h[2]);poly([[-10,0],[10,0],[0,-28+Math.sin(fr_g*0.1+h[1])*2]],h[0]);ell(0,-29,3.5,3.5,'#ffd24a');ctx.restore();});
  par(0.55,()=>hills(GY-14,20,'#231538',5.2));
  // the hill, the house and the tree: same shapes and places
  ctx.fillStyle=lg(0,GY-50,0,GY,0,'#241640',1,'#150c26');ctx.beginPath();ctx.ellipse(330,GY,380,50,0,Math.PI,0);ctx.fill();
  poly([[430,GY-40],[426,GY-170],[470,GY-214],[512,GY-168],[516,GY-140],[560,GY-150],[600,GY-120],[604,GY-40]],'#140d24');
  ctx.strokeStyle='rgba(120,90,170,0.35)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(426,GY-170);ctx.lineTo(470,GY-214);ctx.lineTo(512,GY-168);ctx.moveTo(516,GY-140);ctx.lineTo(560,GY-150);ctx.lineTo(600,GY-120);ctx.stroke();
  ctx.fillStyle='#140d24';ctx.fillRect(488,GY-226,10,30);
  [[446,GY-150],[486,GY-150],[540,GY-110],[576,GY-110],[446,GY-90]].forEach((w,i)=>{ctx.globalAlpha=0.7+Math.sin(fr_g*0.07+i)*0.25;R(w[0],w[1],14,20,'#ffd24a');ctx.globalAlpha=1;ctx.strokeStyle='#140d24';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(w[0]+7,w[1]);ctx.lineTo(w[0]+7,w[1]+20);ctx.moveTo(w[0],w[1]+10);ctx.lineTo(w[0]+14,w[1]+10);ctx.stroke();});
  R(500,GY-78,24,40,'#2a1a3d');ctx.beginPath();ctx.arc(512,GY-78,12,Math.PI,0);ctx.fillStyle='#2a1a3d';ctx.fill();el(519,GY-58,1.6,1.6);fs('#ffd24a');
  ln([[250,GY],[254,GY-70],[236,GY-104]],'#140d24',6);ln([[254,GY-70],[276,GY-98]],'#140d24',4);ln([[244,GY-88],[226,GY-92]],'#140d24',3);ln([[268,GY-88],[284,GY-84]],'#140d24',2);ln([[236,GY-104],[228,GY-120]],'#140d24',2.4);
  floorGrad('#243424','#101a12','rgba(170,150,255,0.14)');
  TUFTS.forEach(t=>{if(t[3]>0.35)tuft(t[0],t[1],t[2],'#1a2a1c');});
  for(let i=0;i<4;i++){ctx.globalAlpha=0.12;ell((i*190+fr_g*0.3)%(W+200)-100,GY-6+i*4,120,12,'#cfd8ff');}ctx.globalAlpha=1;
};
MFG.spooky=function(){
  grade('rgba(196,178,238,0.4)');
  [[453,GY-140],[493,GY-140],[547,GY-100],[583,GY-100],[453,GY-80]].forEach((w,i)=>glow(w[0],w[1],22,'rgba(255,210,74,0.9)',0.35+Math.sin(fr_g*0.07+i)*0.12));
  glow(110,80,90,'rgba(243,236,200,0.6)',0.3);
  for(let i=0;i<5;i++){ctx.globalAlpha=0.1;ell((i*170+fr_g*0.22+60)%(W+240)-120,GY+10+i*9,150,13,'#cfd8ff');}ctx.globalAlpha=1;
};

// The Dessert (a desert made of dessert)
MB.dessert=function(){
  ctx.fillStyle=lg(0,-40,0,GY,0,'#ff8a4c',0.6,'#ffc27a',1,'#ffe9b8');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.1,()=>{ctx.fillStyle=rg(540,70,10,150,'rgba(255,240,200,0.55)','rgba(255,240,200,0)');ctx.fillRect(380,-90,320,320);});
  ell(540,70,24,24,'#d7263d');el(532,62,7,5,-0.5);fs('rgba(255,255,255,0.35)');ln([[540,48],[552,26]],'#3c7a2a',3);
  par(0.35,()=>{[[20,90,70],[220,70,100],[450,100,80],[700,80,90],[-140,80,90]].forEach(m=>{const x=m[0],t=GY-m[1],w=m[2];poly([[x-w*0.62,GY],[x-w*0.45,t],[x+w*0.45,t],[x+w*0.62,GY]],'#f2bd72');poly([[x-w*0.47,t+10],[x-w*0.45,t],[x+w*0.45,t],[x+w*0.47,t+10],[x+w*0.2,t+16],[x-w*0.1,t+9],[x-w*0.3,t+15]],'#c98a4a');});});
  // the three cake mesas: same shapes, with a lit side and a shaded side
  [[110,150,90],[330,120,130],[560,170,80]].forEach(m=>{const x=m[0],t=GY-m[1],w=m[2];
    ctx.fillStyle=lg(x-w*0.62,0,x+w*0.62,0,0,'#f4b54e',0.55,'#e9a53f',1,'#c98428');ctx.beginPath();ctx.moveTo(x-w*0.62,GY);ctx.lineTo(x-w*0.45,t);ctx.lineTo(x+w*0.45,t);ctx.lineTo(x+w*0.62,GY);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(140,80,20,0.25)';ctx.lineWidth=1;ctx.beginPath();for(let k=1;k<4;k++){const yy=t+k*(GY-t)/4,e=0.45+0.17*k/4;ctx.moveTo(x-w*e,yy);ctx.lineTo(x+w*e,yy);}ctx.stroke();
    poly([[x-w*0.47,t+14],[x-w*0.45,t],[x+w*0.45,t],[x+w*0.47,t+14],[x+w*0.3,t+22],[x+w*0.12,t+12],[x-w*0.1,t+26],[x-w*0.3,t+13]],'#8a4b12');
    ctx.fillStyle='rgba(255,220,170,0.3)';ctx.fillRect(x-w*0.42,t+2,w*0.5,2.4);});
  floorGrad('#d39a56','#a8703a','rgba(255,236,190,0.35)');
  ctx.globalAlpha=0.5;[[100,GY+30,120,10],[360,GY+56,170,12],[560,GY+28,110,9]].forEach(d=>ell(d[0],d[1],d[2],d[3],'#b5763a'));ctx.globalAlpha=1;
  for(let i=0;i<26;i++){ctx.save();ctx.translate((i*53+17)%W,GY+12+(i*29)%70);ctx.rotate(i);R(-4,-1.5,8,3,LIGHTC[i%5],1.5);ctx.restore();}
  [[230,54],[470,40],[36,34]].forEach((c,i)=>{const x=c[0],h=c[1];softShadow(x+6,GY+1,12,3,0.2);for(let k=0;k<h;k+=8)R(x-5,GY-k-8,10,8,k%16?'#fff':'#ff6b8b');ctx.fillStyle='rgba(0,0,0,0.1)';ctx.fillRect(x+2,GY-h,3,h);
    const fl=Math.sin(fr_g*0.2+i)*2;ell(x+fl*0.4,GY-h-8,4,7,'#ffd24a');ell(x+fl*0.4,GY-h-6,2,4,'#ff7b00');});
};
MFG.dessert=function(){[[230,54],[470,40],[36,34]].forEach(c=>glow(c[0],GY-c[1]-8,24,'rgba(255,200,90,0.9)',0.45));glow(540,70,260,'rgba(255,235,190,0.4)',0.45);grade('rgba(255,236,214,0.3)');};

// The Spice (space, but spice)
MB.spice=function(){
  ctx.fillStyle=lg(0,-40,0,GY,0,'#05030e',1,'#1a0a16');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.08,()=>{ctx.fillStyle=rg(260,150,10,260,'rgba(200,70,40,0.2)','rgba(200,70,40,0)');ctx.fillRect(-20,-120,560,540);ctx.fillStyle=rg(560,40,10,180,'rgba(120,90,200,0.16)','rgba(120,90,200,0)');ctx.fillRect(360,-160,400,400);stars(0.95);});
  par(0.3,()=>{
    ctx.save();ctx.translate(500,96);ctx.rotate(0.25);rr(-26,-34,52,74,12);fs(lg(-26,0,26,0,0,'#f6f1e6',0.6,'#e9e4d8',1,'#a9a498'));R(-22,-44,44,14,'#b8b8c4',5);ctx.fillStyle='rgba(255,255,255,0.4)';ctx.fillRect(-20,-42,40,3);[[-10,-38],[0,-40],[10,-38]].forEach(p=>ell(p[0],p[1],2,2,INK));txt('P',0,14,30,INK,true);ctx.restore();
    ctx.save();ctx.translate(112,82);ctx.rotate(-0.3);rr(-18,-24,36,52,9);fs(lg(-18,0,18,0,0,'#ffffff',0.6,'#f7f7fb',1,'#b4b4c4'));R(-15,-31,30,10,'#b8b8c4',4);txt('S',0,10,20,INK,true);ctx.restore();ctx.textAlign='left';});
  floorGrad('#b64424','#6a1e10','rgba(255,150,90,0.3)');
  [[80,GY+4,130,12],[330,GY+2,170,14],[570,GY+5,120,11]].forEach(d=>{ctx.fillStyle=lg(0,d[1]-d[3],0,d[1],0,'#d05a36',1,'#b9452a');ctx.beginPath();ctx.ellipse(d[0],d[1],d[2],d[3],0,Math.PI,0);ctx.fill();});
  ctx.fillStyle='rgba(80,20,10,0.3)';STONESM.forEach(s=>{el(s[0],s[1],s[2],2.2);ctx.fill();});
  ctx.fillStyle='#2a1a12';for(let i=0;i<34;i++){const x=(i*71+fr_g*(0.3+(i%4)*0.1))%W,y=(i*43+Math.sin(fr_g*0.02+i)*10+400)%GY;ctx.globalAlpha=0.6;ctx.fillRect(x,y,2,2);}ctx.globalAlpha=1;
};
const STONESM=(function(){const r=seeded(77),a=[];for(let i=0;i<22;i++)a.push([r()*640,GY+16+r()*70,6+r()*16]);return a;})();
MFG.spice=function(){ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle=lg(0,GY-70,0,GY+10,0,'rgba(255,110,60,0)',1,'rgba(255,110,60,0.16)');ctx.fillRect(-320,GY-70,1280,80);ctx.restore();};

// The pie-rat ship
MB.sea=function(){
  ctx.fillStyle=lg(0,-40,0,200,0,'#4aa6dc',1,'#e6f7ff');ctx.fillRect(-320,-200,1280,400);
  par(0.08,()=>{ctx.fillStyle=rg(560,70,10,170,'rgba(255,252,220,0.7)','rgba(255,252,220,0)');ctx.fillRect(380,-110,360,360);el(560,70,20,20);fs('#fffbe0');});
  par(0.2,()=>clouds('#ffffff',0.92));
  ctx.fillStyle=lg(0,196,0,GY,0,'#1f6ea8',0.5,'#2a86c0',1,'#5ab4d8');ctx.fillRect(-320,196,1280,GY-196);
  ctx.fillStyle='rgba(255,255,255,0.5)';ctx.fillRect(-320,196,1280,1.4);
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle='rgba(255,250,210,0.5)';for(let i=0;i<16;i++){const y=202+i*5.6,w=10+i*3+Math.sin(fr_g*0.09+i)*6;ctx.globalAlpha=0.25+0.3*Math.abs(Math.sin(fr_g*0.07+i*1.7));ctx.fillRect(560-w/2+Math.sin(fr_g*0.05+i)*4,y,w,1.6);}ctx.restore();ctx.globalAlpha=1;
  for(let r=0;r<5;r++){ctx.strokeStyle='rgba(255,255,255,0.35)';ctx.lineWidth=2;ctx.beginPath();for(let x=-20;x<=W+20;x+=10){const y=206+r*20+Math.sin(x*0.05+fr_g*0.05+r)*3;x>-20?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}
  // mast, sail and flag: same places as the original
  ctx.fillStyle=lg(314,0,326,0,0,'#8a5a30',1,'#55361a');ctx.fillRect(314,-200,12,GY+200);
  ctx.strokeStyle='rgba(60,40,20,0.7)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(320,24);ctx.lineTo(60,GY-24);ctx.moveTo(320,24);ctx.lineTo(620,GY-24);ctx.stroke();
  ctx.beginPath();ctx.moveTo(326,34);ctx.lineTo(470,60);ctx.quadraticCurveTo(486+Math.sin(fr_g*0.04)*3,115,470,170);ctx.lineTo(326,190);ctx.closePath();fs(lg(326,0,480,0,0,'#fffaea',0.7,'#fff6dc',1,'#e6d8b4'),INK,2);
  ctx.strokeStyle='rgba(120,100,60,0.25)';ctx.lineWidth=1;ctx.beginPath();[70,112,154].forEach(y=>{ctx.moveTo(328,y-10);ctx.lineTo(472,y);});ctx.stroke();
  ell(398,112,30,30,'#e2a35a');ell(398,112,22,22,'#c8553d');ln([[398,112],[398,90]],'#fff6dc',2);ln([[398,112],[417,123]],'#fff6dc',2);ln([[398,112],[379,123]],'#fff6dc',2);
  poly([[314,20],[270,30+Math.sin(fr_g*0.08)*2],[314,40]],INK);
  // deck
  floorGrad('#9a6a36','#5e3c1a','rgba(255,230,180,0.18)');for(let i=0;i<5;i++)R(-320,GY+i*18,1280,2,'#6f4520');
  ctx.strokeStyle='rgba(60,35,12,0.35)';ctx.lineWidth=1;ctx.beginPath();for(let i=0;i<5;i++){for(let x=-300+(i%2)*70;x<960;x+=140){ctx.moveTo(x,GY+i*18+2);ctx.lineTo(x,GY+i*18+18);}}ctx.stroke();
  ctx.fillStyle=lg(0,GY-24,0,GY-19,0,'#8a5a30',1,'#55361a');ctx.fillRect(-320,GY-24,1280,5);for(let x=20-460;x<960;x+=46){ctx.fillStyle=lg(x,0,x+6,0,0,'#7c5028',1,'#55361a');ctx.fillRect(x,GY-24,6,24);}
};
MFG.sea=function(){glow(560,70,280,'rgba(255,250,210,0.4)',0.5);};

// The blank page
MB.blank=function(){
  ctx.fillStyle=rg(300,160,60,560,'#fffef8','#f1eede');ctx.fillRect(-320,-200,1280,800);
  ctx.fillStyle='rgba(120,110,80,0.05)';PAPERM.forEach(p=>{ctx.fillRect(p[0],p[1],p[2],0.8);});
  for(let y=58;y<H;y+=28)R(-320,y,1280,1.5,Math.abs(y-GY)<14?'#8fb8e0':'#c7def4');
  R(-320,GY,1280,2,'#8fb8e0');R(64,-200,2,800,'#f2a3a3');
  [70,200,330].forEach(y=>{el(31.5,y+1.5,9,9);fs('rgba(0,0,0,0.14)');ell(30,y,9,9,'#e6e2d3');el(30,y,9,9);ctx.strokeStyle='rgba(0,0,0,0.12)';ctx.lineWidth=1;ctx.stroke();});
};
const PAPERM=(function(){const r=seeded(13),a=[];for(let i=0;i<120;i++)a.push([r()*640,r()*400,4+r()*26]);return a;})();
MFG.blank=function(){ctx.fillStyle=lg(0,0,0,60,0,'rgba(60,50,30,0.14)',1,'rgba(60,50,30,0)');ctx.fillRect(-320,-200,1280,260);ctx.fillStyle=lg(560,0,660,0,0,'rgba(60,50,30,0)',1,'rgba(60,50,30,0.16)');ctx.fillRect(560,-200,400,800);};

// The cutting room floor
MB.cutting=function(){
  ctx.fillStyle=lg(0,-40,0,GY,0,'#08080e',1,'#12121c');ctx.fillRect(-320,-200,1280,GY+200);
  ctx.fillStyle=rg(320,GY,20,300,'rgba(150,170,255,0.14)','rgba(150,170,255,0)');ctx.fillRect(-320,-200,1280,800);
  [[40,60,0.3],[360,40,-0.2],[200,150,0.12]].forEach(s=>{ctx.save();ctx.translate(s[0],s[1]);ctx.rotate(s[2]+Math.sin(fr_g*0.01+s[0])*0.02);
    ctx.fillStyle=lg(0,0,0,34,0,'#2c2c3a',0.5,'#23232e',1,'#191922');ctx.fillRect(0,0,300,34);
    for(let i=0;i<19;i++){R(6+i*16,3,8,5,'#0b0b12',1);R(6+i*16,26,8,5,'#0b0b12',1);}
    for(let i=0;i<6;i++){R(8+i*49,11,42,13,'rgba(255,255,255,0.07)');ctx.fillStyle='rgba(255,255,255,0.05)';ctx.fillRect(8+i*49,11,42,3);}ctx.restore();});
  ['WAFFLE','SYRUP','TAKE 9','OOPS','THE AND','SCENE 12'].forEach((w,i)=>{const x=60+(i*107)%540,y=110+(i*67)%150+Math.sin(fr_g*0.02+i)*4;ctx.globalAlpha=0.22;txt(w,x,y,11,'#fff',true);ln([[x-24,y-4],[x+24,y-4]],'#e02b3a',1.5);ctx.globalAlpha=1;});
  ctx.textAlign='left';
  floorGrad('#1c1c28','#0a0a10','rgba(160,180,255,0.1)');
  [[90,GY],[250,GY+6],[470,GY+3],[590,GY+8]].forEach((p,i)=>{softShadow(p[0],p[1]+6,34,5,0.4);for(let k=0;k<7;k++){ctx.save();ctx.translate(p[0]+((k*23+i*7)%50)-25,p[1]-((k*13)%18));ctx.rotate(k+i);R(-11,-7,22,14,k%2?'#3a3a48':'#2c2c38',2);ctx.fillStyle='rgba(255,255,255,0.06)';ctx.fillRect(-11,-7,22,3);ctx.restore();}});
};
MFG.cutting=function(){motes('#c8d4ff',0.35);};

// The writing desk
MB.desk=function(){
  ctx.fillStyle=lg(0,0,0,H,0,'#7a4e28',1,'#5a3818');ctx.fillRect(-320,-200,1280,800);
  ctx.strokeStyle='rgba(40,20,5,0.16)';ctx.lineWidth=1.2;ctx.beginPath();for(let y=-30;y<GY;y+=22){ctx.moveTo(-320,y);ctx.bezierCurveTo(100,y+6,400,y-6,960,y+3);}ctx.stroke();
  const g=ctx.createRadialGradient(320,120,30,320,160,420);g.addColorStop(0,'rgba(255,236,170,0.55)');g.addColorStop(1,'rgba(255,236,170,0)');ctx.fillStyle=g;ctx.fillRect(-320,-200,1280,800);
  ctx.save();ctx.translate(320,180);ctx.rotate(-0.03);ctx.globalAlpha=0.3;R(-244,-152,500,300,'#000',4);ctx.globalAlpha=1;R(-250,-160,500,300,'#fdfcf5',4);for(let y=-130;y<130;y+=26)R(-250,y,500,1.5,'#c7def4');R(-200,-160,2,300,'#f2a3a3');
  ctx.strokeStyle='#555';ctx.lineWidth=2;ctx.lineCap='round';
  [[-140,-80],[60,-96],[150,-10]].forEach(p=>{ctx.beginPath();ctx.arc(p[0],p[1],14,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(p[0]+4,p[1]-20,9,0,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(p[0]-5,p[1]+14);ctx.lineTo(p[0]-6,p[1]+24);ctx.moveTo(p[0]+5,p[1]+14);ctx.lineTo(p[0]+6,p[1]+24);ctx.moveTo(p[0]+13,p[1]-20);ctx.lineTo(p[0]+20,p[1]-18);ctx.stroke();});
  txt('CRANKY CHICKENS',-30,-126,15,'#555',true);ctx.restore();ctx.textAlign='left';
  floorGrad('#96642f','#6a4420');R(-320,GY,1280,4,'#6f4520');
  [['#e02b3a',20],['#3fa9f5',52],['#49c96d',596]].forEach(c=>{softShadow(c[1]+18,GY+2,16,3,0.25);rr(c[1],GY-150,24,150,3);fs(lg(c[1],0,c[1]+24,0,0,c[0],0.35,c[0],1,'rgba(0,0,0,0.35)'));rr(c[1],GY-150,24,150,3);ctx.globalAlpha=0.7;fs(c[0]);ctx.globalAlpha=1;poly([[c[1],GY-150],[c[1]+24,GY-150],[c[1]+12,GY-176]],c[0]);ctx.fillStyle='rgba(255,255,255,0.28)';ctx.fillRect(c[1]+4,GY-146,3,140);R(c[1],GY-110,24,40,'rgba(0,0,0,0.15)');});
};

// Movie night at the farm
MB.premiere=function(){
  MB.farmNight();
  softShadow(401,GY+2,170,6,0.3);
  R(236,84,330,176,'#3a2c20',4);R(244,92,314,160,'#f6f2e6');
  ctx.globalAlpha=0.1+Math.abs(Math.sin(fr_g*0.3))*0.06;R(244,92,314,160,'#8fb8e0');ctx.globalAlpha=1;
  R(248,260,6,GY-260,'#3a2c20');R(548,260,6,GY-260,'#3a2c20');
  ctx.strokeStyle='rgba(20,20,30,0.7)';ctx.lineWidth=1.5;ctx.beginPath();for(let x=0;x<=W;x+=8){const y=44+Math.sin(x/W*Math.PI*4)*8;x?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();
  for(let i=0;i<16;i++){const x=20+i*40,y=44+Math.sin(x/W*Math.PI*4)*8+5;const on=(Math.floor(fr_g/20)+i)%2===0;ctx.globalAlpha=on?1:0.5;ell(x,y,on?4:3,on?4:3,LIGHTC[i%5]);}ctx.globalAlpha=1;
};
MFG.premiere=function(){
  grade('rgba(170,182,240,0.38)');
  glow(401,172,220,'rgba(200,220,255,0.6)',0.22+Math.abs(Math.sin(fr_g*0.3))*0.05);
  for(let i=0;i<16;i++){const x=20+i*40,y=44+Math.sin(x/W*Math.PI*4)*8+5;if((Math.floor(fr_g/20)+i)%2===0)glow(x,y,14,LIGHTC[i%5],0.5);}
  glow(78,GY-50,40,'rgba(255,214,120,0.9)',0.6);glow(135,GY-50,40,'rgba(255,214,120,0.9)',0.6);
};
MB.blankEaten=function(){MB.blank();ctx.save();ctx.beginPath();ctx.rect(-320,-200,1280,GY-6+200);ctx.clip();eaten();ctx.restore();};
MFG.blankEaten=MFG.blank;
// swap the painters in: every scene and chapter card that asks for a set now gets the HD one
Object.keys(MB).forEach(k=>{if(BGS[k])BGS[k]=MB[k];});
