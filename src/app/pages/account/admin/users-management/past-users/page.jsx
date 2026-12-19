'use client';
// @search-title Past users
// @search deleted users, archived users, restore user, old accounts
import UsersSectionPage from '@/components/account/admin/users-management/UsersSectionPage';
import PastUsers from '@/components/account/admin/users-management/components/past-users/PastUsers';

const page = () => (
  <UsersSectionPage title="Past users" menuName="Past Users">
    <PastUsers />
  </UsersSectionPage>
);

export default page;
