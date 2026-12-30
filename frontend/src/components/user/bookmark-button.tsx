"use client";


import { useState } from 'react';
import { Bookmark } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { cn } from '@/lib/utils/cn';

export interface BookmarkButtonProps {
  comicId: string;
  className?: string;
}

export function BookmarkButton({ comicId, className = '' }: BookmarkButtonProps) {
  const [isBookmarked, setIsBookmarked] = useState(false);
  const { t } = useLanguage();

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsBookmarked((prev) => !prev);
  };

  return (
    <button
      type="button"
      data-comic-id={comicId}
      aria-pressed={isBookmarked}
      onClick={toggle}
      className={cn(
        'inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-xl font-bold text-xs transition-all border-2',
        isBookmarked
          ? 'bg-amber-500 text-white border-amber-500 hover:bg-amber-600'
          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-amber-500 hover:text-amber-500',
        className,
      )}
    >
      <Bookmark className={cn('w-4 h-4', isBookmarked && 'fill-current')} />
      <span>{isBookmarked ? t("bookmark_following") : t("bookmark_follow")}</span>
    </button>
  );
}


