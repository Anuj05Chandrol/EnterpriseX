import { randomUUID } from 'node:crypto';
import type { User } from './auth';
import type { Transaction } from './db';
import { requireThat } from './errors';

type Stock = {scope:number;product:number;quantity:number;reserved:number;value:string};
type Event = {id:string;scope:number;signedValue:bigint};
type Change = {product:number;quantity:number;unitPrice?:number;destination?:number;reason:string};

export async function recordStockChange(db:Transaction,user:User,input:Change):Promise<Event[]> {
  const source=user.scope;
  let destinationProduct:number|undefined;
  if(input.destination!==undefined) {
    requireThat(input.destination!==source,'Choose a different warehouse',422);
    const destination=(await db.query(`SELECT target.id FROM products origin
      JOIN scopes s ON s.id=$3 AND s.org=$4
      JOIN products target ON target.scope=s.id AND target.sku=origin.sku AND target.unit=origin.unit
      WHERE origin.scope=$1 AND origin.id=$2`,[source,input.product,input.destination,user.org])).rows[0];
    requireThat(destination,'Matching product unavailable in the destination warehouse',404);
    destinationProduct=destination.id;
  }
  const rows:Stock[]=(await db.query(`SELECT * FROM stock
    WHERE (scope=$1 AND product=$2) OR (scope=$3 AND product=$4)
    ORDER BY scope,product FOR UPDATE`,[source,input.product,input.destination ?? null,destinationProduct ?? null])).rows;
  const origin=rows.find(row=>row.scope===source);
  requireThat(origin,'Stock record unavailable',404);
  const quantity=input.quantity;
  requireThat(quantity>0 || origin.quantity-origin.reserved>=-quantity,'Insufficient unreserved inventory');
  requireThat(quantity<0 || input.unitPrice!==undefined,'An incoming adjustment requires a unit cost',422);
  const units=BigInt(Math.abs(quantity));
  const value=quantity>0
    ? units*BigInt(input.unitPrice!)
    : (BigInt(origin.value)*units+BigInt(origin.quantity)/2n)/BigInt(origin.quantity);
  const signed=quantity>0?value:-value;
  const changes=[{scope:source,product:input.product,quantity,value:signed}];
  if(input.destination!==undefined) {
    requireThat(rows.some(row=>row.scope===input.destination),'Destination stock record unavailable',404);
    changes.push({scope:input.destination,product:destinationProduct!,quantity:-quantity,value});
  }
  const transferKey=input.destination===undefined?null:randomUUID();
  const results:Event[]=[];
  for(const change of changes) {
    await db.query('UPDATE stock SET quantity=quantity+$3,value=value+$4 WHERE scope=$1 AND product=$2',[change.scope,change.product,change.quantity,change.value]);
    const row=(await db.query('INSERT INTO stock_events(scope,product,quantity,value,reason,transfer_key) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
      [change.scope,change.product,change.quantity,change.value,input.reason,transferKey])).rows[0];
    results.push({id:row.id,scope:change.scope,signedValue:change.value});
  }
  return results;
}
