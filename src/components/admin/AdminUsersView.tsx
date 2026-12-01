import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Edit3,
  Eye,
  KeyRound,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { SubscriptionPlanId } from '../../types';
import type { AdminRole, ManagedUserRecord } from '../../types/adminOps';

interface AdminUsersViewProps {
  users: ManagedUserRecord[];
  onSaveUser: (user: ManagedUserRecord) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

function fmtDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const AdminUsersView: React.FC<AdminUsersViewProps> = ({
  users,
  onSaveUser,
  onDeleteUser,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [profileUser, setProfileUser] = useState<ManagedUserRecord | null>(null);
  const [editDraft, setEditDraft] = useState<ManagedUserRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (planFilter !== 'all' && u.planId !== planFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.country.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [users, search, planFilter, statusFilter]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft) return;
    setSaving(true);
    try {
      const limitByPlan: Record<SubscriptionPlanId, number> = {
        free: 5,
        pro: 100,
        business: -1,
      };
      const updated: ManagedUserRecord = {
        ...editDraft,
        monthlyLimit: limitByPlan[editDraft.planId],
        updatedAt: new Date().toISOString(),
      };
      await onSaveUser(updated);
      setEditDraft(null);
      onToast('ok', `Updated profile for ${updated.email}.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Failed to save user.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSuspend = async (user: ManagedUserRecord, nextStatus: 'active' | 'suspended' | 'banned') => {
    try {
      await onSaveUser({ ...user, status: nextStatus, updatedAt: new Date().toISOString() });
      onToast('ok', `User ${user.email} marked ${nextStatus}.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Failed to update status.');
    }
  };

  const handleResetPassword = async (user: ManagedUserRecord) => {
    try {
      const now = new Date().toISOString();
      await onSaveUser({ ...user, passwordResetSentAt: now, updatedAt: now });
      onToast('ok', `Password reset link queued for ${user.email}.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Failed to trigger password reset.');
    }
  };

  const handleDelete = async (user: ManagedUserRecord) => {
    try {
      await onDeleteUser(user.id);
      if (profileUser?.id === user.id) setProfileUser(null);
      onToast('ok', `Deleted user ${user.email}.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Failed to delete user.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-bold text-neutral-900">All Users (Free &amp; Paid Signups)</h2>
        <p className="text-xs text-neutral-500">
          Inspect signups, invoice usage vs monthly limits, login history, roles, suspensions, and manual plan overrides.
        </p>
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-3 border-b border-neutral-200 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, country, or role…"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#FF5238]"
            />
          </div>
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
          >
            <option value="all">All Plans</option>
            <option value="free">Free</option>
            <option value="pro">Pro</option>
            <option value="business">Business</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="banned">Banned</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase text-neutral-500">
                <th className="py-2.5 px-4">User</th>
                <th className="py-2.5 px-4">Signup Date</th>
                <th className="py-2.5 px-4">Plan / Role</th>
                <th className="py-2.5 px-4 text-right">Invoices / Limit</th>
                <th className="py-2.5 px-4">Last Login</th>
                <th className="py-2.5 px-4">Country</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-neutral-50">
                  <td className="py-2.5 px-4">
                    <p className="font-semibold text-neutral-900">{u.name}</p>
                    <p className="text-[11px] text-neutral-500">{u.email}</p>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-600">
                    {fmtDate(u.signupDate)}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="font-bold uppercase text-neutral-900">{u.planId}</span>
                    {u.role !== 'user' && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-[10px] font-semibold text-neutral-700">
                        {u.role.replace('_', ' ')}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-800">
                    {u.invoicesThisMonth} / {u.monthlyLimit < 0 ? '∞' : u.monthlyLimit}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-600">
                    {fmtDate(u.lastLoginAt)}
                  </td>
                  <td className="py-2.5 px-4 text-neutral-700">{u.country}</td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${
                        u.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : u.status === 'suspended'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setProfileUser(u)}
                        title="View Profile & Login History"
                        className="p-1.5 rounded border border-neutral-200 hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditDraft({ ...u })}
                        title="Edit User / Plan / Role"
                        className="p-1.5 rounded border border-neutral-200 hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetPassword(u)}
                        title="Send Password Reset"
                        className="p-1.5 rounded border border-neutral-200 hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleSuspend(u, u.status === 'active' ? 'suspended' : 'active')
                        }
                        title={u.status === 'active' ? 'Suspend User' : 'Restore Active'}
                        className="p-1.5 rounded border border-amber-200 hover:bg-amber-50 text-amber-700 cursor-pointer"
                      >
                        {u.status === 'active' ? (
                          <Ban className="w-3.5 h-3.5" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(u)}
                        title="Delete User"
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

      {/* Profile & Login History Drawer */}
      {profileUser && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="bg-white w-full max-w-lg h-full border-l border-neutral-200 flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-neutral-900">{profileUser.name}</h3>
                <p className="text-xs text-neutral-500">{profileUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setProfileUser(null)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-neutral-50 border border-neutral-200 rounded-xl p-3.5">
                <div>
                  <p className="text-[11px] text-neutral-500">Plan</p>
                  <p className="font-bold uppercase text-neutral-900 mt-0.5">{profileUser.planId}</p>
                </div>
                <div>
                  <p className="text-[11px] text-neutral-500">Role</p>
                  <p className="font-semibold capitalize text-neutral-900 mt-0.5">
                    {profileUser.role.replace('_', ' ')}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-neutral-500">Usage This Month</p>
                  <p className="font-mono font-bold text-neutral-900 mt-0.5">
                    {profileUser.invoicesThisMonth} /{' '}
                    {profileUser.monthlyLimit < 0 ? '∞' : profileUser.monthlyLimit}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-neutral-500">Location</p>
                  <p className="text-neutral-900 mt-0.5">
                    {profileUser.city ? `${profileUser.city}, ` : ''}
                    {profileUser.country}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-neutral-900 mb-2">
                  Login History ({profileUser.loginHistory.length})
                </h4>
                <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100">
                  {profileUser.loginHistory.map((log) => (
                    <div key={log.id} className="p-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-neutral-900">{log.device}</p>
                        <p className="text-[11px] text-neutral-500">
                          {log.method} · {log.country} · IP hash <span className="font-mono">{log.ipHash}</span>
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editDraft && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-neutral-900">Edit User Profile &amp; Plan</h3>
              <button
                type="button"
                onClick={() => setEditDraft(null)}
                className="p-1 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editDraft.name}
                  onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Plan</label>
                  <select
                    value={editDraft.planId}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, planId: e.target.value as SubscriptionPlanId })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-white"
                  >
                    <option value="free">Free (5/mo)</option>
                    <option value="pro">Pro (100/mo)</option>
                    <option value="business">Business (Unlimited)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Role</label>
                  <select
                    value={editDraft.role}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, role: e.target.value as 'user' | AdminRole })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-white"
                  >
                    <option value="user">User</option>
                    <option value="support">Support</option>
                    <option value="editor">Editor</option>
                    <option value="admin">Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Account Status</label>
                  <select
                    value={editDraft.status}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        status: e.target.value as 'active' | 'suspended' | 'banned',
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                    <option value="banned">Banned</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Country</label>
                  <input
                    type="text"
                    value={editDraft.country}
                    onChange={(e) => setEditDraft({ ...editDraft, country: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditDraft(null)}
                  className="px-3 py-2 rounded-lg border border-neutral-200 font-semibold text-neutral-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
