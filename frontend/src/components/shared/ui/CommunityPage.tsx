"use client";

import Link from "next/link";
import { Check, Globe, Users } from "lucide-react";
import { ROUTES } from "@/lib/constants/routes";
import { useLanguage } from "@/context/LanguageContext";

type Props = {
  variant: "fanpage" | "group";
};

export const CommunityPage: React.FC<Props> = ({ variant }) => {
  const { t } = useLanguage();
  const isFanpage = variant === "fanpage";
  const Icon = isFanpage ? Globe : Users;
  const features = isFanpage
    ? [t("fanpage_feature_1"), t("fanpage_feature_2"), t("fanpage_feature_3")]
    : [t("group_feature_1"), t("group_feature_2"), t("group_feature_3")];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:py-16">
      <div className="text-center">
        <div
          className="w-16 h-16 mx-auto mb-6 rounded-full bg-orange-500/10 dark:bg-orange-500/15 flex items-center justify-center"
          aria-hidden="true"
        >
          <Icon size={30} className="text-orange-500" />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white mb-3">
          {isFanpage ? t("nav_fanpage") : t("nav_group")}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto">
          {t(isFanpage ? "fanpage_description" : "group_description")}
        </p>
        <p className="mt-3 text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl mx-auto">
          {t("footer_about")}
        </p>
      </div>

      <ul className="mt-10 space-y-3">
        {features.map((feature) => (
          <li
            key={feature}
            className="flex items-start gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3.5"
          >
            <span
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-500/10 text-orange-500"
              aria-hidden="true"
            >
              <Check size={13} />
            </span>
            <span className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {feature}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          href={`${ROUTES.SEARCH}?sort=most_viewed`}
          className="inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/25 hover:shadow-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
        >
          {t("nav_rankings")}
        </Link>
        <Link
          href={ROUTES.HOME}
          className="inline-flex items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-3 text-sm font-bold text-slate-700 dark:text-slate-200 hover:border-orange-500 hover:text-orange-500 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
        >
          {t("nav_home")}
        </Link>
      </div>
    </div>
  );
};
