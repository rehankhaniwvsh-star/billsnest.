import React, { useState } from 'react';
import { Plus, Shield, Trash2 } from 'lucide-react';
import {
  ROLE_PERMISSIONS,
  type AdminLoginLogRecord,
  type AdminRole,
  type AdminTeamMemberRecord,
} from '../../types/adminOps';

interface AdminTeamRolesViewProps {
  team: AdminTeamMemberRecord[];
  loginLogs: AdminLoginLogRecord[];
  currentRole: AdminRole;
  onSaveMember: (member: AdminTeamMemberRecord) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

export const AdminTeamRolesView: React.FC<AdminTeamRolesViewProps> = ({
  team,
  loginLogs,
  currentRole,
  onSaveMember,
  onDeleteMember,
  onToast,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('support');
  const [saving, setSaving] = useState(false);

  const canWriteTeam = currentRole === 'super_admin';

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWriteTeam) {
      onToast('err', 'Only Super Admins can modify team roles.');
      return;
    }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      await onSaveMember({
        id: `team_${Date.now().toString(36)}`,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role,
        active: true,
        addedBy: 'Super Admin',
        lastActiveAt: now,
        createdAt: now,
      });
      setName('');
      setEmail('');
      onToast('ok', `Added ${email.trim().toLowerCase()} as ${ROLE_PERMISSIONS[role].label}.`);
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to add team member.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-bold text-neutral-900">Admin Team, Roles &amp; Login Activity</h2>
        <p className="text-xs text-neutral-500">
          Role-based access control enforced server-side on every admin read and write route.
        </p>
      </div>

      {/* Role Matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {(['super_admin', 'admin', 'editor', 'support'] as const).map((r) => {
          const meta = ROLE_PERMISSIONS[r];
          return (
            <div key={r} className="bg-white border border-neutral-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-neutral-900">{meta.label}</span>
                <Shield className="w-3.5 h-3.5 text-neutral-400" />
              </div>
              <p className="text-[11px] text-neutral-500 leading-relaxed">{meta.description}</p>
              <div className="pt-2 border-t border-neutral-100 text-[10px] font-mono text-neutral-600">
                <div>Read: {meta.read.length} modules</div>
                <div>Write: {meta.write.length} modules</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Team Members Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-neutral-900">Admin Team Members ({team.length})</h3>
          <span className="text-[11px] text-neutral-500">
            Your active role:{' '}
            <strong className="text-neutral-900">{ROLE_PERMISSIONS[currentRole].label}</strong>
          </span>
        </div>

        {canWriteTeam && (
          <form
            onSubmit={handleAddMember}
            className="p-3 bg-neutral-50 border-b border-neutral-200 flex flex-wrap items-center gap-2 text-xs"
          >
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              className="w-40 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@invobill.app"
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-neutral-200 bg-white"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white"
            >
              <option value="support">Support</option>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
            <button
              type="submit"
              disabled={saving}
              className="px-3.5 py-1.5 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Member
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase text-neutral-500">
                <th className="py-2.5 px-4">Member</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Last Active</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {team.map((m) => (
                <tr key={m.id} className="hover:bg-neutral-50">
                  <td className="py-2.5 px-4">
                    <p className="font-semibold text-neutral-900">{m.name}</p>
                    <p className="text-[11px] text-neutral-500">{m.email}</p>
                  </td>
                  <td className="py-2.5 px-4">
                    <select
                      disabled={!canWriteTeam || m.email === 'uzafa.shop@gmail.com'}
                      value={m.role}
                      onChange={(e) =>
                        onSaveMember({ ...m, role: e.target.value as AdminRole })
                          .then(() => onToast('ok', `Updated role for ${m.email}.`))
                          .catch((err) => onToast('err', err.message))
                      }
                      className="px-2 py-1 rounded border border-neutral-200 bg-white text-xs font-semibold disabled:opacity-60"
                    >
                      <option value="super_admin">Super Admin</option>
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="support">Support</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-4">
                    <button
                      type="button"
                      disabled={!canWriteTeam || m.email === 'uzafa.shop@gmail.com'}
                      onClick={() =>
                        onSaveMember({ ...m, active: !m.active })
                          .then(() => onToast('ok', `Updated status for ${m.email}.`))
                          .catch((err) => onToast('err', err.message))
                      }
                      className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer disabled:opacity-60 ${
                        m.active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                      }`}
                    >
                      {m.active ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-500">
                    {new Date(m.lastActiveAt).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {canWriteTeam && m.email !== 'uzafa.shop@gmail.com' && (
                      <button
                        type="button"
                        onClick={() =>
                          onDeleteMember(m.id)
                            .then(() => onToast('ok', `Removed ${m.email}.`))
                            .catch((err) => onToast('err', err.message))
                        }
                        className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Login Activity Log */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 text-sm font-bold text-neutral-900">
          Admin Login Activity Log ({loginLogs.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase text-neutral-500">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Admin Email</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Method</th>
                <th className="py-2.5 px-4">IP Hash</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loginLogs.slice(0, 50).map((log) => (
                <tr key={log.id} className="hover:bg-neutral-50">
                  <td className="py-2 px-4 font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-2 px-4 font-semibold text-neutral-900">{log.email}</td>
                  <td className="py-2 px-4 capitalize text-neutral-700">{log.role.replace('_', ' ')}</td>
                  <td className="py-2 px-4 font-mono text-[11px] text-neutral-600">{log.method}</td>
                  <td className="py-2 px-4 font-mono text-[11px] text-neutral-500">{log.ipHash}</td>
                  <td className="py-2 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${
                        log.status === 'success'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
