import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import type { AttemptRecord, RoundKind } from '../types/map';

interface RoundSummaryProps {
  roundKind: RoundKind;
  attempts: AttemptRecord[];
  bestStreakInRound: number;
  selectedReviewIndex: number;
  onSelectReviewIndex: (index: number) => void;
  onStartBoardMock: () => void;
  onStartPractice: () => void;
  onOpenStudyMode: () => void;
}

export const RoundSummary: React.FC<RoundSummaryProps> = ({
  roundKind,
  attempts,
  bestStreakInRound,
  selectedReviewIndex,
  onSelectReviewIndex,
  onStartBoardMock,
  onStartPractice,
  onOpenStudyMode,
}) => {
  const mistakes = useMemo(
    () =>
      attempts
        .map((attempt, index) => ({ attempt, index }))
        .filter(({ attempt }) => !attempt.result.isCorrect),
    [attempts]
  );

  const [tab, setTab] = useState<'mistakes' | 'all'>(
    mistakes.length > 0 ? 'mistakes' : 'all'
  );

  const total = attempts.length;
  const correctCount = attempts.filter((a) => a.result.isCorrect).length;
  const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  const historyAttempts = attempts.filter(
    (a) => a.question.subject === 'history'
  );
  const geoAttempts = attempts.filter(
    (a) => a.question.subject === 'geography'
  );

  const historyScore = historyAttempts.filter((a) => a.result.isCorrect).length;
  const geoScore = geoAttempts.filter((a) => a.result.isCorrect).length;

  const visibleList =
    tab === 'mistakes'
      ? mistakes
      : attempts.map((attempt, index) => ({ attempt, index }));

  const readinessMessage =
    accuracy === 100
      ? 'Full marks! You are board-exam ready across these locations.'
      : accuracy >= 80
        ? 'Strong accuracy — review any missed spots on the map to lock in full marks.'
        : accuracy >= 50
          ? 'Good foundation! Click any item below to compare your click with the actual location.'
          : 'Great practice run — inspect the map comparisons below and try Study Mode to reinforce states and rivers.';

  return (
    <div
      data-testid="round-summary"
      className="flex flex-col h-full min-h-0 overflow-hidden bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 gap-4"
    >
      {/* Top Score Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400">
          <Award className="w-4 h-4" />
          <span>
            {roundKind === 'board-mock'
              ? '5-Mark Board Mock Complete'
              : 'Practice Round Complete'}
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Round Summary
          </h2>
          <div className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {correctCount} / {total}
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          {readinessMessage}
        </p>

        {/* Clean Tabular Breakdown */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 px-3 py-2">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Accuracy
            </div>
            <div className="font-mono-tabular text-base font-semibold text-slate-900 dark:text-white">
              {accuracy}%
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 px-3 py-2">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Best Streak
            </div>
            <div className="font-mono-tabular text-base font-semibold text-slate-900 dark:text-white">
              {bestStreakInRound}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 px-3 py-2">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Hist / Geo
            </div>
            <div className="font-mono-tabular text-base font-semibold text-slate-900 dark:text-white">
              {historyScore}/{historyAttempts.length} · {geoScore}/{geoAttempts.length}
            </div>
          </div>
        </div>
      </div>

      {/* Review Mistakes / All Questions Switcher */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div
          className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          role="tablist"
          aria-label="Review filter"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'mistakes'}
            onClick={() => {
              setTab('mistakes');
              if (mistakes.length > 0) {
                onSelectReviewIndex(mistakes[0].index);
              }
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              tab === 'mistakes'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Review Mistakes ({mistakes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'all'}
            onClick={() => setTab('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              tab === 'all'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Questions ({total})
          </button>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
          Select to inspect on map
        </span>
      </div>

      {/* Interactive Attempt List synced with Map */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1 max-h-[280px] lg:max-h-none">
        {visibleList.length === 0 ? (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 text-center space-y-1">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">
              Zero mistakes in this round!
            </p>
            <p className="text-xs text-emerald-800 dark:text-emerald-300">
              Switch to &ldquo;All Questions&rdquo; to inspect any answer on the map.
            </p>
          </div>
        ) : (
          visibleList.map(({ attempt, index }) => {
            const active = selectedReviewIndex === index;
            return (
              <button
                key={`${attempt.question.id}-${index}`}
                type="button"
                onClick={() => onSelectReviewIndex(index)}
                className={`w-full text-left p-3 rounded-lg border space-y-1.5 ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-500 dark:border-teal-500'
                    : 'bg-slate-50/60 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {attempt.result.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    )}
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                      Q{index + 1}
                    </span>
                    <span className="text-slate-900 dark:text-slate-50">
                      {attempt.question.canonicalAnswerLabel}
                    </span>
                  </div>
                  <MapPin
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active
                        ? 'text-teal-600 dark:text-teal-400'
                        : 'text-slate-400'
                    }`}
                  />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  {attempt.question.prompt}
                </p>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                  {attempt.userClick && (
                    <span>
                      Clicked:{' '}
                      <strong className="font-medium text-slate-800 dark:text-slate-100">
                        {attempt.userClick.clickedState ?? 'Coastal / Offshore'}
                      </strong>
                    </span>
                  )}
                  {attempt.typedAnswer && (
                    <span>
                      Your answer:{' '}
                      <strong className="font-medium text-slate-800 dark:text-slate-100">
                        {attempt.typedAnswer}
                      </strong>
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Next Round Actions */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onStartBoardMock}
          className="min-h-[42px] px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Award className="w-3.5 h-3.5" />
          <span>New 5-Mark Board Mock</span>
        </button>
        <button
          type="button"
          onClick={onStartPractice}
          className="min-h-[42px] px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>New Practice Round</span>
        </button>
        <button
          type="button"
          onClick={onOpenStudyMode}
          className="sm:col-span-2 min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Switch to Study Mode</span>
        </button>
      </div>
    </div>
  );
};
