import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  Clock,
  Droplets,
  HeartPulse,
  Pencil,
  Plus,
  Timer,
  Trash2,
  Utensils,
} from 'lucide-react';
import type {
  Language,
  RoutineCategory,
  RoutineItem,
  RoutineLog,
  TabId,
  UserSettings,
} from '../types';
import {getRoutineTitle, TRANSLATIONS} from '../i18n/translations';
import {
  formatDuration,
  formatTime12Hour,
  formatTimerClock,
  generateId,
  getCurrentMinutesOfDay,
  getTodayDateString,
  timeToMinutes,
} from '../utils/date';
import {BottomSheet} from './BottomSheet';
import {DateNavigator} from './DateNavigator';

interface TodayViewProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  lang: Language;
  settings: UserSettings;
  routineItems: RoutineItem[];
  routineLogs: RoutineLog[];
  waterTotalMl: number;
  mealsCount: number;
  studyMinutes: number;
  timerRunning: boolean;
  timerElapsedSeconds: number;
  onToggleRoutine: (routineId: string, completed: boolean) => Promise<void>;
  onSaveRoutineItem: (item: RoutineItem) => Promise<void>;
  onDeleteRoutineItem: (id: string) => Promise<void>;
  onQuickAddWater: (amountMl: number) => Promise<void>;
  onUpdateUserName: (name: string) => Promise<void>;
  onNavigate: (tab: TabId, action?: string) => void;
}

const CATEGORIES: RoutineCategory[] = ['morning', 'meal', 'study', 'health', 'evening'];

