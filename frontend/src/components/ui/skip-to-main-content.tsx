"use client";

import { useLanguage } from "@/context/LanguageContext";

export function SkipToMainContent({ className }: { className?: string }) {
  const { t } = useLanguage();
  return (
    <a href="#main-content" className={className}>
      {t("skip_to_main_content")}
    </a>
  );
}

export default SkipToMainContent;
