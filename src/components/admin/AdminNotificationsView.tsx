import React, { useState } from 'react';
import { Mail, Megaphone, Save, Send } from 'lucide-react';
import type {
  AnnouncementBannerConfig,
  ManagedSubscriberRecord,
  ManagedUserRecord,
  NewsletterSubscriberRecord,
  NotificationsConfig,
} from '../../types/adminOps';

interface AdminNotificationsViewProps {
  config: NotificationsConfig;
  users: ManagedUserRecord[];
  subscribers: ManagedSubscriberRecord[];
  newsletter: NewsletterSubscriberRecord[];
  onSaveConfig: (next: NotificationsConfig) => Promise<void>;
  onSendBroadcast: (input: {
    segment: string;
    subject: string;
    body: string;
    recipientEmails: string[];
  }) => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

export const AdminNotificationsView: React.FC<AdminNotificationsViewProps> = ({
  config,
  users,
  subscribers,
  newsletter,
  onSaveConfig,
  onSendBroadcast,
  onToast,
}) => {
  const [banner, setBanner] = useState<AnnouncementBannerConfig>(config.banner);
  const [templates, setTemplates] = useState(config.emailTemplates);
  const [activeTplId, setActiveTplId] = useState<'welcome' | 'receipt' | 'reset'>('welcome');
  const [segment, setSegment] = useState<'all_users' | 'paid_subscribers' | 'free_users' | 'newsletter'>('paid_subscribers');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);

  const activeTemplate = templates.find((t) => t.id === activeTplId) || templates[0];

