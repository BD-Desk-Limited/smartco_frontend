'use client';
import React from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAccountArea, useAreaAccess } from '@/utilities/accountArea';
import ViewProductDetails from './components/view-product-details/ViewProductDetails';
import { getProductByIdService } from '@/services/productsServices';
import { getAllBranchesByCompanyId } from '@/services/branchServices';
import Spinner from '../../common/Spinner';

const ProductDetailsPage = () => {
  const { to } = useAccountArea();
  const productsPath = to('/pages/account/admin/product-management');
  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  const router = useRouter();
  const [productData, setProductData] = React.useState({});
  const [branches, setBranches] = React.useState([]);
  const [errorMessage, setErrorMessage] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const pageDescription =
    "The Product Details page provides a comprehensive overview of a product, including its name, category, tax information, prices across branch bands, stock status, and other relevant details. It also displays the product's components and any available alternatives for components that have options. Use this page to review all attributes and settings associated with the product, ensuring accurate management and visibility throughout your organization.";

  React.useEffect(() => {
    // Fetch product data by id
    if (id) {
      setLoading(true);
      const fetchProductData = async () => {
        try {
          const response = await getProductByIdService(id);
          if (response.data) {
            setProductData(response.data);
          }
          if (response.error) {
            setErrorMessage(
              'Error fetching product detail. Please try again later'
            );
          }
        } catch (error) {
          console.error('Error fetching product data:', response.error);
        }
      };
      fetchProductData();
      setLoading(false);
    }
  }, [id, router, loading]);

  //get all branches by company id
  React.useEffect(() => {
    if (id) {
      setLoading(true);
      const fetchBranches = async () => {
        const response = await getAllBranchesByCompanyId();
        if (response.data) {
          setBranches(response.data);
        }
        if (response.error) {
          console.error('Error fetching branches:', response.error);
        }
      };
      fetchBranches();
      setLoading(false);
    }
  }, [id, loading]);

  React.useEffect(() => {
    if (!id) {
      router.push(productsPath);
    }
  }, [id, router, loading, productsPath]);

  // Check if the user has access to this page
  const accessCheckFailed = useAreaAccess('Products_Management'); // admins: this access; managers: the manager role
  if (accessCheckFailed) {
    return accessCheckFailed;
  }

  if (loading) {
    return <Spinner />;
  }

  return (
    <>
      {/* grows with its content: the admin layout's main area does the scrolling, so the page
          scrolls under the sticky header instead of being cut off */}
      <div className="flex flex-row gap-0 bg-background-1 min-h-full">
        {errorMessage ? (
          <div className="w-full min-h-[60vh] flex flex-col justify-center items-center gap-3">
            <p className="text-error font-semibold">{errorMessage}</p>{' '}
            <button
              onClick={() => router.push(productsPath)}
              className="p-2 rounded-md text-white bg-brand-blue"
            >
              Back
            </button>
          </div>
        ) : (
          <div className="w-full relative">
            <ViewProductDetails
              pageDescription={pageDescription}
              productData={productData}
              setProductData={setProductData}
              branches={branches}
              setBranches={setBranches}
            />
          </div>
        )}
      </div>
    </>
  );
};

export default ProductDetailsPage;
