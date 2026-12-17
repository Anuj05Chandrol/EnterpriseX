import { app } from './server';
import { pool } from './db';
import { closeQueue } from './queue';

const port=Number(process.env.PORT ?? 4000);
const server=app.listen(port,process.env.BIND_HOST ?? '127.0.0.1',()=>console.log(JSON.stringify({event:'listening',port})));
function shutdown() {
  server.close(()=>{void Promise.allSettled([pool.end(),closeQueue()]);});
  setTimeout(()=>server.closeAllConnections(),5000).unref();
}
process.once('SIGTERM',shutdown);
process.once('SIGINT',shutdown);
