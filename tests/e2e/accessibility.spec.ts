import AxeBuilder from '@axe-core/playwright';
import { test,expect } from '@playwright/test';
import { mkdir,writeFile } from 'node:fs/promises';

test('login and ERP overview pass automated WCAG A and AA checks',async({page})=>{
  const folder='evidence/01_frontend_architecture/test-results';
  await mkdir(folder,{recursive:true});
  await page.goto('/');
  const scan=()=>new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  const login=await scan();
  await page.screenshot({path:'evidence/01_frontend_architecture/login.png'});
  await page.getByLabel('Email').fill('finance@example.test');
  await page.getByLabel('Password').fill(process.env.SEED_PASSWORD!);
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.getByText('Revenue',{exact:true})).toBeVisible();
  const overview=await scan();
  await writeFile(folder+'/axe.json',JSON.stringify([login,overview].map(result=>({
    url:result.url,timestamp:result.timestamp,passedRules:result.passes.length,violations:result.violations
  })),null,2));
  expect(login.violations.map(item=>item.id)).toEqual([]);
  expect(overview.violations.map(item=>item.id)).toEqual([]);
});
