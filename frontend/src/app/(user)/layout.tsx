'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import UserSidebar from '@/components/layout/user-sidebar';
import { Header } from '@/components/navigation/Header';
import PublicFooter from '@/components/layout/public-footer';
import { SkipToMainContent } from "@/components/ui/skip-to-main-content";
import { useAuth } from '@/context/AuthContext';
import { ROUTES } from '@/lib/constants/routes';
import UserLoading from './loading';

export default function UserLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, isInitialized } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Only redirect if auth has completely initialized and user is confirmed null
    if (isInitialized && !loading && !user) {
      router.replace(ROUTES.LOGIN);
    }
  }, [isInitialized, loading, user, router]);

  // Keep loading skeleton while initializing or loading to avoid unauthenticated flash
  if (loading || !isInitialized) return <UserLoading />;
  if (!user) return null;

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 transition-colors duration-500 flex flex-col">
      <SkipToMainContent className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:px-4 focus:py-2 focus:bg-primary focus:text-white focus:rounded-lg" />
      <Header />
      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <UserSidebar />
        <main id="main-content" tabIndex={-1} className="flex-1 p-6 scroll-mt-24">{children}</main>
      </div>
      <PublicFooter />
    </div>
  );
}
