
// ══ Episode 9: the birthday party ══ (farmParty and farmDance are built on the farm, so they get the HD farm underneath)
MFG['e9:farmParty']=function(){MFG.farmDay();};
MFG['e9:farmDance']=function(){grade('rgba(175,170,240,0.45)');glow(78,GY-50,46,'rgba(255,214,120,0.9)',0.6);glow(135,GY-50,46,'rgba(255,214,120,0.9)',0.6);
  ['#ff4d6d','#ffd23d','#4fd1ff','#8a5bd6','#5fd06a'].forEach((c,i)=>{const x=110+i*105+Math.sin(fr_g*0.03+i*1.7)*60;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.1+Math.sin(fr_g*0.08+i)*0.04;ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(110+i*105,-40);ctx.lineTo(x-46,GY+40);ctx.lineTo(x+46,GY+40);ctx.closePath();ctx.fill();ctx.restore();});};
MB['e9:farmSunset']=function(){
  ctx.fillStyle=lg(0,-60,0,GY,0,'#3a2a78',0.45,'#c05a7a',0.75,'#ff9a5c',1,'#ffd8a0');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.08,()=>{ctx.fillStyle=rg(520,GY-30,20,260,'rgba(255,214,130,0.8)','rgba(255,190,110,0)');ctx.fillRect(200,-60,640,420);el(520,GY-30,34,34);fs(rg(512,GY-40,4,40,'#fff0b8','#ffc45e'));});
  par(0.2,()=>clouds('#ffb59a',0.7));
  par(0.3,()=>hills(GY-34,26,'#8a5a80',1.2));par(0.55,()=>hills(GY-8,18,'#6a5a5a',4.4));
  floorGrad('#6f9148','#44602c','rgba(255,200,110,0.4)');
  TUFTS.forEach(t=>tuft(t[0],t[1],t[2],'#3f5a26'));
  drawCoop(60,GY,true);
  banner(140,40,360,'HAPPY BIRTHDAY');[90,550].forEach((bx,i)=>balloon(bx,70,['#ff4d6d','#4fd1ff'][i],fr_g));
};
MFG['e9:farmSunset']=function(){grade('rgba(255,214,190,0.5)');glow(520,GY-30,240,'rgba(255,190,110,0.6)',0.4);glow(78,GY-50,40,'rgba(255,214,120,0.9)',0.5);glow(135,GY-50,40,'rgba(255,214,120,0.9)',0.5);};

