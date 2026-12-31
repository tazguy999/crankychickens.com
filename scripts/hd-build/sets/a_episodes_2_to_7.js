
// ── shared outdoor base: sky, sun or moon, drifting clouds, two ranges of hills, ground ──
function outdoor(o){
  ctx.fillStyle=lg(0,-40,0,GY,0,o.sky[0],0.6,o.sky[1],1,o.sky[2]);ctx.fillRect(-320,-200,1280,GY+200);
  if(o.stars)par(0.08,()=>stars(o.stars));
  if(o.sun)par(0.08,()=>{const s=o.sun;ctx.fillStyle=rg(s[0],s[1],s[2]*0.5,s[2]*6,o.sunGlow||'rgba(255,250,210,0.6)','rgba(255,250,210,0)');ctx.fillRect(s[0]-s[2]*6,s[1]-s[2]*6,s[2]*12,s[2]*12);el(s[0],s[1],s[2],s[2]);fs(s[3]);});
  if(o.clouds)par(0.2,()=>clouds(o.clouds,o.cloudAl||0.9));
  if(o.hills){par(0.3,()=>hills(GY-34,26,o.hills[0],1.2));par(0.55,()=>hills(GY-8,18,o.hills[1],4.4));}
  floorGrad(o.ground[0],o.ground[1],o.ground[2]);
  if(o.tufts)TUFTS.forEach(t=>tuft(t[0],t[1],t[2],o.tufts));
}
const DAY={sky:['#3f97dc','#86cbf0','#d8f2ff'],clouds:'#ffffff',hills:['#8cc07a','#62a552'],ground:['#7cb858','#4d8a36','rgba(170,230,110,0.4)'],tufts:'#3f7a2c'};
function dayWith(sun,extra){const o={};for(const k in DAY)o[k]=DAY[k];o.sun=sun;if(extra)for(const k in extra)o[k]=extra[k];return o;}
function bush(x,y,rx,ry,c1,c2){softShadow(x,y+ry*0.8,rx*0.9,ry*0.3,0.18);el(x,y,rx,ry);fs(rg(x-rx*0.3,y-ry*0.4,2,rx*1.2,c1,c2));el(x-rx*0.35,y-ry*0.25,rx*0.45,ry*0.5);fs('rgba(255,255,255,0.08)');}

