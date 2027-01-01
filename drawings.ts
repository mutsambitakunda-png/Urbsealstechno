export type Pt={x:number;y:number};
export type Drawing={id:number;type:string;pts:{t:number;p:number}[];text?:string};
type Env={w:number;h:number;price:(y:number)=>number;fmt:(n:number)=>string};
export type Tool={icon:string;points:1|2;draw:(g:CanvasRenderingContext2D,p:Pt[],d:Drawing,e:Env)=>void;hit:(p:Pt[],m:Pt)=>boolean};
const seg=(g:CanvasRenderingContext2D,a:number,b:number,c:number,d:number)=>{g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()};
const FIB=[0,.236,.382,.5,.618,.786,1],fy=([a,b]:Pt[],r:number)=>b.y+(a.y-b.y)*r;
const inX=([a,b]:Pt[],m:Pt)=>m.x>=Math.min(a.x,b.x)-8&&m.x<=Math.max(a.x,b.x)+8;
export const TOOLS:Record<string,Tool>={
 'Trend line':{icon:'╱',points:2,draw:(g,[a,b])=>seg(g,a.x,a.y,b.x,b.y),hit:([a,b],m)=>{const dx=b.x-a.x,dy=b.y-a.y,k=Math.max(0,Math.min(1,((m.x-a.x)*dx+(m.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(m.x-a.x-k*dx,m.y-a.y-k*dy)<9}},
 'Horizontal line':{icon:'―',points:1,draw:(g,[a],_,e)=>{seg(g,0,a.y,e.w,a.y);g.fillText(e.fmt(e.price(a.y)),6,a.y-5)},hit:([a],m)=>Math.abs(a.y-m.y)<9},
 'Vertical line':{icon:'│',points:1,draw:(g,[a],_,e)=>seg(g,a.x,0,a.x,e.h),hit:([a],m)=>Math.abs(a.x-m.x)<9},
 'Rectangle':{icon:'▭',points:2,draw:(g,[a,b])=>{g.globalAlpha=.12;g.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);g.globalAlpha=1;g.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y)},hit:(p,m)=>inX(p,m)&&m.y>=Math.min(p[0].y,p[1].y)-8&&m.y<=Math.max(p[0].y,p[1].y)+8},
 'Fibonacci':{icon:'≡',points:2,draw:(g,p,_,e)=>FIB.forEach(r=>{const y=fy(p,r);seg(g,p[0].x,y,p[1].x,y);g.fillText(`${r}  ${e.fmt(e.price(y))}`,Math.min(p[0].x,p[1].x)+3,y-3)}),hit:(p,m)=>inX(p,m)&&FIB.some(r=>Math.abs(fy(p,r)-m.y)<6)},
 'Text':{icon:'T',points:1,draw:(g,[a],d)=>g.fillText(d.text||'Note',a.x,a.y),hit:([a],m)=>m.x>a.x-6&&m.x<a.x+(60)&&Math.abs(m.y-a.y+5)<12}
};
