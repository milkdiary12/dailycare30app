import React, {useEffect, useMemo, useState} from 'react';
import {Check, Trash2} from 'lucide-react';
import type {BowelStatus, HealthEntry, Language} from '../types';
import {TRANSLATIONS} from '../i18n/translations';
import {formatShortDate} from '../utils/date';
import {DateNavigator} from './DateNavigator';

interface HealthViewProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  lang: Language;
  currentEntry: HealthEntry | undefined;
  allHealthEntries: HealthEntry[];
  onSaveHealth: (entry: HealthEntry) => Promise<void>;
  onDeleteHealth: (date: string) => Promise<void>;
}

const SCALE_VALUES = [1, 2, 3, 4, 5];
const BOWEL_OPTIONS: BowelStatus[] = ['normal', 'constipated', 'loose', 'irregular', 'none'];

interface RatingRowProps {
  label: string;
  value: number;
  scaleText: readonly string[];
  onChange: (val: number) => void;
}

const RatingRow: React.FC<RatingRowProps> = ({label, value, scaleText, onChange}) => (
  <div className="space-y-2">
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm font-semibold text-[#0F261A]">{label}</span>
      <span className="text-xs font-semibold text-[#15803D]">
        {value}/5 · {scaleText[value - 1]}
      </span>
    </div>
    <div className="grid grid-cols-5 gap-1.5">
      {SCALE_VALUES.map((n) => {
        const active = value === n;
        return (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-pressed={active}
            className={`min-h-[44px] rounded-xl font-mono text-sm font-semibold tabular-nums transition-colors ${
              active
                ? 'bg-[#15803D] text-white'
                : 'border border-[#DCE8E0] bg-[#F7FAF8] text-[#355243] hover:bg-[#EAF6EE]'
            }`}
          >
            {n}
          </button>
        );
      })}
    </div>
  </div>
);

export const HealthView: React.FC<HealthViewProps> = ({
  selectedDate,
  onChangeDate,
  lang,
  currentEntry,
  allHealthEntries,
  onSaveHealth,
  onDeleteHealth,
}) => {
  const t = TRANSLATIONS[lang];

  const [appetite, setAppetite] = useState(3);
  const [digestion, setDigestion] = useState(3);
  const [bowelMovement, setBowelMovement] = useState<BowelStatus>('normal');
  const [mood, setMood] = useState(3);
  const [energy, setEnergy] = useState(3);
  const [weightInput, setWeightInput] = useState('');
  const [notes, setNotes] = useState('');
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    if (currentEntry) {
      setAppetite(currentEntry.appetite);
      setDigestion(currentEntry.digestion);
      setBowelMovement(currentEntry.bowelMovement);
      setMood(currentEntry.mood);
      setEnergy(currentEntry.energy);
      setWeightInput(currentEntry.weightKg != null ? String(currentEntry.weightKg) : '');
      setNotes(currentEntry.notes || '');
    } else {
      setAppetite(3);
      setDigestion(3);
      setBowelMovement('normal');
      setMood(3);
      setEnergy(3);
      setWeightInput('');
      setNotes('');
    }
    setSavedFeedback(false);
  }, [currentEntry, selectedDate]);

  const lastWeightEntry = useMemo(
    () => allHealthEntries.find((e) => e.weightKg != null && e.date !== selectedDate),
    [allHealthEntries, selectedDate]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedWeight = weightInput.trim() ? Number(weightInput) : null;
    const validWeight =
      parsedWeight !== null && Number.isFinite(parsedWeight) && parsedWeight > 15 && parsedWeight < 300
        ? Math.round(parsedWeight * 10) / 10
        : null;

    await onSaveHealth({
      date: selectedDate,
      appetite,
      digestion,
      bowelMovement,
      mood,
      energy,
      weightKg: validWeight,
      notes: notes.trim(),
      updatedAt: Date.now(),
    });
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2400);
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F261A]">{t.health.title}</h1>
          <p className="mt-1 text-sm text-[#4A6356]">{t.health.subtitle}</p>
        </div>
        <DateNavigator selectedDate={selectedDate} onChangeDate={onChangeDate} lang={lang} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Daily Check-in Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-3xl border border-[#E2ECE6] bg-white p-5 lg:col-span-7"
        >
          <RatingRow
            label={t.health.appetite}
            value={appetite}
            scaleText={t.health.scaleLabels.appetite}
            onChange={setAppetite}
          />

          <RatingRow
            label={t.health.digestion}
            value={digestion}
            scaleText={t.health.scaleLabels.digestion}
            onChange={setDigestion}
          />

          {/* Bowel Movement Selector */}
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-[#0F261A]">
              {t.health.bowelMovement}
            </span>
            <div className="flex flex-wrap gap-2">
              {BOWEL_OPTIONS.map((opt) => {
                const active = bowelMovement === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setBowelMovement(opt)}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-[#15803D] text-white'
                        : 'border border-[#DCE8E0] bg-[#F7FAF8] text-[#355243] hover:bg-[#EAF6EE]'
                    }`}
                  >
                    {t.health.bowelOptions[opt]}
                  </button>
                );
              })}
            </div>
          </div>

          <RatingRow
            label={t.health.mood}
            value={mood}
            scaleText={t.health.scaleLabels.mood}
            onChange={setMood}
          />

          <RatingRow
            label={t.health.energy}
            value={energy}
            scaleText={t.health.scaleLabels.energy}
            onChange={setEnergy}
          />

          {/* Weight */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-semibold text-[#0F261A]">
                {t.health.weight}{' '}
                <span className="font-normal text-[#5A7566]">({t.common.optional})</span>
              </label>
              {lastWeightEntry && lastWeightEntry.weightKg != null && (
                <span className="text-xs tabular-nums text-[#5A7566]">
                  {t.health.lastWeight}: {lastWeightEntry.weightKg} kg (
                  {formatShortDate(lastWeightEntry.date, lang)})
                </span>
              )}
            </div>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min="20"
              max="250"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder={t.health.weightPlaceholder}
              className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 font-mono text-base tabular-nums text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-[#0F261A]">
              {t.common.notes}{' '}
              <span className="font-normal text-[#5A7566]">({t.common.optional})</span>
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.health.notesPlaceholder}
              className="w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] p-3.5 text-sm text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
            />
          </div>

          {savedFeedback && (
            <p className="flex items-center gap-1.5 text-sm font-semibold text-[#15803D]">
              <Check className="h-4 w-4" />
              <span>{t.health.savedNotice}</span>
            </p>
          )}

          <div className="flex items-center gap-3">
            {currentEntry && (
              <button
                type="button"
                onClick={() => onDeleteHealth(selectedDate)}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                <span>{t.health.deleteCheckIn}</span>
              </button>
            )}
            <button
              type="submit"
              className="min-h-[48px] flex-1 rounded-xl bg-[#15803D] text-sm font-bold text-white transition-colors hover:bg-[#166534] active:scale-[0.99]"
            >
              {currentEntry ? t.health.updateCheckIn : t.health.saveCheckIn}
            </button>
          </div>
        </form>

        {/* Recent Saved Check-ins */}
        <section className="rounded-3xl border border-[#E2ECE6] bg-white lg:col-span-5">
          <div className="border-b border-[#EDF3EF] px-5 py-4">
            <h2 className="text-base font-bold text-[#0F261A]">
              {t.health.recentHistory}{' '}
              <span className="font-normal tabular-nums text-[#5A7566]">
                ({allHealthEntries.length})
              </span>
            </h2>
          </div>

          {allHealthEntries.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#5A7566]">
              {t.health.noHistory}
            </div>
          ) : (
            <ul className="divide-y divide-[#EFF5F1]">
              {allHealthEntries.slice(0, 14).map((entry) => {
                const isSelected = entry.date === selectedDate;
                return (
                  <li key={entry.date}>
                    <button
                      type="button"
                      onClick={() => onChangeDate(entry.date)}
                      className={`w-full px-5 py-3.5 text-left transition-colors hover:bg-[#F5FAF7] ${
                        isSelected ? 'bg-[#EEF7F1]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#0F261A]">
                          {formatShortDate(entry.date, lang)}
                        </span>
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#15803D]">
                          {entry.weightKg != null ? `${entry.weightKg} kg` : t.health.bowelOptions[entry.bowelMovement]}
                        </span>
                      </div>
                      <p className="mt-1 text-xs tabular-nums text-[#4A6356]">
                        {t.health.appetite}: {entry.appetite}/5 · {t.health.digestion}:{' '}
                        {entry.digestion}/5 · {t.health.mood}: {entry.mood}/5 · {t.health.energy}:{' '}
                        {entry.energy}/5
                      </p>
                      <p className="mt-0.5 text-xs text-[#5A7566]">
                        {t.health.bowelMovement}: {t.health.bowelOptions[entry.bowelMovement]}
                        {entry.notes ? ` · ${entry.notes}` : ''}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
