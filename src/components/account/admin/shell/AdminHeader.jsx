import React from 'react';
import { FaReply } from 'react-icons/fa';
import { usePathname, useRouter } from 'next/navigation';
import { isManagerPath } from '@/utilities/accountArea';
import { useAuth } from '@/contexts/authContext';
import { firstName, initials } from '@/utilities/stringUtils';
import Image from 'next/image';
import AppSearch from './AppSearch';
import { PageDescriptionButton } from '@/components/account/common/PageDescriptionSlot';
import NotificationBell from '@/components/notifications/NotificationBell';
import Link from 'next/link';
import { LuHeadphones } from 'react-icons/lu';

// Top bar on every admin page. Fixed height (h-14) so sticky sub headers can sit
// right under it (top-14). On phones the Back label and the greeting are hidden,
// and the page description sits behind the lightbulb button.
// An admin screen shown in the manager's area (utilities/accountArea.jsx) has the manager's
// header from its frame, so this one is not shown there.
const Header = () => {
  const router = useRouter();
  const { user } = useAuth();
  const pathname = usePathname() || '';
  if (isManagerPath(pathname)) return null;
  return (
    <header className="h-14 px-2 md:px-5 flex justify-between items-center gap-2 md:gap-5 w-full bg-text-white text-brand-green">
      <button
        type="button"
        onClick={() => router.back()}
        title="Back to previous page"
        aria-label="Back to previous page"
        className="bg-text-white p-2 shadow-sm rounded-l-xl cursor-pointer hover:bg-gray-border text-base text-brand-blue flex flex-row items-center gap-2 shrink-0"
      >
        <FaReply />
        <span className="hidden sm:inline">Back</span>
      </button>

      <div className="flex flex-row gap-3 md:gap-5 items-center min-w-0">
        <AppSearch />
        <PageDescriptionButton />
        <Link
          href="/pages/account/admin/help"
          aria-label="Help: complaints to SmartCo"
          title="Help: complaints to SmartCo"
          className="text-lg hover:text-green-shadow1"
        >
          <LuHeadphones />
        </Link>
        <NotificationBell className="hover:text-green-shadow1" />

        {/* user profile */}
        <button
          type="button"
          title="My Profile"
          aria-label="My Profile"
          onClick={() => router.push('/pages/account/admin/my-profile')}
          className="flex flex-row gap-2 items-center hover:shadow-md shadow-brand-green cursor-pointer p-1 rounded-lg shrink-0"
        >
          {user?.profilePictureUrl ? (
            <Image
              src={user?.profilePictureUrl}
              alt="User Avatar"
              width={30}
              height={30}
              className="border rounded-full h-9 w-9 md:h-10 md:w-10 object-contain"
            />
          ) : (
            <span className="w-9 h-9 md:w-10 md:h-10 bg-gray-500 rounded-full flex items-center justify-center text-white font-bold border">
              {initials(user?.fullName)}
            </span>
          )}
          <span className="hidden md:flex flex-col items-start leading-tight">
            <span className="font-semibold text-sm whitespace-nowrap">{`Hello ${firstName(user?.fullName)},`}</span>
            {/* the super admin stands for the business too */}
            {user?.superAdmin && user?.companyName && (
              <span className="text-xs text-text-gray whitespace-nowrap max-w-[12rem] truncate">
                {user.companyName}
              </span>
            )}
          </span>
        </button>
      </div>
    </header>
  );
};

export default Header;
