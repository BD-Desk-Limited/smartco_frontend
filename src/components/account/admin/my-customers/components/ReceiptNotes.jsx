'use client';
import React, { useEffect, useState } from 'react';
import { FaReceipt } from 'react-icons/fa';
import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import SideBar from '@/components/account/admin/shell/SideBar';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { useAuth } from '@/contexts/authContext';
import { useAccountArea } from '@/utilities/accountArea';
import {
  fetchReceiptNotesService,
  saveReceiptNotesService,
} from '@/services/companyServices';
import { DEFAULT_RECEIPT_NOTES } from '@/components/account/seller/sales-point/payment/PaymentProgress';
import MY_CUSTOMER_SUBMENUS from './MY_CUSTOMER_SUBMENUS';

/*
  Receipt notes (admins with Customer access): the closing words printed under every receipt and
  every advance (scheduled) order note, sent ones too. Each business writes its own policy:
  returns, exchanges, prices on collection, a thank-you... Empty: a plain thank-you line.
*/
const NOTES = [
  {
    key: 'sale',
    title: 'Under every receipt',
    help: 'Printed, emailed and texted receipts for sales paid at the till.',
    placeholder:
      'e.g. Goods sold in good condition are not returnable. Exchanges within 24 hours with this receipt. Thank you for shopping with us!',
  },
  {
    key: 'scheduled',
    title: 'Under every advance order note',
    help: 'The note given when an order is placed for later (a scheduled order). If your prices can change before it is collected, say so here.',
    placeholder:
      'e.g. Prices are confirmed when your order is collected. Deposits are taken off the final total. Thank you for your order!',
  },
];

const ReceiptNotes = () => {
  const { menus } = useAccountArea();
  const { setUser } = useAuth();
  const [openSidebar, setOpenSidebar] = useState(false);
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState({ sale: '', scheduled: '' });
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let current = true;
    fetchReceiptNotesService().then(({ data, error: failed }) => {
      if (!current) return;
      if (failed) return setError(failed);
      setSaved(data);
      setForm({ sale: data.sale, scheduled: data.scheduled });
    });
    return () => {
      current = false;
    };
  }, []);

  const max = saved?.max || 500;
  const changed =
    saved && (form.sale !== saved.sale || form.scheduled !== saved.scheduled);

  const save = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    const { data, error: failed } = await saveReceiptNotesService(form);
    setSaving(false);
    if (failed) return setError(failed);
    setSaved(data);
    setForm({ sale: data.sale, scheduled: data.scheduled });
    // this session's till uses them at once; other tills when they next sign in or refresh
    setUser?.((prev) =>
      prev
        ? {
            ...prev,
            receiptNotes: { sale: data.sale, scheduled: data.scheduled },
          }
        : prev
    );
    setNotice(
      'Saved. Tills use the new notes the next time they sign in or refresh the page.'
    );
  };

  return (
    <div className="h-full w-full">
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title="Receipt Notes" />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full relative">
        <div className="min-w-fit">
          <SideBar
            selectedSubMenu="receipt-notes"
            sideBarSubmenus={menus(MY_CUSTOMER_SUBMENUS)}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col w-full min-w-0">
          <div className="bg-white p-3 md:p-5 mx-2 md:mx-5 mt-2 mb-6 rounded-md flex flex-col gap-5 max-w-4xl">
            <div>
              <h1 className="text-lg font-semibold flex items-center gap-2">
                <FaReceipt className="text-brand-blue" /> Receipt notes
              </h1>
              <p className="text-sm text-text-gray">
                The words at the bottom of your receipts and advance order
                notes. Write your own policy, for example on returns or on
                prices. Leave a box empty for a plain thank-you.
              </p>
            </div>

            {!saved && !error ? (
              <div className="flex justify-center py-10">
                <Spinner />
              </div>
            ) : (
              <>
                {NOTES.map((n) => {
                  const value = form[n.key];
                  const preview = value.trim() || DEFAULT_RECEIPT_NOTES[n.key];
                  return (
                    <section
                      key={n.key}
                      className="grid grid-cols-1 lg:grid-cols-[1fr_16rem] gap-3"
                    >
                      <label className="flex flex-col gap-1">
                        <span className="text-sm font-semibold text-text-black">
                          {n.title}
                        </span>
                        <span className="text-xs text-text-gray">{n.help}</span>
                        <textarea
                          value={value}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, [n.key]: e.target.value }))
                          }
                          maxLength={max}
                          rows={4}
                          placeholder={n.placeholder}
                          className="w-full rounded-md border border-gray-border p-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue"
                        />
                        <span
                          className={`text-xs self-end ${value.length > max - 50 ? 'text-error' : 'text-text-gray'}`}
                        >
                          {value.length} / {max}
                        </span>
                      </label>
                      {/* how it prints: an 80mm receipt's last lines */}
                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-text-gray">
                          How it prints
                        </span>
                        <div className="rounded-md border border-dashed border-gray-border bg-gray-50 p-3 font-mono text-xs text-text-black">
                          <p className="font-bold italic">
                            You were served by: Ada
                          </p>
                          <p className="italic whitespace-pre-line break-words">
                            {preview}
                          </p>
                        </div>
                      </div>
                    </section>
                  );
                })}

                {error && <ErrorInterface error={error} />}
                {notice && (
                  <p className="text-sm text-success" role="status">
                    {notice}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ sale: saved.sale, scheduled: saved.scheduled })
                    }
                    disabled={!changed || saving}
                    className="h-10 px-4 rounded-md border border-gray-border text-sm disabled:opacity-50"
                  >
                    Undo changes
                  </button>
                  <button
                    type="button"
                    onClick={save}
                    disabled={!changed || saving}
                    className="h-10 px-4 rounded-md bg-brand-blue text-white text-sm disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save notes'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReceiptNotes;
