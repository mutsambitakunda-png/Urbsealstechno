import {useEffect,useRef,useState} from 'react';
import {Bar,feed} from './data/feed';
import {INDICATORS} from './indicators';
import {TOOLS} from './chart/drawings';
import {Engine,fmt,Study,Style} from './chart/engine';
const TF:[string,number][]=[['1m',1],['5m',5],['15m',15],['1H',60],['4H',240],['1D',1440]];
type Position={id:number;symbol:string;side:1|-1;qty:number;entry:number};
const Icon=({d}:{d:string})=><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d}/></svg>;
const X=({onClick,label}:{onClick:()=>void;label:string})=><button className="x" aria-label={label} onClick={onClick}><Icon d="M4 4l8 8M12 4l-8 8"/></button>;
export default function App(){
 const base=useRef<HTMLCanvasElement>(null),top=useRef<HTMLCanvasElement>(null),engine=useRef<Engine>();
 const [symbol,setSymbol]=useState(feed.symbols[0]),[tf,setTf]=useState(5),[style,setStyle]=useState<Style>('Candles'),[theme,setTheme]=useState('dark');
 const [tool,setTool]=useState(''),[hover,setHover]=useState<Bar>(),[sel,setSel]=useState<{x:number;y:number}>(),[,setTick]=useState(0);
 const [studies,setStudies]=useState<Study[]>([{id:1,name:'Moving average',period:20},{id:2,name:'Volume',period:1}]);
 const [qty,setQty]=useState(1),[positions,setPositions]=useState<Position[]>([]);
 const last=(s:string)=>feed.history(s,tf).at(-1)!;
 useEffect(()=>{engine.current=new Engine(base.current!,top.current!,(d,at)=>{setSel(d?at:undefined);setTool('')},setHover);return()=>engine.current!.destroy()},[]);
 useEffect(()=>{const e=engine.current!,load=()=>e.setData(`${symbol}:${tf}`,feed.history(symbol,tf));load();return feed.subscribe(symbol,tf,()=>{load();setTick(n=>n+1)})},[symbol,tf]);
 useEffect(()=>engine.current!.setStudies(studies),[studies]);
 useEffect(()=>{const e=engine.current!;e.style=style;document.documentElement.dataset.theme=theme;e.paint(3)},[style,theme]);
 const pick=(t:string)=>{setTool(t);engine.current!.tool=t};
 const move=(i:number)=>setStudies(s=>{const n=[...s];[n[i-1],n[i]]=[n[i],n[i-1]];return n});
 const order=(side:1|-1)=>{if(qty>0&&confirm(`Place simulated ${side>0?'buy':'sell'} of ${qty} ${symbol}?`))setPositions(p=>[...p,{id:Date.now(),symbol,side,qty,entry:last(symbol).c}])};
 const b=hover??last(symbol);
 return <div className="app">
  <header><strong>URBSEAL Terminal</strong>
   <div className="seg">{TF.map(([n,m])=><button key={n} aria-pressed={m===tf} onClick={()=>setTf(m)}>{n}</button>)}</div>
   <select aria-label="Chart style" value={style} onChange={e=>setStyle(e.target.value as Style)}><option>Candles</option><option>Bars</option><option>Line</option></select>
   <select aria-label="Add indicator" value="" onChange={e=>{const name=e.target.value;setStudies(s=>[...s,{id:Date.now(),name,period:INDICATORS[name].period}])}}><option value="" disabled>+ Indicator</option>{Object.keys(INDICATORS).map(n=><option key={n}>{n}</option>)}</select>
   <button onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?'Light':'Dark'} theme</button></header>
  <nav aria-label="Drawing tools"><button title="Cursor" aria-pressed={!tool} onClick={()=>pick('')}>↖</button>{Object.entries(TOOLS).map(([n,t])=><button key={n} title={n} aria-label={n} aria-pressed={tool===n} onClick={()=>pick(n)}>{t.icon}</button>)}</nav>
  <main>
   <div className="legend"><b>{symbol}</b> O {fmt(b.o)} H {fmt(b.h)} L {fmt(b.l)} <span className={b.c>=b.o?'up':'down'}>C {fmt(b.c)}</span>
    {studies.map((s,i)=><span className="chip" key={s.id}>{s.name}
     {INDICATORS[s.name].period>1&&<input type="number" min="2" max="200" aria-label={`${s.name} period`} value={s.period} onChange={e=>setStudies(a=>a.map(q=>q.id===s.id?{...q,period:Math.max(2,Math.min(200,+e.target.value||2))}:q))}/>}
     {i>0&&<button className="x" aria-label="Move earlier" onClick={()=>move(i)}><Icon d="M10 4L6 8l4 4"/></button>}
     <X label={`Remove ${s.name}`} onClick={()=>setStudies(a=>a.filter(q=>q.id!==s.id))}/></span>)}</div>
   <div className="chart"><canvas ref={base}/><canvas ref={top}/>
    {sel&&<div className="del" style={{left:sel.x+10,top:Math.max(4,sel.y-34)}}><X label="Delete drawing" onClick={()=>engine.current!.remove()}/></div>}
    <div className="arrows"><button aria-label="Scroll back" onClick={()=>engine.current!.scrollBack()}><Icon d="M10 3L5 8l5 5"/></button><button aria-label="Latest bar" onClick={()=>engine.current!.latest()}><Icon d="M5 3l5 5-5 5M12 3v10"/></button></div></div>
  </main>
  <aside><h2>Markets</h2>{feed.symbols.map(s=>{const q=last(s),ch=(q.c/feed.history(s,tf).at(-100)!.c-1)*100;return <button className="row" key={s} aria-pressed={s===symbol} onClick={()=>setSymbol(s)}><span>{s}</span><span>{fmt(q.c)}</span><span className={ch>=0?'up':'down'}>{ch.toFixed(2)}%</span></button>})}
   <h2>Order (simulated)</h2><label>Quantity <input type="number" min="0" value={qty} onChange={e=>setQty(+e.target.value)}/></label>
   <div className="trade"><button className="buy" onClick={()=>order(1)}>Buy</button><button className="sell" onClick={()=>order(-1)}>Sell</button></div></aside>
  <section><h2>Positions</h2>{positions.length===0?<p>No open positions. Place a simulated order to see it here.</p>:positions.map(p=>{const pl=(last(p.symbol).c-p.entry)*p.side*p.qty;return <div className="row" key={p.id}><span>{p.side>0?'Buy':'Sell'} {p.qty} {p.symbol}</span><span>at {fmt(p.entry)}</span><span className={pl>=0?'up':'down'}>{fmt(pl)}</span><X label="Close position" onClick={()=>setPositions(a=>a.filter(q=>q.id!==p.id))}/></div>})}</section>
  <footer><span>● Simulated feed</span><span>{feed.history(symbol,tf).length.toLocaleString()} bars loaded</span><span>Not financial advice</span></footer>
 </div>}
