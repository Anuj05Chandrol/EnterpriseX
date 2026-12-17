import { test, expect } from '@playwright/test';

test('Express and FastAPI Swagger pages render the live contracts',async({page})=>{
  await page.goto('http://127.0.0.1:4000/api/docs/');
  await expect(page.getByRole('heading',{name:/EnterpriseX ERP/})).toBeVisible();
  await page.screenshot({path:'evidence/13_api_documentation/express-swagger.png'});
  await page.goto('http://127.0.0.1:8000/docs');
  await expect(page.getByRole('heading',{name:/EnterpriseX Finance/})).toBeVisible();
  await page.screenshot({path:'evidence/13_api_documentation/fastapi-swagger.png'});
});
