import type {Bar} from '../data/feed';
import {INDICATORS,Line} from '../indicators';
import {Drawing,Pt,TOOLS} from './drawings';
export type Study={id:number;name:string;period:number};
export type Style='Candles'|'Bars'|'Line';
const AX=70,TIME=22,PANE=90;
export const fmt=(n:number)=>n.toFixed(Math.abs(n)<10?5:2);
type Drag={mode:'pan'|'move';x:number;y:number;off:number;end?:number;orig?:Drawing['pts']};
/* Two layers: base (candles, studies) and top (drawings, crosshair). Only dirty layers repaint. */
export class Engine{
 bars:Bar[]=[];style:Style='Candles';tool='';selected:Drawing|null=null;
 private studies:(Study&{lines:Line[]})[]=[];private drawings:Drawing[]=[];private key='';
 private w=0;private h=0;private sp=8;private target=8;private off=-5;private vel=0;
 private anchor={i:0,x:0};private dirty=3;private raf=0;private last=0;
 private cross:Pt|null=null;private first:Drawing['pts'][0]|null=null;private drag:Drag|null=null;
 private ptr=new Map<number,Pt>();private pinch=0;private trail:{x:number;t:number}[]=[];
 private lo=0;private hi=1;private mainH=0;private ro:ResizeObserver;private abort=new AbortController();
 constructor(private base:HTMLCanvasElement,private top:HTMLCanvasElement,private onSelect:(d:Drawing|null,at?:Pt)=>void,private onHover:(b?:Bar)=>void){
  this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(top);
  const o={signal:this.abort.signal};
  top.addEventListener('pointerdown',this.down,o);top.addEventListener('pointermove',this.move,o);
  top.addEventListener('pointerup',this.up,o);top.addEventListener('pointercancel',this.up,o);
  top.addEventListener('pointerleave',()=>{this.cross=null;this.onHover();this.paint(2)},o);
  top.addEventListener('wheel',e=>{e.preventDefault();const m=this.pos(e);if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){this.off-=e.deltaX/this.sp;this.paint(3)}else this.zoom(m.x,Math.exp(-e.deltaY*.0015))},{...o,passive:false});
  window.addEventListener('keydown',e=>{if(/INPUT|SELECT/.test((e.target as HTMLElement).tagName))return;if(e.key==='Delete'||e.key==='Backspace')this.remove();if(e.key==='Escape'){this.first=null;this.select(null)}},o);
 }
 destroy(){this.abort.abort();this.ro.disconnect();cancelAnimationFrame(this.raf)}
 setData(key:string,bars:Bar[]){if(key!==this.key){this.key=key;this.off=-5;this.vel=0;this.first=null;this.select(null);
   try{const d=JSON.parse(localStorage.getItem('urbseal.term:v1:'+key)||'[]');this.drawings=Array.isArray(d)?d.filter(x=>TOOLS[x?.type]&&x.pts?.length===TOOLS[x.type].points&&x.pts.every((q:{t:number;p:number})=>Number.isFinite(q?.t)&&Number.isFinite(q?.p))):[]}catch{this.drawings=[]}}
  this.bars=bars;this.recalc()}
 setStudies(s:Study[]){this.studies=s.map(x=>({...x,lines:[]}));this.recalc()}
 recalc(){if(this.bars.length)for(const s of this.studies)s.lines=INDICATORS[s.name].calc(this.bars,s.period);this.paint(3)}
 scrollBack(){this.vel=0;this.target=this.sp;this.off+=(this.w-AX)/this.sp/2;this.paint(3)}
 latest(){this.vel=0;this.target=this.sp;this.off=-5;this.paint(3)}
 remove(){if(!this.selected)return;this.drawings=this.drawings.filter(d=>d!==this.selected);this.save();this.select(null)}
 private save(){try{localStorage.setItem('urbseal.term:v1:'+this.key,JSON.stringify(this.drawings))}catch{/* memory only */}}
 private select(d:Drawing|null){this.selected=d;this.onSelect(d,d?this.px(d)[0]:undefined);this.paint(2)}
 private zoom(x:number,f:number){this.vel=0;this.anchor={x,i:this.index(x)};this.target=Math.max(.6,Math.min(60,this.target*f));this.paint(3)}
 private x=(i:number)=>this.w-AX-(this.bars.length-this.off-i-.5)*this.sp;
 private index=(x:number)=>this.bars.length-this.off-.5-(this.w-AX-x)/this.sp;
 private y=(p:number)=>8+(this.hi-p)/(this.hi-this.lo)*(this.mainH-16);
 private price=(y:number)=>this.hi-(y-8)/(this.mainH-16)*(this.hi-this.lo);
 private step=()=>this.bars[1].t-this.bars[0].t;
 private px=(d:Drawing)=>d.pts.map(q=>({x:this.x((q.t-this.bars[0].t)/this.step()),y:this.y(q.p)}));
 private point=(m:Pt)=>({t:this.bars[0].t+this.index(m.x)*this.step(),p:this.price(m.y)});
 private pos=(e:MouseEvent)=>{const r=this.top.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
 private down=(e:PointerEvent)=>{const m=this.pos(e);this.top.setPointerCapture(e.pointerId);this.ptr.set(e.pointerId,m);this.vel=0;this.target=this.sp;this.trail=[];
  if(this.ptr.size===2){const[a,b]=[...this.ptr.values()];this.pinch=Math.hypot(a.x-b.x,a.y-b.y);this.drag=null;return}
  const t=TOOLS[this.tool];
  if(t){const q=this.point(m);if(t.points===2&&!this.first){this.first=q;return this.paint(2)}
   const d:Drawing={id:Date.now(),type:this.tool,pts:t.points===2?[this.first!,q]:[q]};if(this.tool==='Text')d.text=prompt('Label text','Note')||'Note';
   this.drawings.push(d);this.first=null;this.tool='';this.save();return this.select(d)}
  const hit=[...this.drawings].reverse().find(d=>{const p=this.px(d);return p.some(q=>Math.hypot(q.x-m.x,q.y-m.y)<12)||TOOLS[d.type].hit(p,m)});
  if(hit){const end=this.px(hit).findIndex(q=>Math.hypot(q.x-m.x,q.y-m.y)<12);this.select(hit);this.drag={mode:'move',...m,off:this.off,end,orig:hit.pts.map(q=>({...q}))}}
  else{this.select(null);this.drag={mode:'pan',...m,off:this.off}}};
 private move=(e:PointerEvent)=>{const m=this.pos(e);this.cross=m;
  if(this.ptr.has(e.pointerId))this.ptr.set(e.pointerId,m);
  if(this.ptr.size===2){const[a,b]=[...this.ptr.values()],d=Math.hypot(a.x-b.x,a.y-b.y);this.zoom((a.x+b.x)/2,d/(this.pinch||d));this.pinch=d;return}
  const g=this.drag;
  if(g?.mode==='pan'){this.off=g.off+(m.x-g.x)/this.sp;this.trail.push({x:m.x,t:e.timeStamp});this.paint(3)}
  else if(g&&this.selected){const dt=(m.x-g.x)/this.sp*this.step(),dp=this.price(m.y)-this.price(g.y);
   this.selected.pts=g.orig!.map((q,i)=>g.end!<0||g.end===i?{t:q.t+dt,p:q.p+dp}:q);this.onSelect(this.selected,this.px(this.selected)[0])}
  this.onHover(this.bars[Math.round(this.index(m.x))]);this.paint(2)};
 private up=(e:PointerEvent)=>{this.ptr.delete(e.pointerId);
  if(this.drag?.mode==='pan'){const r=this.trail.filter(q=>e.timeStamp-q.t<100);if(r.length>1){const v=(r.at(-1)!.x-r[0].x)/(r.at(-1)!.t-r[0].t||1);if(Math.abs(v)>.2)this.vel=v}}
  else if(this.drag)this.save();
  this.drag=null;this.paint(3)};
 private resize(){const r=devicePixelRatio||1;this.w=this.top.clientWidth;this.h=this.top.clientHeight;
  for(const c of[this.base,this.top]){c.width=this.w*r;c.height=this.h*r;c.getContext('2d')!.setTransform(r,0,0,r,0,0)}this.paint(3)}
 paint(layers:number){this.dirty|=layers;this.raf||=requestAnimationFrame(this.frame)}
 private frame=(now:number)=>{this.raf=0;const dt=Math.min(32,now-this.last||16);this.last=now;let moving=false;
  if(Math.abs(this.target-this.sp)>.01){this.sp+=(this.target-this.sp)*Math.min(1,dt/60);this.off=this.bars.length-.5-this.anchor.i-(this.w-AX-this.anchor.x)/this.sp;this.dirty=3;moving=true}
  if(Math.abs(this.vel)>.02){this.off+=this.vel*dt/this.sp;this.vel*=Math.exp(-dt/325);this.dirty=3;moving=true}
  const max=this.bars.length-10,min=-(this.w-AX)/this.sp/2;if(this.off>max||this.off<min){this.off=Math.max(min,Math.min(max,this.off));this.vel=0}
  if(this.bars.length&&this.w){if(this.dirty&1)this.drawBase();this.drawTop()}this.dirty=0;if(moving)this.paint(0)};
 private css=(n:string)=>getComputedStyle(this.top).getPropertyValue('--'+n);
 private drawBase(){const g=this.base.getContext('2d')!,pw=this.w-AX,{bars,sp}=this;g.clearRect(0,0,this.w,this.h);g.font='11px system-ui';g.lineWidth=1;
  const a=Math.max(0,Math.floor(this.index(0))),z=Math.min(bars.length,Math.ceil(this.index(pw))+1); /* data window */
  const subs=this.studies.filter(s=>INDICATORS[s.name].pane),ph=Math.min(PANE,subs.length?(this.h-TIME)*.55/subs.length:0);this.mainH=this.h-TIME-ph*subs.length;
  let lo=Infinity,hi=-Infinity;for(let i=a;i<z;i++){lo=Math.min(lo,bars[i].l);hi=Math.max(hi,bars[i].h)}this.lo=lo;this.hi=hi>lo?hi:lo+1;
  const up=this.css('up'),dn=this.css('down'),grid=this.css('grid'),mut=this.css('muted');
  const hline=(y:number,label:string)=>{g.strokeStyle=grid;g.beginPath();g.moveTo(0,y);g.lineTo(pw,y);g.stroke();g.fillStyle=mut;g.fillText(label,pw+6,y+4)};
  for(let k=1;k<6;k++){const y=this.mainH*k/6;hline(y,fmt(this.price(y)))}
  const every=Math.max(1,Math.round(110/sp));for(let i=Math.ceil(a/every)*every;i<z;i+=every){const x=this.x(i);if(x>pw-60)continue;g.strokeStyle=grid;g.beginPath();g.moveTo(x,0);g.lineTo(x,this.h-TIME);g.stroke();
   const d=new Date(bars[i].t);g.fillStyle=mut;g.fillText(this.step()>=864e5/2?d.toLocaleDateString():d.toLocaleString([],{day:'numeric',hour:'2-digit',minute:'2-digit'}),x-30,this.h-7)}
  const plot=(l:Line,y:(v:number)=>number,zero:number)=>{g.strokeStyle=g.fillStyle=l.color;g.beginPath();for(let i=a;i<z;i++){const v=l.v[i];if(v===null)continue;const x=this.x(i);
    if(l.style==='hist')g.fillRect(x-sp*.3,Math.min(zero,y(v)),Math.max(1,sp*.6),Math.abs(zero-y(v)));else if(l.style==='dot')g.fillRect(x-1,y(v)-1,2,2);else g.lineTo(x,y(v))}g.stroke()};
  g.save();g.beginPath();g.rect(0,0,pw,this.mainH);g.clip();
  if(this.style==='Line')plot({v:bars.map((b,i)=>i>=a&&i<z?b.c:null),color:this.css('accent')},this.y,0);
  else for(let i=a;i<z;i++){const b=bars[i],x=this.x(i),bw=Math.max(1,sp*.7);g.strokeStyle=g.fillStyle=b.c>=b.o?up:dn;g.beginPath();g.moveTo(x,this.y(b.h));g.lineTo(x,this.y(b.l));
    if(this.style==='Bars'){g.moveTo(x-bw/2,this.y(b.o));g.lineTo(x,this.y(b.o));g.moveTo(x,this.y(b.c));g.lineTo(x+bw/2,this.y(b.c));g.stroke()}
    else{g.stroke();g.fillRect(x-bw/2,this.y(Math.max(b.o,b.c)),bw,Math.max(1,Math.abs(this.y(b.o)-this.y(b.c))))}}
  for(const s of this.studies)if(!INDICATORS[s.name].pane)s.lines.forEach(l=>plot(l,this.y,0));g.restore();
  subs.forEach((s,k)=>{const t=this.mainH+k*ph;let mn=Infinity,mx=-Infinity;for(const l of s.lines)for(let i=a;i<z;i++){const v=l.v[i];if(v!==null){mn=Math.min(mn,v);mx=Math.max(mx,v)}}
   if(s.lines.some(l=>l.style==='hist')){mn=Math.min(mn,0);mx=Math.max(mx,0)}const y=(v:number)=>t+ph-4-(v-mn)/(mx-mn||1)*(ph-20);
   hline(t,'');g.fillStyle=mut;g.fillText(`${s.name} ${s.period>1?s.period:''}`,6,t+13);g.fillText(fmt(mx),pw+6,t+16);g.fillText(fmt(mn),pw+6,t+ph-4);
   g.save();g.beginPath();g.rect(0,t,pw,ph);g.clip();s.lines.forEach(l=>plot(l,y,y(0)));g.restore()});
  const last=bars[bars.length-1],ly=this.y(last.c);if(ly>0&&ly<this.mainH){g.fillStyle=last.c>=last.o?up:dn;g.fillRect(pw,ly-9,AX,18);g.fillStyle='#fff';g.fillText(fmt(last.c),pw+6,ly+4)}}
 private drawTop(){const g=this.top.getContext('2d')!,pw=this.w-AX;g.clearRect(0,0,this.w,this.h);g.font='11px system-ui';
  g.save();g.beginPath();g.rect(0,0,pw,this.mainH);g.clip();
  for(const d of this.drawings){const p=this.px(d);g.strokeStyle=g.fillStyle=this.css('accent');g.lineWidth=d===this.selected?2.5:1.5;
   TOOLS[d.type].draw(g,p,d,{w:pw,h:this.mainH,price:this.price,fmt});if(d===this.selected)for(const q of p){g.beginPath();g.arc(q.x,q.y,5,0,7);g.fill()}}
  g.restore();const c=this.cross;if(!c||c.x>pw)return;g.lineWidth=1;g.strokeStyle=this.css('muted');g.setLineDash([4,4]);g.beginPath();g.moveTo(c.x,0);g.lineTo(c.x,this.h-TIME);g.moveTo(0,c.y);g.lineTo(pw,c.y);g.stroke();g.setLineDash([]);
  const tag=(t:string,x:number,y:number,w:number)=>{g.fillStyle=this.css('accent');g.fillRect(x,y,w,18);g.fillStyle='#fff';g.fillText(t,x+5,y+13)};
  if(c.y<this.mainH)tag(fmt(this.price(c.y)),pw,c.y-9,AX);const b=this.bars[Math.round(this.index(c.x))];if(b)tag(new Date(b.t).toLocaleString(),Math.max(0,c.x-65),this.h-TIME+2,135)}
}
