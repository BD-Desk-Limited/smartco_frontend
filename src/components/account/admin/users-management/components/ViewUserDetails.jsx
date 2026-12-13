import React from 'react';
import { useRouter } from 'next/navigation';
import UsersManagementSidebar from './UsersManagementSidebar';
import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import PageDescription from '@/components/account/common/PageDescription';
import Button from '@/components/account/common/Button';
import Image from 'next/image';
import { useAuth } from '@/contexts/authContext';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { getUserById } from '@/services/usersServices';
import RoleChangeModal from './role-changes/RoleChangeModal';
import RoleChanges from './role-changes/RoleChanges';
import ResetSignInModal from './ResetSignInModal';

const ViewUserDetails = ({ pageDescription, userData, setUserData }) => {
  const selectedSubMenu = {
    name: 'View All Users',
    link: '/',
  };
  const [openSidebar, setOpenSidebar] = React.useState(false);
  const Router = useRouter();
  const { user } = useAuth();
  const isSuperAdmin = user?.superAdmin;
  // a promotion or demotion: asked here, signed by a second admin (or the super admin alone)
  const [changingRole, setChangingRole] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);
  const [roleMessage, setRoleMessage] = React.useState('');
  const [rolesKey, setRolesKey] = React.useState(0);
  const gone = userData?.is_deleted || userData?.archivedAt;
  const canChangeRole =
    userData?._id &&
    !gone &&
    !userData?.superAdmin &&
    String(userData._id) !== String(user?._id) &&
    ['seller', 'manager', 'admin'].includes(userData?.role);
  const reloadUser = async () => {
    const r = await getUserById(userData._id);
    if (r.data) setUserData?.(r.data);
  };

  const accessLevels =
    (userData?.accessLevel &&
      userData.accessLevel.map((access) => ({
        accessName:
          access.accessName.split('_')[0] +
          ' ' +
          access.accessName.split('_')[1],
        accessGranted: access.accessGranted,
        allowedGrantOthers: access.allowedGrantOthers,
        lastModified: new Date(access.lastModified),
        grantedBy: access.grantedBy?.fullName,
        modifiedBy: access.modifiedBy?.fullName,
      }))) ||
    [];

  return (
    <div className="max-h-full ">
      <div className="w-full h-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title={'View User Details'} />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full">
        <div className="min-w-fit">
          <UsersManagementSidebar
            selectedSubMenu={selectedSubMenu}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col h-full w-full">
          {gone && (
            <p className="mx-2 md:mx-10 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {userData?.archivedAt
                ? `Archived on ${new Date(userData.archivedAt).toLocaleDateString()}: their email (${userData?.archived?.email || '-'}) was given to a new user. This account is kept only so their past activity shows under their name.`
                : 'This user was deleted. Create a user with the same email or staff ID to bring them back.'}
            </p>
          )}
          <div className="p-2 md:p-5 md:mx-5 rounded-md h-full w-full flex flex-col lg:flex-row gap-5 pb-6">
            <div className="flex flex-col gap-5 lg:min-h-[60vh] lg:min-w-[27%]">
              <div className="bg-white shadow-md rounded-lg p-2 relative">
                <Image
                  src={userData?.profilePictureUrl || '/assets/anonymous.png'}
                  alt={'user'}
                  width={150}
                  height={150}
                  className="rounded-full object-cover"
                  style={{ width: 150, height: 150 }}
                />
                <ul className="flex flex-col px-5 gap-2 text-text-gray">
                  <li className="text-lg font-semibold">
                    {userData?.fullName}
                  </li>
                  <li className="">{userData?.staffId}</li>
                  <li className="">{userData?.email}</li>
                  <li className="">{userData?.phoneNumber}</li>
                  {userData?.team && (
                    <li className="">
                      <strong>Team/Department:</strong>
                      {userData?.team?.name}
                    </li>
                  )}
                </ul>
                <p
                  className={`absolute top-1 right-1 px-2 shadow-black shadow-sm text-white italic rounded-full ${
                    userData.role === 'admin'
                      ? 'bg-error'
                      : userData?.role === 'manager'
                        ? 'bg-brand-blue'
                        : 'bg-brand-gray'
                  }`}
                >
                  {userData?.role}
                </p>
              </div>
              <div className="bg-white shadow-md rounded-lg p-2">
                <div className="text-text-gray text-sm italic px-5 flex flex-col gap-2">
                  <p>
                    <strong>Account Status: </strong>
                    {/* the user record stores it as is_active (true unless deactivated) */}
                    {userData?.is_active === false ? 'Inactive' : 'Active'}
                  </p>
                  <p>
                    <strong>Last Login: </strong>
                    {userData?.lastLoggedIn
                      ? new Date(userData?.lastLogin).toLocaleString()
                      : 'N/A'}
                  </p>
                  <p>
                    <strong>Account Created: </strong>
                    {userData?.createdAt
                      ? new Date(userData?.createdAt).toLocaleString()
                      : 'N/A'}
                  </p>
                  <p>
                    <strong>Last updated: </strong>
                    {userData?.updatedAt
                      ? new Date(userData?.updatedAt).toLocaleString()
                      : 'N/A'}
                  </p>
                  <p>
                    <strong>Last Updated By: </strong>
                    {userData?.updatedBy?.fullName || 'N/A'}
                  </p>
                </div>
              </div>
            </div>

            {/* Only super admin can view permissions here, because they belong to all teams. All other admin can view permission of their team members in the my team section */}
            {userData?.role === 'admin' && isSuperAdmin === true && (
              <div className="w-full min-w-0 lg:min-h-full text-text-gray lg:mr-5 flex flex-col gap-0 rounded-lg">
                <h3 className="w-fit bg-white p-2 rounded-t-lg border border-inherit font-semibold">
                  User permissions
                </h3>
                <div className="bg-white w-full lg:min-h-[90%] lg:max-h-[90%] overflow-y-auto shadow-lg border rounded-b-lg rounded-tr-lg border-inherit p-2">
                  <h3 className="mb-3">
                    View access permissions granted to this user
                  </h3>
                  {userData?.accessLevel?.length ? (
                    <ResponsiveTable
                      align="left"
                      dense
                      maxHeightClass=""
                      rows={accessLevels || []}
                      getRowKey={(_, i) => i}
                      columns={[
                        {
                          key: 'name',
                          header: 'Access Type',
                          mobile: 'title',
                          cell: (a) => a.accessName,
                        },
                        {
                          key: 'granted',
                          header: 'Access Granted',
                          mobile: 'badge',
                          cell: (a) => (a.accessGranted ? 'Yes' : 'No'),
                          cellClass: (a) =>
                            a.accessGranted ? 'text-success' : 'text-error',
                        },
                        {
                          key: 'grantOthers',
                          header: 'Allowed to Grant Others',
                          mobileLabel: 'Can grant others',
                          cell: (a) => (a.allowedGrantOthers ? 'Yes' : 'No'),
                        },
                        {
                          key: 'grantedBy',
                          header: 'Granted By',
                          cell: (a) => a.grantedBy,
                        },
                        {
                          key: 'updated',
                          header: 'Last Updated',
                          cell: (a) => a.lastModified.toLocaleString(),
                        },
                        {
                          key: 'updatedBy',
                          header: 'Updated By',
                          cell: (a) => a.modifiedBy,
                        },
                      ]}
                    />
                  ) : (
                    <div className="flex flex-col gap-2 items-center justify-center py-20 text-error font-semibold">
                      <span className="text-center">
                        No access permissions granted to this user
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
            {userData?.role !== 'admin' && (
              <div className="shadow-lg w-full rounded-lg bg-text-white lg:mr-5 p-3 md:p-5">
                {userData?.branch?.length > 0 ? (
                  <div className="h-full flex flex-col justify-between">
                    <h3 className="mb-3 font-semibold text-text-gray">
                      Branches User is associated with
                    </h3>
                    <ul className="flex flex-col gap-2 lg:h-[90%] overflow-y-auto">
                      {userData?.branch?.map((branch, index) => (
                        <li
                          key={index}
                          className="flex flex-row gap-2 items-center border-b border-gray-border p-2 hover:bg-background-1"
                        >
                          <Image
                            src={branch?.branchLogo || '/assets/branch.png'}
                            alt={'user'}
                            width={30}
                            height={30}
                            className=""
                          />
                          <div className="flex flex-col gap-1">
                            <span className="text-base font-semibold text-brand-blue hover:underline cursor-pointer">
                              <a
                                href={`/pages/account/admin/branch-management/view-branch-details?id=${branch._id}`}
                              >
                                {branch?.name}
                              </a>
                            </span>
                            <span className="text-sm text-text-gray">
                              {branch?.address}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <p className="text-text-gray text-sm italic px-5 flex flex-col gap-2">
                      <span className="text-sm text-text-gray">
                        Total Branches: {userData?.branch?.length}
                      </span>
                    </p>
                  </div>
                ) : (
                  <div>
                    <h3 className="mb-3 font-semibold text-brand-blue">
                      Branches User is associated with
                    </h3>
                    <p className="text-text-gray text-lg text-center p-10">
                      This user has not been assigned to any branch yet.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-row justify-center items-center gap-5 mx-5 my-2 w-full">
            <Button
              text={'Update User'}
              onClick={() => {
                Router.push(
                  `/pages/account/admin/users-management/edit-user?id=${userData._id}`
                );
              }}
            />
            {/* cashiers only: managers and admins use Forgot password */}
            {canChangeRole && userData?.role === 'seller' && (
              <Button
                text={'Reset PIN'}
                onClick={() => setResetting(true)}
                buttonStyle={`bg-brand-gray px-5 text-brand-blue hover:bg-gray-shadow7`}
              />
            )}
            {canChangeRole && (
              <Button
                text={'Change role'}
                onClick={() => setChangingRole(true)}
                buttonStyle={`bg-brand-green hover:bg-green-shadow1 px-5`}
              />
            )}
            <Button
              text={'Exit'}
              onClick={() => {
                Router.push('/pages/account/admin/users-management');
              }}
              buttonStyle={`bg-brand-gray px-5 text-brand-blue hover:bg-gray-shadow7`}
            />
          </div>
          {roleMessage && (
            <p className="mx-5 my-2 text-center text-sm text-brand-green">
              {roleMessage}
            </p>
          )}
          {userData?._id && (
            <section className="bg-white rounded-lg shadow-md mx-2 md:mx-5 my-3 p-3 md:p-5 flex flex-col gap-2">
              <h3 className="font-semibold text-text-gray">Role changes</h3>
              <RoleChanges
                userId={userData._id}
                reloadKey={rolesKey}
                onChanged={reloadUser}
              />
            </section>
          )}
          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>
      {resetting && (
        <ResetSignInModal user={userData} onClose={() => setResetting(false)} />
      )}
      {changingRole && (
        <RoleChangeModal
          user={userData}
          isSuperAdmin={isSuperAdmin}
          onClose={() => setChangingRole(false)}
          onDone={(message) => {
            setChangingRole(false);
            setRoleMessage(message || 'Done.');
            setRolesKey((k) => k + 1);
            reloadUser();
          }}
        />
      )}
    </div>
  );
};

export default ViewUserDetails;
