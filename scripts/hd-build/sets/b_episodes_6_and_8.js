
// ══ Episode 6: the road trip to the mall ══
function asphalt(y){ctx.fillStyle=lg(0,y,0,H+10,0,'#55555e',1,'#2c2c34');ctx.fillRect(-320,y,1280,H-y+60);ctx.fillStyle='rgba(255,255,255,0.03)';GRIT.forEach(g=>{if(g[1]>y)ctx.fillRect(g[0],g[1],g[2],1);});}
const GRIT=(function(){const r=seeded(88),a=[];for(let i=0;i<90;i++)a.push([-40+r()*720,GY+r()*90,3+r()*10]);return a;})();
MB['e6:road']=function(){
  ctx.fillStyle=lg(0,-40,0,GY,0,'#4a9fde',0.6,'#9ad2f2',1,'#e2f4ff');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.08,()=>{ctx.fillStyle=rg(560,50,10,150,'rgba(255,250,210,0.55)','rgba(255,250,210,0)');ctx.fillRect(400,-110,320,320);});
  par(0.2,()=>clouds('#ffffff',0.9));
  par(0.3,()=>hills(GY-44,22,'#8cc07a',1.2));
  ctx.fillStyle=lg(0,GY-30,0,GY,0,'#86b862',1,'#5e9044');ctx.fillRect(-320,GY-30,1280,32);
  [[70,GY-34],[300,GY-38],[520,GY-32]].forEach(b=>bush(b[0],b[1],26,16,'#6fa650','#3f6e2c'));
  asphalt(GY);ctx.fillStyle='rgba(255,255,255,0.5)';ctx.fillRect(-320,GY+3,1280,2);
  ctx.fillStyle='#ffd44a';for(let i=-4;i<14;i++)ctx.fillRect(i*76+((T*40)%76)-76,GY+26,40,5);
};
MFG['e6:road']=function(){glow(560,50,260,'rgba(255,250,200,0.3)',0.45);};
MB['e6:culvers']=function(){
  ctx.fillStyle=lg(0,-40,0,GY,0,'#3f97dc',0.6,'#86cbf0',1,'#d8f2ff');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.2,()=>clouds('#ffffff',0.9));par(0.4,()=>hills(GY-20,16,'#8cc07a',2.2));
  softShadow(320,GY+3,190,8,0.3);
  rr(150,GY-120,340,120,2);fs(lg(150,0,490,0,0,'#f2ebde',1,'#d6ccba'),'rgba(90,80,60,0.4)',1);
  ctx.fillStyle=lg(0,GY-132,0,GY-116,0,'#2550a8',1,'#16357a');ctx.fillRect(146,GY-132,348,16);ctx.fillStyle='rgba(255,255,255,0.2)';ctx.fillRect(146,GY-132,348,3);
  [180,290].forEach(x=>{rr(x,GY-96,80,50,2);fs(lg(x,GY-96,x+80,GY-46,0,'#bfe6f6',1,'#7fc0e0'),'#8a94a0',1.6);ctx.fillStyle='rgba(255,255,255,0.4)';ctx.beginPath();ctx.moveTo(x+8,GY-46);ctx.lineTo(x+30,GY-96);ctx.lineTo(x+44,GY-96);ctx.lineTo(x+22,GY-46);ctx.closePath();ctx.fill();});
  rr(400,GY-92,54,92,2);fs(lg(400,0,454,0,0,'#7c5a36',1,'#553a1e'),'rgba(0,0,0,0.4)',1);el(446,GY-46,2.4,2.4);fs('#d9a441');
  asphalt(GY);ctx.fillStyle='#ffd44a';for(let i=-4;i<12;i++)ctx.fillRect(20+i*90,GY+30,52,4);
  dCulversSign(80,GY);
};
MB['e6:culversInt']=function(){
  ctx.fillStyle=lg(0,0,0,GY,0,'#f6f1e6',1,'#e6dece');ctx.fillRect(-320,-200,1280,GY+200);
  ctx.fillStyle=lg(0,GY-140,0,GY-114,0,'#2550a8',1,'#16357a');ctx.fillRect(-320,GY-140,1280,26);
  ctx.fillStyle='#fff';ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.fillText('FLAVOR OF THE DAY: TURTLE',W/2,GY-122);ctx.textAlign='left';
  ctx.fillStyle=lg(0,GY-114,0,GY-74,0,'#e2d8c4',1,'#cfc3aa');ctx.fillRect(-320,GY-114,1280,40);ctx.fillStyle='rgba(0,0,0,0.1)';ctx.fillRect(-320,GY-76,1280,3);
  // hanging lamps
  [130,320,510].forEach(x=>{ctx.strokeStyle='#3a3a42';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x,-40);ctx.lineTo(x,36);ctx.stroke();ctx.beginPath();ctx.moveTo(x-13,48);ctx.quadraticCurveTo(x,28,x+13,48);ctx.closePath();fs('#c0392b','rgba(0,0,0,0.3)',0.8);el(x,48,8,2.4);fs('#fff3c4');});
  floorGrad('#9a7a4e','#6a4e2c','rgba(255,236,190,0.25)');
  for(let i=-4;i<14;i++){ctx.fillStyle='#6a4a2a';ctx.fillRect(i*82,GY,4,H-GY+20);}
  ctx.fillStyle='rgba(255,255,255,0.05)';ctx.fillRect(-320,GY+18,1280,10);
};
MFG['e6:culversInt']=function(){[130,320,510].forEach(x=>glow(x,50,70,'rgba(255,236,170,0.7)',0.35));};
MB['e6:mallExt']=function(){
  ctx.fillStyle=lg(0,-40,0,GY,0,'#3a8ed6',0.6,'#84c2ee',1,'#d4ecfb');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.2,()=>clouds('#ffffff',0.9));
  softShadow(320,GY+4,300,9,0.3);
  rr(40,GY-170,560,170,2);fs(lg(40,0,600,0,0,'#c8ccd4',0.5,'#b8bcc4',1,'#9aa0aa'),'rgba(70,80,90,0.4)',1);
  ctx.fillStyle=lg(0,GY-182,0,GY-168,0,'#aab0ba',1,'#868c96');ctx.fillRect(36,GY-182,568,14);
  for(let r=0;r<3;r++)for(let c=0;c<11;c++){const x=60+c*50,y=GY-160+r*46;if(r===2&&c>=4&&c<=6)continue;ctx.fillStyle=lg(x,y,x+38,y+30,0,'#a6e4fa',1,'#5fb4dc');ctx.fillRect(x,y,38,30);ctx.fillStyle='rgba(255,255,255,0.35)';ctx.fillRect(x+3,y+3,9,24);}
  rr(250,GY-60,140,60,2);fs(lg(0,GY-60,0,GY,0,'#2550a8',1,'#16357a'),'rgba(0,0,0,0.3)',1);
  ctx.fillStyle='#fff';ctx.font='bold 13px Arial';ctx.textAlign='center';ctx.fillText('MALL OF AMERICA',320,GY-34);ctx.textAlign='left';
  ctx.fillStyle='rgba(160,220,255,0.5)';ctx.fillRect(290,GY-24,26,24);ctx.fillRect(324,GY-24,26,24);
  asphalt(GY);ctx.fillStyle='rgba(255,255,255,0.35)';for(let i=-3;i<14;i++)ctx.fillRect(i*70+10,GY+10,2.4,40);
};
MB['e6:mallInt']=function(){
  ctx.fillStyle=lg(0,0,0,GY,0,'#f4f7fb',1,'#e2e8f2');ctx.fillRect(-320,-200,1280,GY+200);
  // glass roof
  ctx.fillStyle=lg(0,-200,0,60,0,'#bfe0f6',1,'#e4eef8');ctx.fillRect(-320,-200,1280,260);
  ctx.strokeStyle='rgba(140,170,200,0.55)';ctx.lineWidth=2;ctx.beginPath();for(let i=-4;i<14;i++){ctx.moveTo(i*76,-200);ctx.lineTo(i*76,60);}ctx.moveTo(-320,60);ctx.lineTo(960,60);ctx.moveTo(-320,20);ctx.lineTo(960,20);ctx.stroke();
  // two balcony levels with shop fronts
  [[GY-150,['#ffd0d8','#d0e8ff','#fff0c0','#d8f4d0']],[GY-84,['#d0e8ff','#fff0c0','#e8d8ff','#ffd8c0']]].forEach(l=>{const y=l[0];
    for(let i=-2;i<8;i++){ctx.fillStyle=l[1][(i+4)%4];ctx.globalAlpha=0.6;ctx.fillRect(i*120+10,y-44,100,44);ctx.globalAlpha=1;ctx.fillStyle='rgba(120,140,170,0.5)';ctx.fillRect(i*120+10,y-48,100,5);}
    ctx.fillStyle=lg(0,y,0,y+18,0,'#d6deea',1,'#b4c0d0');ctx.fillRect(-320,y,1280,18);
    ctx.strokeStyle='rgba(120,140,170,0.6)';ctx.lineWidth=1;ctx.beginPath();for(let x=-310;x<960;x+=14){ctx.moveTo(x,y-12);ctx.lineTo(x,y);}ctx.moveTo(-320,y-12);ctx.lineTo(960,y-12);ctx.stroke();});
  // the coaster
  ctx.strokeStyle='rgba(120,40,30,0.5)';ctx.lineWidth=1.4;ctx.beginPath();[220,270,320,370,420].forEach(x=>{const t=(x-180)/280,y=GY-160-4*50*t*(1-t)*0.5;ctx.moveTo(x,y+2);ctx.lineTo(x,GY-150);});ctx.stroke();
  ctx.strokeStyle='#d8543a';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(180,GY-160);ctx.quadraticCurveTo(320,GY-210,460,GY-160);ctx.stroke();
  // planters
  softShadow(120,GY-16,46,6,0.18);softShadow(520,GY-16,40,6,0.18);
  bush(120,GY-46,44,28,'#a4d47c','#5f9a44');bush(520,GY-40,38,22,'#7cb058','#3f7030');
  rr(84,GY-26,72,26,4);fs(lg(0,GY-26,0,GY,0,'#e8ecf2',1,'#c4ccd8'),'rgba(100,120,150,0.4)',0.8);rr(488,GY-22,64,22,4);fs(lg(0,GY-22,0,GY,0,'#e8ecf2',1,'#c4ccd8'),'rgba(100,120,150,0.4)',0.8);
  floorGrad('#c8d0dc','#98a4b6','rgba(255,255,255,0.55)');
  ctx.strokeStyle='rgba(255,255,255,0.35)';ctx.lineWidth=1;ctx.beginPath();for(let i=-6;i<22;i++){ctx.moveTo(320+(i*60-320),GY);ctx.lineTo(320+(i*60-320)*1.7,H+20);}[GY+26,GY+60].forEach(y=>{ctx.moveTo(-320,y);ctx.lineTo(960,y);});ctx.stroke();
};
MFG['e6:mallInt']=function(){ctx.save();ctx.globalCompositeOperation='lighter';[[150,0.09],[360,0.07],[540,0.08]].forEach(s=>{ctx.globalAlpha=s[1];ctx.fillStyle=lg(0,0,0,GY+40,0,'rgba(255,255,240,1)',1,'rgba(255,255,240,0)');ctx.beginPath();ctx.moveTo(s[0],0);ctx.lineTo(s[0]+50,0);ctx.lineTo(s[0]-10,GY+50);ctx.lineTo(s[0]-110,GY+50);ctx.closePath();ctx.fill();});ctx.restore();};
MB['e6:whirly']=function(){
  ctx.fillStyle=lg(0,-40,0,GY,0,'#0c0e14',1,'#1a1e2a');ctx.fillRect(-320,-200,1280,GY+200);
  ctx.fillStyle=lg(0,GY-190,0,GY,0,'#1e2230',1,'#2a3044');ctx.fillRect(-320,GY-190,1280,190);
  ctx.strokeStyle='rgba(255,255,255,0.04)';ctx.lineWidth=1;ctx.beginPath();for(let x=-300;x<960;x+=48){ctx.moveTo(x,GY-190);ctx.lineTo(x,GY);}ctx.stroke();
  ctx.fillStyle='rgba(255,212,74,0.5)';ctx.fillRect(-320,GY-192,1280,3);
  // lamps
  [[110,40],[320,26],[530,44]].forEach(l=>{ctx.strokeStyle='#05060a';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(l[0],-40);ctx.lineTo(l[0],l[1]-6);ctx.stroke();rr(l[0]-12,l[1]-8,24,8,3);fs('#2a2f3e');el(l[0],l[1],8,2.6);fs('#fff3c4');});
  floorGrad('#30364a','#191c28','rgba(255,212,74,0.12)');
  ctx.strokeStyle='rgba(255,212,74,0.55)';ctx.lineWidth=3;
  ctx.strokeRect(24,GY+6,W-48,H-GY-14);
  ctx.beginPath();ctx.moveTo(W/2,GY+6);ctx.lineTo(W/2,H-8);ctx.stroke();
  ctx.beginPath();ctx.ellipse(W/2,(GY+H)/2,44,26,0,0,Math.PI*2);ctx.stroke();
  dBackboard(70,GY);dBackboard(W-70,GY);
};
MFG['e6:whirly']=function(){
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.12;ctx.fillStyle='#ffd44a';
  [[110,40],[320,26],[530,44]].forEach(l=>{ctx.beginPath();ctx.moveTo(l[0]-6,l[1]);ctx.lineTo(l[0]+6,l[1]);ctx.lineTo(l[0]+84,GY+30);ctx.lineTo(l[0]-84,GY+30);ctx.closePath();ctx.fill();});ctx.restore();
  [[110,40],[320,26],[530,44]].forEach(l=>{glow(l[0],l[1],26,'rgba(255,236,170,0.9)',0.6);ctx.globalAlpha=0.1;el(l[0],GY+24,80,12);fs('#ffe9a0');ctx.globalAlpha=1;});
};

