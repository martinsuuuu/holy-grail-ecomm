'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  LayoutDashboard,
  Package,
  Users,
  ShoppingBag,
  Truck,
  DollarSign,
  BarChart3,
  Bell,
  LogOut,
  ChevronRight,
  CreditCard,
  AlertTriangle,
  Tag,
  Percent,
  Palette,
  LayoutGrid,
  UserCog,
  CalendarCheck,
  ClipboardList,
} from 'lucide-react';
import HGMonogram from './HGMonogram';
import { STAFF_ALLOWED_ADMIN_PATHS } from '@/lib/roles';
import { DEFAULT_SITE_CONFIG, SiteConfig, THEME_TEXTURE_URL } from '@/lib/siteConfig';

// Grouped so related pages are visually separated rather than one long flat
// list — in particular, Customers and Staff Accounts are two distinct
// account types that are easy to conflate ("Accounts" alone doesn't say
// "staff") when they're just sitting next to each other with no grouping.
const NAV_SECTIONS: { label?: string; items: { href: string; label: string; icon: typeof LayoutDashboard }[] }[] = [
  {
    items: [
      { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/admin/site-editor', label: 'Site Editor', icon: Palette },
      { href: '/admin/products', label: 'Products', icon: Package },
      { href: '/admin/categories', label: 'Categories', icon: Tag },
      { href: '/admin/item-types', label: 'Item Types', icon: LayoutGrid },
    ],
  },
  {
    label: 'People',
    items: [
      { href: '/admin/customers', label: 'Customers', icon: Users },
      { href: '/admin/accounts', label: 'Staff Accounts', icon: UserCog },
    ],
  },
  {
    label: 'Operations',
    items: [
      { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
      { href: '/admin/appointments', label: 'Appointments', icon: CalendarCheck },
      { href: '/admin/purchase-orders', label: 'Purchase Orders', icon: Truck },
      { href: '/admin/expenses', label: 'Expenses', icon: DollarSign },
      { href: '/admin/sales', label: 'Sales Summary', icon: BarChart3 },
      { href: '/admin/inventory', label: 'Inventory Report', icon: ClipboardList },
    ],
  },
  {
    label: 'Settings',
    items: [
      { href: '/admin/payment-methods', label: 'Payment Methods', icon: CreditCard },
      { href: '/admin/promo-codes', label: 'Promo Codes', icon: Percent },
      { href: '/admin/notifications', label: 'Notifications', icon: Bell },
    ],
  },
];

export default function AdminSidebar({ role }: { role: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const isStaffOnly = role === 'STAFF';

  // Staff only see the catalog, orders and appointments; anything else bounces back to Products
  useEffect(() => {
    if (isStaffOnly && !STAFF_ALLOWED_ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
      router.replace('/admin/products');
    }
  }, [isStaffOnly, pathname, router]);

  const navSections = NAV_SECTIONS
    .map((section) => ({
      ...section,
      items: isStaffOnly ? section.items.filter((i) => STAFF_ALLOWED_ADMIN_PATHS.includes(i.href)) : section.items,
    }))
    .filter((section) => section.items.length > 0);
  const [noActivePayment, setNoActivePayment] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);

  useEffect(() => {
    fetch('/api/site-config').then((r) => r.json()).then(setSiteConfig).catch(() => {});
  }, []);

  useEffect(() => {
    if (isStaffOnly) return; // payment methods are admin-only
    fetch('/api/admin/payment-methods')
      .then((r) => r.json())
      .then((data: { isActive: boolean; qrCode: string | null }[]) => {
        const activeWithQr = data.filter((m) => m.isActive && m.qrCode);
        setNoActivePayment(activeWithQr.length === 0);
      })
      .catch(() => {});
  }, [pathname, isStaffOnly]);

  return (
    <aside
      className="w-64 bg-espresso min-h-screen flex flex-col bg-cover bg-center"
      style={siteConfig.themeTextureEnabled ? { backgroundImage: `url('${THEME_TEXTURE_URL}')` } : undefined}
    >
      {/* Logo */}
      <div className="px-6 py-5 border-b border-white/10">
        <Link href="/admin" className="flex items-center gap-2.5">
          <HGMonogram className="h-9 w-9" />
          <span className="font-display font-semibold text-cream text-xl tracking-wide">Holy Grail</span>
        </Link>
        <p className="text-xs text-cream/40 mt-1 tracking-wide">{isStaffOnly ? 'Staff Panel' : 'Admin Panel'}</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4">
        {navSections.map((section, sectionIndex) => (
          <div key={section.label ?? sectionIndex} className={sectionIndex > 0 ? 'mt-4 pt-4 border-t border-white/10' : ''}>
            {section.label && (
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-cream/30">
                {section.label}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href));
                const showWarning = item.href === '/admin/payment-methods' && noActivePayment;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                      isActive
                        ? 'bg-primary-600 text-espresso'
                        : 'text-cream/50 hover:bg-white/5 hover:text-cream'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </div>
                    {showWarning && !isActive && (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-400 flex-shrink-0" />
                    )}
                    {isActive && <ChevronRight className="h-3 w-3" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-3 py-4 border-t border-white/10">
        <Link
          href="/shop"
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-cream/50 hover:bg-white/5 hover:text-cream transition-colors"
        >
          <ShoppingBag className="h-4 w-4" />
          Visit Shop
        </Link>
        <button
          onClick={() => setShowLogoutConfirm(true)}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-cream/50 hover:bg-red-900/30 hover:text-red-400 transition-colors w-full mt-1"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      {/* Logout confirmation modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/60">
          <div className="bg-white rounded-2xl shadow-warm w-full max-w-xs p-6">
            <div className="flex items-center justify-center w-11 h-11 bg-red-100 rounded-full mx-auto mb-4">
              <LogOut className="h-5 w-5 text-red-700" />
            </div>
            <h2 className="text-base font-display font-semibold text-espresso text-center">Sign out?</h2>
            <p className="text-sm text-espresso/60 text-center mt-1 mb-5">You will be returned to the login page.</p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 py-2 rounded-full border border-stone-200 text-sm font-medium text-espresso/80 hover:bg-stone-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="flex-1 py-2 rounded-full bg-red-700 hover:bg-red-800 text-white text-sm font-medium transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
