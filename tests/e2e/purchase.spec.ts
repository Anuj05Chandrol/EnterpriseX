import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('purchase-to-pay browser workflow persists stock, invoice and payment',async({page})=>{
  test.setTimeout(60000);
  const unique=randomUUID().slice(0,8);
  await page.goto('/');
  await page.getByLabel('Email').fill('admin@example.test');
  await page.getByLabel('Password').fill(process.env.SEED_PASSWORD!);
  await page.getByRole('button',{name:'Sign in'}).click();
  const nav=(name:string)=>page.getByRole('navigation').getByRole('button',{name,exact:true}).click();
  async function command(name:string, fields:Record<string,string>) {
    await page.getByRole('button',{name,exact:true}).click();
    const dialog=page.getByRole('dialog');
    for(const [label,value] of Object.entries(fields)) await dialog.getByLabel(label,{exact:true}).fill(value);
    await dialog.getByRole('button',{name:'Save',exact:true}).click();
    await expect(dialog).toHaveCount(0);
    const status=page.getByRole('status').filter({hasText:'Saved'});
    await expect(status).toBeVisible();
    return (await status.textContent())!.match(/Saved (\d+)/)?.[1] ?? '';
  }
  await nav('Inventory');
  const product=await command('Add product',{Sku:'BROWSER-'+unique,Name:'Browser fixture '+unique,Category:'Synthetic',Unit:'each',Reorder:'1'});
  await nav('Vendors');
  const vendor=await command('Add partner',{Name:'Workflow supplier '+unique,Email:'supplier@example.test'});
  await nav('Procurement');
  const order=await command('Create order',{Partner:vendor,Product:product,Quantity:'4','Unit Price (cents)':'1500'});
  await command('Submit for approval',{Order:order});
  await command('Record approval',{Order:order,Comment:'Browser workflow'});
  await command('Release order',{Order:order});
  await command('Record receipt or dispatch',{Order:order,Product:product,Quantity:'2'});
  await page.screenshot({path:'evidence/07_cross_module_workflow/partial-receipt.png',animations:'disabled'});
  await command('Record receipt or dispatch',{Order:order,Product:product,Quantity:'2'});
  const invoice=await command('Post invoice',{Order:order,Reference:'BROWSER-'+unique,'Due Date':'2099-12-31','Tax Bps (basis points)':'0',Product:product,Quantity:'4'});
  await nav('Invoices');
  await expect(page.getByText('BROWSER-'+unique,{exact:true})).toBeVisible();
  await command('Record simulated payment',{Invoice:invoice,Reference:'PAID-'+unique,'Amount (cents)':'6000'});
  const row=page.getByRole('row').filter({hasText:'BROWSER-'+unique});
  await expect(row.getByRole('cell').last()).toHaveText('$0.00');
  await page.screenshot({path:'evidence/07_cross_module_workflow/paid-invoice.png',animations:'disabled'});
});
