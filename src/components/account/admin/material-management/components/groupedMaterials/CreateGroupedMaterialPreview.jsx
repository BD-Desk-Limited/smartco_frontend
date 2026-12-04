import React from 'react';
import Image from 'next/image';
import Button from '@/components/account/common/Button';
import ErrorInterface from '@/components/account/common/errorInterface';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { formatShelfLife } from '@/utilities/shelfLife';

const CreateGroupedMaterialsPreview = ({
  formData,
  setFormData,
  allMaterials,
  setShowReview,
  handleDeleteMaterial,
}) => {
  const [previewError, setPreviewError] = React.useState(null);

  const handleSave = () => {
    setPreviewError(null);
    if (
      !formData?.name ||
      !formData?.description ||
      !formData?.category ||
      !formData?.unit
    ) {
      setPreviewError(
        `please fill in all fields: ${
          !formData?.name
            ? 'name'
            : !formData?.description
              ? 'description'
              : !formData?.category
                ? 'category'
                : !formData?.unit
                  ? 'unit'
                  : ''
        } is not filled`
      );
      return;
    }

    if (formData?.components?.length < 2) {
      setPreviewError(
        'Please select at least two component materials to create a prepared material'
      );
      return;
    }
    setShowReview(true);
  };

  return (
    <div className="bg-white w-full lg:w-[40%] p-3 md:p-5 rounded-md md:m-5 flex flex-col gap-5 text-text-gray border border-brand-gray">
      <h2 className="font-semibold text-md">Prepared Material Summary</h2>
      <div className="flex flex-col gap-1 text-sm">
        <p className="font-bold text-md">
          <span>{formData?.name}</span>
        </p>
        <p>
          <span>Category: </span>
          <span className="font-semibold">{formData?.category}</span>
        </p>
        <p>
          <span>Unit of measurement: </span>
          <span className="font-semibold">{formData?.unit}</span>
        </p>
        <p>
          <span>Material Type: </span>
          <span className="font-semibold">{formData?.materialType}</span>
        </p>
        <p>
          <span>Shelf life: </span>
          <span className="font-semibold">
            {formatShelfLife(formData?.shelfLifeMinutes) || 'not set'}
          </span>
        </p>
        <p className="max-h-28 max-w-[100%] overflow-y-auto scrollbar-thin p-2 italic">
          <span className="">{formData?.description}</span>
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="text-sm">Component Materials</h3>
        <ResponsiveTable
          align="left"
          dense
          maxHeightClass="md:max-h-72"
          getRowKey={(_, i) => i}
          rows={formData?.components || []}
          emptyMessage="No component materials yet."
          columns={[
            {
              key: 'material',
              header: 'Material',
              mobile: 'title',
              cell: (m) =>
                (allMaterials || []).find((x) => x._id === m.id)?.name,
            },
            {
              key: 'qty',
              header: 'Quantity',
              mobile: 'badge',
              cell: (m) =>
                `${m.quantity} ${(allMaterials || []).find((x) => x._id === m.id)?.unitOfMeasurement?.name || ''}`,
            },
          ]}
          actions={(m) => (
            <button
              type="button"
              onClick={() => handleDeleteMaterial(m.id)}
              title="Delete material"
              aria-label="Delete material"
              className="hover:opacity-70"
            >
              <Image src={'/assets/delete.png'} width={20} height={20} alt="" />
            </button>
          )}
          actionsHeader=""
        />
      </div>

      {previewError && <ErrorInterface error={previewError} />}

      {formData?.components?.length > 1 && (
        <div className="flex flex-row justify-center gap-2">
          <Button
            onClick={handleSave}
            text={'Submit'}
            buttonStyle={'bg-brand-blue text-white px-3 py-1 rounded-md'}
          />
          <Button
            onClick={() => setFormData({ ...formData, components: [] })}
            text={'Clear'}
            buttonStyle={'bg-red-500 text-white px-3 py-1 rounded-md'}
          />
        </div>
      )}
    </div>
  );
};

export default CreateGroupedMaterialsPreview;
