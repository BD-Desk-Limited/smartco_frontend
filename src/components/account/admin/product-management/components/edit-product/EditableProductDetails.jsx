import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import React from 'react';
import ProductManagementSidebar from '../ProductManagementSidebar';
import PageDescription from '@/components/account/common/PageDescription';
import { useAuth } from '@/contexts/authContext';
import { getAllBranchBandsByCompanyId } from '@/services/branchServices';
import { getAllTaxBandsByCompanyId } from '@/services/taxBandServices';
import {
  createOrUpdateProductService,
  getAllProductCategoriesByCompanyIdService,
  getProductByIdService,
} from '@/services/productsServices';
import { getAllMaterials } from '@/services/materialServices';
import Spinner from '@/components/account/common/Spinner';
import SuccessModal from '@/components/account/common/SuccessModal';
import { getCompanyDetails } from '@/services/companyServices';
import { useRouter, useSearchParams } from 'next/navigation';
import SetPrices from '../create-products/SetPrices';
import SelectComponents from '../create-products/SelectComponents';
import ProductCard from '../product-editor/ProductCard';
import { prepFields } from '../product-editor/productChecks';
import ProductReview, { ProductPreview } from '../product-editor/ProductReview';

const EditableProductDetails = ({ pageDescription }) => {
  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  const router = useRouter();

  const [openSidebar, setOpenSidebar] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [productCategories, setProductCategories] = React.useState([]);
  const [product, setProduct] = React.useState(null);
  const { user } = useAuth();
  const [bands, setBands] = React.useState([]);
  const [taxBands, setTaxBands] = React.useState([]);
  const [bandsError, setBandsError] = React.useState({});
  const [materials, setMaterials] = React.useState([]);
  const [error, setError] = React.useState([]);
  const [reviewing, setReviewing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [showErrors, setShowErrors] = React.useState(false);
  const [saved, setSaved] = React.useState(null); // the product as loaded / last saved (JSON)
  const [success, setSuccess] = React.useState(false);
  const [companyDetails, setCompanyDetails] = React.useState(null);

  const [openPriceOverlay, setOpenPriceOverlay] = React.useState(false);
  const [openComponentsOverlay, setOpenComponentsOverlay] =
    React.useState(false);

  const selectedSubMenu = {
    name: 'View All Products',
    link: '/',
  };

  // Fetch product details
  React.useEffect(() => {
    const fetchProduct = async () => {
      if (!id) {
        router.push('/pages/account/admin/product-management');
        return;
      }
      setLoading(true);
      try {
        const response = await getProductByIdService(id);
        if (response.error) {
          console.error('Error fetching product', response.error);
          router.push('/pages/account/admin/product-management');
          return;
        }
        if (response.data) {
          const p = response.data;
          const loaded = {
            _id: p._id,
            name: p.name || '',
            description: p.description || '',
            barcode: p.barcode || '',
            madeToOrder: Boolean(p.madeToOrder),
            prepMinutes: p.prepMinutes || '',
            category: p?.category?.name || '',
            image: p.imageURL ? { file: null, url: p.imageURL } : null,
            pricing: (p.pricing || []).map((band) => ({
              band: band.band,
              price: band.price,
            })),
            productTax: (p.productTax || []).map((tax) => ({
              isTaxExcluded: tax.isTaxExcluded || false,
              taxBand: tax?.taxBand?._id,
              taxPercentage: tax?.taxDetails.taxPercentage || 0,
              additionalTaxAmount: tax?.taxDetails.additionalTaxAmount || 0,
              effectiveDate: tax?.taxDetails.effectiveDate || new Date(),
            })),
            components: (p.components || []).map((comp) => ({
              categoryName: comp?.categoryName || '',
              isOptional: Boolean(comp?.isOptional),
              materialChoices: (comp.materialChoices || []).map((choice) => ({
                material: choice?.material?._id,
                quantity: choice?.quantity || 0,
                additionalPrice: (choice?.additionalPrice || []).map((add) => ({
                  band: add.band,
                  price: add.price || 0,
                })),
              })),
            })),
          };
          setProduct(loaded);
          setSaved(JSON.stringify(loaded));
        }
      } catch (e) {
        console.error('Unhandled error fetching product', e);
        router.push('/pages/account/admin/product-management');
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id, router]);

  // Fetch materials
  React.useEffect(() => {
    const fetchMaterials = async () => {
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
    fetchMaterials();
  }, []);

  // Fetch categories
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

  // Fetch price bands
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

  // Fetch tax bands
  React.useEffect(() => {
    const fetchTaxBands = async () => {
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
        console.error('Error fetching tax bands', error);
        setBandsError(error);
      } finally {
        setLoading(false);
      }
    };
    fetchTaxBands();
  }, [user?.company]);

  // Fetch company details
  React.useEffect(() => {
    if (user && user.company) {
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
  }, [user]);

  // adapters for child components (they expect products[])
  const products = product ? [product] : [];

  const setProducts = React.useCallback((updater) => {
    setProduct((prevProduct) => {
      if (!prevProduct) return prevProduct;

      if (typeof updater === 'function') {
        const next = updater([prevProduct]);
        if (next && next[0]) {
          if (JSON.stringify(next[0]) !== JSON.stringify(prevProduct)) {
            return { ...next[0] };
          }
        }
        return prevProduct;
      } else if (Array.isArray(updater)) {
        if (updater[0]) {
          if (JSON.stringify(updater[0]) !== JSON.stringify(prevProduct)) {
            return { ...updater[0] };
          }
        }
        return prevProduct;
      }

      return prevProduct;
    });
  }, []);
  const productIndex = 0;

  const dirty = Boolean(product && saved && JSON.stringify(product) !== saved);

  const openReview = () => {
    setError([]);
    setShowErrors(true);
    setReviewing(true);
  };

  // from the review: go to what needs fixing
  const fixIssue = (_, section) => {
    setReviewing(false);
    if (section === 'components') setOpenComponentsOverlay(true);
    else if (section === 'price') setOpenPriceOverlay(true);
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateProduct = async () => {
    setSaving(true);
    setError([]);
    setSuccess(false);
    try {
      const formattedProducts = [
        {
          _id: product._id,
          name: product.name,
          description: product.description || '',
          // '' removes the barcode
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
        },
      ];

      const formData = new FormData();
      formData.append('products', JSON.stringify(formattedProducts));

      if (product.image && product.image.file) {
        formData.append(product.name, product.image.file);
      }

      const { data, error: svcError } =
        await createOrUpdateProductService(formData);
      if (svcError) {
        setError([svcError || 'Error updating product.']);
      } else if (data) {
        setSuccess(true);
        setReviewing(false);
        setSaved(JSON.stringify(product));
      }
    } catch (err) {
      console.error('Error updating product:', err);
      setError(['Error updating product, please try again.']);
    } finally {
      setSaving(false);
    }
  };

  if (!product) return <Spinner />;

  return (
    <div className="relative bg-background-1">
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title={'Edit Product'} />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full relative">
        <div className="min-w-fit md:absolute md:top-0 md:z-20">
          <ProductManagementSidebar
            selectedSubMenu={selectedSubMenu}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col h-full w-full">
          <div className="p-2 md:p-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-5 items-start">
            <div className="flex flex-col gap-3 min-w-0">
              <div>
                <h2 className="text-lg font-semibold text-text-black leading-tight break-words">
                  {product.name || 'Unnamed product'}
                </h2>
                <p className="text-xs text-text-gray">ID: {product._id}</p>
              </div>

              <ProductCard
                product={product}
                onChange={(change) =>
                  setProduct((prev) =>
                    typeof change === 'function'
                      ? change(prev)
                      : { ...prev, ...change }
                  )
                }
                categories={productCategories}
                bands={bands}
                taxBands={taxBands}
                materials={materials}
                companyDetails={companyDetails}
                onEditComponents={() => setOpenComponentsOverlay(true)}
                onEditPrice={() => setOpenPriceOverlay(true)}
                showErrors={showErrors}
              />

              {/* appears once something has changed */}
              {dirty && (
                <div className="sticky bottom-0 z-20 -mx-2 md:mx-0 bg-white border-t md:border md:rounded-xl border-gray-border shadow-[0_-4px_12px_rgba(0,0,0,0.06)] px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-sm text-text-black">
                    You have unsaved changes
                  </span>
                  <span className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setProduct(JSON.parse(saved));
                        setShowErrors(false);
                      }}
                      className="h-11 px-4 rounded-lg border border-gray-border text-text-gray hover:bg-gray-shadow10"
                    >
                      Undo
                    </button>
                    <button
                      type="button"
                      onClick={openReview}
                      className="h-11 px-5 rounded-lg bg-brand-blue text-white hover:bg-blue-shadow1"
                    >
                      Review &amp; save
                    </button>
                  </span>
                </div>
              )}
            </div>

            {/* wide screens: as the sales point will show it */}
            <aside className="hidden lg:block sticky top-20 rounded-xl border border-gray-border bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-text-gray uppercase tracking-wide mb-3">
                Preview
              </p>
              <ProductPreview
                product={product}
                bands={bands}
                taxBands={taxBands}
                materials={materials}
                companyDetails={companyDetails}
                compact
              />
            </aside>
          </div>
          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>

      {/* each opens its own window (full screen on phones) */}
      {openComponentsOverlay && (
        <SelectComponents
          products={products}
          setProducts={setProducts}
          productIndex={productIndex}
          materials={materials}
          bands={bands}
          closeComponentsDropdown={() => setOpenComponentsOverlay(false)}
        />
      )}
      {openPriceOverlay && (
        <SetPrices
          products={products}
          setProducts={setProducts}
          productIndex={productIndex}
          bands={bands}
          taxBands={taxBands}
          bandsError={bandsError}
          setBandsError={setBandsError}
          companyDetails={companyDetails}
          materials={materials}
          closePriceDropdown={() => setOpenPriceOverlay(false)}
        />
      )}

      {/* the review replaces "Are you sure?" */}
      {reviewing && (
        <ProductReview
          products={[product]}
          bands={bands}
          taxBands={taxBands}
          materials={materials}
          companyDetails={companyDetails}
          confirmText="Save changes"
          busyText="Saving…"
          busy={saving}
          error={error.join(' ')}
          onConfirm={handleUpdateProduct}
          onClose={() => setReviewing(false)}
          onFix={fixIssue}
        />
      )}

      {/* Success Modal */}
      {success && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black bg-opacity-70">
          <SuccessModal
            message={'Product updated successfully!'}
            subText={'Your changes have been saved.'}
            title={'Success'}
            buttonStyle={'bg-brand-blue text-white hover:bg-blue-shadow4'}
            onClose={() => {
              setSuccess(false);
              setError([]);
              router.push('/pages/account/admin/product-management');
            }}
            buttonText={'OK'}
          />
        </div>
      )}
    </div>
  );
};

export default EditableProductDetails;
