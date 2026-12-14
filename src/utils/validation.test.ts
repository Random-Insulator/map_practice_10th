import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP_POINTS } from '../data/syllabus';
import {
  findClickedState,
  haversineKm,
  isFuzzyMatch,
  type IndiaFeatureCollection,
} from './geo';
import { validateQuestionAttempt } from './validation';
import {
  buildQuestionBank,
  generateBoardMockRound,
  generatePracticeRound,
} from './questionGenerator';

const indiaGeo: IndiaFeatureCollection = JSON.parse(
  fs.readFileSync(new URL('../data/india-states.geo.json', import.meta.url), 'utf8')
);

test('fuzzy name matcher accepts minor typos & aliases while rejecting sloppy spellings', () => {
  assert.equal(isFuzzyMatch('Hirakund', ['Hirakud', 'Hirakud Dam']), true);
  assert.equal(isFuzzyMatch('Nagarjun Sagar', ['Nagarjuna Sagar']), true);
  assert.equal(isFuzzyMatch('UP', ['Uttar Pradesh']), true);
  assert.equal(isFuzzyMatch('Orissa', ['Odisha']), true);
  assert.equal(isFuzzyMatch('regur', ['Black Soil (Regur)', 'regur']), true);
  assert.equal(isFuzzyMatch('Cochin', ['Kochi', 'cochin']), true);
  assert.equal(isFuzzyMatch('Bhakra', ['Bhakra Nangal', 'bhakra']), true);
  assert.equal(isFuzzyMatch('Mumbai', ['Chennai']), false);

  // Stricter spelling checks: short names require exact match & medium names allow at most 1 edit
  assert.equal(isFuzzyMatch('Duri', ['Durg']), false);
  assert.equal(isFuzzyMatch('Hirakndd', ['Hirakud']), false);
  assert.equal(isFuzzyMatch('Surratx', ['Surat']), false);
  assert.equal(isFuzzyMatch('Kochyy', ['Kochi']), false);
});

test('GeoJSON state lookup resolves Indian states accurately', () => {
  assert.equal(findClickedState([83.87, 21.57], indiaGeo.features), 'Odisha');
  assert.equal(findClickedState([72.69, 22.75], indiaGeo.features), 'Gujarat');
  assert.equal(findClickedState([84.91, 26.65], indiaGeo.features), 'Bihar');
  assert.equal(findClickedState([76.43, 31.41], indiaGeo.features), 'Himachal Pradesh');
});

test('balanced location validation accepts clicks in target state region while rejecting far-off clicks in huge states', () => {
  const bank = buildQuestionBank(() => 0.42);
  const hirakudQ = bank.find((q) => q.id === 't1-dam-hirakud');
  assert.ok(hirakudQ);

  // Clicking in western/central Odisha (~75 km from Hirakud) should PASS
  const westernOdisha: [number, number] = [84.5, 21.2];
  const stateNear = findClickedState(westernOdisha, indiaGeo.features);
  assert.equal(stateNear, 'Odisha');
  const nearRes = validateQuestionAttempt(
    hirakudQ,
    { coords: westernOdisha, clickedState: stateNear },
    ''
  );
  assert.equal(nearRes.isCorrect, true);
  assert.equal(nearRes.locationCorrect, true);

  // Clicking on the far eastern coast of Odisha (~247 km away) should now be REJECTED as too far
  const farEasternOdisha: [number, number] = [85.82, 20.29];
  const stateFar = findClickedState(farEasternOdisha, indiaGeo.features);
  assert.equal(stateFar, 'Odisha');
  const farRes = validateQuestionAttempt(
    hirakudQ,
    { coords: farEasternOdisha, clickedState: stateFar },
    ''
  );
  assert.equal(farRes.isCorrect, false);
  assert.equal(farRes.locationCorrect, false);

  // Border site: Bhakra Nangal still accepts nearby Punjab click (~80 km away)
  const bhakraQ = bank.find((q) => q.id === 't1-dam-bhakra-nangal');
  assert.ok(bhakraQ);
  const punjabClick: [number, number] = [75.85, 30.9];
  const pbState = findClickedState(punjabClick, indiaGeo.features);
  assert.equal(pbState, 'Punjab');
  const pbRes = validateQuestionAttempt(
    bhakraQ,
    { coords: punjabClick, clickedState: pbState },
    ''
  );
  assert.equal(pbRes.isCorrect, true);
});

