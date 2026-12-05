import React, {useMemo, useState} from 'react';
import type {
  HealthEntry,
  Language,
  MealEntry,
  RoutineItem,
  RoutineLog,
  StudySession,
  UserSettings,
  WaterEntry,
} from '../types';
import {TRANSLATIONS} from '../i18n/translations';
import {formatShortDate, formatWeekdayShort, getLastNDates} from '../utils/date';

interface ReportsViewProps {
  lang: Language;
  settings: UserSettings;
  routineItems: RoutineItem[];
  routineLogs: RoutineLog[];
  waterEntries: WaterEntry[];
  mealEntries: MealEntry[];
  healthEntries: HealthEntry[];
  studySessions: StudySession[];
}

interface BarPoint {
  date: string;
  label: string;
  value: number;
}

const MiniBarChart: React.FC<{
  data: BarPoint[];
  maxVal: number;
  goalVal?: number;
  unit: string;
  range: 7 | 30;
}> = ({data, maxVal, goalVal, unit, range}) => {
  const safeMax = Math.max(maxVal, goalVal ?? 0, 1);
  const width = 340;
  const height = 132;
  const padTop = 12;
  const padBottom = 24;
  const chartH = height - padTop - padBottom;
  const gap = range === 7 ? 10 : 3;
  const barW = Math.max(4, (width - gap * (data.length - 1)) / data.length);
  const goalY =
    goalVal && goalVal > 0 ? padTop + chartH - (Math.min(goalVal, safeMax) / safeMax) * chartH : null;

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-36 w-full"
        role="img"
        aria-label={`Daily ${unit} chart`}
      >
        {/* Subtle horizontal baseline */}
        <line
          x1={0}
          y1={padTop + chartH}
          x2={width}
          y2={padTop + chartH}
          stroke="#E2ECE6"
          strokeWidth={1}
        />

        {/* Optional target line */}
        {goalY !== null && (
          <line
            x1={0}
            y1={goalY}
            x2={width}
            y2={goalY}
            stroke="#15803D"
            strokeWidth={1}
            strokeDasharray="4 4"
            strokeOpacity={0.45}
          />
        )}

        {data.map((pt, idx) => {
          const x = idx * (barW + gap);
          const barH = pt.value > 0 ? Math.max(3, (pt.value / safeMax) * chartH) : 2;
          const y = padTop + chartH - barH;
          const metGoal = goalVal ? pt.value >= goalVal : pt.value > 0;
          const showLabel =
            range === 7 || idx === 0 || idx === Math.floor(data.length / 2) || idx === data.length - 1;

          return (
            <g key={pt.date}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={range === 7 ? 5 : 2}
                fill={pt.value === 0 ? '#E6EFEA' : metGoal ? '#15803D' : '#6DB686'}
              >
                <title>
                  {pt.date}: {pt.value} {unit}
                </title>
              </rect>
              {showLabel && (
                <text
                  x={x + barW / 2}
                  y={height - 6}
                  textAnchor="middle"
                  fill="#5A7566"
                  fontSize="10"
                  fontFamily="var(--font-sans)"
                >
                  {pt.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

const WeightLineChart: React.FC<{points: Array<{date: string; label: string; weight: number}>}> = ({
  points,
}) => {
  const width = 340;
  const height = 128;
  const padX = 20;
  const padTop = 16;
  const padBottom = 24;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const weights = points.map((p) => p.weight);
  const minW = Math.min(...weights);
  const maxW = Math.max(...weights);
  const spread = Math.max(1, maxW - minW);

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1 ? width / 2 : padX + (idx / (points.length - 1)) * chartW;
    const y = padTop + chartH - ((p.weight - (minW - spread * 0.15)) / (spread * 1.3)) * chartH;
    return {...p, x, y};
  });

  const pathD = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-32 w-full" role="img" aria-label="Weight trend">
      <line
        x1={padX}
        y1={padTop + chartH}
        x2={width - padX}
        y2={padTop + chartH}
        stroke="#E2ECE6"
        strokeWidth={1}
      />
      {coords.length > 1 && (
        <path
          d={pathD}
          fill="none"
          stroke="#15803D"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {coords.map((c, idx) => {
        const showLabel =
          coords.length <= 6 || idx === 0 || idx === coords.length - 1;
        return (
          <g key={c.date}>
            <circle cx={c.x} cy={c.y} r={4} fill="#15803D" stroke="#FFFFFF" strokeWidth={2}>
              <title>
                {c.date}: {c.weight} kg
              </title>
            </circle>
            {showLabel && (
              <text
                x={c.x}
                y={height - 6}
                textAnchor="middle"
                fill="#5A7566"
                fontSize="10"
              >
                {c.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

export const ReportsView: React.FC<ReportsViewProps> = ({
  lang,
  settings,
  routineItems,
  routineLogs,
  waterEntries,
  mealEntries,
  healthEntries,
  studySessions,
}) => {
  const t = TRANSLATIONS[lang];
  const [range, setRange] = useState<7 | 30>(7);

  const dates = useMemo(() => getLastNDates(range), [range]);
  const dateSet = useMemo(() => new Set(dates), [dates]);

  const analytics = useMemo(() => {
    const routineTotalSlots = Math.max(1, routineItems.length);
    const routineByDate = new Map<string, number>();
    for (const log of routineLogs) {
      if (log.completed && dateSet.has(log.date)) {
        routineByDate.set(log.date, (routineByDate.get(log.date) || 0) + 1);
      }
    }

    const waterByDate = new Map<string, number>();
    for (const w of waterEntries) {
      if (dateSet.has(w.date)) {
        waterByDate.set(w.date, (waterByDate.get(w.date) || 0) + w.amountMl);
      }
    }

    const studyByDate = new Map<string, number>();
    for (const s of studySessions) {
      if (dateSet.has(s.date)) {
        studyByDate.set(s.date, (studyByDate.get(s.date) || 0) + s.durationMinutes);
      }
    }

    const periodMeals = mealEntries.filter((m) => dateSet.has(m.date));
    const mealDates = new Set(periodMeals.map((m) => m.date));
    const calMeals = periodMeals.filter((m) => typeof m.calories === 'number');
    const protMeals = periodMeals.filter((m) => typeof m.proteinG === 'number');

    const periodHealth = healthEntries
      .filter((h) => dateSet.has(h.date))
      .sort((a, b) => a.date.localeCompare(b.date));

    const routineSeries: BarPoint[] = dates.map((date) => {
      const done = routineByDate.get(date) || 0;
      const pct = Math.min(100, Math.round((done / routineTotalSlots) * 100));
      return {
        date,
        label: range === 7 ? formatWeekdayShort(date, lang) : formatShortDate(date, lang),
        value: pct,
      };
    });

    const routineActiveDays = routineSeries.filter((d) => d.value > 0).length;
    const routineAvgPct =
      routineActiveDays > 0
        ? Math.round(routineSeries.reduce((s, d) => s + d.value, 0) / routineActiveDays)
        : 0;

    const waterSeries: BarPoint[] = dates.map((date) => ({
      date,
      label: range === 7 ? formatWeekdayShort(date, lang) : formatShortDate(date, lang),
      value: waterByDate.get(date) || 0,
    }));
    const waterActiveDays = waterSeries.filter((d) => d.value > 0).length;
    const waterTotalMl = waterSeries.reduce((s, d) => s + d.value, 0);
    const waterAvgMl = waterActiveDays > 0 ? Math.round(waterTotalMl / waterActiveDays) : 0;
    const waterGoalDays = waterSeries.filter((d) => d.value >= settings.waterGoalMl).length;

    const studySeries: BarPoint[] = dates.map((date) => {
      const mins = studyByDate.get(date) || 0;
      return {
        date,
        label: range === 7 ? formatWeekdayShort(date, lang) : formatShortDate(date, lang),
        value: Math.round((mins / 60) * 10) / 10,
      };
    });
    const studyActiveDays = studySeries.filter((d) => d.value > 0).length;
    const totalStudyMins = Array.from(studyByDate.values()).reduce((s, m) => s + m, 0);
    const totalStudyHours = Math.round((totalStudyMins / 60) * 10) / 10;
    const avgStudyHours =
      studyActiveDays > 0 ? Math.round((totalStudyMins / 60 / studyActiveDays) * 10) / 10 : 0;

    // Health averages
    const healthCount = periodHealth.length;
    const avgOf = (key: 'appetite' | 'digestion' | 'mood' | 'energy') =>
      healthCount > 0
        ? (periodHealth.reduce((s, h) => s + h[key], 0) / healthCount).toFixed(1)
        : '—';

    const normalBowelDays = periodHealth.filter((h) => h.bowelMovement === 'normal').length;
    const weightPoints = periodHealth
      .filter((h) => h.weightKg != null)
      .map((h) => ({
        date: h.date,
        label: formatShortDate(h.date, lang),
        weight: h.weightKg as number,
      }));

    const latestWeight = weightPoints.length > 0 ? weightPoints[weightPoints.length - 1].weight : null;
    const weightDelta =
      weightPoints.length >= 2
        ? Math.round((weightPoints[weightPoints.length - 1].weight - weightPoints[0].weight) * 10) / 10
        : null;

    // Meal day averages
    const totalCal = calMeals.reduce((s, m) => s + (m.calories || 0), 0);
    const totalProt = protMeals.reduce((s, m) => s + (m.proteinG || 0), 0);
    const calDayCount = new Set(calMeals.map((m) => m.date)).size;
    const protDayCount = new Set(protMeals.map((m) => m.date)).size;

    return {
      routineSeries,
      routineActiveDays,
      routineAvgPct,
      waterSeries,
      waterActiveDays,
      waterTotalMl,
      waterAvgMl,
      waterGoalDays,
      studySeries,
      studyActiveDays,
      totalStudyHours,
      avgStudyHours,
      periodMealsCount: periodMeals.length,
      mealActiveDays: mealDates.size,
      avgMealsPerLoggedDay:
        mealDates.size > 0 ? (periodMeals.length / mealDates.size).toFixed(1) : '0',
      avgCaloriesPerDay: calDayCount > 0 ? Math.round(totalCal / calDayCount) : null,
      avgProteinPerDay: protDayCount > 0 ? Math.round(totalProt / protDayCount) : null,
      healthCount,
      avgAppetite: avgOf('appetite'),
      avgDigestion: avgOf('digestion'),
      avgMood: avgOf('mood'),
      avgEnergy: avgOf('energy'),
      normalBowelDays,
      weightPoints,
      latestWeight,
      weightDelta,
    };
  }, [
    dates,
    dateSet,
    routineItems.length,
    routineLogs,
    waterEntries,
    studySessions,
    mealEntries,
    healthEntries,
    range,
    lang,
    settings.waterGoalMl,
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F261A]">{t.reports.title}</h1>
          <p className="mt-0.5 text-sm text-[#4A6356]">{t.reports.subtitle(range)}</p>
        </div>

        {/* 7 Days / 30 Days Segmented Control */}
        <div className="inline-flex rounded-xl bg-[#E8F1EB] p-1">
          <button
            type="button"
            onClick={() => setRange(7)}
            className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
              range === 7
                ? 'bg-white text-[#14532D] shadow-xs'
                : 'text-[#4A6356] hover:text-[#0F261A]'
            }`}
          >
            {t.reports.range7}
          </button>
          <button
            type="button"
            onClick={() => setRange(30)}
            className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
              range === 30
                ? 'bg-white text-[#14532D] shadow-xs'
                : 'text-[#4A6356] hover:text-[#0F261A]'
            }`}
          >
            {t.reports.range30}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Routine Consistency */}
        <section className="rounded-3xl border border-[#E2ECE6] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base font-bold text-[#0F261A]">{t.reports.routineCard}</h2>
            <span className="text-xs tabular-nums text-[#5A7566]">
              {analytics.routineActiveDays}/{range} {t.reports.daysSuffix}
            </span>
          </div>

          {analytics.routineActiveDays === 0 ? (
            <p className="mt-6 text-sm text-[#5A7566]">{t.reports.noRoutineData}</p>
          ) : (
            <>
              <div className="mt-3 flex items-baseline gap-6">
                <div>
                  <p className="text-xs text-[#5A7566]">{t.reports.avgCompletion}</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#15803D]">
                    {analytics.routineAvgPct}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5A7566]">{t.reports.activeDays}</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#0F261A]">
                    {analytics.routineActiveDays}
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <MiniBarChart
                  data={analytics.routineSeries}
                  maxVal={100}
                  goalVal={80}
                  unit="%"
                  range={range}
                />
              </div>
            </>
          )}
        </section>

        {/* Hydration Report */}
        <section className="rounded-3xl border border-[#E2ECE6] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base font-bold text-[#0F261A]">{t.reports.waterCard}</h2>
            <span className="text-xs tabular-nums text-[#5A7566]">
              {t.reports.goalMetDays}: {analytics.waterGoalDays}/{range}
            </span>
          </div>

          {analytics.waterActiveDays === 0 ? (
            <p className="mt-6 text-sm text-[#5A7566]">{t.reports.noWaterData}</p>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap items-baseline gap-6">
                <div>
                  <p className="text-xs text-[#5A7566]">{t.reports.avgDailyWater}</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#15803D]">
                    {analytics.waterAvgMl} ml
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5A7566]">{t.reports.totalLitres}</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#0F261A]">
                    {(analytics.waterTotalMl / 1000).toFixed(1)} L
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <MiniBarChart
                  data={analytics.waterSeries}
                  maxVal={Math.max(...analytics.waterSeries.map((d) => d.value), settings.waterGoalMl)}
                  goalVal={settings.waterGoalMl}
                  unit="ml"
                  range={range}
                />
              </div>
            </>
          )}
        </section>

        {/* Study Hours Report */}
        <section className="rounded-3xl border border-[#E2ECE6] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base font-bold text-[#0F261A]">{t.reports.studyCard}</h2>
            <span className="text-xs tabular-nums text-[#5A7566]">
              {analytics.studyActiveDays}/{range} {t.reports.daysSuffix}
            </span>
          </div>

          {analytics.studyActiveDays === 0 ? (
            <p className="mt-6 text-sm text-[#5A7566]">{t.reports.noStudyData}</p>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap items-baseline gap-6">
                <div>
                  <p className="text-xs text-[#5A7566]">{t.reports.totalStudy}</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#15803D]">
                    {analytics.totalStudyHours}h
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5A7566]">{t.reports.avgStudy}</p>
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#0F261A]">
                    {analytics.avgStudyHours}h
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <MiniBarChart
                  data={analytics.studySeries}
                  maxVal={Math.max(...analytics.studySeries.map((d) => d.value), settings.studyGoalHours)}
                  goalVal={settings.studyGoalHours}
                  unit="h"
                  range={range}
                />
              </div>
            </>
          )}
        </section>

        {/* Vegetarian Nutrition Summary */}
        <section className="rounded-3xl border border-[#E2ECE6] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base font-bold text-[#0F261A]">{t.reports.nutritionCard}</h2>
            <span className="text-xs tabular-nums text-[#5A7566]">
              {analytics.mealActiveDays}/{range} {t.reports.daysSuffix}
            </span>
          </div>

          {analytics.periodMealsCount === 0 ? (
            <p className="mt-6 text-sm text-[#5A7566]">{t.nutrition.noMealsYet}</p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#F7FAF8] p-3.5">
                <p className="text-xs text-[#5A7566]">{t.reports.totalMeals}</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F261A]">
                  {analytics.periodMealsCount}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F7FAF8] p-3.5">
                <p className="text-xs text-[#5A7566]">{t.reports.avgMealsDay}</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#15803D]">
                  {analytics.avgMealsPerLoggedDay}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F7FAF8] p-3.5">
                <p className="text-xs text-[#5A7566]">{t.reports.avgCalories}</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F261A]">
                  {analytics.avgCaloriesPerDay != null ? `${analytics.avgCaloriesPerDay} kcal` : '—'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F7FAF8] p-3.5">
                <p className="text-xs text-[#5A7566]">{t.reports.avgProtein}</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F261A]">
                  {analytics.avgProteinPerDay != null ? `${analytics.avgProteinPerDay} g` : '—'}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Health & Weight Trend (Full Width on Desktop) */}
        <section className="rounded-3xl border border-[#E2ECE6] bg-white p-5 lg:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base font-bold text-[#0F261A]">{t.reports.healthCard}</h2>
            <span className="text-xs tabular-nums text-[#5A7566]">
              {t.reports.checkInsCount}: {analytics.healthCount}/{range}
            </span>
          </div>

          {analytics.healthCount === 0 ? (
            <p className="mt-5 text-sm text-[#5A7566]">{t.reports.noHealthData}</p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 lg:col-span-7">
                <div className="rounded-2xl bg-[#F7FAF8] p-3.5">
                  <p className="text-xs text-[#5A7566]">{t.health.appetite}</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F261A]">
                    {analytics.avgAppetite}
                    <span className="text-xs font-normal text-[#5A7566]">/5</span>
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F7FAF8] p-3.5">
                  <p className="text-xs text-[#5A7566]">{t.health.digestion}</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F261A]">
                    {analytics.avgDigestion}
                    <span className="text-xs font-normal text-[#5A7566]">/5</span>
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F7FAF8] p-3.5">
                  <p className="text-xs text-[#5A7566]">{t.health.mood}</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F261A]">
                    {analytics.avgMood}
                    <span className="text-xs font-normal text-[#5A7566]">/5</span>
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F7FAF8] p-3.5">
                  <p className="text-xs text-[#5A7566]">{t.health.energy}</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F261A]">
                    {analytics.avgEnergy}
                    <span className="text-xs font-normal text-[#5A7566]">/5</span>
                  </p>
                </div>
                <div className="col-span-2 rounded-2xl bg-[#F7FAF8] p-3.5 sm:col-span-1">
                  <p className="text-xs text-[#5A7566]">{t.reports.bowelNormalRate}</p>
                  <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#15803D]">
                    {analytics.normalBowelDays}/{analytics.healthCount}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5">
                {analytics.weightPoints.length === 0 ? (
                  <p className="text-sm text-[#5A7566]">{t.reports.noWeightData}</p>
                ) : (
                  <div>
                    <div className="mb-2 flex items-baseline justify-between gap-2">
                      <div>
                        <span className="text-xs text-[#5A7566]">{t.reports.latestWeight}: </span>
                        <span className="font-mono text-base font-bold tabular-nums text-[#0F261A]">
                          {analytics.latestWeight} kg
                        </span>
                      </div>
                      {analytics.weightDelta !== null && (
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#15803D]">
                          {t.reports.weightChange}:{' '}
                          {analytics.weightDelta > 0
                            ? `+${analytics.weightDelta}`
                            : analytics.weightDelta}{' '}
                          kg
                        </span>
                      )}
                    </div>
                    <WeightLineChart points={analytics.weightPoints} />
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
