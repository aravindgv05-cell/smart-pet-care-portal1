import { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  ClipboardList,
  HeartPulse,
  LayoutDashboard,
  Moon,
  Sun,
  Users,
} from 'lucide-react';
import { api } from './lib/api.ts';
import { getTodayIso } from './lib/holidays.ts';
import { useTheme } from './lib/theme.ts';
import type { CareTask, HealthLog, Pet, SuggestedTask, UserProfile } from './types.ts';
import { LoginView } from './components/LoginView.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { NeedsAnalysisView } from './components/NeedsAnalysisView.tsx';
import { HolidayCalendarView } from './components/HolidayCalendarView.tsx';
import { HealthLogView } from './components/HealthLogView.tsx';
import { CommunityView } from './components/CommunityView.tsx';
import { PetFormModal, type PetPhotoAction } from './components/PetFormModal.tsx';

type ActiveTab = 'overview' | 'needs' | 'calendar' | 'health' | 'community';

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'needs', label: 'Needs Analysis' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'health', label: 'Health Log' },
  { id: 'community', label: 'Community' },
];

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [pets, setPets] = useState<Pet[]>([]);
  const [tasks, setTasks] = useState<CareTask[]>([]);
  const [logs, setLogs] = useState<HealthLog[]>([]);
  const [selectedPetId, setSelectedPetId] = useState<string>('');
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Modal state
  const [showPetModal, setShowPetModal] = useState(false);
  const [editingPet, setEditingPet] = useState<Pet | null>(null);

  // Brief inline feedback toast
  const [notice, setNotice] = useState<string>('');

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? '' : prev));
    }, 3200);
  }, []);

  const fetchAllData = useCallback(async () => {
    setLoadingData(true);
    setLoadError('');
    try {
      const [petList, taskList, logList] = await Promise.all([
        api.listPets(),
        api.listTasks(),
        api.listLogs(),
      ]);
      setPets(petList);
      setTasks(taskList);
      setLogs(logList);
      setSelectedPetId((prev) =>
        petList.some((p) => p.id === prev) ? prev : (petList[0]?.id ?? '')
      );
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load your records.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void fetchAllData();
    }
  }, [user, fetchAllData]);

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setPets([]);
    setTasks([]);
    setLogs([]);
    setSelectedPetId('');
    setActiveTab('overview');
  };

  const handleSavePet = async (
    payload: Omit<Pet, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'analysis' | 'photoUrl'>,
    photoAction: PetPhotoAction
  ) => {
    if (editingPet) {
      let updated = await api.updatePet(editingPet.id, payload);
      if (photoAction.imageDataUrl) {
        updated = await api.uploadPetPhoto(updated.id, photoAction.imageDataUrl);
      } else if (photoAction.removePhoto && editingPet.photoUrl) {
        updated = await api.removePetPhoto(updated.id);
      }
      setPets((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      showNotice(`Updated ${updated.name}’s profile.`);
    } else {
      let created = await api.createPet(payload);
      if (photoAction.imageDataUrl) {
        created = await api.uploadPetPhoto(created.id, photoAction.imageDataUrl);
      }
      setPets((prev) => [...prev, created]);
      setSelectedPetId(created.id);
      showNotice(`Added ${created.name} to your portal.`);
    }
    setEditingPet(null);
  };

  const handleDeletePet = async (petId: string) => {
    const target = pets.find((p) => p.id === petId);
    await api.deletePet(petId);
    setPets((prev) => {
      const next = prev.filter((p) => p.id !== petId);
      setSelectedPetId((curr) => (curr === petId ? (next[0]?.id ?? '') : curr));
      return next;
    });
    setTasks((prev) => prev.filter((t) => t.petId !== petId));
    setLogs((prev) => prev.filter((l) => l.petId !== petId));
    if (target) showNotice(`Removed ${target.name}.`);
  };

  const handleAnalyzePet = async (petId: string) => {
    const { pet } = await api.analyzePet(petId);
    setPets((prev) => prev.map((p) => (p.id === pet.id ? pet : p)));
    showNotice(`Completed needs analysis for ${pet.name}.`);
  };

  const handleCreateTask = async (
    payload: Omit<CareTask, 'id' | 'userId' | 'completed' | 'completedAt' | 'createdAt'>
  ) => {
    const created = await api.createTask(payload);
    setTasks((prev) =>
      [...prev, created].sort(
        (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
      )
    );
    showNotice(`Scheduled “${created.title}”.`);
  };

  const handleAddSuggestedTask = async (petId: string, suggested: SuggestedTask) => {
    const safeTime = /^\d{2}:\d{2}$/.test(suggested.recommendedTime)
      ? suggested.recommendedTime
      : '09:00';
    await handleCreateTask({
      petId,
      title: suggested.title,
      category: suggested.category,
      date: getTodayIso(),
      time: safeTime,
      frequency: suggested.frequency,
      notes: suggested.notes,
    });
  };

  const handleAddAllSuggestedTasks = async (petId: string, list: SuggestedTask[]) => {
    const today = getTodayIso();
    const createdList: CareTask[] = [];
    for (const s of list) {
      const safeTime = /^\d{2}:\d{2}$/.test(s.recommendedTime) ? s.recommendedTime : '09:00';
      const created = await api.createTask({
        petId,
        title: s.title,
        category: s.category,
        date: today,
        time: safeTime,
        frequency: s.frequency,
        notes: s.notes,
      });
      createdList.push(created);
    }
    setTasks((prev) =>
      [...prev, ...createdList].sort(
        (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
      )
    );
    showNotice(`Added ${createdList.length} care tasks to your calendar.`);
  };

  const handleToggleTask = async (task: CareTask) => {
    const updated = await api.updateTask(task.id, { completed: !task.completed });
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleDeleteTask = async (taskId: string) => {
    await api.deleteTask(taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const handleCreateLog = async (payload: Omit<HealthLog, 'id' | 'userId' | 'createdAt'>) => {
    const created = await api.createLog(payload);
    setLogs((prev) =>
      [created, ...prev].sort(
        (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
      )
    );
    showNotice(`Saved health entry “${created.title}”.`);
  };

  const handleDeleteLog = async (id: string) => {
    await api.deleteLog(id);
    setLogs((prev) => prev.filter((l) => l.id !== id));
  };

  if (!user) {
    return (
      <LoginView
        onAuthenticated={(authedUser) => setUser(authedUser)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F9FC] dark:bg-[#0F172A] text-slate-800 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Top Bar Contract: [Brand wordmark] — [5 single-line nav links] — [Actions] */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#162032]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-700/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="font-display text-xl font-bold tracking-tight text-slate-800 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Smart Pet Care
          </button>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-sky-800 dark:text-white border-sky-600 dark:border-sky-400'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-12">
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 px-4 py-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sm text-sky-900 dark:text-sky-200 animate-settle"
          >
            {notice}
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="mb-5 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200 flex items-center justify-between gap-4"
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => void fetchAllData()}
              className="text-xs font-medium underline shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {loadingData ? (
          <div className="space-y-5" aria-busy="true">
            <div className="h-10 w-64 bg-slate-200 dark:bg-slate-800 rounded-lg animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-44 bg-white dark:bg-[#162032] rounded-2xl border border-slate-200 dark:border-slate-700/80 animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : activeTab === 'overview' ? (
          <OverviewView
            userName={user.name}
            pets={pets}
            tasks={tasks}
            logs={logs}
            onOpenAddPet={() => {
              setEditingPet(null);
              setShowPetModal(true);
            }}
            onEditPet={(pet) => {
              setEditingPet(pet);
              setShowPetModal(true);
            }}
            onDeletePet={handleDeletePet}
            onSelectPetForAnalysis={(petId) => {
              setSelectedPetId(petId);
              setActiveTab('needs');
            }}
            onToggleTask={handleToggleTask}
            onNavigateTab={setActiveTab}
          />
        ) : activeTab === 'needs' ? (
          <NeedsAnalysisView
            pets={pets}
            selectedPetId={selectedPetId}
            onSelectPet={setSelectedPetId}
            onAnalyze={handleAnalyzePet}
            onAddSuggestedTask={handleAddSuggestedTask}
            onAddAllSuggestedTasks={handleAddAllSuggestedTasks}
            onOpenAddPet={() => {
              setEditingPet(null);
              setShowPetModal(true);
            }}
            onEditPet={(pet) => {
              setEditingPet(pet);
              setShowPetModal(true);
            }}
          />
        ) : activeTab === 'calendar' ? (
          <HolidayCalendarView
            pets={pets}
            tasks={tasks}
            onCreateTask={handleCreateTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onOpenAddPet={() => {
              setEditingPet(null);
              setShowPetModal(true);
            }}
          />
        ) : activeTab === 'health' ? (
          <HealthLogView
            pets={pets}
            logs={logs}
            onCreateLog={handleCreateLog}
            onDeleteLog={handleDeleteLog}
            onOpenAddPet={() => {
              setEditingPet(null);
              setShowPetModal(true);
            }}
          />
        ) : (
          <CommunityView
            currentUser={user}
            onUserUpdated={setUser}
            onDataChanged={() => void fetchAllData()}
            onShowNotice={showNotice}
          />
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#162032]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Smart Pet Care Portal</span>
          <span>
            Signed in as {user.email} · {user.role === 'admin' ? 'Admin' : 'User'}
          </span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-[#162032]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-700/80 grid grid-cols-5 items-center"
      >
        {(
          [
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'needs', label: 'Needs', icon: HeartPulse },
            { id: 'calendar', label: 'Calendar', icon: CalendarDays },
            { id: 'health', label: 'Health', icon: ClipboardList },
            { id: 'community', label: 'Profiles', icon: Users },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'text-sky-700 dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon size={20} strokeWidth={active ? 2.2 : 1.7} />
              <span className="text-[11px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Add / Edit Pet Modal */}
      {showPetModal && (
        <PetFormModal
          initialPet={editingPet}
          onClose={() => {
            setShowPetModal(false);
            setEditingPet(null);
          }}
          onSave={handleSavePet}
        />
      )}
    </div>
  );
}
