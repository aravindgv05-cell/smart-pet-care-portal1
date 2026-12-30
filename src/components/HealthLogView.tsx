import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { HealthLog, Pet } from '../types.ts';
import { getTodayIso } from '../lib/holidays.ts';
import { formatReadableDate } from '../lib/petHelpers.ts';

interface HealthLogViewProps {
  pets: Pet[];
  logs: HealthLog[];
  onCreateLog: (payload: Omit<HealthLog, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  onDeleteLog: (id: string) => Promise<void>;
  onOpenAddPet: () => void;
}

const LOG_TYPES: HealthLog['type'][] = [
  'Weight',
  'Vet Visit',
  'Vaccine',
  'Symptom',
  'Medication',
  'Grooming',
  'Note',
];

export function HealthLogView({
  pets,
  logs,
  onCreateLog,
  onDeleteLog,
  onOpenAddPet,
}: HealthLogViewProps) {
  const [filterPetId, setFilterPetId] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);

  const [petId, setPetId] = useState(pets[0]?.id ?? '');
  const [date, setDate] = useState(getTodayIso());
  const [type, setType] = useState<HealthLog['type']>('Vet Visit');
  const [title, setTitle] = useState('');
  const [value, setValue] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const petMap = useMemo(() => {
    const m = new Map<string, Pet>();
    for (const p of pets) m.set(p.id, p);
    return m;
  }, [pets]);

  const filteredLogs = useMemo(
    () =>
      logs.filter((l) => {
        if (filterPetId !== 'all' && l.petId !== filterPetId) return false;
        if (filterType !== 'all' && l.type !== filterType) return false;
        return true;
      }),
    [logs, filterPetId, filterType]
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const targetPet = petId || pets[0]?.id;
    if (!targetPet) {
      setError('Please add a pet first.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a short entry title.');
      return;
    }
    setSaving(true);
    try {
      await onCreateLog({
        petId: targetPet,
        date,
        type,
        title: title.trim(),
        value: value.trim() || undefined,
        notes: notes.trim(),
      });
      setTitle('');
      setValue('');
      setNotes('');
      setShowForm(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save health log.');
    } finally {
      setSaving(false);
    }
  };

  if (pets.length === 0) {
    return (
      <div className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-slate-800 dark:text-white">
          No health records yet
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          Add your first pet profile to record vet visits, vaccines, weight checks, medications, and
          daily observations.
        </p>
        <button
          type="button"
          onClick={onOpenAddPet}
          className="mt-6 h-10 px-5 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-700 text-white text-sm font-medium cursor-pointer"
        >
          Add your first pet
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter logs by pet"
            value={filterPetId}
            onChange={(e) => setFilterPetId(e.target.value)}
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162032] text-sm text-slate-800 dark:text-slate-200"
          >
            <option value="all">All pets</option>
            {pets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter logs by type"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#162032] text-sm text-slate-800 dark:text-slate-200"
          >
            <option value="all">All entry types</option>
            {LOG_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setPetId(petId || pets[0]?.id || '');
            setShowForm((prev) => !prev);
            setError('');
          }}
          className="h-9 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-700 text-white text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus size={15} />
          Log health entry
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 space-y-4 animate-settle"
        >
          <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
            New health entry
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Pet
              </label>
              <select
                value={petId || pets[0]?.id || ''}
                onChange={(e) => setPetId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-sm text-slate-800 dark:text-slate-100"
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
                Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as HealthLog['type'])}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-sm text-slate-800 dark:text-slate-100"
              >
                {LOG_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-sm text-slate-800 dark:text-slate-100 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Reading / Value (optional)
              </label>
              <input
                type="text"
                maxLength={60}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="e.g. 14.2 kg or 25 mg"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-sm text-slate-800 dark:text-slate-100 tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Title
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Annual rabies booster"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-sm text-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Notes (optional)
              </label>
              <input
                type="text"
                maxLength={600}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Vet recommendations or observations"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-sm text-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          {error && <p className="text-sm text-rose-700 dark:text-rose-400">{error}</p>}

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-700/80">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save entry'}
            </button>
          </div>
        </form>
      )}

      <section className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No matching health entries
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Click “Log health entry” to track vaccinations, weight measurements, vet visits, or
              symptoms.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700/80 bg-[#F6F9FC] dark:bg-[#0F172A] text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Pet</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Entry</th>
                  <th className="py-3 px-4 text-right">Value</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700/80">
                {filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-3.5 px-5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatReadableDate(log.date)}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800 dark:text-white whitespace-nowrap">
                      {petMap.get(log.petId)?.name ?? 'Pet'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {log.type}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800 dark:text-slate-100">
                        {log.title}
                      </div>
                      {log.notes && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-md">
                          {log.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {log.value ?? '—'}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDeleteLog(log.id)}
                        aria-label={`Delete ${log.title}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
