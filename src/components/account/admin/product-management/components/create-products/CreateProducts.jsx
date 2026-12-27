import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import React from 'react';
import ProductManagementSidebar from '../ProductManagementSidebar';
import PageDescription from '@/components/account/common/PageDescription';
import { useCreateProducts } from '@/contexts/createProductsContext';
import CreateProductForm from './CreateProductForm';
import SetPrices from './SetPrices';
import SelectComponents from './SelectComponents';
import ProductReview, { ProductPreview } from '../product-editor/ProductReview';
import {
  duplicateNames,
  duplicateBarcodes,
  prepFields,
} from '../product-editor/productChecks';
import { useAuth } from '@/contexts/authContext';
import { getAllBranchBandsByCompanyId } from '@/services/branchServices';
import { getAllTaxBandsByCompanyId } from '@/services/taxBandServices';
import {
  createOrUpdateProductService,
  getAllProductCategoriesByCompanyIdService,
} from '@/services/productsServices';
import { getAllMaterials } from '@/services/materialServices';
import Spinner from '@/components/account/common/Spinner';
import SuccessModal from '@/components/account/common/SuccessModal';
import { getCompanyDetails } from '@/services/companyServices';

const CreateProducts = ({ pageDescription }) => {
  const selectedSubMenu = {
    name: 'Create New Product',
    link: '/create-new-product',
  };

  const { products, setProducts, emptyForm } = useCreateProducts(); // global state for products to be created
  const [openSidebar, setOpenSidebar] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [productCategories, setProductCategories] = React.useState([]);
  const [openIndex, setOpenIndex] = React.useState(0); // the card being worked on
  const [editing, setEditing] = React.useState(null); // { index, type: 'components' | 'price' }
  const [reviewing, setReviewing] = React.useState(false);
  const [showErrors, setShowErrors] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const cardRefs = React.useRef([]);
  const { user } = useAuth();
  const [bands, setBands] = React.useState([]);
  const [taxBands, setTaxBands] = React.useState([]);
  const [bandsError, setBandsError] = React.useState({});
  const [materials, setMaterials] = React.useState([]);
  const [error, setError] = React.useState([]);
  const [success, setSuccess] = React.useState(false);
  const [createdCount, setCreatedCount] = React.useState(0);
  const [companyDetails, setCompanyDetails] = React.useState(null);

  //fetch all materials
  React.useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const response = await getAllMaterials();
        if (response.error) {
          console.error('Error fetching materials', response.error);
          return;
        }
        if (response?.data) {
          setMaterials(response.data || []);
        }
      } catch (error) {
        console.error('Error fetching materials', error);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  //fetch product categories
  React.useEffect(() => {
    const fetchCategories = async () => {
      setLoading(true);
      try {
        const response = await getAllProductCategoriesByCompanyIdService();
        if (response.error) {
          console.error('Error fetching product categories', response.error);
          return;
        }
        if (response?.data) {
          setProductCategories(response.data);
        }
      } catch (error) {
        console.error('Error fetching product categories', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, []);

  //fetch all store price bands
  React.useEffect(() => {
    const fetchBands = async () => {
      try {
        setLoading(true);
        const response = await getAllBranchBandsByCompanyId(user?.company);
        if (response.error) {
          setBandsError(response.error);
        }

        if (response?.data) {
          setBands(response.data);
        }
      } catch (error) {
        console.error('Error fetching price bands', error);
        setBandsError(error);
      } finally {
        setLoading(false);
      }
    };

    fetchBands();
  }, [user?.company]);

  //fetch all store tax bands
  React.useEffect(() => {
    const fetchBands = async () => {
      try {
        setLoading(true);
        const response = await getAllTaxBandsByCompanyId();
        if (response.error) {
          setBandsError(response.error);
        }

        if (response?.data) {
          setTaxBands(response.data);
        }
      } catch (error) {
        console.error('Error fetching price bands', error);
        setBandsError(error);
      } finally {
        setLoading(false);
      }
    };

    fetchBands();
  }, [user?.company]);

  //fetch company details
  React.useEffect(() => {
    if (user && user.company) {
      // Fetch company details based on user.company
      const fetchCompanyDetails = async () => {
        try {
          const response = await getCompanyDetails();
          if (response?.data) {
            setCompanyDetails(response.data);
          } else if (response?.error) {
            console.error('Error fetching company details:', response.error);
          }
        } catch (error) {
          console.error('Error fetching company details:', error);
        }
      };

      fetchCompanyDetails();
    }
  }, [user, setCompanyDetails]);

  // duplicate names in the batch block creating (the server keys pictures by name)
  const dupes = duplicateNames(products);
  const barcodeDupes = duplicateBarcodes(products);
  const extraIssues = (index) => [
    ...(dupes.has((products[index]?.name || '').trim().toLowerCase())
      ? [
          {
            section: 'basics',
            label: 'Another product in this batch has this name',
            blocking: true,
          },
        ]
      : []),
    ...(barcodeDupes.has((products[index]?.barcode || '').trim())
      ? [
          {
            section: 'basics',
            label: 'Another product in this batch has this barcode',
            blocking: true,
          },
        ]
      : []),
  ];

  const openReview = () => {
    setError([]);
    setShowErrors(true);
    setReviewing(true);
  };

  // from the review: go to what needs fixing
  const fixIssue = (index, section) => {
    setReviewing(false);
    setOpenIndex(index);
    if (section === 'components' || section === 'price') {
      setEditing({ index, type: section });
    } else {
      setTimeout(
        () =>
          cardRefs.current[index]?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          }),
        60
      );
    }
  };

  const handleCreateProduct = async () => {
    setCreating(true);
    setError([]);
    setSuccess(false);

    // Create FormData object
    const formData = new FormData();

    // Format and append each product individually
    const formattedProducts = products.map((product) => ({
      _id: product._id,
      name: product.name,
      description: product.description || '',
      barcode: (product.barcode || '').trim(),
      ...prepFields(product),
      category: product.category,

      //Format components.
      components: (product.components || []).map((comp) => ({
        categoryName: comp.categoryName || '',
        isOptional: comp.isOptional || false,
        materialChoices: (comp.materialChoices || []).map((mc) => ({
          material: mc.material,
          quantity: mc.quantity || 1,
          additionalPrice: (mc.additionalPrice || []).map((ap) => ({
            band: ap.band,
            price: Number(ap.price) || 0,
            effectiveDate: ap.effectiveDate || new Date().toISOString(),
          })),
        })),
      })),

      // Format pricing
      pricing: (product.pricing || []).map((p) => ({
        band: p.band,
        price: Number(p.price) || 0,
        effectiveDate: p.effectiveDate || new Date().toISOString(),
      })),

      // productTax formatted to backend expected
      productTax: (product.productTax || []).map((tax) => ({
        taxBand: tax.taxBand,
        isTaxExcluded: tax.isTaxExcluded ?? false,
        taxDetails: [
          {
            taxPercentage: Number(tax.taxPercentage) || 0,
            additionalTaxAmount: Number(tax.additionalTaxAmount) || 0,
            effectiveDate: tax.effectiveDate || new Date().toISOString(),
          },
        ],
      })),
    }));

    // Attach products array as JSON string
    formData.append('products', JSON.stringify(formattedProducts));

    // Attach image files using product names as keys (matching controller expectation)
    products.forEach((product) => {
      if (product.image && product.image.file) {
        formData.append(product.name, product.image.file); // Use product name as key
      }
    });

    try {
      const { data, error } = await createOrUpdateProductService(formData);

      if (error) {
        setError([
          error ||
            'An error occurred while creating products, please try again.',
        ]);
      } else if (data) {
        setSuccess(true);
        setReviewing(false);
        setShowErrors(false);
        setCreatedCount(products.length);
        setProducts([emptyForm]);
        setOpenIndex(0);
      }
    } catch (error) {
      console.error('Error creating products:', error);
      setError([
        error || 'An error occurred while creating products, please try again.',
      ]);
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return <Spinner />;
  }

  const openProduct = products[openIndex];
  const editingProduct = editing ? products[editing.index] : null;

  return (
    <div className="relative bg-background-1">
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title={'Create a Product'} />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full relative">
        <div className="min-w-fit md:absolute md:top-0 md:z-10">
          <ProductManagementSidebar
            selectedSubMenu={selectedSubMenu}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col h-full w-full">
          <div className="p-2 md:p-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-5 items-start">
            <CreateProductForm
              products={products}
              setProducts={setProducts}
              productCategories={productCategories}
              emptyForm={emptyForm}
              bands={bands}
              taxBands={taxBands}
              materials={materials}
              companyDetails={companyDetails}
              openIndex={openIndex}
              setOpenIndex={setOpenIndex}
              onEdit={(index, type) => setEditing({ index, type })}
              onReview={openReview}
              showErrors={showErrors}
              cardRefs={cardRefs}
            />

            {/* wide screens: the open product as the sales point will show it */}
            <aside className="hidden lg:block sticky top-20 rounded-xl border border-gray-border bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-text-gray uppercase tracking-wide mb-3">
                Preview
                {products.length > 1 && openProduct
                  ? ` · product ${openIndex + 1}`
                  : ''}
              </p>
              {openProduct ? (
                <ProductPreview
                  product={openProduct}
                  bands={bands}
                  taxBands={taxBands}
                  materials={materials}
                  companyDetails={companyDetails}
                  compact
                />
              ) : (
                <p className="text-sm text-text-gray">
                  Open a product to preview it.
                </p>
              )}
            </aside>
          </div>
          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>

      {editing?.type === 'components' && editingProduct && (
        <SelectComponents
          products={products}
          setProducts={setProducts}
          productIndex={editing.index}
          materials={materials}
          bands={bands}
          closeComponentsDropdown={() => setEditing(null)}
        />
      )}
      {editing?.type === 'price' && editingProduct && (
        <SetPrices
          products={products}
          setProducts={setProducts}
          productIndex={editing.index}
          bands={bands}
          taxBands={taxBands}
          bandsError={bandsError}
          setBandsError={setBandsError}
          companyDetails={companyDetails}
          materials={materials}
          closePriceDropdown={() => setEditing(null)}
        />
      )}

      {/* the review replaces "Are you sure?" */}
      {reviewing && (
        <ProductReview
          products={products}
          bands={bands}
          taxBands={taxBands}
          materials={materials}
          companyDetails={companyDetails}
          extraIssues={extraIssues}
          confirmText={
            products.length > 1
              ? `Create ${products.length} products`
              : 'Create product'
          }
          busyText="Creating…"
          busy={creating}
          error={Array.isArray(error) ? error.join(' ') : error}
          onConfirm={handleCreateProduct}
          onClose={() => setReviewing(false)}
          onFix={fixIssue}
        />
      )}

      {/* Success Modal */}
      {success && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black bg-opacity-70">
          <SuccessModal
            message={`Product${createdCount > 1 ? 's' : ''} created successfully!`}
            subText={`You can view ${createdCount > 1 ? 'them' : 'it'} in the Products section.`}
            title={'Success'}
            buttonStyle={`bg-brand-blue text-white hover:bg-blue-shadow4`}
            onClose={() => {
              setSuccess(false);
              setError([]);
            }}
            buttonText={`OK`}
          />
        </div>
      )}
    </div>
  );
};

export default CreateProducts;
