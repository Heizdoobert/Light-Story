"use client";

import { Users, Search, ShieldCheck, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAdminUsers } from "@/hooks/features/use-admin-users";
import { useUser } from "@/hooks/features/use-user";
import { Modal } from "@/components/ui/modal";
import { useRoleGuard } from "@/hooks/common/use-role-guard";
import { ROUTES } from "@/lib/constants/routes";
import { useLanguage } from "@/context/LanguageContext";

const ROLE_BADGE_LABEL_KEYS: Record<string, string> = {
  superadmin: "users_role_short_superadmin",
  admin: "users_role_short_admin",
  employee: "users_role_short_employee",
  user: "users_role_short_user",
};

export default function AdminUsersPage() {
  const { language, t } = useLanguage();
  const { role } = useUser();
  useRoleGuard(["superadmin"], ROUTES.ADMIN.DASHBOARD);
  const {
    users,
    loading,
    search,
    setSearch,
    selectedUser,
    setSelectedUser,
    newRole,
    setNewRole,
    isSubmitting,
    handleOpenRoleModal,
    handleSaveRole,
  } = useAdminUsers();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Users className="text-orange-500" size={28} />
            {t("users_title")}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t("users_subtitle")}
          </p>
        </div>
      </div>

      {/* Search Input */}
      <div className="flex items-center gap-3 bg-slate-100 dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
          <input
            type="text"
            placeholder={t("users_search_placeholder")}
            aria-label={t("users_search_label")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-orange-500"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="p-4">{t("users_col_user")}</th>
                <th className="p-4">{t("users_col_email")}</th>
                <th className="p-4">{t("users_col_role")}</th>
                <th className="p-4">{t("users_col_joined")}</th>
                <th className="p-4 text-right">{t("users_col_actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
              {users.length > 0 ? (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="p-4 font-bold text-slate-900 dark:text-white flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-orange-500/20 text-orange-400 font-bold flex items-center justify-center border border-orange-500/30">
                        {u.full_name ? u.full_name[0].toUpperCase() : u.email ? u.email[0].toUpperCase() : "U"}
                      </div>
                      <span>{u.full_name || t("users_no_name")}</span>
                    </td>
                    <td className="p-4 font-mono text-slate-600 dark:text-slate-300">{u.email || "-"}</td>
                    <td className="p-4">
                      <Badge
                        variant={
                          u.role === "superadmin"
                            ? "danger"
                            : u.role === "admin"
                            ? "warning"
                            : u.role === "employee"
                            ? "success"
                            : "default"
                        }
                      >
                        {ROLE_BADGE_LABEL_KEYS[u.role ?? ""] ? t(ROLE_BADGE_LABEL_KEYS[u.role ?? ""]) : u.role || "user"}
                      </Badge>
                    </td>
                    <td className="p-4 text-slate-500 dark:text-slate-400">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString(language.toLowerCase()) : "-"}
                    </td>
                    <td className="p-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenRoleModal(u)}
                        className="gap-1 text-xs"
                      >
                        <UserCheck size={14} /> {t("users_assign_role")}
                      </Button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500 dark:text-slate-400">
                    {loading ? t("users_loading") : t("users_empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Change Role Modal */}
      <Modal
        isOpen={!!selectedUser}
        onClose={() => setSelectedUser(null)}
        variant="dark"
        title={
          <span className="flex items-center gap-2">
            <ShieldCheck size={20} className="text-orange-500" />
            {t("users_modal_title")}
          </span>
        }
      >
        <form onSubmit={handleSaveRole} className="space-y-4">
              <div>
                <p className="text-xs text-slate-400">{t("users_modal_account")}</p>
                <p className="text-sm font-bold text-white mt-0.5">{selectedUser?.email || selectedUser?.full_name}</p>
              </div>

              <div>
                <label htmlFor="user-role" className="block text-xs font-semibold text-slate-300 mb-1">{t("users_modal_role_label")}</label>
                <select
                  id="user-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-orange-500"
                >
                  <option value="user">{t("users_role_user")}</option>
                  <option value="employee">{t("users_role_employee")}</option>
                  <option value="admin">{t("users_role_admin")}</option>
                  {role === "superadmin" && <option value="superadmin">{t("users_role_superadmin")}</option>}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => setSelectedUser(null)}>
                  {t("users_cancel")}
                </Button>
                <Button type="submit" disabled={isSubmitting} className="bg-orange-500 hover:bg-orange-600 font-bold">
                  {isSubmitting ? t("users_saving") : t("users_update_role")}
                </Button>
              </div>
            </form>
      </Modal>
    </div>
  );
}