test('broad Type 2 clue in Gujarat accepts Kheda, Ahmedabad, or Dandi when clicked in their respective region', () => {
  const bank = buildQuestionBank(() => 0.3);
  const gujaratHistQ = bank.find((q) => q.id === 't2-hist-gujarat');
  assert.ok(gujaratHistQ);

  const centralGujarat: [number, number] = [72.6, 22.8];
  const state = findClickedState(centralGujarat, indiaGeo.features);
  assert.equal(state, 'Gujarat');

  for (const name of ['Kheda', 'Ahmedabad']) {
    const res = validateQuestionAttempt(
      gujaratHistQ,
      { coords: centralGujarat, clickedState: state },
      name
    );
    assert.equal(res.isCorrect, true, `Expected ${name} to be accepted in central Gujarat`);
  }

  // Clicking central Gujarat (~213 km north of Dandi) should reject Dandi under tighter checking
  const farDandi = validateQuestionAttempt(
    gujaratHistQ,
    { coords: centralGujarat, clickedState: state },
    'Dandi'
  );
  assert.equal(farDandi.isCorrect, false);

  // Clicking southern coastal Gujarat accepts Dandi
  const southGujarat: [number, number] = [72.85, 21.0];
  const southState = findClickedState(southGujarat, indiaGeo.features);
  const dandiRes = validateQuestionAttempt(
    gujaratHistQ,
    { coords: southGujarat, clickedState: southState },
    'Dandi'
  );
  assert.equal(dandiRes.isCorrect, true, 'Expected Dandi to be accepted on the southern Gujarat coast');
});

test('Type 3 river clue accepts either Sutlej (Bhakra Nangal) or Mahanadi (Hirakud)', () => {
  const bank = buildQuestionBank(() => 0.5);
  const riverQ = bank.find((q) => q.id === 't3-dam-sutlej-mahanadi');
  assert.ok(riverQ);

  const res1 = validateQuestionAttempt(
    riverQ,
    { coords: [76.2, 31.3], clickedState: 'Punjab' },
    'Bhakra Nangal'
  );
  assert.equal(res1.isCorrect, true);

  const res2 = validateQuestionAttempt(
    riverQ,
    { coords: [84.5, 20.8], clickedState: 'Odisha' },
    'Hirakund' // spelling typo tolerance
  );
  assert.equal(res2.isCorrect, true);
});

test('Soil Map-to-Name and Major Crop states validate accurately', () => {
  const bank = buildQuestionBank(() => 0.25);

  const aridMapQ = bank.find((q) => q.id === 't3-map-soil-arid');
  assert.ok(aridMapQ);
  const soilRes = validateQuestionAttempt(aridMapQ, null, 'Arid Soil');
  assert.equal(soilRes.isCorrect, true);

  const wheatQ = bank.find((q) => q.id === 't2-crop-wheat-north');
  assert.ok(wheatQ);
  const wheatRes = validateQuestionAttempt(
    wheatQ,
    { coords: [75.8, 30.9], clickedState: 'Punjab' },
    'Punjab'
  );
  assert.equal(wheatRes.isCorrect, true);

  const wrongWheatRes = validateQuestionAttempt(
    wheatQ,
    { coords: [76.3, 10.0], clickedState: 'Kerala' },
    'Kerala'
  );
  assert.equal(wrongWheatRes.isCorrect, false);
});

test('5-Mark Board Mock strictly contains 2 History + 3 Geography questions', () => {
  const mockRound = generateBoardMockRound(() => 0.37);
  assert.equal(mockRound.length, 5);
  const histCount = mockRound.filter((q) => q.subject === 'history').length;
  const geoCount = mockRound.filter((q) => q.subject === 'geography').length;
  assert.equal(histCount, 2);
  assert.equal(geoCount, 3);
});

test('Practice round respects Topic and Question Type filters', () => {
  const damsT1 = generatePracticeRound('dams', 'type1', 5, () => 0.2);
  assert.ok(damsT1.length > 0);
  assert.ok(damsT1.every((q) => q.topic === 'dams' && q.type === 'type1'));

  const histT3 = generatePracticeRound('history', 'type3', 5, () => 0.6);
  assert.ok(histT3.length > 0);
  assert.ok(histT3.every((q) => q.topic === 'history' && q.type === 'type3'));

  // Haversine sanity check: Delhi to Mumbai ~1148 km
  const km = haversineKm([77.2, 28.6], [72.88, 19.08]);
  assert.ok(km > 1100 && km < 1200);
});

