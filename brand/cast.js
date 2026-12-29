// ══════════════════════════════════════════════════════════════════════
//  THE CRANKY CHICKENS CAST. ETCHED IN STONE.
//  These drawing functions ARE the characters: Scratchy (dChicken), Pearl (dHen),
//  El Jaguar (dJaguar), Aunt Barb (dBarb), Kevin (dKevin), Reginald (dIguana),
//  the Crab (dCrab) and the corn (dCorn, dCornPile).
//  Do not change a shape, a proportion or a color. To make a character bigger or
//  sharper, scale the canvas around the call; never edit the drawing.
//  Every episode and game carries a copy. scripts/cast-check.py compares the copies
//  to this file. Model sheet: /brand/model-sheet.html
//  Needs a 2D canvas context named ctx in scope.
// ══════════════════════════════════════════════════════════════════════
function dChicken(x,y,fr,fc=1,talk=false,walk=false){
  ctx.save();ctx.translate(x,y);if(fc<0)ctx.scale(-1,1);
  ctx.globalAlpha=0.18;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(0,2,15,4,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  const bob=walk?Math.abs(Math.sin(fr*0.2))*3:Math.sin(fr*0.06)*1.5;
  ctx.translate(0,-bob);
  ctx.fillStyle='#ff9f1c';ctx.beginPath();ctx.ellipse(0,-14,14,13,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ffcc6e';ctx.beginPath();ctx.ellipse(0,-12,9,8,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ff9f1c';ctx.beginPath();ctx.arc(0,-26,10,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ff3333';ctx.beginPath();ctx.moveTo(-6,-33);ctx.lineTo(-8,-40);ctx.lineTo(-3,-36);ctx.lineTo(0,-42);ctx.lineTo(3,-36);ctx.lineTo(8,-40);ctx.lineTo(6,-33);ctx.closePath();ctx.fill();
  ctx.fillStyle='white';ctx.beginPath();ctx.ellipse(-2,-27,5,6,-0.3,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(6,-27,5,6,0.3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#1a1a2e';ctx.beginPath();ctx.arc(-1,-26,3,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(7,-26,3,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#cc2200';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(-6,-31);ctx.lineTo(1,-29);ctx.stroke();ctx.beginPath();ctx.moveTo(3,-29);ctx.lineTo(10,-31);ctx.stroke();
  const bo=talk?Math.abs(Math.sin(fr*0.35))*3:0;
  ctx.fillStyle='#ff6b00';ctx.beginPath();ctx.moveTo(-3,-22);ctx.lineTo(3,-22);ctx.lineTo(0,-18+bo);ctx.closePath();ctx.fill();
  ctx.fillStyle='#e08010';ctx.beginPath();ctx.ellipse(-12,-14,4,8,0.4,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(12,-14,4,8,-0.4,0,Math.PI*2);ctx.fill();
  const ls=walk?Math.sin(fr*0.25)*4:0;
  ctx.fillStyle='#ff6b00';ctx.fillRect(-7+ls,-3,4,4);ctx.fillRect(3-ls,-3,4,4);
  ctx.fillRect(-9+ls,1,4,2);ctx.fillRect(-4+ls,1,4,2);ctx.fillRect(1-ls,1,4,2);ctx.fillRect(6-ls,1,4,2);
  ctx.restore();
}
function dHen(x,y,fr,fc=1,talk=false,walk=false){
  ctx.save();ctx.translate(x,y);if(fc<0)ctx.scale(-1,1);
  ctx.globalAlpha=0.18;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(0,2,14,4,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  const bob=walk?Math.abs(Math.sin(fr*0.22))*3:Math.sin(fr*0.07)*1.5;
  ctx.translate(0,-bob);
  ctx.fillStyle='#f8f0e0';ctx.beginPath();ctx.ellipse(0,-13,13,12,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff8ee';ctx.beginPath();ctx.ellipse(0,-11,8,7,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#f8f0e0';ctx.beginPath();ctx.arc(0,-24,9,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ff6688';ctx.beginPath();ctx.arc(-2,-32,3,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(2,-34,3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='white';ctx.beginPath();ctx.ellipse(-2,-25,4,5,-0.2,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(5,-25,4,5,0.2,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#1a1a2e';ctx.beginPath();ctx.arc(-1,-24,2.5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(6,-24,2.5,0,Math.PI*2);ctx.fill();
  const bo=talk?Math.abs(Math.sin(fr*0.35))*2.5:0;
  ctx.fillStyle='#ffaa33';ctx.beginPath();ctx.moveTo(-2,-20);ctx.lineTo(3,-20);ctx.lineTo(0,-17+bo);ctx.closePath();ctx.fill();
  ctx.fillStyle='#e8ddc8';ctx.beginPath();ctx.ellipse(-11,-13,3.5,7,0.4,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(11,-13,3.5,7,-0.4,0,Math.PI*2);ctx.fill();
  const ls=walk?Math.sin(fr*0.25)*3:0;
  ctx.fillStyle='#ffaa33';ctx.fillRect(-6+ls,-2,3,3);ctx.fillRect(3-ls,-2,3,3);
  ctx.restore();
}
function dJaguar(x,y,fr,fc=1,talk=false){
  ctx.save();ctx.translate(x,y);if(fc<0)ctx.scale(-1,1);
  ctx.globalAlpha=0.18;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(0,2,18,5,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  ctx.translate(0,-Math.sin(fr*0.05)*1.5);
  ctx.fillStyle='#f4a261';ctx.beginPath();ctx.ellipse(0,-16,18,14,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#8b4513';[[-7,-10],[9,-13],[-2,-24],[12,-22],[3,-15]].forEach(([sx,sy])=>{ctx.beginPath();ctx.arc(sx,sy,3.2,0,Math.PI*2);ctx.fill();});
  ctx.strokeStyle='#e07840';ctx.lineWidth=4;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-14,-12);ctx.quadraticCurveTo(-26,-6+Math.sin(fr*0.08)*8,-32,-14+Math.sin(fr*0.06)*10);ctx.stroke();
  ctx.fillStyle='#f4a261';ctx.beginPath();ctx.arc(2,-34,12,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.moveTo(-6,-42);ctx.lineTo(-11,-52);ctx.lineTo(-1,-44);ctx.fill();
  ctx.beginPath();ctx.moveTo(10,-42);ctx.lineTo(15,-52);ctx.lineTo(5,-44);ctx.fill();
  ctx.fillStyle='white';ctx.beginPath();ctx.arc(-3,-34,6,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(8,-34,6,0,Math.PI*2);ctx.fill();
  const px=Math.cos(fr*0.1)*1.5,py=Math.sin(fr*0.1)*1.5;
  ctx.fillStyle='#1a1a2e';ctx.beginPath();ctx.arc(-3+px,-35+py,3,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(8-px,-35-py,3,0,Math.PI*2);ctx.fill();
  const mo=talk?Math.abs(Math.sin(fr*0.35))*2:0;
  ctx.strokeStyle='#5c3317';ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(2,-28+mo,4,0.2,Math.PI-0.2);ctx.stroke();
  ctx.fillStyle='#f4a261';ctx.fillRect(-11,-4,7,5);ctx.fillRect(5,-4,7,5);
  ctx.restore();
}
function dBarb(x,y,fr,fc=1,talk=false){
  ctx.save();ctx.translate(x,y);if(fc<0)ctx.scale(-1,1);
  ctx.globalAlpha=0.18;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(0,2,13,4,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  ctx.fillStyle='#7799cc';ctx.beginPath();ctx.moveTo(-12,0);ctx.lineTo(-8,-28);ctx.lineTo(8,-28);ctx.lineTo(12,0);ctx.closePath();ctx.fill();
  ctx.fillStyle='#ffddbb';ctx.beginPath();ctx.arc(0,-36,9,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ddd8d0';ctx.beginPath();ctx.arc(0,-43,6,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(0,-38,9,Math.PI,0);ctx.fill();
  ctx.fillStyle='#1a1a2e';ctx.beginPath();ctx.arc(-3,-37,1.5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(3,-37,1.5,0,Math.PI*2);ctx.fill();
  const sm=talk?Math.abs(Math.sin(fr*0.3))*1.5:0;
  ctx.strokeStyle='#cc6666';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,-33+sm,3,0.2,Math.PI-0.2);ctx.stroke();
  ctx.fillStyle='#ffddbb';ctx.fillRect(-14,-24,4,12);ctx.fillRect(10,-24,4,12);
  ctx.fillStyle='#556688';ctx.fillRect(-8,0,6,3);ctx.fillRect(2,0,6,3);
  ctx.restore();
}
function dKevin(x,y,fr,fc=1,excited=false){
  ctx.save();ctx.translate(x,y);if(fc<0)ctx.scale(-1,1);
  ctx.globalAlpha=0.18;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(0,2,13,4,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  const wig=excited?Math.sin(fr*0.4)*4:Math.sin(fr*0.08)*1;
  ctx.fillStyle='#a0714a';ctx.beginPath();ctx.ellipse(0,-9,13,8,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#a0714a';ctx.lineWidth=4;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-11,-11);ctx.quadraticCurveTo(-18,-16+wig,-20,-10+wig);ctx.stroke();
  ctx.fillStyle='#a0714a';ctx.beginPath();ctx.arc(9,-16,8,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#7a5030';ctx.beginPath();ctx.ellipse(4,-22,3,5,0.5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(13,-22,3,5,-0.5,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#1a1a2e';ctx.beginPath();ctx.arc(8,-17,2,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(13,-17,2,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#332211';ctx.beginPath();ctx.arc(16,-14,2.5,0,Math.PI*2);ctx.fill();
  if(excited){ctx.fillStyle='#ff8888';ctx.beginPath();ctx.ellipse(15,-10,2,3.5,0.3,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#cc3333';ctx.fillRect(2,-13,12,3);
  ctx.fillStyle='#8a5f3d';ctx.fillRect(-8,-2,3,4);ctx.fillRect(-2,-2,3,4);ctx.fillRect(4,-2,3,4);ctx.fillRect(9,-2,3,4);
  ctx.restore();
}
function dIguana(x,y,fr,fc=1,talk=false){
  ctx.save();ctx.translate(x,y);if(fc<0)ctx.scale(-1,1);
  ctx.globalAlpha=0.15;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(0,2,16,3,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  ctx.fillStyle='#66aa44';ctx.beginPath();ctx.ellipse(0,-6,15,7,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#88cc55';for(let i=0;i<5;i++)ctx.fillRect(-10+i*5,-14,3,5);
  ctx.strokeStyle='#559933';ctx.lineWidth=3.5;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-13,-5);ctx.quadraticCurveTo(-24,-2,-30,-8+Math.sin(fr*0.05)*4);ctx.stroke();
  ctx.fillStyle='#66aa44';ctx.beginPath();ctx.arc(13,-9,7,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ffee66';ctx.beginPath();ctx.arc(15,-11,2.8,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#1a1a2e';ctx.beginPath();ctx.arc(15,-11,1.4,0,Math.PI*2);ctx.fill();
  const mo=talk?Math.abs(Math.sin(fr*0.3))*1.5:0;
  ctx.strokeStyle='#447722';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(17,-6+mo);ctx.lineTo(21,-5+mo);ctx.stroke();
  ctx.fillStyle='#559933';ctx.fillRect(-8,0,3,3);ctx.fillRect(0,0,3,3);ctx.fillRect(8,0,3,3);
  ctx.restore();
}
function dCrab(x,y,fr){
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='#dd4433';ctx.beginPath();ctx.ellipse(0,-6,10,7,0,0,Math.PI*2);ctx.fill();
  const cl=Math.sin(fr*0.15)*2;
  ctx.fillStyle='#cc3322';ctx.beginPath();ctx.arc(-12,-9+cl,4,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(12,-9-cl,4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='white';ctx.beginPath();ctx.arc(-3,-11,2.5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(3,-11,2.5,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#1a1a2e';ctx.beginPath();ctx.arc(-3,-11,1.2,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(3,-11,1.2,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#aa2211';ctx.lineWidth=1.5;
  [[-8,0],[-4,1],[4,1],[8,0]].forEach(([lx,ly])=>{ctx.beginPath();ctx.moveTo(lx,-3);ctx.lineTo(lx*1.4,ly+2);ctx.stroke();});
  ctx.restore();
}
function dCorn(x,y,fr,s=1){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  const bob=Math.sin(fr*0.06+x)*1;
  ctx.fillStyle='#ffcc02';ctx.beginPath();ctx.ellipse(0,bob,5,7,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ffd700';for(let r=0;r<3;r++)for(let cc=0;cc<2;cc++)ctx.fillRect(-3+cc*4,-4+r*4+bob,3,3);
  ctx.fillStyle='#90e050';ctx.beginPath();ctx.moveTo(0,-7+bob);ctx.lineTo(5,-13+bob);ctx.lineTo(2,-5+bob);ctx.fill();
  ctx.restore();
}
function dCornPile(x,y,fr,count=12){
  for(let i=0;i<count;i++){
    const row=Math.floor(i/5),col=i%5;
    dCorn(x+col*13-26+row*6,y-row*10,fr,0.9);
  }
}
