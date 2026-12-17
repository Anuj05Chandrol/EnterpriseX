'use client';
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownToLine } from 'lucide-react';

type Row=Record<string,number|string>;
const year=new Date().getFullYear();
const initial={domain:'finance',start:year+'-01-01',end:year+'-12-31'};
const types=['finance','inventory','procurement','sales','consolidated'];

export default function Reports({load}:{load:(path:string)=>Promise<Response>}) {
  const [filter,setFilter]=useState(initial);
  const [error,setError]=useState('');
  const url='/reports/'+filter.domain+'?start='+filter.start+'&end='+filter.end;
  const result=useQuery({
    queryKey:['analytics',filter],
    queryFn:async()=>((await (await load(url)).json()).data as Record<string,Row[]>)
  });
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    const start=String(values.get('start')),end=String(values.get('end'));
    if(end<start) {setError('End date must be on or after start date');return;}
    setError('');
    setFilter({domain:String(values.get('domain')),start,end});
  }
  async function exportReport() {
    try {
      const blob=await (await load(url+'&format=csv')).blob();
      const objectUrl=URL.createObjectURL(blob);
      const anchor=document.createElement('a');
      anchor.href=objectUrl;anchor.download=filter.domain+'.csv';anchor.click();
      URL.revokeObjectURL(objectUrl);
    } catch(cause) {setError((cause as Error).message);}
  }
  return <section className="panel">
    <form className="report-controls" onSubmit={submit}>
      <label>Report<select name="domain" defaultValue={initial.domain}>{types.map(type=><option key={type} value={type}>{type[0].toUpperCase()+type.slice(1)}</option>)}</select></label>
      <label>Start date<input name="start" type="date" defaultValue={initial.start} required/></label>
      <label>End date<input name="end" type="date" defaultValue={initial.end} required/></label>
      <button className="primary">Run report</button>
      {filter.domain!=='consolidated'&&<button type="button" onClick={exportReport}><ArrowDownToLine size={16}/>Export CSV</button>}
    </form>
    {(error||result.isError)&&<p role="alert" className="error">{error||(result.error as Error).message}</p>}
    {result.isPending&&<p className="empty" role="status">Loading report…</p>}
    {Object.entries(result.data ?? {}).map(([domain,rows])=>{
      const columns=Object.keys(rows[0] ?? {});
      return <section key={domain} className="report-result"><h2>{domain[0].toUpperCase()+domain.slice(1)} report</h2>
        {!rows.length?<p className="empty">No activity in this date range.</p>:<div className="scroll"><table>
          <thead><tr>{columns.map(column=><th key={column} scope="col">{column==='dimension'?domain==='finance'?'Account':domain==='inventory'?'SKU':'State':column[0].toUpperCase()+column.slice(1)}</th>)}</tr></thead>
          <tbody>{rows.map(row=><tr key={row.dimension}>{columns.map(column=><td key={column}>{['debit','credit','cents'].includes(column)?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(row[column])/100):row[column]}</td>)}</tr>)}</tbody>
        </table></div>}
      </section>;
    })}
  </section>;
}
