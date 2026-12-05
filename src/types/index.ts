export type Language = 'en' | 'hi';

export type TabId = 'today' | 'nutrition' | 'health' | 'study' | 'reports' | 'settings';

export type RoutineCategory = 'morning' | 'meal' | 'study' | 'health' | 'evening';

export interface RoutineItem {
  id: string;
  time: string; // HH:mm (24-hour, e.g., "06:00", "13:30")
  title: string;
  defaultKey?: string; // If present and title unchanged, translates automatically between EN/HI
  category: RoutineCategory;
  createdAt: number;
}

export interface RoutineLog {
  id: string; // `${date}__${routineId}`
  date: string; // YYYY-MM-DD
  routineId: string;
  completed: boolean;
  completedAt: number | null;
}

export interface WaterEntry {
  id: string;
  date: string; // YYYY-MM-DD
  amountMl: number;
  timestamp: number;
  note?: string;
}

export type MealType = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mealType: MealType;
  name: string;
  portion: string;
  calories?: number | null;
  proteinG?: number | null;
  notes?: string;
  timestamp: number;
}

export type BowelStatus = 'normal' | 'constipated' | 'loose' | 'irregular' | 'none';

export interface HealthEntry {
  date: string; // YYYY-MM-DD (primary key)
  appetite: number; // 1-5
  digestion: number; // 1-5
  bowelMovement: BowelStatus;
  mood: number; // 1-5
  energy: number; // 1-5
  weightKg: number | null;
  notes: string;
  updatedAt: number;
}

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD
  subject: string;
  durationMinutes: number;
  startedAt: number;
  endedAt: number;
  notes?: string;
}

export interface ActiveTimerState {
  isRunning: boolean;
  isPaused: boolean;
  subject: string;
  startedAt: number | null; // epoch ms when current running interval began
  accumulatedSeconds: number;
  sessionStartEpoch: number | null;
}

export interface UserSettings {
  language: Language;
  waterGoalMl: number;
  studyGoalHours: number;
  userName: string;
}

export interface AppBackupData {
  version: number;
  exportedAt: string;
  routineTemplate: RoutineItem[];
  routineLogs: RoutineLog[];
  waterEntries: WaterEntry[];
  mealEntries: MealEntry[];
  healthEntries: HealthEntry[];
  studySessions: StudySession[];
  settings: UserSettings;
}
