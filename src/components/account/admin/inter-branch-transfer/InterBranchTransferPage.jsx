import React, { Suspense } from 'react';
import { useAreaAccess } from '@/utilities/accountArea';
import Spinner from '@/components/account/common/Spinner';
import StockTransfers from './components/StockTransfers';

const InterBranchTransferPage = () => {
  const pageDescription = ' ';

  // Check if the user has access to this page
  const accessCheckFailed = useAreaAccess('Inter_Branch_Transfers'); // admins: this access; managers: the manager role

  if (accessCheckFailed) {
    return accessCheckFailed;
  }

  return (
    <div className="flex flex-row gap-0 bg-background-1 h-full">
      <div className="w-full h-full overflow-y-auto ">
        {/* StockTransfers reads ?id= (useSearchParams) */}
        <Suspense fallback={<Spinner />}>
          <StockTransfers pageDescription={pageDescription} />
        </Suspense>
      </div>
    </div>
  );
};

export default InterBranchTransferPage;
