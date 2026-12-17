import { Queue } from 'bullmq';
import { BusinessError } from './errors';

const config=new URL(process.env.REDIS_URL ?? 'redis://127.0.0.1:46379');
export const redisAddress={host:config.hostname,port:Number(config.port)||6379};
let queue:Queue|undefined;

export function notificationQueue() {
  if(!queue) {
    queue=new Queue('erp-outbox',{
      connection:{...redisAddress,enableOfflineQueue:false,maxRetriesPerRequest:1,connectTimeout:1000,commandTimeout:1500}
    });
    queue.on('error',error=>console.error(JSON.stringify({event:'redis_error',error:error.name})));
  }
  return queue;
}

export async function readyQueue() {
  const instance=notificationQueue();
  let timer:NodeJS.Timeout|undefined;
  try {
    await Promise.race([instance.waitUntilReady(),new Promise<never>((_resolve,reject)=>{
      timer=setTimeout(()=>reject(new BusinessError(503,'Notification queue unavailable')),1500);
    })]);
    return instance;
  } finally {
    if(timer) clearTimeout(timer);
  }
}

export async function cachedReport(key:string,load:()=>Promise<string>) {
  const client=await readyQueue().then(instance=>instance.client).catch(()=>null);
  const cached=await client?.get(key).catch(()=>null);
  if(cached!==null && cached!==undefined) return cached;
  const result=await load();
  await client?.set(key,result,{EX:15}).catch(()=>undefined);
  return result;
}

export async function closeQueue() {
  await queue?.close();
}
