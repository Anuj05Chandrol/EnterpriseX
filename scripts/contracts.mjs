import { mkdir,writeFile } from 'node:fs/promises';

const root='docs/api';
await mkdir(root,{recursive:true});
const response=await fetch('http://127.0.0.1:4000/api/openapi.json');
if(!response.ok) throw new Error('Unable to load live API contract');
const spec=await response.json();
await writeFile(root+'/openapi.json',JSON.stringify(spec,null,2)+'\n');
const items=[];
for(const [path,methods] of Object.entries(spec.paths)) {
  for(const [method,details] of Object.entries(methods)) {
    const command=path.startsWith('/commands/');
    const example=path.endsWith('/login')?{email:'admin@example.test',password:'{{seedPassword}}'}:
      path.endsWith('/refresh')?{refreshToken:'{{refreshToken}}'}:
      path.endsWith('/order')?{kind:'purchase',partner:1,lines:[{product:1,quantity:4,unitPrice:1500}]}:
      path.endsWith('/submit')?{order:1}:undefined;
    const raw='{{baseUrl}}/api/v1'+path.replaceAll(/\{(\w+)\}/g,(_,name)=>'{{'+name+'}}');
    const entry={name:details.summary,request:{method:method.toUpperCase(),url:raw,header:[
      ...(details.security?[{key:'Authorization',value:'Bearer {{accessToken}}'}]:[]),
      ...(command?[{key:'Idempotency-Key',value:'{{$guid}}'}]:[]),
    ]}};
    if(example) {
      entry.request.header.push({key:'Content-Type',value:'application/json'});
      entry.request.body={mode:'raw',raw:JSON.stringify(example,null,2)};
    }
    items.push(entry);
  }
}
const collection={info:{name:'EnterpriseX local API',schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'},variable:[
  {key:'baseUrl',value:'http://127.0.0.1:4000'},{key:'seedPassword',value:''},{key:'accessToken',value:''},
  {key:'refreshToken',value:''},{key:'module',value:'procurement'},{key:'id',value:'1'},{key:'domain',value:'finance'}
],item:items};
await writeFile(root+'/EnterpriseX.postman_collection.json',JSON.stringify(collection,null,2)+'\n');
await writeFile(root+'/endpoint-inventory.md','# Endpoint inventory\n\n'+Object.entries(spec.paths).flatMap(([path,methods])=>
  Object.entries(methods).map(([method,details])=>'- `'+method.toUpperCase()+' /api/v1'+path+'` · '+details.summary)).join('\n')+'\n');
console.log('Wrote '+items.length+' operations from live OpenAPI');
