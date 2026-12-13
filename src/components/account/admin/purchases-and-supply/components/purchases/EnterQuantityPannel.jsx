import ErrorInterface from '@/components/account/common/errorInterface';
import React from 'react';
import { FaCheckCircle, FaTimes } from 'react-icons/fa';
import { activePacks, packLabel } from '@/utilities/packs';

// true when the date and time have already gone
const isPast = (value) => new Date(value).getTime() <= Date.now();

const EnterQuantityPannel = ({
  material,
  setMaterial,
  onCloseSelectItemPannel,
  onChangePurchaseRecord,
  purchaseRecord,
  setOpenEnterQuantityPannel,
  setValidationsError = () => {},
}) => {
  const [purchaseDetailError, setPurchaseDetailError] = React.useState(null);
  const unit = material?.unitOfMeasurement ?? '';
  // pack sizes of the material used at the receiving branch; bought in one, quantity = packs x size
  const packs = activePacks(material, purchaseRecord?.destination?._id);
  const pack = packs.find((p) => p._id === material?.packId) || null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setMaterial((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const choosePack = (packId) => {
    const chosen = packs.find((p) => p._id === packId);
    setMaterial((prev) => ({
      ...prev,
      packId: chosen ? chosen._id : '',
      packCount: chosen ? prev.packCount : '',
      quantity:
        chosen && Number(prev.packCount) > 0
          ? Number(prev.packCount) * chosen.quantity
          : prev.quantity,
    }));
  };

  const changePackCount = (value) => {
    setMaterial((prev) => ({
      ...prev,
      packCount: value,
      quantity: Number(value) > 0 ? Number(value) * pack.quantity : '',
    }));
  };

  const onUpdatePurchaseItems = (e) => {
    setPurchaseDetailError(null);

    if (pack && !(Number(material.packCount) > 0)) {
      setPurchaseDetailError(`Enter how many ${pack.name} were bought.`);
      return;
    }
    if (!material.quantity || Number(material.quantity) <= 0) {
      setPurchaseDetailError('Please enter valid quantity.');
      return;
    }
    if (!material.totalCost || Number(material.totalCost) <= 0) {
      setPurchaseDetailError('Please enter valid total cost.');
      return;
    }

    //check that expiry date is in the future, if provided
    if (material.expiryDate) {
      if (isPast(material.expiryDate)) {
        setPurchaseDetailError('Error, expiry date cannot be in the past.');
        return;
      }
    }

    let updatedItemsList = [];

    const existingItems = Array.isArray(purchaseRecord?.items)
      ? purchaseRecord.items
      : [];

    const newItem = {
      materialId: material._id || material.materialId || null, // Use the existing materialId if available, otherwise use _id
      name: material.name,
      unitOfMeasurement: material.unitOfMeasurement,
      quantity: Number(material.quantity),
      totalCost: Number(material.totalCost),
      brand: material.brand || null,
      expiryDate: material.expiryDate || null,
      // the pack it came in (optional); packs travel with the item so it can be edited again
      packId: pack ? pack._id : null,
      packCount: pack ? Number(material.packCount) : null,
      packName: pack ? pack.name : null,
      packQuantity: pack ? pack.quantity : null,
      packs: material.packs || [],
    };

    // newest on top, so the item just added is in view
    const addItem = () => {
      updatedItemsList = [newItem, ...existingItems];
    };

    const updateItem = () => {
      updatedItemsList = existingItems.map((item, index) => {
        if (index === material.index) {
          return newItem; // Replace the item at the specified index with the updated item
        }
        return item;
      });
    };

    const isEditingExistingItem =
      material?.isUpdate === true &&
      material?.index !== undefined &&
      material?.index !== null;

    if (isEditingExistingItem) {
      updateItem();
    } else {
      addItem();
    }

    onChangePurchaseRecord('items', updatedItemsList);
    setOpenEnterQuantityPannel(false);
    setValidationsError(null);
    onCloseSelectItemPannel(e); // Close the SelectItemPannel after adding the item
  };

  const onClose = (e) => {
    setOpenEnterQuantityPannel(false);
    // editing or scanned: the list behind was never wanted, close it too
    (material.isUpdate || material.fromScan) && onCloseSelectItemPannel(e);
  };

  return (
    <div className="flex flex-col bg-white w-full h-full overflow-y-auto sm:w-80 sm:h-auto sm:max-h-[90dvh] gap-3 sm:rounded-lg p-4 sm:p-3 pt-12 sm:pt-3 relative">
      {/* Close button */}
      <span
        onClick={onClose}
        title="close"
        className="absolute top-2 right-2 sm:top-0 sm:right-0 p-3 sm:p-2 rounded-full bg-gray-shadow5 hover:bg-error-hover cursor-pointer"
      >
        <FaTimes className="text-text-white" />
      </span>

      <span className="font-semibold text-brand-blue">Item purchased:</span>

      <ul className="flex flex-col my-5 gap-2">
        <li className="font-semibold">
          {material?.name || 'unnamed material'}
        </li>
        {/* Bought in a pack (only when the material has pack sizes) */}
        {packs.length > 0 && (
          <li className="flex flex-col gap-1">
            <label className="text-sm">Bought in (optional):</label>
            <select
              value={pack?._id || ''}
              onChange={(e) => choosePack(e.target.value)}
              className="border-2 border-gray-border rounded-md p-2 sm:p-1 text-base sm:text-sm w-full focus:outline-none focus:ring-2 focus:ring-brand-blue"
            >
              <option value="">Loose / no pack</option>
              {packs.map((p) => (
                <option key={p._id} value={p._id}>
                  {packLabel(p, unit)}
                </option>
              ))}
            </select>
            {pack && (
              <span className="flex flex-row items-center gap-2">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  placeholder={`How many ${pack.name}`}
                  aria-label={`How many ${pack.name}`}
                  value={material?.packCount || ''}
                  onChange={(e) => changePackCount(e.target.value)}
                  className="border-2 border-gray-border rounded-md p-2 sm:p-1 text-base sm:text-sm w-full sm:w-auto min-w-0 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                />
                <span className="text-sm text-brand-blue font-semibold whitespace-nowrap">
                  × {pack.name}
                </span>
              </span>
            )}
          </li>
        )}
        {/* Enter quantity */}
        <li>
          <label className="text-sm">Quantity in {unit}:</label>
          <span className="flex flex-row items-center gap-2">
            <input
              type="number"
              inputMode="decimal"
              placeholder="Enter quantity"
              name="quantity"
              value={material?.quantity || ''}
              onChange={handleChange}
              readOnly={Boolean(pack)}
              title={pack ? 'Worked out from the packs' : undefined}
              className={`border-2 border-gray-border rounded-md p-2 sm:p-1 text-base sm:text-sm w-full sm:w-auto min-w-0 focus:outline-none focus:ring-2 focus:ring-brand-blue ${pack ? 'bg-gray-100' : ''}`}
            />
            <span className="text-sm ml-2 text-brand-blue font-semibold">
              {material?.unitOfMeasurement ?? ''}
            </span>
          </span>
        </li>
        {/* Enter total cost of item */}
        <li>
          <label className="text-sm">Total cost:</label>
          <span className="flex flex-row items-center gap-2">
            <input
              type="number"
              inputMode="decimal"
              placeholder="Enter total cost"
              name="totalCost"
              value={material?.totalCost || ''}
              onChange={handleChange}
              className="border-2 border-gray-border rounded-md p-2 sm:p-1 text-base sm:text-sm w-full sm:w-auto min-w-0 focus:outline-none focus:ring-2 focus:ring-brand-blue"
            />
          </span>
        </li>
        {/* Display unit cost */}
        {material?.totalCost && material?.quantity && (
          <li className="flex flex-row items-center gap-2">
            <label className="text-sm">Cost per unit:</label>
            <span className="font-semibold text-brand-blue">
              {(Number(material.totalCost) / Number(material.quantity)).toFixed(
                2
              )}
            </span>
          </li>
        )}
        {/* Enter brand of item */}
        <li className="flex flex-col gap-1 w-full">
          <label className="text-sm">Brand (optional):</label>
          <span className="flex flex-row items-center gap-2">
            <input
              type="text"
              placeholder="Item Brand"
              name="brand"
              value={material?.brand || ''}
              onChange={handleChange}
              className="border-2 border-gray-border rounded-md p-2 sm:p-1 text-base sm:text-sm w-full sm:w-auto min-w-0 focus:outline-none focus:ring-2 focus:ring-brand-blue"
            />
          </span>
        </li>
        {/* Expiry date */}
        <li>
          <label className="text-sm">Expiry date (optional):</label>
          <span className="flex flex-row items-center gap-2">
            <input
              type="datetime-local"
              placeholder="Enter expiry date and time"
              name="expiryDate"
              value={material?.expiryDate || ''}
              onChange={handleChange}
              className="border-2 border-gray-border rounded-md p-2 sm:p-1 text-base sm:text-sm w-full sm:w-auto min-w-0 focus:outline-none focus:ring-2 focus:ring-brand-blue"
            />
          </span>
        </li>
      </ul>

      {purchaseDetailError && (
        <span className="text-sm font-semibold w-full text-center">
          <ErrorInterface error={purchaseDetailError} />
        </span>
      )}

      <span className="flex flex-row items-center justify-end gap-2">
        <button
          onClick={onUpdatePurchaseItems}
          className={`flex flex-row items-center justify-center gap-2 w-full sm:w-fit p-3 sm:p-2 rounded-md text-text-white ${material?.isUpdate ? 'bg-yellow-500 hover:bg-yellow-400' : 'bg-brand-blue hover:bg-blue-shadow1'}`}
        >
          <FaCheckCircle className="text-white text-lg" />
          {material?.isUpdate ? 'Update Item' : 'Add Item'}
        </button>
      </span>
    </div>
  );
};

export default EnterQuantityPannel;
