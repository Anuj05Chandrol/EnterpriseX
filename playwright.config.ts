import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'tests/e2e', workers:1, outputDir:'evidence/12_end_to_end_testing/artifacts',
  use:{baseURL:'http://127.0.0.1:3000',screenshot:'only-on-failure'}
});
