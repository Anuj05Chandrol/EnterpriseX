import { z } from 'zod';
import { schemas } from './workflow';

const authorization=[{bearer:[]}];
const response={description:'Operation succeeded'};
const errors={'400':{description:'Invalid input'},'401':{description:'Authentication required'},'403':{description:'Permission denied'},'404':{description:'Resource unavailable'},'409':{description:'Business rule conflict'}};
const body=(schema: object)=>({required:true,content:{'application/json':{schema}}});
export const openapi={
  openapi:'3.1.0',info:{title:'EnterpriseX ERP',version:'1.0.0'},
  servers:[{url:'/api/v1'}],
  components:{securitySchemes:{bearer:{type:'http',scheme:'bearer',bearerFormat:'JWT'}}},
  paths:{
    '/auth/login':{post:{summary:'Start a local session',requestBody:body(z.toJSONSchema(z.object({email:z.email(),password:z.string()}))),responses:{200:response,...errors}}},
    '/auth/refresh':{post:{summary:'Rotate a refresh token',requestBody:body(z.toJSONSchema(z.object({refreshToken:z.string()}))),responses:{200:response,...errors}}},
    '/auth/logout':{post:{summary:'Revoke the session',security:authorization,responses:{204:response,...errors}}},
    '/dashboard':{get:{summary:'Read ERP dashboard totals',security:authorization,responses:{200:response,...errors}}},
    '/integrations/accounting':{post:{summary:'Import balanced account,debit,credit CSV',security:authorization,requestBody:body(z.toJSONSchema(z.object({reference:z.number().int(),csv:z.string()}))),responses:{200:response,...errors}}},
    '/integrations/documents':{post:{summary:'Upload a vendor PDF',security:authorization,requestBody:body(z.toJSONSchema(z.object({partner:z.number().int(),name:z.string(),content:z.string()}))),responses:{200:response,...errors}}},
    '/integrations/documents/{id}':{get:{summary:'Download a vendor PDF',security:authorization,parameters:[{name:'id',in:'path',required:true,schema:{type:'integer'}}],responses:{200:response,...errors}}},
    '/integrations/vendor/{id}':{get:{summary:'Read mock vendor details',security:authorization,parameters:[{name:'id',in:'path',required:true,schema:{type:'integer'}}],responses:{200:response,...errors}}},
    '/integrations/jobs/{id}':{get:{summary:'Read scoped notification job status',security:authorization,parameters:[{name:'id',in:'path',required:true,schema:{type:'integer'}}],responses:{200:response,...errors}}},
    '/integrations/jobs/{id}/retry':{post:{summary:'Retry a failed notification job',security:authorization,parameters:[{name:'id',in:'path',required:true,schema:{type:'integer'}}],responses:{200:response,...errors}}},
    '/reports/{domain}':{get:{summary:'Read scoped FastAPI analytics',security:authorization,parameters:[
      {name:'domain',in:'path',required:true,schema:{enum:['finance','inventory','procurement','sales','consolidated']}},
      ...['start','end'].map(name=>({name,in:'query',required:true,schema:{type:'string',format:'date'}})),
      {name:'format',in:'query',schema:{enum:['json','csv']}}
    ],responses:{200:response,...errors}}},
    '/records/{module}':{get:{summary:'Read paginated module records',security:authorization,parameters:[
      {name:'module',in:'path',required:true,schema:{type:'string'}},
      ...['limit','offset'].map(name=>({name,in:'query',schema:{type:'integer'}}))
    ],responses:{200:response,...errors}}},
    ...Object.fromEntries(Object.entries(schemas).map(([name,schema])=>['/commands/'+name,{post:{
      summary:'Execute '+name,security:authorization,
      parameters:[{name:'Idempotency-Key',in:'header',required:true,schema:{type:'string'}}],
      requestBody:body(z.toJSONSchema(schema,{unrepresentable:'any'})),responses:{200:response,...errors}
    }}]))
  }
};
