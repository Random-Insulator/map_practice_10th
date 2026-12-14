import React, { useCallback, useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import indiaRaw from '../data/india-states.geo.json';
import { CROP_ITEMS, MAP_POINTS, SOIL_TYPES } from '../data/syllabus';
import type {
  AppMode,
  ConcreteTopicId,
  LonLat,
  MapPointItem,
  QuizQuestion,
  SubCategory,
  UserMapClick,
  ValidationResult,
} from '../types/map';
import { findClickedState, type IndiaFeatureCollection } from '../utils/geo';

const indiaGeo = indiaRaw as unknown as IndiaFeatureCollection;

const SVG_WIDTH = 720;
const SVG_HEIGHT = 780;

interface IndiaMapProps {
  mode: AppMode;
  darkMode: boolean;
  selectedTopics: ConcreteTopicId[];
  // Study mode selection
  selectedStudyPointId: string | null;
  selectedStudyRiverId: string | null;
  selectedStudySoilId: string | null;
  selectedStudyCropId: string | null;
  onSelectStudyPoint: (id: string) => void;
  onSelectStudyRiver: (id: string) => void;
  onSelectStudySoil: (id: string) => void;
  // Exam / Review mode state
  activeQuestion: QuizQuestion | null;
  userClick: UserMapClick | null;
  validationResult: ValidationResult | null;
  isReviewing: boolean;
  onMapClick: (click: UserMapClick) => void;
}

function getMarkerColor(subCategory: SubCategory, darkMode: boolean): string {
  switch (subCategory) {
    case 'dam':
      return darkMode ? '#38BDF8' : '#0284C7';
    case 'iron-ore':
      return darkMode ? '#FB923C' : '#C2410C';
    case 'coal':
      return darkMode ? '#94A3B8' : '#334155';
    case 'oil':
      return darkMode ? '#FBBF24' : '#B45309';
    case 'thermal':
      return darkMode ? '#F87171' : '#DC2626';
    case 'nuclear':
      return darkMode ? '#C084FC' : '#7E22CE';
    case 'cotton-textile':
      return darkMode ? '#F472B6' : '#BE185D';
    case 'iron-steel':
      return darkMode ? '#94A3B8' : '#1E293B';
    case 'software-park':
      return darkMode ? '#818CF8' : '#4338CA';
    case 'seaport':
      return darkMode ? '#2DD4BF' : '#0F766E';
    case 'airport':
      return darkMode ? '#60A5FA' : '#1D4ED8';
    case 'congress-session':
      return darkMode ? '#FB7185' : '#BE123C';
    case 'movement-centre':
      return darkMode ? '#F59E0B' : '#B45309';
  }
}

function renderPointShape(
  subCategory: SubCategory,
  x: number,
  y: number,
  r: number,
  fill: string,
  stroke: string,
  strokeWidth: number
) {
  switch (subCategory) {
    case 'dam':
      // Inverted reservoir triangle
      return (
        <polygon
          points={`${x - r},${y - r * 0.7} ${x + r},${y - r * 0.7} ${x},${y + r * 1.1}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    case 'iron-ore':
    case 'coal':
    case 'iron-steel':
      // Square mineral / steel plant marker
      return (
        <rect
          x={x - r * 0.85}
          y={y - r * 0.85}
          width={r * 1.7}
          height={r * 1.7}
          rx={1.5}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      );
    case 'oil':
    case 'nuclear':
    case 'airport':
    case 'cotton-textile':
      // Diamond marker
      return (
        <polygon
          points={`${x},${y - r * 1.1} ${x + r * 1.05},${y} ${x},${y + r * 1.1} ${x - r * 1.05},${y}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    case 'thermal':
      // Upward triangle
      return (
        <polygon
          points={`${x},${y - r * 1.1} ${x + r},${y + r * 0.8} ${x - r},${y + r * 0.8}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    case 'congress-session':
      // 4-point star
      return (
        <polygon
          points={`${x},${y - r * 1.25} ${x + r * 0.42},${y - r * 0.42} ${x + r * 1.25},${y} ${x + r * 0.42},${y + r * 0.42} ${x},${y + r * 1.25} ${x - r * 0.42},${y + r * 0.42} ${x - r * 1.25},${y} ${x - r * 0.42},${y - r * 0.42}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      );
    default:
      return (
        <circle
          cx={x}
          cy={y}
          r={r}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      );
  }
}

export const IndiaMap: React.FC<IndiaMapProps> = ({
  mode,
  darkMode,
  selectedTopics,
  selectedStudyPointId,
  selectedStudyRiverId,
  selectedStudySoilId,
  selectedStudyCropId,
  onSelectStudyPoint,
  onSelectStudyRiver,
  onSelectStudySoil,
  activeQuestion,
  userClick,
  validationResult,
  isReviewing,
  onMapClick,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredState, setHoveredState] = useState<string | null>(null);
  const [hoveredPointId, setHoveredPointId] = useState<string | null>(null);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originPanX: number;
    originPanY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    originPanX: 0,
    originPanY: 0,
  });

  // Accurate d3-geo Mercator projection fitted precisely to Survey of India GeoJSON
  const { projection, pathGenerator, statePaths } = useMemo(() => {
    const proj = geoMercator().fitExtent(
      [
        [34, 24],
        [SVG_WIDTH - 34, SVG_HEIGHT - 24],
      ],
      indiaGeo
    );
    const gen = geoPath(proj);
    const paths = indiaGeo.features.map((feature) => ({
      name: feature.properties.name,
      code: feature.properties.code,
      d: gen(feature) ?? '',
    }));
    return { projection: proj, pathGenerator: gen, statePaths: paths };
  }, []);

  // Project soil belt polygons with smooth organic cartographic curves
  const projectedSoilBelts = useMemo(() => {
    const smoothClosedPath = (pts: [number, number][]): string => {
      if (pts.length < 3) return '';
      // Remove duplicate closing point if present
      const clean =
        pts[0][0] === pts[pts.length - 1][0] &&
        pts[0][1] === pts[pts.length - 1][1]
          ? pts.slice(0, -1)
          : pts;
      const n = clean.length;
      if (n < 3) return '';
      const mid = (a: [number, number], b: [number, number]): [number, number] => [
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
      ];
      const start = mid(clean[n - 1], clean[0]);
      let d = `M ${start[0].toFixed(1)},${start[1].toFixed(1)}`;
      for (let i = 0; i < n; i++) {
        const curr = clean[i];
        const next = clean[(i + 1) % n];
        const m = mid(curr, next);
        d += ` Q ${curr[0].toFixed(1)},${curr[1].toFixed(1)} ${m[0].toFixed(1)},${m[1].toFixed(1)}`;
      }
      return `${d} Z`;
    };

    return SOIL_TYPES.map((soil) => {
      const paths = soil.beltPolygons.map((ring) => {
        const pts = ring
          .map((c) => projection(c))
          .filter((p): p is [number, number] => p !== null);
        return smoothClosedPath(pts);
      });
      return { soil, paths };
    });
  }, [projection]);

  // Project graticule lines for crisp cartographic backdrop
  const graticuleLines = useMemo(() => {
    const lats = [10, 15, 20, 25, 30, 35];
    const lons = [70, 75, 80, 85, 90, 95];
    const lines: string[] = [];
    for (const lat of lats) {
      const pts: [number, number][] = [];
      for (let lon = 66; lon <= 99; lon += 3) {
        const p = projection([lon, lat]);
        if (p) pts.push(p);
      }
      if (pts.length > 1) {
        lines.push(
          `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} ` +
            pts.slice(1).map((p) => `L ${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
        );
      }
    }
    for (const lon of lons) {
      const pts: [number, number][] = [];
      for (let lat = 6; lat <= 38; lat += 2) {
        const p = projection([lon, lat]);
        if (p) pts.push(p);
      }
      if (pts.length > 1) {
        lines.push(
          `M ${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} ` +
            pts.slice(1).map((p) => `L ${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
        );
      }
    }
    return lines;
  }, [projection]);

  // Clamp pan within reasonable viewport bounds
  const clampPan = useCallback((nx: number, ny: number, z: number) => {
    const maxOffset = ((z - 1) * SVG_WIDTH) / 2 + 120;
    return {
      x: Math.max(-maxOffset, Math.min(maxOffset, nx)),
      y: Math.max(-maxOffset, Math.min(maxOffset, ny)),
    };
  }, []);

  const handleZoomIn = () => {
    setZoom((z) => {
      const next = Math.min(3.5, +(z * 1.3).toFixed(2));
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(1, +(z / 1.3).toFixed(2));
      if (next <= 1.02) {
        setPan({ x: 0, y: 0 });
        return 1;
      }
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    setZoom((z) => {
      const next = Math.max(1, Math.min(3.5, +(z * factor).toFixed(2)));
      if (next <= 1.02) {
        setPan({ x: 0, y: 0 });
        return 1;
      }
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const screenToMapLonLat = useCallback(
    (clientX: number, clientY: number): LonLat | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;

      // Convert client pixels to viewBox coordinates (accounting for preserveAspectRatio xMidYMid meet)
      const scale = Math.min(rect.width / SVG_WIDTH, rect.height / SVG_HEIGHT);
      const renderedW = SVG_WIDTH * scale;
      const renderedH = SVG_HEIGHT * scale;
      const offsetX = (rect.width - renderedW) / 2;
      const offsetY = (rect.height - renderedH) / 2;

      const vbX = (clientX - rect.left - offsetX) / scale;
      const vbY = (clientY - rect.top - offsetY) / scale;

      // Invert zoom/pan transform centered at (SVG_WIDTH/2, SVG_HEIGHT/2)
      const cx = SVG_WIDTH / 2;
      const cy = SVG_HEIGHT / 2;
      const mapX = (vbX - cx - pan.x) / zoom + cx;
      const mapY = (vbY - cy - pan.y) / zoom + cy;

      const inv = projection.invert?.([mapX, mapY]);
      if (!inv || Number.isNaN(inv[0]) || Number.isNaN(inv[1])) return null;
      return [inv[0], inv[1]];
    },
    [pan, zoom, projection]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      originPanX: pan.x,
      originPanY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 6) {
      dragRef.current.moved = true;
      setIsDragging(true);
      const svg = svgRef.current;
      const rect = svg?.getBoundingClientRect();
      const scale = rect
        ? Math.min(rect.width / SVG_WIDTH, rect.height / SVG_HEIGHT)
        : 1;
      const next = clampPan(
        dragRef.current.originPanX + dx / scale,
        dragRef.current.originPanY + dy / scale,
        zoom
      );
      setPan(next);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const wasDragging = dragRef.current.moved;
    dragRef.current.active = false;
    dragRef.current.moved = false;
    setIsDragging(false);

    if (wasDragging) return;
    if (mode !== 'exam' || isReviewing || validationResult) return;
    if (activeQuestion?.interaction === 'soil-map-to-name') return;

    const coords = screenToMapLonLat(e.clientX, e.clientY);
    if (!coords) return;

    const clickedState = findClickedState(coords, indiaGeo.features);
    onMapClick({ coords, clickedState });
  };

  // Determine which items / layers are visible right now
  const isExamActive = mode === 'exam' && !validationResult && !isReviewing;
  const isExamRevealed = mode === 'exam' && (!!validationResult || isReviewing);

  const isSingleSoils =
    selectedTopics.length === 1 && selectedTopics[0] === 'soils';
  const isSingleCrops =
    selectedTopics.length === 1 && selectedTopics[0] === 'crops';

  // Study mode visible points
  const studyPoints = useMemo(() => {
    if (mode !== 'study') return [];
    if (isSingleSoils || isSingleCrops) return [];
    return MAP_POINTS.filter((p) => selectedTopics.includes(p.topic));
  }, [mode, selectedTopics, isSingleSoils, isSingleCrops]);

  // Exam revealed target points
  const revealedTargetPoints: MapPointItem[] = useMemo(() => {
    if (!isExamRevealed || !activeQuestion?.validPointIds) return [];
    return activeQuestion.validPointIds
      .map((id) => MAP_POINTS.find((p) => p.id === id))
      .filter((p): p is MapPointItem => !!p);
  }, [isExamRevealed, activeQuestion]);

  // Active shaded soil belt(s)
  const visibleSoilIds = useMemo<string[]>(() => {
    if (mode === 'study' && isSingleSoils) {
      return selectedStudySoilId
        ? [selectedStudySoilId]
        : SOIL_TYPES.map((s) => s.id);
    }
    if (
      mode === 'exam' &&
      activeQuestion?.interaction === 'soil-map-to-name' &&
      activeQuestion.targetSoilId
    ) {
      return [activeQuestion.targetSoilId];
    }
    if (
      isExamRevealed &&
      activeQuestion?.targetSoilId &&
      (activeQuestion.interaction === 'locate-soil-state' ||
        activeQuestion.interaction === 'soil-clue-locate-name')
    ) {
      return [activeQuestion.targetSoilId];
    }
    return [];
  }, [mode, isSingleSoils, selectedStudySoilId, activeQuestion, isExamRevealed]);

  // Highlighted crop states
  const highlightedCropStates = useMemo<{
    states: string[];
    color: string;
  } | null>(() => {
    if (mode === 'study' && isSingleCrops) {
      const crop =
        CROP_ITEMS.find((c) => c.id === selectedStudyCropId) ?? CROP_ITEMS[0];
      return { states: crop.majorStates, color: crop.accentColor };
    }
    if (isExamRevealed && activeQuestion?.targetCropId) {
      const crop = CROP_ITEMS.find((c) => c.id === activeQuestion.targetCropId);
      if (crop) return { states: crop.majorStates, color: crop.accentColor };
    }
    return null;
  }, [mode, isSingleCrops, selectedStudyCropId, isExamRevealed, activeQuestion]);

  // User click projected SVG point
  const projectedUserClick = useMemo(() => {
    if (!userClick) return null;
    return projection(userClick.coords);
  }, [userClick, projection]);

  // Nearest revealed point for comparison vector line
  const nearestRevealedPoint = useMemo(() => {
    if (!isExamRevealed || !userClick || revealedTargetPoints.length === 0) {
      return null;
    }
    const targetId =
      validationResult?.matchedItemId ??
      validationResult?.nearestItemId ??
      revealedTargetPoints[0].id;
    const item =
      revealedTargetPoints.find((p) => p.id === targetId) ??
      revealedTargetPoints[0];
    const pos = projection(item.coords);
    return pos ? { item, pos } : null;
  }, [isExamRevealed, userClick, revealedTargetPoints, validationResult, projection]);

  const showSoilLegend =
    (mode === 'study' && isSingleSoils) ||
    (isExamRevealed && !!activeQuestion?.targetSoilId);

  // Transform string centered on SVG midpoint
  const cx = SVG_WIDTH / 2;
  const cy = SVG_HEIGHT / 2;
  const mapTransform = `translate(${cx + pan.x}, ${cy + pan.y}) scale(${zoom}) translate(${-cx}, ${-cy})`;

  // State fill helper
  const getStateFill = (stateName: string): string => {
    // 1. Crop states highlight (Study or Exam revealed)
    if (highlightedCropStates?.states.includes(stateName)) {
      return darkMode
        ? `${highlightedCropStates.color}66`
        : `${highlightedCropStates.color}44`;
    }

    // 2. Exam active: highlight clicked state cleanly (without revealing its name!)
    if (
      mode === 'exam' &&
      !isReviewing &&
      !validationResult &&
      userClick?.clickedState === stateName
    ) {
      return darkMode ? '#1E3A5F' : '#BAE6FD';
    }

    // 3. Exam revealed / Review: show student's clicked state in subtle coral if wrong, emerald if right
    if (isExamRevealed && userClick?.clickedState === stateName) {
      if (validationResult?.locationCorrect) {
        return darkMode ? 'rgba(16, 185, 129, 0.34)' : 'rgba(16, 185, 129, 0.25)';
      }
      return darkMode ? 'rgba(244, 63, 94, 0.28)' : 'rgba(244, 63, 94, 0.20)';
    }

    // 4. Exam revealed / Review: highlight accepted target states for point/soil questions
    if (isExamRevealed && activeQuestion?.validStates?.includes(stateName)) {
      return darkMode ? 'rgba(14, 165, 233, 0.26)' : 'rgba(14, 165, 233, 0.18)';
    }

    // 5. Hover state
    if (hoveredState === stateName && !isDragging) {
      return darkMode ? '#22314A' : '#EEF2F6';
    }

    return darkMode ? '#162033' : '#FAFBF9';
  };

  // Inverse scale for crisp marker sizes when zoomed in
  const invScale = 1 / Math.pow(zoom, 0.65);

  const canClickMap =
    mode === 'exam' &&
    !isReviewing &&
    !validationResult &&
    activeQuestion?.interaction !== 'soil-map-to-name';

  return (
    <div
      data-testid="india-map-stage"
      className="relative w-full h-[420px] sm:h-[520px] lg:h-full rounded-xl border border-slate-200 dark:border-slate-800 bg-[#E6F0F7] dark:bg-[#0A1322] overflow-hidden select-none"
    >
      {/* Top-right Map Zoom & Reset Toolbar */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg p-1 shadow-sm">
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Zoom in map"
          className="h-8 w-8 flex items-center justify-center rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600"
        >
          <Plus className="w-4 h-4" />
        </button>
        <span className="px-1.5 text-xs font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
          {zoom.toFixed(1)}×
        </span>
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Zoom out map"
          disabled={zoom <= 1}
          className="h-8 w-8 flex items-center justify-center rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors focus-visible:outline-2 focus-visible:outline-teal-600"
        >
          <Minus className="w-4 h-4" />
        </button>
        <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />
        <button
          type="button"
          onClick={handleResetView}
          aria-label="Reset map view"
          className="h-8 px-2.5 flex items-center gap-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* Top-left quiet contextual hover / prompt cue (hidden on narrow mobile so zoom bar never overlaps) */}
      <div className="hidden sm:block absolute top-3 left-3 z-20 pointer-events-none">
        {mode === 'study' && hoveredState && (
          <div className="bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 shadow-sm">
            {hoveredState}
          </div>
        )}
        {isExamActive && (
          <div className="bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 shadow-sm">
            {activeQuestion?.interaction === 'soil-map-to-name'
              ? 'Identify the shaded soil belt'
              : 'Click a state or general area · Drag to pan'}
          </div>
        )}
        {isReviewing && (
          <div className="bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-sm">
            Reviewing attempt · Your click vs. actual location
          </div>
        )}
      </div>

      {/* Soil Color Legend (Study Mode on Soils OR Revealed Soil Question) */}
      {showSoilLegend && (
        <div
          data-testid="soil-legend"
          className="absolute bottom-3 left-3 z-20 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 shadow-sm max-w-[240px]"
        >
          <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
            Major Soil Types Legend
          </p>
          <div className="grid grid-cols-1 gap-1">
            {SOIL_TYPES.map((soil) => {
              const isSelected =
                mode === 'study'
                  ? selectedStudySoilId === soil.id
                  : activeQuestion?.targetSoilId === soil.id;
              return (
                <button
                  key={soil.id}
                  type="button"
                  disabled={mode !== 'study'}
                  onClick={() =>
                    mode === 'study' &&
                    onSelectStudySoil(
                      selectedStudySoilId === soil.id ? '' : soil.id
                    )
                  }
                  className={`flex items-center gap-2 text-left text-[11px] rounded px-1 py-0.5 transition-colors ${
                    mode === 'study'
                      ? 'hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                      : 'cursor-default'
                  } ${
                    isSelected
                      ? 'font-semibold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-sm shrink-0 border border-black/15"
                    style={{
                      backgroundColor: darkMode
                        ? soil.colorDark
                        : soil.colorLight,
                    }}
                  />
                  <span className="truncate">{soil.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Subtle Map Comparison Legend during Revealed / Review states */}
      {isExamRevealed && (
        <div className="absolute bottom-3 right-3 z-20 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 shadow-sm flex items-center gap-3 text-[11px] text-slate-700 dark:text-slate-200">
          {userClick && (
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
              <span>Your click</span>
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
            <span>Actual target</span>
          </span>
        </div>
      )}

      {/* Main Interactive India SVG */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        role="img"
        aria-label="Interactive India map with state boundaries"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setHoveredState(null);
          dragRef.current.active = false;
          setIsDragging(false);
        }}
        className={`w-full h-full block touch-none ${
          isDragging
            ? 'cursor-grabbing'
            : canClickMap
              ? 'cursor-crosshair'
              : 'cursor-grab'
        }`}
      >
        <defs>
          {/* Exact India land boundary clip path so soil belts stay razor-sharp inside borders */}
          <clipPath id="india-land-clip">
            {statePaths.map((sp) => (
              <path key={`clip-${sp.name}`} d={sp.d} />
            ))}
          </clipPath>
        </defs>

        <g transform={mapTransform}>
          {/* Subtle cartographic graticule */}
          <g
            stroke={darkMode ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.06)'}
            strokeWidth={0.75 * invScale}
            fill="none"
            pointerEvents="none"
          >
            {graticuleLines.map((d, idx) => (
              <path key={`grat-${idx}`} d={d} />
            ))}
          </g>

          {/* Subtle ocean typography placed strictly in open water */}
          <g
            fill={darkMode ? 'rgba(148, 163, 184, 0.38)' : 'rgba(51, 65, 85, 0.38)'}
            fontSize={10.5 * invScale}
            fontStyle="italic"
            letterSpacing="0.16em"
            pointerEvents="none"
          >
            <text x={32} y={532}>ARABIAN SEA</text>
            <text x={448} y={538}>BAY OF BENGAL</text>
            <text x={260} y={752}>INDIAN OCEAN</text>
          </g>

          {/* 36 States & Union Territories */}
          <g>
            {statePaths.map((sp) => {
              const isCropState =
                highlightedCropStates?.states.includes(sp.name) ?? false;
              const isSelectedState =
                userClick?.clickedState === sp.name &&
                (mode === 'exam' || isReviewing);

              return (
                <path
                  key={sp.name}
                  d={sp.d}
                  data-state-name={sp.name}
                  fill={getStateFill(sp.name)}
                  stroke={
                    isCropState
                      ? highlightedCropStates!.color
                      : isSelectedState
                        ? darkMode
                          ? '#38BDF8'
                          : '#0284C7'
                        : darkMode
                          ? '#334155'
                          : '#94A3B8'
                  }
                  strokeWidth={
                    (isCropState || isSelectedState ? 1.5 : 0.85) * invScale
                  }
                  strokeLinejoin="round"
                  onMouseEnter={() => setHoveredState(sp.name)}
                />
              );
            })}
          </g>

          {/* Clipped Soil Type Belt Regions */}
          {visibleSoilIds.length > 0 && (
            <g clipPath="url(#india-land-clip)">
              {projectedSoilBelts
                .filter(({ soil }) => visibleSoilIds.includes(soil.id))
                .map(({ soil, paths }) => {
                  const isFocused =
                    mode === 'study' && selectedStudySoilId === soil.id;
                  return (
                    <g
                      key={soil.id}
                      onClick={(e) => {
                        if (mode === 'study') {
                          e.stopPropagation();
                          onSelectStudySoil(soil.id);
                        }
                      }}
                      className={mode === 'study' ? 'cursor-pointer' : ''}
                    >
                      {paths.map((d, i) =>
                        d ? (
                          <path
                            key={`${soil.id}-${i}`}
                            d={d}
                            fill={darkMode ? soil.colorDark : soil.colorLight}
                            fillOpacity={
                              mode === 'exam'
                                ? 0.72
                                : isFocused
                                  ? 0.78
                                  : 0.62
                            }
                            stroke={
                              darkMode ? soil.strokeDark : soil.strokeLight
                            }
                            strokeWidth={(isFocused ? 1.6 : 0.9) * invScale}
                          />
                        ) : null
                      )}
                    </g>
                  );
                })}
            </g>
          )}

          {/* STUDY MODE POINT MARKERS */}
          {mode === 'study' && (
            <g>
              {studyPoints.map((pt) => {
                const pos = projection(pt.coords);
                if (!pos) return null;
                const [x, y] = pos;
                const isSelected = selectedStudyPointId === pt.id;
                const isHovered = hoveredPointId === pt.id;
                const color = getMarkerColor(pt.subCategory, darkMode);
                const r = (isSelected ? 7.2 : isHovered ? 6.4 : 5.1) * invScale;

                return (
                  <g
                    key={pt.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${pt.displayLabel} in ${pt.state}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectStudyPoint(pt.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectStudyPoint(pt.id);
                      }
                    }}
                    onMouseEnter={() => setHoveredPointId(pt.id)}
                    onMouseLeave={() => setHoveredPointId(null)}
                    className="cursor-pointer focus:outline-none"
                  >
                    {pt.isBonus && (
                      <circle
                        cx={x}
                        cy={y}
                        r={10 * invScale}
                        fill="none"
                        stroke={color}
                        strokeWidth={1.2 * invScale}
                        strokeDasharray={`${3 * invScale} ${2 * invScale}`}
                      />
                    )}
                    {isSelected && (
                      <circle
                        cx={x}
                        cy={y}
                        r={12 * invScale}
                        fill={color}
                        fillOpacity={0.22}
                        stroke={color}
                        strokeWidth={1.4 * invScale}
                      />
                    )}
                    {renderPointShape(
                      pt.subCategory,
                      x,
                      y,
                      r,
                      color,
                      darkMode ? '#0F172A' : '#FFFFFF',
                      1.5 * invScale
                    )}
                    {/* Label: always show for selected, hovered, or focused views with <=16 pins */}
                    {(isSelected || isHovered || studyPoints.length <= 16) && (() => {
                      const alignLeft =
                        pt.id === 'steel-bokaro' ||
                        pt.id === 'coal-bokaro' ||
                        pt.id === 'oil-naharkatia' ||
                        pt.id === 'oil-mumbai-high';
                      const yOffset =
                        pt.id === 'oil-naharkatia'
                          ? 6
                          : pt.id === 'oil-digboi'
                            ? -3
                            : pt.id === 'steel-bokaro' || pt.id === 'oil-mumbai-high'
                              ? -2
                              : pt.id === 'oil-bassein'
                                ? 5
                                : 3;
                      return (
                        <text
                          x={alignLeft ? x - 8 * invScale : x + 8 * invScale}
                          y={y + yOffset * invScale}
                          textAnchor={alignLeft ? 'end' : 'start'}
                          fontSize={(isSelected ? 10.5 : 9) * invScale}
                          fontWeight={isSelected ? 700 : 600}
                          fill={darkMode ? '#F8FAFC' : '#0F172A'}
                          stroke={darkMode ? '#0F172A' : '#FFFFFF'}
                          strokeWidth={2.8 * invScale}
                          paintOrder="stroke"
                          pointerEvents="none"
                        >
                          {pt.name}
                        </text>
                      );
                    })()}
                  </g>
                );
              })}
            </g>
          )}

          {/* EXAM / REVIEW: Comparison Vector Line between User Click & Actual Target */}
          {isExamRevealed && projectedUserClick && nearestRevealedPoint && (
            <g pointerEvents="none">
              <line
                x1={projectedUserClick[0]}
                y1={projectedUserClick[1]}
                x2={nearestRevealedPoint.pos[0]}
                y2={nearestRevealedPoint.pos[1]}
                stroke={
                  validationResult?.locationCorrect
                    ? darkMode
                      ? '#34D399'
                      : '#059669'
                    : darkMode
                      ? '#FB7185'
                      : '#E11D48'
                }
                strokeWidth={1.8 * invScale}
                strokeDasharray={`${5 * invScale} ${4 * invScale}`}
              />
            </g>
          )}

          {/* EXAM / REVIEW: Revealed Exact Target Pins */}
          {isExamRevealed &&
            revealedTargetPoints.map((pt) => {
              const pos = projection(pt.coords);
              if (!pos) return null;
              const [x, y] = pos;
              const isPrimaryMatch =
                validationResult?.matchedItemId === pt.id ||
                revealedTargetPoints.length === 1;

              return (
                <g key={`reveal-${pt.id}`} pointerEvents="none">
                  <circle
                    cx={x}
                    cy={y}
                    r={10 * invScale}
                    fill="#10B981"
                    fillOpacity={0.28}
                    className="atlas-pulse-ring"
                  />
                  {renderPointShape(
                    pt.subCategory,
                    x,
                    y,
                    (isPrimaryMatch ? 7.5 : 6.2) * invScale,
                    '#059669',
                    '#FFFFFF',
                    1.8 * invScale
                  )}
                  <text
                    x={x + 10 * invScale}
                    y={y + 3.5 * invScale}
                    fontSize={10.5 * invScale}
                    fontWeight={700}
                    fill={darkMode ? '#ECFDF5' : '#064E3B'}
                    stroke={darkMode ? '#0F172A' : '#FFFFFF'}
                    strokeWidth={3.2 * invScale}
                    paintOrder="stroke"
                  >
                    {pt.name}
                  </text>
                </g>
              );
            })}

          {/* EXAM / REVIEW: Student's Placed Click Marker */}
          {projectedUserClick && (mode === 'exam' || isReviewing) && (
            <g pointerEvents="none">
              <circle
                cx={projectedUserClick[0]}
                cy={projectedUserClick[1]}
                r={11 * invScale}
                fill={
                  isExamRevealed
                    ? validationResult?.locationCorrect
                      ? 'rgba(16, 185, 129, 0.2)'
                      : 'rgba(244, 63, 94, 0.2)'
                    : 'rgba(13, 148, 136, 0.2)'
                }
                stroke={
                  isExamRevealed
                    ? validationResult?.locationCorrect
                      ? '#10B981'
                      : '#F43F5E'
                    : '#0D9488'
                }
                strokeWidth={1.6 * invScale}
              />
              <circle
                cx={projectedUserClick[0]}
                cy={projectedUserClick[1]}
                r={4.2 * invScale}
                fill={
                  isExamRevealed
                    ? validationResult?.locationCorrect
                      ? '#059669'
                      : '#E11D48'
                    : '#0F766E'
                }
                stroke="#FFFFFF"
                strokeWidth={1.6 * invScale}
              />
            </g>
          )}
        </g>

        {/* Minimalist Compass Rose in Bottom-Right of SVG */}
        <g
          transform={`translate(${SVG_WIDTH - 46}, ${SVG_HEIGHT - 64})`}
          pointerEvents="none"
          opacity={0.65}
        >
          <circle
            cx={0}
            cy={0}
            r={16}
            fill="none"
            stroke={darkMode ? '#64748B' : '#475569'}
            strokeWidth={0.9}
          />
          <polygon
            points="0,-13 3.5,0 0,-3 -3.5,0"
            fill={darkMode ? '#E2E8F0' : '#0F172A'}
          />
          <polygon
            points="0,13 3.5,0 0,3 -3.5,0"
            fill={darkMode ? '#64748B' : '#94A3B8'}
          />
          <text
            x={0}
            y={-19}
            textAnchor="middle"
            fontSize={9}
            fontWeight={700}
            fill={darkMode ? '#CBD5E1' : '#334155'}
          >
            N
          </text>
        </g>
      </svg>
    </div>
  );
};
