import React, { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { FaEllipsisH, FaTimes } from 'react-icons/fa';
import { useAuth } from '@/contexts/authContext';
import {
  managerMenuFor,
  managerMenuHref,
  managerMenuNameForPath,
} from './MANAGER_MENU';

// Phone navigation (below md): a bottom tab bar with the manager's main pages (mobileTab), and
// "More" for the rest, as a sheet above the bar.
const MobileManagerNav = () => {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const activeMenu = managerMenuNameForPath(pathname);
  const [moreOpen, setMoreOpen] = useState(false);

  if (!user) return null;

  const menu = managerMenuFor(user);
  const tabs = menu.filter((m) => m.mobileTab);
  const more = menu.filter((m) => !m.mobileTab);
  const moreActive = more.some((m) => m.name === activeMenu);
  const go = (menu) => {
    setMoreOpen(false);
    router.push(managerMenuHref(menu));
  };

  return (
    <>
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-[70] bg-black/40"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-label="More pages"
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-0 inset-x-0 bg-white rounded-t-2xl p-3 pb-[calc(env(safe-area-inset-bottom)+4.5rem)] flex flex-col gap-1 max-h-[85dvh]"
          >
            <div className="shrink-0 flex items-center justify-between px-2 pb-1">
              <span className="text-sm font-semibold text-text-gray">More</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close"
                className="p-2 text-text-gray"
              >
                <FaTimes />
              </button>
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-1">
              {more.map((menu) => {
                const Icon = menu.Icon;
                const active = activeMenu === menu.name;
                return (
                  <button
                    key={menu.name}
                    type="button"
                    onClick={() => go(menu)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-3 text-left text-sm ${active ? 'bg-green-shadow7 text-brand-green font-semibold' : 'text-text-black hover:bg-gray-shadow10'}`}
                  >
                    <Icon className="text-lg shrink-0" />
                    <span className="flex flex-col">
                      {menu.label}
                      {menu.description && (
                        <span className="text-[11px] text-text-gray font-normal">
                          {menu.description}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <nav
        aria-label="Main menu"
        // no z-index on purpose: page overlays (modals) paint over this bar
        className="md:hidden shrink-0 bg-brand-green text-text-white border-t border-green-shadow1 pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="flex flex-row justify-around items-stretch">
          {tabs.map((menu) => {
            const active = activeMenu === menu.name;
            const Icon = active ? menu.ActiveIcon : menu.Icon;
            return (
              <li key={menu.name} className="flex-1">
                <button
                  type="button"
                  onClick={() => router.push(managerMenuHref(menu))}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full h-14 flex flex-col items-center justify-center gap-1 text-xs ${active ? 'bg-white text-brand-green font-semibold' : 'text-text-white'}`}
                >
                  <Icon className="text-lg" />
                  <span>{menu.shortLabel || menu.label}</span>
                </button>
              </li>
            );
          })}
          {more.length > 0 && (
            <li className="flex-1">
              <button
                type="button"
                onClick={() => setMoreOpen((o) => !o)}
                aria-expanded={moreOpen}
                className={`w-full h-14 flex flex-col items-center justify-center gap-1 text-xs ${moreActive || moreOpen ? 'bg-white text-brand-green font-semibold' : 'text-text-white'}`}
              >
                <FaEllipsisH className="text-lg" />
                <span>More</span>
              </button>
            </li>
          )}
        </ul>
      </nav>
    </>
  );
};

export default MobileManagerNav;
