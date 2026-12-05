import {openDB, type DBSchema, type IDBPDatabase} from 'idb';
import type {
  ActiveTimerState,
  AppBackupData,
  HealthEntry,
  MealEntry,
  RoutineItem,
  RoutineLog,
  StudySession,
  UserSettings,
  WaterEntry,
} from '../types';

const DB_NAME = 'dailycare30_db';
const DB_VERSION = 1;

interface DailyCareDBSchema extends DBSchema {
  routineTemplate: {
    key: string;
    value: RoutineItem;
  };
  routineLogs: {
    key: string;
    value: RoutineLog;
    indexes: {'by-date': string};
  };
  waterEntries: {
    key: string;
    value: WaterEntry;
    indexes: {'by-date': string};
  };
  mealEntries: {
    key: string;
    value: MealEntry;
    indexes: {'by-date': string};
  };
  healthEntries: {
    key: string;
    value: HealthEntry;
  };
  studySessions: {
    key: string;
    value: StudySession;
    indexes: {'by-date': string};
  };
  appMeta: {
    key: string;
    value: {
      key: string;
      data: unknown;
    };
  };
}

export const DEFAULT_SETTINGS: UserSettings = {
  language: 'en',
  waterGoalMl: 3000,
  studyGoalHours: 8,
  userName: '',
};

export const DEFAULT_ACTIVE_TIMER: ActiveTimerState = {
  isRunning: false,
  isPaused: false,
  subject: '',
  startedAt: null,
  accumulatedSeconds: 0,
  sessionStartEpoch: null,
};

export function createDefaultRoutineItems(): RoutineItem[] {
  const now = Date.now();
  return [
    {id: 'rt_wakeup', time: '06:00', title: 'Wake up', defaultKey: 'wakeup', category: 'morning', createdAt: now},
    {id: 'rt_breakfast', time: '06:30', title: 'Breakfast', defaultKey: 'breakfast', category: 'meal', createdAt: now + 1},
    {id: 'rt_library', time: '07:00', title: 'Library', defaultKey: 'library', category: 'study', createdAt: now + 2},
    {id: 'rt_snack1', time: '10:00', title: 'Snack', defaultKey: 'snack_morning', category: 'meal', createdAt: now + 3},
    {id: 'rt_lunch', time: '13:00', title: 'Lunch', defaultKey: 'lunch', category: 'meal', createdAt: now + 4},
    {id: 'rt_return_library', time: '13:30', title: 'Return to library', defaultKey: 'return_library', category: 'study', createdAt: now + 5},
    {id: 'rt_snack2', time: '17:00', title: 'Snack', defaultKey: 'snack_evening', category: 'meal', createdAt: now + 6},
    {id: 'rt_return_home', time: '20:00', title: 'Return home', defaultKey: 'return_home', category: 'evening', createdAt: now + 7},
    {id: 'rt_dinner', time: '20:30', title: 'Dinner', defaultKey: 'dinner', category: 'meal', createdAt: now + 8},
    {id: 'rt_health_checkin', time: '21:30', title: 'Health check-in', defaultKey: 'health_checkin', category: 'health', createdAt: now + 9},
    {id: 'rt_plan_tomorrow', time: '22:00', title: 'Plan tomorrow', defaultKey: 'plan_tomorrow', category: 'evening', createdAt: now + 10},
    {id: 'rt_sleep', time: '22:30', title: 'Sleep', defaultKey: 'sleep', category: 'evening', createdAt: now + 11},
  ];
}

let dbPromise: Promise<IDBPDatabase<DailyCareDBSchema>> | null = null;

export function getDB(): Promise<IDBPDatabase<DailyCareDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<DailyCareDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('routineTemplate')) {
          db.createObjectStore('routineTemplate', {keyPath: 'id'});
        }
        if (!db.objectStoreNames.contains('routineLogs')) {
          const store = db.createObjectStore('routineLogs', {keyPath: 'id'});
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('waterEntries')) {
          const store = db.createObjectStore('waterEntries', {keyPath: 'id'});
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('mealEntries')) {
          const store = db.createObjectStore('mealEntries', {keyPath: 'id'});
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('healthEntries')) {
          db.createObjectStore('healthEntries', {keyPath: 'date'});
        }
        if (!db.objectStoreNames.contains('studySessions')) {
          const store = db.createObjectStore('studySessions', {keyPath: 'id'});
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('appMeta')) {
          db.createObjectStore('appMeta', {keyPath: 'key'});
        }
      },
    });
  }
  return dbPromise;
}

