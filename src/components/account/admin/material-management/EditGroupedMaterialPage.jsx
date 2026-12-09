import React from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { getGroupedMaterialById } from '@/services/materialServices';
import EditGroupedMaterial from './components/groupedMaterials/EditGroupedMaterial';
import { PageAccessRequirement } from '../../common/PageAccessRequirement';

const EditGroupedMaterialPage = () => {
  const pageDescription =
    'The Edit Prepared Material page allows you to modify the details of prepared materials in your store(s). Prepared materials are collections of individual materials that are managed together. You can update prepared material information, change categories and units, and save the changes. These materials will not be available for sales over the counter, ensuring they are used exclusively for specific purposes or internal processes. Additionally, you can upload an image of the prepared material to provide a visual reference, making it easier to identify and manage within your inventory.';

  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  const router = useRouter();
  const [materialData, setMaterialData] = React.useState({});

  React.useEffect(() => {
    // Fetch material data by id
    if (id) {
      const fetchGroupedMaterialData = async () => {
        const response = await getGroupedMaterialById(id);
        if (response.data) {
          setMaterialData(response.data);
        } else {
          router.push(
            '/pages/account/admin/manage-materials/view-grouped-materials'
          );
        }
      };
      fetchGroupedMaterialData();
    }
  }, [id, router]);

  React.useEffect(() => {
    if (!id) {
      router.push(
        '/pages/account/admin/manage-materials/view-grouped-materials'
      );
    }
  }, [id, router]);

  const accessCheckFailed = PageAccessRequirement(
    'admin',
    'Materials_Management'
  );

  if (accessCheckFailed) {
    return accessCheckFailed;
  }

  return (
    <>
      {id ? (
        <div className="flex flex-row gap-0 bg-background-1 w-full h-full">
          <div className="w-full h-full overflow-y-auto ">
            <EditGroupedMaterial
              materialData={materialData}
              pageDescription={pageDescription}
            />
          </div>
        </div>
      ) : null}
    </>
  );
};

export default EditGroupedMaterialPage;
