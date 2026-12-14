import React, { useCallback, useEffect, useState } from 'react';
import { Award, BookOpen, Compass, Globe2, Moon, Sun } from 'lucide-react';
import { ExamDeck } from './components/ExamDeck';
import { IndiaMap } from './components/IndiaMap';
import { RoundSummary } from './components/RoundSummary';
import { StudyDeck } from './components/StudyDeck';
import { CROP_ITEMS, MAP_POINTS, TOPICS } from './data/syllabus';
import type {
  AppMode,
  AttemptRecord,
  QuestionTypeFilter,
  QuizQuestion,
  RoundKind,
  TopicId,
  UserMapClick,
  ValidationResult,
} from './types/map';
import {
  generateBoardMockRound,
  generatePracticeRound,
} from './utils/questionGenerator';
import { validateQuestionAttempt } from './utils/validation';

const STORAGE_KEY = 'atlas10_progress_v1';

interface StoredProgress {
  darkMode: boolean;
  bestMockScore: number;
  bestStreak: number;
}

function loadStoredProgress(): StoredProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { darkMode: false, bestMockScore: 0, bestStreak: 0 };
    const parsed = JSON.parse(raw) as Partial<StoredProgress>;
    return {
      darkMode: Boolean(parsed.darkMode),
      bestMockScore: typeof parsed.bestMockScore === 'number' ? parsed.bestMockScore : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
    };
  } catch {
    return { darkMode: false, bestMockScore: 0, bestStreak: 0 };
  }
}

const QUESTION_TYPE_OPTIONS: { id: QuestionTypeFilter; label: string }[] = [
  { id: 'mixed', label: 'Mixed' },
  { id: 'type1', label: 'Type 1: Locate' },
  { id: 'type2', label: 'Type 2: State + Name' },
  { id: 'type3', label: 'Type 3: Clue + Name' },
];

