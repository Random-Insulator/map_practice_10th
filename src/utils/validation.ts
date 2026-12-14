import { RIVERS } from '../data/rivers';
import { CROP_ITEMS, MAP_POINTS, SOIL_TYPES } from '../data/syllabus';
import type {
  MapPointItem,
  QuizQuestion,
  UserMapClick,
  ValidationResult,
} from '../types/map';
import {
  distanceToPolylineKm,
  haversineKm,
  isFuzzyMatch,
  pointInPolygon,
} from './geo';

const DEFAULT_POINT_TOLERANCE_KM = 115;
const MAX_CUSTOM_TOLERANCE_KM = 165;
const MAX_IN_STATE_DISTANCE_KM = 210;
const RIVER_CORRIDOR_TOLERANCE_KM = 75;
const MAX_RIVER_CORRIDOR_SITE_KM = 260;

function getPointById(id: string): MapPointItem | undefined {
  return MAP_POINTS.find((p) => p.id === id);
}

function getRiverById(id: string) {
  return RIVERS.find((r) => r.id === id);
}

/**
 * Checks whether a map click hits a specific syllabus point item with balanced board-exam tolerance:
 *  1) Clicking within the direct vicinity (~115 km, or up to ~165 km for offshore/border sites)
 *  2) Clicking inside an accepted state AND within the site's general region (<= 210 km)
 *  3) Clicking closely along the matching river corridor (<= 75 km of river & <= 260 km of site)
 */
export function evaluatePointLocation(
  click: UserMapClick,
  item: MapPointItem,
  allowRiverCorridor: boolean
): {
  ok: boolean;
  distanceKm: number;
  inAcceptedState: boolean;
  reason: 'state' | 'vicinity' | 'river' | 'miss';
} {
  const distanceKm = Math.round(haversineKm(click.coords, item.coords));
  const tolerance = Math.min(
    item.toleranceKm ?? DEFAULT_POINT_TOLERANCE_KM,
    MAX_CUSTOM_TOLERANCE_KM
  );
  const inAcceptedState =
    !!click.clickedState && item.acceptedStates.includes(click.clickedState);

  if (distanceKm <= tolerance) {
    return {
      ok: true,
      distanceKm,
      inAcceptedState,
      reason: inAcceptedState ? 'state' : 'vicinity',
    };
  }

  if (inAcceptedState && distanceKm <= MAX_IN_STATE_DISTANCE_KM) {
    return { ok: true, distanceKm, inAcceptedState: true, reason: 'state' };
  }

  if (allowRiverCorridor && item.riverId && distanceKm <= MAX_RIVER_CORRIDOR_SITE_KM) {
    const river = getRiverById(item.riverId);
    if (river) {
      const riverDist = distanceToPolylineKm(click.coords, river.coords);
      if (riverDist <= RIVER_CORRIDOR_TOLERANCE_KM) {
        return { ok: true, distanceKm, inAcceptedState, reason: 'river' };
      }
    }
  }

  return { ok: false, distanceKm, inAcceptedState, reason: 'miss' };
}

function formatClickRegion(click: UserMapClick): string {
  return click.clickedState ? `in ${click.clickedState}` : 'near the coastline / border';
}

