import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, Star, Trash2, X } from 'lucide-react';
import type { ManagedTemplateRecord } from '../../types/adminOps';

interface AdminTemplatesViewProps {
  templates: ManagedTemplateRecord[];
  onSaveTemplates: (next: ManagedTemplateRecord[]) => Promise<void>;
  onDeleteTemplate: (id: string, remaining: ManagedTemplateRecord[]) => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

export const AdminTemplatesView: React.FC<AdminTemplatesViewProps> = ({
  templates,
  onSaveTemplates,
  onDeleteTemplate,
  onToast,
}) => {
  const [editing, setEditing] = useState<ManagedTemplateRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const sorted = [...templates].sort((a, b) => a.sortOrder - b.sortOrder);

  const persist = async (next: ManagedTemplateRecord[], msg: string) => {
    setSaving(true);
    try {
      const normalized = next.map((t, idx) => ({
        ...t,
        sortOrder: idx + 1,
        updatedAt: new Date().toISOString(),
      }));
      await onSaveTemplates(normalized);
      onToast('ok', msg);
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to save templates.');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sorted.length) return;
    const copy = [...sorted];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    void persist(copy, 'Template order updated.');
  };

  const handleToggleEnabled = (tpl: ManagedTemplateRecord) => {
    const next = sorted.map((t) => (t.id === tpl.id ? { ...t, enabled: !t.enabled } : t));
    void persist(next, `${tpl.name} ${tpl.enabled ? 'disabled' : 'enabled'}.`);
  };

  const handleToggleTier = (tpl: ManagedTemplateRecord) => {
    const nextTier: 'free' | 'pro' = tpl.tier === 'free' ? 'pro' : 'free';
    const next = sorted.map((t) => (t.id === tpl.id ? { ...t, tier: nextTier } : t));
    void persist(next, `${tpl.name} marked ${nextTier.toUpperCase()}.`);
  };

  const handleSetDefault = (tpl: ManagedTemplateRecord) => {
    const next = sorted.map((t) => ({ ...t, isDefault: t.id === tpl.id, enabled: t.id === tpl.id ? true : t.enabled }));
    void persist(next, `${tpl.name} set as default template.`);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const exists = sorted.some((t) => t.id === editing.id);
    const next = exists
      ? sorted.map((t) => (t.id === editing.id ? editing : t))
      : [...sorted, editing];
    await persist(next, exists ? `Updated ${editing.name}.` : `Added ${editing.name}.`);
    setEditing(null);
  };

  const handleDelete = async (tpl: ManagedTemplateRecord) => {
    const remaining = sorted.filter((t) => t.id !== tpl.id);
    try {
      await onDeleteTemplate(tpl.id, remaining);
      onToast('ok', `Deleted ${tpl.name}.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to delete template.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-neutral-900">Templates Manager</h2>
          <p className="text-xs text-neutral-500">
            Add, edit, enable/disable, reorder, set default, configure preview images, and toggle Free vs Pro access.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              id: `tpl_${Date.now().toString(36)}`,
              name: '',
              slug: '',
              description: '',
              category: 'Business',
              tier: 'free',
              enabled: true,
              isDefault: false,
              sortOrder: sorted.length + 1,
              accentColor: '#FF5238',
              previewImageUrl: '',
              updatedAt: new Date().toISOString(),
            })
          }
          className="px-3.5 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Template
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {sorted.map((tpl, idx) => (
          <div
            key={tpl.id}
            className={`bg-white border rounded-xl overflow-hidden flex flex-col ${
              tpl.enabled ? 'border-neutral-200' : 'border-neutral-200 opacity-65'
            }`}
          >
            {/* Preview Banner */}
            <div className="h-32 bg-neutral-50 border-b border-neutral-200 relative overflow-hidden flex items-center justify-center p-4">
              {tpl.previewImageUrl ? (
                <img
                  src={tpl.previewImageUrl}
                  alt={tpl.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-40 h-24 bg-white border border-neutral-200 rounded-md shadow-xs p-2.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span
                      className="w-8 h-2 rounded-sm"
                      style={{ backgroundColor: tpl.accentColor || '#FF5238' }}
                    />
                    <span className="text-[8px] font-mono text-neutral-400">INV-001</span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-1.5 bg-neutral-200 rounded w-3/4" />
                    <div className="h-1.5 bg-neutral-100 rounded w-1/2" />
                    <div className="h-1.5 bg-neutral-100 rounded w-2/3" />
                  </div>
                </div>
              )}
              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                    tpl.tier === 'pro'
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white text-emerald-700 border-emerald-200'
                  }`}
                >
                  {tpl.tier}
                </span>
                {tpl.isDefault && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#FF5238] text-white inline-flex items-center gap-0.5">
                    <Star className="w-2.5 h-2.5" /> Default
                  </span>
                )}
              </div>
              <span className="absolute top-2.5 right-2.5 text-[10px] font-mono text-neutral-400">
                #{tpl.sortOrder}
              </span>
            </div>

            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-neutral-900 truncate">{tpl.name}</h3>
                  <span className="text-[11px] text-neutral-400 font-mono">{tpl.category}</span>
                </div>
                <p className="text-xs text-neutral-500 mt-1 line-clamp-2">{tpl.description}</p>
              </div>

              <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={saving || idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    title="Move Up"
                    className="p-1 rounded border border-neutral-200 hover:bg-neutral-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={saving || idx === sorted.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    title="Move Down"
                    className="p-1 rounded border border-neutral-200 hover:bg-neutral-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleToggleEnabled(tpl)}
                    className={`px-2 py-1 rounded border font-semibold cursor-pointer ${
                      tpl.enabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-neutral-200 bg-neutral-100 text-neutral-600'
                    }`}
                  >
                    {tpl.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleToggleTier(tpl)}
                    className="px-2 py-1 rounded border border-neutral-200 hover:bg-neutral-100 font-semibold text-neutral-700 cursor-pointer"
                  >
                    {tpl.tier === 'free' ? 'Mark Pro' : 'Mark Free'}
                  </button>
                </div>

                <div className="inline-flex items-center gap-1">
                  {!tpl.isDefault && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSetDefault(tpl)}
                      title="Set Default"
                      className="p-1 rounded border border-neutral-200 hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                    >
                      <Star className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditing({ ...tpl })}
                    title="Edit"
                    className="p-1 rounded border border-neutral-200 hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(tpl)}
                    title="Delete"
                    className="p-1 rounded border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-neutral-900">
                {sorted.some((t) => t.id === editing.id) ? 'Edit Template' : 'New Invoice Template'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveModal} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Template Name</label>
                  <input
                    type="text"
                    required
                    value={editing.name}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        name: e.target.value,
                        slug:
                          editing.slug ||
                          e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Slug</label>
                  <input
                    type="text"
                    required
                    value={editing.slug}
                    onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200 font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={editing.category}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Tier</label>
                  <select
                    value={editing.tier}
                    onChange={(e) => setEditing({ ...editing, tier: e.target.value as 'free' | 'pro' })}
                    className="w-full px-2.5 py-2 rounded-lg border border-neutral-200 bg-white"
                  >
                    <option value="free">Free</option>
                    <option value="pro">Pro</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Accent Color</label>
                  <input
                    type="color"
                    value={editing.accentColor || '#FF5238'}
                    onChange={(e) => setEditing({ ...editing, accentColor: e.target.value })}
                    className="w-full h-9 rounded-lg border border-neutral-200 cursor-pointer"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Preview Image URL (optional)</label>
                <input
                  type="text"
                  value={editing.previewImageUrl}
                  onChange={(e) => setEditing({ ...editing, previewImageUrl: e.target.value })}
                  placeholder="/og/gst-invoice.png or https://..."
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200 font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-3 py-2 rounded-lg border border-neutral-200 font-semibold text-neutral-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#FF5238] text-white font-bold cursor-pointer"
                >
                  Save Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
