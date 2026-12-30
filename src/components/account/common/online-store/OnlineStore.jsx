'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FaChevronRight, FaStore } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import {
  fetchOnlineStoreService,
  setAllStoresEnabledService,
  setCompanyLinkService,
} from '@/services/onlineStoreServices';
import BranchStore from './BranchStore';
import { MISSING, STATUS, StatusBadge, Switch } from './storeStatus';
import ExportContent from '@/components/account/common/ExportContent';
import { LinkPartEditor, linkFor, linkPrefix } from './storeLink';
import { CompanyPayout, accountText } from './Payouts';
import StoreTabs, { currentTab, useStoredTab } from './StoreTabs';
import StoreBranding from './StoreBranding';
import StoreDiscovery from './StoreDiscovery';
import StoreCards from './StoreCards';
import StoreApprovals from './StoreApprovals';
import { fetchOrderApprovalsService } from '@/services/onlineStoreServices';

/*
  Online store (Pro: 'online_store'). Admins: every branch (Online_Store_Management); managers:
  their own branches.
    the overview   the general switch (every branch at once) by the title, then tabs:
                     Branches    each branch's store (off, not ready with what is missing, live);
                                 click one to work on it
                     Big orders  online orders over a branch's limit, waiting for an OK before the
                                 customer pays (StoreApprovals; ?tab=approvals opens it, the bell's link)
                     Store link  the business's part of the links, and every branch's link to export
                     Branding    the logo, banner and business type customers see (admins change it)
                     Payouts     the company bank account (admins)
    ?branch=<id>   that branch's store (BranchStore): its products, preparation times, groups
*/
const TAB_KEY = 'onlineStore.tab'; // the overview tab last open, on this device

const paidToText = (b) => {
  if (b.paidTo === 'branch') return 'Its own account';
  if (b.paidTo === 'company') return 'The company account';
  return 'Not set up';
};

const BranchRow = ({ b, showBank, onOpen }) => (
  <tr
    className="border-t border-gray-border align-top cursor-pointer hover:bg-background-1"
    onClick={() => onOpen(b._id)}
  >
    <td className="px-3 py-2 font-medium whitespace-nowrap">
      <button
        type="button"
        className="text-left hover:underline"
        onClick={(e) => {
          e.stopPropagation();
          onOpen(b._id);
        }}
      >
        {b.name}
      </button>
    </td>
    <td className="px-3 py-2">
      <StatusBadge status={b.status} />
    </td>
    <td className="px-3 py-2 text-right">{b.listed}</td>
    <td className="px-3 py-2">
      {paidToText(b)}
      {showBank && b.payout && (
        <span className="block text-xs text-text-gray">
          {b.payout.bankName} ••••{b.payout.accountLast4}
          {b.payout.held ? ' · payouts on hold' : ''}
        </span>
      )}
    </td>
    <td className="px-3 py-2 text-xs">
      {b.missing.length ? (
        <ul className="flex flex-col gap-0.5">
          {b.missing.map((m) => (
            <li key={m}>{MISSING[m] || m}</li>
          ))}
        </ul>
      ) : (
        <span className="text-text-gray">Nothing</span>
      )}
    </td>
    <td className="px-3 py-2 text-text-gray">
      <FaChevronRight aria-hidden="true" />
    </td>
  </tr>
);

