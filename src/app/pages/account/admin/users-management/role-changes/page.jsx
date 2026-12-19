'use client';
// @search-title Role changes
// @search role change, promotion, promote, demotion, demote, change role, sign
import UsersSectionPage from '@/components/account/admin/users-management/UsersSectionPage';
import RoleChanges from '@/components/account/admin/users-management/components/role-changes/RoleChanges';

const page = () => (
  <UsersSectionPage
    title="Role changes"
    menuName="Role Changes"
    pageDescription="Promotions and demotions. An admin asks for one from the user's page and signs it; a second admin with the Users permission signs it here, and only then does it change. The super admin's signature alone is enough. Every change is in the Permissions activity log with who signed it."
  >
    <RoleChanges />
  </UsersSectionPage>
);

export default page;
