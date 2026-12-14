import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Layers } from 'lucide-react';
import { TOPICS } from '../data/syllabus';
import type { ConcreteTopicId } from '../types/map';

export const CONCRETE_TOPICS = TOPICS.filter(
  (t): t is (typeof TOPICS)[number] & { id: ConcreteTopicId } =>
    t.id !== 'all' && t.id !== 'all-geography'
);

export const ALL_CONCRETE_TOPIC_IDS: ConcreteTopicId[] = CONCRETE_TOPICS.map(
  (t) => t.id
);

export const ALL_GEOGRAPHY_TOPIC_IDS: ConcreteTopicId[] = CONCRETE_TOPICS.filter(
  (t) => t.subject === 'geography'
).map((t) => t.id);

interface ChapterPickerProps {
  selectedTopics: ConcreteTopicId[];
  onApplyTopics: (next: ConcreteTopicId[]) => void;
}

export function getSelectionSummary(selectedTopics: ConcreteTopicId[]): string {
  if (selectedTopics.length === ALL_CONCRETE_TOPIC_IDS.length) {
    return 'All Topics (Geography + History)';
  }
  if (
    selectedTopics.length === ALL_GEOGRAPHY_TOPIC_IDS.length &&
    selectedTopics.every((id) => id !== 'history')
  ) {
    return 'All Geography (No History)';
  }
  if (selectedTopics.length === 1) {
    const meta = CONCRETE_TOPICS.find((t) => t.id === selectedTopics[0]);
    return meta ? meta.label : selectedTopics[0];
  }
  const names = selectedTopics
    .slice(0, 2)
    .map((id) => CONCRETE_TOPICS.find((t) => t.id === id)?.shortLabel ?? id);
  const extra = selectedTopics.length - names.length;
  return extra > 0
    ? `${names.join(', ')} +${extra} more`
    : names.join(' + ');
}

export const ChapterPicker: React.FC<ChapterPickerProps> = ({
  selectedTopics,
  onApplyTopics,
}) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ConcreteTopicId[]>(selectedTopics);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Sync draft whenever popover opens or external selection changes
  useEffect(() => {
    if (!open) {
      setDraft(selectedTopics);
    }
  }, [selectedTopics, open]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const geoChapters = useMemo(
    () => CONCRETE_TOPICS.filter((t) => t.subject === 'geography'),
    []
  );
  const historyChapters = useMemo(
    () => CONCRETE_TOPICS.filter((t) => t.subject === 'history'),
    []
  );

  const toggleChapter = (id: ConcreteTopicId) => {
    setDraft((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleApply = () => {
    if (draft.length === 0) return;
    onApplyTopics(draft);
    setOpen(false);
  };

  const summary = getSelectionSummary(selectedTopics);

  return (
    <div ref={containerRef} className="relative flex-1 sm:flex-initial min-w-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Select chapters to practice"
        onClick={() => {
          setDraft(selectedTopics);
          setOpen((v) => !v);
        }}
        className="w-full sm:w-auto sm:min-w-[260px] sm:max-w-[340px] h-8 sm:h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 flex items-center justify-between gap-2"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <Layers className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
          <span className="truncate">{summary}</span>
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {selectedTopics.length > 1 &&
            selectedTopics.length < ALL_CONCRETE_TOPIC_IDS.length && (
              <span className="px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 text-[10px] font-semibold font-mono-tabular">
                {selectedTopics.length}
              </span>
            )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose chapters to test"
          className="fixed inset-x-3 top-[102px] sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-2 z-50 sm:w-[520px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
        >
          {/* Quick Presets */}
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between flex-wrap gap-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Select 1 or more chapters
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setDraft([...ALL_CONCRETE_TOPIC_IDS])}
                className="px-2 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-700 dark:hover:text-teal-300"
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setDraft([...ALL_GEOGRAPHY_TOPIC_IDS])}
                className="px-2 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-700 dark:hover:text-teal-300"
              >
                All Geography
              </button>
              <button
                type="button"
                onClick={() => setDraft(['history'])}
                className="px-2 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-700 dark:hover:text-teal-300"
              >
                History Only
              </button>
              <button
                type="button"
                onClick={() => setDraft([])}
                className="px-2 py-1 rounded-md text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Scrollable Chapter Checkboxes */}
          <div className="p-3.5 max-h-[58vh] overflow-y-auto space-y-3.5">
            {/* Geography Group */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-0.5">
                <span>Geography</span>
                <span className="font-mono-tabular">
                  {draft.filter((id) => id !== 'history').length}/{geoChapters.length}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {geoChapters.map((ch) => {
                  const checked = draft.includes(ch.id);
                  return (
                    <label
                      key={ch.id}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg border cursor-pointer text-xs font-medium select-none ${
                        checked
                          ? 'bg-teal-50/70 dark:bg-teal-950/45 border-teal-500 dark:border-teal-600 text-slate-900 dark:text-white'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChapter(ch.id)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                          checked
                            ? 'bg-teal-700 dark:bg-teal-600 border-teal-700 dark:border-teal-600 text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span className="truncate">{ch.shortLabel}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* History Group */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-0.5">
                <span>History</span>
                <span className="font-mono-tabular">
                  {draft.includes('history') ? '1' : '0'}/{historyChapters.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {historyChapters.map((ch) => {
                  const checked = draft.includes(ch.id);
                  return (
                    <label
                      key={ch.id}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg border cursor-pointer text-xs font-medium select-none ${
                        checked
                          ? 'bg-teal-50/70 dark:bg-teal-950/45 border-teal-500 dark:border-teal-600 text-slate-900 dark:text-white'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChapter(ch.id)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                          checked
                            ? 'bg-teal-700 dark:bg-teal-600 border-teal-700 dark:border-teal-600 text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span>History: Nationalism in India</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer Apply Bar */}
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-600 dark:text-slate-300 font-mono-tabular">
              {draft.length === 0
                ? 'Pick at least 1 chapter'
                : `${draft.length} ${draft.length === 1 ? 'chapter' : 'chapters'} selected`}
            </span>
            <button
              type="button"
              disabled={draft.length === 0}
              onClick={handleApply}
              className="h-8 px-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500 dark:bg-teal-600 dark:hover:bg-teal-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400 text-white text-xs font-semibold"
            >
              Apply Chapters
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