export default function App() {
  const initialStored = loadStoredProgress();

  const [darkMode, setDarkMode] = useState<boolean>(initialStored.darkMode);
  const [bestMockScore, setBestMockScore] = useState<number>(initialStored.bestMockScore);
  const [bestStreak, setBestStreak] = useState<number>(initialStored.bestStreak);

  // Core Mode & Filters
  const [mode, setMode] = useState<AppMode>('exam');
  const [topic, setTopic] = useState<TopicId>('all');
  const [questionTypeFilter, setQuestionTypeFilter] =
    useState<QuestionTypeFilter>('mixed');

  // Study Mode Selection State
  const [selectedStudyPointId, setSelectedStudyPointId] = useState<string | null>(
    MAP_POINTS[5].id // Hirakud Dam default highlight when opening Study Mode
  );
  const [selectedStudyRiverId, setSelectedStudyRiverId] = useState<string | null>(null);
  const [selectedStudySoilId, setSelectedStudySoilId] = useState<string | null>('');
  const [selectedStudyCropId, setSelectedStudyCropId] = useState<string | null>(
    CROP_ITEMS[0].id
  );

  // Exam Mode Round State
  const [roundKind, setRoundKind] = useState<RoundKind>('practice');
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    generatePracticeRound('all', 'mixed', 8)
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [userClick, setUserClick] = useState<UserMapClick | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [useMcq, setUseMcq] = useState(false);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(
    null
  );
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreakInRound, setBestStreakInRound] = useState(0);
  const [roundComplete, setRoundComplete] = useState(false);
  const [selectedReviewIndex, setSelectedReviewIndex] = useState(0);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  // Persist lightweight progress to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ darkMode, bestMockScore, bestStreak })
      );
    } catch {
      // Ignore quota / storage errors
    }
  }, [darkMode, bestMockScore, bestStreak]);

  // Reflect live mode to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state =
      mode === 'study' ? 'study' : roundComplete ? 'summary' : 'playing';
  }, [mode, roundComplete]);

  const startPracticeRound = useCallback(
    (nextTopic: TopicId, nextTypeFilter: QuestionTypeFilter) => {
      const nextQuestions = generatePracticeRound(nextTopic, nextTypeFilter, 8);
      setMode('exam');
      setRoundKind('practice');
      setQuestions(nextQuestions);
      setQuestionIndex(0);
      setUserClick(null);
      setTypedAnswer('');
      setValidationResult(null);
      setAttempts([]);
      setScore(0);
      setStreak(0);
      setBestStreakInRound(0);
      setRoundComplete(false);
      setSelectedReviewIndex(0);
    },
    []
  );

  const startBoardMock = useCallback(() => {
    const mockQuestions = generateBoardMockRound();
    setMode('exam');
    setRoundKind('board-mock');
    setQuestions(mockQuestions);
    setQuestionIndex(0);
    setUserClick(null);
    setTypedAnswer('');
    setValidationResult(null);
    setAttempts([]);
    setScore(0);
    setStreak(0);
    setBestStreakInRound(0);
    setRoundComplete(false);
    setSelectedReviewIndex(0);
  }, []);

  const handleTopicChange = (nextTopic: TopicId) => {
    setTopic(nextTopic);
    if (nextTopic !== 'soils' && nextTopic !== 'crops') {
      const firstPt = MAP_POINTS.find((p) =>
        nextTopic === 'all'
          ? true
          : nextTopic === 'all-geography'
            ? p.subject === 'geography'
            : p.topic === nextTopic
      );
      setSelectedStudyPointId(firstPt?.id ?? null);
      setSelectedStudyRiverId(null);
    }
    if (mode === 'exam') {
      startPracticeRound(nextTopic, questionTypeFilter);
    }
  };

  const handleQuestionTypeChange = (nextType: QuestionTypeFilter) => {
    setQuestionTypeFilter(nextType);
    if (mode === 'exam') {
      startPracticeRound(topic, nextType);
    }
  };

  const activeQuestion: QuizQuestion | null = roundComplete
    ? attempts[selectedReviewIndex]?.question ?? null
    : questions[questionIndex] ?? null;

  const displayedClick: UserMapClick | null = roundComplete
    ? attempts[selectedReviewIndex]?.userClick ?? null
    : userClick;

  const displayedValidation: ValidationResult | null = roundComplete
    ? attempts[selectedReviewIndex]?.result ?? null
    : validationResult;

  const handleSubmitAnswer = () => {
    if (!activeQuestion || validationResult) return;
    const result = validateQuestionAttempt(activeQuestion, userClick, typedAnswer);
    setValidationResult(result);

    const nextScore = result.isCorrect ? score + 1 : score;
    const nextStreak = result.isCorrect ? streak + 1 : 0;
    const nextBestRoundStreak = Math.max(bestStreakInRound, nextStreak);

    setScore(nextScore);
    setStreak(nextStreak);
    setBestStreakInRound(nextBestRoundStreak);
    if (nextStreak > bestStreak) {
      setBestStreak(nextStreak);
    }

    const record: AttemptRecord = {
      question: activeQuestion,
      userClick,
      typedAnswer,
      usedMcq: useMcq,
      result,
    };
    setAttempts((prev) => [...prev, record]);
  };

  const handleNextQuestion = () => {
    if (questionIndex + 1 < questions.length) {
      setQuestionIndex((i) => i + 1);
      setUserClick(null);
      setTypedAnswer('');
      setValidationResult(null);
    } else {
      // Round complete! Select first mistake by default for Review Mistakes map highlight
      const firstMistakeIdx = attempts.findIndex((a) => !a.result.isCorrect);
      setSelectedReviewIndex(firstMistakeIdx >= 0 ? firstMistakeIdx : 0);
      if (roundKind === 'board-mock' && score > bestMockScore) {
        setBestMockScore(score);
      }
      setRoundComplete(true);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar (Clean single-row navigation & primary actions) */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 backdrop-blur-xs">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-13 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Brand wordmark */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Compass className="w-4 h-4 sm:w-5 sm:h-5 text-teal-700 dark:text-teal-400 shrink-0" />
            <span className="font-display text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Atlas 10
            </span>
          </div>

          {/* Zone 2: Study Mode vs. Exam Mode toggle */}
          <div
            role="tablist"
            aria-label="Practice mode"
            className="inline-flex items-center p-0.5 sm:p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'study'}
              onClick={() => setMode('study')}
              className={`px-2 sm:px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 ${
                mode === 'study'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 hidden sm:inline" />
              <span className="hidden sm:inline">Study Mode</span>
              <span className="sm:hidden">Study</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'exam'}
              onClick={() => setMode('exam')}
              className={`px-2 sm:px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 ${
                mode === 'exam'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="hidden sm:inline">Exam Mode</span>
              <span className="sm:hidden">Exam</span>
            </button>
          </div>

          {/* Zone 3: 5-Mark Board Mock CTA + Theme Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={startBoardMock}
              className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">5-Mark Board Mock</span>
              <span className="sm:hidden">5-Mark</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              {darkMode ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Filter Bar: Chapter/Topic Filter + Question Typology Filter */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          {/* Chapter / Topic Selector + Geography Only Quick Toggle */}
          <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
            <label
              htmlFor="topic-filter-select"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0"
            >
              Topic
            </label>
            <select
              id="topic-filter-select"
              aria-label="Chapter / Topic"
              value={topic}
              onChange={(e) => handleTopicChange(e.target.value as TopicId)}
              className="h-8 sm:h-9 pl-2.5 pr-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 flex-1 sm:flex-initial sm:max-w-[320px] min-w-0 truncate"
            >
              {TOPICS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-pressed={topic === 'all-geography'}
              onClick={() =>
                handleTopicChange(topic === 'all-geography' ? 'all' : 'all-geography')
              }
              title="Practice all Geography chapters without History"
              className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                topic === 'all-geography'
                  ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-600 dark:border-teal-500 text-teal-800 dark:text-teal-300'
                  : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5 shrink-0" />
              <span>Geography Only</span>
            </button>
          </div>

          {/* Question Type Filter (Exam Mode) OR Quick Stats (Study Mode) */}
          {mode === 'exam' ? (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 hidden md:inline">
                Question Type
              </span>
              <div
                className="grid grid-cols-4 sm:inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 w-full sm:w-auto"
                role="group"
                aria-label="Filter by question type"
              >
                {QUESTION_TYPE_OPTIONS.map((opt) => {
                  const active =
                    roundKind === 'practice' && questionTypeFilter === opt.id;
                  const shortMobileLabel =
                    opt.id === 'mixed'
                      ? 'Mixed'
                      : opt.id === 'type1'
                        ? 'Type 1'
                        : opt.id === 'type2'
                          ? 'Type 2'
                          : 'Type 3';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleQuestionTypeChange(opt.id)}
                      className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 text-center ${
                        active
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span className="hidden sm:inline">{opt.label}</span>
                      <span className="sm:hidden">{shortMobileLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 font-mono-tabular">
              <span>Class 10 NCERT Map Work</span>
              {bestMockScore > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Best 5-Mark Mock: {bestMockScore}/5</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Two-Zone Cartographic Sandbox */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-3 sm:py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch lg:h-[calc(100vh-106px)] lg:min-h-[600px] lg:max-h-[790px]">
        {/* Left Zone (~63% on desktop): Interactive India Map */}
        <section
          aria-label="Interactive India Map"
          className="lg:col-span-7 xl:col-span-8 flex flex-col min-h-0"
        >
          <IndiaMap
            mode={mode}
            darkMode={darkMode}
            topic={topic}
            selectedStudyPointId={selectedStudyPointId}
            selectedStudyRiverId={selectedStudyRiverId}
            selectedStudySoilId={selectedStudySoilId}
            selectedStudyCropId={selectedStudyCropId}
            onSelectStudyPoint={(id) => {
              setSelectedStudyPointId(id);
              setSelectedStudyRiverId(null);
            }}
            onSelectStudyRiver={(id) => {
              setSelectedStudyRiverId(id);
              setSelectedStudyPointId(null);
            }}
            onSelectStudySoil={(id) => setSelectedStudySoilId(id || null)}
            activeQuestion={activeQuestion}
            userClick={displayedClick}
            validationResult={displayedValidation}
            isReviewing={mode === 'exam' && roundComplete}
            onMapClick={(click) => setUserClick(click)}
          />
        </section>

        {/* Right Zone (~37% on desktop): Question Deck / Round Summary / Study Explorer */}
        <aside
          aria-label={mode === 'study' ? 'Study Explorer' : 'Exam Question Panel'}
          className="lg:col-span-5 xl:col-span-4 flex flex-col min-h-0"
        >
          {mode === 'study' ? (
            <StudyDeck
              topic={topic}
              selectedPointId={selectedStudyPointId}
              selectedRiverId={selectedStudyRiverId}
              selectedSoilId={selectedStudySoilId}
              selectedCropId={selectedStudyCropId}
              onSelectPoint={(id) => {
                setSelectedStudyPointId(id);
                setSelectedStudyRiverId(null);
              }}
              onSelectRiver={(id) => {
                setSelectedStudyRiverId(id);
                setSelectedStudyPointId(null);
              }}
              onSelectSoil={(id) => setSelectedStudySoilId(id || null)}
              onSelectCrop={(id) => setSelectedStudyCropId(id)}
              onSwitchToExam={() => startPracticeRound(topic, questionTypeFilter)}
            />
          ) : roundComplete ? (
            <RoundSummary
              roundKind={roundKind}
              attempts={attempts}
              bestStreakInRound={bestStreakInRound}
              selectedReviewIndex={selectedReviewIndex}
              onSelectReviewIndex={setSelectedReviewIndex}
              onStartBoardMock={startBoardMock}
              onStartPractice={() =>
                startPracticeRound(topic, questionTypeFilter)
              }
              onOpenStudyMode={() => setMode('study')}
            />
          ) : activeQuestion ? (
            <ExamDeck
              roundKind={roundKind}
              question={activeQuestion}
              questionIndex={questionIndex}
              totalQuestions={questions.length}
              score={score}
              streak={streak}
              userClick={userClick}
              typedAnswer={typedAnswer}
              useMcq={useMcq}
              validationResult={validationResult}
              onTypedAnswerChange={setTypedAnswer}
              onToggleMcq={setUseMcq}
              onSubmit={handleSubmitAnswer}
              onNext={handleNextQuestion}
              onRestartRound={() =>
                roundKind === 'board-mock'
                  ? startBoardMock()
                  : startPracticeRound(topic, questionTypeFilter)
              }
            />
          ) : null}
        </aside>
      </main>
    </div>
  );
}
