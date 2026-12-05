import React from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import type {Language} from '../types';
import {TRANSLATIONS} from '../i18n/translations';
import {formatDisplayDate, getTodayDateString, shiftDateKey} from '../utils/date';

interface DateNavigatorProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  lang: Language;
}

export const DateNavigator: React.FC<DateNavigatorProps> = ({
  selectedDate,
  onChangeDate,
  lang,
}) => {
  const t = TRANSLATIONS[lang];
  const today = getTodayDateString();
  const isToday = selectedDate === today;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2ECE6] bg-white px-2 py-1.5">
      <button
        type="button"
        onClick={() => onChangeDate(shiftDateKey(selectedDate, -1))}
        aria-label={t.common.previousDay}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#355243] transition-colors hover:bg-[#EEF5F0] active:scale-95"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      <div className="flex min-w-0 flex-1 flex-col items-center text-center">
        <span className="truncate text-sm font-semibold text-[#0F261A]">
          {formatDisplayDate(selectedDate, lang)}
        </span>
        {!isToday && (
          <button
            type="button"
            onClick={() => onChangeDate(today)}
            className="mt-0.5 text-xs font-semibold text-[#15803D] underline-offset-2 hover:underline"
          >
            {t.common.backToToday}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onChangeDate(shiftDateKey(selectedDate, 1))}
        disabled={isToday}
        aria-label={t.common.nextDay}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
          isToday
            ? 'cursor-not-allowed text-[#C1D4C8]'
            : 'text-[#355243] hover:bg-[#EEF5F0] active:scale-95'
        }`}
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
};
