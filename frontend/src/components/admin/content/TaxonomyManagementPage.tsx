"use client";

import { Layers, Tag, Plus, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdminTaxonomy, type TaxonomyEntity } from "@/hooks/features/use-admin-taxonomy";
import { Modal } from "@/components/ui/modal";
import { useLanguage } from "@/context/LanguageContext";

const META: Record<TaxonomyEntity, { titleKey: string; descriptionKey: string; addLabelKey: string; itemKey: string }> = {
  genre: {
    titleKey: "admin_taxonomy_genres_title",
    descriptionKey: "admin_taxonomy_genres_description",
    addLabelKey: "admin_taxonomy_genres_add",
    itemKey: "admin_taxonomy_genres_item",
  },
  tag: {
    titleKey: "admin_taxonomy_tags_title",
    descriptionKey: "admin_taxonomy_tags_description",
    addLabelKey: "admin_taxonomy_tags_add",
    itemKey: "admin_taxonomy_tags_item",
  },
};

export function TaxonomyManagementPage({ entity }: { entity: TaxonomyEntity }) {
  const meta = META[entity];
  const { t } = useLanguage();
  const itemLabel = t(meta.itemKey);
  const Icon = entity === "genre" ? Layers : Tag;
  const {
    items,
    loading,
    isModalOpen,
    setIsModalOpen,
    editingItem,
    name,
    setName,
    description,
    setDescription,
    submitting,
    openCreateModal,
    openEditModal,
    handleSave,
    handleDelete,
  } = useAdminTaxonomy(entity);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Icon className="text-orange-500" size={28} />
            {t(meta.titleKey)}
          </h1>
          <p className="text-sm text-slate-500 mt-1">{t(meta.descriptionKey)}</p>
        </div>
        <Button onClick={openCreateModal} className="gap-2 bg-orange-500 hover:bg-orange-600 font-bold shrink-0">
          <Plus size={18} /> {t(meta.addLabelKey)}
        </Button>
      </div>

      <div className="bg-slate-900 border border-slate-800 text-white rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
              <tr>
                <th className="p-4">STT</th>
                <th className="p-4">{t("admin_taxonomy_col_name").replace("{item}", itemLabel)}</th>
                <th className="p-4">{t("admin_taxonomy_col_description")}</th>
                <th className="p-4 text-right">{t("admin_taxonomy_col_actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {items.length > 0 ? (
                items.map((item, index) => (
                  <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="p-4 text-slate-400 font-mono">{index + 1}</td>
                    <td className="p-4 font-bold text-white">{item.name}</td>
                    <td className="p-4 text-slate-400 max-w-[320px] truncate">{item.description || "—"}</td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => openEditModal(item)}>
                          <Edit size={14} />
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => handleDelete(item.id, item.name)}>
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-500">
                    {loading ? t("admin_taxonomy_loading") : t("admin_taxonomy_empty").replace("{item}", itemLabel.toLowerCase())}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        variant="dark"
        title={editingItem ? t("admin_taxonomy_modal_edit").replace("{item}", itemLabel) : t("admin_taxonomy_modal_create").replace("{item}", itemLabel)}
      >
        <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor={`${entity}-name`} className="block text-xs font-semibold text-slate-300 mb-1">
                  {t("admin_taxonomy_name_label").replace("{item}", itemLabel)}
                </label>
                <input
                  id={`${entity}-name`}
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("admin_taxonomy_name_placeholder").replace("{item}", itemLabel.toLowerCase())}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label htmlFor={`${entity}-description`} className="block text-xs font-semibold text-slate-300 mb-1">
                  {t("admin_taxonomy_description_label")}
                </label>
                <textarea
                  id={`${entity}-description`}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder={t("admin_taxonomy_description_placeholder")}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-orange-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                  {t("admin_taxonomy_cancel")}
                </Button>
                <Button type="submit" disabled={submitting} className="bg-orange-500 hover:bg-orange-600">
                  {submitting ? t("admin_taxonomy_saving") : t("admin_taxonomy_save")}
                </Button>
              </div>
            </form>
      </Modal>
    </div>
  );
}
