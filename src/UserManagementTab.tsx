import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ConfirmActionModal } from './ConfirmActionModal';
import { ProcessStep, ProcessStepLoadingModal } from './ProcessStepLoadingModal';

export interface CustomerFavoriteProduct {
  id: string;
  brand: string;
  name: string;
  sku: string;
  price: string;
  image: string;
  categoryKey: string;
  savedAt: string;
}

export interface AdminManagedCustomer {
  id: number;
  email: string;
  authProvider: string;
  fullName: string;
  phone: string;
  location: string;
  preferredPayment: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
  favoritesCount: number;
  favoriteProducts?: CustomerFavoriteProduct[];
  savedSearchesCount: number;
  activeSessionsCount: number;
}

export interface AdminManagedStaff {
  id: number;
  username: string;
  role: string;
  createdAt: string;
  activeSessionsCount: number;
  isCurrentAdmin: boolean;
}

interface UserManagementStats {
  totalCustomers: number;
  googleCustomers: number;
  localCustomers: number;
  activeCustomerSessions: number;
  totalAdmins: number;
}

interface UserManagementTabProps {
  authHeaders: () => Record<string, string>;
  onNotifyStatus: (msg: string) => void;
  onNotifyError: (msg: string) => void;
}

function formatUserTimestamp(iso: string): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '—';
  return new Date(ts).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const UserManagementTab: React.FC<UserManagementTabProps> = ({
  authHeaders,
  onNotifyStatus,
  onNotifyError,
}) => {
  const [subTab, setSubTab] = useState<'customers' | 'admins'>('customers');
  const [loading, setLoading] = useState<boolean>(true);
  const [customers, setCustomers] = useState<AdminManagedCustomer[]>([]);
  const [admins, setAdmins] = useState<AdminManagedStaff[]>([]);
  const [stats, setStats] = useState<UserManagementStats>({
    totalCustomers: 0,
    googleCustomers: 0,
    localCustomers: 0,
    activeCustomerSessions: 0,
    totalAdmins: 0,
  });

  // Customer search / filter / sort
  const [searchQuery, setSearchQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<'all' | 'local' | 'google'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'last-login' | 'favorites'>('newest');
  const [viewingLikesCustomer, setViewingLikesCustomer] = useState<AdminManagedCustomer | null>(null);

  // Edit Customer Modal state
  const [editingCustomer, setEditingCustomer] = useState<AdminManagedCustomer | null>(null);
  const [custFullName, setCustFullName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custLocation, setCustLocation] = useState('');
  const [custNotes, setCustNotes] = useState('');
  const [custNewPassword, setCustNewPassword] = useState('');
  const [savingCustomer, setSavingCustomer] = useState(false);

  // Create / Edit Admin Modal state
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminManagedStaff | null>(null);
  const [adminUsername, setAdminUsername] = useState('');
  const [adminRole, setAdminRole] = useState<'SUPER_ADMIN' | 'MANAGER' | 'STAFF'>('STAFF');
  const [adminPassword, setAdminPassword] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);

  // Delete & Sign-Out confirmations
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'customer'; item: AdminManagedCustomer }
    | { kind: 'admin'; item: AdminManagedStaff }
    | null
  >(null);
  const [deleting, setDeleting] = useState(false);

  const [signOutTarget, setSignOutTarget] = useState<AdminManagedCustomer | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  // Stepped Loading Modal & Success Feedback Modal
  const [processLoading, setProcessLoading] = useState<{
    isOpen: boolean;
    title: string;
    subtitle?: string;
    badge?: string;
    steps: ProcessStep[];
    currentStepIndex: number;
    progressPercent: number;
  } | null>(null);

  const [actionResultModal, setActionResultModal] = useState<{
    badge: string;
    title: string;
    message: string;
    tone: 'success' | 'warning';
  } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      const data = (await res.json()) as {
        error?: string;
        customers?: AdminManagedCustomer[];
        admins?: AdminManagedStaff[];
        stats?: UserManagementStats;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load user management data.');
      }
      setCustomers(Array.isArray(data.customers) ? data.customers : []);
      setAdmins(Array.isArray(data.admins) ? data.admins : []);
      if (data.stats) setStats(data.stats);
    } catch (err) {
      onNotifyError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [onNotifyError]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (providerFilter === 'google' && c.authProvider !== 'google') return false;
        if (providerFilter === 'local' && c.authProvider === 'google') return false;
        if (!q) return true;
        return (
          c.email.toLowerCase().includes(q) ||
          c.fullName.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'favorites') return b.favoritesCount - a.favoritesCount;
        if (sortBy === 'last-login') {
          return (Date.parse(b.lastLoginAt) || 0) - (Date.parse(a.lastLoginAt) || 0);
        }
        return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
      });
  }, [customers, searchQuery, providerFilter, sortBy]);

  const openEditCustomer = (c: AdminManagedCustomer) => {
    setEditingCustomer(c);
    setCustFullName(c.fullName);
    setCustPhone(c.phone);
    setCustLocation(c.location);
    setCustNotes(c.notes);
    setCustNewPassword('');
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) return;
    if (custNewPassword && (custNewPassword.length < 8 || !/[^A-Za-z0-9\s]/.test(custNewPassword))) {
      onNotifyError(
        'New password must be at least 8 characters and include at least 1 special character (e.g. !@#$%^&*).'
      );
      return;
    }
    const targetCustomer = editingCustomer;
    const hadPasswordReset = Boolean(custNewPassword);
    setSavingCustomer(true);
    setEditingCustomer(null);
    setProcessLoading({
      isOpen: true,
      badge: 'USER MANAGEMENT',
      title: 'SAVING BUYER CHANGES',
      subtitle: targetCustomer.email,
      steps: [
        { label: 'Validating buyer profile', detail: 'Checking fields and security credentials...' },
        { label: 'Updating database & cloud sync', detail: 'Writing updated profile to SQLite & Turso...' },
        { label: 'Refreshing user directory', detail: 'Reloading live buyer list...' },
      ],
      currentStepIndex: 0,
      progressPercent: 25,
    });

    try {
      setProcessLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 1, progressPercent: 58 } : prev
      );
      const res = await fetch(`/api/admin/users/customers/${targetCustomer.id}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          fullName: custFullName,
          phone: custPhone,
          location: custLocation,
          notes: custNotes,
          newPassword: custNewPassword || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to update customer.');

      setProcessLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 2, progressPercent: 90 } : prev
      );
      await loadUsers();
      setProcessLoading(null);

      const summaryMsg = `Updated buyer account ${targetCustomer.email}${
        hadPasswordReset ? ' and reset their password (old sessions revoked).' : '.'
      }`;
      onNotifyStatus(summaryMsg);
      setActionResultModal({
        badge: 'BUYER PROFILE SAVED',
        title: 'CHANGES SAVED SUCCESSFULLY',
        message: summaryMsg,
        tone: 'success',
      });
    } catch (err) {
      setProcessLoading(null);
      onNotifyError(err instanceof Error ? err.message : 'Failed to update customer.');
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleConfirmRevokeSessions = async () => {
    if (!signOutTarget) return;
    const target = signOutTarget;
    setSigningOut(true);
    setSignOutTarget(null);
    setProcessLoading({
      isOpen: true,
      badge: 'SESSION SECURITY',
      title: 'SIGNING OUT BUYER',
      subtitle: target.email,
      steps: [
        { label: 'Locating active device tokens', detail: `Checking ${target.activeSessionsCount} active session(s)...` },
        { label: 'Revoking buyer sessions', detail: 'Invalidating authentication cookies...' },
        { label: 'Refreshing user directory', detail: 'Updating live session counts...' },
      ],
      currentStepIndex: 0,
      progressPercent: 30,
    });

    try {
      setProcessLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 1, progressPercent: 65 } : prev
      );
      const res = await fetch(`/api/admin/users/customers/${target.id}/revoke-sessions`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to revoke sessions.');

      setProcessLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 2, progressPercent: 92 } : prev
      );
      await loadUsers();
      setProcessLoading(null);

      const summaryMsg = `All active sessions for ${target.email} have been signed out.`;
      onNotifyStatus(summaryMsg);
      setActionResultModal({
        badge: 'SESSIONS REVOKED',
        title: 'BUYER SIGNED OUT',
        message: summaryMsg,
        tone: 'warning',
      });
    } catch (err) {
      setProcessLoading(null);
      onNotifyError(err instanceof Error ? err.message : 'Failed to revoke sessions.');
    } finally {
      setSigningOut(false);
    }
  };

  const openCreateAdminModal = () => {
    setEditingAdmin(null);
    setAdminUsername('');
    setAdminRole('STAFF');
    setAdminPassword('');
    setShowAdminModal(true);
  };

  const openEditAdminModal = (a: AdminManagedStaff) => {
    setEditingAdmin(a);
    setAdminUsername(a.username);
    setAdminRole(
      (['SUPER_ADMIN', 'MANAGER', 'STAFF'].includes(a.role) ? a.role : 'STAFF') as
        | 'SUPER_ADMIN'
        | 'MANAGER'
        | 'STAFF'
    );
    setAdminPassword('');
    setShowAdminModal(true);
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEdit = Boolean(editingAdmin);
    const targetAdmin = editingAdmin;
    const cleanUsername = adminUsername.trim().toLowerCase();

    if (isEdit && adminPassword && (adminPassword.length < 8 || !/[^A-Za-z0-9\s]/.test(adminPassword))) {
      onNotifyError(
        'New password must be at least 8 characters and include at least 1 special character (e.g. !@#$%^&*).'
      );
      return;
    }
    if (!isEdit && (!cleanUsername || adminPassword.length < 8 || !/[^A-Za-z0-9\s]/.test(adminPassword))) {
      onNotifyError(
        'Username and an 8+ character password with at least 1 special character (e.g. !@#$%^&*) are required.'
      );
      return;
    }

    setSavingAdmin(true);
    setShowAdminModal(false);
    setProcessLoading({
      isOpen: true,
      badge: 'ADMIN OPERATORS',
      title: isEdit ? 'SAVING ADMIN CHANGES' : 'CREATING ADMIN ACCOUNT',
      subtitle: isEdit ? targetAdmin?.username : cleanUsername,
      steps: [
        { label: 'Securing credentials', detail: 'Applying role permissions & scrypt password hash...' },
        { label: isEdit ? 'Updating admin account' : 'Creating admin account', detail: 'Writing operator record to database...' },
        { label: 'Refreshing operator list', detail: 'Syncing active admin roster...' },
      ],
      currentStepIndex: 0,
      progressPercent: 28,
    });

    try {
      setProcessLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 1, progressPercent: 60 } : prev
      );
      if (isEdit && targetAdmin) {
        const res = await fetch(`/api/admin/users/admins/${targetAdmin.id}`, {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify({
            role: adminRole,
            newPassword: adminPassword || undefined,
          }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'Failed to update admin account.');
      } else {
        const res = await fetch('/api/admin/users/admins', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            username: cleanUsername,
            role: adminRole,
            password: adminPassword,
          }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'Failed to create admin account.');
      }

      setProcessLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 2, progressPercent: 92 } : prev
      );
      await loadUsers();
      setProcessLoading(null);

      const summaryMsg = isEdit
        ? `Updated admin account "${targetAdmin?.username}" (${adminRole.replace('_', ' ')}).`
        : `Created new admin account "${cleanUsername}" (${adminRole.replace('_', ' ')}).`;
      onNotifyStatus(summaryMsg);
      setActionResultModal({
        badge: isEdit ? 'ADMIN UPDATED' : 'ADMIN CREATED',
        title: isEdit ? 'ADMIN CHANGES SAVED' : 'ADMIN ACCOUNT CREATED',
        message: summaryMsg,
        tone: 'success',
      });
    } catch (err) {
      setProcessLoading(null);
      onNotifyError(err instanceof Error ? err.message : 'Failed to save admin account.');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleting(true);
    setDeleteTarget(null);
    setProcessLoading({
      isOpen: true,
      badge: 'ACCOUNT REMOVAL',
      title: target.kind === 'admin' ? 'DELETING ADMIN ACCOUNT' : 'DELETING BUYER ACCOUNT',
      subtitle: target.kind === 'admin' ? target.item.username : target.item.email,
      steps: [
        { label: 'Revoking active sessions', detail: 'Terminating active login tokens...' },
        { label: 'Deleting account data', detail: 'Removing account records and syncing cloud database...' },
        { label: 'Refreshing user directory', detail: 'Updating user counts...' },
      ],
      currentStepIndex: 0,
      progressPercent: 25,
    });

    try {
      setProcessLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 1, progressPercent: 62 } : prev
      );
      const endpoint =
        target.kind === 'customer'
          ? `/api/admin/users/customers/${target.item.id}`
          : `/api/admin/users/admins/${target.item.id}`;
      const res = await fetch(endpoint, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to delete account.');

      setProcessLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 2, progressPercent: 92 } : prev
      );
      await loadUsers();
      setProcessLoading(null);

      const summaryMsg =
        target.kind === 'customer'
          ? `Permanently deleted buyer account ${target.item.email}.`
          : `Permanently deleted admin account "${target.item.username}".`;
      onNotifyStatus(summaryMsg);
      setActionResultModal({
        badge: 'ACCOUNT DELETED',
        title: 'REMOVAL COMPLETE',
        message: summaryMsg,
        tone: 'warning',
      });
    } catch (err) {
      setProcessLoading(null);
      onNotifyError(err instanceof Error ? err.message : 'Failed to delete account.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#E5E7EB] p-4">
          <span className="font-space text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
            REGISTERED BUYERS
          </span>
          <div className="font-anton text-[30px] leading-none text-[#111111] mt-2 tabular-nums">
            {stats.totalCustomers}
          </div>
          <p className="font-hanken text-[12px] text-[#71717A] mt-1.5">
            {stats.googleCustomers} Google • {stats.localCustomers} Email
          </p>
        </div>

        <div className="bg-white border border-[#E5E7EB] p-4">
          <span className="font-space text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
            ACTIVE BUYER SESSIONS
          </span>
          <div className="font-anton text-[30px] leading-none text-emerald-700 mt-2 tabular-nums">
            {stats.activeCustomerSessions}
          </div>
          <p className="font-hanken text-[12px] text-[#71717A] mt-1.5">
            Currently signed-in devices
          </p>
        </div>

        <div className="bg-white border border-[#E5E7EB] p-4">
          <span className="font-space text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
            SAVED VEHICLE SHORTLISTS
          </span>
          <div className="font-anton text-[30px] leading-none text-primary-container mt-2 tabular-nums">
            {customers.reduce((acc, c) => acc + c.favoritesCount, 0)}
          </div>
          <p className="font-hanken text-[12px] text-[#71717A] mt-1.5">
            Total favorited units across buyers
          </p>
        </div>

        <div className="bg-[#111111] text-white border border-[#27272A] p-4">
          <span className="font-space text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA]">
            ADMIN &amp; STAFF ACCOUNTS
          </span>
          <div className="font-anton text-[30px] leading-none text-white mt-2 tabular-nums">
            {stats.totalAdmins}
          </div>
          <p className="font-hanken text-[12px] text-[#A1A1AA] mt-1.5">
            Console access operators
          </p>
        </div>
      </div>

      {/* Sub-Tab Switcher & Primary Action */}
      <div className="bg-white border border-[#E5E7EB] p-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('customers')}
            className={`px-3.5 py-2 font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors ${
              subTab === 'customers'
                ? 'bg-[#111111] text-white'
                : 'bg-[#F4F4F5] text-[#52525B] hover:text-[#111111]'
            }`}
          >
            REGISTERED BUYERS ({customers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('admins')}
            className={`px-3.5 py-2 font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors ${
              subTab === 'admins'
                ? 'bg-[#111111] text-white'
                : 'bg-[#F4F4F5] text-[#52525B] hover:text-[#111111]'
            }`}
          >
            ADMIN &amp; STAFF ({admins.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="h-9 px-3 bg-[#F4F4F5] hover:bg-[#E4E4E7] border border-[#D4D4D8] font-space text-[10.5px] font-bold uppercase tracking-wider text-[#111111] flex items-center gap-1.5 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">refresh</span>
            <span>REFRESH</span>
          </button>
          {subTab === 'admins' && (
            <button
              type="button"
              onClick={openCreateAdminModal}
              className="h-9 px-4 bg-primary-container hover:bg-[#111111] text-white font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors"
            >
              + ADD ADMIN ACCOUNT
            </button>
          )}
        </div>
      </div>

      {/* SUB-TAB 1: REGISTERED BUYERS */}
      {subTab === 'customers' && (
        <div className="bg-white border border-[#E5E7EB]">
          {/* Search & Filter Toolbar */}
          <div className="p-3.5 border-b border-[#E5E7EB] flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <span className="material-symbols-outlined text-[18px] text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search buyer email, name, phone, or location..."
                className="w-full h-9 pl-9 pr-3 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value as 'all' | 'local' | 'google')}
                aria-label="Filter by login provider"
                className="h-9 px-3 bg-[#FAFAFA] border border-[#D4D4D8] font-space text-[10.5px] font-bold uppercase text-[#111111]"
              >
                <option value="all">ALL PROVIDERS</option>
                <option value="local">EMAIL / PASSWORD</option>
                <option value="google">GOOGLE SIGN-IN</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'last-login' | 'favorites')}
                aria-label="Sort buyers"
                className="h-9 px-3 bg-[#FAFAFA] border border-[#D4D4D8] font-space text-[10.5px] font-bold uppercase text-[#111111]"
              >
                <option value="newest">SORT: NEWEST JOINED</option>
                <option value="last-login">SORT: RECENT LOGIN</option>
                <option value="favorites">SORT: MOST SAVED UNITS</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center font-space text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
              Loading registered buyers...
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="p-12 text-center space-y-1.5">
              <span className="material-symbols-outlined text-[36px] text-[#A1A1AA]">group</span>
              <p className="font-space text-[12px] font-bold uppercase tracking-wider text-[#111111]">
                {customers.length === 0
                  ? 'No registered buyer accounts yet'
                  : 'No buyers match your search filter'}
              </p>
              <p className="font-hanken text-[13px] text-[#71717A]">
                Customer accounts created via Sign In / Create Account or Google Sign-In appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAFAFA] border-b border-[#E5E7EB] font-space text-[10px] font-extrabold uppercase tracking-wider text-[#52525B]">
                    <th className="py-3 px-4">BUYER / EMAIL</th>
                    <th className="py-3 px-3">CONTACT &amp; LOCATION</th>
                    <th className="py-3 px-3">AUTH PROVIDER</th>
                    <th className="py-3 px-3 text-center">SAVED / LIKES</th>
                    <th className="py-3 px-3">LAST LOGIN</th>
                    <th className="py-3 px-4 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] font-hanken text-[13px]">
                  {filteredCustomers.map((c) => {
                    const likedUnits = c.favoriteProducts || [];
                    return (
                      <tr key={c.id} className="hover:bg-[#FAFAFA] transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#111111]">
                            {c.fullName || 'Unnamed Rider'}
                          </div>
                          <div className="text-[12px] text-[#52525B]">{c.email}</div>
                          <div className="font-space text-[9.5px] text-[#9CA3AF] uppercase mt-0.5">
                            JOINED {formatUserTimestamp(c.createdAt)}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-[#111111] tabular-nums">{c.phone || '—'}</div>
                          <div className="text-[12px] text-[#71717A]">{c.location || '—'}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 font-space text-[9px] font-extrabold uppercase tracking-wider ${
                                c.authProvider === 'google'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-[#F4F4F5] text-[#27272A] border border-[#D4D4D8]'
                              }`}
                            >
                              {c.authProvider === 'google' ? 'GOOGLE' : 'EMAIL'}
                            </span>
                          </div>
                          {c.activeSessionsCount > 0 && (
                            <span className="inline-block mt-1 font-space text-[9.5px] font-bold text-emerald-700 uppercase">
                              ● {c.activeSessionsCount} ACTIVE{' '}
                              {c.activeSessionsCount === 1 ? 'SESSION' : 'SESSIONS'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {likedUnits.length > 0 ? (
                            <div className="inline-flex flex-col items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setViewingLikesCustomer(c)}
                                title="Open liked vehicles modal"
                                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 bg-[#111111] hover:bg-primary-container text-white font-space text-[10.5px] font-extrabold uppercase tabular-nums transition-colors cursor-pointer"
                              >
                                <span className="material-symbols-filled text-[13px] text-red-400">
                                  favorite
                                </span>
                                <span>{c.favoritesCount}</span>
                                <span className="text-[9px] opacity-90">VIEW</span>
                              </button>
                              <span
                                title={`${likedUnits[0].brand} ${likedUnits[0].name}`}
                                className="max-w-[150px] truncate font-hanken text-[11px] font-semibold text-[#52525B]"
                              >
                                {likedUnits[0].brand} {likedUnits[0].name}
                                {likedUnits.length > 1 ? ` +${likedUnits.length - 1}` : ''}
                              </span>
                            </div>
                          ) : (
                            <span className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 bg-[#F4F4F5] border border-[#E5E7EB] text-[#71717A] font-space text-[11px] font-bold tabular-nums">
                              {c.favoritesCount}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-[12px] text-[#52525B] whitespace-nowrap">
                          {formatUserTimestamp(c.lastLoginAt)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditCustomer(c)}
                              className="px-2.5 py-1.5 bg-[#F4F4F5] hover:bg-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[10px] font-bold uppercase transition-colors cursor-pointer"
                            >
                              EDIT
                            </button>
                            {c.activeSessionsCount > 0 && (
                              <button
                                type="button"
                                onClick={() => setSignOutTarget(c)}
                                title="Force sign out all active devices"
                                className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-600 text-amber-800 hover:text-white border border-amber-200 font-space text-[10px] font-bold uppercase transition-colors cursor-pointer"
                              >
                                SIGN OUT
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ kind: 'customer', item: c })}
                              className="px-2.5 py-1.5 bg-red-50 hover:bg-primary-container text-red-700 hover:text-white border border-red-200 font-space text-[10px] font-bold uppercase transition-colors cursor-pointer"
                            >
                              DELETE
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: ADMIN & STAFF ACCOUNTS */}
      {subTab === 'admins' && (
        <div className="bg-white border border-[#E5E7EB] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFAFA] border-b border-[#E5E7EB] font-space text-[10px] font-extrabold uppercase tracking-wider text-[#52525B]">
                <th className="py-3 px-4">USERNAME</th>
                <th className="py-3 px-3">ROLE</th>
                <th className="py-3 px-3">ACTIVE SESSIONS</th>
                <th className="py-3 px-3">CREATED</th>
                <th className="py-3 px-4 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] font-hanken text-[13px]">
              {admins.map((a) => (
                <tr key={a.id} className="hover:bg-[#FAFAFA] transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-space font-bold text-[#111111]">{a.username}</span>
                      {a.isCurrentAdmin && (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-200 font-space text-[9px] font-extrabold uppercase">
                          YOU
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 font-space text-[9.5px] font-extrabold uppercase tracking-wider ${
                        a.role === 'SUPER_ADMIN'
                          ? 'bg-[#111111] text-white'
                          : a.role === 'MANAGER'
                            ? 'bg-primary-container/15 text-primary-container border border-primary-container/30'
                            : 'bg-[#F4F4F5] text-[#27272A] border border-[#D4D4D8]'
                      }`}
                    >
                      {a.role.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-space text-[11px] font-bold text-[#52525B] tabular-nums">
                    {a.activeSessionsCount}
                  </td>
                  <td className="py-3 px-3 text-[12px] text-[#52525B] whitespace-nowrap">
                    {formatUserTimestamp(a.createdAt)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditAdminModal(a)}
                        className="px-2.5 py-1.5 bg-[#F4F4F5] hover:bg-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[10px] font-bold uppercase transition-colors"
                      >
                        EDIT / PASSWORD
                      </button>
                      <button
                        type="button"
                        disabled={a.isCurrentAdmin || admins.length <= 1}
                        onClick={() => setDeleteTarget({ kind: 'admin', item: a })}
                        className="px-2.5 py-1.5 bg-red-50 hover:bg-primary-container disabled:opacity-35 disabled:cursor-not-allowed text-red-700 hover:text-white border border-red-200 font-space text-[10px] font-bold uppercase transition-colors"
                      >
                        DELETE
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* EDIT CUSTOMER MODAL */}
      {editingCustomer && (
        <div
          className="fixed inset-0 z-[120] bg-black/75 flex items-start justify-center p-4 pt-12 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingCustomer) setEditingCustomer(null);
          }}
        >
          <form
            onSubmit={handleSaveCustomer}
            className="w-full max-w-lg bg-white border-2 border-[#111111] shadow-[8px_8px_0px_#111111]"
          >
            <div className="bg-[#111111] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-anton text-[20px] uppercase tracking-wide leading-none">
                  EDIT BUYER ACCOUNT
                </h3>
                <p className="font-space text-[10px] text-[#A1A1AA] mt-1">
                  {editingCustomer.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="text-[#A1A1AA] hover:text-white"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                    FULL NAME
                  </label>
                  <input
                    type="text"
                    value={custFullName}
                    onChange={(e) => setCustFullName(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                  />
                </div>
                <div>
                  <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                    MOBILE NUMBER
                  </label>
                  <input
                    type="text"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    className="w-full h-10 px-3 border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                  LOCATION
                </label>
                <input
                  type="text"
                  value={custLocation}
                  onChange={(e) => setCustLocation(e.target.value)}
                  className="w-full h-10 px-3 border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                />
              </div>

              <div>
                <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                  BUYER NOTES
                </label>
                <textarea
                  rows={2}
                  value={custNotes}
                  onChange={(e) => setCustNotes(e.target.value)}
                  className="w-full p-2.5 border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                />
              </div>

              <div className="pt-2 border-t border-[#E5E7EB]">
                <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                  RESET PASSWORD (OPTIONAL — MIN 8 CHARS)
                </label>
                <input
                  type="password"
                  value={custNewPassword}
                  onChange={(e) => setCustNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current password"
                  className="w-full h-10 px-3 border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="px-4 py-2 border border-[#D4D4D8] font-space text-[11px] font-bold uppercase"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={savingCustomer}
                  className="px-5 py-2 bg-[#111111] hover:bg-primary-container disabled:opacity-50 text-white font-space text-[11px] font-extrabold uppercase transition-colors"
                >
                  {savingCustomer ? 'SAVING...' : 'SAVE CHANGES'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* CREATE / EDIT ADMIN MODAL */}
      {showAdminModal && (
        <div
          className="fixed inset-0 z-[120] bg-black/75 flex items-start justify-center p-4 pt-12 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingAdmin) setShowAdminModal(false);
          }}
        >
          <form
            onSubmit={handleSaveAdmin}
            className="w-full max-w-md bg-white border-2 border-[#111111] shadow-[8px_8px_0px_#111111]"
          >
            <div className="bg-[#111111] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-anton text-[20px] uppercase tracking-wide leading-none">
                {editingAdmin ? `EDIT ADMIN: ${editingAdmin.username}` : 'CREATE ADMIN ACCOUNT'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAdminModal(false)}
                className="text-[#A1A1AA] hover:text-white"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              {!editingAdmin && (
                <div>
                  <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                    USERNAME *
                  </label>
                  <input
                    type="text"
                    required
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder="e.g. jmc_staff"
                    className="w-full h-10 px-3 border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-space text-[13px]"
                  />
                </div>
              )}

              <div>
                <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                  ROLE
                </label>
                <select
                  value={adminRole}
                  onChange={(e) =>
                    setAdminRole(e.target.value as 'SUPER_ADMIN' | 'MANAGER' | 'STAFF')
                  }
                  className="w-full h-10 px-3 border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-space text-[12px] font-bold uppercase"
                >
                  <option value="SUPER_ADMIN">SUPER ADMIN</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="STAFF">STAFF</option>
                </select>
              </div>

              <div>
                <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                  {editingAdmin ? 'NEW PASSWORD (OPTIONAL — MIN 8 CHARS)' : 'PASSWORD * (MIN 8 CHARS)'}
                </label>
                <input
                  type="password"
                  required={!editingAdmin}
                  minLength={editingAdmin && !adminPassword ? undefined : 8}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder={editingAdmin ? 'Leave blank to keep current password' : 'At least 8 characters'}
                  className="w-full h-10 px-3 border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdminModal(false)}
                  className="px-4 py-2 border border-[#D4D4D8] font-space text-[11px] font-bold uppercase"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="px-5 py-2 bg-primary-container hover:bg-[#111111] disabled:opacity-50 text-white font-space text-[11px] font-extrabold uppercase transition-colors"
                >
                  {savingAdmin ? 'SAVING...' : editingAdmin ? 'UPDATE ADMIN' : 'CREATE ADMIN'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      <ConfirmActionModal
        isOpen={Boolean(deleteTarget)}
        badge="PERMANENT REMOVAL"
        title={
          deleteTarget?.kind === 'admin'
            ? `DELETE ADMIN "${deleteTarget.item.username}"?`
            : `DELETE BUYER ACCOUNT?`
        }
        message={
          deleteTarget?.kind === 'admin'
            ? `This will permanently remove admin operator "${deleteTarget.item.username}" and revoke their active sessions.`
            : deleteTarget?.kind === 'customer'
              ? `This will permanently delete ${deleteTarget.item.email} along with their saved vehicles, search history, and active sessions.`
              : ''
        }
        itemPreview={
          deleteTarget?.kind === 'customer'
            ? {
                title: deleteTarget.item.fullName || 'Unnamed Rider',
                subtitle: deleteTarget.item.email,
                badge: deleteTarget.item.authProvider === 'google' ? 'GOOGLE ACCOUNT' : 'EMAIL ACCOUNT',
                detail: `${deleteTarget.item.favoritesCount} saved vehicle(s)`,
              }
            : deleteTarget?.kind === 'admin'
              ? {
                  title: deleteTarget.item.username,
                  subtitle: `Role: ${deleteTarget.item.role.replace('_', ' ')}`,
                  badge: 'ADMIN OPERATOR',
                }
              : undefined
        }
        confirmLabel="DELETE PERMANENTLY"
        variant="danger"
        isProcessing={deleting}
        processingLabel="DELETING..."
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />

      {/* CONFIRM SIGN OUT MODAL */}
      <ConfirmActionModal
        isOpen={Boolean(signOutTarget)}
        badge="SESSION SECURITY"
        title="FORCE SIGN OUT BUYER?"
        message={
          signOutTarget
            ? `This will immediately sign out ${signOutTarget.email} across ${signOutTarget.activeSessionsCount} active device(s). They will need to log in again.`
            : ''
        }
        itemPreview={
          signOutTarget
            ? {
                title: signOutTarget.fullName || 'Unnamed Rider',
                subtitle: signOutTarget.email,
                badge: `${signOutTarget.activeSessionsCount} ACTIVE SESSION(S)`,
              }
            : undefined
        }
        confirmLabel="SIGN OUT DEVICES"
        variant="warning"
        isProcessing={signingOut}
        processingLabel="SIGNING OUT..."
        onCancel={() => setSignOutTarget(null)}
        onConfirm={() => void handleConfirmRevokeSessions()}
      />

      {/* STEPPED LOADING MODAL (SAVE, EDIT, SIGN OUT, DELETE) */}
      {processLoading && (
        <ProcessStepLoadingModal
          isOpen={processLoading.isOpen}
          badge={processLoading.badge}
          title={processLoading.title}
          subtitle={processLoading.subtitle}
          steps={processLoading.steps}
          currentStepIndex={processLoading.currentStepIndex}
          progressPercent={processLoading.progressPercent}
        />
      )}

      {/* ACTION COMPLETED CONFIRMATION MODAL */}
      {actionResultModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActionResultModal(null);
          }}
        >
          <div className="w-full max-w-md bg-white border-2 border-[#111111] shadow-[8px_8px_0px_#111111] overflow-hidden">
            <div className="bg-[#111111] text-white px-5 py-4 flex items-center justify-between border-b-2 border-emerald-500">
              <div className="flex items-center gap-2.5">
                <span
                  className={`material-symbols-outlined text-[22px] ${
                    actionResultModal.tone === 'warning' ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {actionResultModal.tone === 'warning' ? 'verified_user' : 'check_circle'}
                </span>
                <div>
                  <span className="block font-space text-[9.5px] font-bold uppercase tracking-widest text-[#A1A1AA]">
                    {actionResultModal.badge}
                  </span>
                  <h3 className="font-anton text-[20px] uppercase tracking-wide leading-none mt-0.5">
                    {actionResultModal.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActionResultModal(null)}
                aria-label="Close confirmation modal"
                className="text-[#A1A1AA] hover:text-white"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="font-hanken text-[13.5px] text-[#27272A] leading-relaxed">
                {actionResultModal.message}
              </p>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setActionResultModal(null)}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
                >
                  DONE ✓
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LIKED VEHICLES POP-UP MODAL */}
      {viewingLikesCustomer && (
        <div
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Liked vehicles by ${viewingLikesCustomer.fullName || viewingLikesCustomer.email}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewingLikesCustomer(null);
          }}
        >
          <div className="w-full max-w-2xl bg-white border-2 border-[#111111] shadow-[8px_8px_0px_#111111] overflow-hidden flex flex-col max-h-[85vh]">
            <div className="bg-[#111111] text-white px-5 py-4 flex items-center justify-between border-b-2 border-primary-container shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="material-symbols-filled text-[22px] text-primary-container shrink-0">
                  favorite
                </span>
                <div className="min-w-0">
                  <span className="block font-space text-[9.5px] font-bold uppercase tracking-widest text-[#A1A1AA]">
                    BUYER SHORTLIST • {(viewingLikesCustomer.favoriteProducts || []).length} LIKED{' '}
                    {(viewingLikesCustomer.favoriteProducts || []).length === 1 ? 'UNIT' : 'UNITS'}
                  </span>
                  <h3 className="font-anton text-[20px] uppercase tracking-wide leading-none mt-0.5 truncate">
                    {viewingLikesCustomer.fullName || 'UNNAMED RIDER'}
                  </h3>
                  <span className="block font-hanken text-[12px] text-[#D4D4D8] truncate mt-0.5">
                    {viewingLikesCustomer.email}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingLikesCustomer(null)}
                aria-label="Close liked vehicles modal"
                className="text-[#A1A1AA] hover:text-white p-1 transition-colors cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 bg-[#FAFAFA] flex-1">
              {(viewingLikesCustomer.favoriteProducts || []).length === 0 ? (
                <div className="py-10 text-center font-hanken text-[13px] text-[#71717A]">
                  This buyer has not hearted any vehicles yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(viewingLikesCustomer.favoriteProducts || []).map((unit) => (
                    <div
                      key={`${viewingLikesCustomer.id}-${unit.id}`}
                      className="flex items-center gap-3 p-3 bg-white border border-[#E5E7EB] hover:border-[#111111] transition-colors"
                    >
                      <div className="w-20 h-16 bg-[#F4F4F5] border border-[#E5E7EB] shrink-0 overflow-hidden flex items-center justify-center">
                        {unit.image ? (
                          <img
                            src={unit.image}
                            alt={`${unit.brand} ${unit.name}`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="material-symbols-outlined text-[22px] text-[#A1A1AA]">
                            two_wheeler
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-space text-[10px] font-extrabold uppercase text-[#111111] truncate">
                            {unit.brand}
                          </span>
                          <span className="px-1.5 py-0.5 bg-[#F4F4F5] border border-[#E5E7EB] font-space text-[8.5px] font-bold uppercase text-[#52525B] shrink-0">
                            {unit.categoryKey}
                          </span>
                        </div>
                        <div className="font-hanken text-[13px] font-bold text-[#111111] truncate mt-0.5">
                          {unit.name}
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span className="font-space text-[12px] font-extrabold text-primary-container tabular-nums">
                            {unit.price}
                          </span>
                          <span className="font-space text-[9px] font-bold text-[#71717A] uppercase truncate">
                            {unit.sku}
                          </span>
                        </div>
                        {unit.savedAt && (
                          <div className="font-space text-[8.5px] text-[#9CA3AF] uppercase mt-1">
                            LIKED {formatUserTimestamp(unit.savedAt)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-white border-t border-[#E5E7EB] flex items-center justify-between gap-3 shrink-0">
              <span className="font-space text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                {viewingLikesCustomer.phone
                  ? `CONTACT: ${viewingLikesCustomer.phone}`
                  : `JOINED ${formatUserTimestamp(viewingLikesCustomer.createdAt)}`}
              </span>
              <button
                type="button"
                onClick={() => setViewingLikesCustomer(null)}
                className="px-5 py-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
