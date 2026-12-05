import React, {useEffect, useMemo, useState} from 'react';
import {Droplets, Pencil, Plus, Trash2, Utensils} from 'lucide-react';
import type {Language, MealEntry, MealType, UserSettings, WaterEntry} from '../types';
import {TRANSLATIONS, VEG_MEAL_SUGGESTIONS} from '../i18n/translations';
import {formatTimestampTime, generateId} from '../utils/date';
import {BottomSheet} from './BottomSheet';
import {DateNavigator} from './DateNavigator';

interface NutritionViewProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  lang: Language;
  settings: UserSettings;
  waterEntries: WaterEntry[];
  mealEntries: MealEntry[];
  initialAction?: string | null;
  onClearInitialAction?: () => void;
  onSaveWater: (entry: WaterEntry) => Promise<void>;
  onDeleteWater: (id: string) => Promise<void>;
  onSaveMeal: (entry: MealEntry) => Promise<void>;
  onDeleteMeal: (id: string) => Promise<void>;
}

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'snack', 'dinner'];
const QUICK_WATER_AMOUNTS = [150, 250, 500];

export const NutritionView: React.FC<NutritionViewProps> = ({
  selectedDate,
  onChangeDate,
  lang,
  settings,
  waterEntries,
  mealEntries,
  initialAction,
  onClearInitialAction,
  onSaveWater,
  onDeleteWater,
  onSaveMeal,
  onDeleteMeal,
}) => {
  const t = TRANSLATIONS[lang];

  // Water state
  const [waterSheetOpen, setWaterSheetOpen] = useState(false);
  const [editingWater, setEditingWater] = useState<WaterEntry | null>(null);
  const [waterAmountInput, setWaterAmountInput] = useState('250');

  // Meal state
  const [mealSheetOpen, setMealSheetOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<MealEntry | null>(null);
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [mealName, setMealName] = useState('');
  const [mealPortion, setMealPortion] = useState('');
  const [mealCalories, setMealCalories] = useState('');
  const [mealProtein, setMealProtein] = useState('');
  const [mealNotes, setMealNotes] = useState('');

  useEffect(() => {
    if (initialAction === 'add-meal') {
      openAddMeal();
      onClearInitialAction?.();
    }
  }, [initialAction, onClearInitialAction]);

  const totalWaterMl = useMemo(
    () => waterEntries.reduce((sum, e) => sum + e.amountMl, 0),
    [waterEntries]
  );

  const waterPct = useMemo(
    () => Math.round((totalWaterMl / Math.max(1, settings.waterGoalMl)) * 100),
    [totalWaterMl, settings.waterGoalMl]
  );

  const mealStats = useMemo(() => {
    let calories = 0;
    let protein = 0;
    let hasCalories = false;
    let hasProtein = false;
    for (const m of mealEntries) {
      if (typeof m.calories === 'number' && !Number.isNaN(m.calories)) {
        calories += m.calories;
        hasCalories = true;
      }
      if (typeof m.proteinG === 'number' && !Number.isNaN(m.proteinG)) {
        protein += m.proteinG;
        hasProtein = true;
      }
    }
    return {calories, protein, hasCalories, hasProtein};
  }, [mealEntries]);

  const handleQuickAddWater = async (amountMl: number) => {
    await onSaveWater({
      id: generateId('water'),
      date: selectedDate,
      amountMl,
      timestamp: Date.now(),
    });
  };

  const openCustomWater = () => {
    setEditingWater(null);
    setWaterAmountInput('300');
    setWaterSheetOpen(true);
  };

  const openEditWater = (entry: WaterEntry) => {
    setEditingWater(entry);
    setWaterAmountInput(String(entry.amountMl));
    setWaterSheetOpen(true);
  };

  const handleSaveWaterForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.round(Number(waterAmountInput));
    if (!Number.isFinite(amount) || amount <= 0 || amount > 5000) return;

    const entry: WaterEntry = editingWater
      ? {...editingWater, amountMl: amount}
      : {
          id: generateId('water'),
          date: selectedDate,
          amountMl: amount,
          timestamp: Date.now(),
        };
    await onSaveWater(entry);
    setWaterSheetOpen(false);
  };

  const openAddMeal = () => {
    setEditingMeal(null);
    const hour = new Date().getHours();
    if (hour < 11) setMealType('breakfast');
    else if (hour < 15) setMealType('lunch');
    else if (hour < 19) setMealType('snack');
    else setMealType('dinner');
    setMealName('');
    setMealPortion('');
    setMealCalories('');
    setMealProtein('');
    setMealNotes('');
    setMealSheetOpen(true);
  };

  const openEditMeal = (entry: MealEntry) => {
    setEditingMeal(entry);
    setMealType(entry.mealType);
    setMealName(entry.name);
    setMealPortion(entry.portion);
    setMealCalories(entry.calories != null ? String(entry.calories) : '');
    setMealProtein(entry.proteinG != null ? String(entry.proteinG) : '');
    setMealNotes(entry.notes || '');
    setMealSheetOpen(true);
  };

  const applyPreset = (preset: (typeof VEG_MEAL_SUGGESTIONS)[number]) => {
    setMealType(preset.mealType);
    setMealName(lang === 'hi' ? preset.nameHi : preset.nameEn);
    setMealPortion(lang === 'hi' ? preset.portionHi : preset.portionEn);
    setMealCalories(String(preset.calories));
    setMealProtein(String(preset.proteinG));
  };

  const handleSaveMealForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = mealName.trim();
    if (!cleanedName) return;

    const calNum = mealCalories.trim() ? Math.max(0, Math.round(Number(mealCalories))) : null;
    const protNum = mealProtein.trim() ? Math.max(0, Math.round(Number(mealProtein))) : null;

    const entry: MealEntry = editingMeal
      ? {
          ...editingMeal,
          mealType,
          name: cleanedName,
          portion: mealPortion.trim(),
          calories: calNum !== null && !Number.isNaN(calNum) ? calNum : null,
          proteinG: protNum !== null && !Number.isNaN(protNum) ? protNum : null,
          notes: mealNotes.trim() || undefined,
        }
      : {
          id: generateId('meal'),
          date: selectedDate,
          mealType,
          name: cleanedName,
          portion: mealPortion.trim(),
          calories: calNum !== null && !Number.isNaN(calNum) ? calNum : null,
          proteinG: protNum !== null && !Number.isNaN(protNum) ? protNum : null,
          notes: mealNotes.trim() || undefined,
          timestamp: Date.now(),
        };

    await onSaveMeal(entry);
    setMealSheetOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F261A]">{t.nutrition.title}</h1>
        <DateNavigator selectedDate={selectedDate} onChangeDate={onChangeDate} lang={lang} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Water Tracker Column */}
        <section className="rounded-3xl border border-[#E2ECE6] bg-white p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0F261A]">{t.nutrition.waterSection}</h2>
              <p className="mt-0.5 text-xs text-[#5A7566]">
                {t.nutrition.waterGoal}:{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {settings.waterGoalMl} ml
                </span>
              </p>
            </div>
            <span className="font-mono text-2xl font-bold tabular-nums text-[#15803D]">
              {waterPct}%
            </span>
          </div>

          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-bold tabular-nums text-[#0F261A]">
                {totalWaterMl}{' '}
                <span className="text-base font-medium text-[#5A7566]">ml</span>
              </span>
              <span className="text-xs font-medium tabular-nums text-[#5A7566]">
                {(totalWaterMl / 1000).toFixed(2)} L
              </span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E8F2EC]">
              <div
                className="h-full rounded-full bg-[#15803D] transition-all duration-300"
                style={{width: `${Math.min(100, waterPct)}%`}}
              />
            </div>
          </div>

          {/* Quick-Add Buttons: 150 ml, 250 ml, 500 ml + Custom */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
            {QUICK_WATER_AMOUNTS.map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => handleQuickAddWater(ml)}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#15803D] px-3 text-sm font-semibold text-white transition-transform hover:bg-[#166534] active:scale-[0.97]"
              >
                <Droplets className="h-4 w-4 shrink-0" />
                <span className="tabular-nums">+{ml} ml</span>
              </button>
            ))}
            <button
              type="button"
              onClick={openCustomWater}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[#CBE2D3] bg-[#F3FAF5] px-3 text-sm font-semibold text-[#14532D] transition-colors hover:bg-[#E4F4E9] active:scale-[0.97]"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>{t.nutrition.customAmount}</span>
            </button>
          </div>

          {/* Water Log History for Date */}
          <div className="mt-5 border-t border-[#EFF5F1] pt-4">
            <h3 className="text-xs font-bold text-[#355243]">
              {t.nutrition.waterLogTitle}{' '}
              <span className="font-normal tabular-nums text-[#5A7566]">
                ({waterEntries.length})
              </span>
            </h3>

            {waterEntries.length === 0 ? (
              <p className="mt-3 text-sm text-[#5A7566]">{t.nutrition.noWaterYet}</p>
            ) : (
              <ul className="mt-2 divide-y divide-[#EFF5F1]">
                {waterEntries.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold tabular-nums text-[#0F261A]">
                        {entry.amountMl} ml
                      </p>
                      <p className="text-xs tabular-nums text-[#5A7566]">
                        {formatTimestampTime(entry.timestamp, lang)}
                      </p>
                    </div>
                    <div className="flex items-center">
                      <button
                        type="button"
                        onClick={() => openEditWater(entry)}
                        aria-label={t.common.edit}
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5A7566] hover:bg-[#EEF5F0] hover:text-[#0F261A]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteWater(entry.id)}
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
          </div>
        </section>

        {/* Vegetarian Meals Column */}
        <section className="rounded-3xl border border-[#E2ECE6] bg-white lg:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-[#EDF3EF] px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-[#0F261A]">{t.nutrition.vegMealsSection}</h2>
              <p className="mt-0.5 text-xs tabular-nums text-[#5A7566]">
                {t.nutrition.totalMeals}: {mealEntries.length}
                {mealStats.hasCalories && ` · ${mealStats.calories} kcal`}
                {mealStats.hasProtein && ` · ${mealStats.protein}g ${t.nutrition.totalProtein}`}
              </p>
            </div>
            <button
              type="button"
              onClick={openAddMeal}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>{t.nutrition.addMeal}</span>
            </button>
          </div>

          {mealEntries.length === 0 ? (
            <div className="flex flex-col items-center px-5 py-12 text-center">
              <Utensils className="h-8 w-8 text-[#A7C4B3]" />
              <p className="mt-3 max-w-xs text-sm text-[#5A7566]">{t.nutrition.noMealsYet}</p>
              <button
                type="button"
                onClick={openAddMeal}
                className="mt-4 min-h-[44px] rounded-xl border border-[#CBE2D3] bg-[#F3FAF5] px-4 text-sm font-semibold text-[#14532D] hover:bg-[#E4F4E9]"
              >
                {t.nutrition.addMeal}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFF5F1]">
              {mealEntries.map((meal) => (
                <li key={meal.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5A7566]">
                      <span className="font-semibold text-[#15803D]">
                        {t.nutrition.mealTypes[meal.mealType]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTimestampTime(meal.timestamp, lang)}</span>
                      {meal.calories != null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{meal.calories} kcal</span>
                        </>
                      )}
                      {meal.proteinG != null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {meal.proteinG}g {t.nutrition.totalProtein}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#0F261A]">{meal.name}</p>
                    {meal.portion && (
                      <p className="mt-0.5 text-xs text-[#4A6356]">{meal.portion}</p>
                    )}
                    {meal.notes && (
                      <p className="mt-1 text-xs text-[#647D70]">{meal.notes}</p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() => openEditMeal(meal)}
                      aria-label={t.common.edit}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5A7566] hover:bg-[#EEF5F0] hover:text-[#0F261A]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMeal(meal.id)}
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

      {/* Add / Edit Water Sheet */}
      <BottomSheet
        open={waterSheetOpen}
        title={editingWater ? t.nutrition.editWater : t.nutrition.customAmount}
        onClose={() => setWaterSheetOpen(false)}
      >
        <form onSubmit={handleSaveWaterForm} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
              {t.nutrition.amountMl}
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={10}
              max={5000}
              required
              value={waterAmountInput}
              onChange={(e) => setWaterAmountInput(e.target.value)}
              placeholder={t.nutrition.customPlaceholder}
              className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 font-mono text-base tabular-nums text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setWaterSheetOpen(false)}
              className="min-h-[48px] flex-1 rounded-xl border border-[#D4E3DA] text-sm font-semibold text-[#355243]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[48px] flex-1 rounded-xl bg-[#15803D] text-sm font-semibold text-white hover:bg-[#166534]"
            >
              {editingWater ? t.common.update : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Add / Edit Meal Sheet */}
      <BottomSheet
        open={mealSheetOpen}
        title={editingMeal ? t.nutrition.editMeal : t.nutrition.addMeal}
        onClose={() => setMealSheetOpen(false)}
      >
        <form onSubmit={handleSaveMealForm} className="space-y-4">
          {/* Meal Type Segmented Selector */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
              {t.nutrition.mealType}
            </label>
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#EEF5F0] p-1">
              {MEAL_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setMealType(type)}
                  className={`min-h-[40px] rounded-lg px-1.5 text-xs font-semibold transition-colors ${
                    mealType === type
                      ? 'bg-white text-[#14532D] shadow-xs'
                      : 'text-[#4A6356] hover:text-[#0F261A]'
                  }`}
                >
                  {t.nutrition.mealTypes[type]}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Vegetarian Presets (pre-fill form only) */}
          {!editingMeal && (
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#355243]">
                {t.nutrition.quickTemplates}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {VEG_MEAL_SUGGESTIONS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="min-h-[36px] rounded-lg border border-[#D4E3DA] bg-[#F7FAF8] px-2.5 text-xs font-medium text-[#214231] transition-colors hover:border-[#15803D] hover:bg-[#EAF6EE]"
                  >
                    {lang === 'hi' ? preset.nameHi : preset.nameEn}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
              {t.nutrition.mealName}
            </label>
            <input
              type="text"
              required
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              placeholder={t.nutrition.mealNamePlaceholder}
              className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 text-sm text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
              {t.nutrition.portion}
            </label>
            <input
              type="text"
              value={mealPortion}
              onChange={(e) => setMealPortion(e.target.value)}
              placeholder={t.nutrition.portionPlaceholder}
              className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 text-sm text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
                {t.nutrition.calories} ({t.common.optional})
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={4000}
                value={mealCalories}
                onChange={(e) => setMealCalories(e.target.value)}
                placeholder="0"
                className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 font-mono text-sm tabular-nums text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
                {t.nutrition.protein} ({t.common.optional})
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={250}
                value={mealProtein}
                onChange={(e) => setMealProtein(e.target.value)}
                placeholder="0"
                className="h-12 w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] px-3.5 font-mono text-sm tabular-nums text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#355243]">
              {t.common.notes} ({t.common.optional})
            </label>
            <textarea
              rows={2}
              value={mealNotes}
              onChange={(e) => setMealNotes(e.target.value)}
              placeholder={t.nutrition.mealNotesPlaceholder}
              className="w-full rounded-xl border border-[#D4E3DA] bg-[#F9FCFA] p-3 text-sm text-[#0F261A] focus:border-[#15803D] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setMealSheetOpen(false)}
              className="min-h-[48px] flex-1 rounded-xl border border-[#D4E3DA] text-sm font-semibold text-[#355243]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[48px] flex-1 rounded-xl bg-[#15803D] text-sm font-semibold text-white hover:bg-[#166534]"
            >
              {editingMeal ? t.common.update : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