// ══ Episode 2: the squirrel ship ══
MB['e2:space']=function(){
  ctx.fillStyle=rg(330,170,20,560,'#0a0a24','#020208');ctx.fillRect(-320,-200,1280,800);
  par(0.06,()=>{ctx.fillStyle=rg(470,110,10,230,'rgba(90,70,190,0.2)','rgba(90,70,190,0)');ctx.fillRect(220,-140,500,500);ctx.fillStyle=rg(180,60,10,170,'rgba(60,150,190,0.14)','rgba(60,150,190,0)');ctx.fillRect(0,-120,360,360);stars(1);});
  // the earth, in the same corner
  ctx.fillStyle=rg(70,H-30,70,112,'rgba(110,180,255,0.4)','rgba(110,180,255,0)');ctx.fillRect(-60,H-150,260,260);
  el(70,H-30,85,85);fs(rg(96,H-70,8,120,'#62a8e8','#1c3e66'));
  ctx.save();el(70,H-30,85,85);ctx.clip();ctx.fillStyle='rgba(110,196,120,0.62)';el(50,H-60,22,10,0.4);ctx.fill();el(108,H-78,16,8,-0.3);ctx.fill();el(20,H-22,18,9,0.2);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,0.3)';el(84+Math.sin(fr_g*0.004)*6,H-96,30,5,0.2);ctx.fill();el(34,H-44,24,4,-0.2);ctx.fill();
  ctx.fillStyle=lg(-20,0,160,0,0,'rgba(0,0,10,0.55)',0.6,'rgba(0,0,10,0)');ctx.fillRect(-20,H-120,180,180);ctx.restore();
};
MB['e2:shipInt']=function(){
  ctx.fillStyle=lg(0,0,0,GY,0,'#141a22',1,'#28323f');ctx.fillRect(-320,-200,1280,GY+200);
  for(let i=-2;i<7;i++){const x=i*140;ctx.fillStyle=lg(x,0,x+140,0,0,'rgba(255,255,255,0.035)',0.5,'rgba(255,255,255,0)',1,'rgba(0,0,0,0.12)');ctx.fillRect(x,-200,140,GY+200);ctx.strokeStyle='rgba(255,255,255,0.07)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,-200);ctx.lineTo(x,GY);ctx.stroke();}
  ctx.fillStyle='rgba(170,190,210,0.22)';for(let i=-4;i<16;i++){el(31.5+i*52,27.5,1.8,1.8);ctx.fill();el(31.5+i*52,GY-14,1.8,1.8);ctx.fill();}
  // pipes and a light strip along the wall
  ctx.fillStyle=lg(0,44,0,56,0,'#3a4654',0.5,'#55636f',1,'#2a343f');ctx.fillRect(-320,44,1280,10);
  ctx.fillStyle=lg(0,62,0,68,0,'#2f3a46',1,'#1f2730');ctx.fillRect(-320,62,1280,5);
  for(let x=-300;x<960;x+=140){rr(x+52,GY-66,36,7,3);fs('rgba(140,255,170,0.75)');}
  floorGrad('#1b222b','#0c1014','rgba(120,255,150,0.2)');
  ctx.strokeStyle='rgba(255,255,255,0.05)';ctx.lineWidth=1;ctx.beginPath();for(let i=-6;i<22;i++){ctx.moveTo(320+(i*70-320),GY);ctx.lineTo(320+(i*70-320)*1.7,H+20);}ctx.moveTo(-320,GY+34);ctx.lineTo(960,GY+34);ctx.stroke();
};
MFG['e2:shipInt']=function(){for(let x=-300;x<960;x+=140)glow(x+70,GY-62,34,'rgba(140,255,170,0.8)',0.22);};
MB['e2:throne']=function(){
  MB['e2:shipInt']();
  ctx.fillStyle='#050515';el(320,110,150,70);ctx.fill();
  ctx.save();el(320,110,150,70);ctx.clip();
  ctx.fillStyle=rg(260,90,10,200,'rgba(90,70,190,0.3)','rgba(90,70,190,0)');ctx.fillRect(160,30,320,170);
  for(let i=0;i<30;i++){ctx.globalAlpha=0.4+Math.sin(fr_g*0.03+i)*0.3;ctx.fillStyle='#dde8ff';ctx.beginPath();ctx.arc(190+(i*37)%280,60+(i*23)%100,i%4===0?1.5:0.8,0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=1;el(420,160,40,40);fs(rg(432,146,4,52,'#62a8e8','#1c3e66'));ctx.fillStyle='rgba(110,196,120,0.6)';el(410,150,12,6,0.4);ctx.fill();
  ctx.fillStyle=lg(170,40,300,150,0,'rgba(255,255,255,0.1)',0.5,'rgba(255,255,255,0)');ctx.fillRect(170,40,300,140);
  ctx.restore();
  ctx.strokeStyle='#232c36';ctx.lineWidth=9;el(320,110,150,70);ctx.stroke();ctx.strokeStyle=lg(0,40,0,180,0,'#6a7a8a',1,'#2f3a46');ctx.lineWidth=5;el(320,110,150,70);ctx.stroke();
  ctx.fillStyle='#8a9aaa';for(let i=0;i<12;i++){const a=i/12*Math.PI*2;el(320+Math.cos(a)*150,110+Math.sin(a)*70,1.8,1.8);ctx.fill();}
  // the acorn throne, in its place
  softShadow(525,GY+3,66,6,0.4);
  rr(470,GY-84,110,84,3);fs(lg(470,0,580,0,0,'#6e4f28',0.5,'#5a4020',1,'#3a2810'),'rgba(0,0,0,0.4)',1);
  for(let r=0;r<5;r++)for(let cc=0;cc<6;cc++)dAcorn(482+cc*18,GY-70+r*16,0.9);
};
MFG['e2:throne']=function(){MFG['e2:shipInt']();glow(320,110,190,'rgba(120,150,255,0.5)',0.2);};

// ══ Episode 3: the path and the vet ══
MB['e3:path']=function(){
  outdoor(dayWith([560,55,22,'#fff8d2']));
  // the dirt path, same shape
  ctx.beginPath();ctx.moveTo(200,GY);ctx.lineTo(440,GY);ctx.lineTo(640,H+10);ctx.lineTo(60,H+10);ctx.closePath();fs(lg(0,GY,0,H,0,'#d6b888',1,'#b08a58'));
  ctx.strokeStyle='rgba(120,90,50,0.3)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(240,GY+2);ctx.lineTo(150,H);ctx.moveTo(400,GY+2);ctx.lineTo(540,H);ctx.stroke();
  ctx.fillStyle='rgba(110,80,40,0.35)';[[250,GY+20,5],[330,GY+44,7],[410,GY+30,4],[300,GY+70,6],[460,GY+66,5]].forEach(p=>{el(p[0],p[1],p[2],p[2]*0.5);ctx.fill();});
  // fence
  for(let i=0;i<5;i++){const x=40+i*150;ctx.fillStyle=lg(x-2,0,x+3,0,0,'#a87a48',1,'#6e4a26');ctx.fillRect(x-2,GY-30,5,30);}
  ctx.fillStyle=lg(0,GY-26,0,GY-22,0,'#b08452',1,'#7a5530');ctx.fillRect(20,GY-26,600,4);ctx.fillStyle=lg(0,GY-14,0,GY-10,0,'#b08452',1,'#7a5530');ctx.fillRect(20,GY-14,600,4);
  [[100,GY-6],[560,GY-8],[300,GY-4]].forEach(b=>bush(b[0],b[1],20,10,'#58b058','#2f7a34'));
};
MFG['e3:path']=function(){glow(560,55,280,'rgba(255,250,200,0.35)',0.5);};
MB['e3:clinic']=function(){
  ctx.fillStyle=lg(0,0,0,GY,0,'#f4f8fb',1,'#e4edf3');ctx.fillRect(-320,-200,1280,GY+200);
  ctx.fillStyle=lg(0,GY-70,0,GY,0,'#dce8f0',1,'#cbdbe6');ctx.fillRect(-320,GY-70,1280,70);ctx.fillStyle='rgba(120,150,180,0.35)';ctx.fillRect(-320,GY-72,1280,2.4);
  floorGrad('#d2dfea','#a9bccc','rgba(255,255,255,0.5)');
  ctx.strokeStyle='rgba(120,150,180,0.3)';ctx.lineWidth=1;ctx.beginPath();for(let i=-4;i<14;i++){ctx.moveTo(i*90,GY);ctx.lineTo(i*90-30,H+10);}[GY+24,GY+56].forEach(y=>{ctx.moveTo(-320,y);ctx.lineTo(960,y);});ctx.stroke();
  // window, with the day outside
  softShadow(122,158,64,4,0.12);
  rr(60,60,120,90,3);fs('#fff','#9ab8d0',3);ctx.fillStyle=lg(0,66,0,116,0,'#5fa8dc',1,'#bfe2f6');ctx.fillRect(66,66,108,50);
  ctx.fillStyle='rgba(255,255,255,0.85)';el(104+Math.sin(fr_g*0.003)*6,84,16,5);ctx.fill();ctx.fillStyle='#8cc07a';ctx.fillRect(66,108,108,8);
  ctx.fillStyle='#fff';ctx.fillRect(66,116,108,28);ctx.strokeStyle='#9ab8d0';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(120,66);ctx.lineTo(120,116);ctx.stroke();ctx.fillStyle='#c4d6e4';ctx.fillRect(54,150,132,5);
  // the poster
  softShadow(512,174,74,4,0.12);rr(440,70,140,100,3);fs('#fff','#9ab8d0',3);ctx.fillStyle='#5fa8dc';ctx.fillRect(446,76,128,8);
  ctx.fillStyle='#446';ctx.font='11px '+FF;ctx.textAlign='center';ctx.fillText('WASH',510,105);ctx.fillText('YOUR',510,122);ctx.fillText('PAWS',510,139);ctx.textAlign='left';
  // exam table
  softShadow(325,GY+3,92,6,0.25);
  ctx.fillStyle='#8fa2b4';ctx.fillRect(262,GY-60,8,60);ctx.fillRect(380,GY-60,8,60);
  rr(250,GY-60,150,22,2);fs(lg(0,GY-60,0,GY-38,0,'#c6d4e0',1,'#a4b6c6'));
  rr(245,GY-66,160,8,3);fs(lg(0,GY-66,0,GY-58,0,'#eef4f8',1,'#cfdce8'),'rgba(90,120,150,0.4)',0.8);
};
MFG['e3:clinic']=function(){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.1;ctx.fillStyle=lg(120,116,260,GY+40,0,'rgba(255,250,220,1)',1,'rgba(255,250,220,0)');ctx.beginPath();ctx.moveTo(66,66);ctx.lineTo(174,66);ctx.lineTo(380,GY+50);ctx.lineTo(150,GY+50);ctx.closePath();ctx.fill();ctx.restore();};

// ══ Aunt Barb's porch (episodes 3 to 6): the farm, with the house on the right ══
MB.porch=function(){
  NOPALM=true;farm('day');NOPALM=false;
  // the house
  softShadow(520,GY+3,150,7,0.28);
  rr(430,GY-230,180,86,2);fs(lg(430,0,610,0,0,'#f2e8d6',1,'#d6c8ae'),'rgba(90,70,40,0.4)',1);
  ctx.strokeStyle='rgba(120,100,70,0.22)';ctx.lineWidth=1;ctx.beginPath();for(let y=GY-220;y<GY-146;y+=10){ctx.moveTo(430,y);ctx.lineTo(610,y);}ctx.stroke();
  ctx.beginPath();ctx.moveTo(414,GY-228);ctx.lineTo(520,GY-270);ctx.lineTo(626,GY-228);ctx.closePath();fs(lg(0,GY-270,0,GY-228,0,'#d6c8a8',1,'#b0a080'),'rgba(90,70,40,0.5)',1);
  [455,545].forEach(x=>{rr(x,GY-215,34,28,2);fs(lg(x,GY-215,x+34,GY-187,0,'#a8d0ee',1,'#6fa0c8'),'#8a7a5a',2);ctx.strokeStyle='#8a7a5a';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+17,GY-215);ctx.lineTo(x+17,GY-187);ctx.moveTo(x,GY-201);ctx.lineTo(x+34,GY-201);ctx.stroke();ctx.fillStyle='rgba(255,255,255,0.35)';ctx.fillRect(x+3,GY-212,8,10);});
  // porch roof beam and posts
  ctx.fillStyle=lg(0,GY-146,0,GY-139,0,'#8a5f38',1,'#5e3e20');ctx.fillRect(350,GY-146,280,7);
  [370,450,530,610].forEach(x=>{ctx.fillStyle=lg(x-2,0,x+2,0,0,'#8a5f38',1,'#5e3e20');ctx.fillRect(x-2,GY-140,4,48);});
  // deck
  ctx.fillStyle=lg(0,GY-96,0,GY-88,0,'#8a5f38',1,'#6a4526');ctx.fillRect(330,GY-96,320,8);
  ctx.fillStyle=lg(0,GY-90,0,GY,0,'#a8794a',1,'#7e5632');ctx.fillRect(340,GY-90,300,90);
  ctx.fillStyle='rgba(210,160,100,0.55)';for(let i=0;i<6;i++)ctx.fillRect(340,GY-88+i*15,300,3);
  ctx.fillStyle='rgba(0,0,0,0.12)';for(let i=0;i<6;i++)ctx.fillRect(340,GY-85+i*15,300,1.5);
};
MFG.porch=function(){glow(540,58,300,'rgba(255,250,200,0.3)',0.45);};

// ══ Episode 5: the castle ══
MB['e5:castle']=function(){
  outdoor(dayWith([560,55,22,'#fff8d2']));
  softShadow(130,GY+3,120,8,0.22);
  dCastle(130,GY);
};
MFG['e5:castle']=function(){glow(560,55,280,'rgba(255,250,200,0.35)',0.5);};

// ══ Episode 7: the den ══
MB['e7:den']=function(){
  ctx.fillStyle=lg(0,0,0,GY,0,'#5a3818',1,'#7a4e28');ctx.fillRect(-320,-200,1280,GY+200);
  for(let i=-320;i<960;i+=40){ctx.fillStyle=lg(i,0,i+40,0,0,'rgba(255,220,160,0.05)',0.5,'rgba(0,0,0,0)',1,'rgba(0,0,0,0.14)');ctx.fillRect(i,-200,40,GY+200);}
  ctx.strokeStyle='rgba(40,20,5,0.2)';ctx.lineWidth=1;ctx.beginPath();[[30,90,8],[210,180,6],[470,60,7],[560,200,9]].forEach(k=>{ctx.moveTo(k[0]+k[2],k[1]);ctx.ellipse(k[0],k[1],k[2],k[2]*0.5,0,0,Math.PI*2);});ctx.stroke();
  // window with the moon
  ctx.fillStyle=lg(0,40,0,120,0,'#0a0a28',1,'#1c1c4a');ctx.fillRect(60,40,110,80);
  ctx.fillStyle='#dde8ff';[[76,56],[98,92],[150,100],[128,50],[84,108]].forEach((p,i)=>{ctx.globalAlpha=0.5+Math.sin(fr_g*0.04+i)*0.3;ctx.fillRect(p[0],p[1],1.6,1.6);});ctx.globalAlpha=1;
  ctx.fillStyle=rg(140,64,4,30,'rgba(232,224,208,0.4)','rgba(232,224,208,0)');ctx.fillRect(110,40,60,60);el(140,64,9,9);fs('#e8e0d0');
  ctx.strokeStyle='#3a2410';ctx.lineWidth=5;ctx.strokeRect(60,40,110,80);ctx.beginPath();ctx.moveTo(115,40);ctx.lineTo(115,120);ctx.stroke();ctx.fillStyle='#4a2e14';ctx.fillRect(54,120,122,6);
  // pennant
  ctx.beginPath();ctx.moveTo(220,50);ctx.lineTo(360,66);ctx.lineTo(220,82);ctx.closePath();fs(lg(220,0,360,0,0,'#1c3a6a',1,'#0e2040'),'rgba(0,0,0,0.3)',0.8);ctx.fillStyle='#ffc52f';ctx.fillRect(220,50,4,32);
  ctx.fillStyle='#ffc52f';ctx.font='bold 13px '+FF;ctx.fillText('BREW CREW',232,71);
  // hay floor and the hay bale couch
  floorGrad('#d2ac54','#a07a30','rgba(255,236,170,0.35)');
  ctx.strokeStyle='rgba(120,80,20,0.3)';ctx.lineWidth=1;ctx.beginPath();STRAW.forEach(s=>{ctx.moveTo(s[0],s[1]);ctx.lineTo(s[0]+s[2],s[1]-2);});ctx.stroke();
  softShadow(210,GY+3,150,6,0.25);
  rr(70,GY-26,280,26,3);fs(lg(0,GY-26,0,GY,0,'#e4c06a',1,'#c09a44'),'rgba(120,80,20,0.4)',0.8);
  ctx.strokeStyle='rgba(120,80,20,0.4)';ctx.lineWidth=1;for(let i=74;i<350;i+=9){ctx.beginPath();ctx.moveTo(i,GY-26);ctx.lineTo(i+4,GY);ctx.stroke();}
  ctx.strokeStyle='#8a5a20';ctx.lineWidth=2;[150,270].forEach(x=>{ctx.beginPath();ctx.moveTo(x,GY-26);ctx.lineTo(x,GY);ctx.stroke();});
};
const STRAW=(function(){const r=seeded(52),a=[];for(let i=0;i<70;i++)a.push([-20+r()*680,GY+8+r()*80,6+r()*12]);return a;})();
MFG['e7:den']=function(){ctx.fillStyle=rg(300,GY-20,30,380,'rgba(255,200,110,0.16)','rgba(255,200,110,0)');ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillRect(-320,-200,1280,800);ctx.restore();grade('rgba(255,236,214,0.35)');glow(140,64,60,'rgba(210,220,255,0.6)',0.3);motes('#ffe9b0',0.4);};
