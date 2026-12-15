"use client";

import React from "react";
import { History, Trash2 } from "lucide-react";
import { useReadingHistory } from "@/hooks/features/useReadingHistory";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { ROUTES } from "@/lib/constants/routes";
import { useLanguage } from "@/context/LanguageContext";
import { formatChapterNumber } from "@/sdk";

export const UserReadingHistoryPageContent: React.FC = () => {
  const { history, isLoading, clearHistory } = useReadingHistory();
  const { language, t } = useLanguage();

  return (
    <div className="space-y-6 max-w-5xl mx-auto py-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <History className="text-primary" size={24} />
            {t("history_title")} ({history.length})
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {t("history_subtitle")}
          </p>
        </div>

        {history.length > 0 && (
          <button
            onClick={clearHistory}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-500 text-xs font-bold transition-all"
          >
            <Trash2 size={14} /> {t("history_clear")}
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      ) : history.length === 0 ? (
        <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm">
          <History className="mx-auto text-slate-400 mb-3" size={36} />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t("history_empty_title")}</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            {t("history_empty_text")}
          </p>
          <Link
            href={ROUTES.COMICS}
            className="inline-block mt-5 px-6 py-2.5 bg-primary text-white font-bold text-sm rounded-xl shadow-md hover:bg-primary/90 transition-all"
          >
            {t("history_read_now")}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((item) => (
            <div
              key={`${item.comicId}-${item.chapterId}`}
              className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between gap-4 hover:border-primary/40 transition-all"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="min-w-0">
                  <Link href={ROUTES.COMIC_DETAIL(item.comicId)}>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white truncate hover:text-primary transition-colors">
                      {t("history_comic_label").replace("{id}", item.comicId.slice(0, 8))}
                    </h3>
                  </Link>
                  <p className="text-xs font-semibold text-primary mt-1">
                    {formatChapterNumber(item.chapterNumber, { locale: language })}
                  </p>
                </div>
              </div>

              <Link
                href={ROUTES.CHAPTER_READER(item.comicId, item.chapterId)}
                className="px-4 py-2 bg-primary/10 text-primary hover:bg-primary hover:text-white rounded-xl text-xs font-bold transition-all flex-shrink-0"
              >
                {t("history_continue")}
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
