import React, { useCallback, useEffect, useRef, useState } from 'react';
import PageDescription from '@/components/account/common/PageDescription';
import { useRouter } from 'next/navigation';
import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '../../../shell/SubHeader';
import SideBar from '../../../shell/SideBar';
import { PURCHASES_AND_SUPPLY_SUBMENUS } from '../PurchasesAndSupplySubMenus';
import {
  FaAdjust,
  FaChevronDown,
  FaEdit,
  FaExchangeAlt,
  FaRegEdit,
  FaShippingFast,
} from 'react-icons/fa';
import { fetchSuppliersByCompanyIdService } from '@/services/purchaseAndSupplyServices';
import SelectSupplierPannel from './SelectSupplierPannel';
import { getAllMaterials } from '@/services/materialServices';
import Spinner from '@/components/account/common/Spinner';
import PurchaseDetails from './PurchaseDetails';
import SelectItemPannel from './SelectItemPannel';
import { savePurchaseRecordService } from '@/services/purchaseAndSupplyServices';
import WarningWithFeedbackModal from '@/components/account/common/WarningWithFeedbackModal';
import { useAccountArea } from '@/utilities/accountArea';
import IssueAfterArrival from '@/components/account/common/shift-issues/IssueAfterArrival';
import { useDraft } from '@/contexts/draftsContext';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import SupplierForm from '../suppliers/SupplierForm';

const EMPTY_FORM = {
  supplierId: '',
  vendorName: '',
  destination: '',
  date: null,
  purchaseId: '',
  items: [],
};

