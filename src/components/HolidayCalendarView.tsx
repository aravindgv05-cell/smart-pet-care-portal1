import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import type { CareCategory, CareTask, Holiday, Pet } from '../types.ts';
import {
  formatIsoDate,
  getHolidaysForYear,
  getTodayIso,
  getUpcomingHolidays,
} from '../lib/holidays.ts';
import {
  formatReadableDate,
  formatRelativeDays,
  formatShortDate,
  holidayKindLabel,
  holidayKindTextColor,
} from '../lib/petHelpers.ts';

interface HolidayCalendarViewProps {
  pets: Pet[];
  tasks: CareTask[];
  onCreateTask: (
    payload: Omit<CareTask, 'id' | 'userId' | 'completed' | 'completedAt' | 'createdAt'>
  ) => Promise<void>;
  onToggleTask: (task: CareTask) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onOpenAddPet: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CARE_CATEGORIES: CareCategory[] = [
  'Feeding',
  'Hydration',
  'Exercise',
  'Grooming',
  'Health & Vet',
  'Medication',
  'Enrichment',
  'Safety',
];

type CalendarFilter = 'all' | 'public' | 'pet' | 'tasks';

export function HolidayCalendarView({
  pets,
  tasks,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
  onOpenAddPet,
}: HolidayCalendarViewProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const todayDate = useMemo(() => new Date(), []);

  const [viewYear, setViewYear] = useState(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [filter, setFilter] = useState<CalendarFilter>('all');

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPetId, setNewPetId] = useState(pets[0]?.id ?? '');
  const [newCategory, setNewCategory] = useState<CareCategory>('Health & Vet');
  const [newTime, setNewTime] = useState('09:00');
  const [newFrequency, setNewFrequency] = useState<CareTask['frequency']>('Once');
  const [newNotes, setNewNotes] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [taskError, setTaskError] = useState('');

  const holidaysForYear = useMemo(() => getHolidaysForYear(viewYear), [viewYear]);
  const upcomingHolidays = useMemo(() => getUpcomingHolidays(todayIso, 6), [todayIso]);

  const holidaysByDate = useMemo(() => {
    const map = new Map<string, Holiday[]>();
    for (const h of holidaysForYear) {
      if (filter === 'tasks') continue;
      if (filter === 'public' && h.kind !== 'public') continue;
      if (filter === 'pet' && h.kind !== 'pet' && h.kind !== 'safety') continue;
      const list = map.get(h.date) ?? [];
      list.push(h);
      map.set(h.date, list);
    }
    return map;
  }, [holidaysForYear, filter]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, CareTask[]>();
    if (filter === 'public' || filter === 'pet') return map;
    for (const t of tasks) {
      const list = map.get(t.date) ?? [];
      list.push(t);
      map.set(t.date, list);
    }
    return map;
  }, [tasks, filter]);

