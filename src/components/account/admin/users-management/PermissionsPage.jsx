import React from 'react';
import { PageAccessRequirement } from '../../common/PageAccessRequirement';
import PermissionsOverview from './components/permissions/PermissionsOverview';

const PermissionsPage = () => {
  const pageDescription =
    'See every admin and what they are allowed to do, in one table. A tick means they have the permission. A star means they can also give it to other admins. Click a box to change it. When you take a permission from someone, the people they gave it to keep it until you decide: keep it (you become the one who gave it) or take it away. The Activity tab lists every change: who changed what, and when.';

  const accessCheckFailed = PageAccessRequirement('admin', 'Users_Management');
  if (accessCheckFailed) return accessCheckFailed;

  return (
    <div className="bg-background-1 h-full w-full overflow-y-auto">
      <PermissionsOverview pageDescription={pageDescription} />
    </div>
  );
};

export default PermissionsPage;
