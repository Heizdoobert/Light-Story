"use client";

import {
  HardDrive,
  BarChart3,
  Cloud,
  RefreshCw,
  CheckCircle,
  Layers,
  Database,
  Globe,
  Eye,
} from "lucide-react";
import { useAdminAnalytics } from "@/hooks/features/use-admin-analytics";
import { useRoleGuard } from "@/hooks/common/use-role-guard";
import { ROUTES } from "@/lib/constants/routes";
import { useLanguage } from "@/context/LanguageContext";

export default function AdminAnalyticsPage() {
  useRoleGuard(["superadmin"], ROUTES.ADMIN.COMICS);
  const { t, language } = useLanguage();
  const locale = language === "EN" ? "en-US" : "vi-VN";
  const { loading, data, error, usagePct, refresh } = useAdminAnalytics();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100 flex items-center gap-3">
            <BarChart3 className="text-orange-500" size={32} />
            {t("admin_analytics_title")}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t("admin_analytics_subtitle")}
          </p>
        </div>
        <button
          onClick={refresh}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50 shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          <span>{t("admin_analytics_refresh")}</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-4 rounded-xl flex items-center gap-3">
          <div className="flex-1">
            <h3 className="font-bold text-lg">{t("admin_analytics_error_title")}</h3>
            <p className="text-sm opacity-90">{error}</p>
          </div>
        </div>
      )}

      {error && !data ? (
        <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 p-12 rounded-2xl text-center shadow-xl">
          <Database size={48} className="mx-auto mb-4 text-slate-300 dark:text-slate-600 opacity-50" />
          <p>{t("admin_analytics_no_data")}</p>
        </div>
      ) : (
        <>
          {/* Top Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white p-6 rounded-2xl shadow-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t("admin_analytics_r2_used")}</span>
                <HardDrive size={20} className="text-orange-400" />
              </div>
              <p className="text-3xl font-black text-slate-900 dark:text-white">{loading ? "..." : `${data?.r2_usage_gb ?? 0} GB`}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{data?.r2_allocated_gb != null ? t("admin_analytics_of_total").replace("{total}", String(data.r2_allocated_gb)) : "—"}</p>
            </div>

            <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white p-6 rounded-2xl shadow-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t("admin_analytics_r2_objects")}</span>
                <Cloud size={20} className="text-cyan-400" />
              </div>
              <p className="text-3xl font-black text-cyan-400">{loading ? "..." : (data?.r2_object_count ?? 0).toLocaleString(locale)}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t("admin_analytics_r2_objects_desc")}</p>
            </div>

            <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white p-6 rounded-2xl shadow-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t("admin_analytics_efficiency")}</span>
                <Database size={20} className="text-emerald-400" />
              </div>
              <p className="text-3xl font-black text-emerald-400">
                {loading ? "..." : data?.storage_efficiency_pct != null ? `${data.storage_efficiency_pct}%` : "—"}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t("admin_analytics_efficiency_desc")}</p>
            </div>

            <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white p-6 rounded-2xl shadow-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t("admin_analytics_backlog")}</span>
                <Layers size={20} className="text-purple-400" />
              </div>
              <p className="text-3xl font-black text-purple-400">
                {loading ? "..." : (data?.queue_backlog ?? 0).toLocaleString(locale)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t("admin_analytics_backlog_desc")}</p>
            </div>

            <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white p-6 rounded-2xl shadow-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t("admin_analytics_page_views_30d")}</span>
                <Eye size={20} className="text-cyan-400" />
              </div>
              <p className="text-3xl font-black text-cyan-400">{loading ? "..." : (data?.page_views ?? 0).toLocaleString(locale)}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t("admin_analytics_page_views_desc")}</p>
            </div>
          </div>

          {/* R2 Storage Gauge */}
          <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl p-6 shadow-xl space-y-6">
            <h3 className="font-bold text-lg border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center gap-2">
              <HardDrive className="text-orange-500" size={20} />
              {t("admin_analytics_r2_usage_title")}
            </h3>

            <div className="space-y-4">
              <div className="flex justify-between items-center text-sm font-semibold">
                <span className="text-slate-600 dark:text-slate-300">{t("admin_analytics_r2_usage_label")}</span>
                <span className="text-orange-400 font-bold">{data?.r2_usage_gb ?? 0} GB / {data?.r2_allocated_gb != null ? `${data.r2_allocated_gb} GB` : "—"}</span>
              </div>

              <div className="w-full bg-slate-200 dark:bg-slate-950 h-5 rounded-full overflow-hidden border border-slate-200 dark:border-slate-800 p-0.5">
                <div
                  className="bg-gradient-to-r from-orange-500 to-amber-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${data ? Math.max(5, usagePct) : 0}%` }}
                ></div>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t("admin_analytics_storage_efficiency_label")}{" "}
                <span className="font-bold text-emerald-400">
                  {data?.storage_efficiency_pct != null ? `${data.storage_efficiency_pct}%` : "—"}
                </span>
              </p>
            </div>
          </div>

          {/* Device Distribution */}
          <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-base border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center gap-2">
              <Globe className="text-cyan-400" size={18} />
              {t("admin_analytics_device_title")}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t("admin_analytics_device_desc")}</p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              {(
                [
                  { label: t("admin_analytics_device_mobile"), value: data?.device_mobile, color: "bg-orange-500", text: "text-orange-400" },
                  { label: t("admin_analytics_device_desktop"), value: data?.device_desktop, color: "bg-cyan-500", text: "text-cyan-400" },
                  { label: t("admin_analytics_device_tablet"), value: data?.device_tablet, color: "bg-purple-500", text: "text-purple-400" },
                ] as Array<{ label: string; value: number | undefined; color: string; text: string }>
              ).map((item) => (
                <div key={item.label}>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-slate-600 dark:text-slate-300">{item.label}</span>
                    <span className={`font-bold ${item.text}`}>{item.value != null ? `${item.value}%` : "—"}</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-950 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`${item.color} h-full rounded-full`}
                      style={{ width: item.value != null ? `${Math.max(2, item.value)}%` : "0%" }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Zones */}
          <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-lg">{t("admin_analytics_top_domains_title")}</h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="p-3">{t("admin_analytics_col_domain")}</th>
                    <th className="p-3">{t("admin_analytics_col_requests")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                  {data?.top_zones && data.top_zones.length > 0 ? (
                    data.top_zones.map((zone, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="p-3 font-mono font-bold text-cyan-400">{zone.zone}</td>
                        <td className="p-3 font-semibold text-slate-900 dark:text-white">{zone.requests.toLocaleString(locale)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={2} className="p-4 text-center text-slate-500 dark:text-slate-400">
                        {loading ? t("admin_analytics_loading_data") : t("admin_analytics_no_zone_data")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Binding Status */}
          <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-lg">{t("admin_analytics_binding_title")}</h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="p-3">{t("admin_analytics_col_binding")}</th>
                    <th className="p-3">{t("admin_analytics_col_status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
                  <tr>
                    <td className="p-3 font-mono font-bold text-cyan-400">R2_BUCKET (comic)</td>
                    <td className="p-3">
                      <span className="flex items-center gap-1 text-emerald-400 font-bold">
                        <CheckCircle size={14} /> {t("admin_analytics_active")}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-mono font-bold text-cyan-400">LIGHTSTORY_QUEUE</td>
                    <td className="p-3">
                      <span className={`flex items-center gap-1 font-bold ${data?.queue_binding === 'bound' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        <CheckCircle size={14} /> {loading ? "..." : data?.queue_binding === 'bound' ? t("admin_analytics_bound") : t("admin_analytics_not_bound")}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-mono font-bold text-cyan-400">LIGHTSTORY_WORKFLOW</td>
                    <td className="p-3">
                      <span className={`flex items-center gap-1 font-bold ${data?.workflow_binding === 'bound' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        <CheckCircle size={14} /> {loading ? "..." : data?.workflow_binding === 'bound' ? t("admin_analytics_bound") : t("admin_analytics_not_bound")}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-mono font-bold text-cyan-400">APP_KV</td>
                    <td className="p-3">
                      <span className={`flex items-center gap-1 font-bold ${data?.kv_binding === 'bound' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        <CheckCircle size={14} /> {loading ? "..." : data?.kv_binding === 'bound' ? t("admin_analytics_bound") : t("admin_analytics_not_bound")}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("admin_analytics_last_updated")} {loading ? "..." : data?.recorded_at ? new Date(data.recorded_at).toLocaleString(locale) : "—"}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
