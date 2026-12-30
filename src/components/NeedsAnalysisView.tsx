import { useState } from 'react';
import {
  Activity,
  CalendarPlus,
  Check,
  Home,
  RefreshCw,
  Scissors,
  ShieldAlert,
  Stethoscope,
  Utensils,
} from 'lucide-react';
import type { Pet, SuggestedTask } from '../types.ts';
import { PetAvatar } from './PetAvatar.tsx';
import { formatAge, formatReadableDate } from '../lib/petHelpers.ts';

interface NeedsAnalysisViewProps {
  pets: Pet[];
  selectedPetId: string;
  onSelectPet: (id: string) => void;
  onAnalyze: (petId: string) => Promise<void>;
  onAddSuggestedTask: (petId: string, task: SuggestedTask) => Promise<void>;
  onAddAllSuggestedTasks: (petId: string, tasks: SuggestedTask[]) => Promise<void>;
  onOpenAddPet: () => void;
  onEditPet: (pet: Pet) => void;
}

export function NeedsAnalysisView({
  pets,
  selectedPetId,
  onSelectPet,
  onAnalyze,
  onAddSuggestedTask,
  onAddAllSuggestedTasks,
  onOpenAddPet,
  onEditPet,
}: NeedsAnalysisViewProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [addedTitles, setAddedTitles] = useState<Record<string, boolean>>({});
  const [addingAll, setAddingAll] = useState(false);

  const activePet = pets.find((p) => p.id === selectedPetId) ?? pets[0];

  if (!activePet) {
    return (
      <div className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-slate-800 dark:text-white">
          Add a pet to analyze care needs
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          Once you add your pet’s species, breed, age, weight, and health notes, Smart Pet Care
          builds a tailored breakdown covering nutrition, exercise, preventive health, grooming, and
          holiday safety.
        </p>
        <button
          type="button"
          onClick={onOpenAddPet}
          className="mt-6 h-10 px-5 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-700 text-white text-sm font-medium transition-colors cursor-pointer"
        >
          Add your first pet
        </button>
      </div>
    );
  }

  const handleRunAnalysis = async () => {
    setAnalysisError('');
    setAnalyzing(true);
    setAddedTitles({});
    try {
      await onAnalyze(activePet.id);
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to complete pet needs analysis.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAddSingle = async (task: SuggestedTask) => {
    const key = `${activePet.id}:${task.title}`;
    await onAddSuggestedTask(activePet.id, task);
    setAddedTitles((prev) => ({ ...prev, [key]: true }));
  };

  const handleAddAll = async () => {
    if (!activePet.analysis) return;
    setAddingAll(true);
    try {
      const remaining = activePet.analysis.suggestedTasks.filter(
        (t) => !addedTitles[`${activePet.id}:${t.title}`]
      );
      if (remaining.length > 0) {
        await onAddAllSuggestedTasks(activePet.id, remaining);
        const next: Record<string, boolean> = { ...addedTitles };
        remaining.forEach((t) => {
          next[`${activePet.id}:${t.title}`] = true;
        });
        setAddedTitles(next);
      }
    } finally {
      setAddingAll(false);
    }
  };

  const analysis = activePet.analysis;

  return (
    <div className="space-y-6">
      {pets.length > 1 && (
        <div
          className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-700/80 pb-3"
          role="tablist"
          aria-label="Select pet"
        >
          {pets.map((pet) => (
            <button
              key={pet.id}
              type="button"
              role="tab"
              aria-selected={pet.id === activePet.id}
              onClick={() => {
                onSelectPet(pet.id);
                setAnalysisError('');
              }}
              className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                pet.id === activePet.id
                  ? 'bg-sky-700 dark:bg-sky-600 text-white'
                  : 'bg-white dark:bg-[#162032] border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {pet.name}
            </button>
          ))}
        </div>
      )}

      {/* Active Pet Profile Header */}
      <section className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <PetAvatar
              species={activePet.species}
              name={activePet.name}
              photoUrl={activePet.photoUrl}
              size="lg"
            />
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-semibold text-slate-800 dark:text-white">
                {activePet.name}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>{activePet.species}</span>
                <span aria-hidden="true">·</span>
                <span>{activePet.breed}</span>
                <span aria-hidden="true">·</span>
                <span>{formatAge(activePet.birthDate)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {activePet.weight} {activePet.weightUnit}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>Activity: {activePet.activityLevel}</span>
                <span aria-hidden="true">·</span>
                <span>{activePet.environment}</span>
                <span aria-hidden="true">·</span>
                <span>{activePet.neutered ? 'Spayed/Neutered' : 'Intact'}</span>
                {analysis?.lifeStage && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-700 dark:text-sky-400 font-medium">
                      {analysis.lifeStage}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onEditPet(activePet)}
              className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Edit profile
            </button>
            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={analyzing}
              className="h-10 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw size={15} className={analyzing ? 'animate-spin' : ''} />
              {analyzing
                ? 'Analyzing needs…'
                : analysis
                  ? 'Re-analyze needs'
                  : 'Analyze all pet needs'}
            </button>
          </div>
        </div>

        {(activePet.dietPreference || activePet.allergiesAndConditions) && (
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-700/80 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            {activePet.dietPreference && (
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Current diet
                </div>
                <p className="mt-0.5 text-slate-800 dark:text-slate-200">
                  {activePet.dietPreference}
                </p>
              </div>
            )}
            {activePet.allergiesAndConditions && (
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Allergies & conditions
                </div>
                <p className="mt-0.5 text-slate-800 dark:text-slate-200">
                  {activePet.allergiesAndConditions}
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {analysisError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
        >
          {analysisError}
        </div>
      )}

      {analyzing && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5" aria-live="polite">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-3 animate-pulse"
            >
              <div className="h-5 w-40 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-4 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-4 w-4/5 bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-4 w-3/5 bg-slate-100 dark:bg-slate-800/70 rounded" />
            </div>
          ))}
        </div>
      )}

      {!analyzing && !analysis && (
        <section className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-8 sm:p-10 text-center">
          <h3 className="font-display text-xl font-semibold text-slate-800 dark:text-white">
            Ready to analyze {activePet.name}’s full care needs
          </h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
            Run a personalized assessment tailored to {activePet.name}’s species, breed, age,
            weight, and living environment. You’ll get structured guidance across nutrition,
            exercise, preventive health, grooming, home comfort, holiday safety, and suggested
            calendar tasks.
          </p>
          <button
            type="button"
            onClick={handleRunAnalysis}
            className="mt-6 h-10 px-5 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-700 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Analyze {activePet.name}’s needs
          </button>
        </section>
      )}

      {!analyzing && analysis && (
        <div className="space-y-6 animate-settle">
          <section className="bg-sky-50 dark:bg-sky-950/40 rounded-2xl border border-sky-200/80 dark:border-sky-800/70 p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-sky-950 dark:text-sky-100">
                Care summary for {activePet.name}
              </h3>
              <span className="text-xs text-sky-800 dark:text-sky-300 tabular-nums">
                Updated {formatReadableDate(analysis.generatedAt.slice(0, 10))}
              </span>
            </div>
            <p className="mt-2 text-sm text-sky-900 dark:text-sky-200/90 leading-relaxed max-w-4xl">
              {analysis.overallSummary}
            </p>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <article className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Utensils size={18} className="text-sky-700 dark:text-sky-400 shrink-0" />
                <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
                  Nutrition & Hydration
                </h3>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2 border-t border-slate-200 dark:border-slate-700/80">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Daily calories</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 dark:text-white tabular-nums">
                    {analysis.nutrition.dailyCaloriesEstimate}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Water target</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 dark:text-white tabular-nums">
                    {analysis.nutrition.hydrationTarget}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Feeding schedule</dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                    {analysis.nutrition.feedingSchedule}
                  </dd>
                </div>
              </dl>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Key guidelines
                </div>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {analysis.nutrition.keyGuidelines.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-xs font-medium text-rose-700 dark:text-rose-400 mb-1.5">
                  Foods to avoid
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {analysis.nutrition.foodsToAvoid.join(' · ')}
                </p>
              </div>
            </article>

            <article className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Activity size={18} className="text-sky-700 dark:text-sky-400 shrink-0" />
                <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
                  Exercise & Enrichment
                </h3>
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700/80">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Daily activity target
                </div>
                <p className="mt-0.5 text-sm font-medium text-slate-800 dark:text-white tabular-nums">
                  {analysis.exerciseAndEnrichment.dailyActivityTarget}
                </p>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Recommended activities
                </div>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {analysis.exerciseAndEnrichment.recommendedActivities.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Mental stimulation
                </div>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {analysis.exerciseAndEnrichment.mentalStimulation.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </article>

            <article className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Stethoscope size={18} className="text-sky-700 dark:text-sky-400 shrink-0" />
                <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
                  Preventive Health & Vaccines
                </h3>
              </div>
              <dl className="space-y-3 text-sm pt-2 border-t border-slate-200 dark:border-slate-700/80">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">
                    Vet checkup cadence
                  </dt>
                  <dd className="mt-0.5 font-medium text-slate-800 dark:text-white">
                    {analysis.preventiveHealth.vetCheckupCadence}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">
                    Parasite prevention
                  </dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                    {analysis.preventiveHealth.parasitePrevention}
                  </dd>
                </div>
              </dl>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Core vaccines & screenings
                </div>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {analysis.preventiveHealth.coreVaccinesOrScreenings.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-xs font-medium text-amber-700 dark:text-amber-400 mb-1.5">
                  Warning signs to watch
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {analysis.preventiveHealth.warningSignsToWatch.join(' · ')}
                </p>
              </div>
            </article>

            <article className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Scissors size={18} className="text-sky-700 dark:text-sky-400 shrink-0" />
                <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
                  Grooming & Hygiene
                </h3>
              </div>
              <dl className="space-y-3 text-sm pt-2 border-t border-slate-200 dark:border-slate-700/80">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Coat & brushing</dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                    {analysis.groomingAndHygiene.brushingAndCoat}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Bathing cadence</dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                    {analysis.groomingAndHygiene.bathingCadence}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">
                    Nails & dental care
                  </dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                    {analysis.groomingAndHygiene.nailsAndDental}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">
                    Habitat / litter hygiene
                  </dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                    {analysis.groomingAndHygiene.habitatOrLitter}
                  </dd>
                </div>
              </dl>
            </article>

            <article className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Home size={18} className="text-sky-700 dark:text-sky-400 shrink-0" />
                <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
                  Environment & Comfort
                </h3>
              </div>
              <dl className="space-y-3 text-sm pt-2 border-t border-slate-200 dark:border-slate-700/80">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Ideal home setup</dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                    {analysis.environmentAndComfort.idealSetup}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">
                    Temperature guidance
                  </dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                    {analysis.environmentAndComfort.temperatureGuidance}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Sleep & rest</dt>
                  <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                    {analysis.environmentAndComfort.sleepAndRest}
                  </dd>
                </div>
              </dl>
            </article>

            <article className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <ShieldAlert size={18} className="text-amber-700 dark:text-amber-400 shrink-0" />
                <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
                  Holiday & Seasonal Safety
                </h3>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-700/80">
                {analysis.holidaySafety.summary}
              </p>
              <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                {analysis.holidaySafety.seasonalAlerts.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </article>
          </div>

          {analysis.suggestedTasks.length > 0 && (
            <section className="bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700/80">
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-800 dark:text-white">
                    Recommended care tasks
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                    Add these routines directly to your holiday & care calendar.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddAll}
                  disabled={addingAll}
                  className="h-9 px-4 rounded-lg border border-sky-600 dark:border-sky-500 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/60 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {addingAll ? 'Adding…' : 'Add all to calendar'}
                </button>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-700/80">
                {analysis.suggestedTasks.map((task, idx) => {
                  const key = `${activePet.id}:${task.title}`;
                  const isAdded = Boolean(addedTitles[key]);
                  return (
                    <div
                      key={idx}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {task.title}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
                          <span>{task.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{task.frequency}</span>
                          {task.recommendedTime && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{task.recommendedTime}</span>
                            </>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {task.notes}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isAdded}
                        onClick={() => handleAddSingle(task)}
                        className={`h-9 px-3.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          isAdded
                            ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800 cursor-default'
                            : 'bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {isAdded ? <Check size={14} /> : <CalendarPlus size={14} />}
                        {isAdded ? 'Added' : 'Add to calendar'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {analysis.disclaimer}
          </p>
        </div>
      )}
    </div>
  );
}
