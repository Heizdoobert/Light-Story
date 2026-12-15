'use client';

import { Header } from '@/components/navigation/Header';
import PublicFooter from '@/components/layout/public-footer';
import { SkipToMainContent } from "@/components/ui/skip-to-main-content";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 transition-colors duration-500 flex flex-col">
      <SkipToMainContent className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:px-4 focus:py-2 focus:bg-primary focus:text-white focus:rounded-lg" />
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-grow w-full scroll-mt-24">{children}</main>
      <PublicFooter />
    </div>
  );
}