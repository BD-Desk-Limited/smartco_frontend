'use client';
// @search raw materials, ingredients, pack sizes
// @search-title My materials
import ViewMaterialPage from '@/components/account/admin/material-management/ViewMaterialsPage';

// a manager's view of the materials (pack sizes for their branches; no editing)
const Page = () => (
  <div className="h-full">
    <ViewMaterialPage />
  </div>
);

export default Page;
