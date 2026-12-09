import React from 'react';
import SectionMenu from '../../shell/SectionMenu';
import { useAccountArea } from '@/utilities/accountArea';

const BASE = '/pages/account/admin/product-management';
const submenus = [
  { name: 'View All Products', link: '/' },
  { name: 'Create New Product', link: '/create-new-product', adminOnly: true },
];

// managers (their area) only view products: no "Create New Product"
const ProductManagementSidebar = ({ selectedSubMenu, isOpen, setIsOpen }) => {
  const { menus } = useAccountArea();
  return (
  <SectionMenu
    items={menus(
      submenus.map((s) => ({ ...s, href: `${BASE}${s.link}` }))
    ).map((s) => ({ key: s.name, label: s.name, href: s.href }))}
    activeKey={selectedSubMenu?.name}
    isOpen={isOpen}
    setIsOpen={setIsOpen}
    title="Products"
  />
  );
};

export default ProductManagementSidebar;
