"use client";

import { use, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { FormEditor } from '@/components/admin/form-editor';
import { Input } from '@/components/ui/input';
import { updateComic } from '@/lib/actions/comic.actions';
import { fetchStoryById } from '@/services/comics/story.service';
import { ROUTES } from '@/lib/constants/routes';
import { useLanguage } from '@/context/LanguageContext';

export default function AdminEditComicPage({ params }: { params: Promise<{ comicId: string }> }) {
  const { comicId } = use(params);
  const router = useRouter();
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadComic = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const story = await fetchStoryById(comicId);
      if (!story) {
        setError(t('admin_comic_edit_not_found'));
        return;
      }
      setTitle(story.title || '');
      setAuthor(story.author || '');
      setDescription(story.description || '');
    } catch (err) {
      setError((err as Error).message || t('admin_comic_edit_load_failed'));
    } finally {
      setIsLoading(false);
    }
  }, [comicId, t]);

  useEffect(() => {
    loadComic();
  }, [loadComic]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await updateComic(comicId, { title, author, description });
      if (res.success) {
        toast.success(t('admin_comic_edit_save_success'));
        router.push(ROUTES.ADMIN.COMICS);
        return;
      }
      toast.error(res.error || t('admin_comic_edit_save_failed'));
    } catch (err) {
      toast.error((err as Error).message || t('admin_comic_edit_save_failed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto py-6">
        <p className="text-sm font-semibold animate-pulse">{t('admin_comic_edit_loading')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto py-6 text-center space-y-4">
        <p className="text-sm font-semibold text-rose-500">{error}</p>
        <button
          type="button"
          onClick={loadComic}
          className="px-4 py-2 text-sm rounded-xl bg-orange-500 text-white font-semibold hover:bg-orange-600"
        >
          {t('admin_comic_edit_retry')}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-6">
      <FormEditor title={t('admin_comic_edit_title')} onSubmit={handleSubmit} isSubmitting={isSubmitting}>
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="comic-edit-title" className="text-xs font-bold text-slate-700 dark:text-slate-300">{t('admin_comic_edit_name_label')}</label>
            <Input id="comic-edit-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <label htmlFor="comic-edit-author" className="text-xs font-bold text-slate-700 dark:text-slate-300">{t('admin_comic_edit_author_label')}</label>
            <Input id="comic-edit-author" type="text" value={author} onChange={(e) => setAuthor(e.target.value)} />
          </div>
          <div className="space-y-2">
            <label htmlFor="comic-edit-description" className="text-xs font-bold text-slate-700 dark:text-slate-300">{t('admin_comic_edit_description_label')}</label>
            <textarea
              id="comic-edit-description"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>
      </FormEditor>
    </div>
  );
}
