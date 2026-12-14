import React, { useEffect, useRef } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Crosshair,
  Keyboard,
  ListChecks,
  RotateCcw,
} from 'lucide-react';
import type {
  QuizQuestion,
  RoundKind,
  UserMapClick,
  ValidationResult,
} from '../types/map';

interface ExamDeckProps {
  roundKind: RoundKind;
  question: QuizQuestion;
  questionIndex: number;
  totalQuestions: number;
  score: number;
  streak: number;
  userClick: UserMapClick | null;
  typedAnswer: string;
  useMcq: boolean;
  validationResult: ValidationResult | null;
  onTypedAnswerChange: (value: string) => void;
  onToggleMcq: (useMcq: boolean) => void;
  onSubmit: () => void;
  onNext: () => void;
  onRestartRound: () => void;
}

const TYPE_DESCRIPTORS: Record<QuizQuestion['type'], string> = {
  type1: 'Type 1 · Direct Locate',
  type2: 'Type 2 · State / Region Clue + Name',
  type3: 'Type 3 · Feature / Event Clue + Name',
};

export const ExamDeck: React.FC<ExamDeckProps> = ({
  roundKind,
  question,
  questionIndex,
  totalQuestions,
  score,
  streak,
  userClick,
  typedAnswer,
  useMcq,
  validationResult,
  onTypedAnswerChange,
  onToggleMcq,
  onSubmit,
  onNext,
  onRestartRound,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const needsMapClick = question.interaction !== 'soil-map-to-name';
  const needsName =
    question.interaction === 'locate-and-name-point' ||
    question.interaction === 'locate-and-name-crop-state' ||
    question.interaction === 'soil-map-to-name' ||
    question.interaction === 'soil-clue-locate-name';

  const canSubmit =
    !validationResult &&
    (!needsMapClick || !!userClick) &&
    (!needsName || typedAnswer.trim().length > 0);

  // Focus text input when moving to a naming question in type mode
  useEffect(() => {
    if (needsName && !useMcq && !validationResult) {
      inputRef.current?.focus();
    }
  }, [question.id, needsName, useMcq, validationResult]);

  // Enter key shortcut to submit or advance
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      if (validationResult) {
        e.preventDefault();
        onNext();
      } else if (canSubmit && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        onSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [validationResult, canSubmit, onNext, onSubmit]);

  const progressPct = Math.round(
    ((questionIndex + (validationResult ? 1 : 0)) / Math.max(1, totalQuestions)) * 100
  );

  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 gap-4">
      {/* Live Progress, Score & Streak Bar */}
      <div className="space-y-2.5 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
            {roundKind === 'board-mock' ? '5-Mark Board Mock' : 'Practice Round'}
          </div>
          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300 font-mono-tabular">
            <span>
              Q {questionIndex + 1}/{totalQuestions}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              |
            </span>
            <span data-testid="live-score">Score {score}</span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              |
            </span>
            <span data-testid="live-streak">Streak {streak}</span>
          </div>
        </div>
        <div
          className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Round progress"
        >
          <div
            className="h-full bg-teal-600 dark:bg-teal-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Question Metadata & Prompt */}
      <div className="space-y-2">
        <div className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium text-teal-700 dark:text-teal-400">
            {question.subject === 'history' ? 'History' : 'Geography'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{TYPE_DESCRIPTORS[question.type]}</span>
        </div>

        <h2
          data-testid="question-prompt"
          className="font-display text-xl sm:text-[22px] font-semibold text-slate-900 dark:text-slate-50 leading-snug text-balance"
        >
          {question.prompt}
        </h2>

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          {question.helperText}
        </p>
      </div>

      {/* Step 1: Map Click Indicator (never leaks state name during active exam!) */}
      {needsMapClick && !validationResult && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 flex items-center gap-2.5 text-xs transition-colors ${
            userClick
              ? 'bg-teal-50/70 dark:bg-teal-950/35 border-teal-300 dark:border-teal-800 text-teal-900 dark:text-teal-100'
              : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Crosshair className="w-4 h-4 shrink-0 text-teal-600 dark:text-teal-400" />
          <span>
            {userClick
              ? 'Spot marked on the map. Click anywhere else to adjust before checking.'
              : 'Step 1: Click the general state or region on the India map.'}
          </span>
        </div>
      )}

      {/* Step 2: Name Input OR Multiple Choice Toggle */}
      {needsName && !validationResult && (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="map-answer-input"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {needsMapClick ? 'Step 2: Enter or select the name' : 'Enter or select the soil type'}
            </label>

            {question.choices && question.choices.length > 0 && (
              <div
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                role="group"
                aria-label="Answer input format"
              >
                <button
                  type="button"
                  onClick={() => onToggleMcq(false)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                    !useMcq
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Keyboard className="w-3 h-3" />
                  <span>Type</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleMcq(true)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                    useMcq
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <ListChecks className="w-3 h-3" />
                  <span>Choices</span>
                </button>
              </div>
            )}
          </div>

          {!useMcq ? (
            <div className="space-y-1.5">
              <input
                ref={inputRef}
                id="map-answer-input"
                type="text"
                value={typedAnswer}
                onChange={(e) => onTypedAnswerChange(e.target.value)}
                placeholder="Type your syllabus answer (spelling tolerant)..."
                autoComplete="off"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-500"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Minor spelling mistakes, common aliases (e.g. Cochin, Regur, Orissa), and state abbreviations are accepted.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label="Multiple choice options">
              {(question.choices ?? []).map((choice) => {
                const selected = typedAnswer === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onTypedAnswerChange(choice)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-lg border text-left text-sm font-medium transition-colors ${
                      selected
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-teal-600 dark:border-teal-600'
                        : 'bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Submit Action (before answering) */}
      {!validationResult && (
        <div className="pt-1 flex items-center gap-2.5">
          <button
            type="button"
            disabled={!canSubmit}
            onClick={onSubmit}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-500 dark:bg-teal-600 dark:hover:bg-teal-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 text-white text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            Check Answer
          </button>
          <button
            type="button"
            onClick={onRestartRound}
            aria-label="Restart round with fresh questions"
            title="New questions"
            className="min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Post-Submit Encouraging Feedback & Syllabus Reveal */}
      {validationResult && (
        <div
          data-testid="answer-feedback"
          className={`rounded-lg border p-4 space-y-3 ${
            validationResult.isCorrect
              ? 'bg-emerald-50/75 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/80'
              : 'bg-rose-50/75 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/80'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {validationResult.isCorrect ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  className={`text-sm font-bold ${
                    validationResult.isCorrect
                      ? 'text-emerald-900 dark:text-emerald-100'
                      : 'text-rose-900 dark:text-rose-100'
                  }`}
                >
                  {validationResult.feedbackTitle}
                </h3>
                {typeof validationResult.distanceKm === 'number' && (
                  <span className="text-xs font-mono-tabular text-slate-600 dark:text-slate-300">
                    ({validationResult.distanceKm} km from exact pin)
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {validationResult.feedbackMessage}
              </p>
            </div>
          </div>

          {/* All Valid Syllabus Matches */}
          <div className="pt-2.5 border-t border-black/10 dark:border-white/10 space-y-1.5">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              {question.allSyllabusMatches.length > 1
                ? 'All Valid NCERT Syllabus Matches'
                : 'Syllabus Answer'}
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              {question.allSyllabusMatches.join(' · ')}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {question.explanation}
            </p>
          </div>

          <button
            type="button"
            onClick={onNext}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <span>
              {questionIndex + 1 < totalQuestions
                ? 'Next Question'
                : 'View Round Summary'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quiet bottom helper on forgiving grading */}
      <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
        Forgiving Board Grading: Clicking the target state, border region, river corridor, or general vicinity (~165 km) counts — exact coordinates are never required.
      </div>
    </div>
  );
};
