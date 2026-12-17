import type { Metadata } from 'next';
import './styles.css';
export const metadata: Metadata={title:'EnterpriseX ERP',description:'Finance, procurement, inventory and sales workspace'};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
