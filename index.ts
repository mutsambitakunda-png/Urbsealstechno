import type {Bar} from '../data/feed';
export type Line={v:(number|null)[];color:string;style?:'hist'|'dot'};
export type Def={pane:boolean;period:number;calc:(b:Bar[],n:number)=>Line[]};
type S=(number|null)[];
export const sma=(a:number[],n:number):S=>{let s=0;return a.map((x,i)=>{s+=x;if(i>=n)s-=a[i-n];return i>=n-1?s/n:null})};
export const ema=(a:number[],n:number)=>{let e=a[0];return a.map(x=>e+=(x-e)*2/(n+1))};
const wilder=(a:number[],n:number)=>{let e=a[0];return a.map(x=>e+=(x-e)/n)};
const close=(b:Bar[])=>b.map(x=>x.c);
const range=(b:Bar[],i:number,n:number)=>{let h=-Infinity,l=Infinity;for(let k=Math.max(0,i-n+1);k<=i;k++){h=Math.max(h,b[k].h);l=Math.min(l,b[k].l)}return{h,l}};
export const rsi=(a:number[],n:number)=>{const d=a.map((x,i)=>i?x-a[i-1]:0),u=wilder(d.map(x=>Math.max(x,0)),n),w=wilder(d.map(x=>Math.max(-x,0)),n);return u.map((x,i)=>x+w[i]?100*x/(x+w[i]):50)};
function sar(b:Bar[]):S{let up=true,af=.02,ep=b[0].h,s=b[0].l;return b.map((x,i)=>{if(!i)return null;s+=af*(ep-s);
 if(up?x.l<s:x.h>s){up=!up;s=ep;ep=up?x.h:x.l;af=.02}else if(up?x.h>ep:x.l<ep){ep=up?x.h:x.l;af=Math.min(.2,af+.02)}return s})}
export const INDICATORS:Record<string,Def>={
 'Moving average':{pane:false,period:20,calc:(b,n)=>[{v:sma(close(b),n),color:'#f5b942'}]},
 'Exponential average':{pane:false,period:50,calc:(b,n)=>[{v:ema(close(b),n),color:'#4da3ff'}]},
 'Bollinger bands':{pane:false,period:20,calc:(b,n)=>{const c=close(b),m=sma(c,n),sq=sma(c.map(x=>x*x),n);const band=(k:number)=>m.map((x,i)=>x===null?null:x+k*Math.sqrt(Math.max(0,sq[i]!-x*x)));return[m,band(2),band(-2)].map(v=>({v,color:'#9a8cff'}))}},
 'VWAP (daily)':{pane:false,period:1,calc:b=>{let day=0,pv=0,vv=0;return[{color:'#e879b9',v:b.map(x=>{const d=Math.floor(x.t/864e5);if(d!==day){day=d;pv=vv=0}pv+=(x.h+x.l+x.c)/3*x.v;vv+=x.v;return pv/vv})}]}},
 'Parabolic SAR':{pane:false,period:1,calc:b=>[{v:sar(b),color:'#8fa0ba',style:'dot'}]},
 'Volume':{pane:true,period:1,calc:b=>[{v:b.map(x=>x.v),color:'#5b7699',style:'hist'}]},
 'RSI':{pane:true,period:14,calc:(b,n)=>[{v:rsi(close(b),n),color:'#c084fc'}]},
 'MACD':{pane:true,period:12,calc:(b,n)=>{const c=close(b),s=ema(c,Math.round(n*26/12)),m=ema(c,n).map((x,i)=>x-s[i]),g=ema(m,9);return[{v:m.map((x,i)=>x-g[i]),color:'#5b7699',style:'hist'},{v:m,color:'#4da3ff'},{v:g,color:'#f5b942'}]}},
 'Stochastic':{pane:true,period:14,calc:(b,n)=>{const k=b.map((x,i)=>{const r=range(b,i,n);return r.h>r.l?100*(x.c-r.l)/(r.h-r.l):50});return[{v:k,color:'#4da3ff'},{v:sma(k,3),color:'#f5b942'}]}},
 'ATR':{pane:true,period:14,calc:(b,n)=>[{v:wilder(b.map((x,i)=>i?Math.max(x.h-x.l,Math.abs(x.h-b[i-1].c),Math.abs(x.l-b[i-1].c)):x.h-x.l),n),color:'#2fbf8f'}]}
};
