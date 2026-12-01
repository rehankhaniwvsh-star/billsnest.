import React, { useState } from 'react';
import { Save, Sliders, Wrench } from 'lucide-react';
import type { FeatureFlagsConfig } from '../../types/adminOps';

interface AdminFeatureFlagsViewProps {
  config: FeatureFlagsConfig;
  onSaveConfig: (next: FeatureFlagsConfig) => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

export const AdminFeatureFlagsView: React.FC<AdminFeatureFlagsViewProps> = ({
  config,
  onSaveConfig,
  onToast,
}) => {
  const [draft, setDraft] = useState<FeatureFlagsConfig>(config);
  const [saving, setSaving] = useState(false);

  const handleToggleFlag = (key: string) => {
    setDraft((prev) => ({
      ...prev,
      flags: prev.flags.map((f) => (f.key === key ? { ...f, enabled: !f.enabled } : f)),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveConfig({ ...draft, updatedAt: new Date().toISOString() });
      onToast(
        'ok',
        draft.maintenanceMode
          ? 'Saved: Maintenance Mode is now ACTIVE on the public site.'
          : 'Feature flags & maintenance settings saved.'
      );
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to save feature flags.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-neutral-900">Feature Flags &amp; Maintenance Mode</h2>
          <p className="text-xs text-neutral-500">
            Toggle product features live across the public app and control scheduled maintenance windows.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Saving…' : 'Save Configuration'}
        </button>
      </div>

      {/* Maintenance Mode Card */}
      <div
        className={`bg-white border rounded-xl p-5 space-y-4 text-xs ${
          draft.maintenanceMode ? 'border-amber-300' : 'border-neutral-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Wrench className={`w-4 h-4 ${draft.maintenanceMode ? 'text-amber-600' : 'text-neutral-600'}`} />
            <div>
              <h3 className="text-sm font-bold text-neutral-900">Public Maintenance Mode</h3>
              <p className="text-neutral-500">
                Displays a maintenance notice on public routes while keeping <span className="font-mono">/admin</span> unlocked.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={draft.maintenanceMode}
              onChange={(e) => setDraft({ ...draft, maintenanceMode: e.target.checked })}
              className="w-4 h-4 accent-[#FF5238]"
            />
            <span className={draft.maintenanceMode ? 'text-amber-700' : 'text-neutral-700'}>
              {draft.maintenanceMode ? 'Maintenance ON' : 'Maintenance OFF'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Maintenance Heading</label>
            <input
              type="text"
              value={draft.maintenanceTitle}
              onChange={(e) => setDraft({ ...draft, maintenanceTitle: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-neutral-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Estimated Return (ETA)</label>
            <input
              type="text"
              value={draft.maintenanceEta}
              onChange={(e) => setDraft({ ...draft, maintenanceEta: e.target.value })}
              placeholder="e.g., ~15 minutes"
              className="w-full px-3 py-2 rounded-lg border border-neutral-200"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-neutral-700 mb-1">Custom Public Message</label>
            <textarea
              rows={2}
              value={draft.maintenanceMessage}
              onChange={(e) => setDraft({ ...draft, maintenanceMessage: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-neutral-200"
            />
          </div>
        </div>
      </div>

      {/* Feature Flags Grid */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center gap-2 text-xs font-bold text-neutral-900">
          <Sliders className="w-4 h-4" />
          Runtime Feature Flags ({draft.flags.filter((f) => f.enabled).length} / {draft.flags.length} enabled)
        </div>
        <div className="divide-y divide-neutral-100">
          {draft.flags.map((flag) => (
            <div key={flag.key} className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-neutral-900">{flag.label}</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-neutral-600">
                    {flag.key}
                  </span>
                  <span className="text-[10px] uppercase font-semibold text-neutral-400">
                    {flag.category}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 mt-0.5">{flag.description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleFlag(flag.key)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                  flag.enabled
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-neutral-100 border-neutral-200 text-neutral-500'
                }`}
              >
                {flag.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </form>
  );
};
