'use client';
import React from 'react';
import ProductManagementSidebar from '../ProductManagementSidebar';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import Header from '@/components/account/admin/shell/AdminHeader';
import PageDescription from '@/components/account/common/PageDescription';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import Spinner from '@/components/account/common/Spinner';
import ProductAvailabilityDetails from './ProductAvailabilityDetails';
import ProductComponentsPriceAndTaxDetails from './ProductComponentsPriceAndTaxDetails';
import DeleteModal from '@/components/account/common/DeleteModal';
import DeactivationModal from '@/components/account/common/DeactivationModal';
import { capitalizeFirst } from '@/utilities/stringUtils';
import {
  activateProductInAllBranchesService,
  deactivateProductInAllBranchesService,
  deleteProductsService,
  enableOrDisableProductService,
  updateProductAvailabilityInBranchesService,
} from '@/services/productsServices';
import SuccessModal from '@/components/account/common/SuccessModal';
import ProductDescriptionSection from './ProductDescriptionSection';
import {
  FaBarcode,
  FaClock,
  FaEdit,
  FaPowerOff,
  FaTrash,
} from 'react-icons/fa';
import { useAccountArea } from '@/utilities/accountArea';
import { useAuth } from '@/contexts/authContext';

const ViewProductDetails = ({
  pageDescription,
  productData,
  setProductData,
  branches,
}) => {
  const selectedSubMenu = {
    name: 'View All Products',
    link: '/',
  };

  const [openSidebar, setOpenSidebar] = React.useState(false);
  const [openDeleteModal, setOpenDeleteModal] = React.useState(false);
  const [openEnableOrDisableModal, setOpenEnableOrDisableModal] =
    React.useState(false);
  const [enableOrDisableSuccess, setEnableOrDisableSuccess] =
    React.useState(false);
  const [enableAndDisableErrors, setEnableAndDisableErrors] = React.useState(
    []
  );
  const [enableAndDisableMessages, setEnableAndDisableMessages] =
    React.useState([]);
  const [
    openUpdateProductAvailabilityModal,
    setOpenUpdateProductAvailabilityModal,
  ] = React.useState(false);
  const [
    productAvailabilityUpdateSuccess,
    setProductAvailabilityUpdateSuccess,
  ] = React.useState(false);
  const [productAvailabilityUpdateErrors, setProductAvailabilityUpdateErrors] =
    React.useState([]);
  const [
    productAvailabilityUpdateMessages,
    setProductAvailabilityUpdateMessages,
  ] = React.useState([]);
  const [productAvailabilityAction, setProductAvailabilityAction] =
    React.useState({ type: '', text: '', count: '' });
  const [deleteMessages, setDeleteMessages] = React.useState([]);
  const [deleteErrors, setDeleteErrors] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [selectedBranches, setSelectedBranches] = React.useState([]);
  const Router = useRouter();
  // a manager (their area): no edit / activate / delete, and availability only at their branches
  const { manager, to } = useAccountArea();
  const { user } = useAuth();
  const myBranchIds = React.useMemo(
    () => new Set((user?.branch || []).map((b) => String(b?._id ?? b))),
    [user]
  );
  const shownBranches = manager
    ? (branches || []).filter((b) => myBranchIds.has(String(b._id)))
    : branches;

  const handleDeleteProducts = async () => {
    try {
      setLoading(true);
      const response = await deleteProductsService([productData._id]);
      if (response.data) {
        const data = response.data;
        if (data.deletedProducts.length > 0) {
          setDeleteMessages([`Product deleted successfully.`]);
          setOpenDeleteModal(false);
        }
        if (data.productsNotDeleted.length > 0) {
          const collectErrorMessages = data.productsNotDeleted.map(
            (product) => product.message
          );
          const errorTypes = [...new Set(collectErrorMessages)];
          let errorProductsNotDeleted = [];
          errorTypes.forEach((errorType) => {
            const errorProduct = data.productsNotDeleted.filter(
              (product) => product.message === errorType
            );
            errorProductsNotDeleted = [
              ...errorProductsNotDeleted,
              { errorType, errorProduct },
            ];
          });
          const errorMessages = errorProductsNotDeleted.map((error) => {
            return `${error.errorType} - Products affected: ${error.errorProduct.map((product) => product.name).join(', ')}`;
          });

          setDeleteErrors(errorMessages);
        }
      }
      if (response.error) {
        setDeleteErrors(
          [response.error] || ['Error deleting product, please try again.']
        );
      }
    } catch (error) {
      console.error('Error:', error);
      setDeleteErrors(['Error deleting products, please try again.']);
    } finally {
      setLoading(false);
    }
  };

  const handleEnableOrDisableProduct = async () => {
    const productId = [productData._id];
    const productsStatus = productData?.isDisabled ? 'inactive' : 'active';

    if (productId.length === 0) {
      return;
    }

    try {
      setLoading(true);
      let response;
      if (productsStatus === 'active') {
        // Disable product(s)
        response = await enableOrDisableProductService(productId, 'inactive');
      } else if (productsStatus === 'inactive') {
        // Enable product(s)
        response = await enableOrDisableProductService(productId, 'active');
      }

      if (response.error) {
        console.error(response.error, 'error changing user status');
        setEnableAndDisableErrors([
          response.error || 'Error with product, please try again',
        ]);
        setEnableAndDisableMessages([]);
      } else if (response.data) {
        setEnableAndDisableMessages([
          response.message || 'Product status changed successfully',
        ]);
        setEnableAndDisableErrors([]);
        // Update the product status in the local state
        setProductData((prevData) => ({
          ...prevData,
          isDisabled: !prevData.isDisabled,
        }));
        setOpenEnableOrDisableModal(false);
        setEnableOrDisableSuccess(true);
      }
    } catch (error) {
      console.error('Error enabling or disabling product:', error);
      setEnableAndDisableErrors([
        'Error enabling or disabling product, please try again',
      ]);
      setEnableAndDisableMessages([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCloseAllModals = (redirect) => {
    setOpenDeleteModal(false);
    setOpenEnableOrDisableModal(false);
    setDeleteErrors([]);
    setDeleteMessages([]);
    setEnableOrDisableSuccess(false);
    setEnableAndDisableErrors([]);
    setEnableAndDisableMessages([]);
    setProductAvailabilityUpdateErrors([]);
    setProductAvailabilityUpdateMessages([]);
    setProductAvailabilityUpdateSuccess(false);
    if (redirect) {
      Router.push(to('/pages/account/admin/product-management'));
    }
  };

  const handleUpdateProductAvailability = async () => {
    try {
      setLoading(true);

      // Make API call to update product availability based on productAvailabilityAction and selected branches
      let response;

      if (productAvailabilityAction.count === 'all') {
        if (productAvailabilityAction.type === 'makeAvailable') {
          response = await activateProductInAllBranchesService(productData._id);
        } else if (productAvailabilityAction.type === 'makeUnavailable') {
          response = await deactivateProductInAllBranchesService(
            productData._id
          );
        }
      } else {
        const branchIds = selectedBranches;
        response = await updateProductAvailabilityInBranchesService(
          productData._id,
          branchIds,
          productAvailabilityAction.type
        );
      }

      if (response.error) {
        console.error(response.error, 'error updating product availability');
        setProductAvailabilityUpdateErrors([
          response.error ||
            'Error updating product availability, please try again',
        ]);
        setProductAvailabilityUpdateMessages([]);
      } else if (response.data) {
        setProductAvailabilityUpdateMessages([
          response.message || 'Product availability updated successfully',
        ]);
        setProductAvailabilityUpdateErrors([]);
        // Update the product availability status in the local state
        setProductData((prevData) => ({
          ...prevData,
          availabilityStatus:
            response.data.availabilityStatus?.map((branch) => ({
              branch: { _id: branch.branch },
              madeAvailable: branch.madeAvailable,
              status: branch.status,
            })) || [],
        }));
        setOpenUpdateProductAvailabilityModal(false);
        setProductAvailabilityUpdateSuccess(true);
        setSelectedBranches([]);
      }
    } catch (error) {
      console.error('Error updating product availability:', error);
      setProductAvailabilityUpdateErrors([
        'Error updating product availability, please try again',
      ]);
      setProductAvailabilityUpdateMessages([]);
    } finally {
      setLoading(false);
    }
  };

  const branchesWithAvailability = Array.isArray(
    productData?.availabilityStatus
  )
    ? productData.availabilityStatus.filter(
        (item) => item.madeAvailable === true
      )
    : [];

  const JUMPS = [
    { id: 'price', label: 'Price & tax' },
    { id: 'components', label: 'Components' },
    { id: 'about', label: 'About' },
    { id: 'availability', label: 'Branches' },
  ];
  const jump = (id) =>
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const disabled = Boolean(productData?.isDisabled);
  const totalBranches = (branches || []).length;

  return (
    <div className="relative bg-background-1">
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title={'View Product Details'} />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full relative">
        <div className="min-w-fit md:absolute md:top-0 md:z-20">
          <ProductManagementSidebar
            selectedSubMenu={selectedSubMenu}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col h-full w-full min-w-0">
          {productData ? (
            <div className="p-2 md:p-5 flex flex-col gap-4 pb-6 text-text-black">
              {/* summary */}
              <section className="rounded-xl border border-gray-border bg-white p-4 flex flex-col sm:flex-row gap-4 sm:items-center">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <span className="h-20 w-20 sm:h-24 sm:w-24 rounded-xl bg-gray-shadow10 overflow-hidden flex items-center justify-center shrink-0">
                    <Image
                      src={productData.imageURL || '/assets/shopping-bag.png'}
                      alt=""
                      width={96}
                      height={96}
                      className={
                        productData.imageURL
                          ? 'h-full w-full object-cover'
                          : 'h-8 w-8'
                      }
                    />
                  </span>
                  <div className="min-w-0 flex flex-col gap-1">
                    <h1 className="text-lg font-semibold leading-tight break-words">
                      {capitalizeFirst(productData.name) || 'Unnamed product'}
                    </h1>
                    <p className="text-sm text-text-gray">
                      {productData.category?.name || 'No category'}
                    </p>
                    <p className="flex items-center gap-1.5 text-sm">
                      <FaBarcode className="text-text-gray" aria-hidden />
                      {productData.barcode ? (
                        <span className="font-mono tracking-wide break-all">
                          {productData.barcode}
                        </span>
                      ) : (
                        <span className="text-text-gray">No barcode</span>
                      )}
                    </p>
                    {productData.madeToOrder && (
                      <p className="flex items-center gap-1.5 text-sm">
                        <FaClock className="text-text-gray" aria-hidden />
                        Made to order: ready in about {
                          productData.prepMinutes
                        }{' '}
                        min
                      </p>
                    )}
                    <p className="flex flex-wrap items-center gap-2 text-sm">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${disabled ? 'bg-gray-shadow10 text-text-gray' : 'bg-green-100 text-green-800'}`}
                      >
                        {disabled ? 'Deactivated' : 'Active'}
                      </span>
                      {!disabled && (
                        <span className="text-text-gray">
                          Sold in {branchesWithAvailability.length} of{' '}
                          {totalBranches}{' '}
                          {totalBranches === 1 ? 'branch' : 'branches'}
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-text-gray break-all">
                      ID: {productData._id}
                    </p>
                  </div>
                </div>

                {!manager && (
                  <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch sm:w-40 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        Router.push(
                          `/pages/account/admin/product-management/edit-product?id=${productData._id}`
                        )
                      }
                      className="h-10 px-4 rounded-lg bg-brand-blue text-white flex items-center justify-center gap-2 hover:bg-blue-shadow1 flex-1 sm:flex-none"
                    >
                      <FaEdit /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenEnableOrDisableModal(true)}
                      className={`h-10 px-4 rounded-lg border flex items-center justify-center gap-2 flex-1 sm:flex-none ${disabled ? 'border-brand-green text-brand-green hover:bg-green-50' : 'border-amber-500 text-amber-700 hover:bg-amber-50'}`}
                    >
                      <FaPowerOff /> {disabled ? 'Activate' : 'Deactivate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenDeleteModal(true)}
                      className="h-10 px-4 rounded-lg border border-gray-border text-error flex items-center justify-center gap-2 hover:bg-red-50 flex-1 sm:flex-none"
                    >
                      <FaTrash /> Delete
                    </button>
                  </div>
                )}
              </section>

              {/* phones and tablets: jump to a section */}
              <nav
                aria-label="Sections"
                className="lg:hidden sticky top-14 z-30 -mx-2 md:-mx-5 px-2 md:px-5 py-2 bg-background-1 flex gap-2 overflow-x-auto no-scrollbar"
              >
                {JUMPS.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => jump(j.id)}
                    className="shrink-0 px-3 py-1.5 rounded-full border border-gray-border bg-white text-sm text-text-gray hover:border-brand-blue"
                  >
                    {j.label}
                  </button>
                ))}
              </nav>

              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-4 items-start">
                <div className="flex flex-col gap-4 min-w-0">
                  <ProductComponentsPriceAndTaxDetails
                    productData={productData}
                  />
                  <ProductDescriptionSection productData={productData} />
                </div>
                {/* wide screens: stays in view while the rest scrolls */}
                <div className="lg:sticky lg:top-20">
                  <ProductAvailabilityDetails
                    branches={shownBranches}
                    allBranchesActions={!manager}
                    selectedBranches={selectedBranches}
                    setSelectedBranches={setSelectedBranches}
                    branchesWithAvailability={
                      manager
                        ? branchesWithAvailability.filter((item) =>
                            myBranchIds.has(
                              String(item.branch?._id ?? item.branch)
                            )
                          )
                        : branchesWithAvailability
                    }
                    branchesAvailabilityStatus={
                      productData?.availabilityStatus || []
                    }
                    setProductAvailabilityAction={setProductAvailabilityAction}
                    setOpenUpdateProductAvailabilityModal={
                      setOpenUpdateProductAvailabilityModal
                    }
                    productIsDisabled={disabled}
                    onActivate={
                      manager
                        ? undefined
                        : () => setOpenEnableOrDisableModal(true)
                    }
                  />
                </div>
              </div>
            </div>
          ) : (
            <Spinner />
          )}
          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>

      {openDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70">
          <DeleteModal
            message={`Are you sure you want to delete this product? This action cannot be undone.`}
            title={`${capitalizeFirst(productData?.name) || 'Product'}`}
            buttonStyle={`bg-error text-white hover:bg-error-hover`}
            onClose={() => handleCloseAllModals(false)}
            onConfirm={handleDeleteProducts}
            button2Style={`bg-brand-blue text-white`}
            deleteErrors={deleteErrors}
            deleteMessages={deleteMessages}
            loading={loading}
          />
        </div>
      )}

      {/* Delete success Modal */}
      {deleteMessages.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70">
          <SuccessModal
            message={`Product deleted successfully.`}
            title={`Product Deleted`}
            buttonStyle={`bg-brand-blue text-text-white`}
            buttonText={`Done`}
            onClose={() => handleCloseAllModals(true)}
          />
        </div>
      )}

      {/* Enable or Disable Modal */}
      {openEnableOrDisableModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70">
          <DeactivationModal
            message={`Are you sure you want to ${
              productData?.isDisabled ? 'activate' : 'deactivate'
            } this product? \n ${!productData?.isDisabled ? 'This would make the product unavailable for sale in the store-front across all branches.' : ''}`}
            title={
              productData?.isDisabled
                ? 'Activate product'
                : 'Deactivate product'
            }
            buttonStyle={`bg-brand-blue text-white hover:bg-brand-blue-hover`}
            buttonText={productData?.isDisabled ? 'Activate' : 'Deactivate'}
            onClose={() => handleCloseAllModals(false)}
            onConfirm={() => handleEnableOrDisableProduct([productData._id])}
            loading={loading}
            deactivationErrors={enableAndDisableErrors}
            deactivationMessages={enableAndDisableMessages}
          />
        </div>
      )}

      {/* Enable or disable success Modal */}
      {enableOrDisableSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70">
          <SuccessModal
            message={`Product ${productData?.isDisabled ? 'deactivated' : 'activated'} successfully.`}
            title={`Product ${productData?.isDisabled ? 'Deactivated' : 'Activated'}`}
            buttonStyle={`bg-brand-blue text-text-white`}
            buttonText={`Done`}
            onClose={() => handleCloseAllModals(false)}
          />
        </div>
      )}

      {/* Update product availability modal */}
      {openUpdateProductAvailabilityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70">
          <DeactivationModal
            message={`${capitalizeFirst(productAvailabilityAction.text)} in ${
              productAvailabilityAction.count
            } ${
              productAvailabilityAction.count === 1 ? 'branch' : 'branches'
            }?`}
            title={`Update Product Availability`}
            onClose={() => setOpenUpdateProductAvailabilityModal(false)}
            onConfirm={handleUpdateProductAvailability}
            buttonStyle={`bg-brand-blue text-white hover:bg-brand-blue-hover`}
            button2Style={`bg-blue-shadow6`}
            buttonText={`Confirm`}
            button2Text={`Cancel`}
            loading={loading}
            deactivationErrors={productAvailabilityUpdateErrors}
            deactivationMessages={productAvailabilityUpdateMessages}
          />
        </div>
      )}

      {/* Update product availability success Modal */}
      {productAvailabilityUpdateSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70">
          <SuccessModal
            message={`Product availability updated successfully.`}
            title={`Product Availability Updated`}
            buttonStyle={`bg-brand-blue text-text-white`}
            buttonText={`Done`}
            onClose={() => handleCloseAllModals(false)}
          />
        </div>
      )}
    </div>
  );
};

export default ViewProductDetails;
