"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, Mail, Lock } from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/hooks/features/use-user";
import { useLanguage } from "@/context/LanguageContext";
import { signInSchema } from "@/lib/schemas/auth";
import { ROUTES } from "@/lib/constants/routes";
import {
  AuthField,
  AuthFormShell,
  authFooterLinkClass,
} from "./AuthFormShell";

export function LoginForm() {
  const router = useRouter();
  const { t } = useLanguage();
  const { user, role, isLoading, signIn, signInWithEmail, signInWithPassword } = useUser();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  useEffect(() => {
    if (!isLoading && user) {
      const destination =
        role === "superadmin" || role === "admin" || role === "employee"
          ? ROUTES.ADMIN.DASHBOARD
          : ROUTES.USER.DASHBOARD;
      router.replace(destination);
    }
  }, [user, role, isLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = signInSchema.safeParse({ email, password });
    if (!result.success) {
      const fieldErrors: { email?: string; password?: string } = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (field === "email" || field === "password") {
          fieldErrors[field] = t(issue.message);
        }
      }
      setErrors(fieldErrors);
      return;
    }
    setIsSubmitting(true);
    try {
      await signInWithPassword(email, password);
      toast.success(t("auth_signin_success"));
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : t("auth_failed");
      toast.error(message || t("auth_failed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setIsSubmitting(true);
    try {
      await signIn();
    } catch {
      toast.error(t("auth_oauth_failed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMagicLink = async () => {
    if (!email) {
      toast.error(t("auth_email_required"));
      return;
    }
    setIsSubmitting(true);
    try {
      await signInWithEmail(email);
      toast.success(t("auth_magic_link_sent"));
    } catch {
      toast.error(t("auth_oauth_failed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthFormShell
      title={t("auth_welcome_back")}
      subtitle={t("auth_sign_in_subtitle")}
      submitLabel={t("auth_sign_in")}
      submitIcon={LogIn}
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
      footer={
        <>
          <Link href={ROUTES.REGISTER} className={authFooterLinkClass}>
            {t("auth_register")}
          </Link>
          <Link href={ROUTES.FORGET_PASSWORD} className={authFooterLinkClass}>
            {t("auth_forgot_password")}
          </Link>
        </>
      }
    >
      <AuthField
        label={t("auth_email_address")}
        icon={Mail}
        type="email"
        id="login-email"
        name="email"
        error={errors.email}
        autoComplete="email"
        value={email}
        onChange={(e) => { setEmail(e.target.value); if (errors.email) setErrors((prev) => ({ ...prev, email: undefined })); }}
        placeholder="you@example.com"
        required
      />
      <AuthField
        label={t("auth_password")}
        icon={Lock}
        type="password"
        id="login-password"
        name="password"
        error={errors.password}
        autoComplete="current-password"
        value={password}
        onChange={(e) => { setPassword(e.target.value); if (errors.password) setErrors((prev) => ({ ...prev, password: undefined })); }}
        placeholder="••••••••"
        required
      />

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-100 dark:border-slate-800" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-white dark:bg-slate-900 px-3 text-slate-400 font-bold">
            {t("auth_or")}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={handleGoogle}
        disabled={isSubmitting}
        className="w-full border border-slate-200 dark:border-slate-700 py-3 rounded-2xl text-slate-700 dark:text-slate-200 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
      >
        {t("auth_continue_google")}
      </button>
      <button
        type="button"
        onClick={handleMagicLink}
        disabled={isSubmitting}
        className="w-full border border-slate-200 dark:border-slate-700 py-3 rounded-2xl text-slate-700 dark:text-slate-200 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
      >
        {t("auth_send_magic_link")}
      </button>
    </AuthFormShell>
  );
}
