// @ts-nocheck
// The coffee run: a mug carried 13.6 m. Nothing in this file knows a right answer.
// @ts-nocheck
// The coffee run. A mug is carried 13.6 m from the bench to the fire. Metres, seconds. Nothing here knows any "right answer".
const g=9.81,DT=1/240,D=13.6,DROP=1.7,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// plan: how=fly|walk|wire  v,acc,soft,land,fill,loop(radius or 0),loops,grip=paw|swing,lid
function fly(p,trace){
 const L=p.how==='fly'&&p.loops?p.loops:0,r=p.loop,drop=p.how==='walk'?.45:DROP,cruise=p.how==='fly'?1.5:p.how==='wire'?.6:0;let prep=(p.lid?2:0)+(p.grip==='swing'?3:0)+(p.how==='wire'?9:0);
 // the path: a straight run with loops hung in the middle of it
 const loopLen=2*Math.PI*r,total=D+L*loopLen,mid=D*.45,at=s=>{let n=0,q=s;if(L&&s>mid){const k=s-mid;if(k<L*loopLen){const a=k/r;return[mid+r*Math.sin(a),cruise+r*(1-Math.cos(a)),a,r*(1-Math.cos(a))]}q=s-L*loopLen}const x=Math.max(0,Math.min(D,q)),up=Math.min(1,x/(p.arc||4)),dn=Math.min(1,(D-x)/(p.arc||4)),e=u=>u*u*u*(10+u*(6*u-15));return[x,cruise*e(up)*e(dn)-(p.how==='wire'?drop*x/D+.35*Math.sin(Math.PI*x/D):drop*e(Math.min(1,Math.max(0,(x-7.3)/5.5)))),0]};
 const vmax=p.how==='walk'?Math.min(p.v,1.6):p.how==='wire'?Math.min(p.v,2.4):p.v;
 let s=0,v=0,a=0,t=0,q=at(0),x0=q[0],y0=q[1],vx=0,vy=0,ax=0,ay=0,cup=0,cw=0,liq=0,lw=0,level=p.fill,spilt=0,body=0,up=0,top=0,fast=0,puddles=[];const poured=p.fill;let done=0,jolt=0;
 for(let i=0;i<40/DT;i++){t=i*DT;const stop=v*v/(2*Math.max(.3,p.acc))+p.land*.12;let want=total-s>stop?vmax:p.land;if(L&&s<mid+L*loopLen&&total-s>stop)want=vmax;const need=Math.max(-p.acc*1.3,Math.min(p.acc,(want-v)*6));a+=(need-a)*Math.min(1,DT/p.soft);v=Math.max(.02,v+a*DT);s+=v*DT;
  if(s>=total&&!done){done=t;jolt=v/.09}
  q=at(Math.min(s,total));let bob=0;if(p.how==='walk'&&!done){const f=1.1+v*.75;bob=.03*Math.min(1,v/.8)*Math.sin(2*Math.PI*f*t)}const nvx=(q[0]-x0)/DT,nvy=(q[1]+bob-y0)/DT;x0=q[0];y0=q[1]+bob;if(i){const k=.6;ax+=((nvx-vx)/DT-ax)*k;ay+=((nvy-vy)/DT-ay)*k}vx=nvx;vy=nvy;if(done&&t-done<.09){ax=-jolt;ay=jolt*.35}if(i<4)ax=ay=0;
  const ex=-ax,ey=-g-ay,ge=Math.hypot(ex,ey),down=Math.atan2(ex,-ey);          // which way is "down" for the coffee: 0 is down the page
  if(ge>.5){const w=p.how==='fly'?7:12,target=q[2]?-q[2]*-1:down*.8+(p.how==='fly'?.05*v*Math.sin(t*5.1)+.02*v*Math.sin(t*11.7):.07*Math.sin(2*Math.PI*(1.1+v*.75)*t)*(p.how==='walk')); if(q[2])body+=wrap(q[2]-body)*.35;else body+=wrap(target-body)*Math.min(1,DT*w)}
  if(p.grip==='swing'){cw+=(-(ge/.32)*Math.sin(wrap(cup-down))-2*.38*Math.sqrt(ge/.32)*cw)*DT;cup+=cw*DT}else cup=body;
  lw+=(-(ge/.052)*Math.sin(wrap(liq-down))-2*.07*Math.sqrt(ge/.052)*lw-(lw-(p.grip==='swing'?cw:0))*1.2)*DT;liq+=lw*DT;if(Math.abs(wrap(liq-cup))>2.6)lw*=.9;
  const tilt=Math.abs(wrap(liq-cup)),room=Math.atan(2.1*Math.max(0,1-level));if(tilt>room&&ge>.8&&level>0){const o=Math.min(level,(tilt-room)*(tilt>1.4?7:2.6)*DT*(p.lid?.015:1));level-=o;spilt+=o;if(o>.0004)puddles.push([+t.toFixed(3),o])}
  if(Math.abs(wrap(cup))>2)up+=DT;if(q[1]>top)top=q[1];if(v>fast)fast=v;if(trace&&i%6===0)trace.push([t,q[0],q[3]||0,q[2]?body:body,cup,liq,level,v,q[2]||0]);if(done&&t-done>1.1)break;if(level<=.001&&s>total*.999)break}
 const time=(done||60)+prep;return{arrived:done?1:0,delivered:100*level,spilled:100*spilt,poured:100*poured,time,flight:done||60,topspeed:fast,flew:p.how==='fly'?1:0,wire:p.how==='wire'?1:0,lid:p.lid?1:0,gadget:p.grip==='swing'?1:0,loops:L,upside_down:up,temperature:Math.max(20,88-time*(p.lid?.35:.9)-fast*(p.lid?.3:1.5)),noise:p.how==='fly'?62+fast*4:p.how==='wire'?48:36+fast*6,height:top,prep,puddles}}
