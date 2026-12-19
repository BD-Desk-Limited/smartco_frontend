import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import React from 'react';
import UsersManagementSidebar from '../UsersManagementSidebar';
import PageDescription from '@/components/account/common/PageDescription';
import CreateUserForm from './CreateUserForm';
import { motion } from 'framer-motion';
import UserBranchManagement from '../EditUserDetails/UserBranchManagement';
import Button from '@/components/account/common/Button';
import WarningModal from '@/components/account/common/WarningModal';
import {
  verifyEmail,
  verifyInputText,
  verifyPhoneNumber,
} from '@/utilities/verifyInput';
import ErrorInterface from '@/components/account/common/errorInterface';
import { createUserService } from '@/services/usersServices';
import SuccessModal from '@/components/account/common/SuccessModal';
import SelectUserTeam from './SelectUserTeam';
import BulkUserUploadModal from '../create-bulk-user/BulkUserUploadModal';
import PastUserFound from './PastUserFound';

const CreateUser = ({ pageDescription }) => {
  const selectedSubMenu = {
    name: 'Users Management',
    icon: '/assets/user.png',
    iconActive: '/assets/user_active.png',
    link: '/users-management',
    title: 'Users Management',
  };
  const [openSidebar, setOpenSidebar] = React.useState(false);
  const [formData, setFormData] = React.useState({
    staffId: '',
    fullName: '',
    email: '',
    phoneNumber: '',
    role: '',
    team: '',
    branch: [],
  });
  const [error, setError] = React.useState(null);
  const [success, setSuccess] = React.useState(false);
  // a deleted user once had this email or staff ID: their old accounts, to restore or archive
  const [pastMatches, setPastMatches] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [openConfirmationModal, setopenConfirmationModal] =
    React.useState(false);
  const [openbulkUserUploadModal, setOpenbulkUserUploadModal] =
    React.useState(false);
  const roles = [
    { name: 'seller', label: 'Staff', style: `bg-brand-blue` },
    { name: 'manager', style: `bg-brand-green` },
    { name: 'admin', style: `bg-error` },
  ];

  const handleopenConfirmationModal = () => {
    setError(null);

    // Validate form fields
    let inputValidationErrors = [];

    // validate staff ID
    const validateStaffId = verifyInputText(formData.staffId);
    if (
      !formData.staffId ||
      formData.staffId.length < 3 ||
      !validateStaffId.passed
    ) {
      inputValidationErrors.push(
        'Please enter a valid staff ID with at least 3 alpha-numeric characters only.'
      );
    }

    // validate role
    if (!formData.role || formData.role.length === 0) {
      inputValidationErrors.push('Please select a valid role for the user.');
    }

    // validate email
    const validateEmail = verifyEmail(formData?.email);
    if (!validateEmail.passed) {
      inputValidationErrors.push(
        validateEmail.message + ' Please enter a valid email address.'
      );
    }

    // validate phone number
    if (
      !formData?.phoneNumber ||
      !verifyPhoneNumber(formData.phoneNumber).passed
    ) {
      inputValidationErrors.push(
        verifyPhoneNumber(formData.phoneNumber).message +
          ' Please enter a valid phone number.'
      );
    }

    // validate full name
    const validateFullName = verifyInputText(formData.fullName);
    if (!validateFullName || !validateFullName.passed) {
      inputValidationErrors.push(
        validateFullName.message + ' Please enter a valid full name.'
      );
    }

    // validate team for admin role
    const validateTeam = verifyInputText(formData.team?.name);
    if (
      formData.role === 'admin' &&
      (!formData.team.name || !validateTeam.passed)
    ) {
      inputValidationErrors.push(
        validateTeam.message + ' Please enter a valid team name.'
      );
    }

    // validate branch for seller and manager roles
    if (
      (formData.role === 'seller' || formData.role === 'manager') &&
      (!formData.branch || formData.branch.length === 0)
    ) {
      inputValidationErrors.push(
        'Please select at least one branch for the user.'
      );
    }

    if (inputValidationErrors.length > 0) {
      setError(inputValidationErrors[0]);
      setopenConfirmationModal(false);
      return;
    }

    setopenConfirmationModal(true);
  };

  const handleCreateUser = async (e, onDeleted) => {
    e?.preventDefault?.();
    setError(null);

    const body = {
      staffId: formData.staffId,
      role: formData.role,
      fullName: formData.fullName,
      email: formData.email,
      phoneNumber: formData.phoneNumber,
      branch:
        formData.branch?.map((branch) => branch?.name.toLowerCase()) || [],
      team: formData.team?.name || null,
      ...(onDeleted ? { onDeleted } : {}),
    };

    try {
      setLoading(true);
      const response = await createUserService(body);

      if (response.code === 'DELETED_USER') {
        setPastMatches(response.matches || []);
        return;
      }
      if (response.error) {
        setError(
          response.error || 'Failed to create user. Please try again later.'
        );
        return;
      }

      if (response.data) {
        setPastMatches(null);
        setSuccess(response.data.restored ? 'restored' : true);
        setError(null);
        setFormData({
          staffId: '',
          fullName: '',
          email: '',
          phoneNumber: '',
          role: '',
          team: '',
          branch: [],
        });
      }
    } catch (err) {
      console.error('Error updating user data:', err);
      setError('Failed to update user details. Please try again later.');
    } finally {
      setLoading(false);
      setopenConfirmationModal(false);
    }
  };

  return (
    <div>
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title={'Create a new User'} />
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
          <div className="bg-white p-3 md:p-5 mx-2 md:mx-5 mt-2 mb-6 rounded-md md:h-[70vh] md:overflow-y-auto flex flex-col gap-5 text-text-gray relative">
            <span
              onClick={() =>
                (window.href =
                  '/pages/account/admin/users-management/create-bulk-user')
              }
              className="flex flex-col gap-1 w-52 absolute top-10 right-10"
            >
              <span
                onClick={() => setOpenbulkUserUploadModal(true)}
                className="bg-brand-green hover:bg-green-shadow1 px-4 py-2 rounded-md shadow-md text-white text-center cursor-pointer"
              >
                Create users in bulk
              </span>
              <span className="text-sm text-text-black text-center">
                Only staff and manager roles can be created in bulk.
              </span>
            </span>
            <form className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <span>Select type of account to create</span>
                <span className="flex flex-row flex-wrap gap-3 md:gap-5 p-2 md:p-5">
                  {roles.map((role) => (
                    <span
                      key={role?.name}
                      onClick={() =>
                        setFormData({ ...formData, role: role?.name })
                      }
                      className={`${formData.role && formData.role !== role?.name ? 'opacity-40 bg-brand-gray' : `${role?.style || ' '}`} rounded-md px-5 py-2 text-base shadow-md cursor-pointer hover:shadow-lg transition-all duration-5000 ease-in-out hover:scale-[130%] text-text-white `}
                    >
                      {role?.label ||
                        role?.name?.charAt(0).toUpperCase() +
                          role?.name?.slice(1)}
                    </span>
                  ))}
                </span>
              </div>

              {formData?.role && (
                <div className="flex flex-col md:flex-row gap-5 w-full h-full">
                  <motion.div
                    initial={{ x: '100%', opacity: 0, scale: 0.95 }}
                    animate={{ x: 0, opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 80, damping: 20 }}
                    className="w-full md:w-[50%]"
                  >
                    <CreateUserForm
                      formData={formData}
                      setFormData={setFormData}
                    />
                  </motion.div>

                  {formData?.role !== 'admin' ? (
                    <motion.div
                      initial={{ x: '100%', opacity: 0, scale: 0.95 }}
                      animate={{ x: 0, opacity: 1, scale: 1 }}
                      transition={{
                        type: 'spring',
                        stiffness: 80,
                        damping: 20,
                      }}
                      className="w-full md:w-[50%]"
                    >
                      <UserBranchManagement
                        updatedUserData={formData}
                        setUpdatedUserData={setFormData}
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      initial={{ x: '100%', opacity: 0, scale: 0.95 }}
                      animate={{ x: 0, opacity: 1, scale: 1 }}
                      transition={{
                        type: 'spring',
                        stiffness: 80,
                        damping: 20,
                      }}
                      className="w-full md:w-[50%]"
                    >
                      <SelectUserTeam
                        formData={formData}
                        setFormData={setFormData}
                      />
                    </motion.div>
                  )}
                </div>
              )}
            </form>
          </div>
          {error && (
            <div className="my-2">
              <ErrorInterface error={error} />
            </div>
          )}
          {formData?.role && (
            <div className="flex justify-center items-center my-2">
              <Button
                text={'Create User'}
                buttonStyle={`mx-5`}
                onClick={handleopenConfirmationModal}
                loading={loading}
                loadingText={'Creating User...'}
                type={'submit'}
              />
            </div>
          )}
          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>

      {/* Modal for confirmation of user creation */}
      {openConfirmationModal && (
        <div className="inset-0 z-50 flex justify-center items-center absolute bg-black bg-opacity-80">
          <WarningModal
            title={`Create new user?`}
            message={`Are you sure you want to create this user.`}
            button1Style={`bg-brand-blue hover:bg-blue-shadow1`}
            button2Style={`bg-brand-gray hover:bg-gray-shadow1`}
            button1Text={`Create User`}
            button2Text={`Cancel`}
            onClick={handleCreateUser}
            onClose={() => setopenConfirmationModal(false)}
            subText={`This action cannot be undone. Please ensure that all information is correct before proceeding.`}
            loading={loading}
            loadingText={`Creating User...`}
            imageSrc={`/assets/warning.png`}
          />
        </div>
      )}

      {pastMatches && (
        <PastUserFound
          matches={pastMatches}
          loading={loading}
          onRestore={() => handleCreateUser(null, 'restore')}
          onNew={() => handleCreateUser(null, 'new')}
          onClose={() => setPastMatches(null)}
        />
      )}

      {success && (
        <div className="inset-0 z-50 flex justify-center items-center absolute bg-black bg-opacity-80">
          <SuccessModal
            title={`Create new user`}
            message={
              success === 'restored'
                ? 'The old account is back, as it was: same details, branches and permissions.'
                : `The user has been created successfully.`
            }
            subText={`You can now view the user in the users management section.`}
            buttonText={`OK`}
            buttonStyle={`bg-brand-blue hover:bg-blue-shadow1 text-white`}
            onClose={() => {
              setSuccess(false);
              setopenConfirmationModal(false);
            }}
          />
        </div>
      )}

      {/* Bulk Material Upload Modal */}
      {openbulkUserUploadModal && (
        <div className="inset-0 bg-black bg-opacity-70 fixed z-50 flex justify-center items-center flex-col">
          <div
            className="bg-gray-shadow2 text-text-white cursor-pointer py-3 px-5 m-1 rounded-[100%] hover:bg-gray-shadow5"
            onClick={() => setOpenbulkUserUploadModal(false)}
            title="close"
          >
            X
          </div>
          <BulkUserUploadModal />
        </div>
      )}
    </div>
  );
};

export default CreateUser;
