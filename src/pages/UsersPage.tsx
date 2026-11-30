import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Shield,
  UserCheck,
  Check,
  X,
  RefreshCw,
  Loader2,
  AlertCircle,
  Building,
  Users
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { UserProfile, Company } from '../types/shipment';
import { useAuth } from '../context/AuthContext';
import { PreviewPill } from '../components/common/PreviewPill';
import { ListActionGroup } from '../components/common/ListActionGroup';
import { ListFilterBar } from '../components/common/ListFilterBar';
import { STRINGS } from '../constants/strings';

export const UsersPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { profile: currentProfile } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [companies, setCompanies] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [roleFilter, setRoleFilter] = useState<'all' | 'internal' | 'client'>('all');

  // Inline editing of nickname
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [savingNickname, setSavingNickname] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchUsersAndCompanies = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);

      // 1. Fetch companies to resolve company names
      const { data: compData } = await supabase.from('companies').select('id, name');
      const cMap: Record<string, string> = {};
      (compData || []).forEach((c: Company) => {
        cMap[c.id] = c.name;
      });
      setCompanies(cMap);

      // 2. Fetch profiles
      const { data: profData, error: profErr } = await supabase
        .from('profiles')
        .select('id, email, nickname, is_internal, company_id, status')
        .order('is_internal', { ascending: false });

      if (profErr) throw profErr;
      setUsers((profData as UserProfile[]) || []);
    } catch (err: any) {
      console.error('Error fetching users in ERP:', err);
      setErrorMsg(err.message || 'Error al cargar usuarios');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsersAndCompanies();
  }, []);

  useEffect(() => {
    const urlQuery = searchParams.get('search');
    if (urlQuery !== null) {
      setSearchQuery(urlQuery);
    }
  }, [searchParams]);

  const handleStartEdit = (user: UserProfile) => {
    setEditingUserId(user.id);
    setNicknameDraft(user.nickname || '');
  };

  const handleCancelEdit = () => {
    setEditingUserId(null);
    setNicknameDraft('');
  };

  const handleSaveNickname = async (userId: string) => {
    try {
      setSavingNickname(true);
      const { error } = await supabase
        .from('profiles')
        .update({ nickname: nicknameDraft.trim() || null })
        .eq('id', userId);

      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, nickname: nicknameDraft.trim() || null } : u))
      );
      setEditingUserId(null);
    } catch (err: any) {
      console.error('Error updating nickname:', err);
      alert(err.message || STRINGS.users.errorUpdatingNickname);
    } finally {
      setSavingNickname(false);
    }
  };

  const handleDeleteUser = async (user: UserProfile) => {
    if (!confirm(`${STRINGS.users.confirmDelete} (${user.email})`)) return;
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ status: 'inactive' })
        .eq('id', user.id);

      if (error) throw error;
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, status: 'inactive' } : u))
      );
    } catch (err: any) {
      console.error('Error deactivating user:', err);
      alert(err.message || STRINGS.common.errorSaving);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter === 'internal' && !u.is_internal) return false;
    if (roleFilter === 'client' && u.is_internal) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchEmail = u.email?.toLowerCase().includes(q);
      const matchNick = u.nickname?.toLowerCase().includes(q);
      const companyName = u.company_id ? companies[u.company_id]?.toLowerCase() : '';
      const matchComp = companyName?.includes(q);
      return matchEmail || matchNick || matchComp;
    }
    return true;
  });

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="erp-page-title">
            {STRINGS.users.title}
          </h1>
          <p className="erp-page-subtitle">
            {STRINGS.users.subtitle}
          </p>
        </div>

        <button
          onClick={fetchUsersAndCompanies}
          className="erp-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{STRINGS.common.refresh}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="erp-badge-danger w-full p-3.5 rounded-xl justify-start text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Filter and search bar */}
      <ListFilterBar
        tabs={[
          { value: 'all', label: STRINGS.common.all },
          { value: 'internal', label: STRINGS.users.roleInternalBadge },
          { value: 'client', label: STRINGS.users.roleExternalBadge },
        ]}
        activeTab={roleFilter}
        onTabChange={setRoleFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={STRINGS.users.searchPlaceholder}
      />

      {/* VISTA MÓVIL (TARJETAS) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="erp-card py-12 text-center" style={{ color: 'var(--text-muted)' }}>
            <div className="flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--brand-orange)' }} />
              <span>{STRINGS.users.loadingUsers}</span>
            </div>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="erp-card py-12 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            {STRINGS.users.emptyState}
          </div>
        ) : (
          filteredUsers.map((user) => {
            const isCurrent = user.id === currentProfile?.id;
            const isEditingThis = editingUserId === user.id;

            return (
              <div
                key={user.id}
                onClick={() => {
                  if (!isEditingThis) handleStartEdit(user);
                }}
                className="erp-card erp-card-interactive space-y-3 p-4"
              >
                {/* Header: Email + Edit */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm flex items-center gap-2 flex-wrap" style={{ color: 'var(--text-primary)' }}>
                      <span className="break-all">{user.email}</span>
                      {isCurrent && (
                        <span className="erp-badge-slate text-[9px] px-1.5 py-0.5">
                          {STRINGS.common.you}
                        </span>
                      )}
                    </div>
                  </div>
                  <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                    {!isEditingThis ? (
                      <ListActionGroup
                        onEdit={() => handleStartEdit(user)}
                        editTitle={STRINGS.users.editOperatorTooltip}
                        onDelete={!isCurrent ? () => handleDeleteUser(user) : undefined}
                        deleteTitle={STRINGS.users.deleteTooltip}
                      />
                    ) : (
                      <div className="erp-action-group">
                        <button
                          onClick={handleCancelEdit}
                          className="erp-action-btn erp-action-btn-delete"
                          title={STRINGS.users.cancelEditTooltip}
                          aria-label={STRINGS.common.cancel}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Nickname (editable) */}
                <div className="text-xs">
                  <span className="font-medium mr-2" style={{ color: 'var(--text-muted)' }}>{STRINGS.users.nicknameLabel}</span>
                  {isEditingThis ? (
                    <div className="flex items-center gap-1.5 mt-1.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="text"
                        autoFocus
                        value={nicknameDraft}
                        onChange={(e) => setNicknameDraft(e.target.value)}
                        placeholder={STRINGS.users.nicknamePlaceholder}
                        className="erp-input flex-1 py-1 px-2.5"
                      />
                      <button
                        onClick={() => handleSaveNickname(user.id)}
                        disabled={savingNickname}
                        className="erp-action-btn erp-action-btn-excel"
                        title={STRINGS.users.saveNicknameTooltip}
                        aria-label={STRINGS.common.save}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        className="erp-action-btn erp-action-btn-delete"
                        title={STRINGS.common.cancel}
                        aria-label={STRINGS.common.cancel}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="font-medium" style={{ color: user.nickname ? 'var(--text-primary)' : 'var(--text-disabled)' }}>
                      {user.nickname || <em>{STRINGS.users.noNickname}</em>}
                    </span>
                  )}
                </div>

                {/* Badges & Company */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
                  {user.is_internal ? (
                    <span className="erp-badge-orange">
                      <Shield className="w-3 h-3" /> {STRINGS.users.roleInternalBadge}
                    </span>
                  ) : (
                    <span className="erp-badge-blue">
                      <UserCheck className="w-3 h-3" /> {STRINGS.users.roleExternalBadge}
                    </span>
                  )}

                  <span className={user.status === 'inactive' ? 'erp-badge-danger' : 'erp-badge-emerald'}>
                    {user.status === 'inactive' ? STRINGS.common.statusInactive : STRINGS.common.statusActive}
                  </span>

                  {user.company_id && companies[user.company_id] ? (
                    <div onClick={(e) => e.stopPropagation()}>
                      <PreviewPill
                        label={companies[user.company_id]}
                        icon={Building}
                        variant="slate"
                        title={`${STRINGS.users.membersOfPrefix} ${companies[user.company_id]}`}
                        subtitle={STRINGS.users.companyUsersSubtitle}
                        modalTitle={`${STRINGS.users.membersOfPrefix} ${companies[user.company_id]}`}
                        emptyMessage={STRINGS.users.emptyCompanyMembers}
                        items={users
                          .filter((u) => u.company_id === user.company_id)
                          .map((u) => ({
                            id: u.id,
                            title: u.email,
                            subtitle: u.nickname ? `${STRINGS.users.nicknameLabel} ${u.nickname}` : undefined,
                            badge: {
                              text: u.is_internal ? STRINGS.users.roleOperatorShort : STRINGS.common.client,
                              variant: u.is_internal ? 'orange' : 'blue',
                            },
                            icon: Users,
                            onClick: () => navigate(`/users?search=${encodeURIComponent(u.email)}`),
                          }))}
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Users Table (Escritorio) */}
      <div className="hidden md:block erp-table-container">
        <div className="overflow-x-auto">
          <table className="erp-table">
            <thead>
              <tr>
                <th className="erp-th">{STRINGS.common.email}</th>
                <th className="erp-th">{STRINGS.users.colName}</th>
                <th className="erp-th">{STRINGS.users.colRole}</th>
                <th className="erp-th">{STRINGS.users.colAssignedCompany}</th>
                <th className="erp-th">{STRINGS.common.status}</th>
                <th className="erp-th text-right">{STRINGS.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center" style={{ color: 'var(--text-muted)' }}>
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--brand-orange)' }} />
                      <span>{STRINGS.common.loading}</span>
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center" style={{ color: 'var(--text-muted)' }}>
                    {STRINGS.users.emptyState}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const isCurrent = user.id === currentProfile?.id;
                  const isEditingThis = editingUserId === user.id;

                  return (
                    <tr
                      key={user.id}
                      onClick={() => {
                        if (!isEditingThis) handleStartEdit(user);
                      }}
                      className="erp-tr cursor-pointer"
                    >
                      {/* Correo / Usuario */}
                      <td className="erp-td">
                        <div className="font-semibold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                          <span>{user.email}</span>
                          {isCurrent && (
                            <span className="erp-badge-slate text-[9px] px-1.5 py-0.5">
                              {STRINGS.common.you}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Nickname (editable) */}
                      <td className="erp-td" onClick={(e) => { if (isEditingThis) e.stopPropagation(); }}>
                        {isEditingThis ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={nicknameDraft}
                              onChange={(e) => setNicknameDraft(e.target.value)}
                              placeholder={STRINGS.users.nicknamePlaceholder}
                              className="erp-input py-1 px-2.5 max-w-[160px]"
                            />
                            <button
                              onClick={() => handleSaveNickname(user.id)}
                              disabled={savingNickname}
                              className="erp-action-btn erp-action-btn-excel"
                              title={STRINGS.users.saveNicknameTooltip}
                              aria-label={STRINGS.common.save}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={handleCancelEdit}
                              className="erp-action-btn erp-action-btn-delete"
                              title={STRINGS.common.cancel}
                              aria-label={STRINGS.common.cancel}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="font-medium" style={{ color: user.nickname ? 'var(--text-primary)' : 'var(--text-disabled)' }}>
                              {user.nickname || <em>{STRINGS.users.noNickname}</em>}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Tipo / Rol */}
                      <td className="erp-td">
                        {user.is_internal ? (
                          <span className="erp-badge-orange">
                            <Shield className="w-3 h-3" /> {STRINGS.users.roleInternalBadge}
                          </span>
                        ) : (
                          <span className="erp-badge-blue">
                            <UserCheck className="w-3 h-3" /> {STRINGS.users.roleExternalBadge}
                          </span>
                        )}
                      </td>

                      {/* Empresa */}
                      <td className="erp-td" onClick={(e) => e.stopPropagation()}>
                        {user.company_id && companies[user.company_id] ? (
                          <PreviewPill
                            label={companies[user.company_id]}
                            icon={Building}
                            variant="slate"
                            title={`${STRINGS.users.membersOfPrefix} ${companies[user.company_id]}`}
                            subtitle={STRINGS.users.companyUsersSubtitle}
                            modalTitle={`${STRINGS.users.membersOfPrefix} ${companies[user.company_id]}`}
                            emptyMessage={STRINGS.users.emptyCompanyMembers}
                            items={users
                              .filter((u) => u.company_id === user.company_id)
                              .map((u) => ({
                                id: u.id,
                                title: u.email,
                                subtitle: u.nickname ? `${STRINGS.users.nicknameLabel} ${u.nickname}` : undefined,
                                badge: {
                                  text: u.is_internal ? STRINGS.users.roleOperatorShort : STRINGS.common.client,
                                  variant: u.is_internal ? 'orange' : 'blue',
                                },
                                icon: Users,
                                onClick: () => navigate(`/users?search=${encodeURIComponent(u.email)}`),
                              }))}
                          />
                        ) : (
                          <span style={{ color: 'var(--text-disabled)' }}>--</span>
                        )}
                      </td>

                      {/* Estado */}
                      <td className="erp-td">
                        <span className={user.status === 'inactive' ? 'erp-badge-danger' : 'erp-badge-emerald'}>
                          {user.status === 'inactive' ? STRINGS.common.statusInactive : STRINGS.common.statusActive}
                        </span>
                      </td>

                      {/* Acciones */}
                      <td className="erp-td text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {!isEditingThis ? (
                          <ListActionGroup
                            onEdit={() => handleStartEdit(user)}
                            editTitle={STRINGS.users.editOperatorTooltip}
                            onDelete={!isCurrent ? () => handleDeleteUser(user) : undefined}
                            deleteTitle={STRINGS.users.deleteTooltip}
                          />
                        ) : (
                          <div className="erp-action-group">
                            <button
                              onClick={handleCancelEdit}
                              className="erp-action-btn erp-action-btn-delete"
                              title={STRINGS.users.cancelEditTooltip}
                              aria-label={STRINGS.common.cancel}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
