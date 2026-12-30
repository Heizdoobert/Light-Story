"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "motion/react";
import {
  BookOpen,
  Clock,
  Eye,
  List,
  User,
  Tag,
  ChevronRight,
  ArrowLeft,
  Play,
} from "lucide-react";
import { RecommendedComics } from "@/components/comics/RecommendedComics";
import { BookmarkButton } from "@/components/user/bookmark-button";
import { useComicDetailPresenter } from "@/hooks/presenters/useComicDetailPresenter";
import type { ComicContext as Comic } from "@/services/comics/comic.service";
import type { Chapter, Category } from "@/types/entities";
import { ROUTES } from "@/lib/constants/routes";
import { normalizeName } from "@/lib/utils/slug";
import { formatChapterTitle, formatDate, formatCompactNumber } from "@/sdk";
import { useLanguage } from "@/context/LanguageContext";

type ComicDetailPageContentProps = {
  initialComic?: Comic | null;
  initialChapters?: Chapter[];
  initialCategories?: Category[];
  hydrated?: boolean;
};

export const ComicDetailPageContent: React.FC<ComicDetailPageContentProps> = ({
  initialComic = null,
  initialChapters = [],
  initialCategories = [],
  hydrated = false,
}) => {
  const {
    comicId,
    comic,
    chapters,
    categories,
    loading,
    readChapters,
    handleImageError,
    coverUrl,
    latestChapter,
    firstChapter,
    categoryArray,
    tagArray,
  } = useComicDetailPresenter({ initialComic, initialChapters, initialCategories, hydrated });
  const { t, language } = useLanguage();
  const locale = language === "EN" ? "en-US" : "vi-VN";

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!comic) {
    return (
      <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 flex flex-col items-center justify-center">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white mb-4">
          {t("detail_not_found")}
        </h1>
        <Link href={ROUTES.HOME} className="px-6 py-2 bg-primary text-white rounded-full">
          {t("detail_back_home")}
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 transition-colors duration-500 pb-20">
      <div className="relative w-full h-[30vh] sm:h-[40vh] md:h-[50vh] overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center blur-xl scale-110 opacity-50 dark:opacity-30"
          style={{ backgroundImage: `url(${coverUrl})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-50 via-zinc-50/80 dark:from-zinc-950 dark:via-zinc-950/80 to-transparent" />

        <div className="absolute top-4 left-4 sm:top-8 sm:left-8 z-10">
          <Link
            href={ROUTES.HOME}
            className="flex items-center gap-2 px-4 py-2 min-h-[44px] bg-white/20 dark:bg-black/20 backdrop-blur-md rounded-full text-slate-800 dark:text-white font-semibold hover:bg-white/40 transition"
          >
            <ArrowLeft size={18} /> {t("detail_back")}
          </Link>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-24 sm:-mt-32 md:-mt-48 relative z-20">
        <div className="flex flex-col sm:flex-row gap-6 sm:gap-10">
          <div className="flex-shrink-0 flex flex-col items-center sm:items-start w-40 min-[400px]:w-48 sm:w-64 mx-auto sm:mx-0">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full"
            >
              <Image
                src={coverUrl}
                alt={comic.title}
                width={600}
                height={800}
                onError={handleImageError}
                className="w-full aspect-[3/4] object-cover rounded-2xl shadow-2xl shadow-primary/20 border-4 border-white dark:border-slate-800"
              />
            </motion.div>

            <div className="w-full mt-6 space-y-3">
              {firstChapter ? (
                <Link
                  href={ROUTES.CHAPTER_READER(comicId, firstChapter.id)}
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-bold transition-all shadow-lg bg-primary text-white hover:bg-primary/90 hover:-translate-y-1"
                >
                  <BookOpen size={18} /> {t("detail_read_from_start")}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-bold transition-all shadow-lg bg-slate-300 dark:bg-slate-800 text-slate-500 cursor-not-allowed"
                >
                  <BookOpen size={18} /> {t("detail_read_from_start")}
                </button>
              )}

              {latestChapter ? (
                <Link
                  href={ROUTES.CHAPTER_READER(comicId, latestChapter.id)}
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-bold transition-all border-2 border-primary text-primary hover:bg-primary hover:text-white"
                >
                  <Play size={18} /> {t("detail_read_latest")}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-bold transition-all border-2 border-slate-300 dark:border-slate-700 text-slate-500 cursor-not-allowed"
                >
                  <Play size={18} /> {t("detail_read_latest")}
                </button>
              )}

              <BookmarkButton comicId={comicId} className="w-full justify-center" />
            </div>
          </div>

          <div className="flex-1 pt-2 sm:pt-10">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <div className="flex flex-wrap items-center gap-3 mb-3">
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${comic.status === "completed" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-primary/10 text-primary"}`}
                >
                  {t(comic.status === "completed" ? "status_completed" : "status_ongoing")}
                </span>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-400">
                  <Eye size={16} /> {formatCompactNumber(comic.viewCount || 0, locale)}{" "}
                  {t("detail_views")}
                </div>
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-slate-900 dark:text-white leading-tight mb-4">
                {comic.title}
              </h1>

              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium mb-6">
                <User size={18} className="text-primary" />
                {t("detail_author")}{" "}
                <span className="text-slate-900 dark:text-white font-bold">
                  {comic.author || t("detail_updating")}
                </span>
              </div>

              {categoryArray.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mb-6">
                  <Tag size={16} className="text-slate-400" />
                  {categoryArray.map((cat, idx) => {
                    const catObj = categories.find(
                      (c) => c.name === cat || c.id === cat,
                    );

                    return (
                      <Link
                        key={idx}
                        href={catObj ? `${ROUTES.GENRES}/${normalizeName(catObj.name)}` : `${ROUTES.SEARCH}?category=${encodeURIComponent(cat)}`}
                        className="px-3 py-1 inline-flex items-center min-h-[44px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 hover:border-primary hover:text-primary transition cursor-pointer"
                      >
                        {cat}
                      </Link>
                    );
                  })}
                </div>
              )}

              {tagArray.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mb-6">
                  <Tag size={16} className="text-purple-400" />
                  {tagArray.map((tag, idx) => (
                    <Link
                      key={idx}
                      href={`${ROUTES.SEARCH}?tag=${encodeURIComponent(tag)}`}
                      className="px-3 py-1 inline-flex items-center min-h-[44px] bg-purple-50 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-700 rounded-lg text-xs font-bold text-purple-700 dark:text-purple-300 hover:border-purple-500 hover:text-purple-500 transition cursor-pointer"
                    >
                      {tag}
                    </Link>
                  ))}
                </div>
              )}

              <div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-md rounded-2xl p-5 border border-slate-200 dark:border-slate-800">
                <h3 className="font-black text-slate-800 dark:text-white mb-2 flex items-center gap-2">
                  <List size={18} className="text-primary" /> {t("detail_summary")}
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                  {comic.description || t("detail_no_description")}
                </p>
              </div>
            </motion.div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-8 sm:mt-12 md:mt-16 bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 md:p-8 shadow-xl border border-slate-200 dark:border-slate-800"
        >
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-3">
              <List size={22} className="text-primary" /> {t("chapter_list")}
            </h2>
            <span className="text-sm font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
              {chapters.length} {t("detail_chapters")}
            </span>
          </div>

          {chapters.length === 0 ? (
            <div className="text-center py-10 text-slate-500 dark:text-slate-400">
              {t("detail_no_chapters")}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {chapters.map((chapter) => (
                <Link
                  key={chapter.id}
                  href={ROUTES.CHAPTER_READER(comicId, chapter.id)}
                  className="group flex items-center justify-between p-4 rounded-2xl border border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-950/30 hover:bg-white dark:hover:bg-slate-800 hover:border-primary/50 transition-all hover:shadow-md"
                >
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm truncate group-hover:text-primary transition flex items-center gap-2">
                      {readChapters.has(chapter.chapter_number || 0) && (
                        <span className="text-emerald-500 shrink-0" title={t("detail_read")}>✓</span>
                      )}
                      {formatChapterTitle(chapter.chapter_number ?? '', chapter.title, { locale })}
                    </h4>
                    <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400 font-medium">
                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        {chapter.created_at
                          ? formatDate(chapter.created_at, locale)
                          : null}
                      </span>
                    </div>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-slate-300 group-hover:text-primary transition-transform group-hover:translate-x-1"
                  />
                </Link>
              ))}
            </div>
          )}
        </motion.div>

        <RecommendedComics comicId={comicId} />
      </div>
    </div>
  );
};