// ══ Episode 10: Pas de Cluck ══
function hpine(x,base,h,c1,c2){
  ctx.fillStyle=c2;ctx.fillRect(x-h*0.025,base-h*0.12,h*0.05,h*0.12);
  for(let i=0;i<3;i++){const w=h*0.42*(0.56+i*0.22),top=base-h+i*h*0.2;
    ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x-w,top+h*0.48);ctx.lineTo(x+w,top+h*0.48);ctx.closePath();ctx.fillStyle=lg(x-w,0,x+w,0,0,c1,1,c2);ctx.fill();}
}
function roadHD(scroll){
  ctx.fillStyle=lg(0,-60,0,GY,0,'#6f8ea6',0.6,'#a9c0cc',1,'#dbe6e2');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.15,()=>clouds('#f2f6f8',0.55));
  const o1=scroll?(fr_g*1.2)%80:0,o2=scroll?(fr_g*3)%110:0;
  par(0.4,()=>{for(let i=-5;i<14;i++)hpine(i*80+30-o1,GY-4,150+((((i*37)%5)+5)%5)*14,'#5f806a','#40604c');});
  ctx.fillStyle=lg(0,GY-110,0,GY,0,'rgba(255,255,255,0)',1,'rgba(255,255,255,0.4)');ctx.fillRect(-320,GY-110,1280,110);
  par(0.7,()=>{for(let i=-4;i<12;i++)hpine(i*110+70-o2,GY,200+((((i*53)%4)+4)%4)*22,'#2f5540','#1a3324');});
  ctx.fillStyle=lg(0,GY-10,0,GY+2,0,'#4c6e40',1,'#34502c');ctx.fillRect(-320,GY-10,1280,12);
  ctx.fillStyle=lg(0,GY,0,H+10,0,'#55555e',1,'#2c2c34');ctx.fillRect(-320,GY,1280,H-GY+60);ctx.fillStyle='rgba(255,255,255,0.4)';ctx.fillRect(-320,GY+3,1280,2);
  const o3=scroll?(fr_g*7)%90:0;
  ctx.fillStyle='#e8c84a';for(let i=-5;i<13;i++)ctx.fillRect(i*90+20-o3,GY+44,44,5);
}
MB['e10:road']=function(){roadHD(false);};
MB['e10:roadDrive']=function(){roadHD(true);};
function townHD(mode){
  const SK=[['#4a9fde','#8fcdf0','#d5ecf5'],['#2e2052','#a8527a','#f0955a'],['#050818','#0e1230','#1c2148'],['#d88aa0','#f7b6a0','#ffe9c4']][mode];
  ctx.fillStyle=lg(0,-60,0,GY,0,SK[0],0.6,SK[1],1,SK[2]);ctx.fillRect(-320,-200,1280,GY+200);
  if(mode===2)par(0.08,()=>stars(0.9));
  par(0.08,()=>{
    if(mode===0){ctx.fillStyle=rg(560,52,10,120,'rgba(255,250,210,0.6)','rgba(255,250,210,0)');ctx.fillRect(420,-80,280,270);el(560,52,22,22);fs('#fff6cc');}
    if(mode===1){ctx.fillStyle=rg(560,GY-70,14,220,'rgba(255,180,90,0.7)','rgba(255,180,90,0)');ctx.fillRect(320,-20,480,420);el(560,GY-70,28,28);fs('#ffb347');}
    if(mode===2){ctx.fillStyle=rg(110,60,8,90,'rgba(220,225,255,0.3)','rgba(220,225,255,0)');ctx.fillRect(10,-40,200,200);el(110,60,17,17);fs('#f4efdf');}
    if(mode===3){ctx.fillStyle=rg(310,GY-200,12,200,'rgba(255,240,180,0.7)','rgba(255,240,180,0)');ctx.fillRect(90,-120,440,420);el(310,GY-200,26,26);fs('#fff1b0');}
  });
  if(mode!==2)par(0.2,()=>clouds(mode===1?'#f0a890':mode===3?'#ffe0d0':'#ffffff',0.7));
  const day=mode===0||mode===3;
  par(0.5,()=>{for(let i=-5;i<18;i++)hpine(i*58+12,GY,120+((((i*41)%5)+5)%5)*16,day?'#4f8060':'#24382e',day?'#2f5a3e':'#12201a');});
  const lit=mode===1||mode===2,win=lit?'#ffe9a0':'#cfe6f0',dim=mode===1?0.82:mode===2?0.6:1;
  const C=(hex,k)=>{const n=parseInt(hex.slice(1),16),d=dim*(k||1);return 'rgb('+Math.min(255,Math.round((n>>16)*d))+','+Math.min(255,Math.round(((n>>8)&255)*d))+','+Math.min(255,Math.round((n&255)*d))+')';};
  const wall=(x,y,w,h,hex)=>{ctx.fillStyle=lg(x,0,x+w,0,0,C(hex,1.06),1,C(hex,0.86));ctx.fillRect(x,y,w,h);ctx.strokeStyle='rgba(0,0,0,0.25)';ctx.lineWidth=1;ctx.strokeRect(x,y,w,h);};
  const pane=(x,y,w,h)=>{ctx.fillStyle=lit?lg(0,y,0,y+h,0,'#fff3c0',1,'#ffd870'):lg(x,y,x+w,y+h,0,'#e2f2f8',1,'#a8cce0');ctx.fillRect(x,y,w,h);ctx.strokeStyle=C('#f3ead2');ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+w/2,y);ctx.lineTo(x+w/2,y+h);ctx.stroke();};
  const door=(x,y,w,h)=>{ctx.fillStyle=lg(x,0,x+w,0,0,C('#6a4628'),1,C('#4a2e18'));ctx.fillRect(x,y,w,h);ctx.strokeStyle='rgba(0,0,0,0.3)';ctx.lineWidth=1;ctx.strokeRect(x+4,y+5,w-8,h*0.4);el(x+w-6,y+h*0.55,1.8,1.8);fs(C('#d9a441'));};
  softShadow(125,GY+3,96,5,0.22);softShadow(286,GY+3,52,5,0.22);softShadow(416,GY+3,60,5,0.22);
  // diner
  wall(40,GY-92,170,92,'#c8553d');ctx.fillStyle=C('#f3ead2');ctx.fillRect(34,GY-100,182,12);ctx.fillStyle='rgba(0,0,0,0.15)';ctx.fillRect(40,GY-88,170,4);
  rr(84,GY-128,82,26,3);fs(lg(0,GY-128,0,GY-102,0,C('#34587c'),1,C('#1f3a56')));ctx.fillStyle=lit?'#ffe14d':'#fff';ctx.font='bold 17px '+FF;ctx.fillText('DINER',95,GY-109);
  pane(54,GY-74,70,40);door(150,GY-66,36,66);
  ctx.fillStyle='#d9a45a';el(89,GY-42,17,6);ctx.fill();ctx.fillStyle='#b5552e';el(89,GY-45,13,4);ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,0.7)';ctx.lineWidth=1.2;[0,1].forEach(i=>{const p=(fr_g*0.01+i*0.5)%1;ctx.globalAlpha=1-p;ctx.beginPath();ctx.moveTo(84+i*10,GY-50-p*12);ctx.quadraticCurveTo(88+i*10,GY-56-p*12,84+i*10,GY-62-p*12);ctx.stroke();});ctx.globalAlpha=1;
  // little house
  wall(240,GY-76,92,76,'#d9c9a3');ctx.beginPath();ctx.moveTo(232,GY-76);ctx.lineTo(286,GY-112);ctx.lineTo(340,GY-76);ctx.closePath();fs(lg(0,GY-112,0,GY-76,0,C('#7c5848'),1,C('#573a2c')),'rgba(0,0,0,0.3)',1);
  pane(252,GY-58,24,22);door(294,GY-50,24,50);luckyRock(324,GY-52);
  // tall house
  wall(362,GY-116,108,116,'#9fb0a0');ctx.beginPath();ctx.moveTo(354,GY-116);ctx.lineTo(416,GY-156);ctx.lineTo(478,GY-116);ctx.closePath();fs(lg(0,GY-156,0,GY-116,0,C('#5a6c62'),1,C('#3a4840')),'rgba(0,0,0,0.3)',1);
  [[376,-100],[430,-100],[376,-62]].forEach(([wx,wy])=>pane(wx,GY+wy,24,24));door(426,GY-52,26,52);luckyRock(458,GY-54);
  // welcome sign
  ctx.fillStyle=C('#6b4a2a');ctx.fillRect(536,GY-64,5,64);ctx.fillRect(606,GY-64,5,64);
  rr(520,GY-98,108,44,3);fs(lg(0,GY-98,0,GY-54,0,C('#fbf4e0'),1,C('#e4d8b8')),C('#6b4a2a'),2);
  ctx.fillStyle='#2a4a3a';ctx.font='bold 11px '+FF;ctx.textAlign='center';ctx.fillText('WELCOME TO',574,GY-80);
  ctx.fillStyle='#888';ctx.font='8px '+FF;ctx.fillText('(name fell off)',574,GY-64);ctx.textAlign='left';
  // sidewalk + street
  ctx.fillStyle=lg(0,GY,0,GY+14,0,C('#c6c0b0'),1,C('#a49e8e'));ctx.fillRect(-320,GY,1280,14);
  ctx.strokeStyle='rgba(0,0,0,0.15)';ctx.lineWidth=1;ctx.beginPath();for(let x=-300;x<960;x+=44){ctx.moveTo(x,GY);ctx.lineTo(x-6,GY+14);}ctx.stroke();
  ctx.fillStyle=lg(0,GY+14,0,H+10,0,C('#55555e'),1,C('#2c2c34'));ctx.fillRect(-320,GY+14,1280,H-GY+60);
  ctx.fillStyle=C('#e8c84a');for(let i=-4;i<12;i++)ctx.fillRect(i*90+20,GY+52,44,5);
}
[['townDay',0],['townDusk',1],['townNight',2],['townMorn',3]].forEach(([k,m])=>{MB['e10:'+k]=function(){townHD(m);};});
function townLights(a){[[89,GY-54,50],[264,GY-47,28],[388,GY-88,26],[442,GY-88,26],[388,GY-50,26]].forEach(l=>glow(l[0],l[1],l[2],'rgba(255,225,150,0.9)',a));}
MFG['e10:townDay']=function(){glow(560,52,240,'rgba(255,250,200,0.3)',0.45);};
MFG['e10:townDusk']=function(){grade('rgba(255,210,190,0.55)');townLights(0.4);glow(560,GY-70,200,'rgba(255,170,80,0.6)',0.35);};
MFG['e10:townNight']=function(){grade('rgba(165,178,240,0.45)');townLights(0.6);};
MFG['e10:townMorn']=function(){grade('rgba(255,232,214,0.5)');glow(310,GY-200,220,'rgba(255,240,180,0.6)',0.35);};
function houseHD(night,doorOpen,sign){
  ctx.fillStyle=night?lg(0,0,0,GY,0,'#7a7058',1,'#978b6c'):lg(0,0,0,GY,0,'#c2b188',1,'#d4c59c');ctx.fillRect(-320,-200,1280,GY+200);
  for(let i=-320;i<960;i+=32){ctx.fillStyle=night?'rgba(0,0,0,0.07)':'rgba(120,90,40,0.09)';ctx.fillRect(i,-200,14,GY+200);}
  floorGrad(night?'#6a4a2e':'#9a6e44',night?'#3e2a18':'#6a4828','rgba(255,220,170,0.18)');
  ctx.strokeStyle='rgba(0,0,0,0.18)';ctx.lineWidth=1;ctx.beginPath();for(let i=-320;i<1000;i+=64){ctx.moveTo(i,GY);ctx.lineTo(i-24,H+10);}ctx.stroke();
  ctx.fillStyle=lg(0,GY-8,0,GY,0,night?'#5a4228':'#7c5834',1,night?'#3e2c1a':'#5a3e22');ctx.fillRect(-320,GY-8,1280,8);
  // door
  softShadow(66,GY+2,42,4,0.25);
  ctx.fillStyle='#3e2814';ctx.fillRect(30,GY-126,72,126);
  if(doorOpen){ctx.fillStyle=lg(0,GY-120,0,GY,0,'#080a20',1,'#141a3a');ctx.fillRect(36,GY-120,60,120);ctx.fillStyle=lg(36,0,46,0,0,'#7a5230',1,'#5a3a20');ctx.fillRect(36,GY-120,10,120);}
  else{ctx.fillStyle=lg(36,0,96,0,0,'#7a5230',1,'#5a3a20');ctx.fillRect(36,GY-120,60,120);ctx.strokeStyle='rgba(0,0,0,0.25)';ctx.lineWidth=1;ctx.strokeRect(42,GY-112,48,44);ctx.strokeRect(42,GY-60,48,50);el(88,GY-58,3,3);fs('#d9a441');}
  luckyRock(116,GY-118);
  if(sign)noSign(170,GY-150);
  winOutside(night);winFrame();
  cupboard(0);lampAndPotato(night,false);
}
MB['e10:houseDay']=function(){houseHD(0,0,0);};MB['e10:houseNight']=function(){houseHD(1,0,1);};MB['e10:houseOpen']=function(){houseHD(1,1,1);};
MFG['e10:houseDay']=function(){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.1;ctx.fillStyle=lg(325,184,325,GY+60,0,'rgba(255,250,220,1)',1,'rgba(255,250,220,0)');ctx.beginPath();ctx.moveTo(250,184);ctx.lineTo(400,184);ctx.lineTo(470,GY+60);ctx.lineTo(160,GY+60);ctx.closePath();ctx.fill();ctx.restore();glow(458,GY-66,70,'rgba(255,236,160,0.8)',0.25);};
MFG['e10:houseNight']=MFG['e10:houseOpen']=function(){grade('rgba(200,190,225,0.5)');glow(458,GY-66,150,'rgba(255,226,140,0.9)',0.45);glow(372,108,40,'rgba(210,220,255,0.6)',0.25);};
MB['e10:forest']=function(){
  ctx.fillStyle=lg(0,-60,0,GY,0,'#4a7a5c',1,'#bcd9aa');ctx.fillRect(-320,-200,1280,GY+200);
  par(0.4,()=>{for(let i=-5;i<14;i++){const x=i*76+10,w=16+((i%3+3)%3)*5;ctx.fillStyle=lg(x,0,x+w,0,0,'#4a6a52',1,'#33503c');ctx.fillRect(x,-200,w,GY+200);}});
  ctx.fillStyle='rgba(190,220,170,0.25)';ctx.fillRect(-320,GY-80,1280,80);
  par(0.7,()=>{for(let i=-3;i<8;i++){const x=i*150-10;ctx.fillStyle=lg(x,0,x+26,0,0,'#5e442a',0.5,'#4a3420',1,'#32220f');ctx.fillRect(x,-200,26,GY+200);}});
  // the faraway tree
  softShadow(475,GY+3,66,6,0.3);
  ctx.beginPath();ctx.moveTo(424,GY);ctx.lineTo(436,-200);ctx.lineTo(512,-200);ctx.lineTo(526,GY);ctx.closePath();fs(lg(424,0,526,0,0,'#6e4e30',0.45,'#5a3f26',1,'#38260f'));
  ctx.strokeStyle='rgba(0,0,0,0.2)';ctx.lineWidth=2;[446,470,498].forEach(lx=>{ctx.beginPath();ctx.moveTo(lx,-200);ctx.lineTo(lx-4,GY-80);ctx.stroke();});
  ctx.fillStyle='#120c08';ctx.beginPath();ctx.moveTo(450,GY);ctx.lineTo(450,GY-50);ctx.quadraticCurveTo(474,GY-86,498,GY-50);ctx.lineTo(498,GY);ctx.closePath();ctx.fill();
  ctx.fillStyle='rgba(180,140,255,'+(0.12+Math.sin(fr_g*0.05)*0.08)+')';el(474,GY-30,16,26);ctx.fill();
  // canopy
  ctx.fillStyle=lg(0,-200,0,60,0,'#1f4426',1,'#2f5a34');ctx.fillRect(-320,-200,1280,234);for(let i=-7;i<20;i++){el(i*50+10,34,26,22);fs(i%2?'#2f5a34':'#2a5230');}
  floorGrad('#4c7a44','#2c5030','rgba(200,240,150,0.25)');
  TUFTS.forEach(t=>tuft(t[0],t[1],t[2],'#2a5a2c'));
};
MFG['e10:forest']=function(){ctx.save();ctx.globalCompositeOperation='lighter';[[120,60],[330,50],[560,70]].forEach(([sx,sw],i)=>{ctx.globalAlpha=0.1+Math.sin(fr_g*0.01+i)*0.03;ctx.fillStyle=lg(0,0,0,GY+30,0,'rgba(255,255,200,1)',1,'rgba(255,255,200,0)');ctx.beginPath();ctx.moveTo(sx,-40);ctx.lineTo(sx+sw,-40);ctx.lineTo(sx+sw-80,GY+30);ctx.lineTo(sx-110,GY+30);ctx.closePath();ctx.fill();});ctx.restore();glow(474,GY-30,46,'rgba(180,140,255,0.8)',0.35);motes('#f4ffd0',0.45);};
MB['e10:stage']=function(){
  ctx.fillStyle='#140b18';ctx.fillRect(-320,-200,1280,800);
  // painted backdrop
  ctx.fillStyle=lg(0,40,0,GY,0,'#151f48',1,'#2a3a70');ctx.fillRect(70,40,500,GY-40);
  ctx.fillStyle=rg(470,96,10,80,'rgba(242,236,208,0.35)','rgba(242,236,208,0)');ctx.fillRect(390,40,160,140);el(470,96,24,24);fs('#f2ecd0');
  [[120,150],[190,120],[520,140]].forEach(([tx,th])=>hpine(tx,GY,th,'#35684a','#1e4430'));
  ctx.textAlign='center';ctx.font='bold 11px '+FF;ctx.fillStyle='#ffd9ea';ctx.fillText('TINY TOES BALLET ACADEMY · FALL RECITAL',W/2,60);ctx.textAlign='left';
  // boards
  ctx.fillStyle=lg(0,GY-4,0,H+10,0,'#b8824a',1,'#7a5228');ctx.fillRect(-320,GY-4,1280,H-GY+60);
  ctx.strokeStyle='rgba(0,0,0,0.15)';ctx.lineWidth=1;ctx.beginPath();for(let i=-320;i<1000;i+=48){ctx.moveTo(i,GY-4);ctx.lineTo(i-20,H+10);}ctx.stroke();
  ctx.fillStyle=lg(0,GY-4,0,GY+8,0,'rgba(255,230,180,0.3)',1,'rgba(255,230,180,0)');ctx.fillRect(-320,GY-4,1280,12);
  // side curtains + valance
  [[-320,394],[566,394]].forEach(([x,w])=>{ctx.fillStyle=lg(0,0,0,GY,0,'#9a2434',1,'#5e121e');ctx.fillRect(x,-200,w,GY+206);});
  ctx.fillStyle=lg(0,-200,0,30,0,'#6a1420',1,'#9a2434');ctx.fillRect(-320,-200,1280,230);
  for(let i=-17;i<4;i++){ctx.fillStyle='rgba(0,0,0,0.2)';ctx.fillRect(8+i*18,30,6,GY-24);ctx.fillStyle='rgba(255,160,160,0.07)';ctx.fillRect(1+i*18,30,4,GY-24);}
  for(let i=0;i<22;i++){ctx.fillStyle='rgba(0,0,0,0.2)';ctx.fillRect(574+i*18,30,6,GY-24);ctx.fillStyle='rgba(255,160,160,0.07)';ctx.fillRect(567+i*18,30,4,GY-24);}
  ctx.fillStyle='#d9a441';for(let i=-330;i<960;i+=22){ctx.beginPath();ctx.arc(i+11,30,7,0,Math.PI);ctx.fill();}
};
MFG['e10:stage']=function(){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.16;ctx.fillStyle=lg(0,0,0,GY,0,'rgba(255,245,200,1)',1,'rgba(255,245,200,0.15)');ctx.beginPath();ctx.moveTo(300,-40);ctx.lineTo(340,-40);ctx.lineTo(470,GY);ctx.lineTo(170,GY);ctx.closePath();ctx.fill();ctx.globalAlpha=0.12;el(320,GY+4,150,16);fs('#fff5c8');ctx.restore();motes('#fff5c8',0.3);};
if(EPN===9)setTimeout(function(){WIDE.cy=200;},0);
