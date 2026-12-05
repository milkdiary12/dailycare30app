import React, {useMemo, useState} from 'react';
import {BookOpen, Pause, Pencil, Play, Plus, RotateCcw, Square, Trash2} from 'lucide-react';
import type {ActiveTimerState, Language, StudySession, UserSettings} from '../types';
import {TRANSLATIONS} from '../i18n/translations';
import {
  formatDuration,
  formatTimerClock,
  formatTimestampTime,
  generateId,
} from '../utils/date';
import {BottomSheet} from './BottomSheet';
import {DateNavigator} from './DateNavigator';

interface StudyViewProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  lang: Language;
  settings: UserSettings;
  sessions: StudySession[];
  timer: ActiveTimerState;
  elapsedSeconds: number;
  onUpdateSubject: (subject: string) => Promise<void>;
  onStartTimer: () => Promise<void>;
  onPauseTimer: () => Promise<void>;
  onResumeTimer: () => Promise<void>;
  onDiscardTimer: () => Promise<void>;
  onFinishTimer: (fallbackSubject: string, targetDate: string) => Promise<StudySession | null>;
  onSaveSession: (session: StudySession) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
}

export const StudyView: React.FC<StudyViewProps> = ({
  selectedDate,
  onChangeDate,
  lang,
  settings,
  sessions,
  timer,
  elapsedSeconds,
  onUpdateSubject,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onDiscardTimer,
  onFinishTimer,
  onSaveSession,
  onDeleteSession,
}) => {
  const t = TRANSLATIONS[lang];
  const [timerNotice, setTimerNotice] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [formSubject, setFormSubject] = useState('');
  const [formHours, setFormHours] = useState('1');
  const [formMinutes, setFormMinutes] = useState('0');
  const [formNotes, setFormNotes] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  const totalMinutesToday = useMemo(
    () => sessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    [sessions]
  );

  const goalMinutes = Math.max(1, settings.studyGoalHours * 60);
  const progressPct = Math.round((totalMinutesToday / goalMinutes) * 100);

  const handleFinish = async () => {
    const saved = await onFinishTimer(t.study.generalStudy, selectedDate);
    if (!saved) {
      setTimerNotice(t.study.minDurationAlert);
      window.setTimeout(() => setTimerNotice(null), 3500);
    } else {
      setTimerNotice(null);
    }
  };

  const openAddManual = () => {
    setEditingSession(null);
    setFormSubject('');
    setFormHours('1');
    setFormMinutes('0');
    setFormNotes('');
    setManualError(null);
    setSheetOpen(true);
  };

  const openEditSession = (session: StudySession) => {
    setEditingSession(session);
    setFormSubject(session.subject);
    setFormHours(String(Math.floor(session.durationMinutes / 60)));
    setFormMinutes(String(session.durationMinutes % 60));
    setFormNotes(session.notes || '');
    setManualError(null);
    setSheetOpen(true);
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const h = Math.max(0, Math.floor(Number(formHours) || 0));
    const m = Math.max(0, Math.floor(Number(formMinutes) || 0));
    const durationMinutes = h * 60 + m;
    if (durationMinutes < 1) {
      setManualError(t.study.minManualDurationAlert);
      return;
    }
    setManualError(null);

    const now = Date.now();
    const session: StudySession = editingSession
      ? {
          ...editingSession,
          subject: formSubject.trim() || t.study.generalStudy,
          durationMinutes,
          notes: formNotes.trim() || undefined,
        }
      : {
          id: generateId('study'),
          date: selectedDate,
          subject: formSubject.trim() || t.study.generalStudy,
          durationMinutes,
          startedAt: now - durationMinutes * 60 * 1000,
          endedAt: now,
          notes: formNotes.trim() || undefined,
        };

    await onSaveSession(session);
    setSheetOpen(false);
  };

  const hasActiveSession = timer.isRunning || timer.isPaused;

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F261A]">{t.study.title}</h1>
        <DateNavigator selectedDate={selectedDate} onChangeDate={onChangeDate} lang={lang} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Live Study Timer Card */}
        <section className="rounded-3xl bg-[#15803D] p-5 text-white shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#DCFCE7]">
            <span>{t.study.timerSection}</span>
            <span>
              {timer.isRunning
                ? t.study.running.split('—')[0].trim()
                : timer.isPaused
                ? t.study.paused
                : t.study.ready}
            </span>
          </div>

          <div className="my-5 text-center">
            <p className="font-mono text-5xl font-bold tracking-tight tabular-nums text-white">
              {formatTimerClock(elapsedSeconds)}
            </p>
            {timer.isRunning && (
              <p className="mt-2 text-xs text-[#DCFCE7]">{t.study.running}</p>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#DCFCE7]">
                {t.study.subjectLabel}
              </label>
              <input
                type="text"
                value={timer.subject}
                onChange={(e) => onUpdateSubject(e.target.value)}
                placeholder={t.study.subjectPlaceholder}
                className="h-12 w-full rounded-2xl border border-white/25 bg-white/10 px-3.5 text-sm text-white placeholder:text-[#BBF7D0]/80 focus:border-white focus:bg-white/15 focus:outline-none"
              />
            </div>

            {timerNotice && (
              <p className="rounded-xl bg-white/15 px-3 py-2 text-xs font-medium text-white">
                {timerNotice}
              </p>
            )}

            {!hasActiveSession ? (
              <button
                type="button"
                onClick={onStartTimer}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-white text-sm font-bold text-[#14532D] transition-transform hover:bg-[#F0FDF4] active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{t.study.start}</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {timer.isRunning ? (
                  <button
                    type="button"
                    onClick={onPauseTimer}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-white text-sm font-bold text-[#14532D] hover:bg-[#F0FDF4]"
                  >
                    <Pause className="h-4 w-4" />
                    <span>{t.study.pause}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onResumeTimer}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-white text-sm font-bold text-[#14532D] hover:bg-[#F0FDF4]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>{t.study.resume}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleFinish}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-white/40 bg-[#0F5D2C] text-sm font-bold text-white hover:bg-[#0B4A22]"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span>{t.study.finishSave}</span>
                </button>

                <button
                  type="button"
                  onClick={onDiscardTimer}
                  className="col-span-2 flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/10 text-xs font-semibold text-[#DCFCE7] hover:bg-white/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t.study.discard}</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Daily Progress + Logged Study Sessions */}
        <div className="space-y-5 lg:col-span-7">
          {/* Today's Total Study Hours */}
          <section className="rounded-3xl border border-[#E2ECE6] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#4A6356]">{t.study.todayTotal}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#0F261A]">
                  {formatDuration(totalMinutesToday, lang)}{' '}
                  <span className="text-sm font-medium text-[#5A7566]">
                    / {settings.studyGoalHours} {t.today.hoursShort} ({progressPct}%)
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={openAddManual}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 text-xs font-semibold text-white hover:bg-[#166534] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>{t.study.addManual}</span>
              </button>
            </div>
            <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E8F2EC]">
              <div
                className="h-full rounded-full bg-[#15803D] transition-all duration-300"
                style={{width: `${Math.min(100, progressPct)}%`}}
              />
            </div>
          </section>

          {/* Study Sessions List */}
          <section className="rounded-3xl border border-[#E2ECE6] bg-white">
            <div className="border-b border-[#EDF3EF] px-5 py-4">
              <h2 className="text-base font-bold text-[#0F261A]">
                {t.study.sessionsTitle}{' '}
                <span className="font-normal tabular-nums text-[#5A7566]">
                  ({sessions.length})
                </span>
              </h2>
            </div>

            {sessions.length === 0 ? (
              <div className="flex flex-col items-center px-5 py-10 text-center">
                <BookOpen className="h-8 w-8 text-[#A7C4B3]" />
                <p className="mt-3 max-w-xs text-sm text-[#5A7566]">{t.study.noSessions}</p>
              </div>
            ) : (
              <ul className="divide-y divide-[#EFF5F1]">
                {sessions.map((session) => (
                  <li
                    key={session.id}
                    className="flex items-start justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#0F261A]">{session.subject}</p>
                      <p className="mt-0.5 text-xs tabular-nums text-[#5A7566]">
                        <span className="font-semibold text-[#15803D]">
                          {formatDuration(session.durationMinutes, lang)}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatTimestampTime(session.endedAt, lang)}</span>
                      </p>
                      {session.notes && (
                        <p className="mt-1 text-xs text-[#647D70]">{session.notes}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center">
                      <button
                        type="button"
                        onClick={() => openEditSession(session)}
                        aria-label={t.common.edit}
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5A7566] hover:bg-[#EEF5F0] hover:text-[#0F261A]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(session.id)}
                        aria-label={t.common.delete}
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5A7566] hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Add / Edit Manual Study Session Sheet */}
      <BottomSheet
        open={sheetOpen}
        title={editingSession ? t.study.editSession : t.study.newSession}
        onClose={() => setSheetOpen(false)}
      >
        <form onSubmit={handleSaveManual} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
              {t.study.subjectLabel}
            </label>
            <input
              type="text"
              required
              value={formSubject}
              onChange={(e) => setFormSubject(e.target.value)}
              placeholder={t.study.subjectPlaceholder}
              className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 text-sm text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
                {t.study.hours}
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={20}
                value={formHours}
                onChange={(e) => setFormHours(e.target.value)}
                className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 font-mono text-base tabular-nums text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
                {t.study.minutes}
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={59}
                value={formMinutes}
                onChange={(e) => setFormMinutes(e.target.value)}
                className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 font-mono text-base tabular-nums text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
              {t.common.notes} ({t.common.optional})
            </label>
            <textarea
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              className="w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] p-3 text-sm text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
            />
          </div>

          {manualError && (
            <p className="text-xs font-semibold text-red-700">{manualError}</p>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="min-h-[48px] flex-1 rounded-xl border border-[#D4E3DA] text-sm font-semibold text-[#355243]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[48px] flex-1 rounded-xl bg-[#15803D] text-sm font-semibold text-white hover:bg-[#166534]"
            >
              {editingSession ? t.common.update : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
