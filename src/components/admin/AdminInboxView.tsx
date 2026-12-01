import React, { useMemo, useState } from 'react';
import { MessageSquare, Plus, Search, Send, Tag, X } from 'lucide-react';
import type { SupportInboxMessage } from '../../types/adminOps';

interface AdminInboxViewProps {
  messages: SupportInboxMessage[];
  onCreateMessage: (input: {
    name?: string;
    email: string;
    subject: string;
    message: string;
    priority?: 'critical' | 'high' | 'normal';
    tags?: string[];
  }) => Promise<void>;
  onUpdateMessage: (
    id: string,
    updates: {
      status?: 'new' | 'in_progress' | 'resolved';
      priority?: 'critical' | 'high' | 'normal';
      tags?: string[];
      internalNotes?: string;
      replyBody?: string;
    }
  ) => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

export const AdminInboxView: React.FC<AdminInboxViewProps> = ({
  messages,
  onCreateMessage,
  onUpdateMessage,
  onToast,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'in_progress' | 'resolved'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(messages[0]?.id || null);
  const [replyText, setReplyText] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newMsg, setNewMsg] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
    priority: 'normal' as 'critical' | 'high' | 'normal',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.subject.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.ticketNumber.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [messages, statusFilter, search]);

  const selected = useMemo(
    () => messages.find((m) => m.id === selectedId) || filtered[0] || null,
    [messages, filtered, selectedId]
  );

