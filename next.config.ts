import type { NextConfig } from 'next';
const upstream=process.env.ERP_API_URL ?? 'http://127.0.0.1:4000';
const config: NextConfig = {
  agentRules:false,
  devIndicators:false,
  async rewrites() {return [{source:'/erp-api/:path*',destination:upstream+'/api/v1/:path*'}];}
};
export default config;
