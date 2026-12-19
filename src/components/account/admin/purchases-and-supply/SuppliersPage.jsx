import React from 'react';
import Suppliers from './components/suppliers/Suppliers';
import { PageAccessRequirement } from '../../common/PageAccessRequirement';

const SuppliersPage = () => {
  const pageDescription =
    'Manage suppliers by adding new suppliers, editing existing supplier information, and viewing supplier details. Suppliers are entities that provide goods or services to your organization. This section allows you to maintain an up-to-date list of suppliers, ensuring that you have accurate contact information and relevant details for each supplier.';

  const accessCheckFailed = PageAccessRequirement(
    'admin',
    'Purchases_And_Supply'
  );
  if (accessCheckFailed) return accessCheckFailed;

  return (
    <div className="flex flex-row gap-0 bg-background-1 relative">
      <div className="w-full">
        <Suppliers pageDescription={pageDescription} />
      </div>
    </div>
  );
};

export default SuppliersPage;
