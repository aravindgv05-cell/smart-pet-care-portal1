import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckSquare,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import type { CareTask, HealthLog, Pet } from '../types.ts';
import { PetAvatar } from './PetAvatar.tsx';
import { getTodayIso, getUpcomingHolidays } from '../lib/holidays.ts';
import {
  EMPTY_PORTAL_IMAGE,
  formatAge,
  formatRelativeDays,
  formatShortDate,
  holidayKindLabel,
  holidayKindTextColor,
} from '../lib/petHelpers.ts';

interface OverviewViewProps {
  userName: string;
  pets: Pet[];
  tasks: CareTask[];
  logs: HealthLog[];
  onOpenAddPet: () => void;
  onEditPet: (pet: Pet) => void;
  onDeletePet: (petId: string) => Promise<void>;
  onSelectPetForAnalysis: (petId: string) => void;
  onToggleTask: (task: CareTask) => Promise<void>;
  onNavigateTab: (tab: 'overview' | 'needs' | 'calendar' | 'health') => void;
}

export function OverviewView({
  userName,
  pets,
  tasks,
  logs,
  onOpenAddPet,
  onEditPet,
  onDeletePet,
  onSelectPetForAnalysis,
  onToggleTask,
  onNavigateTab,
}: OverviewViewProps) {
  const [emptyImgError, setEmptyImgError] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const todayIso = useMemo(() => getTodayIso(), []);
  const upcomingHolidays = useMemo(() => getUpcomingHolidays(todayIso, 4), [todayIso]);

  const upcomingTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.completed && t.date >= todayIso)
        .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
        .slice(0, 6),
    [tasks, todayIso]
  );

  const openTaskCount = useMemo(() => tasks.filter((t) => !t.completed).length, [tasks]);
  const analyzedCount = useMemo(() => pets.filter((p) => Boolean(p.analysis)).length, [pets]);
  const firstName = userName.split(' ')[0] || userName;

  const petMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of pets) m.set(p.id, p.name);
    return m;
  }, [pets]);

  const todayDisplay = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
    []
  );

  return (
    <div className="space-y-8">
      {/* Greeting header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {todayDisplay}
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-800 dark:text-white">
            Good to see you, {firstName}
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenAddPet}
          className="h-10 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-700 text-white text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <Plus size={16} />
          Add pet
        </button>
      </div>

      {/* First-run Empty State */}
      {pets.length === 0 ? (
        <section className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-800 dark:text-white text-balance leading-snug">
              Start by adding your first companion
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Your household portal starts completely clean with no sample users or pets. Add your
              dog, cat, rabbit, bird, or companion to unlock a complete needs analysis, health
              journal, and holiday safety reminders tailored to them.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenAddPet}
                className="h-10 px-5 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-700 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Add your first pet
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('calendar')}
                className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                Explore holiday calendar
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-[340px] bg-slate-100 dark:bg-slate-800">
            {!emptyImgError ? (
              <img
                src={EMPTY_PORTAL_IMAGE}
                alt="Minimalist pet care essentials arranged on pale stone surface"
                referrerPolicy="no-referrer"
                onError={() => setEmptyImgError(true)}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-sky-50 to-sky-100 dark:from-slate-800 dark:to-sky-950 flex items-center justify-center">
                <CalendarDays size={40} className="text-sky-600/50 dark:text-sky-400/50" />
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* Summary metrics row */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#162032] rounded-xl border border-slate-200 dark:border-slate-700/80 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Registered pets</div>
              <div className="mt-1.5 font-display text-2xl font-semibold text-slate-800 dark:text-white tabular-nums">
                {pets.length}
              </div>
            </div>
            <div className="bg-white dark:bg-[#162032] rounded-xl border border-slate-200 dark:border-slate-700/80 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Care plans analyzed</div>
              <div className="mt-1.5 font-display text-2xl font-semibold text-slate-800 dark:text-white tabular-nums">
                {analyzedCount} / {pets.length}
              </div>
            </div>
            <div className="bg-white dark:bg-[#162032] rounded-xl border border-slate-200 dark:border-slate-700/80 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Open care tasks</div>
              <div className="mt-1.5 font-display text-2xl font-semibold text-slate-800 dark:text-white tabular-nums">
                {openTaskCount}
              </div>
            </div>
            <div className="bg-white dark:bg-[#162032] rounded-xl border border-slate-200 dark:border-slate-700/80 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Health records</div>
              <div className="mt-1.5 font-display text-2xl font-semibold text-slate-800 dark:text-white tabular-nums">
                {logs.length}
              </div>
            </div>
          </section>

          {/* Pets directory */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-slate-800 dark:text-white">
                Your pets
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('needs')}
                className="text-sm font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 flex items-center gap-1 cursor-pointer"
              >
                Needs analysis <ArrowRight size={14} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {pets.map((pet) => (
                <article
                  key={pet.id}
                  className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <PetAvatar
                          species={pet.species}
                          name={pet.name}
                          photoUrl={pet.photoUrl}
                          size="md"
                        />
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white truncate">
                            {pet.name}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {pet.species} · {pet.breed}
                          </p>
                        </div>
                      </div>
                    </div>

                    <dl className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700/80 grid grid-cols-2 gap-y-2 text-xs">
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">Age</dt>
                        <dd className="text-slate-800 dark:text-slate-100 font-medium mt-0.5">
                          {formatAge(pet.birthDate)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">Weight</dt>
                        <dd className="text-slate-800 dark:text-slate-100 font-medium tabular-nums mt-0.5">
                          {pet.weight} {pet.weightUnit}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">Activity</dt>
                        <dd className="text-slate-800 dark:text-slate-200 mt-0.5">
                          {pet.activityLevel}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">Needs plan</dt>
                        <dd
                          className={`mt-0.5 font-medium ${
                            pet.analysis
                              ? 'text-sky-700 dark:text-sky-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {pet.analysis ? 'Analyzed' : 'Not yet run'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectPetForAnalysis(pet.id)}
                      className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 transition-colors cursor-pointer"
                    >
                      {pet.analysis ? 'View care plan' : 'Analyze needs'}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditPet(pet)}
                        className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Edit
                      </button>
                      {confirmDeleteId === pet.id ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeletePet(pet.id);
                            setConfirmDeleteId(null);
                          }}
                          className="text-xs font-medium text-rose-700 dark:text-rose-300 hover:text-rose-900 px-2 py-1 rounded bg-rose-50 dark:bg-rose-950/60 cursor-pointer"
                        >
                          Confirm remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(pet.id)}
                          aria-label={`Remove ${pet.name}`}
                          className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Lower Split: Upcoming Tasks & Upcoming Holidays */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700/80">
            <h2 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
              Upcoming care tasks
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('calendar')}
              className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 cursor-pointer"
            >
              Open calendar
            </button>
          </div>
          {upcomingTasks.length === 0 ? (
            <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
              No upcoming tasks scheduled yet. Add routines directly in the Calendar or generate
              recommendations from Needs Analysis.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-700/80">
              {upcomingTasks.map((t) => (
                <div key={t.id} className="py-3 flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleTask(t)}
                    aria-label="Toggle task complete"
                    className="mt-0.5 text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 cursor-pointer shrink-0"
                  >
                    {t.completed ? <CheckSquare size={17} /> : <Square size={17} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                      {t.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {petMap.get(t.petId) ?? 'Pet'} · {t.category}
                      {t.frequency !== 'Once' ? ` · ${t.frequency}` : ''}
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                    {formatShortDate(t.date)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700/80">
            <h2 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
              Next holidays & safety alerts
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('calendar')}
              className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 cursor-pointer"
            >
              Full year view
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-700/80">
            {upcomingHolidays.map((h) => (
              <div key={h.id} className="py-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    {h.name}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {formatShortDate(h.date)} · {formatRelativeDays(h.daysAway)}
                  </span>
                </div>
                <div className={`text-xs mt-0.5 ${holidayKindTextColor(h.kind)}`}>
                  {holidayKindLabel(h.kind)}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {h.petSafetyTip}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
