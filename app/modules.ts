import { Activity, Archive, BadgeCheck, BookOpen, Boxes, Building2, ClipboardList, CreditCard, FileText, History, LayoutDashboard, Package, Settings, ShoppingCart, Users, Calendar, List } from 'lucide-react';
const all=['procurement','warehouse','sales','finance','manager'];
export const pages=[
  {key:'dashboard',title:'Overview',icon:LayoutDashboard,roles:all,actions:[]},
  {key:'procurement',title:'Procurement',icon:ClipboardList,roles:['procurement','warehouse','finance','manager'],actions:['order','submit','approve','release','fulfill','invoice']},
  {key:'sales',title:'Sales orders',icon:ShoppingCart,roles:['sales','warehouse','finance','manager'],actions:['order','submit','approve','release','fulfill','invoice']},
  {key:'products',title:'Inventory',icon:Boxes,roles:['warehouse','sales','procurement','manager'],actions:['product','adjust','transfer']},
  {key:'movements',title:'Stock movements',icon:Package,roles:['warehouse','finance','manager'],actions:[]},
  {key:'stockEvents',title:'Stock adjustments',icon:Package,roles:['warehouse','finance','manager'],actions:['adjust','transfer']},
  {key:'warehouses',title:'Warehouse directory',icon:Building2,roles:[],actions:[]},
  {key:'vendors',title:'Vendors',icon:Building2,roles:['procurement','finance','manager'],actions:['partner','partnerStatus']},
  {key:'customers',title:'Customers',icon:Users,roles:['sales','finance','manager'],actions:['partner','partnerStatus']},
  {key:'approvals',title:'Approvals',icon:BadgeCheck,roles:['finance','manager'],actions:['approve']},
  {key:'invoices',title:'Invoices',icon:FileText,roles:['finance','manager'],actions:['invoice','pay','credit']},
  {key:'credits',title:'Credit notes',icon:FileText,roles:['finance','manager'],actions:['credit']},
  {key:'payments',title:'Payments',icon:CreditCard,roles:['finance','manager'],actions:['pay']},
  {key:'ledger',title:'General ledger',icon:BookOpen,roles:['finance','manager'],actions:['journal','reverse']},
  {key:'trialBalance',title:'Trial balance',icon:List,roles:['finance','manager'],actions:[]},
  {key:'profitLoss',title:'Profit and loss',icon:Activity,roles:['finance','manager'],actions:[]},
  {key:'balanceSheet',title:'Balance sheet',icon:BookOpen,roles:['finance','manager'],actions:[]},
  {key:'cashFlow',title:'Cash flow',icon:CreditCard,roles:['finance','manager'],actions:[]},
  {key:'accounts',title:'Chart of accounts',icon:Archive,roles:['finance','manager'],actions:[]},
  {key:'periods',title:'Financial periods',icon:Calendar,roles:['finance','manager'],actions:['close']},
  {key:'reports',title:'Analytics',icon:Activity,roles:['finance','manager'],actions:[]},
  {key:'audit',title:'Audit trail',icon:History,roles:[],actions:[]},
  {key:'access',title:'Access directory',icon:Settings,roles:[],actions:['access']},
  {key:'policy',title:'Approval policy',icon:Settings,roles:[],actions:['policy']},
  {key:'incidents',title:'Incident diagnostics',icon:Activity,roles:['finance'],actions:['diagnose']}
];
export const commandLabels:Record<string,string>={
  order:'Create order',submit:'Submit for approval',approve:'Record approval',release:'Release order',
  fulfill:'Record receipt or dispatch',invoice:'Post invoice',pay:'Record simulated payment',partner:'Add partner',
  product:'Add product',close:'Close period',journal:'Post manual journal',reverse:'Reverse manual journal',
  diagnose:'Run diagnostics',policy:'Set approval threshold',access:'Update user access',
  adjust:'Adjust stock',transfer:'Transfer stock',credit:'Post credit note',partnerStatus:'Update partner status'
};
export const commands:Record<string,string[]>={
  order:['partner#','lines'],submit:['order#'],approve:['order#','decision:approved,rejected','comment'],
  release:['order#'],fulfill:['order#','lines'],invoice:['order#','reference','dueDate@','taxBps#','lines'],
  pay:['invoice#','reference','amount#'],partner:['name','email','address','taxId'],
  product:['sku','name','category','unit','reorder#'],close:['period#'],journal:['reference#','lines'],reverse:['journal#'],
  diagnose:[],policy:['threshold#'],access:['user#','approvalLimit#','active:true,false'],
  adjust:['product#','quantity#','unitPrice#','reason'],transfer:['product#','destination#','quantity#','reason'],
  credit:['invoice#','reference','subtotal#','reason'],partnerStatus:['partner#','active:true,false']
};
export const commandRoles:Record<string,string[]>={
  order:['procurement','sales'],submit:['procurement','sales'],approve:['manager','finance'],release:['procurement','sales'],
  fulfill:['warehouse'],invoice:['finance'],pay:['finance'],partner:['procurement','sales'],product:['warehouse'],
  close:['finance'],journal:['finance'],reverse:['finance'],diagnose:['finance'],policy:[],access:[],
  adjust:['warehouse'],transfer:[],credit:['finance'],partnerStatus:['procurement','sales']
};
