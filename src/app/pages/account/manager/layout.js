'use client';

import ManagerShell from '@/components/account/manager/shell/ManagerShell';
import { DraftsProvider } from '@/contexts/draftsContext';

export default function ManagerLayout({ children }) {
  return (
    <DraftsProvider>
      <ManagerShell>{children}</ManagerShell>
    </DraftsProvider>
  );
}