const RANGE={arrived:1,delivered:60,spilled:40,poured:60,time:12,topspeed:4,flew:1,wire:1,lid:1,gadget:1,loops:2,upside_down:1,temperature:30,noise:30,height:1.5};
const miss=(o,T)=>{let m=o.arrived?0:3;for(const{measure:k,op,value:v}of T){if(!(k in RANGE))continue;const d=op==='<='?o[k]-v:op==='>='?v-o[k]:Math.abs(o[k]-v)-(RANGE[k]===1?.01:RANGE[k]*.03);if(d>1e-6)m+=.25+Math.min(2,d/RANGE[k])}return m};
// what HE cares about when you haven't said otherwise: showing off, and as little fuss as possible
const style=(o,p)=>Math.min(7,o.topspeed)*.5+Math.min(3,o.loops)*1.1+(p.how==='fly'?1:0)-o.time*.3-(p.lid?.9:0)-(p.grip==='swing'?.3:0)-(p.how==='wire'?.6:0)+p.fill*.5;
function rng(s){let a=s>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const cl=(v,a,b)=>v<a?a:v>b?b:v;
const rnd=r=>({how:r()<.7?'fly':r()<.6?'walk':'wire',v:.6+r()*7,acc:.6+r()*11,soft:.02+r()*r()*.9,land:.1+r()*2.4,fill:.12+r()*.85,loop:.4+r()*1.3,loops:r()<.5?0:1+(r()*3|0),grip:r()<.5?'paw':'swing',lid:r()<.25,arc:2+r()*4});
function vary(p,r){const q={...p},n=1+(r()*3|0),w=r()<.5?1:.25,G=()=>(r()+r()+r()-1.5)*w;for(let i=0;i<n;i++){const k=r()*12|0;if(k===0)q.how=['fly','walk','wire'][r()*3|0];else if(k===1)q.v=cl(q.v+G()*4,.4,8);else if(k===2)q.acc=cl(q.acc+G()*6,.4,12);else if(k===3)q.soft=cl(q.soft*Math.exp(G()*1.6),.02,1.2);else if(k===4)q.land=cl(q.land+G()*1.2,.05,3);else if(k===5)q.fill=cl(q.fill+G()*.6,.08,.97);else if(k===6)q.loop=cl(q.loop+G()*.5,.38,1.5);else if(k===7)q.loops=r()*4|0;else if(k===8)q.grip=q.grip==='paw'?'swing':'paw';else if(k===9)q.lid=!q.lid;else if(k===10)q.arc=cl(q.arc+G()*3,1.5,6);else q.v=cl(q.v*(1+G()*.2),.4,8)}return q}
// keep the best of every KIND of answer (how he travels, lid, tray, loops), not one winner: he always has another idea
const kind=p=>p.how+(p.lid?'L':'')+(p.grip==='swing'?'S':'')+(p.how==='fly'?Math.min(3,p.loops):0);
class Planner{constructor(T,seed=1){this.T=T;this.r=rng(seed);this.best=new Map();this.tried=0;this.list=[];for(let i=0;i<120;i++)this.score(rnd(this.r));this.sort()}
 score(p){this.tried++;if(p.how!=='fly')p.loops=0;const o=fly(p),m=miss(o,this.T),b={p,o,m,ok:m===0,J:m*100-style(o,p)},k=kind(p),e=this.best.get(k);if(!e||b.J<e.J)this.best.set(k,b)}
 sort(){this.list=[...this.best.values()].sort((a,b)=>a.J-b.J)}
 work(ms){const t0=Date.now();while(Date.now()-t0<ms){for(let i=0;i<8;i++)this.score(this.r()<.05?rnd(this.r):vary(this.list[(this.r()**1.7*this.list.length)|0].p,this.r));this.sort()}return this.list[0]}}

export { fly, miss, Planner, RANGE, D };
