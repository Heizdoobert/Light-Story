"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, KeyRound, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/hooks/features/use-user";
import { useLanguage } from "@/context/LanguageContext";
import { registerSchema } from "@/lib/schemas/auth";
import { ROUTES } from "@/lib/constants/routes";
import {
  AuthField,
  AuthFormShell,
  authFooterLinkClass,
} from "./AuthFormShell";

export function RegisterForm() {
  const router = useRouter();
  const { register } = useUser();
  const { t } = useLanguage();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = registerSchema.safeParse({
      fullName: fullName.trim(),
      email,
      password,
      confirmPassword,
    });
    if (!result.success) {
      toast.error(t(result.error.issues[0].message));
      return;
    }
    setIsSubmitting(true);
    try {
      await register(email, password, fullName.trim());
      toast.success(t("auth_register_success"));
      setRegistered(true);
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

  if (registered) {
    return (
      <AuthFormShell
        title={t("auth_create_account")}
        subtitle={t("auth_create_account_subtitle")}
        submitLabel={t("auth_go_to_sign_in")}
        submitIcon={UserPlus}
        isSubmitting={false}
        onSubmit={() => router.push(ROUTES.LOGIN)}
        footer={
          <Link href={ROUTES.LOGIN} className={authFooterLinkClass}>
            {t("auth_sign_in_link")}
          </Link>
        }
      >
        <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
          {t("auth_register_success")}
        </p>
      </AuthFormShell>
    );
  }

  return (
    <AuthFormShell
      title={t("auth_create_account")}
      subtitle={t("auth_create_account_subtitle")}
      submitLabel={t("auth_create_account")}
      submitIcon={UserPlus}
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
      footer={
        <Link href={ROUTES.LOGIN} className={authFooterLinkClass}>
          {t("auth_sign_in_link")}
        </Link>
      }
    >
      <AuthField
        label={t("auth_full_name")}
        type="text"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        placeholder="Your name"
        required
      />
      <AuthField
        label={t("auth_email_address")}
        icon={Mail}
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        required
      />
      <AuthField
        label={t("auth_password")}
        icon={Lock}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="••••••••"
        required
      />
      <AuthField
        label={t("auth_confirm_password")}
        icon={KeyRound}
        type="password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        placeholder="••••••••"
        required
      />
    </AuthFormShell>
  );
}
