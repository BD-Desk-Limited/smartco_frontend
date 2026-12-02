import Header from '@/components/account/admin/shell/AdminHeader';
import React, { useState, useEffect } from 'react';
import { FaSearch } from 'react-icons/fa';
import SubHeader from '../../shell/SubHeader';
import SideBar from '../../shell/SideBar';
import MY_CUSTOMER_SUBMENUS from './MY_CUSTOMER_SUBMENUS';
import PageDescription from '@/components/account/common/PageDescription';
import Spinner from '@/components/account/common/Spinner';
import ErrorModal from '@/components/account/common/ErrorModal';
import {
  fetchGroupsService,
  fetchGroupBranchOptionsService,
} from '@/services/customerServices';
import { formatDate } from '@/utilities/formatTime';
import CustomerGroupFormModal from './CustomerGroupFormModal';
import CustomerGroupSideView from './CustomerGroupSideView';
import { FaUserGroup, FaUsers } from 'react-icons/fa6';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { useAccountArea } from '@/utilities/accountArea';

const CustomerGroups = ({ pageDescription }) => {
  const { menus } = useAccountArea();
  const [openSidebar, setOpenSidebar] = useState(false);
  const [groups, setGroups] = useState([]);
  const [permissions, setPermissions] = useState({
    canCreate: false,
    canCreateGlobal: false,
  });
  const [branchOptions, setBranchOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [form, setForm] = useState(null); // null | { group } (group null = create)
  const [errorMessage, setErrorMessage] = useState(null);

  // the open group is read from the fresh list, so counts and edits stay current
  const selectedGroup = groups.find((g) => g._id === selectedGroupId) || null;
  console.log('branch options----', branchOptions);
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;
    fetchGroupBranchOptionsService().then((res) => {
      if (!cancelled && res.data) setBranchOptions(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const res = await fetchGroupsService();
      if (cancelled) return;
      if (res.error) {
        setErrorMessage(String(res.error));
        setGroups([]);
      } else {
        setGroups(res.data?.groups || []);
        setPermissions(
          res.data?.permissions || { canCreate: false, canCreateGlobal: false }
        );
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const visible = groups.filter((g) =>
    g.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div>
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title={'Customer Groups'} />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full relative">
        <div className="min-w-fit md:absolute md:left-0 md:top-0 md:z-50">
          <SideBar
            selectedSubMenu="customer-groups"
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
            sideBarSubmenus={menus(MY_CUSTOMER_SUBMENUS)}
          />
        </div>
        <div className="flex flex-col h-full w-full relative">
          <div className="bg-white p-3 md:p-5 mx-2 md:mx-5 mt-2 mb-6 rounded-md h-full flex flex-col gap-5">
            <div className="flex flex-row justify-between items-center gap-3">
              <div className="h-10 md:h-8 px-3 border border-gray-border rounded-md flex flex-row items-center w-full md:w-1/3 text-sm">
                <FaSearch aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Search groups"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="focus:outline-none ml-2 w-full"
                />
              </div>
              {permissions.canCreate && (
                <button
                  onClick={() => setForm({ group: null })}
                  className="px-3 h-10 md:h-8 text-sm shadow-md bg-blue-shadow1 text-text-white rounded-md hover:bg-brand-blue whitespace-nowrap shrink-0"
                >
                  Create group
                </button>
              )}
            </div>

            {loading ? (
              <Spinner />
            ) : (
              <ResponsiveTable
                rows={visible}
                onRowClick={(g) => setSelectedGroupId(g._id)}
                emptyMessage={
                  groups.length
                    ? 'No groups match your search.'
                    : 'No customer groups yet.'
                }
                columns={[
                  {
                    key: 'group',
                    header: 'Group',
                    align: 'left',
                    mobile: 'title',
                    cell: (g) => (
                      <span className="flex flex-row items-start gap-2">
                        <FaUsers className="text-lg text-brand-green shrink-0" />
                        <span className="flex flex-col text-text-black">
                          <span className="font-semibold">{g.name}</span>
                          {g.description && (
                            <span className="text-xs font-normal text-text-gray">
                              {g.description}
                            </span>
                          )}
                        </span>
                      </span>
                    ),
                  },
                  {
                    key: 'branches',
                    header: 'Branches',
                    align: 'left',
                    mobile: 'wide',
                    cell: (g) =>
                      g.isGlobal ? (
                        <span className="px-2 py-1 rounded-md bg-blue-shadow10">
                          All branches
                        </span>
                      ) : (
                        g.branches.map((b) => b.name).join(', ')
                      ),
                  },
                  {
                    key: 'members',
                    header: 'Members',
                    mobile: 'badge',
                    cell: (g) => (
                      <>
                        {g.memberCount}
                        <span className="md:hidden"> members</span>
                      </>
                    ),
                  },
                  {
                    key: 'createdBy',
                    header: 'Created by',
                    cell: (g) => g.createdBy?.fullName || '-',
                  },
                  {
                    key: 'created',
                    header: 'Created',
                    cell: (g) =>
                      g.createdAt ? formatDate(new Date(g.createdAt)) : '-',
                  },
                ]}
              />
            )}
          </div>
          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>

      {errorMessage && (
        <div className="inset-0 fixed bg-black bg-opacity-50 z-[70] flex justify-center items-center">
          <ErrorModal
            message={errorMessage}
            title={'Error'}
            buttonStyle={'bg-error'}
            onClose={() => setErrorMessage(null)}
            buttonText={'Close'}
            subText={'Please try again'}
          />
        </div>
      )}

      {selectedGroup && (
        <div
          className="inset-0 fixed bg-black bg-opacity-50 z-50 flex justify-end items-center"
          onClick={() => setSelectedGroupId(null)}
        >
          <CustomerGroupSideView
            key={selectedGroup._id}
            group={selectedGroup}
            onClose={() => setSelectedGroupId(null)}
            onEdit={() => setForm({ group: selectedGroup })}
            onDeleted={() => {
              setSelectedGroupId(null);
              reload();
            }}
            onChanged={reload}
          />
        </div>
      )}

      {form && (
        <div className="inset-0 fixed bg-black bg-opacity-50 z-[60] flex justify-center items-center">
          <CustomerGroupFormModal
            group={form.group}
            branchOptions={branchOptions}
            canCreateGlobal={permissions.canCreateGlobal}
            onClose={() => setForm(null)}
            onSaved={(saved) => {
              setForm(null);
              if (!form.group && saved) setSelectedGroupId(saved._id); // open a new group to add members
              reload();
            }}
          />
        </div>
      )}
    </div>
  );
};

export default CustomerGroups;
