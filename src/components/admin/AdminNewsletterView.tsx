import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, Send, Trash2, UserX, UserCheck } from 'lucide-react';
import type { NewsletterSubscriberRecord } from '../../types/adminOps';

interface AdminNewsletterViewProps {
  subscribers: NewsletterSubscriberRecord[];
  onAdd: (input: { email: string; name?: string; sourcePage?: string; tags?: string[] }) => Promise<void>;
  onUpdate: (sub: NewsletterSubscriberRecord) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSendBroadcast: (input: {
    segment: string;
    subject: string;
    body: string;
    recipientEmails: string[];
  }) => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

export const AdminNewsletterView: React.FC<AdminNewsletterViewProps> = ({
  subscribers,
  onAdd,
  onUpdate,
  onDelete,
  onSendBroadcast,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'subscribed' | 'unsubscribed'>('all');
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [broadcastSegment, setBroadcastSegment] = useState('all_subscribed');
  const [broadcastSubject, setBroadcastSubject] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [sending, setSending] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.email.toLowerCase().includes(q) ||
        (s.name || '').toLowerCase().includes(q) ||
        s.sourcePage.toLowerCase().includes(q)
      );
    });
  }, [subscribers, search, statusFilter]);

  const activeSubscribers = useMemo(
    () => subscribers.filter((s) => s.status === 'subscribed'),
    [subscribers]
  );

  const segmentRecipients = useMemo(() => {
    if (broadcastSegment === 'all_subscribed') return activeSubscribers;
    if (broadcastSegment === 'blog_readers') {
      return activeSubscribers.filter((s) => s.sourcePage.includes('/blog') || s.tags.includes('gst-guide'));
    }
    if (broadcastSegment === 'template_users') {
      return activeSubscribers.filter((s) => s.sourcePage.includes('/templates') || s.tags.includes('templates'));
    }
    return activeSubscribers;
  }, [activeSubscribers, broadcastSegment]);

  const handleExportCsv = () => {
    const headers = ['Email', 'Name', 'Date', 'Source Page', 'Status', 'Tags'];
    const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filtered.map((s) => [
      s.email,
      s.name || '',
      s.subscribedAt.slice(0, 10),
      s.sourcePage,
      s.status,
      s.tags.join('; '),
    ]);
    const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `navobill-newsletter-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    try {
      await onAdd({ email: newEmail.trim(), name: newName.trim() || undefined, sourcePage: '/admin-manual' });
      setNewEmail('');
      setNewName('');
      onToast('ok', 'Added email subscriber.');
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to add subscriber.');
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (segmentRecipients.length === 0) {
      onToast('err', 'No subscribed recipients match this segment.');
      return;
    }
    setSending(true);
    try {
      await onSendBroadcast({
        segment: broadcastSegment,
        subject: broadcastSubject.trim(),
        body: broadcastBody.trim(),
        recipientEmails: segmentRecipients.map((r) => r.email),
      });
      setBroadcastSubject('');
      setBroadcastBody('');
      onToast('ok', `Broadcast dispatched to ${segmentRecipients.length} recipients.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Broadcast failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-neutral-900">Email Subscribers (Newsletter)</h2>
          <p className="text-xs text-neutral-500">
            Manage site-collected newsletter contacts, export CSV, unsubscribe/delete, and send segmented broadcasts.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Subscriber List */}
        <div className="lg:col-span-2 bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="p-3 border-b border-neutral-200 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search email, name, source page…"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
            >
              <option value="all">All ({subscribers.length})</option>
              <option value="subscribed">Subscribed ({activeSubscribers.length})</option>
              <option value="unsubscribed">Unsubscribed ({subscribers.length - activeSubscribers.length})</option>
            </select>
          </div>

          <form onSubmit={handleAdd} className="px-3 py-2.5 bg-neutral-50 border-b border-neutral-200 flex flex-wrap items-center gap-2">
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Add email address…"
              className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
            />
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Name (optional)"
              className="w-36 px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase text-neutral-500">
                  <th className="py-2.5 px-4">Email</th>
                  <th className="py-2.5 px-4">Source Page</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-neutral-50">
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-neutral-900">{s.email}</p>
                      {s.name && <p className="text-[11px] text-neutral-500">{s.name}</p>}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-600">{s.sourcePage}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-500">
                      {s.subscribedAt.slice(0, 10)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${
                          s.status === 'subscribed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate({
                              ...s,
                              status: s.status === 'subscribed' ? 'unsubscribed' : 'subscribed',
                            })
                              .then(() => onToast('ok', `Updated ${s.email}.`))
                              .catch((e) => onToast('err', e.message))
                          }
                          title={s.status === 'subscribed' ? 'Unsubscribe' : 'Resubscribe'}
                          className="p-1.5 rounded border border-neutral-200 hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                        >
                          {s.status === 'subscribed' ? (
                            <UserX className="w-3.5 h-3.5" />
                          ) : (
                            <UserCheck className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDelete(s.id)
                              .then(() => onToast('ok', `Removed ${s.email}.`))
                              .catch((e) => onToast('err', e.message))
                          }
                          title="Delete"
                          className="p-1.5 rounded border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Segment Broadcast Panel */}
        <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-neutral-900">Broadcast to Segment</h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Send an email campaign to a filtered newsletter audience.
            </p>
          </div>
          <form onSubmit={handleBroadcast} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Segment</label>
              <select
                value={broadcastSegment}
                onChange={(e) => setBroadcastSegment(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-white"
              >
                <option value="all_subscribed">All Subscribed ({activeSubscribers.length})</option>
                <option value="blog_readers">Blog &amp; GST Guide Readers</option>
                <option value="template_users">Template Page Signups</option>
              </select>
              <p className="text-[11px] text-neutral-500 mt-1">
                Matched recipients:{' '}
                <span className="font-mono font-bold text-neutral-900">{segmentRecipients.length}</span>
              </p>
            </div>
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Subject</label>
              <input
                type="text"
                required
                value={broadcastSubject}
                onChange={(e) => setBroadcastSubject(e.target.value)}
                placeholder="New GST Invoice Templates on Navobill"
                className="w-full px-3 py-2 rounded-lg border border-neutral-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Message Body</label>
              <textarea
                required
                rows={6}
                value={broadcastBody}
                onChange={(e) => setBroadcastBody(e.target.value)}
                placeholder="Write your newsletter update…"
                className="w-full px-3 py-2 rounded-lg border border-neutral-200"
              />
            </div>
            <button
              type="submit"
              disabled={sending || segmentRecipients.length === 0}
              className="w-full py-2.5 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {sending ? 'Sending Broadcast…' : `Send to ${segmentRecipients.length} Subscribers`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