  const resolvedRecipients = (() => {
    const set = new Set<string>();
    if (segment === 'all_users') users.forEach((u) => set.add(u.email));
    else if (segment === 'paid_subscribers')
      subscribers.filter((s) => s.status === 'active' || s.status === 'trial').forEach((s) => set.add(s.email));
    else if (segment === 'free_users')
      users.filter((u) => u.planId === 'free').forEach((u) => set.add(u.email));
    else newsletter.filter((n) => n.status === 'subscribed').forEach((n) => set.add(n.email));
    return Array.from(set);
  })();

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveConfig({ ...config, banner, emailTemplates: templates });
      onToast('ok', 'Public announcement banner saved & published.');
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to save banner.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTemplates = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveConfig({
        ...config,
        banner,
        emailTemplates: templates.map((t) =>
          t.id === activeTplId ? { ...t, updatedAt: new Date().toISOString() } : t
        ),
      });
      onToast('ok', `Saved "${activeTemplate.name}" email template.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to save email template.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resolvedRecipients.length === 0) {
      onToast('err', 'No recipients found for the selected segment.');
      return;
    }
    setSaving(true);
    try {
      await onSendBroadcast({
        segment,
        subject: subject.trim(),
        body: body.trim(),
        recipientEmails: resolvedRecipients,
      });
      setSubject('');
      setBody('');
      onToast('ok', `Broadcast dispatched to ${resolvedRecipients.length} recipients.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Broadcast failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-bold text-neutral-900">Notifications &amp; Email</h2>
        <p className="text-xs text-neutral-500">
          Configure the live public site announcement banner, transactional email templates, and targeted broadcasts.
        </p>
      </div>

      {/* 1. Public Site Announcement Banner */}
      <form onSubmit={handleSaveBanner} className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#FF5238]" />
            <div>
              <h3 className="text-sm font-bold text-neutral-900">Public Site Announcement Banner</h3>
              <p className="text-neutral-500">Displayed at the top of public Invobill pages.</p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 font-semibold text-neutral-800 cursor-pointer">
            <input
              type="checkbox"
              checked={banner.enabled}
              onChange={(e) => setBanner({ ...banner, enabled: e.target.checked })}
              className="w-4 h-4 accent-[#FF5238]"
            />
            Show Live Banner
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block font-semibold text-neutral-700 mb-1">Announcement Text</label>
            <input
              type="text"
              value={banner.text}
              onChange={(e) => setBanner({ ...banner, text: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-neutral-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">CTA Label</label>
            <input
              type="text"
              value={banner.ctaLabel}
              onChange={(e) => setBanner({ ...banner, ctaLabel: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-neutral-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">CTA URL</label>
            <input
              type="text"
              value={banner.ctaUrl}
              onChange={(e) => setBanner({ ...banner, ctaUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-neutral-200 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Banner Tone</label>
            <select
              value={banner.tone}
              onChange={(e) => setBanner({ ...banner, tone: e.target.value as any })}
              className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-white"
            >
              <option value="accent">Invobill Accent (#FF5238)</option>
              <option value="neutral">Charcoal (#171717)</option>
              <option value="emerald">Emerald</option>
              <option value="amber">Amber</option>
            </select>
          </div>
          <div className="flex items-end pb-1.5">
            <label className="inline-flex items-center gap-2 font-semibold text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={banner.dismissible}
                onChange={(e) => setBanner({ ...banner, dismissible: e.target.checked })}
                className="w-4 h-4 accent-[#FF5238]"
              />
              Allow visitors to dismiss banner
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Banner Settings
          </button>
        </div>
      </form>

      {/* 2. Email Templates + Broadcast Email */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Email Templates */}
        <form onSubmit={handleSaveTemplates} className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-neutral-700" />
              <h3 className="text-sm font-bold text-neutral-900">Transactional Email Templates</h3>
            </div>
            <div className="inline-flex rounded-lg border border-neutral-200 p-0.5">
              {(['welcome', 'receipt', 'reset'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTplId(id)}
                  className={`px-2.5 py-1 rounded-md capitalize font-semibold cursor-pointer ${
                    activeTplId === id ? 'bg-neutral-900 text-white' : 'text-neutral-600'
                  }`}
                >
                  {id}
                </button>
              ))}
            </div>
          </div>

          {activeTemplate && (
            <>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Subject Line</label>
                <input
                  type="text"
                  value={activeTemplate.subject}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((t) => (t.id === activeTplId ? { ...t, subject: e.target.value } : t))
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Email Body</label>
                <textarea
                  rows={6}
                  value={activeTemplate.body}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((t) => (t.id === activeTplId ? { ...t, body: e.target.value } : t))
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200 font-mono text-[11px]"
                />
                <p className="text-[11px] text-neutral-500 mt-1">
                  Variables:{' '}
                  {activeTemplate.variables.map((v) => (
                    <span key={v} className="font-mono text-neutral-700 mr-1.5">
                      {`{{${v}}}`}
                    </span>
                  ))}
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Save Template
                </button>
              </div>
            </>
          )}
        </form>

        {/* Broadcast Email */}
        <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4 text-xs">
          <div>
            <h3 className="text-sm font-bold text-neutral-900">Broadcast Email</h3>
            <p className="text-neutral-500 mt-0.5">
              Send product updates to users, paid subscribers, or newsletter contacts.
            </p>
          </div>
          <form onSubmit={handleSendBroadcast} className="space-y-3">
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Audience Segment</label>
              <select
                value={segment}
                onChange={(e) => setSegment(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-white"
              >
                <option value="paid_subscribers">Paid Subscribers &amp; Active Trials</option>
                <option value="all_users">All Registered Users</option>
                <option value="free_users">Free Plan Users (Upgrade Nudge)</option>
                <option value="newsletter">Newsletter Subscribers</option>
              </select>
              <p className="text-[11px] text-neutral-500 mt-1">
                Recipients: <span className="font-mono font-bold text-neutral-900">{resolvedRecipients.length}</span>
              </p>
            </div>
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Subject</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Important update from Invobill"
                className="w-full px-3 py-2 rounded-lg border border-neutral-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Body</label>
              <textarea
                rows={4}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your announcement…"
                className="w-full px-3 py-2 rounded-lg border border-neutral-200"
              />
            </div>
            <button
              type="submit"
              disabled={saving || resolvedRecipients.length === 0}
              className="w-full py-2.5 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              Send Broadcast ({resolvedRecipients.length})
            </button>
          </form>

          {config.broadcastHistory.length > 0 && (
            <div className="pt-3 border-t border-neutral-200 space-y-2">
              <p className="font-bold text-neutral-800">Recent Broadcasts</p>
              <div className="divide-y divide-neutral-100 max-h-36 overflow-y-auto">
                {config.broadcastHistory.slice(0, 5).map((b) => (
                  <div key={b.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-neutral-900 truncate">{b.subject}</p>
                      <p className="text-[11px] text-neutral-500">
                        {b.segment} · {b.recipientCount} recipients
                      </p>
                    </div>
                    <span className="font-mono text-[10px] text-neutral-400 shrink-0">
                      {b.sentAt.slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