test('Mineral Resources, Coal Mines, Oil Fields, Thermal Power, and Nuclear Power are cleanly separated', () => {
  const mineralPts = MAP_POINTS.filter((p) => p.topic === 'mineral-resources');
  const coalPts = MAP_POINTS.filter((p) => p.topic === 'coal-mines');
  const oilPts = MAP_POINTS.filter((p) => p.topic === 'oil-fields');
  const thermalPts = MAP_POINTS.filter((p) => p.topic === 'thermal-power');
  const nuclearPts = MAP_POINTS.filter((p) => p.topic === 'nuclear-power');

  assert.equal(mineralPts.length, 5);
  assert.ok(mineralPts.every((p) => p.subCategory === 'iron-ore'));

  assert.equal(coalPts.length, 4);
  assert.ok(coalPts.every((p) => p.subCategory === 'coal'));

  assert.equal(oilPts.length, 6);
  assert.ok(oilPts.every((p) => p.subCategory === 'oil'));

  assert.equal(thermalPts.length, 3);
  assert.ok(thermalPts.every((p) => p.subCategory === 'thermal'));

  assert.equal(nuclearPts.length, 4);
  assert.ok(nuclearPts.every((p) => p.subCategory === 'nuclear'));

  for (const t of [
    'mineral-resources',
    'coal-mines',
    'oil-fields',
    'thermal-power',
    'nuclear-power',
  ] as const) {
    const round = generatePracticeRound(t, 'mixed', 8, () => 0.35);
    assert.ok(round.length > 0, `Expected questions for ${t}`);
    assert.ok(round.every((q) => q.topic === t));
    // Verify MCQ questions always provide 4 distinct choices (including 3-plant thermal-power)
    for (const q of round.filter((item) => item.choices)) {
      assert.equal(q.choices!.length, 4, `Expected 4 MCQ choices for ${q.id}`);
    }
  }
});

test('Cotton Textile Industries and Iron & Steel Plants resolve to exact Indian states and validate forgivingly', () => {
  const cottonPts = MAP_POINTS.filter((p) => p.topic === 'cotton-textiles');
  const steelPts = MAP_POINTS.filter((p) => p.topic === 'iron-steel');

  assert.equal(cottonPts.length, 5);
  assert.equal(steelPts.length, 6);

  for (const pt of [...cottonPts, ...steelPts]) {
    const resolvedState = findClickedState(pt.coords, indiaGeo.features);
    assert.equal(
      resolvedState,
      pt.state,
      `Expected ${pt.name} (${pt.coords}) to fall inside ${pt.state}, got ${resolvedState}`
    );
  }

  // Multi-match Jharkhand steel question accepts both Bokaro and Jamshedpur
  const bank = buildQuestionBank(() => 0.5);
  const jhSteelQ = bank.find((q) => q.id === 't2-steel-jharkhand');
  assert.ok(jhSteelQ);
  for (const answer of ['Bokaro', 'Jamshedpur', 'TISCO']) {
    const res = validateQuestionAttempt(
      jhSteelQ,
      { coords: [86.18, 23.2], clickedState: 'Jharkhand' },
      answer
    );
    assert.equal(res.isCorrect, true, `Expected ${answer} to be accepted for Jharkhand steel plants`);
  }

  // Cotton textile Type 2 question accepts Kanpur with spelling tolerance
  const upCottonQ = bank.find((q) => q.id === 't2-cotton-up');
  assert.ok(upCottonQ);
  const kanpurRes = validateQuestionAttempt(
    upCottonQ,
    { coords: [80.33, 26.45], clickedState: 'Uttar Pradesh' },
    'Kanpur cotton textile'
  );
  assert.equal(kanpurRes.isCorrect, true);
});

test('Geography Only (all-geography) generates strictly Geography questions with zero History across all filters', () => {
  for (const typeFilter of ['mixed', 'type1', 'type2', 'type3'] as const) {
    const round = generatePracticeRound('all-geography', typeFilter, 8, () => 0.41);
    assert.equal(round.length, 8, `Expected 8 questions for all-geography (${typeFilter})`);
    assert.ok(
      round.every((q) => q.subject === 'geography' && q.topic !== 'history'),
      `Found non-Geography question in all-geography (${typeFilter})`
    );
    if (typeFilter !== 'mixed') {
      assert.ok(round.every((q) => q.type === typeFilter));
    }
  }

  // Mixed round should span multiple question types
  const mixedRound = generatePracticeRound('all-geography', 'mixed', 8, () => 0.27);
  const distinctTypes = new Set(mixedRound.map((q) => q.type));
  assert.equal(distinctTypes.size, 3);
});

test('Multi-chapter selection builds balanced rounds strictly from selected chapters and rejects mismatched crop state click/name', () => {
  const chosen = ['dams', 'coal-mines', 'history'] as const;
  const round = generatePracticeRound([...chosen], 'mixed', 8, () => 0.33);
  assert.equal(round.length, 8);
  assert.ok(round.every((q) => chosen.includes(q.topic as (typeof chosen)[number])));

  // Round-robin should guarantee at least 1 question from every selected chapter
  for (const ch of chosen) {
    assert.ok(
      round.some((q) => q.topic === ch),
      `Expected at least one question from selected chapter ${ch}`
    );
  }

  // Type 2 crop state must match clicked state with typed state
  const bank = buildQuestionBank(() => 0.25);
  const wheatQ = bank.find((q) => q.id === 't2-crop-wheat-north');
  assert.ok(wheatQ);
  const mismatchRes = validateQuestionAttempt(
    wheatQ,
    { coords: [75.8, 30.9], clickedState: 'Punjab' },
    'Uttar Pradesh'
  );
  assert.equal(mismatchRes.isCorrect, false);
});



