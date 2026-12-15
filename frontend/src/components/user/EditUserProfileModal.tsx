"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { supabase } from '@/lib/supabase/client';
import { X, Loader } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/lib/utils/error-utils';
import { sanitizeImageUrl } from '@/lib/security/security-utils';
import Image from 'next/image';

interface EditUserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EditUserProfileModal: React.FC<EditUserProfileModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { profile, user, updateProfile } = useAuth();
  const { t } = useLanguage();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });
  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [fullNameError, setFullNameError] = useState<string | null>(null);
  const [avatarUrlError, setAvatarUrlError] = useState<string | null>(null);
  const safeAvatarUrl = sanitizeImageUrl(previewUrl || avatarUrl);

  const validateFullName = (value: string): string | null => {
    const trimmed = value.trim();
    if (!trimmed) return t('profile_name_required');
    if (trimmed.length < 2) return t('profile_name_too_short');
    if (trimmed.length > 80) return t('profile_name_too_long');
    return null;
  };

  const validateAvatarUrl = (value: string): string | null => {
    const trimmed = value.trim();
    if (!trimmed) return null;

    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return t('profile_avatar_url_protocol');
      }
      return null;
    } catch {
      return t('profile_avatar_url_invalid');
    }
  };

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setAvatarUrl(profile.avatar_url || '');
      setFullNameError(null);
      setAvatarUrlError(null);
      setPreviewUrl(null);
    }
  }, [profile, isOpen]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const focusables = panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusables || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus();
    };
  }, [isOpen]);

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user || !supabase) return;

    const safeTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!safeTypes.includes(file.type)) {
      toast.error(t('profile_avatar_file_type'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setIsUploadingAvatar(true);
    setAvatarUrlError(null);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
      setAvatarUrl(data.publicUrl);
      toast.success(t('profile_avatar_uploaded'));
    } catch (error) {
      console.error('Error uploading avatar:', error);
      toast.error(t('profile_avatar_upload_failed'));
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const nextFullNameError = validateFullName(fullName);
    const nextAvatarUrlError = validateAvatarUrl(avatarUrl);

    setFullNameError(nextFullNameError);
    setAvatarUrlError(nextAvatarUrlError);

    if (nextFullNameError || nextAvatarUrlError) {
      return;
    }

    setIsLoading(true);
    try {
      await updateProfile({
        full_name: fullName.trim(),
        avatar_url: avatarUrl.trim() || null,
      });

      toast.success(t('profile_updated_success'));
      onClose();
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error(getErrorMessage(error, 'update_profile'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 z-40"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 flex items-center justify-center z-50 p-4"
          >
            <div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-profile-title"
              className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 overflow-y-auto max-h-[90vh]"
            >
              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800">
                <h2 id="edit-profile-title" className="font-bold text-slate-900 dark:text-white uppercase tracking-wide text-sm">{t('profile_edit_title')}</h2>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={onClose}
                  aria-label={t('modal_close')}
                  className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="p-6 space-y-6">
                {/* Avatar Section */}
                <div className="space-y-3">
                  <label className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">{t('profile_picture_label')}</label>
                  <div className="flex items-center gap-4">
                    {safeAvatarUrl && (safeAvatarUrl.startsWith("blob:") || safeAvatarUrl.startsWith("http") || safeAvatarUrl.startsWith("/")) ? (
                        <Image
                          src={safeAvatarUrl}
                          alt={t('profile_avatar_alt')}
                          width={64}
                          height={64}
                          className="w-16 h-16 rounded-full object-cover border-2 border-slate-200 dark:border-slate-700"
                        />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-purple-500 border-2 border-slate-200 dark:border-slate-700 flex items-center justify-center">
                        <span className="text-xs font-bold text-white">AVATAR</span>
                      </div>
                    )}
                    <label className="flex-1">
                      <input
                        type="file"
                        accept="image/*"
                        id="profile-avatar-upload"
                        onChange={handleAvatarUpload}
                        disabled={isUploadingAvatar}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => document.getElementById('profile-avatar-upload')?.click()}
                        disabled={isUploadingAvatar}
                        className="w-full px-4 py-2 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl hover:border-primary dark:hover:border-primary transition-colors text-sm font-bold text-slate-600 dark:text-slate-400 hover:text-primary dark:hover:text-primary disabled:opacity-50"
                      >
                        {isUploadingAvatar ? (
                          <div className="flex items-center justify-center gap-2">
                            <Loader size={16} className="animate-spin" />
                            {t('profile_uploading')}
                          </div>
                        ) : (
                          t('profile_change_avatar')
                        )}
                      </button>
                    </label>
                  </div>
                </div>

                {/* Full Name */}
                <div className="space-y-2">
                  <label htmlFor="fullName" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                    {t('profile_full_name')}
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t('profile_full_name_placeholder')}
                    aria-invalid={fullNameError ? true : undefined}
                    aria-describedby={fullNameError ? "fullName-error" : undefined}
                    className={`w-full px-4 py-3 border rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors ${
                      fullNameError ? 'border-red-400 dark:border-red-500' : 'border-slate-300 dark:border-slate-600'
                    }`}
                  />
                  {fullNameError && (
                    <p id="fullName-error" className="text-xs font-semibold text-red-500">{fullNameError}</p>
                  )}
                </div>

                {/* Avatar URL */}
                <div className="space-y-2">
                  <label htmlFor="avatarUrl" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                    {t('profile_avatar_url_label')}
                  </label>
                  <input
                    id="avatarUrl"
                    type="url"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://example.com/avatar.jpg"
                    aria-invalid={avatarUrlError ? true : undefined}
                    aria-describedby={avatarUrlError ? "avatarUrl-error" : undefined}
                    className={`w-full px-4 py-3 border rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors ${
                      avatarUrlError ? 'border-red-400 dark:border-red-500' : 'border-slate-300 dark:border-slate-600'
                    }`}
                  />
                  {avatarUrlError && (
                    <p id="avatarUrl-error" className="text-xs font-semibold text-red-500">{avatarUrlError}</p>
                  )}
                </div>

                {/* Email (Read-only) */}
                <div className="space-y-2">
                  <label htmlFor="email" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                    {t('profile_email_immutable_label')}
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={profile?.email || ''}
                    disabled
                    className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 focus:outline-none transition-colors cursor-not-allowed"
                  />
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl text-slate-900 dark:text-white font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    {t('profile_cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading || isUploadingAvatar}
                    className="flex-1 px-4 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
                  >
                    {isLoading ? (
                      <>
                        <Loader size={18} className="animate-spin" />
                        {t('profile_saving')}
                      </>
                    ) : (
                      t('profile_save_changes')
                    )}
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
