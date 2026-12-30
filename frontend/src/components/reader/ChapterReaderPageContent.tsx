"use client";

import React, { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Home,
  List,
  ArrowUp,
  Play,
  Square,
  Maximize2,
  Minimize2,
  LayoutGrid,
  Download,
  Sun,
  Moon,
  Bookmark,
  BookOpen,
  Eye,
  EyeOff,
} from "lucide-react";
import { ChapterImage } from "@/components/reader/ChapterImage";
import { AdRenderer } from "@/components/reader/AdRenderer";
import { ChapterCommentsSection } from "@/components/reader/ChapterCommentsSection";
import { useReadChapterPresenter, type ReaderInitialData } from "@/hooks/presenters/useReadChapterPresenter";
import { ROUTES } from "@/lib/constants/routes";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { formatChapterTitle, formatChapterNumber } from "@/sdk";
import { revokeCbzPageUrls } from "@/lib/cbz/cbz-reader";

export interface ChapterReaderPageContentProps {
  initialData?: ReaderInitialData | null;
}

export const ChapterReaderPageContent: React.FC<ChapterReaderPageContentProps> = ({ initialData }) => {
  const {
    comicId,
    chapterId,
    comic,
    currentChapter,
    allChapters,
    images,
    loading,
    showToolbar,
    setShowToolbar,
    showChapterMenu,
    setShowChapterMenu,
    autoAdvance,
    setAutoAdvance,
    fitScreen,
    setFitScreen,
    showThumbnails,
    setShowThumbnails,
    downloading,
    progress,
    theme,
    toggleTheme,
    autoScrollSpeed,
    setAutoScrollSpeed,
    handleTouchStart,
    handleTouchEnd,
    handleSelectChapter,
    scrollToTop,
    scrollToPage,
    handleDownload,
    prevChapter,
    nextChapter,
    isBookmarked,
    toggleBookmark,
    readingMode,
    changeReadingMode,
    currentPageIndex,
  } = useReadChapterPresenter(initialData);
  const chapterTriggerRef = useRef<HTMLButtonElement>(null);
  const chapterOptionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [chapterPendingFocus, setChapterPendingFocus] = useState<number | null>(null);

  useEffect(() => {
    if (showChapterMenu && chapterPendingFocus !== null) {
      chapterOptionRefs.current[chapterPendingFocus]?.focus();
      setChapterPendingFocus(null);
    }
  }, [showChapterMenu, chapterPendingFocus]);

  const focusChapterOption = (index: number) => {
    chapterOptionRefs.current[index]?.focus();
  };

  const handleChapterMenuKeyDown = (event: React.KeyboardEvent) => {
    const activeIndex = chapterOptionRefs.current.indexOf(
      document.activeElement as HTMLDivElement,
    );
    const currentIndex = allChapters.findIndex((chap) => chap.id === chapterId);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      if (!showChapterMenu) {
        setShowChapterMenu(true);
        setChapterPendingFocus(currentIndex >= 0 ? currentIndex : 0);
        return;
      }
      const nextIndex =
        activeIndex < 0
          ? currentIndex >= 0
            ? currentIndex
            : 0
          : Math.min(Math.max(activeIndex + direction, 0), allChapters.length - 1);
      focusChapterOption(nextIndex);
    } else if (event.key === "Home" && showChapterMenu) {
      event.preventDefault();
      focusChapterOption(0);
    } else if (event.key === "End" && showChapterMenu) {
      event.preventDefault();
      focusChapterOption(allChapters.length - 1);
    } else if (
      (event.key === "Enter" || event.key === " ") &&
      showChapterMenu &&
      activeIndex >= 0
    ) {
      event.preventDefault();
      handleSelectChapter(allChapters[activeIndex].id);
      chapterTriggerRef.current?.focus();
    } else if (event.key === "Escape" && showChapterMenu) {
      event.preventDefault();
      setShowChapterMenu(false);
      chapterTriggerRef.current?.focus();
    } else if (event.key === "Tab" && showChapterMenu) {
      setShowChapterMenu(false);
    }
  };

  const { language, t } = useLanguage();
  const router = useRouter();

  // Keyboard navigation: ArrowRight -> next chapter, ArrowLeft -> previous chapter
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const editable =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (e.metaKey || e.ctrlKey || e.altKey || editable) return;
      if (e.key === "ArrowRight" && nextChapter) {
        e.preventDefault();
        void router.push(ROUTES.CHAPTER_READER(comicId, nextChapter.id));
        return;
      }
      if (e.key === "ArrowLeft" && prevChapter) {
        e.preventDefault();
        void router.push(ROUTES.CHAPTER_READER(comicId, prevChapter.id));
        return;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [comicId, nextChapter, prevChapter, router]);

  const [activeIndex, setActiveIndex] = useState(currentPageIndex || 0);
  const activeIndexRef = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const intersectingMapRef = useRef<Map<number, IntersectionObserverEntry>>(new Map());

  // Reset activeIndex when chapter changes
  useEffect(() => {
    setActiveIndex(0);
    activeIndexRef.current = 0;
    intersectingMapRef.current.clear();
  }, [chapterId]);

  // Sync activeIndex with presenter's currentPageIndex (e.g. thumbnail bar navigation)
  useEffect(() => {
    if (typeof currentPageIndex === "number" && currentPageIndex >= 0) {
      setActiveIndex(currentPageIndex);
      activeIndexRef.current = currentPageIndex;
    }
  }, [currentPageIndex]);

  // Revoke CBZ blob URLs on chapter change or unmount
  const imagesRef = useRef(images);
  useEffect(() => {
    const prev = imagesRef.current;
    if (prev !== images && prev.length > 0) {
      revokeCbzPageUrls(prev);
    }
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    return () => {
      revokeCbzPageUrls(imagesRef.current);
    };
  }, [chapterId]);

  // IntersectionObserver to track viewport active page and update sliding window smoothly
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idxStr = entry.target.getAttribute("data-page-index");
          if (idxStr !== null) {
            const idx = parseInt(idxStr, 10);
            if (!isNaN(idx)) {
              if (entry.isIntersecting) {
                intersectingMapRef.current.set(idx, entry);
              } else {
                intersectingMapRef.current.delete(idx);
              }
            }
          }
        }

        let bestIdx = -1;
        let maxArea = -1;

        for (const [idx, entry] of intersectingMapRef.current.entries()) {
          const rect = entry.intersectionRect;
          const area = rect.width * rect.height;
          if (area > maxArea) {
            maxArea = area;
            bestIdx = idx;
          }
        }

        if (bestIdx >= 0 && bestIdx !== activeIndexRef.current) {
          activeIndexRef.current = bestIdx;
          setActiveIndex(bestIdx);
        }
      },
      {
        root: null,
        threshold: [0, 0.25, 0.5, 0.75, 1.0],
      }
    );

    const elements = container.querySelectorAll("[data-page-index]");
    elements.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
    };
  }, [chapterId, images.length]);

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!currentChapter) {
    return (
      <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 flex flex-col items-center justify-center">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white mb-4">
          {t("reader_chapter_not_found")}
        </h1>
        <Link href={ROUTES.HOME} className="px-6 py-2 bg-primary text-white rounded-full">
          {t("reader_back_home")}
        </Link>
      </div>
    );
  }

  const chapterNavClass = (chapter: typeof prevChapter) =>
    `flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-5 py-3 rounded-xl font-bold text-xs sm:text-base transition-all flex-1 border ${
      chapter
        ? "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary dark:hover:border-primary dark:hover:text-primary"
        : "border-transparent bg-slate-100 dark:bg-white/5 text-slate-400 dark:text-zinc-600 pointer-events-none"
    }`;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 transition-colors flex flex-col">
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="h-1 bg-slate-200 dark:bg-slate-800">
          <div className="h-full bg-primary transition-all duration-150" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="max-w-4xl mx-auto w-full px-4 py-8 text-center flex-shrink-0">
        <Link
          href={ROUTES.COMIC_DETAIL(comicId)}
          className="inline-flex items-center min-h-[44px] text-xl sm:text-2xl font-black text-slate-900 dark:text-white hover:text-primary transition-colors mb-2"
        >
          <h1 className="inline">{comic?.title || "Tên Truyện Đang Cập Nhật"}</h1>
        </Link>
        <div className="text-slate-500 dark:text-zinc-400 font-medium text-sm sm:text-base">
          {formatChapterTitle(currentChapter?.chapter_number ?? "?", currentChapter?.title, { locale: language })}
        </div>

        <AdRenderer position="header" />
      </div>

      <div
        ref={containerRef}
        className={`w-full mx-auto bg-white dark:bg-black flex-1 flex flex-col items-center min-h-[60vh] transition-colors shadow-sm touch-pan-y ${fitScreen ? "max-w-full" : "max-w-[800px]"}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={() => setShowToolbar(!showToolbar)}
      >
        {images.length === 0 ? (
          <div className="py-20 text-slate-400 dark:text-zinc-500 font-medium">
            {t("reader_chapter_not_found")}
          </div>
        ) : readingMode === "single" ? (
          <div className="w-full flex flex-col items-center">
            <div className="w-full flex items-center justify-center min-h-[60vh]">
              {images[activeIndex] && (
                <div id={`page-${activeIndex}`} data-page-index={activeIndex} className="w-full flex justify-center">
                  <ChapterImage
                    src={images[activeIndex]}
                    alt={`Trang ${activeIndex + 1}`}
                    index={activeIndex}
                    fitScreen={fitScreen}
                    priority={true}
                  />
                </div>
              )}
            </div>
            <div className="flex items-center justify-center gap-3 py-4 w-full">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const prev = Math.max(0, activeIndex - 1);
                  scrollToPage(prev);
                }}
                disabled={activeIndex <= 0}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 disabled:opacity-40 font-bold text-xs sm:text-sm text-slate-700 dark:text-slate-200 transition-colors hover:bg-primary hover:text-white"
              >
                {t("reader_prev_chapter")}
              </button>
              <span className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400">
                {activeIndex + 1} / {images.length}
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const next = Math.min(images.length - 1, activeIndex + 1);
                  scrollToPage(next);
                }}
                disabled={activeIndex >= images.length - 1}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 disabled:opacity-40 font-bold text-xs sm:text-sm text-slate-700 dark:text-slate-200 transition-colors hover:bg-primary hover:text-white"
              >
                {t("reader_next_chapter")}
              </button>
            </div>
          </div>
        ) : (
          images.map((imgUrl, idx) => {
            const inWindow =
              idx >= Math.max(0, activeIndex - 3) &&
              idx <= Math.min(images.length - 1, activeIndex + 3);

            return (
              <React.Fragment key={`${imgUrl}-${idx}`}>
                {inWindow ? (
                  <div
                    id={`page-${idx}`}
                    data-page-index={idx}
                    className="w-full"
                  >
                    <ChapterImage
                      src={imgUrl}
                      alt={`Trang ${idx + 1}`}
                      index={idx}
                      fitScreen={fitScreen}
                      priority={idx === 0}
                    />
                  </div>
                ) : (
                  <div
                    id={`page-${idx}`}
                    data-page-index={idx}
                    className="w-full flex items-center justify-center my-1 min-h-[360px] sm:min-h-[520px] rounded-lg bg-slate-100/50 dark:bg-slate-900/30 text-slate-400 text-xs transition-colors"
                  >
                    <span>Trang {idx + 1}</span>
                  </div>
                )}
                {(idx + 1) % 4 === 0 && idx < images.length - 1 && (
                  <AdRenderer position="middle" />
                )}
              </React.Fragment>
            );
          })
        )}
      </div>

      <div className="w-full max-w-[800px] mx-auto px-2 sm:px-4 mt-2">
        <AdRenderer position="sidebar" />
      </div>

      <div className="w-full max-w-[800px] mx-auto px-2 sm:px-4 py-6 sm:py-8 flex items-center justify-between gap-3 sm:gap-4 border-t border-slate-200 dark:border-white/5 mt-4">
        {prevChapter ? (
          <Link
            href={ROUTES.CHAPTER_READER(comicId, prevChapter.id)}
            className={chapterNavClass(prevChapter)}
          >
            <ChevronLeft size={18} />{" "}
            <span className="line-clamp-1">{t("reader_prev_chapter")}</span>
          </Link>
        ) : (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className={chapterNavClass(prevChapter)}
          >
            <ChevronLeft size={18} />{" "}
            <span className="line-clamp-1">{t("reader_prev_chapter")}</span>
          </button>
        )}
        {nextChapter ? (
          <Link
            href={ROUTES.CHAPTER_READER(comicId, nextChapter.id)}
            className={chapterNavClass(nextChapter)}
          >
            <span className="line-clamp-1">{t("reader_next_chapter")}</span>{" "}
            <ChevronRight size={18} />
          </Link>
        ) : (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className={chapterNavClass(nextChapter)}
          >
            <span className="line-clamp-1">{t("reader_next_chapter")}</span>{" "}
            <ChevronRight size={18} />
          </button>
        )}
      </div>

      {showThumbnails && (
        <div className="fixed bottom-16 left-0 right-0 z-[65] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800 px-2 py-2">
          <div className="max-w-[700px] mx-auto flex gap-2 overflow-x-auto pb-1">
            {images.map((imgUrl, idx) => (
              <button
                key={idx}
                onClick={() => scrollToPage(idx)}
                className="flex-shrink-0 w-16 h-24 rounded-lg overflow-hidden border-2 border-transparent hover:border-primary dark:hover:border-primary transition-colors"
              >
                <Image
                  src={imgUrl}
                  alt={`Trang ${idx + 1}`}
                  width={64}
                  height={96}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        className={`fixed bottom-0 left-0 right-0 z-[60] pointer-events-none transition-transform duration-300 ease-in-out ${
          showToolbar ? "translate-y-0" : "translate-y-full"
        }`}
        inert={!showToolbar}
      >
        <div className="pointer-events-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800 px-3 py-2 sm:py-2.5 pb-safe shadow-[0_-10px_30px_rgba(0,0,0,0.08)] dark:shadow-2xl transition-colors">
          <div className="max-w-[700px] mx-auto flex items-center justify-start overflow-x-auto gap-2 pb-1">
            <Link
              href={ROUTES.HOME}
              className="p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-all flex-shrink-0"
              title={t("reader_home")}
              aria-label={t("reader_home")}
            >
              <Home size={18} />
            </Link>

            <button
              onClick={toggleTheme}
              className="p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-all flex-shrink-0"
              title={theme === "dark" ? t("reader_theme_light") : t("reader_theme_dark")}
              aria-label={theme === "dark" ? t("reader_theme_light") : t("reader_theme_dark")}
              aria-pressed={theme === "dark"}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button
              onClick={toggleBookmark}
              className={`p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl transition-all flex-shrink-0 ${
                isBookmarked
                  ? "bg-amber-500 text-white shadow-md shadow-amber-500/30"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
              title={isBookmarked ? t("reader_bookmark_remove") : t("reader_bookmark_add")}
              aria-label={isBookmarked ? t("reader_bookmark_remove") : t("reader_bookmark_add")}
              aria-pressed={isBookmarked}
            >
              <Bookmark size={18} className={isBookmarked ? "fill-current" : ""} />
            </button>

            {prevChapter ? (
              <Link
                href={ROUTES.CHAPTER_READER(comicId, prevChapter.id)}
                className="flex items-center justify-center p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl transition-all flex-shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-primary hover:text-white dark:hover:bg-primary dark:hover:text-white"
                title={t("reader_prev_chapter")}
                aria-label={t("reader_prev_chapter")}
              >
                <ChevronLeft size={18} />
              </Link>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="flex items-center justify-center p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl transition-all flex-shrink-0 bg-slate-50 dark:bg-slate-800/40 text-slate-300 dark:text-slate-700"
                title={t("reader_prev_chapter")}
                aria-label={t("reader_prev_chapter")}
              >
                <ChevronLeft size={18} />
              </button>
            )}

            <div className="flex-1 relative min-w-[120px] max-w-[280px] sm:max-w-[380px]" onKeyDown={handleChapterMenuKeyDown}>
              <button
                ref={chapterTriggerRef}
                onClick={() => setShowChapterMenu(!showChapterMenu)}
                aria-expanded={showChapterMenu}
                aria-haspopup="listbox"
                aria-controls="reader-chapter-listbox"
                className="w-full flex items-center justify-between gap-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white font-extrabold rounded-xl px-3.5 py-2 min-h-[44px] transition-all text-xs sm:text-sm shadow-md shadow-blue-500/25 dark:shadow-blue-900/40 hover:scale-[1.02] active:scale-[0.98] border border-white/20"
              >
                <span className="truncate tracking-wide">
                  {formatChapterNumber(currentChapter?.chapter_number, { locale: language }) || currentChapter?.title || t("reader_select_chapter")}
                </span>
                <List size={16} className="text-white/90 flex-shrink-0" />
              </button>

              {showChapterMenu && (
                <div
                  id="reader-chapter-listbox"
                  role="listbox"
                  aria-label={t("reader_select_chapter")}
                  className="absolute bottom-full mb-3 left-0 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl max-h-[50vh] overflow-y-auto z-[70] p-1.5 transition-colors"
                >
                  {allChapters.map((chap, index) => (
                    <div
                      key={chap.id}
                      ref={(element) => {
                        chapterOptionRefs.current[index] = element;
                      }}
                      role="option"
                      aria-selected={chapterId === chap.id}
                      tabIndex={-1}
                      onClick={() => handleSelectChapter(chap.id)}
                      className={`w-full text-left px-3.5 py-2.5 min-h-[44px] flex items-center rounded-lg text-xs sm:text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary hover:bg-slate-100 dark:hover:bg-slate-800 ${
                        chapterId === chap.id
                          ? "text-blue-600 dark:text-blue-400 font-black bg-blue-50 dark:bg-blue-950/40"
                          : "text-slate-700 dark:text-slate-200 font-semibold"
                      }`}
                    >
                      {formatChapterNumber(chap.chapter_number, { locale: language }) || chap.title}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {nextChapter ? (
              <Link
                href={ROUTES.CHAPTER_READER(comicId, nextChapter.id)}
                className="flex items-center justify-center p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl transition-all flex-shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-primary hover:text-white dark:hover:bg-primary dark:hover:text-white"
                title={t("reader_next_chapter")}
                aria-label={t("reader_next_chapter")}
              >
                <ChevronRight size={18} />
              </Link>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="flex items-center justify-center p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl transition-all flex-shrink-0 bg-slate-50 dark:bg-slate-800/40 text-slate-300 dark:text-slate-700"
                title={t("reader_next_chapter")}
                aria-label={t("reader_next_chapter")}
              >
                <ChevronRight size={18} />
              </button>
            )}

            <button
              onClick={() => setShowThumbnails(!showThumbnails)}
              className={`p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl transition-all flex-shrink-0 ${
                showThumbnails
                  ? "bg-primary text-white shadow-md shadow-primary/30"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
              title={t("reader_thumbnails")}
              aria-label={t("reader_thumbnails")}
              aria-pressed={showThumbnails}
            >
              <LayoutGrid size={18} />
            </button>

            <button
              onClick={() => changeReadingMode(readingMode === "single" ? "webtoon" : "single")}
              className={`p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl transition-all flex-shrink-0 ${
                readingMode === "single"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
              title={
                readingMode === "single"
                  ? t("reader_mode_to_webtoon")
                  : t("reader_mode_to_single")
              }
              aria-label={t("reader_mode_toggle")}
            >
              <BookOpen size={18} />
            </button>

            <button
              onClick={handleDownload}
              disabled={downloading}
              aria-label={t("reader_download_label")}
              aria-busy={downloading}
              className="p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-all flex-shrink-0 disabled:opacity-40"
              title={downloading ? t("reader_downloading") : t("reader_download_label")}
            >
              <Download size={18} />
            </button>

            <button
              onClick={() => setFitScreen(!fitScreen)}
              className={`p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl transition-all flex-shrink-0 ${
                fitScreen
                  ? "bg-primary text-white shadow-md shadow-primary/30"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
              title={fitScreen ? t("reader_fit_screen") : t("reader_fit_width")}
              aria-label={fitScreen ? t("reader_fit_screen") : t("reader_fit_width")}
              aria-pressed={fitScreen}
            >
              {fitScreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>

            <button
              onClick={() => setAutoAdvance(!autoAdvance)}
              className={`p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl transition-all flex-shrink-0 ${
                autoAdvance
                  ? "bg-primary text-white shadow-md shadow-primary/30"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
              title={autoAdvance ? t("reader_auto_advance_off") : t("reader_auto_advance_on")}
              aria-label={autoAdvance ? t("reader_auto_advance_off") : t("reader_auto_advance_on")}
              aria-pressed={autoAdvance}
            >
              {autoAdvance ? <Play size={18} /> : <Square size={18} />}
            </button>

            <button
              onClick={() => setAutoScrollSpeed((prev) => (prev >= 3 ? 0 : prev + 1))}
              className={`p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl transition-all flex-shrink-0 font-bold text-xs ${
                autoScrollSpeed > 0
                  ? "bg-primary text-white shadow-md shadow-primary/30"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
              title={autoScrollSpeed > 0 ? t("reader_scroll_speed") + `: ${autoScrollSpeed}x` : t("reader_auto_scroll")}
              aria-label={autoScrollSpeed > 0 ? `${t("reader_scroll_speed")}: ${autoScrollSpeed}x` : t("reader_auto_scroll")}
            >
              {autoScrollSpeed > 0 ? `${autoScrollSpeed}x` : t("reader_auto_scroll")}
            </button>

            <button
              onClick={scrollToTop}
              className="p-2.5 sm:p-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-all flex-shrink-0"
              title={t("reader_scroll_top")}
              aria-label={t("reader_scroll_top")}
            >
              <ArrowUp size={18} />
            </button>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setShowToolbar(!showToolbar)}
        aria-expanded={showToolbar}
        aria-label={t("reader_toggle_toolbar")}
        title={t("reader_toggle_toolbar")}
        className={`fixed right-4 z-[61] p-2.5 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full shadow-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
          showToolbar
            ? "bottom-20 bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300"
            : "bottom-4 bg-slate-900/85 dark:bg-white/90 text-white dark:text-slate-900"
        }`}
      >
        {showToolbar ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>

      <ChapterCommentsSection
        chapterId={chapterId}
        comicId={comicId}
      />

      {showChapterMenu && (
        <div
          className="fixed inset-0 z-[55] bg-slate-900/20 dark:bg-black/50 backdrop-blur-[1px]"
          onClick={() => setShowChapterMenu(false)}
        />
      )}
    </div>
  );
};
