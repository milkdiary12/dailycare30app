import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  Download,
  HeartPulse,
  Settings,
  Utensils,
  WifiOff,
} from 'lucide-react';
import {
  clearAllTrackingData,
  DEFAULT_SETTINGS,
  deleteHealthEntry,
  deleteMealEntry,
  deleteRoutineItem,
  deleteStudySession,
  deleteWaterEntry,
  getAllHealthEntries,
  getAllMealEntries,
  getAllRoutineLogs,
  getAllStudySessions,
  getAllWaterEntries,
  getRoutineTemplate,
  getSettings,
  initializeDatabase,
  resetRoutineToDefaults,
  saveHealthEntry,
  saveMealEntry,
  saveRoutineItem,
  saveSettings,
  saveStudySession,
  saveWaterEntry,
  toggleRoutineLog,
} from './db/database';
import type {
  HealthEntry,
  MealEntry,
  RoutineItem,
  RoutineLog,
  StudySession,
  TabId,
  UserSettings,
  WaterEntry,
} from './types';
import {TRANSLATIONS} from './i18n/translations';
import {generateId, getTodayDateString} from './utils/date';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {usePWAInstall} from './hooks/usePWAInstall';
import {useStudyTimer} from './hooks/useStudyTimer';
import {TodayView} from './components/TodayView';
import {NutritionView} from './components/NutritionView';
import {HealthView} from './components/HealthView';
import {StudyView} from './components/StudyView';
import {ReportsView} from './components/ReportsView';
import {SettingsView} from './components/SettingsView';

