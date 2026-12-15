"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { ROUTES } from '@/lib/constants/routes';
import { resetPasswordSchema } from '@/lib/schemas/auth';
import { toast } from 'sonner';

export const ResetPasswordPage: React.FC = () => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [verifying, setVerifying] = useState(true);
  const [isRecoveryFlow, setIsRecoveryFlow] = useState(false);
  const { updatePassword } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();

  useEffect(() => {
    const hash = window.location.hash || '';
    const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
    const type = params.get('type');

    const verifyRecovery = async () => {
      try {
        const fromRecoveryLink = type === 'recovery';
        setIsRecoveryFlow(fromRecoveryLink);
      } finally {
        setVerifying(false);
      }
    };

    verifyRecovery();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const result = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!result.success) {
      setFormError(t(result.error.issues[0].message));
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(password);
      toast.success(t('reset_password_success'));
      router.replace(ROUTES.HOME);
    } catch {
      // Error already handled in context
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl p-5 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-xl bg-primary text-white flex items-center justify-center">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{t('reset_password_title')}</h1>
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{t('reset_password_subtitle')}</p>
          </div>
        </div>

        {verifying ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="animate-spin text-primary" size={28} />
          </div>
        ) : !isRecoveryFlow ? (
          <div className="space-y-4">
            <p className="text-sm font-semibold text-amber-600">
              {t('reset_password_invalid_link')}
            </p>
            <Link
              href={ROUTES.HOME}
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-slate-900 dark:bg-cyan-400 text-white dark:text-slate-950 text-sm font-bold"
            >
              {t('reset_password_return_home')}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="reset-new-password" className="text-[11px] font-black uppercase tracking-widest text-slate-400">{t('reset_password_new_label')}</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  type="password"
                  id="reset-new-password"
                  aria-invalid={!!formError}
                  aria-describedby={formError ? 'reset-password-error' : undefined}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); if (formError) setFormError(''); }}
                  placeholder={t('reset_password_new_placeholder')}
                  required
                  className="w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white border-2 border-slate-100 dark:border-slate-800 rounded-2xl py-4 pl-12 pr-4 text-sm font-bold focus:outline-none focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="reset-confirm-password" className="text-[11px] font-black uppercase tracking-widest text-slate-400">{t('reset_password_confirm_label')}</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  type="password"
                  id="reset-confirm-password"
                  aria-invalid={!!formError}
                  aria-describedby={formError ? 'reset-password-error' : undefined}
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); if (formError) setFormError(''); }}
                  placeholder={t('reset_password_confirm_placeholder')}
                  required
                  className="w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white border-2 border-slate-100 dark:border-slate-800 rounded-2xl py-4 pl-12 pr-4 text-sm font-bold focus:outline-none focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
                />
              </div>
            </div>

            {formError && (
              <p role="alert" id="reset-password-error" className="text-sm font-semibold text-rose-500">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-slate-900 dark:bg-cyan-400 py-4 rounded-2xl text-white dark:text-slate-950 font-black text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="animate-spin" size={18} /> : t('reset_password_submit')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
