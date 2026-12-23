'use client';
import React, { useEffect, useState } from 'react';
import {
  FaEdit,
  FaFileImport,
  FaPlus,
  FaTrash,
  FaTruck,
  FaUndo,
} from 'react-icons/fa';
import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import SideBar from '@/components/account/admin/shell/SideBar';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import Pagination from '@/components/account/common/Pagination';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import { useAccountArea } from '@/utilities/accountArea';
import {
  deleteSupplierService,
  fetchSuppliersByCompanyIdService,
  restoreSupplierService,
} from '@/services/purchaseAndSupplyServices';
import { PURCHASES_AND_SUPPLY_SUBMENUS } from '../PurchasesAndSupplySubMenus';
import SupplierForm from './SupplierForm';
import BulkImport from '@/components/account/common/bulk-update/BulkImport';
import PageDescription from '@/components/account/common/PageDescription';

/*
  Suppliers (super admin, or admins with Purchases & Supply access): add, edit, delete and restore.
  Delete is soft: the supplier can't be picked for new purchases, and past purchases still show it.
*/
const TABS = [
  { key: 'active', label: 'Active' },
  { key: 'deleted', label: 'Deleted' },
];
const PAGE_SIZE = 50;

const Suppliers = ({ pageDescription }) => {
  const { menus } = useAccountArea();
  const [openSidebar, setOpenSidebar] = useState(false);
  const [status, setStatus] = useState('active');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState(null); // {} new, or the supplier
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(null);
  const [importing, setImporting] = useState(false);
  const [confirm, confirmModal] = useConfirm();

  // search a moment after typing stops
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let current = true;
    fetchSuppliersByCompanyIdService({
      searchTerm: query,
      status,
      page,
      limit: PAGE_SIZE,
    }).then(({ data: next, error: failed }) => {
      if (!current) return;
      setError(failed || null);
      setData(next || null);
    });
    return () => {
      current = false;
    };
  }, [query, status, page, reload]);

  const refresh = (message) => {
    setNotice(message);
    setReload((n) => n + 1);
  };

  const remove = async (s) => {
    const yes = await confirm({
      title: `Delete ${s.name}?`,
      message:
        'They will no longer show when recording a purchase. Past purchases from them are kept, and you can restore them from the Deleted tab.',
      confirmText: 'Delete',
      danger: true,
    });
    if (!yes) return;
    setBusy(s._id);
    const { error: failed, message } = await deleteSupplierService(s._id);
    setBusy(null);
    if (failed) return setError(failed);
    refresh(message);
  };

  const restore = async (s) => {
    setBusy(s._id);
    const { error: failed, message } = await restoreSupplierService(s._id);
    setBusy(null);
    if (failed) return setError(failed);
    refresh(message);
  };

  const suppliers = data?.suppliers || [];
  const deleted = status === 'deleted';

  const columns = [
    {
      key: 'name',
      header: 'Supplier',
      align: 'left',
      mobile: 'title',
      cell: (s) => (
        <span className="font-medium capitalize">{s.name || '-'}</span>
      ),
    },
    {
      key: 'contact',
      header: 'Contact person',
      align: 'left',
      cell: (s) => s.contactPerson || '-',
    },
    {
      key: 'phone',
      header: 'Phone',
      align: 'left',
      cell: (s) => s.phone || '-',
    },
    {
      key: 'email',
      header: 'Email',
      align: 'left',
      mobile: 'subtitle',
      cell: (s) => s.email || '-',
    },
    {
      key: 'address',
      header: 'Address',
      align: 'left',
      mobile: 'wide',
      cell: (s) => <span className="capitalize">{s.address || '-'}</span>,
    },
    {
      key: 'notes',
      header: 'Notes',
      align: 'left',
      mobile: 'hidden',
      cell: (s) => (
        <span className="line-clamp-2 max-w-xs">{s.notes || '-'}</span>
      ),
    },
    ...(deleted
      ? [
          {
            key: 'deletedAt',
            header: 'Deleted on',
            align: 'left',
            cell: (s) =>
              s.deletedAt ? new Date(s.deletedAt).toLocaleDateString() : '-',
          },
        ]
      : []),
  ];

  const actions = (s) =>
    deleted ? (
      <button
        type="button"
        onClick={() => restore(s)}
        disabled={busy === s._id}
        className="h-8 px-3 rounded-md flex items-center gap-2 border border-brand-blue text-brand-blue text-xs disabled:opacity-50"
      >
        <FaUndo className="text-brand-blue" />
        Restore
      </button>
    ) : (
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setEditing(s)}
          className="h-8 px-3 text-brand-blue"
        >
          <FaEdit className="" />
        </button>
        <button
          type="button"
          onClick={() => remove(s)}
          disabled={busy === s._id}
          className="h-8 px-3 text-brand-blue disabled:opacity-50"
        >
          <FaTrash className="text-error" />
        </button>
      </div>
    );

  return (
    <div className="h-full w-full">
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title="Suppliers" />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full relative">
        <div className="min-w-fit">
          <SideBar
            selectedSubMenu="suppliers"
            sideBarSubmenus={menus(PURCHASES_AND_SUPPLY_SUBMENUS)}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col w-full min-w-0">
          <div className="bg-white p-3 md:p-5 mx-2 md:mx-5 mt-2 mb-6 rounded-md flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-lg font-semibold flex items-center gap-2">
                  <FaTruck className="text-brand-blue" /> Suppliers
                </h1>
                <p className="text-sm text-text-gray">
                  The businesses you buy materials from. Pick them when you
                  record a purchase.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setImporting(true)}
                  className="h-10 px-4 rounded-md border border-brand-blue text-brand-blue text-sm flex items-center gap-2"
                >
                  <FaFileImport className="text-xs" /> Import suppliers
                </button>
                <button
                  type="button"
                  onClick={() => setEditing({})}
                  className="h-10 px-4 rounded-md bg-brand-blue text-white text-sm flex items-center gap-2"
                >
                  <FaPlus className="text-xs" /> Add a supplier
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                className="flex rounded-md border border-gray-border overflow-hidden"
                role="tablist"
              >
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={status === t.key}
                    onClick={() => {
                      setStatus(t.key);
                      setPage(1);
                      setNotice(null);
                    }}
                    className={`h-9 px-4 text-sm ${status === t.key ? 'bg-brand-blue text-white' : 'bg-white'}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, phone, contact…"
                className="h-9 flex-1 min-w-[12rem] max-w-sm rounded-md border border-gray-border px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue"
              />
            </div>

            {notice && (
              <p className="text-sm text-success" role="status">
                {notice}
              </p>
            )}
            {error && <ErrorInterface error={error} />}

            {!data && !error ? (
              <div className="flex justify-center py-10">
                <Spinner />
              </div>
            ) : (
              <ResponsiveTable
                columns={columns}
                rows={suppliers}
                actions={actions}
                emptyMessage={
                  query
                    ? `No suppliers match "${query}".`
                    : deleted
                      ? 'No deleted suppliers.'
                      : 'No suppliers yet. Add the businesses you buy from.'
                }
              />
            )}

            {(data?.pagination?.totalPages || 0) > 1 && (
              <Pagination
                currentPage={page}
                totalPages={data.pagination.totalPages}
                onPageChange={setPage}
              />
            )}
          </div>

          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>

      {editing && (
        <SupplierForm
          supplier={editing._id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            const wasEdit = !!editing._id;
            setEditing(null);
            if (!wasEdit && status !== 'active') setStatus('active');
            refresh(
              wasEdit
                ? `${saved?.name || 'Supplier'} saved.`
                : `${saved?.name || 'Supplier'} added.`
            );
          }}
        />
      )}
      {importing && (
        <BulkImport
          kind="suppliers"
          title="Import suppliers"
          noun="supplier"
          onClose={() => setImporting(false)}
          onSaved={() => {
            if (status !== 'active') setStatus('active');
            setReload((n) => n + 1);
          }}
        />
      )}
      {confirmModal}
    </div>
  );
};

export default Suppliers;
