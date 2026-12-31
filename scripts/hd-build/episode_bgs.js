
// ══ HD SETS for episodes 2 to 10 ══ repainted to the Episode 1 standard: depth, shading, light.
// Every set keeps its original layout so the original staging and props still line up.
// A painter named "e6:road" is used only by Episode 6; a plain name is shared by every episode that has that set.
/*__FARM__*/
const MB={},MFG={};
function grade(col){ctx.save();ctx.globalCompositeOperation='multiply';ctx.fillStyle=col;ctx.fillRect(-320,-200,1280,800);ctx.restore();}
function floorGrad(a,b,edge){ctx.fillStyle=lg(0,GY,0,H+10,0,a,1,b);ctx.fillRect(-320,GY,1280,H-GY+60);if(edge){ctx.fillStyle=lg(0,GY,0,GY+14,0,edge,1,'rgba(0,0,0,0)');ctx.fillRect(-320,GY,1280,14);}}
function softShadow(x,y,rx,ry,al){ctx.globalAlpha=al||0.25;el(x,y,rx,ry);fs('#000');ctx.globalAlpha=1;}
const MOTES=(function(){const r=seeded(41),a=[];for(let i=0;i<26;i++)a.push([r()*640,40+r()*250,r()*7,0.4+r()]);return a;})();
function motes(col,al){MOTES.forEach(m=>{const x=(m[0]+Math.sin(fr_g*0.006*m[3]+m[2])*26+640)%640,y=m[1]+Math.cos(fr_g*0.008*m[3]+m[2])*14;ctx.globalAlpha=al*(0.4+0.6*Math.abs(Math.sin(fr_g*0.02+m[2])));el(x,y,1.1,1.1);fs(col);});ctx.globalAlpha=1;}
MB.farmDay=function(){NOPALM=false;farm('day');};
MFG.farmDay=function(){glow(540,58,300,'rgba(255,250,200,0.35)',0.5);};
MB.farmNight=function(){NOPALM=false;farm('night');};
MFG.farmNight=function(){grade('rgba(165,178,240,0.42)');glow(78,GY-50,46,'rgba(255,214,120,0.9)',0.7);glow(135,GY-50,46,'rgba(255,214,120,0.9)',0.7);glow(520,70,120,'rgba(190,200,255,0.5)',0.4);};
/*__SETS__*/
// swap the painters in
Object.keys(BGS).forEach(k=>{const p=MB['e'+EPN+':'+k]||MB[k];if(p)BGS[k]=p;});
