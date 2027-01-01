export type Bar={t:number;o:number;h:number;l:number;c:number;v:number};
export interface DataFeed{symbols:string[];history(s:string,min:number):Bar[];subscribe(s:string,min:number,on:(b:Bar)=>void):()=>void}
const BASE:Record<string,number>={'BTC/USDT':64000,'EUR/USD':1.09,'XAU/USD':2400,'Volatility 75':38000};
const cache=new Map<string,Bar[]>();
export const mockFeed:DataFeed={
 symbols:Object.keys(BASE),
 history(s,min){const key=s+min;let bars=cache.get(key);if(bars)return bars;
  let seed=[...key].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7),p=BASE[s];
  const r=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32,vol=Math.sqrt(min)*.0007,step=min*60000,end=Math.floor(Date.now()/step)*step;
  bars=Array.from({length:20000},(_,i)=>{const o=p,c=o*(1+(r()-.5)*vol*2+(BASE[s]-o)/BASE[s]*.001);p=c;
   return{t:end-(19999-i)*step,o,c,h:Math.max(o,c)*(1+r()*vol),l:Math.min(o,c)*(1-r()*vol),v:Math.round(100+r()*900)}});
  cache.set(key,bars);return bars},
 subscribe(s,min,on){const id=setInterval(()=>{const b=this.history(s,min).at(-1)!;b.c*=1+(Math.random()-.5)*.0003;b.h=Math.max(b.h,b.c);b.l=Math.min(b.l,b.c);b.v+=3;on(b)},1000);return()=>clearInterval(id)}
};
export const feed:DataFeed=mockFeed;
