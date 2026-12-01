import React, { useState } from 'react';
import { ArrowRight, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import type { SeoGlobalConfig, SeoPageRecord, SeoRedirectRule } from '../../types/adminOps';

interface AdminSeoManagerViewProps {
  pages: SeoPageRecord[];
  seoGlobal: SeoGlobalConfig;
  onSavePage: (page: SeoPageRecord) => Promise<void>;
  onDeletePage: (id: string) => Promise<void>;
  onSaveGlobal: (cfg: SeoGlobalConfig) => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

export const AdminSeoManagerView: React.FC<AdminSeoManagerViewProps> = ({
  pages,
  seoGlobal,
  onSavePage,
  onDeletePage,
  onSaveGlobal,
  onToast,
}) => {
  const [tab, setTab] = useState<'pages' | 'robots' | 'redirects'>('pages');
  const [selectedId, setSelectedId] = useState<string>(pages[0]?.id || '');
  const [pageDraft, setPageDraft] = useState<SeoPageRecord | null>(pages[0] ? { ...pages[0] } : null);
  const [robotsDraft, setRobotsDraft] = useState(seoGlobal.robotsTxt);
  const [fromPath, setFromPath] = useState('');
  const [toPath, setToPath] = useState('');
  const [statusCode, setStatusCode] = useState<301 | 302>(301);
  const [saving, setSaving] = useState(false);

  const selectPage = (p: SeoPageRecord) => {
    setSelectedId(p.id);
    setPageDraft({ ...p });
  };

  const handleNewPage = () => {
    const fresh: SeoPageRecord = {
      id: `seo_${Date.now().toString(36)}`,
      path: '/new-page',
      title: 'Page Title | Invobill',
      metaDescription: '',
      ogImage: 'https://invobills.vercel.app/og/home.png',
      canonicalUrl: 'https://invobills.vercel.app/new-page',
      jsonLd: JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Invobill' }, null, 2),
      updatedAt: new Date().toISOString(),
    };
    setSelectedId(fresh.id);
    setPageDraft(fresh);
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pageDraft) return;
    if (pageDraft.jsonLd.trim()) {
      try {
        JSON.parse(pageDraft.jsonLd);
      } catch {
        onToast('err', 'JSON-LD contains invalid JSON syntax.');
        return;
      }
    }
    setSaving(true);
    try {
      await onSavePage({ ...pageDraft, updatedAt: new Date().toISOString() });
      onToast('ok', `Saved SEO metadata for ${pageDraft.path}.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to save SEO page.');
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateSitemap = async () => {
    setSaving(true);
    try {
      await onSaveGlobal({
        ...seoGlobal,
        robotsTxt: robotsDraft,
        lastSitemapGeneratedAt: new Date().toISOString(),
        sitemapUrlCount: Math.max(20, pages.length + 18),
      });
      onToast('ok', 'Sitemap timestamp refreshed & live /sitemap.xml synced.');
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to regenerate sitemap.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRobots = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveGlobal({ ...seoGlobal, robotsTxt: robotsDraft });
      onToast('ok', 'robots.txt saved and served live at /robots.txt.');
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to save robots.txt.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddRedirect = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFrom = fromPath.startsWith('/') ? fromPath.trim() : `/${fromPath.trim()}`;
    const cleanTo = toPath.startsWith('/') || toPath.startsWith('http') ? toPath.trim() : `/${toPath.trim()}`;
    const rule: SeoRedirectRule = {
      id: `red_${Date.now().toString(36)}`,
      fromPath: cleanFrom,
      toPath: cleanTo,
      statusCode,
      active: true,
      createdAt: new Date().toISOString(),
    };
    setSaving(true);
    try {
      await onSaveGlobal({
        ...seoGlobal,
        redirects: [rule, ...seoGlobal.redirects],
      });
      setFromPath('');
      setToPath('');
      onToast('ok', `Added ${statusCode} redirect ${cleanFrom} → ${cleanTo}.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to add redirect.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRedirect = async (id: string) => {
    const next = seoGlobal.redirects.map((r) => (r.id === id ? { ...r, active: !r.active } : r));
    await onSaveGlobal({ ...seoGlobal, redirects: next });
    onToast('ok', 'Redirect rule updated.');
  };

  const handleDeleteRedirect = async (id: string) => {
    const next = seoGlobal.redirects.filter((r) => r.id !== id);
    await onSaveGlobal({ ...seoGlobal, redirects: next });
    onToast('ok', 'Redirect rule deleted.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-neutral-900">SEO Manager</h2>
          <p className="text-xs text-neutral-500">
            Per-page titles, meta descriptions, OG images, canonical URLs, JSON-LD schemas, sitemap, robots.txt, and 301 redirects.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700"
          >
            View /sitemap.xml
          </a>
          <button
            type="button"
            disabled={saving}
            onClick={handleRegenerateSitemap}
            className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Regenerate Sitemap ({seoGlobal.sitemapUrlCount} URLs)
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-1.5 border-b border-neutral-200 pb-2">
        {(
          [
            ['pages', `Pages & JSON-LD (${pages.length})`],
            ['robots', 'robots.txt Editor'],
            ['redirects', `301 Redirects (${seoGlobal.redirects.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === id ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'pages' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="p-3 border-b border-neutral-200 flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-900">Tracked Routes</span>
              <button
                type="button"
                onClick={handleNewPage}
                className="px-2.5 py-1 rounded-md bg-neutral-900 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Route
              </button>
            </div>
            <div className="divide-y divide-neutral-100">
              {pages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPage(p)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                    selectedId === p.id ? 'bg-neutral-50' : 'hover:bg-neutral-50/60'
                  }`}
                >
                  <p className="font-mono text-xs font-bold text-neutral-900">{p.path}</p>
                  <p className="text-[11px] text-neutral-500 truncate mt-0.5">{p.title}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-xl p-5">
            {!pageDraft ? (
              <p className="text-xs text-neutral-500">Select a page to edit its SEO metadata.</p>
            ) : (
              <form onSubmit={handleSavePage} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Route Path</label>
                    <input
                      type="text"
                      required
                      value={pageDraft.path}
                      onChange={(e) => setPageDraft({ ...pageDraft, path: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-neutral-700 mb-1">Canonical URL</label>
                    <input
                      type="url"
                      required
                      value={pageDraft.canonicalUrl}
                      onChange={(e) => setPageDraft({ ...pageDraft, canonicalUrl: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-200 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Page Title ({pageDraft.title.length} chars)
                  </label>
                  <input
                    type="text"
                    required
                    value={pageDraft.title}
                    onChange={(e) => setPageDraft({ ...pageDraft, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Meta Description ({pageDraft.metaDescription.length} chars)
                  </label>
                  <textarea
                    rows={2}
                    value={pageDraft.metaDescription}
                    onChange={(e) => setPageDraft({ ...pageDraft, metaDescription: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">OG Image URL</label>
                  <input
                    type="text"
                    value={pageDraft.ogImage}
                    onChange={(e) => setPageDraft({ ...pageDraft, ogImage: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">JSON-LD Structured Data</label>
                  <textarea
                    rows={6}
                    value={pageDraft.jsonLd}
                    onChange={(e) => setPageDraft({ ...pageDraft, jsonLd: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200 font-mono text-[11px]"
                  />
                </div>
                <div className="flex items-center justify-between pt-2">
                  {pages.some((p) => p.id === pageDraft.id) ? (
                    <button
                      type="button"
                      onClick={() =>
                        onDeletePage(pageDraft.id)
                          .then(() => {
                            onToast('ok', `Deleted SEO entry for ${pageDraft.path}.`);
                            setPageDraft(null);
                          })
                          .catch((e) => onToast('err', e.message))
                      }
                      className="px-3 py-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save SEO Metadata
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : tab === 'robots' ? (
        <form onSubmit={handleSaveRobots} className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-neutral-900">Live robots.txt Configuration</h3>
              <p className="text-neutral-500">Served directly from <span className="font-mono">/robots.txt</span>.</p>
            </div>
            <a href="/robots.txt" target="_blank" rel="noreferrer" className="text-[#FF5238] font-semibold hover:underline">
              Open /robots.txt
            </a>
          </div>
          <textarea
            rows={10}
            value={robotsDraft}
            onChange={(e) => setRobotsDraft(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-neutral-200 font-mono text-xs"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save robots.txt
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <form onSubmit={handleAddRedirect} className="p-4 border-b border-neutral-200 flex flex-wrap items-center gap-2 text-xs bg-neutral-50">
            <input
              type="text"
              required
              value={fromPath}
              onChange={(e) => setFromPath(e.target.value)}
              placeholder="/old-path"
              className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-neutral-200 bg-white font-mono"
            />
            <ArrowRight className="w-4 h-4 text-neutral-400" />
            <input
              type="text"
              required
              value={toPath}
              onChange={(e) => setToPath(e.target.value)}
              placeholder="/new-destination"
              className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-neutral-200 bg-white font-mono"
            />
            <select
              value={statusCode}
              onChange={(e) => setStatusCode(Number(e.target.value) as 301 | 302)}
              className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white font-mono"
            >
              <option value={301}>301 Permanent</option>
              <option value={302}>302 Temporary</option>
            </select>
            <button
              type="submit"
              disabled={saving}
              className="px-3.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white font-semibold cursor-pointer"
            >
              Add Redirect
            </button>
          </form>

          <div className="divide-y divide-neutral-100 text-xs">
            {seoGlobal.redirects.map((r) => (
              <div key={r.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 font-mono">
                  <span className="px-1.5 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-[11px] font-bold">
                    {r.statusCode}
                  </span>
                  <span className="text-neutral-900 font-semibold">{r.fromPath}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-neutral-400" />
                  <span className="text-neutral-700">{r.toPath}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleRedirect(r.id)}
                    className={`px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                      r.active
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-neutral-200 bg-neutral-100 text-neutral-600'
                    }`}
                  >
                    {r.active ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRedirect(r.id)}
                    className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
