'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { ArrowDownToLine, ArrowRight, Command, LogOut, Menu, Plus, Search, X } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { pages,commands,commandLabels,commandRoles } from './modules';
import Reports from './reports';

type Session={accessToken:string;refreshToken:string;user:{email:string;role:string;scope:number}};
type Row=Record<string,unknown>;
const client=new QueryClient({defaultOptions:{queries:{retry:false,refetchOnWindowFocus:false}}});
const label=(value:string)=>value.replaceAll('_',' ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const currency=(amount:unknown)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(amount)/100);
const moneyKeys=new Set(['revenue','expenses','gross_profit','net_profit','cash','receivables','payables','inventory','value','debit','credit','balance','subtotal','tax','paid','amount','outstanding','inflow','outflow','credited']);
const render=(key:string,value:unknown)=>value==null?'—':moneyKeys.has(key)?currency(value):typeof value==='object'?JSON.stringify(value):String(value);

class ApiError extends Error {
  constructor(public status:number,message:string) {super(message);}
}

async function request(path:string, options?:RequestInit) {
  const response=await fetch('/erp-api'+path,options);
  if(!response.ok) {
    const body=await response.json().catch(()=>null);
    throw new ApiError(response.status,body?.error ?? 'The service is unavailable');
  }
  return response;
}

function Login({onLogin}:{onLogin:(session:Session)=>void}) {
  const {register,handleSubmit,formState:{isSubmitting}}=useForm<{email:string;password:string}>();
  const [error,setError]=useState('');
  return <main className="login"><section className="login-card">
    <div className="brand"><span className="brand-icon"><Command size={21}/></span>EnterpriseX</div>
    <h1>Sign in to your workspace</h1><p>Use your local EnterpriseX account.</p>
    <form onSubmit={handleSubmit(async input=>{
      setError('');
      try {onLogin(await (await request('/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)})).json());}
      catch(e){setError((e as Error).message);}
    })}>
      <label>Email<input type="email" autoComplete="username" required {...register('email')}/></label>
      <label>Password<input type="password" autoComplete="current-password" required {...register('password')}/></label>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary" disabled={isSubmitting}>{isSubmitting?'Signing in…':'Sign in'} <ArrowRight size={17}/></button>
    </form>
  </section></main>;
}

function CommandForm({action,page,onClose,onSave}:{action:string;page:string;onClose:()=>void;onSave:(data:Row,key:string)=>Promise<void>}) {
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [lines,setLines]=useState(1);
  const last=useRef({payload:'',key:''});
  const modal=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=modal.current;
    if(!dialog) return;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  const sale=['sales','customers'].includes(page);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    const data:Row={};
    if(action==='order') data.kind=sale?'sale':'purchase';
    if(action==='partner') data.kind=sale?'customer':'vendor';
    for(const [key,value] of values) {
      if(key.includes('.')) continue;
      data[key.endsWith('#')?key.slice(0,-1):key]=key.endsWith('#')?Number(value):key==='active'?value==='true':value;
    }
    if(commands[action].includes('lines')) {
      data.lines=Array.from({length:lines},(_,index)=>{
        const line:Row={};
        for(const [key,value] of values) if(key.startsWith(index+'.')) {
          const field=key.split('.')[1];
          line[field]=field==='account'?String(value):Number(value);
        }
        return line;
      });
    }
    const payload=JSON.stringify(data);
    if(last.current.payload!==payload) last.current={payload,key:crypto.randomUUID()};
    setBusy(true);setError('');
    try {await onSave(data,last.current.key);onClose();}
    catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  const lineFields=action==='journal'?['account','debit','credit']:['product','quantity',...(action==='order'?['unitPrice']:action==='fulfill'?['rejected']:[])];
  return <dialog ref={modal} className="dialog" aria-labelledby="command-title" onCancel={e=>{e.preventDefault();if(!busy) onClose();}}>
    <div className="dialog-head"><h2 id="command-title">{commandLabels[action]}</h2><button type="button" aria-label="Close" onClick={onClose} disabled={busy}><X size={20}/></button></div>
    <form onSubmit={submit}>
      {commands[action].filter(field=>field!=='lines').map(field=>{
        const [part,options]=field.split(':');
        const name=part.replace(/[#@]$/,'');
        return <label key={field}>{label(name)}{['amount','unitPrice','subtotal'].includes(name)?' (cents)':name==='taxBps'?' (basis points)':''}
          {options?<select name={name}>{options.split(',').map(option=><option key={option}>{option}</option>)}</select>:
            <input name={part.endsWith('#')?part:name} type={part.endsWith('#')?'number':part.endsWith('@')?'date':name==='email'?'email':'text'} min={action==='adjust'&&name==='quantity'?-100000:0} required={!['address','taxId'].includes(name)}/>}
        </label>;
      })}
      {commands[action].includes('lines') && <fieldset><legend>Line items</legend>
        {Array.from({length:lines},(_,index)=><div className="line" key={index}>{lineFields.map(field=><label key={field}>{label(field)}{['unitPrice','debit','credit'].includes(field)?' (cents)':''}
          <input name={index+'.'+field} type="number" min={['debit','credit','rejected'].includes(field)?0:1} defaultValue={['debit','credit','rejected'].includes(field)?0:undefined} required/>
        </label>)}</div>)}
        <div className="actions"><button type="button" onClick={()=>setLines(lines+1)} disabled={lines>=30}>Add line</button>
        {lines>1&&<button type="button" onClick={()=>setLines(lines-1)}>Remove last line</button>}</div>
      </fieldset>}
      {error&&<p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy?'Saving…':'Save'}</button>
    </form>
  </dialog>;
}

function Workspace({session,onLogout}:{session:Session;onLogout:()=>void}) {
  const [active,setActive]=useState('dashboard');
  const [search,setSearch]=useState('');
  const [offset,setOffset]=useState(0);
  const [open,setOpen]=useState(false);
  const [action,setAction]=useState('');
  const [notice,setNotice]=useState('');
  const enabled=pages.filter(page=>session.user.role==='admin'||page.roles.includes(session.user.role));
  const page=enabled.find(item=>item.key===active) ?? enabled[0];
  const credentials=useRef(session);
  const rotating=useRef<Promise<Session>|undefined>(undefined);
  async function authorized(path:string,options?:RequestInit) {
    const initial=credentials.current;
    const send=(value:Session)=>{
      const headers=new Headers(options?.headers);
      headers.set('Authorization','Bearer '+value.accessToken);
      return request(path,{...options,headers});
    };
    try {return await send(initial);}
    catch(error) {
      if(!(error instanceof ApiError) || error.status!==401) throw error;
      if(credentials.current!==initial) return send(credentials.current);
      rotating.current ??= request('/auth/refresh',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refreshToken:initial.refreshToken})
      }).then(result=>result.json() as Promise<Session>).then(updated=>{
        credentials.current=updated;
        return updated;
      }).finally(()=>{rotating.current=undefined;});
      const updated=await rotating.current.catch(()=>null);
      if(!updated) {onLogout();throw error;}
      return send(updated);
    }
  }
  const path='/records/'+page.key+'?limit=15&offset='+offset+'&q='+encodeURIComponent(search);
  const analytics=page.key==='reports';
  const result=useQuery({queryKey:[page.key,offset,search],enabled:!analytics,queryFn:async()=> (await authorized(page.key==='dashboard'?'/dashboard':path)).json()});
  const rows:Row[]=result.data?.data ?? [];
  const fields=Object.keys(rows[0] ?? {});
  const summary=page.key==='dashboard'&&result.data?result.data as Row:null;
  const chart=summary?['purchase_orders','sales_orders','pending_approvals','low_stock'].map(key=>({name:label(key),count:Number(summary[key] ?? 0)})):[];
  const actions=page.actions.filter(key=>session.user.role==='admin'||commandRoles[key].includes(session.user.role));
  async function exportCsv() {
    try {
      const blob=await (await authorized(path+'&format=csv')).blob();
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;link.download=page.key+'.csv';link.click();
      URL.revokeObjectURL(url);
    } catch(e){setNotice((e as Error).message);}
  }
  return <div className="shell">
    <aside className={open?'sidebar visible':'sidebar'}>
      <div className="brand"><span className="brand-icon"><Command size={21}/></span>EnterpriseX</div>
      <nav aria-label="ERP modules">{enabled.map(item=><button key={item.key} aria-current={page.key===item.key?'page':undefined} onClick={()=>{setActive(item.key);setSearch('');setOffset(0);setOpen(false);setNotice('');}}><item.icon size={18}/>{item.title}</button>)}</nav>
      <button className="signout" onClick={async()=>{try{await authorized('/auth/logout',{method:'POST'});}finally{onLogout();}}}><LogOut size={17}/>Sign out</button>
    </aside>
    <div className="main">
      <header className="topbar"><button className="mobile" aria-label="Toggle navigation" onClick={()=>setOpen(!open)}><Menu size={22}/></button><span>ERP workspace</span><div className="identity"><span>{session.user.email}</span><strong>{label(session.user.role)}</strong></div></header>
      <main className="content">
        <div className="page-head"><div><h1>{page.title}</h1><p>{page.key==='dashboard'?'Financial and operational activity for your workspace.':'Review records and manage '+page.title.toLowerCase()+'.'}</p></div>
        {page.key!=='dashboard'&&!analytics&&<button onClick={exportCsv}><ArrowDownToLine size={16}/> Export CSV</button>}</div>
        {notice&&<p role="status" className="notice">{notice}</p>}
        {result.isPending&&!analytics&&<p role="status">Loading records…</p>}
        {result.isError&&<div className="error" role="alert">{(result.error as Error).message} <button onClick={()=>result.refetch()}>Retry</button></div>}
        {summary&&<>
          <div className="metrics">{Object.entries(summary).map(([key,value])=><article key={key}><span>{label(key)}</span><strong>{render(key,value)}</strong></article>)}</div>
          <section className="panel"><h2>Operational activity</h2><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} accessibilityLayer><CartesianGrid vertical={false} stroke="#e8edf4"/><XAxis dataKey="name" fontSize={11} tickLine={false}/><Tooltip cursor={{fill:'#f2f1fb'}}/><Bar dataKey="count" fill="#635bdb" radius={[5,5,0,0]} isAnimationActive={false}/></BarChart></ResponsiveContainer></div></section>
        </>}
        {analytics&&<Reports load={authorized}/>}
        {page.key!=='dashboard'&&!analytics&&<section className="panel">
          <div className="table-tools"><label className="search"><Search size={17}/><input aria-label="Search records" placeholder="Search records" value={search} onChange={e=>{setSearch(e.target.value);setOffset(0);}}/></label>
          <div className="actions">{actions.map(key=><button key={key} onClick={()=>setAction(key)}><Plus size={14}/>{commandLabels[key]}</button>)}</div></div>
          {result.isSuccess&&(!rows.length?<p className="empty">No records found.</p>:<div className="scroll"><table><thead><tr>{fields.map(key=><th scope="col" key={key}>{label(key)}</th>)}</tr></thead>
          <tbody>{rows.map((row,index)=><tr key={String(row.id ?? index)}>{fields.map(key=><td key={key}>{render(key,row[key])}</td>)}</tr>)}</tbody></table></div>)}
          <div className="pagination"><button disabled={!offset} onClick={()=>setOffset(Math.max(0,offset-15))}>Previous</button><span>Page {offset/15+1}</span><button disabled={rows.length<15} onClick={()=>setOffset(offset+15)}>Next</button></div>
        </section>}
      </main>
    </div>
    {action&&<CommandForm action={action} page={page.key} onClose={()=>setAction('')} onSave={async(data,key)=>{
      const output=await (await authorized('/commands/'+action,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(data)})).json();
      setNotice('Saved '+String(output.id ?? output.journal ?? '')+(output.state?' · '+output.state:''));
      await client.invalidateQueries();
    }}/>}
  </div>;
}

export default function Page() {
  const [session,setSession]=useState<Session|null>(null);
  return <QueryClientProvider client={client}>{session?<Workspace session={session} onLogout={()=>{setSession(null);client.clear();}}/>:<Login onLogin={setSession}/>}</QueryClientProvider>;
}