  const birthdaysByMonthDay = useMemo(() => {
    const map = new Map<string, Pet[]>();
    if (filter === 'public' || filter === 'pet') return map;
    for (const p of pets) {
      if (!p.birthDate || p.birthDate.length !== 10) continue;
      const mmdd = p.birthDate.slice(5);
      const list = map.get(mmdd) ?? [];
      list.push(p);
      map.set(mmdd, list);
    }
    return map;
  }, [pets, filter]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];

    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const prev = new Date(viewYear, viewMonth - 1, d);
      cells.push({
        iso: formatIsoDate(prev.getFullYear(), prev.getMonth(), prev.getDate()),
        day: prev.getDate(),
        inMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: formatIsoDate(viewYear, viewMonth, d),
        day: d,
        inMonth: true,
      });
    }

    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      const next = new Date(viewYear, viewMonth + 1, d);
      cells.push({
        iso: formatIsoDate(next.getFullYear(), next.getMonth(), next.getDate()),
        day: next.getDate(),
        inMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const selectedDayHolidays = useMemo(() => {
    const [sy] = selectedDate.split('-').map(Number);
    return getHolidaysForYear(sy).filter((h) => h.date === selectedDate);
  }, [selectedDate]);

  const selectedDayTasks = useMemo(
    () => tasks.filter((t) => t.date === selectedDate),
    [tasks, selectedDate]
  );

  const selectedDayBirthdays = useMemo(
    () => pets.filter((p) => p.birthDate && p.birthDate.slice(5) === selectedDate.slice(5)),
    [pets, selectedDate]
  );

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(todayIso);
  };

  const handleSelectDate = (iso: string) => {
    setSelectedDate(iso);
    const [y, m] = iso.split('-').map(Number);
    if (y !== viewYear || m - 1 !== viewMonth) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
  };

  const handleCreateTask = async (e: FormEvent) => {
    e.preventDefault();
    setTaskError('');
    const targetPetId = newPetId || pets[0]?.id;
    if (!targetPetId) {
      setTaskError('Add a pet first before scheduling a care task.');
      return;
    }
    if (!newTitle.trim()) {
      setTaskError('Please enter a task title.');
      return;
    }
    setSavingTask(true);
    try {
      await onCreateTask({
        petId: targetPetId,
        title: newTitle.trim(),
        category: newCategory,
        date: selectedDate,
        time: newTime,
        frequency: newFrequency,
        notes: newNotes.trim(),
      });
      setNewTitle('');
      setNewNotes('');
      setShowAddForm(false);
    } catch (err: unknown) {
      setTaskError(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSavingTask(false);
    }
  };

  const petNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of pets) m.set(p.id, p.name);
    return m;
  }, [pets]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-xl font-semibold text-slate-800 dark:text-white tabular-nums min-w-[168px]">
                {monthLabel}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Previous month"
                  className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  onClick={goToday}
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Next month"
                  className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>

            <div
              className="inline-flex items-center gap-1 p-1 bg-[#EFF4F9] dark:bg-[#1E293B] rounded-lg overflow-x-auto max-w-full"
              role="tablist"
              aria-label="Calendar filter"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'public', label: 'Public holidays' },
                  { id: 'pet', label: 'Pet & safety' },
                  { id: 'tasks', label: 'My care' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === tab.id
                      ? 'bg-white dark:bg-[#162032] text-slate-800 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-700/80 bg-[#F6F9FC] dark:bg-[#0F172A]">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2.5 px-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-700/80">
            {calendarCells.map((cell) => {
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDate;
              const dayHolidays = holidaysByDate.get(cell.iso) ?? [];
              const dayTasks = tasksByDate.get(cell.iso) ?? [];
              const dayBdays = birthdaysByMonthDay.get(cell.iso.slice(5)) ?? [];
              const totalCount = dayHolidays.length + dayTasks.length + dayBdays.length;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => handleSelectDate(cell.iso)}
                  className={`min-h-[82px] sm:min-h-[98px] p-1.5 sm:p-2 text-left flex flex-col transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 dark:bg-sky-950/45 ring-1 ring-inset ring-sky-600 dark:ring-sky-500'
                      : cell.inMonth
                        ? 'bg-white dark:bg-[#162032] hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        : 'bg-[#F6F9FC]/75 dark:bg-[#0F172A]/60 text-slate-400 dark:text-slate-600 hover:bg-slate-100/70 dark:hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-xs tabular-nums font-medium ${
                        isToday
                          ? 'bg-sky-700 dark:bg-sky-600 text-white'
                          : cell.inMonth
                            ? 'text-slate-800 dark:text-slate-200'
                            : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {totalCount > 2 && (
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                        +{totalCount - 2}
                      </span>
                    )}
                  </div>

                  <div className="mt-1 space-y-0.5 w-full overflow-hidden">
                    {dayHolidays.slice(0, 2).map((h) => (
                      <div
                        key={h.id}
                        className={`text-[10px] sm:text-[11px] leading-tight truncate font-medium ${holidayKindTextColor(
                          h.kind
                        )}`}
                      >
                        {h.name}
                      </div>
                    ))}
                    {dayBdays.slice(0, 1).map((p) => (
                      <div
                        key={p.id}
                        className="text-[10px] sm:text-[11px] leading-tight truncate text-sky-700 dark:text-sky-400 font-medium"
                      >
                        {p.name}’s birthday
                      </div>
                    ))}
                    {dayTasks.slice(0, Math.max(0, 2 - dayHolidays.length)).map((t) => (
                      <div
                        key={t.id}
                        className={`text-[10px] sm:text-[11px] leading-tight truncate ${
                          t.completed
                            ? 'line-through text-slate-400 dark:text-slate-600'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {t.title}
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="px-5 py-3 bg-[#F6F9FC] dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">Public holiday</span>
            <span className="font-medium text-sky-700 dark:text-sky-400">
              Pet observance & birthday
            </span>
            <span className="font-medium text-amber-700 dark:text-amber-400">
              Seasonal safety alert
            </span>
            <span className="text-slate-500 dark:text-slate-500">
              Select any date to view advice or add care
            </span>
          </div>
        </section>

        <aside className="xl:col-span-4 space-y-5">
          <div className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700/80">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
                  {formatReadableDate(selectedDate)}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {selectedDate === todayIso ? 'Today' : selectedDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewPetId(newPetId || pets[0]?.id || '');
                  setShowAddForm((prev) => !prev);
                  setTaskError('');
                }}
                className="h-9 px-3 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-700 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus size={14} />
                Add task
              </button>
            </div>

            {showAddForm && (
              <form
                onSubmit={handleCreateTask}
                className="mt-4 p-4 rounded-xl bg-[#F6F9FC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700/80 space-y-3"
              >
                {pets.length === 0 ? (
                  <div className="text-sm text-slate-600 dark:text-slate-400">
                    <p>You don’t have any pets yet.</p>
                    <button
                      type="button"
                      onClick={onOpenAddPet}
                      className="mt-2 text-sky-700 dark:text-sky-400 font-medium underline cursor-pointer"
                    >
                      Add a pet profile first
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Task title
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="e.g. Flea prevention dose"
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162032] text-sm text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Pet
                        </label>
                        <select
                          value={newPetId || pets[0]?.id || ''}
                          onChange={(e) => setNewPetId(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162032] text-xs text-slate-800 dark:text-slate-100"
                        >
                          {pets.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Category
                        </label>
                        <select
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value as CareCategory)}
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162032] text-xs text-slate-800 dark:text-slate-100"
                        >
                          {CARE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Time
                        </label>
                        <input
                          type="time"
                          value={newTime}
                          onChange={(e) => setNewTime(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162032] text-xs text-slate-800 dark:text-slate-100 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Repeat
                        </label>
                        <select
                          value={newFrequency}
                          onChange={(e) =>
                            setNewFrequency(e.target.value as CareTask['frequency'])
                          }
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162032] text-xs text-slate-800 dark:text-slate-100"
                        >
                          {(
                            ['Once', 'Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly'] as const
                          ).map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Notes (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={500}
                        value={newNotes}
                        onChange={(e) => setNewNotes(e.target.value)}
                        placeholder="Dosage, location, or reminder details"
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162032] text-xs text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    {taskError && (
                      <p className="text-xs text-rose-700 dark:text-rose-400">{taskError}</p>
                    )}
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAddForm(false)}
                        className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingTask}
                        className="h-8 px-3.5 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 text-white text-xs font-medium cursor-pointer disabled:opacity-60"
                      >
                        {savingTask ? 'Saving…' : 'Save task'}
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}

            <div className="mt-4 space-y-4">
              {selectedDayHolidays.length > 0 && (
                <div className="space-y-3">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Holidays & safety guidance
                  </div>
                  {selectedDayHolidays.map((h) => (
                    <div
                      key={h.id}
                      className="pb-3 border-b border-slate-200 dark:border-slate-700/80 last:border-b-0 last:pb-0"
                    >
                      <div className="text-sm font-semibold text-slate-800 dark:text-white">
                        {h.name}
                      </div>
                      <div className={`text-xs mt-0.5 ${holidayKindTextColor(h.kind)}`}>
                        {holidayKindLabel(h.kind)} · {h.region}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {h.petSafetyTip}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {selectedDayBirthdays.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-700/80">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Pet birthdays
                  </div>
                  {selectedDayBirthdays.map((p) => (
                    <div
                      key={p.id}
                      className="text-sm text-sky-700 dark:text-sky-400 font-medium"
                    >
                      {p.name}’s birthday ({p.species})
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-700/80">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Scheduled care tasks ({selectedDayTasks.length})
                </div>
                {selectedDayTasks.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No care tasks scheduled for this date.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-700/80">
                    {selectedDayTasks.map((t) => (
                      <div key={t.id} className="py-2.5 flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => onToggleTask(t)}
                          aria-label={
                            t.completed ? 'Mark task incomplete' : 'Mark task complete'
                          }
                          className="mt-0.5 text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 shrink-0 cursor-pointer"
                        >
                          {t.completed ? <CheckSquare size={17} /> : <Square size={17} />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div
                            className={`text-sm font-medium ${
                              t.completed
                                ? 'line-through text-slate-400 dark:text-slate-600'
                                : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {t.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {petNameMap.get(t.petId) ?? 'Pet'} · {t.category}
                            {t.time ? ` · ${t.time}` : ''}
                            {t.frequency !== 'Once' ? ` · ${t.frequency}` : ''}
                          </div>
                          {t.notes && (
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                              {t.notes}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(t.id)}
                          aria-label={`Delete ${t.title}`}
                          className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedDayHolidays.length === 0 &&
                selectedDayTasks.length === 0 &&
                selectedDayBirthdays.length === 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                    No holidays on this day. Use “Add task” to schedule a checkup, refill, or
                    routine.
                  </p>
                )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5">
            <h3 className="font-display text-base font-semibold text-slate-800 dark:text-white pb-3 border-b border-slate-200 dark:border-slate-700/80">
              Upcoming holidays & safety dates
            </h3>
            <div className="divide-y divide-slate-200 dark:divide-slate-700/80">
              {upcomingHolidays.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => handleSelectDate(h.date)}
                  className="w-full py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors rounded-md px-1 -mx-1 cursor-pointer"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                      {h.name}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {formatRelativeDays(h.daysAway)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-x-2">
                    <span className="tabular-nums">{formatShortDate(h.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span className={holidayKindTextColor(h.kind)}>
                      {holidayKindLabel(h.kind)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
