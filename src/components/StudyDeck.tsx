import React, { useMemo } from 'react';
import { BookOpen, Compass, MapPin, Sprout, Waves } from 'lucide-react';
import { RIVERS } from '../data/rivers';
import {
  CROP_ITEMS,
  MAP_POINTS,
  SOIL_TYPES,
  SUBCATEGORY_LABELS,
  TOPICS,
} from '../data/syllabus';
import type { ConcreteTopicId } from '../types/map';
import {
  ALL_CONCRETE_TOPIC_IDS,
  ALL_GEOGRAPHY_TOPIC_IDS,
  getSelectionSummary,
} from './ChapterPicker';

interface StudyDeckProps {
  selectedTopics: ConcreteTopicId[];
  selectedPointId: string | null;
  selectedRiverId: string | null;
  selectedSoilId: string | null;
  selectedCropId: string | null;
  onSelectPoint: (id: string) => void;
  onSelectRiver: (id: string) => void;
  onSelectSoil: (id: string) => void;
  onSelectCrop: (id: string) => void;
  onSwitchToExam: () => void;
}

export const StudyDeck: React.FC<StudyDeckProps> = ({
  selectedTopics,
  selectedPointId,
  selectedRiverId,
  selectedSoilId,
  selectedCropId,
  onSelectPoint,
  onSelectRiver,
  onSelectSoil,
  onSelectCrop,
  onSwitchToExam,
}) => {
  const isSingleSoils =
    selectedTopics.length === 1 && selectedTopics[0] === 'soils';
  const isSingleCrops =
    selectedTopics.length === 1 && selectedTopics[0] === 'crops';

  const headerInfo = useMemo(() => {
    if (selectedTopics.length === ALL_CONCRETE_TOPIC_IDS.length) {
      return TOPICS.find((t) => t.id === 'all') ?? TOPICS[0];
    }
    if (
      selectedTopics.length === ALL_GEOGRAPHY_TOPIC_IDS.length &&
      selectedTopics.every((id) => id !== 'history')
    ) {
      return TOPICS.find((t) => t.id === 'all-geography') ?? TOPICS[0];
    }
    if (selectedTopics.length === 1) {
      return TOPICS.find((t) => t.id === selectedTopics[0]) ?? TOPICS[0];
    }
    const labels = selectedTopics
      .map((id) => TOPICS.find((t) => t.id === id)?.shortLabel ?? id)
      .join(', ');
    return {
      label: getSelectionSummary(selectedTopics),
      description: `Custom mix (${selectedTopics.length} chapters): ${labels}.`,
    };
  }, [selectedTopics]);

  const filteredPoints = useMemo(() => {
    if (isSingleSoils || isSingleCrops) return [];
    return MAP_POINTS.filter((p) => selectedTopics.includes(p.topic));
  }, [selectedTopics, isSingleSoils, isSingleCrops]);

  const selectedPoint = useMemo(
    () => MAP_POINTS.find((p) => p.id === selectedPointId) ?? null,
    [selectedPointId]
  );

  const selectedRiver = useMemo(
    () => RIVERS.find((r) => r.id === selectedRiverId) ?? null,
    [selectedRiverId]
  );

  const selectedSoil = useMemo(
    () => SOIL_TYPES.find((s) => s.id === selectedSoilId) ?? null,
    [selectedSoilId]
  );

  const selectedCrop = useMemo(
    () => CROP_ITEMS.find((c) => c.id === selectedCropId) ?? CROP_ITEMS[0],
    [selectedCropId]
  );

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 gap-4">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-medium text-teal-700 dark:text-teal-400 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Study Explorer</span>
          </div>
          <button
            type="button"
            onClick={onSwitchToExam}
            className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-teal-700 dark:hover:text-teal-300 underline underline-offset-4 transition-colors whitespace-nowrap"
          >
            Practice this topic
          </button>
        </div>
        <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-50 leading-snug">
          {headerInfo.label}
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          {headerInfo.description} Click any marker or region on the map to inspect its NCERT notes.
        </p>
      </div>

      {/* Selected Detail Inspector */}
      {selectedPoint && !isSingleSoils && !isSingleCrops && (
        <div
          data-testid="study-detail-card"
          className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 space-y-2"
        >
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{selectedPoint.subject === 'history' ? 'History' : 'Geography'}</span>
            <span aria-hidden="true">·</span>
            <span>{SUBCATEGORY_LABELS[selectedPoint.subCategory]}</span>
            {selectedPoint.isBonus && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  Bonus (Beyond NCERT list)
                </span>
              </>
            )}
          </div>
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {selectedPoint.displayLabel}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300 pt-0.5">
            <div>
              <span className="text-slate-500 dark:text-slate-400">State: </span>
              <span className="font-medium">{selectedPoint.state}</span>
            </div>
            {selectedPoint.river && (
              <div>
                <span className="text-slate-500 dark:text-slate-400">River: </span>
                <span className="font-medium">{selectedPoint.river}</span>
              </div>
            )}
            {selectedPoint.year && (
              <div>
                <span className="text-slate-500 dark:text-slate-400">Year: </span>
                <span className="font-medium font-mono-tabular">{selectedPoint.year}</span>
              </div>
            )}
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed pt-1 border-t border-slate-200 dark:border-slate-700">
            {selectedPoint.notes}
          </p>
        </div>
      )}

      {selectedRiver && !selectedPoint && !isSingleSoils && !isSingleCrops && (
        <div
          data-testid="study-detail-card"
          className="rounded-lg bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 p-4 space-y-2"
        >
          <div className="flex items-center gap-1.5 text-xs text-sky-700 dark:text-sky-300">
            <Waves className="w-3.5 h-3.5" />
            <span>{selectedRiver.isMajor ? 'Major Indian River' : `Tributary of ${selectedRiver.parentRiver}`}</span>
          </div>
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {selectedRiver.name} River
          </h3>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {selectedRiver.notes}
          </p>
        </div>
      )}

      {/* SOILS STUDY VIEW */}
      {isSingleSoils && (
        <div className="flex-1 flex flex-col gap-3 overflow-y-auto pr-0.5">
          {selectedSoil ? (
            <div
              data-testid="study-detail-card"
              className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Major Soil Region
                </span>
                <button
                  type="button"
                  onClick={() => onSelectSoil('')}
                  className="text-xs text-teal-700 dark:text-teal-400 hover:underline"
                >
                  Show all 6 soils
                </button>
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {selectedSoil.name}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                <span className="font-medium text-slate-800 dark:text-slate-100">Dominant States: </span>
                {selectedSoil.dominantStates.join(', ')}
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed pt-1 border-t border-slate-200 dark:border-slate-700">
                {selectedSoil.notes}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a soil type below or click a shaded belt on the map to isolate its distribution.
            </p>
          )}

          <div className="space-y-1.5">
            {SOIL_TYPES.map((soil) => {
              const active = selectedSoilId === soil.id;
              return (
                <button
                  key={soil.id}
                  type="button"
                  onClick={() => onSelectSoil(active ? '' : soil.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors flex items-start gap-3 ${
                    active
                      ? 'bg-teal-50/70 dark:bg-teal-950/40 border-teal-500 dark:border-teal-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-sm mt-0.5 shrink-0 border border-black/15"
                    style={{ backgroundColor: soil.colorLight }}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {soil.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {soil.regionSummary}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* CROPS STUDY VIEW */}
      {isSingleCrops && (
        <div className="flex-1 flex flex-col gap-3 overflow-y-auto pr-0.5">
          <div className="grid grid-cols-2 gap-1.5">
            {CROP_ITEMS.map((crop) => {
              const active = selectedCrop.id === crop.id;
              return (
                <button
                  key={crop.id}
                  type="button"
                  onClick={() => onSelectCrop(crop.id)}
                  className={`px-3 py-2 rounded-lg border text-left text-sm font-medium transition-colors flex items-center gap-2 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-teal-600 dark:border-teal-600'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Sprout className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{crop.name}</span>
                </button>
              );
            })}
          </div>

          <div
            data-testid="study-detail-card"
            className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 space-y-2.5"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Geography · Major Crop Producing States
            </div>
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {selectedCrop.name}
            </h3>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <span className="font-semibold">Highlighted States ({selectedCrop.majorStates.length}): </span>
              {selectedCrop.majorStates.join(', ')}
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed pt-1.5 border-t border-slate-200 dark:border-slate-700">
              {selectedCrop.notes}
            </p>
          </div>
        </div>
      )}

      {/* POINT LOCATIONS LIST (Dams, Minerals, Software, Lifelines, History, All, Custom Mix) */}
      {!isSingleSoils && !isSingleCrops && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span className="flex items-center gap-1">
              <Compass className="w-3.5 h-3.5" />
              <span>Syllabus Items</span>
            </span>
            <span className="font-mono-tabular">{filteredPoints.length} locations</span>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1 pr-1 max-h-[340px] lg:max-h-none">
            {filteredPoints.map((pt) => {
              const active = selectedPointId === pt.id;
              return (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => onSelectPoint(pt.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-teal-50/80 dark:bg-teal-950/40 border-teal-500 dark:border-teal-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {pt.displayLabel}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {pt.state}
                      {pt.river ? ` · ${pt.river}` : ''}
                      {pt.year ? ` · ${pt.year}` : ''}
                    </div>
                  </div>
                  <MapPin
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active
                        ? 'text-teal-600 dark:text-teal-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
