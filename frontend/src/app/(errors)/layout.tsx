import { SkipToMainContent } from "@/components/ui/skip-to-main-content";

export default function ErrorsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SkipToMainContent className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:px-4 focus:py-2 focus:bg-primary focus:text-white focus:rounded-lg" />
      <main id="main-content" tabIndex={-1} className="scroll-mt-24">
        {children}
      </main>
    </>
  );
}
