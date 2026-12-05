import {useCallback, useEffect, useState} from 'react';
import {
  DEFAULT_ACTIVE_TIMER,
  getActiveTimer,
  saveActiveTimer,
  saveStudySession,
} from '../db/database';
import type {ActiveTimerState, StudySession} from '../types';
import {generateId, getTodayDateString} from '../utils/date';

function computeElapsedSeconds(timer: ActiveTimerState): number {
  if (!timer.isRunning || !timer.startedAt) {
    return timer.accumulatedSeconds;
  }
  const delta = Math.max(0, Math.floor((Date.now() - timer.startedAt) / 1000));
  return timer.accumulatedSeconds + delta;
}

export function useStudyTimer(onSessionSaved: () => Promise<void> | void) {
  const [timer, setTimer] = useState<ActiveTimerState>(DEFAULT_ACTIVE_TIMER);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    getActiveTimer().then((saved) => {
      if (!active) return;
      setTimer(saved);
      setElapsedSeconds(computeElapsedSeconds(saved));
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setElapsedSeconds(computeElapsedSeconds(timer));
    if (!timer.isRunning) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds(computeElapsedSeconds(timer));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timer]);

  const updateSubject = useCallback(
    async (subject: string) => {
      const next: ActiveTimerState = {...timer, subject};
      setTimer(next);
      await saveActiveTimer(next);
    },
    [timer]
  );

  const start = useCallback(
    async (subjectOverride?: string) => {
      const now = Date.now();
      const next: ActiveTimerState = {
        isRunning: true,
        isPaused: false,
        subject: subjectOverride !== undefined ? subjectOverride : timer.subject,
        startedAt: now,
        accumulatedSeconds: timer.isPaused ? timer.accumulatedSeconds : 0,
        sessionStartEpoch: timer.sessionStartEpoch ?? now,
      };
      setTimer(next);
      await saveActiveTimer(next);
    },
    [timer]
  );

  const pause = useCallback(async () => {
    if (!timer.isRunning) return;
    const total = computeElapsedSeconds(timer);
    const next: ActiveTimerState = {
      ...timer,
      isRunning: false,
      isPaused: true,
      startedAt: null,
      accumulatedSeconds: total,
    };
    setTimer(next);
    setElapsedSeconds(total);
    await saveActiveTimer(next);
  }, [timer]);

  const resume = useCallback(async () => {
    if (timer.isRunning || !timer.isPaused) return;
    const next: ActiveTimerState = {
      ...timer,
      isRunning: true,
      isPaused: false,
      startedAt: Date.now(),
    };
    setTimer(next);
    await saveActiveTimer(next);
  }, [timer]);

  const discard = useCallback(async () => {
    const reset: ActiveTimerState = {...DEFAULT_ACTIVE_TIMER};
    setTimer(reset);
    setElapsedSeconds(0);
    await saveActiveTimer(reset);
  }, []);

  const finishAndSave = useCallback(
    async (fallbackSubject: string, targetDate?: string): Promise<StudySession | null> => {
      const totalSeconds = computeElapsedSeconds(timer);
      if (totalSeconds < 5) {
        return null;
      }
      const durationMinutes = Math.max(1, Math.round(totalSeconds / 60));
      const now = Date.now();
      const session: StudySession = {
        id: generateId('study'),
        date: targetDate || getTodayDateString(),
        subject: timer.subject.trim() || fallbackSubject,
        durationMinutes,
        startedAt: timer.sessionStartEpoch ?? now - totalSeconds * 1000,
        endedAt: now,
      };
      await saveStudySession(session);
      const reset: ActiveTimerState = {...DEFAULT_ACTIVE_TIMER};
      setTimer(reset);
      setElapsedSeconds(0);
      await saveActiveTimer(reset);
      await onSessionSaved();
      return session;
    },
    [timer, onSessionSaved]
  );

  return {
    timer,
    elapsedSeconds,
    hydrated,
    updateSubject,
    start,
    pause,
    resume,
    discard,
    finishAndSave,
  };
}
