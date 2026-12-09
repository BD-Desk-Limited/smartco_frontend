import Header from '@/components/account/admin/shell/AdminHeader';
import React, { useCallback, useEffect, useState } from 'react';
import SubHeader from '../../shell/SubHeader';
import SideBar from '../../shell/SideBar';
import MY_CUSTOMER_SUBMENUS from './MY_CUSTOMER_SUBMENUS';
import PageDescription from '@/components/account/common/PageDescription';
import Spinner from '@/components/account/common/Spinner';
import { fetchComposeOptionsService } from '@/services/customerServices';
import MessageTemplates from './MessageTemplates';
import MessageHistory from './MessageHistory';
import MessageComposer from './MessageComposer';
import { useAccountArea } from '@/utilities/accountArea';

const TABS = [
  { value: 'history', label: 'Sent messages' },
  { value: 'compose', label: 'New message' },
  { value: 'templates', label: 'Templates' },
];

const CustomerMessages = ({ pageDescription }) => {
  const { menus } = useAccountArea();
  const [openSidebar, setOpenSidebar] = useState(false);
  const [tab, setTab] = useState('history');
  const [options, setOptions] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [openCampaignId, setOpenCampaignId] = useState(null);
  const [composerKey, setComposerKey] = useState(0); // a fresh composer after every send

  const loadOptions = useCallback(async () => {
    const res = await fetchComposeOptionsService();
    if (res.error) setError(String(res.error));
    else {
      setError('');
      setOptions(res.data);
    }
  }, []);
  useEffect(() => {
    let active = true;

    fetchComposeOptionsService().then((res) => {
      if (!active) return;
      if (res.error) setError(String(res.error));
      else {
        setError('');
        setOptions(res.data);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const handleSent = (campaign, message) => {
    setNotice(message || 'Your message is being sent...');
    setOpenCampaignId(campaign._id);
    setComposerKey((k) => k + 1);
    setTab('history');
  };

  return (
    <div>
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title={'Customer Messages'} />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full relative">
        <div className="min-w-fit md:absolute md:left-0 md:top-0 md:z-50">
          <SideBar
            selectedSubMenu="customer-messages"
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
            sideBarSubmenus={menus(MY_CUSTOMER_SUBMENUS)}
          />
        </div>
        <div className="flex flex-col h-full w-full relative">
          <div className="bg-white p-3 md:p-5 mx-2 md:mx-5 mt-2 mb-6 rounded-md h-full flex flex-col gap-4">
            <div
              className="flex gap-1 border-b border-gray-border overflow-x-auto no-scrollbar"
              role="tablist"
            >
              {TABS.map((t) => (
                <button
                  key={t.value}
                  role="tab"
                  aria-selected={tab === t.value}
                  onClick={() => {
                    setTab(t.value);
                    setNotice('');
                  }}
                  className={`px-4 py-2 text-sm whitespace-nowrap shrink-0 ${
                    tab === t.value
                      ? 'border-b-2 border-brand-blue text-brand-blue font-semibold'
                      : 'text-text-gray'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {notice && <p className="text-sm text-green-600">{notice}</p>}
            {error && <p className="text-sm text-error">{error}</p>}

            {!options && !error ? (
              <Spinner />
            ) : (
              options && (
                <>
                  {tab === 'compose' && (
                    <MessageComposer
                      key={composerKey}
                      options={options}
                      onSent={handleSent}
                    />
                  )}
                  {tab === 'history' && (
                    <MessageHistory
                      isAdmin={options.permissions.isAdmin}
                      openCampaignId={openCampaignId}
                      onOpened={() => setOpenCampaignId(null)}
                    />
                  )}
                  {tab === 'templates' && (
                    <MessageTemplates
                      canManage={options.permissions.canManageTemplates}
                      placeholders={options.placeholders}
                      onChanged={loadOptions}
                    />
                  )}
                </>
              )
            )}
          </div>
          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>
    </div>
  );
};

export default CustomerMessages;
