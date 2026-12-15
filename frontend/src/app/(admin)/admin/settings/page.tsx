"use client";

import { Settings, Save, Database, Cloud, ShieldAlert, Sidebar, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdminSettings } from "@/hooks/features/use-admin-settings";
import { CONFIGURABLE_ROLES, type ConfigurableRole } from "@/lib/admin/sidebar-settings";
import { useRoleGuard } from "@/hooks/common/use-role-guard";
import { ROUTES } from "@/lib/constants/routes";
import { useLanguage } from "@/context/LanguageContext";

export default function AdminSettingsPage() {
  useRoleGuard(["superadmin"], ROUTES.ADMIN.COMICS);
  const { t } = useLanguage();
  const {
    siteName,
    setSiteName,
    siteDescription,
    setSiteDescription,
    maintenanceMode,
    setMaintenanceMode,
    compactMode,
    setCompactMode,
    sidebarControl,
    setSidebarControl,
    saving,
    handleSaveSettings,
  } = useAdminSettings();

  const toggleSidebar = (role: ConfigurableRole) =>
    setSidebarControl((prev) => ({
      ...prev,
      sidebarEnabled: { ...prev.sidebarEnabled, [role]: !prev.sidebarEnabled[role] },
    }));

  const toggleCategories = (role: ConfigurableRole) =>
    setSidebarControl((prev) => ({
      ...prev,
      categoriesVisible: { ...prev.categoriesVisible, [role]: !prev.categoriesVisible[role] },
    }));

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Settings className="text-orange-500" size={28} />
            {t("admin_settings_title")}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t("admin_settings_subtitle")}</p>
        </div>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* General Site Info */}
        <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl p-6 shadow-xl space-y-4">
          <h3 className="font-bold text-lg border-b border-slate-200 dark:border-slate-800 pb-3">{t("admin_settings_site_info")}</h3>

          <div>
            <label htmlFor="site-name" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{t("admin_settings_site_name")}</label>
            <input
              id="site-name"
              type="text"
              required
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-orange-500"
            />
          </div>

          <div>
            <label htmlFor="site-description" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{t("admin_settings_site_description")}</label>
            <textarea
              id="site-description"
              rows={3}
              value={siteDescription}
              onChange={(e) => setSiteDescription(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-orange-500"
            />
          </div>
        </div>

        {/* System Modes */}
        <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl p-6 shadow-xl space-y-4">
          <h3 className="font-bold text-lg border-b border-slate-200 dark:border-slate-800 pb-3">{t("admin_settings_modes_title")}</h3>

          <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldAlert size={16} className="text-amber-400" />
                {t("admin_settings_maintenance_title")}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("admin_settings_maintenance_desc")}
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                aria-label={t("admin_settings_maintenance_aria")}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500"></div>
            </label>
          </div>

          <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{t("admin_settings_compact_title")}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t("admin_settings_compact_desc")}</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={compactMode}
                onChange={(e) => setCompactMode(e.target.checked)}
                aria-label={t("admin_settings_compact_aria")}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500"></div>
            </label>
          </div>
        </div>

        {/* Sidebar Control & Per-Role Visibility */}
        <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl p-6 shadow-xl space-y-4">
          <h3 className="font-bold text-lg border-b border-slate-200 dark:border-slate-800 pb-3">
            {t("admin_settings_sidebar_control_title")}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("admin_settings_sidebar_control_desc")}
          </p>

          {CONFIGURABLE_ROLES.map((role) => (
            <div key={role} className="p-4 bg-white dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-xs font-black uppercase tracking-widest text-orange-400">{role}</p>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sidebar size={16} className="text-cyan-400" />
                    {t("admin_settings_sidebar_visible")}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t("admin_settings_sidebar_visible_desc")}</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sidebarControl.sidebarEnabled[role]}
                    onChange={() => toggleSidebar(role)}
                    aria-label={t("admin_settings_sidebar_aria").replace("{role}", role)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500"></div>
                </label>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Tags size={16} className="text-emerald-400" />
                    {t("admin_settings_categories_menu")}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t("admin_settings_categories_menu_desc")}</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sidebarControl.categoriesVisible[role]}
                    onChange={() => toggleCategories(role)}
                    aria-label={t("admin_settings_categories_aria").replace("{role}", role)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500"></div>
                </label>
              </div>
            </div>
          ))}
        </div>

        {/* Infrastructure Status */}
        <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl p-6 shadow-xl space-y-4">
          <h3 className="font-bold text-lg border-b border-slate-200 dark:border-slate-800 pb-3">{t("admin_settings_infra_title")}</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-white dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3">
              <Database className="text-cyan-400" size={24} />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">Supabase Endpoint</p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {process.env.NEXT_PUBLIC_SUPABASE_URL || t("admin_settings_not_configured").replace("{name}", "NEXT_PUBLIC_SUPABASE_URL")}
                </p>
              </div>
            </div>

            <div className="p-4 bg-white dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3">
              <Cloud className="text-orange-400" size={24} />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">Cloudflare R2 Bucket</p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">lightstory-assets (Bound)</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={saving} className="bg-orange-500 hover:bg-orange-600 font-bold gap-2">
            <Save size={18} /> {saving ? t("admin_settings_saving") : t("admin_settings_save")}
          </Button>
        </div>
      </form>
    </div>
  );
}
