import { test,expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('order-to-cash browser workflow dispatches reserved units and collects payment',async({page,request})=>{
  const key=randomUUID().slice(0,8);
  const api='http://127.0.0.1:4000/api/v1';
  const session=await request.post(api+'/auth/login',{data:{email:'admin@example.test',password:process.env.SEED_PASSWORD}});
  expect(session.ok()).toBeTruthy();
  const {accessToken}=await session.json();
  async function fixture(command:string,data:object) {
    const result=await request.post(api+'/commands/'+command,{data,headers:{Authorization:'Bearer '+accessToken,'Idempotency-Key':randomUUID()}});
    expect(result.ok()).toBeTruthy();
    return result.json();
  }
  const product=(await fixture('product',{sku:'SALE-'+key,name:'Sale fixture '+key,category:'Synthetic',unit:'each',reorder:1})).id;
  const customer=(await fixture('partner',{kind:'customer',name:'Sales customer '+key,email:'sales.customer@example.test',address:'',taxId:''})).id;
  await fixture('adjust',{product,quantity:5,unitPrice:1000,reason:'Synthetic opening stock'});
  await page.goto('/');
  await page.getByLabel('Email').fill('admin@example.test');
  await page.getByLabel('Password').fill(process.env.SEED_PASSWORD!);
  await page.getByRole('button',{name:'Sign in'}).click();
  const navigate=(name:string)=>page.getByRole('navigation').getByRole('button',{name,exact:true}).click();
  async function command(name:string,fields:Record<string,string>) {
    await page.getByRole('button',{name,exact:true}).click();
    const dialog=page.getByRole('dialog');
    for(const [label,value] of Object.entries(fields)) await dialog.getByLabel(label,{exact:true}).fill(value);
    await dialog.getByRole('button',{name:'Save',exact:true}).click();
    await expect(dialog).toHaveCount(0);
    return (await page.getByRole('status').filter({hasText:'Saved'}).textContent())!.match(/Saved (\d+)/)?.[1] ?? '';
  }
  await navigate('Sales orders');
  const order=await command('Create order',{Partner:String(customer),Product:String(product),Quantity:'2','Unit Price (cents)':'2500'});
  await command('Submit for approval',{Order:order});
  await command('Record approval',{Order:order,Comment:'Synthetic sales approval'});
  await command('Release order',{Order:order});
  await command('Record receipt or dispatch',{Order:order,Product:String(product),Quantity:'2'});
  await expect(page.getByRole('row').filter({hasText:'Sales customer '+key})).toContainText('fulfilled');
  const reference='SALES-'+key;
  const invoice=await command('Post invoice',{Order:order,Reference:reference,'Due Date':'2099-12-31','Tax Bps (basis points)':'0',Product:String(product),Quantity:'2'});
  await navigate('Invoices');
  await command('Record simulated payment',{Invoice:invoice,Reference:'PAID-'+key,'Amount (cents)':'5000'});
  await expect(page.getByRole('row').filter({hasText:reference}).getByRole('cell').last()).toHaveText('$0.00');
  await page.screenshot({path:'evidence/12_end_to_end_testing/order-to-cash.png',animations:'disabled'});
});