  React.useEffect(() => {
    if (selected) {
      setNotesDraft(selected.internalNotes || '');
    }
  }, [selected?.id]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setSaving(true);
    try {
      await onUpdateMessage(selected.id, {
        replyBody: replyText.trim(),
        status: selected.status === 'new' ? 'in_progress' : selected.status,
      });
      setReplyText('');
      onToast('ok', `Reply dispatched to ${selected.email}.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to send reply.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await onUpdateMessage(selected.id, { internalNotes: notesDraft });
      onToast('ok', 'Internal notes saved.');
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to save notes.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !tagInput.trim()) return;
    const clean = tagInput.trim().toLowerCase().replace(/\s+/g, '-');
    if (selected.tags.includes(clean)) {
      setTagInput('');
      return;
    }
    try {
      await onUpdateMessage(selected.id, { tags: [...selected.tags, clean] });
      setTagInput('');
      onToast('ok', `Added tag "${clean}".`);
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to add tag.');
    }
  };

  const handleRemoveTag = async (tag: string) => {
    if (!selected) return;
    try {
      await onUpdateMessage(selected.id, { tags: selected.tags.filter((t) => t !== tag) });
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to remove tag.');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreateMessage(newMsg);
      setCreateOpen(false);
      setNewMsg({ name: '', email: '', subject: '', message: '', priority: 'normal' });
      onToast('ok', 'Support message logged.');
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to create message.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-neutral-900">Feedback &amp; Support Inbox</h2>
          <p className="text-xs text-neutral-500">
            Contact-form submissions with status workflow, priority escalation, internal notes, tags, and email replies.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="px-3.5 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          New Message
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Inbox List */}
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col max-h-[680px]">
          <div className="p-3 border-b border-neutral-200 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ticket, sender, subject, tag…"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200"
              />
            </div>
            <div className="flex items-center gap-1">
              {(
                [
                  ['all', 'All'],
                  ['new', 'New'],
                  ['in_progress', 'In Progress'],
                  ['resolved', 'Resolved'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setStatusFilter(k)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    statusFilter === k
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-600 hover:bg-neutral-100'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-neutral-100 overflow-y-auto flex-1">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-neutral-500">No messages match.</div>
            ) : (
              filtered.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                    selected?.id === m.id ? 'bg-neutral-50' : 'hover:bg-neutral-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-semibold text-neutral-500">{m.ticketNumber}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase ${
                        m.priority === 'critical'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : m.priority === 'high'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                      }`}
                    >
                      {m.priority}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-neutral-900 mt-1 line-clamp-1">{m.subject}</p>
                  <p className="text-[11px] text-neutral-500 mt-0.5 line-clamp-1">
                    {m.name} ({m.email})
                  </p>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-neutral-400">
                    <span className="capitalize font-semibold text-neutral-600">
                      {m.status.replace('_', ' ')}
                    </span>
                    <span className="font-mono">{m.createdAt.slice(0, 10)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Detail Panel */}
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-5 flex flex-col gap-4">
          {!selected ? (
            <div className="py-16 text-center text-xs text-neutral-400">
              <MessageSquare className="w-7 h-7 mx-auto mb-2 opacity-50" />
              Select a message to view details and reply.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-4">
                <div>
                  <p className="text-[11px] font-mono text-neutral-500">{selected.ticketNumber}</p>
                  <h3 className="text-sm font-bold text-neutral-900 mt-0.5">{selected.subject}</h3>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    From <span className="font-semibold">{selected.name}</span> ({selected.email})
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <select
                    value={selected.status}
                    onChange={(e) =>
                      onUpdateMessage(selected.id, { status: e.target.value as any })
                        .then(() => onToast('ok', 'Status updated.'))
                        .catch((err) => onToast('err', err.message))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white font-semibold"
                  >
                    <option value="new">New</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <select
                    value={selected.priority}
                    onChange={(e) =>
                      onUpdateMessage(selected.id, { priority: e.target.value as any })
                        .then(() => onToast('ok', 'Priority updated.'))
                        .catch((err) => onToast('err', err.message))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white font-semibold"
                  >
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              {/* Customer Message */}
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-800 leading-relaxed whitespace-pre-wrap">
                {selected.message}
              </div>

              {/* Tags */}
              <div className="flex flex-wrap items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-neutral-400" />
                {selected.tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-neutral-200 bg-neutral-50 text-[11px] font-medium text-neutral-700"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(t)}
                      className="hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <form onSubmit={handleAddTag} className="inline-flex items-center">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="+ add tag"
                    className="w-24 px-2 py-0.5 text-[11px] rounded border border-neutral-200 focus:outline-none focus:border-[#FF5238]"
                  />
                </form>
              </div>

              {/* Internal Notes */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-neutral-800">Internal Team Notes</label>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveNotes}
                    className="text-[11px] font-semibold text-[#FF5238] hover:underline cursor-pointer"
                  >
                    Save Notes
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Private notes visible only to admins…"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 bg-amber-50/40"
                />
              </div>

              {/* Replies Thread */}
              {selected.replies.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-neutral-800">
                    Email Replies ({selected.replies.length})
                  </p>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selected.replies.map((r) => (
                      <div key={r.id} className="p-3 rounded-lg border border-neutral-200 text-xs">
                        <div className="flex items-center justify-between text-[11px] text-neutral-500 mb-1">
                          <span className="font-semibold text-neutral-800">{r.senderEmail}</span>
                          <span className="font-mono">
                            {new Date(r.sentAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-neutral-700 whitespace-pre-wrap">{r.body}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Email Reply Composer */}
              <form onSubmit={handleSendReply} className="space-y-2 pt-2 border-t border-neutral-200">
                <label className="block text-xs font-bold text-neutral-800">
                  Reply via Email to {selected.email}
                </label>
                <textarea
                  rows={3}
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Type your response to the customer…"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving || !replyText.trim()}
                    className="px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Email Reply
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {/* New Message Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-neutral-900">Log Support / Feedback Message</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Sender Name</label>
                  <input
                    type="text"
                    value={newMsg.name}
                    onChange={(e) => setNewMsg({ ...newMsg, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Sender Email</label>
                  <input
                    type="email"
                    required
                    value={newMsg.email}
                    onChange={(e) => setNewMsg({ ...newMsg, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block font-semibold text-neutral-700 mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    value={newMsg.subject}
                    onChange={(e) => setNewMsg({ ...newMsg, subject: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Priority</label>
                  <select
                    value={newMsg.priority}
                    onChange={(e) => setNewMsg({ ...newMsg, priority: e.target.value as any })}
                    className="w-full px-2.5 py-2 rounded-lg border border-neutral-200 bg-white"
                  >
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Message</label>
                <textarea
                  required
                  rows={4}
                  value={newMsg.message}
                  onChange={(e) => setNewMsg({ ...newMsg, message: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-3 py-2 rounded-lg border border-neutral-200 font-semibold text-neutral-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#FF5238] text-white font-bold cursor-pointer"
                >
                  Save Message
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
