import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';

const api='http://127.0.0.1:4000/api/v1';
const examples=[];
async function call(path,{method='GET',token,body,expected}={}) {
  const headers={...(body?{'content-type':'application/json'}:{}),...(token?{authorization:'Bearer '+token}:{})};
  const response=await fetch(api+path,{method,headers,body:body?JSON.stringify(body):undefined});
  const result=await response.json();
  assert.equal(response.status,expected);
  if(!path.startsWith('/auth/')) examples.push({
    request:{method,path:'/api/v1'+path,headers:token?{authorization:'Bearer [redacted]'}:{},body},
    response:{status:response.status,body:result}
  });
  return result;
}
const session=await call('/auth/login',{method:'POST',body:{email:'warehouse@example.test',password:process.env.SEED_PASSWORD},expected:200});
await call('/dashboard',{expected:401});
await call('/records/ledger',{token:session.accessToken,expected:403});
await call('/records/products?limit=5',{token:session.accessToken,expected:200});
await call('/records/products?limit=0',{token:session.accessToken,expected:400});
await mkdir('evidence/02_backend_architecture/api-evidence',{recursive:true});
await writeFile('evidence/02_backend_architecture/api-evidence/requests.json',JSON.stringify(examples,null,2)+'\n');
console.log('Recorded '+examples.length+' live API responses with authorization redacted');
