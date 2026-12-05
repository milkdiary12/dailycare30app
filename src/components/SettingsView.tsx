import React, {useEffect, useRef, useState} from 'react';
import {
  Check,
  Download,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import type {AppBackupData, Language, UserSettings} from '../types';
import {TRANSLATIONS} from '../i18n/translations';
import {exportAllData, importAllData} from '../db/database';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {BottomSheet} from './BottomSheet';

interface SettingsViewProps {
  lang: Language;
  settings: UserSettings;
  storageSummary: {
    routine: number;
    water: number;
    meals: number;
    health: number;
    study: number;
  };
  onSaveSettings: (settings: UserSettings) => Promise<void>;
  onResetRoutine: () => Promise<void>;
  onClearTrackingData: () => Promise<void>;
  onDataImported: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  lang,
  settings,
  storageSummary,
  onSaveSettings,
  onResetRoutine,
  onClearTrackingData,
  onDataImported,
}) => {
  const t = TRANSLATIONS[lang];
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [waterGoal, setWaterGoal] = useState(String(settings.waterGoalMl));
  const [studyGoal, setStudyGoal] = useState(String(settings.studyGoalHours));
  const [userName, setUserName] = useState(settings.userName);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmMode, setConfirmMode] = useState<'reset-routine' | 'clear-data' | null>(null);

  useEffect(() => {
    setWaterGoal(String(settings.waterGoalMl));
    setStudyGoal(String(settings.studyGoalHours));
    setUserName(settings.userName);
  }, [settings.waterGoalMl, settings.studyGoalHours, settings.userName]);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleLanguageSwitch = async (nextLang: Language) => {
    await onSaveSettings({...settings, language: nextLang});
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = Math.max(500, Math.min(8000, Math.round(Number(waterGoal) || 3000)));
    const s = Math.max(1, Math.min(18, Math.round((Number(studyGoal) || 8) * 2) / 2));
    setWaterGoal(String(w));
    setStudyGoal(String(s));
    await onSaveSettings({
      ...settings,
      waterGoalMl: w,
      studyGoalHours: s,
      userName: userName.trim(),
    });
    flashStatus(t.settings.goalsSaved);
  };

  const handleExport = async () => {
    const data = await exportAllData();
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dailycare30-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppBackupData;
      await importAllData(parsed);
      await onDataImported();
      flashStatus(t.settings.importSuccess);
    } catch {
      flashStatus(t.settings.importError);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmAction = async () => {
    if (confirmMode === 'reset-routine') {
      await onResetRoutine();
      flashStatus(t.settings.resetRoutineDone);
    } else if (confirmMode === 'clear-data') {
      await onClearTrackingData();
      flashStatus(t.settings.clearDataDone);
    }
    setConfirmMode(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F261A]">{t.settings.title}</h1>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#15803D]/25 bg-[#EAF6EE] px-4 py-3 text-sm font-semibold text-[#14532D]">
          <Check className="h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        {/* Left Column: Language + Targets */}
        <div className="space-y-5">
          {/* Language Switch */}
          <section className="rounded-3xl border border-[#E2ECE6] bg-white p-5">
            <h2 className="text-base font-bold text-[#0F261A]">{t.settings.languageSection}</h2>
            <p className="mt-1 text-sm text-[#4A6356]">{t.settings.languageDesc}</p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleLanguageSwitch('en')}
                aria-pressed={lang === 'en'}
                className={`min-h-[48px] rounded-2xl text-sm font-bold transition-colors ${
                  lang === 'en'
                    ? 'bg-[#15803D] text-white'
                    : 'border border-[#D4E3DA] bg-[#F7FAF8] text-[#214231] hover:bg-[#EAF6EE]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleLanguageSwitch('hi')}
                aria-pressed={lang === 'hi'}
                className={`min-h-[48px] rounded-2xl text-sm font-bold transition-colors ${
                  lang === 'hi'
                    ? 'bg-[#15803D] text-white'
                    : 'border border-[#D4E3DA] bg-[#F7FAF8] text-[#214231] hover:bg-[#EAF6EE]'
                }`}
              >
                हिन्दी (Hindi)
              </button>
            </div>
          </section>

          {/* Daily Targets */}
          <form
            onSubmit={handleSaveTargets}
            className="space-y-4 rounded-3xl border border-[#E2ECE6] bg-white p-5"
          >
            <h2 className="text-base font-bold text-[#0F261A]">{t.settings.goalsSection}</h2>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
                {t.settings.nameLabel}
              </label>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder={t.settings.namePlaceholder}
                className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 text-sm text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
                  {t.settings.waterGoalLabel}
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={500}
                  max={8000}
                  step={100}
                  value={waterGoal}
                  onChange={(e) => setWaterGoal(e.target.value)}
                  className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 font-mono text-base tabular-nums text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
                  {t.settings.studyGoalLabel}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={18}
                  step={0.5}
                  value={studyGoal}
                  onChange={(e) => setStudyGoal(e.target.value)}
                  className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 font-mono text-base tabular-nums text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="min-h-[48px] w-full rounded-xl bg-[#15803D] text-sm font-bold text-white hover:bg-[#166534]"
            >
              {t.settings.saveGoals}
            </button>
          </form>
        </div>

        {/* Right Column: PWA Install + Routine Reset + Local Storage Backup */}
        <div className="space-y-5">
          {/* PWA Install & Offline Section */}
          <section className="rounded-3xl border border-[#E2ECE6] bg-white p-5">
            <div className="flex items-center gap-2.5">
              <Smartphone className="h-5 w-5 text-[#15803D]" />
              <h2 className="text-base font-bold text-[#0F261A]">{t.settings.pwaSection}</h2>
            </div>

            <p className="mt-2 text-sm text-[#4A6356]">{t.settings.offlineReady}</p>

            <div className="mt-4">
              {isInstalled ? (
                <div className="flex items-center gap-2 rounded-2xl bg-[#EAF6EE] px-4 py-3 text-sm font-semibold text-[#14532D]">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{t.settings.installedStatus}</span>
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#15803D] px-4 text-sm font-bold text-white hover:bg-[#166534]"
                >
                  <Download className="h-4 w-4" />
                  <span>{t.settings.installButton}</span>
                </button>
              ) : (
                <p className="rounded-2xl bg-[#F7FAF8] p-3.5 text-xs leading-relaxed text-[#355243]">
                  {isIOS ? t.settings.installHintIOS : t.settings.installHintAndroid}
                </p>
              )}
            </div>
          </section>

          {/* Routine Reset */}
          <section className="rounded-3xl border border-[#E2ECE6] bg-white p-5">
            <h2 className="text-base font-bold text-[#0F261A]">{t.settings.routineSection}</h2>
            <button
              type="button"
              onClick={() => setConfirmMode('reset-routine')}
              className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#D4E3DA] bg-[#F7FAF8] px-4 text-sm font-semibold text-[#14532D] hover:bg-[#EAF6EE]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{t.settings.resetRoutineBtn}</span>
            </button>
          </section>

          {/* Local IndexedDB Storage & JSON Backup */}
          <section className="rounded-3xl border border-[#E2ECE6] bg-white p-5">
            <h2 className="text-base font-bold text-[#0F261A]">{t.settings.storageSection}</h2>
            <p className="mt-1.5 text-xs tabular-nums text-[#5A7566]">
              {t.settings.storageCounts(
                storageSummary.routine,
                storageSummary.water,
                storageSummary.meals,
                storageSummary.health,
                storageSummary.study
              )}
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#D4E3DA] bg-[#F7FAF8] px-4 text-sm font-semibold text-[#0F261A] hover:bg-[#EAF6EE]"
              >
                <Download className="h-4 w-4 text-[#15803D]" />
                <span>{t.settings.exportJson}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#D4E3DA] bg-[#F7FAF8] px-4 text-sm font-semibold text-[#0F261A] hover:bg-[#EAF6EE]"
              >
                <Upload className="h-4 w-4 text-[#15803D]" />
                <span>{t.settings.importJson}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>

            <button
              type="button"
              onClick={() => setConfirmMode('clear-data')}
              className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t.settings.clearDataBtn}</span>
            </button>
          </section>
        </div>
      </div>

      {/* Confirmation Bottom Sheet */}
      <BottomSheet
        open={confirmMode !== null}
        title={
          confirmMode === 'reset-routine'
            ? t.settings.resetRoutineBtn
            : t.settings.clearDataBtn
        }
        onClose={() => setConfirmMode(null)}
      >
        <p className="text-sm leading-relaxed text-[#355243]">
          {confirmMode === 'reset-routine'
            ? t.settings.resetRoutineConfirm
            : t.settings.clearDataConfirm}
        </p>
        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setConfirmMode(null)}
            className="min-h-[48px] flex-1 rounded-xl border border-[#D4E3DA] text-sm font-semibold text-[#355243]"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={handleConfirmAction}
            className={`min-h-[48px] flex-1 rounded-xl text-sm font-bold text-white ${
              confirmMode === 'clear-data'
                ? 'bg-red-700 hover:bg-red-800'
                : 'bg-[#15803D] hover:bg-[#166534]'
            }`}
          >
            {t.common.confirm}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
};
