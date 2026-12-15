"use client";

import React from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";

const EditUserProfileModal = dynamic(
  () => import("@/components/user/EditUserProfileModal").then((mod) => mod.EditUserProfileModal),
  { ssr: false }
);
import { Mail, User, Edit2, Clock, CheckCircle, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import { AdRenderer } from "@/components/reader/AdRenderer";
import { useProfilePresenter } from "@/hooks/presenters/useProfilePresenter";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { ROUTES } from "@/lib/constants/routes";
import { sanitizeImageUrl, getFallbackAvatar, proxyAvatarUrl } from "@/lib/security/security-utils";

const details = (profile: NonNullable<ReturnType<typeof useAuth>["profile"]>, t: (key: string) => string, locale: string) => [
  { icon: Mail, label: t("profile_email"), value: profile.email },
  { icon: User, label: t("profile_full_name"), value: profile.full_name || "—" },
  { icon: CheckCircle, label: t("profile_status"), value: t("profile_active") },
  ...(profile.created_at
    ? [{ icon: Clock, label: t("profile_member_since"), value: new Date(profile.created_at).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" }) }]
    : []),
];

export const ProfilePageContent: React.FC = () => {
  const router = useRouter();
  const { t, language } = useLanguage();
  const {
    user,
    profile,
    isLoading,
    isEditModalOpen,
    setIsEditModalOpen,
  } = useProfilePresenter();

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4">
        <Loader2 size={28} className="animate-spin text-orange-500" />
      </div>
    );
  }

  // Graceful fallback profile if user is authenticated but DB profile row is still syncing
  const effectiveProfile = profile || (user ? {
    id: user.id,
    email: user.email ?? "",
    full_name: (user.user_metadata?.full_name as string) ?? user.email?.split("@")[0] ?? "User",
    avatar_url: (user.user_metadata?.avatar_url as string) ?? null,
    role: (user.app_metadata?.role as NonNullable<ReturnType<typeof useAuth>["profile"]>["role"]) ?? "user",
    created_at: user.created_at ?? null,
  } : null);

  if (!user || !effectiveProfile) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4">
        <div className="text-center max-w-md">
            <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center">
              <User size={28} className="text-slate-400" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">{t("profile_not_signed_in")}</h2>
            <p className="text-slate-500 dark:text-slate-400 mb-6">{t("profile_sign_in_prompt")}</p>
            <button
              onClick={() => router.push(ROUTES.LOGIN)}
              className="px-6 py-3 bg-gradient-to-r from-orange-500 to-amber-600 text-white rounded-xl font-bold shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all"
            >
              {t("profile_sign_in")}
            </button>
          </div>
        </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col">
      <div className="flex-1 w-full px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <EditUserProfileModal
            isOpen={isEditModalOpen}
            onClose={() => setIsEditModalOpen(false)}
          />

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden"
          >
            <div className="relative h-36 bg-gradient-to-br from-orange-500/20 to-amber-600/20 dark:from-orange-500/10 dark:to-amber-600/10">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsEditModalOpen(true)}
                className="absolute top-4 right-4 flex items-center gap-2 px-4 py-2.5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm text-slate-900 dark:text-white rounded-xl font-bold text-sm shadow-sm hover:bg-white dark:hover:bg-slate-900 transition-all"
              >
                <Edit2 size={15} />
                {t("profile_edit")}
              </motion.button>
            </div>

            <div className="px-8 pb-8">
              <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-10 mb-8">
                {effectiveProfile.avatar_url && sanitizeImageUrl(effectiveProfile.avatar_url) ? (
                  <Image
                  src={proxyAvatarUrl(effectiveProfile.avatar_url) || getFallbackAvatar(effectiveProfile?.full_name || "User")}
                  alt={effectiveProfile.full_name || "User avatar"}
                  width={80}
                  height={80}
                  className="w-20 h-20 rounded-2xl border-4 border-white dark:border-slate-900 object-cover shadow-lg"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = getFallbackAvatar(effectiveProfile?.full_name || "User");
                  }}
                />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 border-4 border-white dark:border-slate-900 flex items-center justify-center shadow-lg shrink-0">
                    <User size={32} className="text-white" />
                  </div>
                )}
                <div className="pb-1">
                  <h1 className="text-2xl font-black text-slate-900 dark:text-white">{effectiveProfile.full_name || "User"}</h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{effectiveProfile.email}</p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {details(effectiveProfile, t, language.toLowerCase()).map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500/10 to-amber-600/10 dark:from-orange-500/10 dark:to-amber-600/10 flex items-center justify-center shrink-0">
                      <Icon size={16} className="text-orange-500 dark:text-accent" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest">{label}</p>
                      <p className="font-bold text-slate-900 dark:text-white">{value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          <div className="xl:hidden grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 w-full">
            <AdRenderer position="left_side" />
            <AdRenderer position="right_side" />
          </div>
        </div>
      </div>
    </div>
  );
};
