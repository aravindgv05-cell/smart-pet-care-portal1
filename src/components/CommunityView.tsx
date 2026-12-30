import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  MapPin,
  Search,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatAge } from '../lib/petHelpers.ts';
import type {
  AdminOverview,
  PublicProfileDetail,
  PublicProfileSummary,
  UserProfile,
  UserRole,
} from '../types.ts';
import { PetAvatar } from './PetAvatar.tsx';

interface CommunityViewProps {
  currentUser: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onDataChanged: () => void;
  onShowNotice: (msg: string) => void;
}

type CommunitySection = 'directory' | 'my-profile' | 'admin';

function InitialsAvatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U';

  const sizeCls =
    size === 'lg'
      ? 'h-16 w-16 text-xl rounded-2xl'
      : size === 'sm'
        ? 'h-9 w-9 text-xs rounded-lg'
        : 'h-11 w-11 text-sm rounded-xl';

  return (
    <div
      className={`${sizeCls} shrink-0 flex items-center justify-center bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/80 font-display font-semibold`}
    >
      {initials}
    </div>
  );
}

function formatMonthYear(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function CommunityView({
  currentUser,
  onUserUpdated,
  onDataChanged,
  onShowNotice,
}: CommunityViewProps) {
  const isAdmin = currentUser.role === 'admin';
  const [section, setSection] = useState<CommunitySection>('directory');

  const [profiles, setProfiles] = useState<PublicProfileSummary[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [profilesError, setProfilesError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  const [visitedProfile, setVisitedProfile] = useState<PublicProfileDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');

  const [myName, setMyName] = useState(currentUser.name);
  const [myLocation, setMyLocation] = useState(currentUser.location);
  const [myBio, setMyBio] = useState(currentUser.bio);
  const [myIsPublic, setMyIsPublic] = useState(currentUser.isPublic);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [adminData, setAdminData] = useState<AdminOverview | null>(null);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminSearch, setAdminSearch] = useState('');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  useEffect(() => {
    setMyName(currentUser.name);
    setMyLocation(currentUser.location);
    setMyBio(currentUser.bio);
    setMyIsPublic(currentUser.isPublic);
  }, [currentUser]);

  const loadProfiles = useCallback(async () => {
    setLoadingProfiles(true);
    setProfilesError('');
    try {
      const list = await api.listProfiles();
      setProfiles(list);
    } catch (err: unknown) {
      setProfilesError(err instanceof Error ? err.message : 'Unable to load profiles.');
    } finally {
      setLoadingProfiles(false);
    }
  }, []);

  const loadAdminOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdmin(true);
    setAdminError('');
    try {
      const data = await api.getAdminOverview();
      setAdminData(data);
    } catch (err: unknown) {
      setAdminError(err instanceof Error ? err.message : 'Unable to load admin overview.');
    } finally {
      setLoadingAdmin(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  useEffect(() => {
    if (section === 'admin' && isAdmin) {
      void loadAdminOverview();
    }
  }, [section, isAdmin, loadAdminOverview]);

  const handleVisitProfile = async (userId: string) => {
    setDetailError('');
    setLoadingDetail(true);
    setSection('directory');
    try {
      const detail = await api.getProfile(userId);
      setVisitedProfile(detail);
    } catch (err: unknown) {
      setDetailError(err instanceof Error ? err.message : 'Unable to open this profile.');
      setVisitedProfile(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSaveMyProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      const updated = await api.updateMyProfile({
        name: myName.trim(),
        location: myLocation.trim(),
        bio: myBio.trim(),
        isPublic: myIsPublic,
      });
      onUserUpdated(updated);
      onShowNotice('Your profile has been updated.');
      void loadProfiles();
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : 'Unable to update your profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleRole = async (userId: string, nextRole: UserRole) => {
    setAdminError('');
    try {
      const updated = await api.updateUserRole(userId, nextRole);
      if (updated.id === currentUser.id) {
        onUserUpdated(updated);
      }
      onShowNotice(`Updated ${updated.name}’s role to ${nextRole === 'admin' ? 'Admin' : 'User'}.`);
      await Promise.all([loadAdminOverview(), loadProfiles()]);
    } catch (err: unknown) {
      setAdminError(err instanceof Error ? err.message : 'Unable to update role.');
    }
  };

  const handleDeleteUser = async (userId: string, userName: string) => {
    setAdminError('');
    try {
      await api.deleteUser(userId);
      setConfirmDeleteUserId(null);
      onShowNotice(`Removed ${userName}’s account.`);
      onDataChanged();
      await Promise.all([loadAdminOverview(), loadProfiles()]);
    } catch (err: unknown) {
      setAdminError(err instanceof Error ? err.message : 'Unable to remove user.');
    }
  };

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profiles.filter((p) => {
      if (roleFilter !== 'all' && p.role !== roleFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.bio.toLowerCase().includes(q) ||
        p.petsPreview.some(
          (pet) => pet.name.toLowerCase().includes(q) || pet.species.toLowerCase().includes(q)
        )
      );
    });
  }, [profiles, searchQuery, roleFilter]);

  const filteredAdminUsers = useMemo(() => {
    if (!adminData) return [];
    const q = adminSearch.trim().toLowerCase();
    if (!q) return adminData.users;
    return adminData.users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [adminData, adminSearch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-800 dark:text-white">
            Community & Profiles
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Visit member profiles, explore companions, and manage your own public profile.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Community sections"
          className="inline-flex items-center gap-1 p-1 bg-[#EFF4F9] dark:bg-[#1E293B] rounded-lg self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === 'directory'}
            onClick={() => setSection('directory')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
              section === 'directory'
                ? 'bg-white dark:bg-[#162032] text-slate-800 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Users size={14} />
            All profiles
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'my-profile'}
            onClick={() => {
              setVisitedProfile(null);
              setSection('my-profile');
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
              section === 'my-profile'
                ? 'bg-white dark:bg-[#162032] text-slate-800 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <UserIcon size={14} />
            My profile
          </button>
          {isAdmin && (
            <button
              type="button"
              role="tab"
              aria-selected={section === 'admin'}
              onClick={() => {
                setVisitedProfile(null);
                setSection('admin');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                section === 'admin'
                  ? 'bg-white dark:bg-[#162032] text-slate-800 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <ShieldCheck size={14} />
              Admin panel
            </button>
          )}
        </div>
      </div>

      {section === 'directory' && (
        <>
          {loadingDetail ? (
            <div className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-8 space-y-4 animate-pulse">
              <div className="h-5 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-16 w-64 bg-slate-100 dark:bg-slate-800/70 rounded-xl" />
              <div className="h-24 w-full bg-slate-100 dark:bg-slate-800/70 rounded-xl" />
            </div>
          ) : visitedProfile ? (
            <div className="space-y-6 animate-settle">
              <button
                type="button"
                onClick={() => {
                  setVisitedProfile(null);
                  setDetailError('');
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 cursor-pointer"
              >
                <ArrowLeft size={16} />
                Back to all profiles
              </button>

              <section className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <InitialsAvatar name={visitedProfile.name} size="lg" />
                    <div>
                      <h2 className="font-display text-2xl font-semibold text-slate-800 dark:text-white">
                        {visitedProfile.name}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className={
                            visitedProfile.role === 'admin'
                              ? 'text-sky-700 dark:text-sky-400 font-medium'
                              : 'text-slate-600 dark:text-slate-300'
                          }
                        >
                          {visitedProfile.role === 'admin' ? 'Admin' : 'Member'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Joined {formatMonthYear(visitedProfile.createdAt)}</span>
                        {visitedProfile.location && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin size={12} />
                              {visitedProfile.location}
                            </span>
                          </>
                        )}
                        {!visitedProfile.isPublic && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 dark:text-amber-400 font-medium">
                              Private profile
                            </span>
                          </>
                        )}
                      </p>
                      {visitedProfile.bio ? (
                        <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 max-w-2xl leading-relaxed">
                          {visitedProfile.bio}
                        </p>
                      ) : (
                        <p className="mt-3 text-sm text-slate-400 dark:text-slate-500">
                          No bio added yet.
                        </p>
                      )}
                    </div>
                  </div>

                  {visitedProfile.id === currentUser.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setVisitedProfile(null);
                        setSection('my-profile');
                      }}
                      className="h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Edit my profile
                    </button>
                  )}
                </div>

                <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700/80">
                  <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
                    Companions ({visitedProfile.pets.length})
                  </h3>

                  {visitedProfile.pets.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                      {visitedProfile.name} hasn’t added any pets yet.
                    </p>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {visitedProfile.pets.map((pet) => (
                        <article
                          key={pet.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-[#F6F9FC] dark:bg-[#0F172A] p-4 flex items-start gap-3.5"
                        >
                          <PetAvatar
                            species={pet.species}
                            name={pet.name}
                            photoUrl={pet.photoUrl}
                            size="md"
                          />
                          <div className="min-w-0">
                            <h4 className="font-display text-base font-semibold text-slate-800 dark:text-white truncate">
                              {pet.name}
                            </h4>
                            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                              {pet.species} · {pet.breed}
                            </p>
                            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              {formatAge(pet.birthDate)} · {pet.weight} {pet.weightUnit}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {pet.activityLevel} activity · {pet.environment}
                            </p>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          ) : (
            <div className="space-y-5">
              {detailError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
                >
                  {detailError}
                </div>
              )}

              {profilesError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
                >
                  {profilesError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search members, location, or pets"
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-white dark:bg-[#162032] border border-slate-300 dark:border-slate-600 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-600 dark:focus:border-sky-500"
                  />
                </div>

                <div
                  className="inline-flex items-center gap-1 p-1 bg-[#EFF4F9] dark:bg-[#1E293B] rounded-lg self-start"
                  role="tablist"
                  aria-label="Filter by role"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'admin', label: 'Admins' },
                      { id: 'user', label: 'Users' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={roleFilter === tab.id}
                      onClick={() => setRoleFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        roleFilter === tab.id
                          ? 'bg-white dark:bg-[#162032] text-slate-800 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingProfiles ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {[1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-44 bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredProfiles.length === 0 ? (
                <div className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-10 text-center">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    No matching profiles found
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Try adjusting your search or role filter.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredProfiles.map((profile) => (
                    <article
                      key={profile.id}
                      className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 flex flex-col justify-between gap-4 hover:border-sky-400 dark:hover:border-sky-600 transition-colors"
                    >
                      <div>
                        <div className="flex items-start gap-3">
                          <InitialsAvatar name={profile.name} size="md" />
                          <div className="min-w-0 flex-1">
                            <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white truncate">
                              {profile.name}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
                              <span
                                className={
                                  profile.role === 'admin'
                                    ? 'text-sky-700 dark:text-sky-400 font-medium'
                                    : 'text-slate-600 dark:text-slate-300'
                                }
                              >
                                {profile.role === 'admin' ? 'Admin' : 'Member'}
                              </span>
                              {profile.location && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">{profile.location}</span>
                                </>
                              )}
                              {profile.id === currentUser.id && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-slate-500 dark:text-slate-400">You</span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        {profile.bio && (
                          <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                            {profile.bio}
                          </p>
                        )}

                        {profile.petsPreview.length > 0 && (
                          <div className="mt-4 flex items-center gap-2">
                            {profile.petsPreview.map((pet) => (
                              <PetAvatar
                                key={pet.id}
                                species={pet.species}
                                name={pet.name}
                                photoUrl={pet.photoUrl}
                                size="sm"
                              />
                            ))}
                            {profile.petCount > profile.petsPreview.length && (
                              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                +{profile.petCount - profile.petsPreview.length}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          {profile.petCount} {profile.petCount === 1 ? 'pet' : 'pets'} · Joined{' '}
                          {formatMonthYear(profile.createdAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleVisitProfile(profile.id)}
                          className="font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Visit profile
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {section === 'my-profile' && (
        <section className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 sm:p-8 max-w-2xl animate-settle">
          <div className="flex items-center gap-4 pb-6 border-b border-slate-200 dark:border-slate-700/80">
            <InitialsAvatar name={myName || currentUser.name} size="lg" />
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-800 dark:text-white">
                {currentUser.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2">
                <span
                  className={
                    currentUser.role === 'admin'
                      ? 'text-sky-700 dark:text-sky-400 font-medium'
                      : 'text-slate-600 dark:text-slate-300'
                  }
                >
                  {currentUser.role === 'admin' ? 'Admin' : 'User'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{currentUser.email}</span>
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveMyProfile} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
              >
                Display name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={myName}
                onChange={(e) => setMyName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-600 text-sm text-slate-800 dark:text-slate-100 focus:border-sky-600 dark:focus:border-sky-500"
              />
            </div>

            <div>
              <label
                htmlFor="profile-location"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
              >
                City or neighborhood (optional)
              </label>
              <input
                id="profile-location"
                type="text"
                maxLength={80}
                value={myLocation}
                onChange={(e) => setMyLocation(e.target.value)}
                placeholder="e.g. Chennai, Austin, London"
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-600 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-600 dark:focus:border-sky-500"
              />
            </div>

            <div>
              <label
                htmlFor="profile-bio"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
              >
                About you & your pets (optional)
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                maxLength={300}
                value={myBio}
                onChange={(e) => setMyBio(e.target.value)}
                placeholder="Share a short note visible to other Smart Pet Care members"
                className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-600 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-600 dark:focus:border-sky-500 resize-none"
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Your email, vet details, microchip ID, and health logs are never shown on your
                public profile.
              </p>
            </div>

            <label className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={myIsPublic}
                onChange={(e) => setMyIsPublic(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 accent-sky-600"
              />
              <span>
                Allow all signed-in users to visit my profile and view my companions
              </span>
            </label>

            {profileError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
              >
                {profileError}
              </div>
            )}

            <div className="pt-4 border-t border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => void handleVisitProfile(currentUser.id)}
                className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Preview public profile
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="h-10 px-5 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
              >
                {savingProfile ? 'Saving…' : 'Save profile'}
              </button>
            </div>
          </form>
        </section>
      )}

      {section === 'admin' && isAdmin && (
        <div className="space-y-6 animate-settle">
          {adminError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
            >
              {adminError}
            </div>
          )}

          {loadingAdmin && !adminData ? (
            <div className="h-48 bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 animate-pulse" />
          ) : adminData ? (
            <>
              <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total members', value: adminData.stats.totalUsers },
                  { label: 'Admins', value: adminData.stats.totalAdmins },
                  { label: 'Total pets', value: adminData.stats.totalPets },
                  { label: 'Care tasks', value: adminData.stats.totalTasks },
                  { label: 'Health logs', value: adminData.stats.totalLogs },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-white dark:bg-[#162032] rounded-xl border border-slate-200 dark:border-slate-700/80 p-4"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</div>
                    <div className="mt-1 font-display text-2xl font-semibold text-slate-800 dark:text-white tabular-nums">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </section>

              <section className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
                      Manage accounts
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Promote users to Admin, manage roles, or visit any member profile.
                    </p>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="text"
                      value={adminSearch}
                      onChange={(e) => setAdminSearch(e.target.value)}
                      placeholder="Filter by name or email"
                      className="w-full h-9 pl-8 pr-3 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-600 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700/80 bg-[#F6F9FC] dark:bg-[#0F172A] text-xs font-medium text-slate-500 dark:text-slate-400">
                        <th className="py-3 px-5">Member</th>
                        <th className="py-3 px-4">Role</th>
                        <th className="py-3 px-4">Profile</th>
                        <th className="py-3 px-4 text-right">Pets</th>
                        <th className="py-3 px-4 text-right">Tasks</th>
                        <th className="py-3 px-4">Joined</th>
                        <th className="py-3 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700/80">
                      {filteredAdminUsers.map((row) => (
                        <tr
                          key={row.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-3.5 px-5">
                            <div className="font-medium text-slate-800 dark:text-white">
                              {row.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {row.email}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`text-xs font-medium ${
                                row.role === 'admin'
                                  ? 'text-sky-700 dark:text-sky-400'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {row.role === 'admin' ? 'Admin' : 'User'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                            {row.isPublic ? 'Visible' : 'Private'}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.petCount}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.taskCount}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                            {formatMonthYear(row.createdAt)}
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleVisitProfile(row.id)}
                                className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 cursor-pointer"
                              >
                                Visit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleToggleRole(
                                    row.id,
                                    row.role === 'admin' ? 'user' : 'admin'
                                  )
                                }
                                className="text-xs text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                {row.role === 'admin' ? 'Make User' : 'Make Admin'}
                              </button>
                              {row.id !== currentUser.id &&
                                (confirmDeleteUserId === row.id ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteUser(row.id, row.name)}
                                    className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-2 py-1 rounded cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Remove ${row.name}`}
                                    onClick={() => setConfirmDeleteUserId(row.id)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
