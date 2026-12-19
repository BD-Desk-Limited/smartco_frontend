'use client';
import React from 'react';
import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import PageDescription from '@/components/account/common/PageDescription';
import { PageAccessRequirement } from '../../common/PageAccessRequirement';
import UsersManagementSidebar from './components/UsersManagementSidebar';

// the frame of a Users page: header, the Users menu (menuName is the item shown as open), content
const UsersSectionPage = ({ title, menuName, pageDescription, children }) => {
  const [openSidebar, setOpenSidebar] = React.useState(false);
  const accessCheckFailed = PageAccessRequirement('admin', 'Users_Management');
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <div className="bg-background-1 h-full w-full overflow-y-auto">
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title={title} />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full">
        <div className="min-w-fit">
          <UsersManagementSidebar
            selectedSubMenu={{ name: menuName }}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col h-full w-full min-w-0">
          <div className="bg-white p-3 md:p-5 mx-2 md:mx-5 mt-2 mb-6 rounded-md flex flex-col gap-4">
            {children}
          </div>
          {pageDescription && (
            <PageDescription pageDescription={pageDescription} />
          )}
        </div>
      </div>
    </div>
  );
};

export default UsersSectionPage;
