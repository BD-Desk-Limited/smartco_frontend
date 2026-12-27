import React from 'react';
import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import Image from 'next/image';
import Link from 'next/link';
import PageDescription from '@/components/account/common/PageDescription';
import { useRouter } from 'next/navigation';
import { useAccountArea } from '@/utilities/accountArea';
import ProductManagementSidebar from './ProductManagementSidebar';
import Spinner from '@/components/account/common/Spinner';
import DeleteModal from '@/components/account/common/DeleteModal';
import ExportContent from '@/components/account/common/ExportContent';
import SuccessModal from '@/components/account/common/SuccessModal';
import DeactivationModal from '@/components/account/common/DeactivationModal';
import {
  deleteProductsService,
  enableOrDisableProductService,
} from '@/services/productsServices';
import { getAllProductsByCompanyIdService } from '@/services/productsServices';
import { FaFileExport, FaFilter, FaPlus, FaSearch } from 'react-icons/fa';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import BulkUpdate from '@/components/account/common/bulk-update/BulkUpdate';

// managers (their area, utilities/accountArea.jsx) only view products and set availability at
// their branches (product details): no create, edit, enable / disable or delete here
const ViewProducts = ({ pageDescription }) => {
  const { manager, to } = useAccountArea();
  const selectedSubMenu = {
    name: 'View All Products',
    link: '/',
  };

  const [openSidebar, setOpenSidebar] = React.useState(false);
  const [searchInput, setSearchInput] = React.useState('');
  const [selectedProduct, setSelectedProduct] = React.useState([]);
  const [allProducts, setAllProducts] = React.useState([]);
  const [filteredProducts, setFilteredProducts] = React.useState([]);
  const [selectedCategory, setSelectedCategory] = React.useState('');
  const [allCategories, setAllCategories] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [openDeleteModal, setOpenDeleteModal] = React.useState(false);
  const [openEnableOrDisableModal, setOpenEnableOrDisableModal] =
    React.useState(false);
  const [enableAndDisableErrors, setEnableAndDisableErrors] = React.useState(
    []
  );
  const [enableAndDisableMessages, setEnableAndDisableMessages] =
    React.useState([]);
  const [productsStatus, setProductsStatus] = React.useState('');
  const [exportContent, setExportContent] = React.useState(false);
  const [bulkUpdate, setBulkUpdate] = React.useState(false);
  const [reload, setReload] = React.useState(0);
  const [enableOrDisableSuccess, setEnableOrDisableSuccess] =
    React.useState(false);
  const [deleteMessages, setDeleteMessages] = React.useState([]);
  const [deleteErrors, setDeleteErrors] = React.useState([]);

  const Router = useRouter();

  // Get all products, update total pages and reset current page
  React.useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const response = await getAllProductsByCompanyIdService();
        if (response.error) {
          console.error('Error fetching products:', response.error);
        } else if (response.data) {
          setAllProducts(response.data);
        }
      } catch (error) {
        console.error('Error fetching products:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, [reload]);

  // Get all unique categories from products
  React.useEffect(() => {
    if (allProducts.length > 0) {
      const categories = allProducts.map((product) => product.category);
      const uniqueCategoriesObj = {};
      categories.forEach((cat) => {
        if (cat && cat._id) {
          uniqueCategoriesObj[cat._id] = cat;
        }
      });
      const uniqueCategories = Object.values(uniqueCategoriesObj);
      setAllCategories(uniqueCategories);
      setSelectedCategory(''); // Reset selected category when products change
    }
  }, [allProducts]);

  // Filter products based on search input and selected category
  React.useEffect(() => {
    const filtered = allProducts.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(searchInput.toLowerCase()) ||
        product.category.name.toLowerCase().includes(searchInput.toLowerCase());
      const matchesCategory = selectedCategory
        ? product.category._id === selectedCategory
        : true;
      return matchesSearch && matchesCategory;
    });

    // Sort filtered products alphabetically by name
    filtered.sort((a, b) => a.name.localeCompare(b.name));
    setFilteredProducts(filtered);
  }, [searchInput, selectedCategory, allProducts]);

  const handleResetFilters = () => {
    setSearchInput('');
    setSelectedCategory('');
    setSelectedProduct([]);
  };

  const handleOpenDeleteModal = (e, productId) => {
    e.stopPropagation();
    setOpenDeleteModal(true);
    setSelectedProduct(productId);
  };

  const handleCloseDeleteModal = () => {
    setOpenDeleteModal(false);
    setDeleteErrors([]);
    setDeleteMessages([]);
  };

  const handleOpenEnableOrDisableModal = (e, productId) => {
    e.stopPropagation();

    setEnableAndDisableMessages([]); //Reset messages
    setEnableAndDisableErrors([]); //Reset errors

    // Get the first product to compare status
    const firstProduct = allProducts.find((p) => p._id === productId[0]);
    if (!firstProduct) {
      setEnableAndDisableErrors(['Product not found.']);
      setOpenEnableOrDisableModal(true);
      return;
    }

    // Check if the status of all products are the same
    const allSameStatus = productId.every((id) => {
      const product = allProducts.find((p) => p._id === id);
      return product && product.isDisabled === firstProduct.isDisabled;
    });

    if (allSameStatus) {
      setSelectedProduct(productId);
      setProductsStatus(firstProduct.isDisabled ? 'inactive' : 'active');
      setEnableAndDisableErrors([]);
    } else {
      setEnableAndDisableErrors([
        'Please select products with the same status to enable or disable.',
      ]);
    }

    setOpenEnableOrDisableModal(true);
  };

  const handleEnableOrDisableProduct = async (productId) => {
    setEnableAndDisableErrors([]);
    if (productId.length === 0) {
      setEnableAndDisableErrors([
        'Please select at least one product to enable or disable.',
      ]);
      setLoading(false);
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
        setEnableAndDisableErrors([response.error]);
        setEnableAndDisableMessages([]);
      } else if (response.data) {
        setEnableAndDisableMessages([response.message]);
        setEnableAndDisableErrors([]);
        // Update the product status in the allProducts state
        const updatedProducts = allProducts.map((product) => {
          if (productId.includes(product._id)) {
            return {
              ...product,
              isDisabled: productsStatus === 'active' ? true : false,
            };
          }
          return product;
        });
        setAllProducts(updatedProducts);
        setOpenEnableOrDisableModal(false);
        setEnableOrDisableSuccess(true);
        setSelectedProduct([]);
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

  const handleDeleteProducts = async () => {
    try {
      setLoading(true);
      const response = await deleteProductsService(selectedProduct);
      if (response.data) {
        const data = response.data;
        if (data.deletedProducts.length > 0) {
          const deletedProductsId = data.deletedProducts.map(
            (product) => product._id
          );
          setDeleteMessages([
            `${data.deletedProducts.length} products deleted successfully.`,
          ]);
          setAllProducts(
            allProducts.filter(
              (product) => !deletedProductsId.includes(product._id)
            )
          );
          setSelectedProduct([]);
          setDeleteErrors([]);
          setOpenDeleteModal(false);
        }
        if (data.productsNotDeleted.length > 0) {
          const productsNotDeletedIds = data.productsNotDeleted.map(
            (product) => product.product_id
          );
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
          setSelectedProduct(productsNotDeletedIds);
        }
      }
      if (response.error) {
        setDeleteErrors(
          [response.error] || ['Error deleting products, please try again.']
        );
      }
    } catch (error) {
      console.error('Error:', error);
      setDeleteErrors(['Error deleting products, please try again.']);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectProduct = (productId) => {
    if (selectedProduct.includes(productId)) {
      setSelectedProduct(selectedProduct.filter((id) => id !== productId));
    } else {
      setSelectedProduct([...selectedProduct, productId]);
    }
  };

  const handleCloseAllModals = () => {
    setOpenDeleteModal(false);
    setExportContent(false);
    setDeleteMessages([]);
    setSelectedProduct([]);
    setOpenEnableOrDisableModal(false);
    setEnableOrDisableSuccess(false);
    setEnableAndDisableErrors([]);
    setDeleteErrors([]);
    setProductsStatus('');
  };

  const getSelectedCategoryNameById = (categoryId) => {
    const category = allCategories.find((cat) => cat._id === categoryId);
    return category ? category.name : 'Unknown Category';
  };

  return (
    <div>
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title={'Product Management'} />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full">
        <div className="min-w-fit">
          <ProductManagementSidebar
            selectedSubMenu={selectedSubMenu}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col h-full w-full">
          <div className="bg-white p-3 md:p-5 mx-2 md:mx-5 mt-2 mb-6 rounded-md h-full flex flex-col gap-5">
            {/* search bar and filters */}
            <div className="flex flex-col md:flex-row gap-3 md:gap-5 w-full md:justify-between md:items-center">
              <div className="h-10 md:h-8 px-3 border border-gray-border rounded-md focus-within:ring focus-within:border-brand-blue flex flex-row items-center w-full">
                <FaSearch className="text-text-gray" />
                <input
                  type="text"
                  placeholder="Search product name or category ..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="focus:outline-none ml-2 w-full"
                />
              </div>
              <div className="flex flex-row flex-wrap gap-2 text-sm md:min-w-fit text-text-gray">
                <div className="h-8 px-1 border border-gray-border rounded-md flex flex-row items-center">
                  <FaFilter className="" />
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="focus:outline-none cursor-pointer"
                  >
                    <option value={''}>All Categories</option>
                    {allCategories &&
                      allCategories.length > 0 &&
                      allCategories?.map((category) => (
                        <option
                          key={category._id}
                          value={category._id}
                          className=""
                        >
                          {category.name}
                        </option>
                      ))}
                  </select>
                </div>
                <button
                  onClick={handleResetFilters}
                  className="h-8 px-1 border border-gray-border hover:bg-gray-shadow9 rounded-md flex flex-row items-center text-text-black"
                >
                  {`All Products - ${allProducts.length}`}
                </button>
                {!manager && (
                  <button>
                    <Link
                      href="/pages/account/admin/product-management/create-new-product"
                      className="flex flex-row gap-1 rounded-md bg-brand-blue text-white h-8 px-2 items-center hover:bg-blue-shadow1"
                    >
                      <FaPlus className="text-white" />
                      <span className="">create new product</span>
                    </Link>
                  </button>
                )}
                {!manager && (
                  <button
                    type="button"
                    className="h-8 px-2 border border-gray-border rounded-md flex flex-row items-center text-text-black gap-1"
                    onClick={() => setBulkUpdate(true)}
                    title="Change names, categories, prices and where they are sold for many products from a spreadsheet"
                  >
                    Bulk update
                  </button>
                )}
                <button
                  className="h-8 px-1 border border-gray-border rounded-md flex flex-row items-center text-text-gray gap-1"
                  onClick={() => setExportContent(true)}
                >
                  <FaFileExport className="" />
                  <span className="">Export</span>
                </button>
              </div>
            </div>

            {/* Table */}
            {loading ? (
              <Spinner />
            ) : (
              <div className="w-full h-full relative flex flex-col gap-2">
                <ResponsiveTable
                  maxHeightClass="md:max-h-[60vh]"
                  rows={filteredProducts || []}
                  onRowClick={(product) =>
                    Router.push(
                      to(
                        `/pages/account/admin/product-management/product-details?id=${product._id}`
                      )
                    )
                  }
                  selection={
                    manager
                      ? undefined
                      : {
                          isSelected: (product) =>
                            selectedProduct.includes(product._id),
                          onToggle: (product) =>
                            handleSelectProduct(product._id),
                          rowLabel: (product) => product?.name,
                        }
                  }
                  emptyMessage={
                    <span className="flex flex-col w-full justify-center items-center gap-4 font-normal">
                      <span className="text-lg">No products found</span>
                      {!manager && (
                        <Link
                          href="/pages/account/admin/product-management/create-new-product"
                          className="flex flex-row gap-1 rounded-md bg-brand-blue text-white h-9 px-3 items-center hover:bg-blue-shadow1"
                        >
                          <Image
                            src="/assets/add.png"
                            alt=""
                            width={15}
                            height={15}
                          />
                          <span>start by creating a product</span>
                        </Link>
                      )}
                    </span>
                  }
                  columns={[
                    {
                      key: 'name',
                      header: 'Product Name',
                      align: 'left',
                      mobile: 'title',
                      cell: (product) => (
                        <span className="flex items-center gap-2">
                          <Image
                            src={
                              product?.imageURL || '/assets/shopping-bag.png'
                            }
                            alt=""
                            width={30}
                            height={30}
                            className="object-cover shrink-0"
                          />
                          <span className="font-semibold">
                            {product?.name || '-'}
                          </span>
                        </span>
                      ),
                    },
                    {
                      key: 'id',
                      header: 'Product ID',
                      align: 'left',
                      mobile: 'subtitle',
                      cell: (product) => product?._id || '-',
                    },
                    {
                      key: 'category',
                      header: 'Category',
                      align: 'left',
                      cell: (product) => product?.category?.name || '-',
                    },
                    {
                      key: 'availability',
                      header: 'Availability',
                      align: 'left',
                      cell: (product) => (
                        <>
                          Available in
                          <span className="font-semibold">
                            {` ${product?.availability || 0}`}
                          </span>
                          {product?.availability > 1 ? ' branches' : ' branch'}
                        </>
                      ),
                    },
                  ]}
                  actions={
                    manager
                      ? undefined
                      : (product) => (
                          <>
                            <button
                              type="button"
                              title="Edit Product"
                              aria-label="Edit Product"
                              onClick={() =>
                                Router.push(
                                  `/pages/account/admin/product-management/edit-product?id=${product._id}`
                                )
                              }
                            >
                              <Image
                                src="/assets/edit.png"
                                alt=""
                                width={15}
                                height={15}
                              />
                            </button>
                            <button
                              type="button"
                              title={
                                product.isDisabled
                                  ? 'Enable Product'
                                  : 'Disable Product'
                              }
                              aria-label={
                                product.isDisabled
                                  ? 'Enable Product'
                                  : 'Disable Product'
                              }
                              onClick={(e) =>
                                handleOpenEnableOrDisableModal(e, [product._id])
                              }
                            >
                              <Image
                                src={
                                  product.isDisabled !== true
                                    ? '/assets/switch_active.png'
                                    : '/assets/switch_inactive.png'
                                }
                                alt=""
                                width={20}
                                height={20}
                              />
                            </button>
                            <button
                              type="button"
                              title="Delete Product"
                              aria-label="Delete Product"
                              onClick={(e) =>
                                handleOpenDeleteModal(e, [product._id])
                              }
                            >
                              <Image
                                src="/assets/delete.png"
                                alt=""
                                width={15}
                                height={15}
                              />
                            </button>
                          </>
                        )
                  }
                />

                {/* Selected products indicator */}
                {selectedProduct.length > 0 && (
                  <div className="flex flex-wrap justify-end mt-4 sticky bottom-0 right-5 gap-3 md:gap-5">
                    <div className="bg-brand-green text-sm text-text-white p-2 rounded-md flex items-center gap-2">
                      <span>{selectedProduct.length} SELECTED</span>
                      <button
                        onClick={(e) =>
                          handleOpenEnableOrDisableModal(e, selectedProduct)
                        }
                        className="text-brand-green px-2 py-1 rounded text-sm hover:scale-105"
                      >
                        <Image
                          src={
                            productsStatus === 'active'
                              ? '/assets/switch_active.png'
                              : '/assets/switch_inactive.png'
                          }
                          alt="enable or disable"
                          width={25}
                          height={25}
                          className="cursor-pointer"
                          title={
                            productsStatus === 'active'
                              ? 'Disable selected Products'
                              : 'Enable selected Products'
                          }
                        />
                      </button>
                      <button
                        onClick={(e) =>
                          handleOpenDeleteModal(e, selectedProduct)
                        }
                        className="text-brand-green px-2 py-1 rounded text-sm hover:scale-105"
                      >
                        <Image
                          src="/assets/delete-white.png"
                          alt="delete"
                          width={15}
                          height={15}
                          className="cursor-pointer"
                          title="Delete selected Products"
                        />
                      </button>
                    </div>

                    <button
                      onClick={() => setSelectedProduct([])}
                      className="text-white bg-gray-shadow1 px-2 py-1 rounded text-sm hover:bg-gray-shadow3"
                    >
                      clear selection
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {openDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70">
          <DeleteModal
            message={`Are you sure you want to delete the selected ${selectedProduct.length > 1 ? 'products?' : 'product?'} This action cannot be undone.`}
            title={
              selectedProduct.length > 1 ? 'Delete Products' : 'Delete Product'
            }
            buttonStyle={`bg-error text-white hover:bg-error-hover`}
            onClose={handleCloseDeleteModal}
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
            onClose={handleCloseAllModals}
          />
        </div>
      )}

      {/* Enable or Disable Modal */}
      {openEnableOrDisableModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70">
          <DeactivationModal
            message={`Are you sure you want to ${
              productsStatus === 'active' ? 'deactivate' : 'activate'
            } the selected ${
              selectedProduct.length > 1 ? 'products?' : 'product?'
            } ${
              productsStatus === 'active'
                ? `This would make the ${
                    selectedProduct.length > 1 ? 'products' : 'product'
                  } unavailable for sale in the store-front `
                : ''
            }.`}
            title={
              selectedProduct.length > 1
                ? productsStatus === 'active'
                  ? 'Disable products'
                  : 'Enable products'
                : productsStatus === 'inactive'
                  ? 'Enable product'
                  : 'Disable product'
            }
            buttonStyle={`bg-brand-blue text-white hover:bg-brand-blue-hover`}
            buttonText={productsStatus === 'active' ? 'Disable' : 'Enable'}
            onClose={handleCloseAllModals}
            onConfirm={(e) => handleEnableOrDisableProduct(selectedProduct)}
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
            message={`Product ${productsStatus === 'active' ? 'disabled' : 'enabled'} successfully.`}
            title={`Product ${productsStatus === 'active' ? 'Disabled' : 'Enabled'}`}
            buttonStyle={`bg-brand-blue text-text-white`}
            buttonText={`Done`}
            onClose={handleCloseAllModals}
          />
        </div>
      )}

      {bulkUpdate && (
        <BulkUpdate
          kind="products"
          title="Bulk update products"
          noun="product"
          items={allProducts}
          selected={selectedProduct}
          onClose={() => setBulkUpdate(false)}
          onSaved={() => setReload((n) => n + 1)}
        />
      )}

      {/* Export Content Modal */}
      {exportContent && filteredProducts.length > 0 && (
        <div className="inset-0 fixed bg-black bg-opacity-60 z-50 flex justify-center items-center">
          <ExportContent
            metadata={{
              Date: [new Date().toLocaleDateString()],
              Time: [new Date().toLocaleTimeString()],
              category: selectedCategory
                ? [getSelectedCategoryNameById(selectedCategory)]
                : ['All'],
            }}
            data={filteredProducts.map((product, index) => {
              return {
                'S/No': index + 1,
                Name: product.name,
                'Product ID': product._id,
                Availability: `Available in ${product.availability} ${product.availability > 1 ? 'branches' : 'branch'}`,
                Category: product.category?.name,
              };
            })}
            onClose={() => setExportContent(false)}
            title={'Export Products'}
          />
        </div>
      )}
    </div>
  );
};

export default ViewProducts;