export async function initializeDatabase(): Promise<void> {
  const db = await getDB();
  const initializedFlag = await db.get('appMeta', 'routine_seeded');
  if (!initializedFlag) {
    const existing = await db.getAll('routineTemplate');
    if (existing.length === 0) {
      const tx = db.transaction(['routineTemplate', 'appMeta'], 'readwrite');
      for (const item of createDefaultRoutineItems()) {
        await tx.objectStore('routineTemplate').put(item);
      }
      await tx.objectStore('appMeta').put({key: 'routine_seeded', data: true});
      await tx.done;
    } else {
      await db.put('appMeta', {key: 'routine_seeded', data: true});
    }
  }
}

// Routine Template CRUD
export async function getRoutineTemplate(): Promise<RoutineItem[]> {
  const db = await getDB();
  const items = await db.getAll('routineTemplate');
  return items.sort((a, b) => a.time.localeCompare(b.time));
}

export async function saveRoutineItem(item: RoutineItem): Promise<void> {
  const db = await getDB();
  await db.put('routineTemplate', item);
}

export async function deleteRoutineItem(id: string, dateToClean?: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['routineTemplate', 'routineLogs'], 'readwrite');
  await tx.objectStore('routineTemplate').delete(id);
  if (dateToClean) {
    await tx.objectStore('routineLogs').delete(`${dateToClean}__${id}`);
  }
  await tx.done;
}

export async function resetRoutineToDefaults(): Promise<RoutineItem[]> {
  const db = await getDB();
  const defaults = createDefaultRoutineItems();
  const tx = db.transaction('routineTemplate', 'readwrite');
  await tx.store.clear();
  for (const item of defaults) {
    await tx.store.put(item);
  }
  await tx.done;
  return defaults;
}

// Routine Logs CRUD
export async function getRoutineLogsByDate(date: string): Promise<RoutineLog[]> {
  const db = await getDB();
  return db.getAllFromIndex('routineLogs', 'by-date', date);
}

export async function getAllRoutineLogs(): Promise<RoutineLog[]> {
  const db = await getDB();
  return db.getAll('routineLogs');
}

export async function toggleRoutineLog(
  date: string,
  routineId: string,
  completed: boolean
): Promise<RoutineLog> {
  const db = await getDB();
  const entry: RoutineLog = {
    id: `${date}__${routineId}`,
    date,
    routineId,
    completed,
    completedAt: completed ? Date.now() : null,
  };
  await db.put('routineLogs', entry);
  return entry;
}

// Water Entries CRUD
export async function getWaterEntriesByDate(date: string): Promise<WaterEntry[]> {
  const db = await getDB();
  const rows = await db.getAllFromIndex('waterEntries', 'by-date', date);
  return rows.sort((a, b) => b.timestamp - a.timestamp);
}

export async function getAllWaterEntries(): Promise<WaterEntry[]> {
  const db = await getDB();
  return db.getAll('waterEntries');
}

export async function saveWaterEntry(entry: WaterEntry): Promise<void> {
  const db = await getDB();
  await db.put('waterEntries', entry);
}

export async function deleteWaterEntry(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('waterEntries', id);
}

// Meal Entries CRUD
export async function getMealEntriesByDate(date: string): Promise<MealEntry[]> {
  const db = await getDB();
  const rows = await db.getAllFromIndex('mealEntries', 'by-date', date);
  return rows.sort((a, b) => b.timestamp - a.timestamp);
}

export async function getAllMealEntries(): Promise<MealEntry[]> {
  const db = await getDB();
  return db.getAll('mealEntries');
}

export async function saveMealEntry(entry: MealEntry): Promise<void> {
  const db = await getDB();
  await db.put('mealEntries', entry);
}

export async function deleteMealEntry(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('mealEntries', id);
}

// Health Entries CRUD
export async function getHealthEntryByDate(date: string): Promise<HealthEntry | undefined> {
  const db = await getDB();
  return db.get('healthEntries', date);
}

