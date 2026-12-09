'use client';
import { usePathname } from 'next/navigation';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

/*
  Some admin screens are also the manager's (purchases, transfers, customers, products, reports):
  the same components, at /pages/account/manager/... inside the manager's frame. Which area a
  screen is in comes from the address, so its links stay in that area and its access check is the
  right one. Managers only see their own branches: the server limits every request to them.

    const { manager, to, menus } = useAccountArea();
    router.push(to('/pages/account/admin/purchases'));   // -> /pages/account/manager/purchases for a manager
*/
export const ADMIN_BASE = '/pages/account/admin';
export const MANAGER_BASE = '/pages/account/manager';

export const isManagerPath = (pathname = '') =>
  pathname.startsWith(MANAGER_BASE);

// an admin address -> the same page in the manager's area (other addresses are kept)
export const inArea = (link, manager) =>
  manager && typeof link === 'string' && link.startsWith(ADMIN_BASE)
    ? MANAGER_BASE + link.slice(ADMIN_BASE.length)
    : link;

export const useAccountArea = () => {
  const manager = isManagerPath(usePathname() || '');
  return {
    manager,
    side: manager ? 'manager' : 'admin',
    base: manager ? MANAGER_BASE : ADMIN_BASE,
    to: (link) => inArea(link, manager),
    // a menu list ({ link } or { href }) with its addresses in this area; items marked
    // adminOnly are left out of the manager's
    menus: (list) =>
      list
        .filter((m) => !(manager && m.adminOnly))
        .map((m) => ({
          ...m,
          ...(m.link ? { link: inArea(m.link, manager) } : {}),
          ...(m.href ? { href: inArea(m.href, manager) } : {}),
        })),
  };
};

// the page's access check: on the admin side the admin role and `adminAccess`; on the manager
// side the manager role
export const useAreaAccess = (adminAccess) => {
  const { manager } = useAccountArea();
  return PageAccessRequirement(
    manager ? 'manager' : 'admin',
    manager ? '' : adminAccess
  );
};