export const TodayView: React.FC<TodayViewProps> = ({
  selectedDate,
  onChangeDate,
  lang,
  settings,
  routineItems,
  routineLogs,
  waterTotalMl,
  mealsCount,
  studyMinutes,
  timerRunning,
  timerElapsedSeconds,
  onToggleRoutine,
  onSaveRoutineItem,
  onDeleteRoutineItem,
  onQuickAddWater,
  onUpdateUserName,
  onNavigate,
}) => {
  const t = TRANSLATIONS[lang];
  const [nowMinutes, setNowMinutes] = useState(getCurrentMinutesOfDay);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RoutineItem | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formTime, setFormTime] = useState('08:00');
  const [formCategory, setFormCategory] = useState<RoutineCategory>('study');
  const [waterFeedback, setWaterFeedback] = useState(false);
  const [nameSheetOpen, setNameSheetOpen] = useState(false);
  const [nameInput, setNameInput] = useState(settings.userName);

  useEffect(() => {
    const id = window.setInterval(() => setNowMinutes(getCurrentMinutesOfDay()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const completedMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const log of routineLogs) {
      map.set(log.routineId, log.completed);
    }
    return map;
  }, [routineLogs]);

  const completedCount = useMemo(
    () => routineItems.filter((item) => completedMap.get(item.id)).length,
    [routineItems, completedMap]
  );

  const isToday = selectedDate === getTodayDateString();

  const nextActivity = useMemo(() => {
    const pending = routineItems.filter((item) => !completedMap.get(item.id));
    if (pending.length === 0) return null;
    if (!isToday) return pending[0];

    const upcoming = pending.find((item) => timeToMinutes(item.time) >= nowMinutes - 15);
    return upcoming ?? pending[0];
  }, [routineItems, completedMap, isToday, nowMinutes]);

  const greetingBase = useMemo(() => {
    const hour = Math.floor(nowMinutes / 60);
    if (hour < 12) return t.today.greetingMorning;
    if (hour < 17) return t.today.greetingAfternoon;
    return t.today.greetingEvening;
  }, [t, nowMinutes]);

  const trimmedUserName = settings.userName.trim();

  const openNameSheet = () => {
    setNameInput(settings.userName);
    setNameSheetOpen(true);
  };

  const handleSaveUserName = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateUserName(nameInput.trim());
    setNameSheetOpen(false);
  };

  const getNextTimingText = (item: RoutineItem): string => {
    if (!isToday) return formatTime12Hour(item.time, lang);
    const diff = timeToMinutes(item.time) - nowMinutes;
    if (diff >= -10 && diff <= 5) return t.today.dueNow;
    if (diff > 5 && diff < 60) return t.today.inMinutes(diff);
    if (diff >= 60) {
      const h = Math.floor(diff / 60);
      const m = diff % 60;
      return t.today.inHoursMin(h, m);
    }
    return t.today.overdueBy(Math.abs(diff));
  };

  const openAddSheet = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormTime('08:00');
    setFormCategory('study');
    setSheetOpen(true);
  };

  const openEditSheet = (item: RoutineItem) => {
    setEditingItem(item);
    setFormTitle(getRoutineTitle(item, lang));
    setFormTime(item.time);
    setFormCategory(item.category);
    setSheetOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = formTitle.trim();
    if (!cleaned || !formTime) return;

    const item: RoutineItem = editingItem
      ? {
          ...editingItem,
          title: cleaned,
          time: formTime,
          category: formCategory,
          defaultKey:
            cleaned === getRoutineTitle(editingItem, lang) ? editingItem.defaultKey : undefined,
        }
      : {
          id: generateId('rt'),
          title: cleaned,
          time: formTime,
          category: formCategory,
          createdAt: Date.now(),
        };

    await onSaveRoutineItem(item);
    setSheetOpen(false);
  };

  const handleQuickWater = async () => {
    await onQuickAddWater(250);
    setWaterFeedback(true);
    window.setTimeout(() => setWaterFeedback(false), 1800);
  };

  const progressPct =
    routineItems.length > 0 ? Math.round((completedCount / routineItems.length) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Greeting with User Name & Date Switcher */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#0F261A]">
              {greetingBase}
              {trimmedUserName ? ',' : ''}
            </h1>
            {trimmedUserName ? (
              <span
                data-testid="greeting-user-name"
                className="font-display text-2xl font-bold tracking-tight text-[#15803D]"
              >
                {trimmedUserName}
              </span>
            ) : (
              <button
                type="button"
                onClick={openNameSheet}
                className="min-h-[36px] text-sm font-semibold text-[#15803D] underline-offset-2 hover:underline"
              >
                + {t.today.addUserName}
              </button>
            )}
          </div>
          {trimmedUserName && (
            <button
              type="button"
              onClick={openNameSheet}
              aria-label={t.today.editUserName}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#4A6356] transition-colors hover:bg-[#EEF5F0] hover:text-[#0F261A]"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
        </div>
        <DateNavigator selectedDate={selectedDate} onChangeDate={onChangeDate} lang={lang} />
      </div>

      {/* Live Study Timer Banner (only when actively running) */}
      {timerRunning && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#15803D]/25 bg-[#EAF6EE] px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <Timer className="h-5 w-5 shrink-0 text-[#15803D]" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#14532D]">
                {t.today.timerActiveBanner}
              </p>
              <p className="font-mono text-sm font-semibold tabular-nums text-[#15803D]">
                {formatTimerClock(timerElapsedSeconds)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('study')}
            className="min-h-[44px] shrink-0 rounded-xl bg-[#15803D] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap"
          >
            {t.today.openTimer}
          </button>
        </div>
      )}

      {/* Desktop 2-column top layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left / Focal Column: Next Activity + Quick Actions + Daily Summary */}
        <div className="space-y-5 lg:col-span-5">
          {/* Focal Anchor: Next Activity Card */}
          <section className="rounded-3xl bg-[#15803D] p-5 text-white shadow-sm">
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#DCFCE7]">
              <span>{t.today.nextActivity}</span>
              <span className="tabular-nums">
                {t.today.completedCount(completedCount, routineItems.length)} · {progressPct}%
              </span>
            </div>

            {nextActivity ? (
              <div className="mt-3 space-y-4">
                <div>
                  <p className="font-mono text-sm font-medium tabular-nums text-[#BBF7D0]">
                    {formatTime12Hour(nextActivity.time, lang)} · {getNextTimingText(nextActivity)}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
                    {getRoutineTitle(nextActivity, lang)}
                  </h2>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleRoutine(nextActivity.id, true)}
                    className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-sm font-bold text-[#14532D] transition-transform hover:bg-[#F0FDF4] active:scale-[0.98]"
                  >
                    <Check className="h-4 w-4 stroke-[2.5]" />
                    <span>{t.today.markDone}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditSheet(nextActivity)}
                    aria-label={t.common.edit}
                    className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white transition-colors hover:bg-white/25"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <h2 className="text-xl font-bold text-white">{t.today.allDoneTitle}</h2>
                <p className="mt-1 text-sm text-[#DCFCE7]">{t.today.allDoneSub}</p>
              </div>
            )}

            {/* Linear Progress Bar */}
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{width: `${progressPct}%`}}
              />
            </div>
          </section>

          {/* Today's 4 Real Metrics */}
          <section className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('nutrition')}
              className="flex flex-col items-start rounded-2xl border border-[#E2ECE6] bg-white p-4 text-left transition-colors hover:border-[#15803D]/40 active:scale-[0.99]"
            >
              <span className="text-xs font-medium text-[#4A6356]">{t.today.waterLabel}</span>
              <span className="mt-1 text-xl font-bold tabular-nums text-[#0F261A]">
                {waterTotalMl} ml
              </span>
              <span className="mt-0.5 text-xs tabular-nums text-[#5A7566]">
                / {settings.waterGoalMl} ml
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('study')}
              className="flex flex-col items-start rounded-2xl border border-[#E2ECE6] bg-white p-4 text-left transition-colors hover:border-[#15803D]/40 active:scale-[0.99]"
            >
              <span className="text-xs font-medium text-[#4A6356]">{t.today.studyLabel}</span>
              <span className="mt-1 text-xl font-bold tabular-nums text-[#0F261A]">
                {formatDuration(studyMinutes, lang)}
              </span>
              <span className="mt-0.5 text-xs tabular-nums text-[#5A7566]">
                / {settings.studyGoalHours} {t.today.hoursShort}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('nutrition')}
              className="flex flex-col items-start rounded-2xl border border-[#E2ECE6] bg-white p-4 text-left transition-colors hover:border-[#15803D]/40 active:scale-[0.99]"
            >
              <span className="text-xs font-medium text-[#4A6356]">{t.today.mealsLabel}</span>
              <span className="mt-1 text-xl font-bold tabular-nums text-[#0F261A]">
                {mealsCount}
              </span>
              <span className="mt-0.5 text-xs text-[#5A7566]">{t.nutrition.vegMealsSection}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="flex flex-col items-start rounded-2xl border border-[#E2ECE6] bg-white p-4 text-left transition-colors hover:border-[#15803D]/40 active:scale-[0.99]"
            >
              <span className="text-xs font-medium text-[#4A6356]">{t.today.routineLabel}</span>
              <span className="mt-1 text-xl font-bold tabular-nums text-[#0F261A]">
                {completedCount}/{routineItems.length}
              </span>
              <span className="mt-0.5 text-xs tabular-nums text-[#15803D]">{progressPct}%</span>
            </button>
          </section>

          {/* Quick Actions */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0F261A]">{t.today.quickActions}</h2>
              {waterFeedback && (
                <span className="text-xs font-semibold text-[#15803D]">
                  {t.today.waterAddedToast}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleQuickWater}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#CBE2D3] bg-[#EEF7F1] px-3 text-sm font-semibold text-[#14532D] transition-colors hover:bg-[#DCFCE7] active:scale-[0.98]"
              >
                <Droplets className="h-4 w-4 shrink-0 text-[#15803D]" />
                <span className="truncate">{t.today.addWater250}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('nutrition', 'add-meal')}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#E2ECE6] bg-white px-3 text-sm font-semibold text-[#0F261A] transition-colors hover:bg-[#F3F8F5] active:scale-[0.98]"
              >
                <Utensils className="h-4 w-4 shrink-0 text-[#15803D]" />
                <span className="truncate">{t.today.logMeal}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('study')}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#E2ECE6] bg-white px-3 text-sm font-semibold text-[#0F261A] transition-colors hover:bg-[#F3F8F5] active:scale-[0.98]"
              >
                <Timer className="h-4 w-4 shrink-0 text-[#15803D]" />
                <span className="truncate">{t.today.startStudy}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('health')}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#E2ECE6] bg-white px-3 text-sm font-semibold text-[#0F261A] transition-colors hover:bg-[#F3F8F5] active:scale-[0.98]"
              >
                <HeartPulse className="h-4 w-4 shrink-0 text-[#15803D]" />
                <span className="truncate">{t.today.healthCheck}</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right / Primary List Column: Editable Daily Schedule */}
        <section className="rounded-3xl border border-[#E2ECE6] bg-white lg:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-[#EDF3EF] px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-[#0F261A]">{t.today.routineTitle}</h2>
              <p className="text-xs tabular-nums text-[#5A7566]">
                {t.today.completedCount(completedCount, routineItems.length)}
              </p>
            </div>
            <button
              type="button"
              onClick={openAddSheet}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] active:scale-[0.98] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>{t.today.addRoutine}</span>
            </button>
          </div>

          {routineItems.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#5A7566]">
              {t.today.emptyRoutine}
            </div>
          ) : (
            <ul className="divide-y divide-[#EFF5F1]">
              {routineItems.map((item) => {
                const done = Boolean(completedMap.get(item.id));
                const isNext = nextActivity?.id === item.id;

                return (
                  <li
                    key={item.id}
                    className={`flex items-center gap-2 px-3 py-2 transition-colors ${
                      isNext ? 'bg-[#F3FAF5]' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleRoutine(item.id, !done)}
                      aria-pressed={done}
                      className="flex min-h-[52px] flex-1 items-center gap-3.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-[#F5FAF7]"
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${
                          done
                            ? 'border-[#15803D] bg-[#15803D] text-white'
                            : 'border-[#B6CFC0] bg-white text-transparent'
                        }`}
                      >
                        <Check className="h-4 w-4 stroke-[3]" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-sm font-semibold ${
                            done ? 'text-[#738F80] line-through' : 'text-[#0F261A]'
                          }`}
                        >
                          {getRoutineTitle(item, lang)}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5A7566]">
                          <Clock className="h-3 w-3 shrink-0" />
                          <span className="font-mono tabular-nums">
                            {formatTime12Hour(item.time, lang)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{t.categories[item.category]}</span>
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center">
                      <button
                        type="button"
                        onClick={() => openEditSheet(item)}
                        aria-label={`${t.common.edit} ${getRoutineTitle(item, lang)}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5A7566] transition-colors hover:bg-[#EEF5F0] hover:text-[#0F261A]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoutineItem(item.id)}
                        aria-label={`${t.common.delete} ${getRoutineTitle(item, lang)}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5A7566] transition-colors hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Add / Edit Routine Bottom Sheet */}
      <BottomSheet
        open={sheetOpen}
        title={editingItem ? t.today.editRoutine : t.today.newRoutine}
        onClose={() => setSheetOpen(false)}
      >
        <form onSubmit={handleSaveForm} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
              {t.today.taskName}
            </label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder={t.today.taskNamePlaceholder}
              className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 text-sm text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
                {t.common.time}
              </label>
              <input
                type="time"
                required
                value={formTime}
                onChange={(e) => setFormTime(e.target.value)}
                className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 font-mono text-sm text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
                {t.today.category}
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as RoutineCategory)}
                className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3 text-sm text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            {editingItem && (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteRoutineItem(editingItem.id);
                  setSheetOpen(false);
                }}
                className="min-h-[48px] rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
              >
                {t.common.delete}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="min-h-[48px] flex-1 rounded-xl border border-[#D4E3DA] bg-white text-sm font-semibold text-[#355243] hover:bg-[#F3F8F5]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[48px] flex-1 rounded-xl bg-[#15803D] text-sm font-semibold text-white hover:bg-[#166534]"
            >
              {editingItem ? t.common.update : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Edit User Name Bottom Sheet */}
      <BottomSheet
        open={nameSheetOpen}
        title={t.today.userNameTitle}
        onClose={() => setNameSheetOpen(false)}
      >
        <form onSubmit={handleSaveUserName} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
              {t.today.userNameTitle}
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={t.today.userNamePlaceholder}
              autoFocus
              className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 text-sm text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setNameSheetOpen(false)}
              className="min-h-[48px] flex-1 rounded-xl border border-[#D4E3DA] bg-white text-sm font-semibold text-[#355243] hover:bg-[#F3F8F5]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[48px] flex-1 rounded-xl bg-[#15803D] text-sm font-semibold text-white hover:bg-[#166534]"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