export async function getAllHealthEntries(): Promise<HealthEntry[]> {
  const db = await getDB();
  const rows = await db.getAll('healthEntries');
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

export async function saveHealthEntry(entry: HealthEntry): Promise<void> {
  const db = await getDB();
  await db.put('healthEntries', entry);
}

export async function deleteHealthEntry(date: string): Promise<void> {
  const db = await getDB();
  await db.delete('healthEntries', date);
}

// Study Sessions CRUD
export async function getStudySessionsByDate(date: string): Promise<StudySession[]> {
  const db = await getDB();
  const rows = await db.getAllFromIndex('studySessions', 'by-date', date);
  return rows.sort((a, b) => b.endedAt - a.endedAt);
}

export async function getAllStudySessions(): Promise<StudySession[]> {
  const db = await getDB();
  return db.getAll('studySessions');
}

export async function saveStudySession(session: StudySession): Promise<void> {
  const db = await getDB();
  await db.put('studySessions', session);
}

export async function deleteStudySession(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('studySessions', id);
}

// Settings & Timer Meta
export async function getSettings(): Promise<UserSettings> {
  const db = await getDB();
  const record = await db.get('appMeta', 'settings');
  if (!record || !record.data) return {...DEFAULT_SETTINGS};
  return {...DEFAULT_SETTINGS, ...(record.data as Partial<UserSettings>)};
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  const db = await getDB();
  await db.put('appMeta', {key: 'settings', data: settings});
}

export async function getActiveTimer(): Promise<ActiveTimerState> {
  const db = await getDB();
  const record = await db.get('appMeta', 'activeTimer');
  if (!record || !record.data) return {...DEFAULT_ACTIVE_TIMER};
  return {...DEFAULT_ACTIVE_TIMER, ...(record.data as Partial<ActiveTimerState>)};
}

export async function saveActiveTimer(timer: ActiveTimerState): Promise<void> {
  const db = await getDB();
  await db.put('appMeta', {key: 'activeTimer', data: timer});
}

// Export, Import & Clear
export async function exportAllData(): Promise<AppBackupData> {
  const [
    routineTemplate,
    routineLogs,
    waterEntries,
    mealEntries,
    healthEntries,
    studySessions,
    settings,
  ] = await Promise.all([
    getRoutineTemplate(),
    getAllRoutineLogs(),
    getAllWaterEntries(),
    getAllMealEntries(),
    getAllHealthEntries(),
    getAllStudySessions(),
    getSettings(),
  ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    routineTemplate,
    routineLogs,
    waterEntries,
    mealEntries,
    healthEntries,
    studySessions,
    settings,
  };
}

export async function importAllData(backup: AppBackupData): Promise<void> {
  if (!backup || typeof backup !== 'object' || !Array.isArray(backup.routineTemplate)) {
    throw new Error('Invalid backup file format');
  }
  const db = await getDB();
  const tx = db.transaction(
    [
      'routineTemplate',
      'routineLogs',
      'waterEntries',
      'mealEntries',
      'healthEntries',
      'studySessions',
      'appMeta',
    ],
    'readwrite'
  );

  await Promise.all([
    tx.objectStore('routineTemplate').clear(),
    tx.objectStore('routineLogs').clear(),
    tx.objectStore('waterEntries').clear(),
    tx.objectStore('mealEntries').clear(),
    tx.objectStore('healthEntries').clear(),
    tx.objectStore('studySessions').clear(),
  ]);

  for (const r of backup.routineTemplate) await tx.objectStore('routineTemplate').put(r);
  for (const l of backup.routineLogs || []) await tx.objectStore('routineLogs').put(l);
  for (const w of backup.waterEntries || []) await tx.objectStore('waterEntries').put(w);
  for (const m of backup.mealEntries || []) await tx.objectStore('mealEntries').put(m);
  for (const h of backup.healthEntries || []) await tx.objectStore('healthEntries').put(h);
  for (const s of backup.studySessions || []) await tx.objectStore('studySessions').put(s);

  if (backup.settings) {
    await tx.objectStore('appMeta').put({
      key: 'settings',
      data: {...DEFAULT_SETTINGS, ...backup.settings},
    });
  }
  await tx.objectStore('appMeta').put({key: 'routine_seeded', data: true});
  await tx.done;
}

export async function clearAllTrackingData(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    ['routineLogs', 'waterEntries', 'mealEntries', 'healthEntries', 'studySessions', 'appMeta'],
    'readwrite'
  );
  await Promise.all([
    tx.objectStore('routineLogs').clear(),
    tx.objectStore('waterEntries').clear(),
    tx.objectStore('mealEntries').clear(),
    tx.objectStore('healthEntries').clear(),
    tx.objectStore('studySessions').clear(),
    tx.objectStore('appMeta').put({key: 'activeTimer', data: {...DEFAULT_ACTIVE_TIMER}}),
  ]);
  await tx.done;
}
