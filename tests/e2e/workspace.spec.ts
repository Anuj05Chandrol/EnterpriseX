import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('sign in, browse connected ERP modules, create and find a vendor',async({page})=>{
  await page.goto('/');
  await page.getByLabel('Email').fill('admin@example.test');
  await page.getByLabel('Password').fill(process.env.SEED_PASSWORD!);
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.getByRole('heading',{name:'Overview'})).toBeVisible();
  await expect(page.getByText('Revenue',{exact:true})).toBeVisible();
  await page.screenshot({path:'evidence/01_frontend_architecture/overview-desktop.png',animations:'disabled'});
  for(const name of ['Procurement','Sales orders','Inventory','Vendors','Chart of accounts']) {
    await page.getByRole('navigation').getByRole('button',{name,exact:true}).click();
    await expect(page.getByRole('heading',{name,exact:true})).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();
    await page.screenshot({path:'evidence/01_frontend_architecture/'+name.toLowerCase().replaceAll(' ','-')+'.png',animations:'disabled'});
  }
  await page.getByRole('navigation').getByRole('button',{name:'Analytics',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Finance report'})).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await page.screenshot({path:'evidence/06_fastapi_business_reporting/analytics.png',animations:'disabled'});
  await page.getByRole('navigation').getByRole('button',{name:'Vendors',exact:true}).click();
  await page.getByRole('button',{name:'Add partner'}).click();
  const name='Browser vendor '+randomUUID();
  await page.getByLabel('Name',{exact:true}).fill(name);
  await page.getByLabel('Email',{exact:true}).fill('playwright@example.test');
  await page.getByRole('button',{name:'Save',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Saved');
  await expect(page.getByText(name,{exact:true})).toBeVisible();
});

test('mobile sales role sees scoped menu',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByLabel('Email').fill('sales@example.test');
  await page.getByLabel('Password').fill(process.env.SEED_PASSWORD!);
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.getByRole('heading',{name:'Overview'})).toBeVisible();
  await page.getByRole('button',{name:'Toggle navigation'}).click();
  await expect(page.getByRole('button',{name:'Sales orders'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Chart of accounts'})).toHaveCount(0);
  await page.screenshot({path:'evidence/01_frontend_architecture/sales-mobile.png',animations:'disabled'});
});
