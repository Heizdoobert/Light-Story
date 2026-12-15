"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { User, Bookmark, History, Settings } from 'lucide-react';
import { ROUTES } from '@/lib/constants/routes';
import { useLanguage } from '@/context/LanguageContext';

const USER_NAV_ITEMS = [
  { labelKey: 'user_sidebar_profile', href: ROUTES.USER.PROFILE, icon: User },
  { labelKey: 'user_sidebar_favorites', href: ROUTES.USER.FAVORITES, icon: Bookmark },
  { labelKey: 'user_sidebar_history', href: ROUTES.USER.HISTORY, icon: History },
  { labelKey: 'user_sidebar_dashboard', href: ROUTES.USER.DASHBOARD, icon: Settings },
];

export function UserSidebar() {
  const pathname = usePathname();
  const { t } = useLanguage();
  return (
    <aside className="w-64 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-4 space-y-4 hidden md:block">
      <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-3">{t('user_sidebar_account')}</h2>
      <nav aria-label={t('user_nav_label')} className="space-y-1">
        {USER_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-colors font-medium text-sm ${
                isActive
                  ? "bg-orange-500 text-white shadow-lg shadow-orange-500/30"
                  : "hover:bg-slate-200/50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
              }`}
            >
              <Icon size={18} />
              <span>{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export default UserSidebar;
