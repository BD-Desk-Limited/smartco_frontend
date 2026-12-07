'use client';
import React, { useMemo, useState } from 'react';
import { FaTrashAlt } from 'react-icons/fa';
import { useAuth } from '@/contexts/authContext';
import WasteEntryForm from '@/components/account/common/waste/WasteEntryForm';
import WasteEntryList from '@/components/account/common/waste/WasteEntryList';
import { MANAGER_BASE_PATH } from '../shell/MANAGER_MENU';

/*
  Manager > Waste: record stock lost outside production at your branches (approved at once), and
  approve or reject what sales point staff recorded. The Waste and Losses report has the totals.
*/
const ManagerWaste = () => {
  const { user } = useAuth();
  const branches = useMemo(
    () =>
      (user?.branchDetails || []).map((b) => ({
        _id: String(b._id),
        name: b.name,
      })),
    [user]
  );
  const [version, setVersion] = useState(0);

  if (!branches.length) {
    return (
      <p className="p-6 text-sm text-text-gray">
        You are not assigned to a branch yet, so you cannot record waste.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-3 md:p-6 max-w-4xl w-full mx-auto text-text-black">
      <div>
        <h1 className="text-xl font-semibold flex items-center gap-2">
          <FaTrashAlt className="text-error" /> Waste
        </h1>
        <p className="text-sm text-text-gray">
          Record stock that was lost: expired, spoiled, damaged, or missing. It
          is taken off the stock at once. What your staff record waits here for
          your approval. Waste while making something is recorded on the
          conversion instead.
        </p>
      </div>
      <section className="bg-white rounded-xl p-4 md:p-5 shadow-sm">
        <WasteEntryForm
          branches={branches}
          onRecorded={() => setVersion((v) => v + 1)}
        />
      </section>
      <section className="bg-white rounded-xl p-4 md:p-5 shadow-sm flex flex-col gap-2">
        <h2 className="text-sm font-semibold">Latest waste</h2>
        <WasteEntryList
          byDay
          version={version}
          detailLink={(w) =>
            `${MANAGER_BASE_PATH}/reports/inventory?waste=${w._id}`
          }
        />
      </section>
    </div>
  );
};

export default ManagerWaste;