const Overview = ({ side, onOpen, askedTab }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [storedTab, storeTab] = useStoredTab(TAB_KEY, 'branches');
  const [asked, setAsked] = useState(askedTab || null); // ?tab= wins until a tab is picked
  const tab = asked || storedTab;
  const pickTab = (id) => {
    setAsked(null);
    storeTab(id);
  };
  const [waiting, setWaiting] = useState(null); // big orders waiting for an OK
  const [confirm, confirmModal] = useConfirm();
  const every = side === 'manager' ? 'all your branches' : 'every branch';

  useEffect(() => {
    let alive = true;
    fetchOrderApprovalsService().then((r) => {
      if (alive && !r.error) setWaiting(r.data.counts.waiting);
    });
    fetchOnlineStoreService().then((response) => {
      if (!alive) return;
      if (response.error) setError(response.error);
      else setData(response.data);
    });
    return () => {
      alive = false;
    };
  }, []);

  const switchAll = async (enabled) => {
    const yes = await confirm({
      title: enabled ? 'Turn the store on' : 'Turn the store off',
      message: enabled
        ? `Turn the online store on at ${every}? Branches that are not ready stay closed to customers until they are.`
        : `Turn the online store off at ${every}? Customers can't order from any of them until it is turned on again.`,
      confirmText: enabled ? 'Turn on' : 'Turn off',
      danger: !enabled,
    });
    if (!yes) return;
    setSaving(true);
    setMessage(null);
    const response = await setAllStoresEnabledService(enabled);
    setSaving(false);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return;
    }
    setData(response.data);
    setMessage({ error: false, text: response.message });
  };

  const saveCompanyLink = async (slug) => {
    setSaving(true);
    setMessage(null);
    const response = await setCompanyLinkService(slug);
    setSaving(false);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return false;
    }
    setData(response.data);
    setMessage({ error: false, text: response.message });
    return true;
  };

  if (error)
    return (
      <>
        <PageTitle side={side} />
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      </>
    );
  if (!data)
    return (
      <>
        <PageTitle side={side} />
        <Spinner />
      </>
    );
  const s = data.summary;
  const linked = data.branches.filter((b) => b.slug).length;
  const total = data.branches.length;
  const allOn = s.on === total;
  const tabs = [
    {
      id: 'branches',
      label: 'Branches',
      note: `${s.live} live · ${s.notReady} not ready · ${s.off} off`,
    },
    {
      id: 'approvals',
      label: waiting ? `Big orders (${waiting})` : 'Big orders',
      note: waiting ? `${waiting} waiting for your OK` : 'None waiting',
    },
    {
      id: 'link',
      label: 'Store link',
      note: data.link.company
        ? `${linked} of ${total} with a link`
        : 'Not set up yet',
    },
    {
      id: 'branding',
      label: 'Branding',
      note:
        [
          data.branding?.logo && 'Logo',
          data.branding?.banner && 'banner',
          data.branding?.businessType && 'type',
        ]
          .filter(Boolean)
          .join(', ') || 'Not set up yet',
    },
    {
      id: 'discovery',
      label: 'Home page',
      note: `${data.discovery.showNearby ? 'Shown' : 'Not shown'} to new customers · ${data.discovery.pinned} of ${total} on the map`,
    },
    {
      id: 'cards',
      label: 'Cards',
      note: data.cards?.on === false ? 'Off' : 'On',
    },
    ...(data.canManagePayouts
      ? [
          {
            id: 'payouts',
            label: 'Payouts',
            note: data.companyPayout
              ? accountText(data.companyPayout)
              : 'No bank account yet',
          },
        ]
      : []),
  ];
  const current = currentTab(tabs, tab);

  return (
    <>
      {confirmModal}
      {exporting && (
        <div className="inset-0 fixed bg-black/60 z-50 flex justify-center items-center">
          <ExportContent
            title="Store links"
            fileName="store-links"
            metadata={{
              Business: data.link.company,
              Date: new Date().toLocaleDateString(),
            }}
            data={data.branches.map((b, i) => ({
              'S/No': i + 1,
              Branch: b.name,
              Link:
                linkFor(data.link.company, b.slug) ||
                'Not set: open the branch to set it',
              Store: STATUS[b.status]?.label || '',
            }))}
            onClose={() => setExporting(false)}
          />
        </div>
      )}

      <PageTitle side={side}>
        <label className="flex items-center gap-3 rounded-xl border border-gray-border bg-white px-3 py-2">
          <span className="flex flex-col text-right">
            <span className="text-sm font-medium">Store at {every}</span>
            <span className="text-xs text-text-gray">
              {allOn
                ? `On at all ${total}`
                : s.on === 0
                  ? `Off at all ${total}`
                  : `On at ${s.on} of ${total}`}
            </span>
          </span>
          <Switch
            on={allOn}
            disabled={saving}
            onChange={(on) => switchAll(on)}
            label={`Online store at ${every}`}
          />
        </label>
      </PageTitle>

      {message && (
        <p
          className={`text-sm ${message.error ? 'text-red-700' : 'text-text-gray'}`}
        >
          {message.text}
        </p>
      )}

      <StoreTabs name="store" tabs={tabs} current={current} onPick={pickTab}>
        {current === 'branches' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-text-gray">
                  <th className="px-3 py-2 font-medium">Branch</th>
                  <th className="px-3 py-2 font-medium">Store</th>
                  <th className="px-3 py-2 font-medium text-right">
                    Products listed
                  </th>
                  <th className="px-3 py-2 font-medium">Paid to</th>
                  <th className="px-3 py-2 font-medium">Still needed</th>
                  <th className="px-3 py-2" aria-label="Open" />
                </tr>
              </thead>
              <tbody>
                {data.branches.map((b) => (
                  <BranchRow
                    key={b._id}
                    b={b}
                    showBank={data.canManagePayouts}
                    onOpen={onOpen}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {current === 'approvals' && <StoreApprovals onCount={setWaiting} />}

        {current === 'link' && (
          <div className="p-3 flex flex-col gap-3">
            <p className="text-xs text-text-gray">
              Your business’s part of every branch’s link. Each branch adds its
              own part on its page, so the link takes customers straight to that
              branch in the customer app. Links work while a store is off: the
              app shows it as closed.
            </p>
            <LinkPartEditor
              key={data.link.company || 'none'}
              label="Your business in the links"
              help={
                data.link.canEditCompany
                  ? 'Shared by every branch. Set it once.'
                  : 'Shared by every branch. An admin sets it.'
              }
              prefix={linkPrefix(null)}
              saved={data.link.company}
              suggestion={data.link.companySuggestion}
              canEdit={data.link.canEditCompany}
              busy={saving}
              confirm={confirm}
              onSave={saveCompanyLink}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!data.link.company}
                onClick={() => setExporting(true)}
                className="rounded-lg border border-gray-border px-3 py-1.5 text-sm hover:bg-background-1 disabled:opacity-50"
              >
                Export branch links
              </button>
              <span className="text-xs text-text-gray">
                {data.link.company
                  ? 'Every branch’s link in one list (Excel, PDF or print). Each branch’s page has its own link, copy button and QR code.'
                  : 'Set your business in the links first.'}
              </span>
            </div>
          </div>
        )}

        {current === 'branding' && (
          <StoreBranding
            key={JSON.stringify(data.branding)}
            data={data}
            onSaved={(next, text) => {
              setData(next);
              setMessage({ error: false, text });
            }}
          />
        )}

        {current === 'discovery' && (
          <StoreDiscovery
            data={data}
            confirm={confirm}
            onOpen={onOpen}
            onSaved={(next, text) => {
              setData(next);
              setMessage({ error: false, text });
            }}
          />
        )}

        {current === 'cards' && (
          <StoreCards
            data={data}
            confirm={confirm}
            onSaved={(next, text) => {
              setData(next);
              setMessage({ error: false, text });
            }}
          />
        )}

        {current === 'payouts' && (
          <CompanyPayout
            payout={data.companyPayout}
            refunds={data.refunds}
            feePercent={data.smartcoFeePercent}
            confirm={confirm}
            onSaved={(next, text) => {
              setData(next);
              setMessage({ error: false, text });
            }}
          />
        )}
      </StoreTabs>
    </>
  );
};

// the page's title, with anything on its right (the overview's general switch)
const PageTitle = ({ side, children }) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-center gap-3">
      <FaStore className="text-brand-green text-2xl" aria-hidden="true" />
      <div>
        <h1 className="text-xl font-semibold">Online store</h1>
        <p className="text-sm text-text-gray">
          {side === 'manager'
            ? 'Your branches’ store in the customer app.'
            : 'Your branches’ stores in the customer app.'}
        </p>
      </div>
    </div>
    {children}
  </div>
);

const OnlineStore = ({ side = 'admin' }) => {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const branch = params.get('branch');
  const askedTab = params.get('tab');
  const open = useCallback(
    (id) =>
      router.push(
        id ? `${pathname}?branch=${encodeURIComponent(id)}` : pathname
      ),
    [router, pathname]
  );

  return (
    <div className="w-full p-3 md:p-8 flex flex-col gap-4">
      {branch ? (
        <>
          <PageTitle side={side} />
          <BranchStore
            key={branch}
            branchId={branch}
            onBack={() => open(null)}
          />
        </>
      ) : (
        <Overview side={side} onOpen={open} askedTab={askedTab} />
      )}
    </div>
  );
};

export default OnlineStore;
