import React from 'react';
import SectionMenu from '../../shell/SectionMenu';
import { useAccountArea } from '@/utilities/accountArea';

const BASE = '/pages/account/admin/manage-materials';
// managers only view materials (and their pack sizes)
const submenus = [
  { name: 'Create Raw Material', link: '/create-material', adminOnly: true },
  { name: 'Create Prepared Material', link: '/create-grouped-material', adminOnly: true },
  { name: 'View Raw Materials', link: '/view-materials' },
  { name: 'View Prepared Materials', link: '/view-grouped-materials' },
];

const MaterialSidebar = ({ selectedSubMenu, isOpen, setIsOpen }) => {
  const { menus } = useAccountArea();
  return (
    <SectionMenu
      items={menus(submenus.map((s) => ({ ...s, href: `${BASE}${s.link}` }))).map((s) => ({
        key: s.name,
        label: s.name,
        href: s.href,
      }))}
      activeKey={selectedSubMenu?.name}
      isOpen={isOpen}
      setIsOpen={setIsOpen}
      title="Materials"
    />
  );
};

export default MaterialSidebar;