export function validateQuestionAttempt(
  question: QuizQuestion,
  userClick: UserMapClick | null,
  typedAnswer: string
): ValidationResult {
  // -------------------------------------------------------------------------
  // A. Soil Map-to-Name (shaded belt shown -> student names soil type)
  // -------------------------------------------------------------------------
  if (question.interaction === 'soil-map-to-name') {
    const soil = SOIL_TYPES.find((s) => s.id === question.targetSoilId);
    if (!soil) {
      return {
        isCorrect: false,
        locationCorrect: true,
        nameCorrect: false,
        feedbackTitle: 'Could not verify',
        feedbackMessage: 'Soil data was not found.',
      };
    }

    const nameOk = isFuzzyMatch(typedAnswer, [soil.name, ...soil.aliases]);
    return {
      isCorrect: nameOk,
      locationCorrect: true,
      nameCorrect: nameOk,
      matchedLabel: soil.name,
      feedbackTitle: nameOk ? 'Spot on!' : 'Not quite this soil belt',
      feedbackMessage: nameOk
        ? `Correct — the highlighted region represents ${soil.name} (${soil.regionSummary}).`
        : `That shaded belt is ${soil.name}, found across ${soil.regionSummary}.`,
    };
  }

  // All remaining interactions require a map click
  if (!userClick) {
    return {
      isCorrect: false,
      locationCorrect: false,
      nameCorrect: false,
      feedbackTitle: 'Select a spot on the map first',
      feedbackMessage: 'Click anywhere in the general state or region on the India map before checking your answer.',
    };
  }

  // -------------------------------------------------------------------------
  // B. Locate Soil State (Type 1) OR Soil Clue + Locate & Name (Type 3)
  // -------------------------------------------------------------------------
  if (
    question.interaction === 'locate-soil-state' ||
    question.interaction === 'soil-clue-locate-name'
  ) {
    const soil = SOIL_TYPES.find((s) => s.id === question.targetSoilId);
    if (!soil) {
      return {
        isCorrect: false,
        locationCorrect: false,
        nameCorrect: false,
        feedbackTitle: 'Could not verify',
        feedbackMessage: 'Target soil region missing.',
      };
    }

    const inState =
      !!userClick.clickedState && soil.dominantStates.includes(userClick.clickedState);
    const inBelt = soil.beltPolygons.some((ring) => pointInPolygon(userClick.coords, ring));
    const locationOk = inState || inBelt;

    if (question.interaction === 'locate-soil-state') {
      return {
        isCorrect: locationOk,
        locationCorrect: locationOk,
        nameCorrect: true,
        matchedLabel: soil.name,
        feedbackTitle: locationOk ? 'Well located!' : 'Outside the main soil belt',
        feedbackMessage: locationOk
          ? `Nice work — ${userClick.clickedState ?? 'this region'} is a major ${soil.name} area. All ${soil.name} belts are now highlighted.`
          : `You clicked ${formatClickRegion(userClick)}. ${soil.name} is primarily found in ${soil.regionSummary}.`,
      };
    }

    // Type 3: Soil Clue + Locate & Name
    const nameOk = isFuzzyMatch(typedAnswer, [soil.name, ...soil.aliases]);
    const isCorrect = locationOk && nameOk;

    let feedbackTitle = 'Spot on!';
    let feedbackMessage = `Great job — you located ${soil.name} in ${userClick.clickedState ?? 'the right belt'} and named it accurately.`;

    if (!isCorrect) {
      if (locationOk && !nameOk) {
        feedbackTitle = 'Right region, check the soil name';
        feedbackMessage = `You clicked in the right belt (${userClick.clickedState ?? 'target zone'}), and the soil type here is ${soil.name}.`;
      } else if (!locationOk && nameOk) {
        feedbackTitle = 'Right soil name, check the region';
        feedbackMessage = `You correctly named ${soil.name}! On the map, look for ${soil.regionSummary} (you clicked ${formatClickRegion(userClick)}).`;
      } else {
        feedbackTitle = 'Review this soil region';
        feedbackMessage = `You clicked ${formatClickRegion(userClick)}. This clue refers to ${soil.name}, found in ${soil.regionSummary}.`;
      }
    }

    return {
      isCorrect,
      locationCorrect: locationOk,
      nameCorrect: nameOk,
      matchedLabel: soil.name,
      feedbackTitle,
      feedbackMessage,
    };
  }

  // -------------------------------------------------------------------------
  // C. Major Crop Producing States (Type 1 & Type 2)
  // -------------------------------------------------------------------------
  if (
    question.interaction === 'locate-crop-state' ||
    question.interaction === 'locate-and-name-crop-state'
  ) {
    const crop = CROP_ITEMS.find((c) => c.id === question.targetCropId);
    const validStates = question.validStates ?? crop?.majorStates ?? [];
    const clickedState = userClick.clickedState;
    const locationOk = !!clickedState && validStates.includes(clickedState);

    if (question.interaction === 'locate-crop-state') {
      return {
        isCorrect: locationOk,
        locationCorrect: locationOk,
        nameCorrect: true,
        matchedLabel: clickedState ?? undefined,
        feedbackTitle: locationOk ? 'Correct state!' : 'Not a major syllabus state for this crop',
        feedbackMessage: locationOk
          ? `Well done — ${clickedState} is a major ${crop?.name ?? 'crop'}-producing state! All major ${crop?.name} states are now highlighted.`
          : `You clicked ${formatClickRegion(userClick)}. Major ${crop?.name ?? 'crop'} states in the syllabus are: ${validStates.join(', ')}.`,
      };
    }

    // Type 2: Locate a crop-producing state in a region AND name that state
    const matchedTypedState = validStates.find((st) => isFuzzyMatch(typedAnswer, [st]));
    const nameOk = !!matchedTypedState;

    const statesMatch = !!clickedState && !!matchedTypedState && clickedState === matchedTypedState;
    const exactPairMatch = locationOk && nameOk && statesMatch;
    let feedbackTitle = 'Spot on!';
    let feedbackMessage = `Excellent — ${clickedState} is a major ${crop?.name}-producing state. All major producing states are now highlighted.`;

    if (!exactPairMatch) {
      if (locationOk && nameOk && !statesMatch) {
        feedbackTitle = 'Clicked state doesn’t match the typed state';
        feedbackMessage = `You clicked ${clickedState} on the map but typed ${matchedTypedState}. Make sure the state you click matches the state you name.`;
      } else if (locationOk && !nameOk) {
        feedbackTitle = 'Right state on the map, check the name';
        feedbackMessage = `You clicked ${clickedState}, which is a valid ${crop?.name}-producing state — check the state name spelling!`;
      } else if (!locationOk && nameOk) {
        feedbackTitle = 'Right state name, check its location';
        feedbackMessage = `${matchedTypedState} is indeed a major ${crop?.name}-producing state, but you clicked ${formatClickRegion(userClick)}. Look at the highlighted states on the map.`;
      } else {
        feedbackTitle = 'Let’s review these crop states';
        feedbackMessage = `You clicked ${formatClickRegion(userClick)}. Valid syllabus states here are: ${validStates.join(', ')}.`;
      }
    }

    return {
      isCorrect: exactPairMatch,
      locationCorrect: locationOk && (!nameOk || statesMatch),
      nameCorrect: nameOk,
      matchedLabel: matchedTypedState ?? clickedState ?? validStates[0],
      feedbackTitle,
      feedbackMessage,
    };
  }

  // -------------------------------------------------------------------------
  // D. Point Locations: Type 1 (Direct Locate) & Type 2/3 (Locate & Name)
  // -------------------------------------------------------------------------
  const validItems = (question.validPointIds ?? [])
    .map(getPointById)
    .filter((item): item is MapPointItem => !!item);

  if (validItems.length === 0) {
    return {
      isCorrect: false,
      locationCorrect: false,
      nameCorrect: false,
      feedbackTitle: 'Configuration error',
      feedbackMessage: 'No valid syllabus targets configured for this question.',
    };
  }

  const allowRiverCorridor = question.type === 'type3' && (question.riverIds?.length ?? 0) > 0;

  // Type 1: Direct Locate (only map click matters)
  if (question.interaction === 'locate-point') {
    const evaluations = validItems.map((item) => ({
      item,
      eval: evaluatePointLocation(userClick, item, allowRiverCorridor),
    }));

    evaluations.sort((a, b) => a.eval.distanceKm - b.eval.distanceKm);
    const winning = evaluations.find((e) => e.eval.ok);
    const closest = winning ?? evaluations[0];
    const target = closest.item;

    if (winning) {
      const extraRiver = target.river ? ` along the ${target.river} basin` : '';
      const locationNote =
        winning.eval.reason === 'state'
          ? `You clicked in ${userClick.clickedState}${extraRiver}`
          : winning.eval.reason === 'vicinity'
            ? `You clicked within ${winning.eval.distanceKm} km of ${target.name} (${target.state})`
            : `You clicked right along the ${target.river} corridor`;

      return {
        isCorrect: true,
        locationCorrect: true,
        nameCorrect: true,
        matchedItemId: target.id,
        matchedLabel: target.displayLabel,
        nearestItemId: target.id,
        distanceKm: winning.eval.distanceKm,
        feedbackTitle: winning.eval.distanceKm <= 95 ? 'Spot on!' : 'Close & accepted!',
        feedbackMessage: `${locationNote} — the exact pin for ${target.displayLabel} is now revealed on the map.`,
      };
    }

    const nearHint = closest.eval.inAcceptedState
      ? `Right state (${userClick.clickedState}), but ~${closest.eval.distanceKm} km from the site.`
      : closest.eval.distanceKm <= 260
        ? `Close! You clicked ${formatClickRegion(userClick)} (~${closest.eval.distanceKm} km away).`
        : `You clicked ${formatClickRegion(userClick)} (~${closest.eval.distanceKm} km away).`;

    return {
      isCorrect: false,
      locationCorrect: false,
      nameCorrect: true,
      nearestItemId: target.id,
      distanceKm: closest.eval.distanceKm,
      feedbackTitle: closest.eval.inAcceptedState
        ? 'Right state — aim closer to the exact region'
        : closest.eval.distanceKm <= 260
          ? 'Close — just outside the target area'
          : 'Not in the right area',
      feedbackMessage: `${nearHint} ${target.displayLabel} is located in ${target.regionHint ?? target.state}.`,
    };
  }

  // Type 2 & Type 3: Locate AND Name a point item (supports multi-answer broad clues!)
  const nameMatchedItems = validItems.filter((item) =>
    isFuzzyMatch(typedAnswer, [item.name, item.displayLabel, ...item.aliases])
  );
  const nameOk = nameMatchedItems.length > 0;

  // Evaluate location against name-matched items first (handles overlapping spots in Gujarat / Maharashtra cleanly!)
  const itemsToCheckForLoc = nameOk ? nameMatchedItems : validItems;
  const locEvaluations = itemsToCheckForLoc.map((item) => ({
    item,
    eval: evaluatePointLocation(userClick, item, allowRiverCorridor),
  }));
  locEvaluations.sort((a, b) => a.eval.distanceKm - b.eval.distanceKm);

  const bestLocWin = locEvaluations.find((e) => e.eval.ok);
  const bestOverall = bestLocWin ?? locEvaluations[0];

  // If typed name didn't match, still check whether the click hit ANY valid item so we can give partial credit feedback
  const anyLocWin =
    bestLocWin ??
    validItems
      .map((item) => ({
        item,
        eval: evaluatePointLocation(userClick, item, allowRiverCorridor),
      }))
      .sort((a, b) => a.eval.distanceKm - b.eval.distanceKm)
      .find((e) => e.eval.ok);

  const locationOk = !!bestLocWin || (!nameOk && !!anyLocWin);
  const isCorrect = nameOk && !!bestLocWin;

  if (isCorrect && bestLocWin) {
    const matched = bestLocWin.item;
    const riverNote = matched.river ? ` (${matched.river} river)` : '';
    const multiNote =
      validItems.length > 1
        ? ` All ${validItems.length} valid syllabus matches are highlighted on the map.`
        : '';

    return {
      isCorrect: true,
      locationCorrect: true,
      nameCorrect: true,
      matchedItemId: matched.id,
      matchedLabel: matched.displayLabel,
      nearestItemId: matched.id,
      distanceKm: bestLocWin.eval.distanceKm,
      feedbackTitle: 'Spot on!',
      feedbackMessage: `Great work — you located and named ${matched.displayLabel}${riverNote} in ${matched.state}.${multiNote}`,
    };
  }

  if (nameOk && !bestLocWin) {
    const namedItem = bestOverall.item;
    return {
      isCorrect: false,
      locationCorrect: false,
      nameCorrect: true,
      matchedItemId: namedItem.id,
      matchedLabel: namedItem.displayLabel,
      nearestItemId: namedItem.id,
      distanceKm: bestOverall.eval.distanceKm,
      feedbackTitle: 'Right name, check the map location',
      feedbackMessage: `You correctly named ${namedItem.displayLabel}, but clicked ${formatClickRegion(userClick)} (~${bestOverall.eval.distanceKm} km away). It is located in ${namedItem.regionHint ?? namedItem.state}.`,
    };
  }

  if (!nameOk && anyLocWin) {
    const locItem = anyLocWin.item;
    const validList = validItems.map((v) => v.name).join(' / ');
    return {
      isCorrect: false,
      locationCorrect: true,
      nameCorrect: false,
      nearestItemId: locItem.id,
      distanceKm: anyLocWin.eval.distanceKm,
      feedbackTitle: 'Right region, check the name',
      feedbackMessage: `Your click ${formatClickRegion(userClick)} was in the right area! The syllabus answer here is ${validList}.`,
    };
  }

  const fallback = bestOverall.item;
  const validList = validItems.map((v) => v.name).join(' / ');
  return {
    isCorrect: false,
    locationCorrect: false,
    nameCorrect: false,
    nearestItemId: fallback.id,
    distanceKm: bestOverall.eval.distanceKm,
    feedbackTitle: 'Let’s review this location',
    feedbackMessage: `You clicked ${formatClickRegion(userClick)}. Look for ${validList} in ${fallback.regionHint ?? fallback.state}.`,
  };
}