// ══ Episode 8: the DMV ══
function dmvRoom(){
  ctx.fillStyle=lg(0,26,0,GY,0,'#efe6cc',1,'#dfd3b4');ctx.fillRect(-320,-200,1280,GY+200);
  ctx.fillStyle='rgba(120,100,60,0.08)';for(let x=-320;x<960;x+=80)ctx.fillRect(x,26,2,GY-26);
  ctx.fillStyle=lg(0,GY-34,0,GY,0,'#cfc3a2',1,'#bfb18e');ctx.fillRect(-320,GY-34,1280,34);ctx.fillStyle='rgba(90,70,40,0.25)';ctx.fillRect(-320,GY-36,1280,2);
  ctx.fillStyle=lg(0,-200,0,26,0,'#c8bc9c',1,'#d8ccae');ctx.fillRect(-320,-200,1280,226);ctx.fillStyle='rgba(0,0,0,0.12)';ctx.fillRect(-320,24,1280,2);
  floorGrad('#c4d2cc','#93a39c','rgba(255,255,255,0.45)');
  ctx.strokeStyle='rgba(0,0,0,0.12)';ctx.lineWidth=1;ctx.beginPath();for(let i=-320;i<1000;i+=40){ctx.moveTo(i,GY);ctx.lineTo(i-30,H+10);}[GY+22,GY+52].forEach(y=>{ctx.moveTo(-320,y);ctx.lineTo(960,y);});ctx.stroke();
}
MB['e8:dmv']=function(){
  dmvRoom();
  const fl=typeof _flick!=='undefined'&&_flick;
  for(let i=0;i<4;i++){const on=!(fl&&(Math.floor(fr_g)+i*3)%9<4);rr(60+i*150,8,90,10,3);fs(on?'#fffbe8':'#9a947c','rgba(0,0,0,0.2)',0.8);}
  softShadow(66,114,36,3,0.12);rr(30,60,70,50,3);fs(lg(0,60,0,110,0,'#5a80b8',1,'#3a5c90'));ctx.fillStyle='#fff';ctx.font='bold 11px '+FF;ctx.fillText('FARM',44,80);ctx.fillText('DMV',47,98);
  softShadow(166,130,36,3,0.12);rr(130,70,70,56,2);fs('#fff','rgba(0,0,0,0.2)',0.8);ctx.fillStyle='#c33';ctx.font='bold 9px '+FF;ctx.fillText('RENEW',143,92);ctx.fillText('ONLINE!',140,106);
  ctx.fillStyle='#888';ctx.font='7px '+FF;ctx.fillText('(website down)',137,118);
  softShadow(256,130,36,3,0.12);rr(220,70,70,56,2);fs('#fff','rgba(0,0,0,0.2)',0.8);ctx.fillStyle='#246';ctx.font='bold 9px '+FF;ctx.fillText('TAKE A',236,92);ctx.fillText('NUMBER',233,106);
  // stanchions and rope
  [60,200,340,480].forEach(sx=>{softShadow(sx+2,GY+4,9,2.5,0.25);ctx.fillStyle=lg(sx,0,sx+4,0,0,'#b4b4b4',1,'#5e5e5e');ctx.fillRect(sx,GY-36,4,40);el(sx+2,GY-37,3.6,3.6);fs('#c9a441');el(sx+2,GY+4,7,2.2);fs('#6a6a6a');});
  ctx.strokeStyle='#2a4a8a';ctx.lineWidth=3;[[60,200],[200,340],[340,480]].forEach(p=>{ctx.beginPath();ctx.moveTo(p[0]+2,GY-32);ctx.quadraticCurveTo((p[0]+p[1])/2,GY-18,p[1]+2,GY-32);ctx.stroke();});
};
MFG['e8:dmv']=function(){const fl=typeof _flick!=='undefined'&&_flick;for(let i=0;i<4;i++){if(!(fl&&(Math.floor(fr_g)+i*3)%9<4))glow(105+i*150,13,60,'rgba(255,251,232,0.8)',0.3);}};
MB['e8:window7']=function(){
  dmvRoom();
  softShadow(322,84,22,3,0.15);rr(300,40,40,40,4);fs(lg(0,40,0,80,0,'#3a5c9c',1,'#22407a'));ctx.fillStyle='#fff';ctx.font='bold 26px '+FF;ctx.textAlign='center';ctx.fillText('7',320,70);ctx.textAlign='left';
  softShadow(562,154,42,3,0.12);rr(520,60,80,90,2);fs('#fff','#999',1);
  ctx.fillStyle='#246';ctx.font='bold 9px '+FF;ctx.fillText('DMV RULES',530,76);ctx.fillStyle='#555';ctx.font='8px '+FF;
  ['1. No cutting','2. No pecking','3. No cryptids*','*without forms'].forEach((l,i)=>ctx.fillText(l,528,94+i*14));
};
MB['e8:lot']=function(){
  ctx.fillStyle=lg(0,-40,0,GY,0,'#130a26',0.6,'#3a2040',1,'#5e3040');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.08,()=>{stars(0.85);ctx.fillStyle=rg(520,70,10,150,'rgba(255,170,80,0.45)','rgba(255,170,80,0)');ctx.fillRect(370,-80,300,300);el(520,70,26,26);fs(rg(512,62,2,30,'#ffc870','#f09a30'));});
  par(0.4,()=>hills(GY-10,18,'#221428',3.1));
  asphalt(GY);ctx.fillStyle='#ddd';for(let i=-250;i<960;i+=90)ctx.fillRect(i,GY+40,40,4);
  softShadow(115,GY+3,86,6,0.4);
  rr(40,GY-120,150,120,2);fs(lg(40,0,190,0,0,'#4a3e28',1,'#2c2416'),'rgba(0,0,0,0.5)',1);ctx.fillStyle='#2c2416';ctx.fillRect(34,GY-126,162,8);
  ctx.fillStyle='#e9dfc4';ctx.font='bold 14px '+FF;ctx.fillText('FARM DMV',62,GY-96);
  [70,130].forEach(x=>{rr(x,GY-70,30,30,2);fs('#ffe9a0','#2c2416',1.6);ctx.strokeStyle='#2c2416';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x+15,GY-70);ctx.lineTo(x+15,GY-40);ctx.stroke();});
  // jack-o-lanterns (as drawn in the original)
  [[230,GY],[600,GY]].forEach(([px,py])=>{softShadow(px,py+1,14,3,0.3);ctx.fillStyle='#e8761a';ctx.beginPath();ctx.ellipse(px,py-10,14,11,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#3f6a2a';ctx.fillRect(px-1.5,py-25,3,5);ctx.fillStyle='#ffd400';ctx.beginPath();ctx.moveTo(px-7,py-14);ctx.lineTo(px-3,py-10);ctx.lineTo(px-9,py-9);ctx.fill();ctx.beginPath();ctx.moveTo(px+7,py-14);ctx.lineTo(px+3,py-10);ctx.lineTo(px+9,py-9);ctx.fill();ctx.fillRect(px-6,py-6,12,3);});
};
MFG['e8:lot']=function(){grade('rgba(205,180,220,0.4)');glow(85,GY-55,40,'rgba(255,225,150,0.9)',0.55);glow(145,GY-55,40,'rgba(255,225,150,0.9)',0.55);[230,600].forEach(x=>glow(x,GY-10,30,'rgba(255,190,60,0.9)',0.45+Math.sin(fr_g*0.2+x)*0.1));glow(520,70,130,'rgba(255,170,80,0.5)',0.3);};