const NAV_ITEMS: Array<{id: TabId; icon: React.ComponentType<{className?: string}>}> = [
  {id: 'today', icon: CalendarCheck},
  {id: 'nutrition', icon: Utensils},
  {id: 'health', icon: HeartPulse},
  {id: 'study', icon: BookOpen},
  {id: 'reports', icon: BarChart3},
  {id: 'settings', icon: Settings},
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString);

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [routineItems, setRoutineItems] = useState<RoutineItem[]>([]);
  const [allRoutineLogs, setAllRoutineLogs] = useState<RoutineLog[]>([]);
  const [allWaterEntries, setAllWaterEntries] = useState<WaterEntry[]>([]);
  const [allMealEntries, setAllMealEntries] = useState<MealEntry[]>([]);
  const [allHealthEntries, setAllHealthEntries] = useState<HealthEntry[]>([]);
  const [allStudySessions, setAllStudySessions] = useState<StudySession[]>([]);

  const isOnline = useOnlineStatus();
  const {isInstallable, isInstalled, install} = usePWAInstall();

  const loadAllFromDB = useCallback(async () => {
    await initializeDatabase();
    const [
      loadedSettings,
      loadedRoutine,
      loadedLogs,
      loadedWater,
      loadedMeals,
      loadedHealth,
      loadedStudy,
    ] = await Promise.all([
      getSettings(),
      getRoutineTemplate(),
      getAllRoutineLogs(),
      getAllWaterEntries(),
      getAllMealEntries(),
      getAllHealthEntries(),
      getAllStudySessions(),
    ]);

    setSettings(loadedSettings);
    setRoutineItems(loadedRoutine);
    setAllRoutineLogs(loadedLogs);
    setAllWaterEntries(loadedWater);
    setAllMealEntries(loadedMeals);
    setAllHealthEntries(loadedHealth);
    setAllStudySessions(loadedStudy);
    setReady(true);
  }, []);

  useEffect(() => {
    loadAllFromDB();
  }, [loadAllFromDB]);

  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  const studyTimer = useStudyTimer(loadAllFromDB);

  const lang = settings.language;
  const t = TRANSLATIONS[lang];

  // Filtered per selected date
  const selectedRoutineLogs = useMemo(
    () => allRoutineLogs.filter((l) => l.date === selectedDate),
    [allRoutineLogs, selectedDate]
  );

  const selectedWaterEntries = useMemo(
    () =>
      allWaterEntries
        .filter((w) => w.date === selectedDate)
        .sort((a, b) => b.timestamp - a.timestamp),
    [allWaterEntries, selectedDate]
  );

  const selectedMealEntries = useMemo(
    () =>
      allMealEntries
        .filter((m) => m.date === selectedDate)
        .sort((a, b) => b.timestamp - a.timestamp),
    [allMealEntries, selectedDate]
  );

  const selectedHealthEntry = useMemo(
    () => allHealthEntries.find((h) => h.date === selectedDate),
    [allHealthEntries, selectedDate]
  );

  const selectedStudySessions = useMemo(
    () =>
      allStudySessions
        .filter((s) => s.date === selectedDate)
        .sort((a, b) => b.endedAt - a.endedAt),
    [allStudySessions, selectedDate]
  );

  const selectedWaterTotalMl = useMemo(
    () => selectedWaterEntries.reduce((sum, w) => sum + w.amountMl, 0),
    [selectedWaterEntries]
  );

  const selectedStudyMinutes = useMemo(
    () => selectedStudySessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    [selectedStudySessions]
  );

  // Handlers
  const handleToggleLanguage = async () => {
    const next: UserSettings = {...settings, language: lang === 'en' ? 'hi' : 'en'};
    setSettings(next);
    await saveSettings(next);
  };

  const handleSaveSettings = async (next: UserSettings) => {
    setSettings(next);
    await saveSettings(next);
  };

  const handleUpdateUserName = async (userName: string) => {
    const next: UserSettings = {...settings, userName};
    setSettings(next);
    await saveSettings(next);
  };

  const handleToggleRoutine = async (routineId: string, completed: boolean) => {
    const updated = await toggleRoutineLog(selectedDate, routineId, completed);
    setAllRoutineLogs((prev) => {
      const rest = prev.filter((l) => l.id !== updated.id);
      return [...rest, updated];
    });
  };

  const handleSaveRoutineItem = async (item: RoutineItem) => {
    await saveRoutineItem(item);
    const updated = await getRoutineTemplate();
    setRoutineItems(updated);
  };

  const handleDeleteRoutineItem = async (id: string) => {
    await deleteRoutineItem(id, selectedDate);
    setRoutineItems((prev) => prev.filter((item) => item.id !== id));
    setAllRoutineLogs((prev) => prev.filter((l) => l.id !== `${selectedDate}__${id}`));
  };

  const handleResetRoutine = async () => {
    const defaults = await resetRoutineToDefaults();
    setRoutineItems(defaults);
  };

  const handleQuickAddWater = async (amountMl: number) => {
    const entry: WaterEntry = {
      id: generateId('water'),
      date: selectedDate,
      amountMl,
      timestamp: Date.now(),
    };
    await saveWaterEntry(entry);
    setAllWaterEntries((prev) => [entry, ...prev]);
  };

  const handleSaveWater = async (entry: WaterEntry) => {
    await saveWaterEntry(entry);
    setAllWaterEntries((prev) => [entry, ...prev.filter((w) => w.id !== entry.id)]);
  };

  const handleDeleteWater = async (id: string) => {
    await deleteWaterEntry(id);
    setAllWaterEntries((prev) => prev.filter((w) => w.id !== id));
  };

  const handleSaveMeal = async (entry: MealEntry) => {
    await saveMealEntry(entry);
    setAllMealEntries((prev) => [entry, ...prev.filter((m) => m.id !== entry.id)]);
  };

  const handleDeleteMeal = async (id: string) => {
    await deleteMealEntry(id);
    setAllMealEntries((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSaveHealth = async (entry: HealthEntry) => {
    await saveHealthEntry(entry);
    setAllHealthEntries((prev) =>
      [entry, ...prev.filter((h) => h.date !== entry.date)].sort((a, b) =>
        b.date.localeCompare(a.date)
      )
    );
  };

  const handleDeleteHealth = async (date: string) => {
    await deleteHealthEntry(date);
    setAllHealthEntries((prev) => prev.filter((h) => h.date !== date));
  };

  const handleSaveStudySession = async (session: StudySession) => {
    await saveStudySession(session);
    setAllStudySessions((prev) => [session, ...prev.filter((s) => s.id !== session.id)]);
  };

  const handleDeleteStudySession = async (id: string) => {
    await deleteStudySession(id);
    setAllStudySessions((prev) => prev.filter((s) => s.id !== id));
  };

  const handleClearTrackingData = async () => {
    await clearAllTrackingData();
    await studyTimer.discard();
    await loadAllFromDB();
  };

  const handleNavigate = (tab: TabId, action?: string) => {
    setActiveTab(tab);
    setPendingAction(action ?? null);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F7FAF8] text-sm font-medium text-[#4A6356]">
        DailyCare 30
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#F7FAF8] text-[#0F261A]">
      {/* Mobile Compact Header (scrolls naturally so fixed bottom bar stays well within 15% mobile sticky budget) */}
      <header className="border-b border-[#E2ECE6] bg-white lg:hidden">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-4 px-4">
          <button
            type="button"
            onClick={() => handleNavigate('today')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <img
              src="/icon.svg"
              alt="DailyCare 30"
              className="h-7 w-7 rounded-lg"
            />
            <span className="font-display text-base font-extrabold tracking-tight text-[#0F261A]">
              {t.appName}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={install}
                aria-label={t.settings.installButton}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-[#EAF6EE] px-3 text-xs font-bold text-[#14532D] hover:bg-[#DCFCE7] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{lang === 'hi' ? 'इंस्टॉल' : 'Install'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleLanguage}
              className="min-h-[40px] rounded-xl border border-[#D4E3DA] bg-[#F7FAF8] px-3 text-xs font-bold text-[#14532D] transition-colors hover:bg-[#EAF6EE] whitespace-nowrap"
            >
              {lang === 'en' ? 'हिन्दी' : 'English'}
            </button>
          </div>
        </div>
      </header>

      {/* Desktop + Mobile Responsive Layout */}
      <div className="mx-auto flex min-h-dvh max-w-7xl">
        {/* Desktop Left Navigation Rail */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[#E2ECE6] lg:bg-white lg:p-5">
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => handleNavigate('today')}
              className="flex items-center gap-3 px-2 text-left"
            >
              <img src="/icon.svg" alt="DailyCare 30" className="h-9 w-9 rounded-xl" />
              <span className="font-display text-lg font-extrabold tracking-tight text-[#0F261A] whitespace-nowrap">
                {t.appName}
              </span>
            </button>

            <nav aria-label="Primary Navigation" className="space-y-1">
              {NAV_ITEMS.map(({id, icon: Icon}) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavigate(id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[46px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#15803D] text-white'
                        : 'text-[#355243] hover:bg-[#EEF5F0] hover:text-[#0F261A]'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{t.tabs[id]}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2.5 border-t border-[#EDF3EF] pt-4">
            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={install}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#EAF6EE] px-3 text-xs font-bold text-[#14532D] hover:bg-[#DCFCE7]"
              >
                <Download className="h-4 w-4" />
                <span>{t.settings.installButton}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleLanguage}
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#D4E3DA] bg-[#F7FAF8] text-xs font-bold text-[#14532D] hover:bg-[#EAF6EE]"
            >
              {lang === 'en' ? 'भाषा: हिन्दी में बदलें' : 'Switch to English'}
            </button>
          </div>
        </aside>

        {/* Main Content Canvas */}
        <main className="w-full flex-1 px-4 pt-4 pb-24 sm:px-6 lg:px-8 lg:py-7">
          <div className="mx-auto max-w-5xl">
            {/* Offline Banner (only rendered when actually offline) */}
            {!isOnline && (
              <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
                <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
                <span>{t.common.offlineBanner}</span>
              </div>
            )}

            {activeTab === 'today' && (
              <TodayView
                selectedDate={selectedDate}
                onChangeDate={setSelectedDate}
                lang={lang}
                settings={settings}
                routineItems={routineItems}
                routineLogs={selectedRoutineLogs}
                waterTotalMl={selectedWaterTotalMl}
                mealsCount={selectedMealEntries.length}
                studyMinutes={selectedStudyMinutes}
                timerRunning={studyTimer.timer.isRunning}
                timerElapsedSeconds={studyTimer.elapsedSeconds}
                onToggleRoutine={handleToggleRoutine}
                onSaveRoutineItem={handleSaveRoutineItem}
                onDeleteRoutineItem={handleDeleteRoutineItem}
                onQuickAddWater={handleQuickAddWater}
                onUpdateUserName={handleUpdateUserName}
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === 'nutrition' && (
              <NutritionView
                selectedDate={selectedDate}
                onChangeDate={setSelectedDate}
                lang={lang}
                settings={settings}
                waterEntries={selectedWaterEntries}
                mealEntries={selectedMealEntries}
                initialAction={pendingAction}
                onClearInitialAction={() => setPendingAction(null)}
                onSaveWater={handleSaveWater}
                onDeleteWater={handleDeleteWater}
                onSaveMeal={handleSaveMeal}
                onDeleteMeal={handleDeleteMeal}
              />
            )}

            {activeTab === 'health' && (
              <HealthView
                selectedDate={selectedDate}
                onChangeDate={setSelectedDate}
                lang={lang}
                currentEntry={selectedHealthEntry}
                allHealthEntries={allHealthEntries}
                onSaveHealth={handleSaveHealth}
                onDeleteHealth={handleDeleteHealth}
              />
            )}

            {activeTab === 'study' && (
              <StudyView
                selectedDate={selectedDate}
                onChangeDate={setSelectedDate}
                lang={lang}
                settings={settings}
                sessions={selectedStudySessions}
                timer={studyTimer.timer}
                elapsedSeconds={studyTimer.elapsedSeconds}
                onUpdateSubject={studyTimer.updateSubject}
                onStartTimer={() => studyTimer.start()}
                onPauseTimer={studyTimer.pause}
                onResumeTimer={studyTimer.resume}
                onDiscardTimer={studyTimer.discard}
                onFinishTimer={studyTimer.finishAndSave}
                onSaveSession={handleSaveStudySession}
                onDeleteSession={handleDeleteStudySession}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView
                lang={lang}
                settings={settings}
                routineItems={routineItems}
                routineLogs={allRoutineLogs}
                waterEntries={allWaterEntries}
                mealEntries={allMealEntries}
                healthEntries={allHealthEntries}
                studySessions={allStudySessions}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                lang={lang}
                settings={settings}
                storageSummary={{
                  routine: routineItems.length,
                  water: allWaterEntries.length,
                  meals: allMealEntries.length,
                  health: allHealthEntries.length,
                  study: allStudySessions.length,
                }}
                onSaveSettings={handleSaveSettings}
                onResetRoutine={handleResetRoutine}
                onClearTrackingData={handleClearTrackingData}
                onDataImported={loadAllFromDB}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Fixed 6-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Bottom Navigation"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#DFEAE3] bg-white/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-2xl grid-cols-6 items-center">
          {NAV_ITEMS.map(({id, icon: Icon}) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  active ? 'text-[#15803D]' : 'text-[#5A7566] hover:text-[#0F261A]'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className="max-w-full truncate text-[10px] font-semibold tracking-tight">
                  {t.tabs[id]}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