const NewPurchaseRecord = ({ pageDescription }) => {
  const { menus, to, manager } = useAccountArea();
  const [openSidebar, setOpenSidebar] = React.useState(false);
  const [suppliers, setSuppliers] = React.useState([]);
  const [materials, setMaterials] = useState([]);
  // the form is kept as a draft (drafts context): leaving the page or reloading loses nothing
  const [selectedSupplier, setSelectedSupplier, clearSupplier, draftReady] =
    useDraft('purchase.supplier', null);
  const [openSupplierSelectPannel, setOpenSupplierSelectPannel] =
    React.useState(false);
  const [openSelectItemPannel, setOpenSelectItemPannel] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [openEnterQuantityPannel, setOpenEnterQuantityPannel] = useState(false);
  const [loading, setLoading] = React.useState(false);
  const [purchaseRecord, setPurchaseRecord, clearRecord] = useDraft(
    'purchase.record',
    EMPTY_FORM
  );
  const [addingSupplier, setAddingSupplier] = useState(false);
  const [confirm, confirmModal] = useConfirm();
  const [openSavePurchaseRecordModal, setOpenSavePurchaseRecordModal] =
    useState(false);

  const [validationsError, setValidationsError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [lastSearchTerm, setLastSearchTerm] = useState('');
  const [searchMessage, setSearchMessage] = useState(
    'Enter at least 3 characters and click search, or select open market...'
  );
  const [successMessage, setSuccessMessage] = useState(null);
  // a shift open at the receiving branch: offer to issue some of it to the work station
  const [arrival, setArrival] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
  });
  const router = useRouter();
  const OPEN_MARKET_ID = 'open_market';

  //Fetch company materials data on component mount
  useEffect(() => {
    const fetchMaterials = async () => {
      try {
        setLoading(true);
        const response = await getAllMaterials();

        if (response.error) {
          setMaterials([]);
          return;
        }

        setMaterials(response.data);
      } catch (err) {
        console.error(err, 'error fetching materials');
      } finally {
        setLoading(false);
      }
    };

    fetchMaterials();
  }, []);

  // Fetch suppliers data on component mount
  const fetchSuppliers = async (page = 1, term = searchTerm) => {
    // empty: list them all; otherwise at least 3 characters
    if (term.length > 0 && term.length < 3) {
      setSearchMessage('Enter at least 3 characters to search');
      return;
    }

    try {
      console.log('Params for fetchSuppliers:', {
        searchTerm: term,
        lastSearchTerm: lastSearchTerm,
        page: page,
      });

      setLoading(true);
      const response = await fetchSuppliersByCompanyIdService({
        searchTerm: term,
        page,
      });

      if (response.data && response.data.suppliers) {
        setSuppliers(response.data.suppliers);
        if (response.data.suppliers.length === 0) {
          setSearchMessage(
            term
              ? `No suppliers match "${term}".`
              : manager
                ? 'No suppliers yet. Choose open market, or ask an admin to add your suppliers.'
                : 'No suppliers yet. Choose open market, or add a new supplier.'
          );
        }
        setPagination(response.data.pagination);
        setLastSearchTerm(term);
        return;
      }

      setSuppliers([]);
      setSearchMessage(
        response.error || 'Error fetching suppliers, please try again'
      );
    } catch (err) {
      console.error(err, 'error fetching suppliers');
    } finally {
      setLoading(false);
    }
  };

  // the picker lists every supplier straight away (once), before any search
  const listedSuppliers = useRef(false);
  const showSupplierPicker = () => {
    setOpenSupplierSelectPannel(true);
    if (!listedSuppliers.current) {
      listedSuppliers.current = true;
      fetchSuppliers(1, '');
    }
  };

  const openSelectSupplierPannel = (e) => {
    e.stopPropagation();
    showSupplierPicker();
  };

  const closeSelectSupplierPannel = (e) => {
    e.stopPropagation();
    setOpenSupplierSelectPannel(false);
  };

  const onCloseSelectItemPannel = (e) => {
    e.stopPropagation();
    setOpenSelectItemPannel(false);
  };

  const onOpenSelectItemPannel = (e) => {
    e.stopPropagation();
    setOpenSelectItemPannel(true);
  };

  const onChangePurchaseRecord = useCallback(
    (field, value) => {
      setPurchaseRecord((prev) => ({
        ...prev,
        [field]: value,
      }));
    },
    [setPurchaseRecord]
  );

  const resetForm = () => {
    setPurchaseRecord(EMPTY_FORM);
  };

  const startOver = async () => {
    const yes = await confirm({
      title: 'Start a new purchase?',
      message:
        'The supplier and every item entered so far will be cleared from this form.',
      confirmText: 'Clear the form',
      danger: true,
    });
    if (!yes) return;
    clearRecord();
    clearSupplier();
    setValidationsError(null);
  };

  // a scanned barcode: open the item with its pack (a box barcode) ready, for the cost
  const handleScanned = (material, pack) => {
    setSelectedMaterial({
      ...material,
      unitOfMeasurement: material.unitOfMeasurement?.name || '',
      packId: pack ? pack._id : '',
      packCount: pack ? 1 : '',
      quantity: pack ? pack.quantity : '',
      fromScan: true,
    });
    setOpenSelectItemPannel(true);
    setOpenEnterQuantityPannel(true);
  };

  // rows from the Excel template, already checked; newest on top like the rest
  const handleAddItems = (items) => {
    setPurchaseRecord((prev) => ({
      ...prev,
      items: [...[...items].reverse(), ...(prev.items || [])],
    }));
    setValidationsError(null);
  };

  const handleEditItem = (e, itemIndex) => {
    e.stopPropagation();
    //find the item to edit in the purchaseRecord.items array
    const item = purchaseRecord?.items[itemIndex] || null;

    if (item && item.materialId) {
      // a copy: the saved draft item is not marked
      setSelectedMaterial({ ...item, isUpdate: true, index: itemIndex });
      onOpenSelectItemPannel(e); // Open the SelectItemPannel for editing
      setOpenEnterQuantityPannel(true); // Open the EnterQuantityPannel for editing
    }
  };

  const handleDeleteItem = (e, itemIndex) => {
    e.stopPropagation();

    const deletePurchaseItem = () => {
      const updatedItems =
        purchaseRecord?.items?.filter((_, index) => index !== itemIndex) || [];
      onChangePurchaseRecord('items', updatedItems);
    };

    itemIndex !== undefined &&
      purchaseRecord?.items[itemIndex] &&
      deletePurchaseItem();
  };

  const closeConfirmSavePurchaseModal = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setOpenSavePurchaseRecordModal(false);
  };

  const onOKClick = () => {
    setOpenSavePurchaseRecordModal(false);
    setErrorMessage(null);
    setSuccessMessage(null);

    router.push(to('/pages/account/admin/purchases'));
  };

  const handleSavePurchaseRecord = async () => {
    try {
      setLoading(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      const { data, error } = await savePurchaseRecordService(purchaseRecord);

      if (data) {
        setErrorMessage(null);
        setSuccessMessage(data.message || 'Purchase record saved successfully');
        setArrival({
          branch: purchaseRecord.destination,
          items: (purchaseRecord.items || []).map((i) => ({
            material: i.materialId,
            quantity: i.quantity,
          })),
          source: data.data?._id
            ? { kind: 'purchase', id: data.data._id }
            : undefined,
        });
        clearRecord(); // saved: the draft is done
        clearSupplier();
        return;
      }

      if (error) {
        setErrorMessage(error);
        console.error(error);
        return;
      }
    } catch (err) {
      console.error('Error saving purchase record', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !draftReady) return <Spinner />;

  return (
    <div className="h-full w-full relative">
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title={'Enter New Purchase Record'} />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full relative">
        <div className="min-w-fit">
          <SideBar
            selectedSubMenu="new-purchase"
            sideBarSubmenus={menus(PURCHASES_AND_SUPPLY_SUBMENUS)}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>

        <div className="flex flex-col w-full min-w-0 relative p-1 text-text-gray">
          <div className="bg-white p-3 md:p-5 mx-1 md:mx-5 my-2 rounded-md flex flex-col gap-3">
            {/* Select supplier */}
            {!selectedSupplier ? (
              <div className="flex flex-row items-center w-full h-full gap-10 py-10 md:py-0">
                <div
                  onClick={(e) => openSelectSupplierPannel(e)}
                  className="flex flex-col justify-center items-center w-full gap-1"
                >
                  <label className="font-semibold text-sm text-text-black">
                    Select purchase supplier
                  </label>

                  <div className="h-11 md:h-8 px-2 border border-gray-border rounded-md flex flex-row items-center w-full">
                    <span className="flex flex-row justify-between items-center gap-5 w-full cursor-pointer">
                      <span>Select supplier</span>
                      <FaChevronDown />
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <span className="text-sm text-brand-blue">Purchase from</span>

                <span className="flex flex-row items-center gap-2 font-semibold">
                  <span className="bg-brand-blue p-1 rounded-full">
                    <FaShippingFast className="text-text-white text-lg" />
                  </span>
                  <span>{selectedSupplier?.name || 'unnamed supplier'}</span>
                </span>
                {/* change supplier button */}
                <span className="flex flex-wrap items-center gap-2">
                  <span
                    onClick={showSupplierPicker}
                    title="change supplier"
                    className="font-thin text-xs w-fit bg-error text-text-white py-1.5 px-3 md:py-0.5 md:px-1 rounded-full shadow-black shadow-md cursor-pointer hover:bg-red-400 hover:text-text-black flex flex-row gap-2"
                  >
                    <span>change supplier</span>
                    <FaExchangeAlt />
                  </span>
                  <button
                    type="button"
                    onClick={startOver}
                    className="text-xs underline text-text-gray hover:text-error"
                  >
                    Clear the form
                  </button>
                </span>

                {/* Vendor name for open market */}
                {selectedSupplier &&
                  selectedSupplier._id &&
                  selectedSupplier._id === OPEN_MARKET_ID && (
                    <div className="flex flex-col justify-start w-auto gap-1 my-1 md:mx-5">
                      <label className="text-text-black text-sm font-semibold">
                        Vendor name <span className="text-error">*</span>
                      </label>
                      <input
                        type="text"
                        value={purchaseRecord?.vendorName || ''}
                        onChange={(e) =>
                          onChangePurchaseRecord('vendorName', e.target.value)
                        }
                        placeholder="enter vendor / supplier name..."
                        className="py-1 border border-gray-border rounded-md px-2 focus:outline-brand-blue"
                      />
                    </div>
                  )}
              </div>
            )}

            <hr />

            {/* If Selected supplier on the order, show purchase details */}
            {selectedSupplier && (
              <PurchaseDetails
                loading={loading}
                setLoading={setLoading}
                purchaseRecord={purchaseRecord}
                resetForm={resetForm}
                onChangePurchaseRecord={onChangePurchaseRecord}
                onOpenSelectItemPannel={onOpenSelectItemPannel}
                onEditItemClick={handleEditItem}
                onDeleteItemClick={handleDeleteItem}
                materials={materials}
                onScanned={handleScanned}
                onAddItems={handleAddItems}
                setOpenSavePurchaseRecordModal={setOpenSavePurchaseRecordModal}
                closeConfirmSavePurchaseModal={closeConfirmSavePurchaseModal}
                validationsError={validationsError}
                setValidationsError={setValidationsError}
              />
            )}

            {openSupplierSelectPannel && (
              <div
                onClick={(e) => closeSelectSupplierPannel(e)}
                className="inset-0 fixed bg-black bg-opacity-50 z-50 flex justify-center items-center "
              >
                <SelectSupplierPannel
                  loading={loading}
                  OPEN_MARKET_ID={OPEN_MARKET_ID}
                  setPurchaseRecord={setPurchaseRecord}
                  suppliers={suppliers}
                  searchTerm={searchTerm}
                  setSearchTerm={setSearchTerm}
                  lastSearchTerm={lastSearchTerm}
                  searchMessage={searchMessage}
                  setSelectedSupplier={setSelectedSupplier}
                  setOpenSupplierSelectPannel={setOpenSupplierSelectPannel}
                  fetchSuppliers={fetchSuppliers}
                  pagination={pagination}
                  setPagination={setPagination}
                  onAddSupplier={manager ? null : () => setAddingSupplier(true)}
                />
              </div>
            )}

            {openSelectItemPannel && (
              <div
                onClick={onCloseSelectItemPannel}
                className="inset-0 fixed bg-black bg-opacity-50 z-50 flex justify-center items-center "
              >
                <SelectItemPannel
                  onCloseSelectItemPannel={onCloseSelectItemPannel}
                  materials={materials}
                  setMaterials={setMaterials}
                  onChangePurchaseRecord={onChangePurchaseRecord}
                  purchaseRecord={purchaseRecord}
                  selectedMaterial={selectedMaterial}
                  setSelectedMaterial={setSelectedMaterial}
                  openEnterQuantityPannel={openEnterQuantityPannel}
                  setOpenEnterQuantityPannel={setOpenEnterQuantityPannel}
                  validationsError={validationsError}
                  setValidationsError={setValidationsError}
                />
              </div>
            )}
          </div>

          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>

      {openSavePurchaseRecordModal && (
        <div className="inset-0 fixed bg-black bg-opacity-50 z-50 flex justify-center items-center ">
          <WarningWithFeedbackModal
            warningMessage={
              'Are you sure your data is correct, and you want to save this purchase record? '
            }
            subText={
              'Only admin can make a change to this purchase, after you have submitted'
            }
            title={'Save purchase record?'}
            buttonStyle={`bg-brand-green hover:bg-green-shadow1`}
            button2Style={`bg-error hover:bg-error`}
            onClose={closeConfirmSavePurchaseModal}
            onConfirm={handleSavePurchaseRecord}
            onOKClick={onOKClick}
            responseErrors={[errorMessage]}
            responseMessages={[successMessage]}
            loading={loading}
            confirmationText={'Confirm'}
          />
        </div>
      )}
      <IssueAfterArrival arrival={arrival} onClose={() => setArrival(null)} />
      {addingSupplier && (
        <SupplierForm
          onClose={() => setAddingSupplier(false)}
          onSaved={(supplier) => {
            setAddingSupplier(false);
            if (!supplier) return;
            setSelectedSupplier(supplier);
            setPurchaseRecord((prev) => ({
              ...prev,
              supplierId: supplier._id,
              vendorName: '',
            }));
            setOpenSupplierSelectPannel(false);
          }}
        />
      )}
      {confirmModal}
    </div>
  );
};

export default NewPurchaseRecord;
