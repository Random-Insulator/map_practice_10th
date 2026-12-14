import { CROP_ITEMS, MAP_POINTS, SOIL_TYPES } from '../data/syllabus';
import type {
  ConcreteTopicId,
  MapPointItem,
  QuestionTypeFilter,
  QuizQuestion,
  TopicId,
} from '../types/map';

function shuffleWithRng<T>(arr: T[], rng: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildMcqChoices(
  correctLabels: string[],
  pool: string[],
  rng: () => number
): string[] {
  const primary = correctLabels[0];
  const distractors = shuffleWithRng(
    Array.from(
      new Set(pool.filter((name) => !correctLabels.includes(name)))
    ),
    rng
  ).slice(0, 3);
  return shuffleWithRng([primary, ...distractors], rng);
}

function getPoolNamesForPoint(item: MapPointItem): string[] {
  const sameSub = MAP_POINTS.filter(
    (p) => !p.isBonus && p.subCategory === item.subCategory
  ).map((p) => p.name);
  if (sameSub.length >= 4) return sameSub;
  if (item.subCategory === 'thermal' || item.subCategory === 'nuclear') {
    return MAP_POINTS.filter(
      (p) => !p.isBonus && (p.subCategory === 'thermal' || p.subCategory === 'nuclear')
    ).map((p) => p.name);
  }
  return MAP_POINTS.filter((p) => !p.isBonus && p.topic === item.topic).map(
    (p) => p.name
  );
}

/**
 * Generates the complete structured pool of Class 10 questions across all 3 typologies and all chapters.
 */
export function buildQuestionBank(rng: () => number = Math.random): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  const corePoints = MAP_POINTS.filter((p) => !p.isBonus);

  // =========================================================================
  // TYPE 1: DIRECT LOCATE (Points, Soils, Crops)
  // =========================================================================
  for (const pt of corePoints) {
    let prompt = `Click on the map where ${pt.displayLabel} is located.`;
    if (pt.topic === 'history' && pt.subCategory === 'congress-session') {
      prompt = `Click on the map where the ${pt.year} Congress Session (${pt.name.split(' ')[0]}) was held.`;
    } else if (pt.topic === 'history') {
      prompt = `Click on the map where ${pt.name} is located.`;
    } else if (pt.subCategory === 'dam') {
      prompt = `Click on the map where ${pt.name} Dam is located.`;
    }

    questions.push({
      id: `t1-${pt.id}`,
      type: 'type1',
      interaction: 'locate-point',
      subject: pt.subject,
      topic: pt.topic,
      prompt,
      helperText: 'Click the general state or region on the map — exact pinpoint accuracy is not required.',
      validPointIds: [pt.id],
      riverIds: pt.riverId ? [pt.riverId] : undefined,
      canonicalAnswerLabel: pt.displayLabel,
      allSyllabusMatches: [`${pt.displayLabel} (${pt.state})`],
      explanation: pt.notes,
    });
  }

  for (const soil of SOIL_TYPES) {
    questions.push({
      id: `t1-${soil.id}`,
      type: 'type1',
      interaction: 'locate-soil-state',
      subject: 'geography',
      topic: 'soils',
      prompt: `Click on a state or region known for ${soil.name}.`,
      helperText: 'Click any dominant state where this soil type is widely found.',
      targetSoilId: soil.id,
      validStates: soil.dominantStates,
      canonicalAnswerLabel: soil.name,
      allSyllabusMatches: soil.dominantStates,
      explanation: soil.notes,
    });
  }

  for (const crop of CROP_ITEMS) {
    questions.push({
      id: `t1-${crop.id}`,
      type: 'type1',
      interaction: 'locate-crop-state',
      subject: 'geography',
      topic: 'crops',
      prompt: `Click on a major ${crop.name}-producing state on the map.`,
      helperText: 'Any valid NCERT major producing state for this crop is accepted.',
      targetCropId: crop.id,
      validStates: crop.majorStates,
      canonicalAnswerLabel: `${crop.name} (${crop.majorStates.slice(0, 3).join(', ')})`,
      allSyllabusMatches: crop.majorStates,
      explanation: crop.notes,
    });
  }

  // =========================================================================
  // TYPE 2: STATE / REGION CLUE + NAME
  // =========================================================================
  const type2PointSpecs: {
    id: string;
    topic: Exclude<TopicId, 'all' | 'all-geography' | 'soils' | 'crops'>;
    subject: 'geography' | 'history';
    prompt: string;
    validIds: string[];
    explanation: string;
  }[] = [
    // Dams
    {
      id: 't2-dam-odisha',
      topic: 'dams',
      subject: 'geography',
      prompt: 'Locate a major dam in Odisha and name it.',
      validIds: ['dam-hirakud'],
      explanation: 'Hirakud Dam is built on the Mahanadi river in Odisha.',
    },
    {
      id: 't2-dam-gujarat',
      topic: 'dams',
      subject: 'geography',
      prompt: 'Locate a major multi-purpose dam in Gujarat and name it.',
      validIds: ['dam-sardar-sarovar'],
      explanation: 'Sardar Sarovar Dam stands on the Narmada river in eastern Gujarat.',
    },
    {
      id: 't2-dam-uttarakhand',
      topic: 'dams',
      subject: 'geography',
      prompt: 'Locate India’s tallest dam in Uttarakhand and name it.',
      validIds: ['dam-tehri'],
      explanation: 'Tehri Dam is built on the Bhagirathi river in Uttarakhand.',
    },
    {
      id: 't2-dam-rajasthan',
      topic: 'dams',
      subject: 'geography',
      prompt: 'Locate a major dam in Rajasthan and name it.',
      validIds: ['dam-rana-pratap-sagar'],
      explanation: 'Rana Pratap Sagar Dam is built on the Chambal river in southeastern Rajasthan.',
    },
    {
      id: 't2-dam-jk',
      topic: 'dams',
      subject: 'geography',
      prompt: 'Locate a hydroelectric dam in Jammu & Kashmir and name it.',
      validIds: ['dam-salal'],
      explanation: 'Salal Dam is located on the Chenab river in Jammu & Kashmir.',
    },
    {
      id: 't2-dam-karnataka',
      topic: 'dams',
      subject: 'geography',
      prompt: 'Locate a major dam in Karnataka and name it.',
      validIds: ['dam-tungabhadra'],
      explanation: 'Tungabhadra Dam is located across the Tungabhadra river in Karnataka.',
    },
    // Mineral Resources (Iron Ore Mines)
    {
      id: 't2-iron-odisha',
      topic: 'mineral-resources',
      subject: 'geography',
      prompt: 'Locate the major iron ore mining centre in Odisha and name it.',
      validIds: ['iron-mayurbhanj'],
      explanation: 'Mayurbhanj in northern Odisha is a key centre of the Odisha–Jharkhand iron ore belt.',
    },
    {
      id: 't2-iron-chhattisgarh',
      topic: 'mineral-resources',
      subject: 'geography',
      prompt: 'Locate a major iron ore mining centre in Chhattisgarh and name it.',
      validIds: ['iron-durg', 'iron-bailadila'],
      explanation: 'Durg and Bailadila are the two NCERT iron ore mines in Chhattisgarh.',
    },
    {
      id: 't2-iron-karnataka',
      topic: 'mineral-resources',
      subject: 'geography',
      prompt: 'Locate a major iron ore mine in Karnataka and name it.',
      validIds: ['iron-ballari', 'iron-kudremukh'],
      explanation: 'Ballari and Kudremukh are the two major NCERT iron ore mines in Karnataka.',
    },
    // Coal Mines
    {
      id: 't2-coal-wb',
      topic: 'coal-mines',
      subject: 'geography',
      prompt: 'Locate a major coal mine in West Bengal and name it.',
      validIds: ['coal-raniganj'],
      explanation: 'Raniganj in western West Bengal is India’s oldest Gondwana coalfield.',
    },
    {
      id: 't2-coal-jharkhand',
      topic: 'coal-mines',
      subject: 'geography',
      prompt: 'Locate a major coal mine in Jharkhand and name it.',
      validIds: ['coal-bokaro'],
      explanation: 'Bokaro in Jharkhand’s Damodar Valley is a major Gondwana coalfield.',
    },
    {
      id: 't2-coal-odisha',
      topic: 'coal-mines',
      subject: 'geography',
      prompt: 'Locate the major coal mining centre in Odisha and name it.',
      validIds: ['coal-talcher'],
      explanation: 'Talcher in central Odisha holds one of India’s largest coal reserves.',
    },
    {
      id: 't2-coal-tn',
      topic: 'coal-mines',
      subject: 'geography',
      prompt: 'Locate the lignite coal mining centre in Tamil Nadu and name it.',
      validIds: ['coal-neyveli'],
      explanation: 'Neyveli in Tamil Nadu has India’s principal lignite coal deposits.',
    },
    // Oil Fields
    {
      id: 't2-oil-assam',
      topic: 'oil-fields',
      subject: 'geography',
      prompt: 'Locate a major onshore oil field in Assam and name it.',
      validIds: ['oil-digboi', 'oil-naharkatia'],
      explanation: 'Both Digboi and Naharkatia in upper Assam are key NCERT oil fields.',
    },
    {
      id: 't2-oil-gujarat',
      topic: 'oil-fields',
      subject: 'geography',
      prompt: 'Locate an onshore oil field in Gujarat and name it.',
      validIds: ['oil-kalol', 'oil-ankleshwar'],
      explanation: 'Kalol and Ankleshwar are the two major syllabus oil fields in Gujarat.',
    },
    {
      id: 't2-oil-offshore-mh',
      topic: 'oil-fields',
      subject: 'geography',
      prompt: 'Locate an offshore oil field in the Arabian Sea off Maharashtra and name it.',
      validIds: ['oil-mumbai-high', 'oil-bassein'],
      explanation: 'Mumbai High and Bassein are the two major offshore oil/gas fields off the Maharashtra coast.',
    },
    // Thermal Power Plants
    {
      id: 't2-thermal-assam',
      topic: 'thermal-power',
      subject: 'geography',
      prompt: 'Locate the major thermal power plant in Assam and name it.',
      validIds: ['thermal-namrup'],
      explanation: 'Namrup in eastern Assam is an important natural-gas-based thermal power station.',
    },
    {
      id: 't2-thermal-mp-up',
      topic: 'thermal-power',
      subject: 'geography',
      prompt: 'Locate the thermal power plant along the Madhya Pradesh–Uttar Pradesh border and name it.',
      validIds: ['thermal-singrauli'],
      explanation: 'Singrauli is a major coal-pithead super thermal power station on the MP–UP border.',
    },
    {
      id: 't2-thermal-telangana',
      topic: 'thermal-power',
      subject: 'geography',
      prompt: 'Locate the major thermal power plant in Telangana and name it.',
      validIds: ['thermal-ramagundam'],
      explanation: 'Ramagundam is a major super thermal power station in northern Telangana.',
    },
    // Nuclear Power Plants
    {
      id: 't2-nuclear-up',
      topic: 'nuclear-power',
      subject: 'geography',
      prompt: 'Locate the nuclear power plant in Uttar Pradesh and name it.',
      validIds: ['nuclear-narora'],
      explanation: 'Narora Atomic Power Station is situated in western Uttar Pradesh.',
    },
    {
      id: 't2-nuclear-gujarat',
      topic: 'nuclear-power',
      subject: 'geography',
      prompt: 'Locate the nuclear power plant in Gujarat and name it.',
      validIds: ['nuclear-kakrapara'],
      explanation: 'Kakrapara Atomic Power Station is located in southern Gujarat near the Tapi river.',
    },
    {
      id: 't2-nuclear-mh',
      topic: 'nuclear-power',
      subject: 'geography',
      prompt: 'Locate the nuclear power plant in Maharashtra and name it.',
      validIds: ['nuclear-tarapur'],
      explanation: 'Tarapur in Maharashtra is India’s first commercial nuclear power station.',
    },
    {
      id: 't2-nuclear-tn',
      topic: 'nuclear-power',
      subject: 'geography',
      prompt: 'Locate the nuclear power plant in Tamil Nadu and name it.',
      validIds: ['nuclear-kalpakkam'],
      explanation: 'Kalpakkam (Madras Atomic Power Station) is located south of Chennai in Tamil Nadu.',
    },
    // Cotton Textile Industries
    {
      id: 't2-cotton-mp',
      topic: 'cotton-textiles',
      subject: 'geography',
      prompt: 'Locate the major cotton textile centre in Madhya Pradesh and name it.',
      validIds: ['cotton-indore'],
      explanation: 'Indore on the Malwa Plateau is Madhya Pradesh’s major NCERT cotton textile centre.',
    },
    {
      id: 't2-cotton-gujarat',
      topic: 'cotton-textiles',
      subject: 'geography',
      prompt: 'Locate the major cotton textile centre in Gujarat and name it.',
      validIds: ['cotton-surat'],
      explanation: 'Surat on the southern Gujarat coast is a leading NCERT cotton textile centre.',
    },
    {
      id: 't2-cotton-up',
      topic: 'cotton-textiles',
      subject: 'geography',
      prompt: 'Locate the major cotton textile centre in Uttar Pradesh and name it.',
      validIds: ['cotton-kanpur'],
      explanation: 'Kanpur in Uttar Pradesh is the leading cotton textile hub of Northern India.',
    },
    {
      id: 't2-cotton-tn',
      topic: 'cotton-textiles',
      subject: 'geography',
      prompt: 'Locate the major cotton textile centre in Tamil Nadu and name it.',
      validIds: ['cotton-coimbatore'],
      explanation: 'Coimbatore in Tamil Nadu is famous as the "Manchester of South India".',
    },
    {
      id: 't2-cotton-mh',
      topic: 'cotton-textiles',
      subject: 'geography',
      prompt: 'Locate the premier cotton textile centre in Maharashtra and name it.',
      validIds: ['cotton-mumbai'],
      explanation: 'Mumbai in Maharashtra is India’s historic premier cotton textile centre.',
    },
    // Iron and Steel Plants
    {
      id: 't2-steel-jharkhand',
      topic: 'iron-steel',
      subject: 'geography',
      prompt: 'Locate a major iron and steel plant in Jharkhand and name it.',
      validIds: ['steel-bokaro', 'steel-jamshedpur'],
      explanation: 'Both Bokaro and Jamshedpur are major NCERT iron and steel plants in Jharkhand.',
    },
    {
      id: 't2-steel-wb',
      topic: 'iron-steel',
      subject: 'geography',
      prompt: 'Locate the iron and steel plant in West Bengal and name it.',
      validIds: ['steel-durgapur'],
      explanation: 'Durgapur Steel Plant is located in West Bengal’s Damodar Valley.',
    },
    {
      id: 't2-steel-chhattisgarh',
      topic: 'iron-steel',
      subject: 'geography',
      prompt: 'Locate the public-sector iron and steel plant in Chhattisgarh and name it.',
      validIds: ['steel-bhilai'],
      explanation: 'Bhilai Steel Plant is situated in central Chhattisgarh near Durg.',
    },
    {
      id: 't2-steel-karnataka',
      topic: 'iron-steel',
      subject: 'geography',
      prompt: 'Locate the iron and steel plant in Karnataka and name it.',
      validIds: ['steel-vijayanagar'],
      explanation: 'Vijayanagar Steel Plant is situated in Karnataka’s Ballari–Hospet iron ore belt.',
    },
    {
      id: 't2-steel-tn',
      topic: 'iron-steel',
      subject: 'geography',
      prompt: 'Locate the iron and steel plant in Tamil Nadu and name it.',
      validIds: ['steel-salem'],
      explanation: 'Salem Steel Plant in Tamil Nadu is known for stainless steel production.',
    },
    // Software Technology Parks
    {
      id: 't2-stp-mh',
      topic: 'software',
      subject: 'geography',
      prompt: 'Locate a Software Technology Park in Maharashtra and name it.',
      validIds: ['stp-mumbai', 'stp-pune'],
      explanation: 'Both Mumbai and Pune are major NCERT Software Technology Parks in Maharashtra.',
    },
    {
      id: 't2-stp-karnataka',
      topic: 'software',
      subject: 'geography',
      prompt: 'Locate the Software Technology Park in Karnataka and name it.',
      validIds: ['stp-bengaluru'],
      explanation: 'Bengaluru is Karnataka’s Software Technology Park and India’s Electronic Capital.',
    },
    {
      id: 't2-stp-kerala',
      topic: 'software',
      subject: 'geography',
      prompt: 'Locate the Software Technology Park in Kerala and name it.',
      validIds: ['stp-thiruvananthapuram'],
      explanation: 'Thiruvananthapuram is India’s southernmost Software Technology Park.',
    },
    {
      id: 't2-stp-gujarat',
      topic: 'software',
      subject: 'geography',
      prompt: 'Locate the Software Technology Park in Gujarat and name it.',
      validIds: ['stp-gandhinagar'],
      explanation: 'Gandhinagar is Gujarat’s syllabus Software Technology Park.',
    },
    // Lifelines: Seaports & Airports
    {
      id: 't2-port-gujarat',
      topic: 'lifelines',
      subject: 'geography',
      prompt: 'Locate a major seaport in Gujarat and name it.',
      validIds: ['port-kandla'],
      explanation: 'Kandla (Deendayal Port) in Kuchchh is Gujarat’s major tidal seaport.',
    },
    {
      id: 't2-port-tn',
      topic: 'lifelines',
      subject: 'geography',
      prompt: 'Locate a major seaport in Tamil Nadu and name it.',
      validIds: ['port-chennai', 'port-tuticorin'],
      explanation: 'Chennai and Tuticorin are both major NCERT seaports in Tamil Nadu.',
    },
    {
      id: 't2-port-odisha',
      topic: 'lifelines',
      subject: 'geography',
      prompt: 'Locate a major seaport in Odisha and name it.',
      validIds: ['port-paradip'],
      explanation: 'Paradip Port on the Odisha coast specialises in iron ore exports.',
    },
    {
      id: 't2-airport-punjab',
      topic: 'lifelines',
      subject: 'geography',
      prompt: 'Locate the international airport in Punjab and name it.',
      validIds: ['airport-raja-sansi'],
      explanation: 'Raja Sansi (Sri Guru Ram Dass Jee) International Airport serves Amritsar, Punjab.',
    },
    {
      id: 't2-airport-wb',
      topic: 'lifelines',
      subject: 'geography',
      prompt: 'Locate the international airport in West Bengal and name it.',
      validIds: ['airport-netaji'],
      explanation: 'Netaji Subhash Chandra Bose International Airport serves Kolkata, West Bengal.',
    },
    // History
    {
      id: 't2-hist-gujarat',
      topic: 'history',
      subject: 'history',
      prompt: 'Locate a Satyagraha / National Movement centre in Gujarat and name it.',
      validIds: ['hist-kheda-1917', 'hist-ahmedabad-1918', 'hist-dandi-1930'],
      explanation: 'Gujarat has three key NCERT movement centres: Kheda (1917), Ahmedabad (1918), and Dandi (1930).',
    },
    {
      id: 't2-hist-bihar',
      topic: 'history',
      subject: 'history',
      prompt: 'Locate the 1917 Satyagraha centre in Bihar and name it.',
      validIds: ['hist-champaran-1917'],
      explanation: 'Champaran in Bihar was the site of Gandhiji’s 1917 indigo planters’ Satyagraha.',
    },
    {
      id: 't2-hist-mh',
      topic: 'history',
      subject: 'history',
      prompt: 'Locate the 1920 Congress Session site in Maharashtra and name it.',
      validIds: ['hist-nagpur-1920'],
      explanation: 'The December 1920 Congress Session was held at Nagpur, Maharashtra.',
    },
    {
      id: 't2-hist-punjab',
      topic: 'history',
      subject: 'history',
      prompt: 'Locate the 1919 National Movement site in Punjab and name it.',
      validIds: ['hist-amritsar-1919'],
      explanation: 'Amritsar (Jallianwala Bagh) in Punjab was the site of the 13 April 1919 massacre.',
    },
  ];

  for (const spec of type2PointSpecs) {
    const validItems = spec.validIds
      .map((id) => corePoints.find((p) => p.id === id))
      .filter((p): p is MapPointItem => !!p);
    if (validItems.length === 0) continue;

    const pool = getPoolNamesForPoint(validItems[0]);
    const validNames = validItems.map((i) => i.name);

    questions.push({
      id: spec.id,
      type: 'type2',
      interaction: 'locate-and-name-point',
      subject: spec.subject,
      topic: spec.topic,
      prompt: spec.prompt,
      helperText:
        validItems.length > 1
          ? 'Multiple syllabus answers fit this clue — click the region and name any valid one.'
          : 'Click the state or general region on the map, then type or select its name.',
      validPointIds: spec.validIds,
      choices: buildMcqChoices(validNames, pool, rng),
      canonicalAnswerLabel: validNames.join(' / '),
      allSyllabusMatches: validItems.map((v) => `${v.displayLabel} (${v.state})`),
      explanation: spec.explanation,
    });
  }

  // Type 2: Crop-producing state in region + Name the state
  const cropRegionSpecs: {
    id: string;
    cropId: string;
    prompt: string;
    validStates: string[];
  }[] = [
    {
      id: 't2-crop-wheat-north',
      cropId: 'crop-wheat',
      prompt: 'Locate a major Wheat-producing state in North India and name the state.',
      validStates: ['Uttar Pradesh', 'Punjab', 'Haryana', 'Rajasthan', 'Madhya Pradesh'],
    },
    {
      id: 't2-crop-rice-east',
      cropId: 'crop-rice',
      prompt: 'Locate a major Rice-producing state in Eastern India and name the state.',
      validStates: ['West Bengal', 'Odisha', 'Assam'],
    },
    {
      id: 't2-crop-cotton-west',
      cropId: 'crop-cotton',
      prompt: 'Locate a major Cotton-producing state in Western India and name the state.',
      validStates: ['Maharashtra', 'Gujarat'],
    },
    {
      id: 't2-crop-tea-east',
      cropId: 'crop-tea',
      prompt: 'Locate a major Tea-producing state in Northeast / Eastern India and name the state.',
      validStates: ['Assam', 'West Bengal'],
    },
    {
      id: 't2-crop-coffee-south',
      cropId: 'crop-coffee',
      prompt: 'Locate a major Coffee-producing state in South India and name the state.',
      validStates: ['Karnataka', 'Kerala', 'Tamil Nadu'],
    },
    {
      id: 't2-crop-jute-east',
      cropId: 'crop-jute',
      prompt: 'Locate a major Jute-producing state in Eastern India and name the state.',
      validStates: ['West Bengal', 'Bihar', 'Assam', 'Odisha'],
    },
    {
      id: 't2-crop-rubber-south',
      cropId: 'crop-rubber',
      prompt: 'Locate a major Rubber-producing state in South India and name the state.',
      validStates: ['Kerala', 'Tamil Nadu', 'Karnataka'],
    },
    {
      id: 't2-crop-sugarcane-north',
      cropId: 'crop-sugarcane',
      prompt: 'Locate a major Sugarcane-producing state in Northern India and name the state.',
      validStates: ['Uttar Pradesh', 'Bihar'],
    },
  ];

  const commonStateDistractors = [
    'Punjab',
    'Uttar Pradesh',
    'Maharashtra',
    'Gujarat',
    'West Bengal',
    'Odisha',
    'Assam',
    'Karnataka',
    'Kerala',
    'Tamil Nadu',
    'Rajasthan',
    'Madhya Pradesh',
    'Bihar',
    'Telangana',
  ];

  for (const spec of cropRegionSpecs) {
    const crop = CROP_ITEMS.find((c) => c.id === spec.cropId);
    if (!crop) continue;
    questions.push({
      id: spec.id,
      type: 'type2',
      interaction: 'locate-and-name-crop-state',
      subject: 'geography',
      topic: 'crops',
      prompt: spec.prompt,
      helperText: 'Click any valid producing state on the map and type/select that state’s name.',
      targetCropId: crop.id,
      validStates: spec.validStates,
      choices: buildMcqChoices(spec.validStates, commonStateDistractors, rng),
      canonicalAnswerLabel: spec.validStates.join(' / '),
      allSyllabusMatches: crop.majorStates,
      explanation: crop.notes,
    });
  }

  // =========================================================================
  // TYPE 3: FEATURE / RIVER / EVENT CLUE + LOCATE & NAME (+ Soil Map-to-Name)
  // =========================================================================

  // Multi-river clue example straight from prompt!
  questions.push({
    id: 't3-dam-sutlej-mahanadi',
    type: 'type3',
    interaction: 'locate-and-name-point',
    subject: 'geography',
    topic: 'dams',
    prompt: 'Locate a dam built on the Sutlej or Mahanadi river and name it.',
    helperText: 'Click along either the Sutlej (HP/Punjab) or Mahanadi (Odisha) river corridor and enter the dam’s name.',
    validPointIds: ['dam-bhakra-nangal', 'dam-hirakud'],
    riverIds: ['sutlej', 'mahanadi'],
    choices: buildMcqChoices(
      ['Bhakra Nangal', 'Hirakud'],
      corePoints.filter((p) => p.subCategory === 'dam').map((p) => p.name),
      rng
    ),
    canonicalAnswerLabel: 'Bhakra Nangal (Sutlej) / Hirakud (Mahanadi)',
    allSyllabusMatches: [
      'Bhakra Nangal Dam — Sutlej (Himachal Pradesh / Punjab border)',
      'Hirakud Dam — Mahanadi (Odisha)',
    ],
    explanation: 'Bhakra Nangal Dam is built on the Sutlej river (HP/Punjab border) and Hirakud Dam is built on the Mahanadi river (Odisha).',
  });

  // Single-river dam clues
  const singleRiverDams = [
    'dam-sardar-sarovar',
    'dam-nagarjuna-sagar',
    'dam-tehri',
    'dam-rana-pratap-sagar',
    'dam-salal',
    'dam-tungabhadra',
  ];
  for (const damId of singleRiverDams) {
    const dam = corePoints.find((p) => p.id === damId);
    if (!dam) continue;
    questions.push({
      id: `t3-${dam.id}`,
      type: 'type3',
      interaction: 'locate-and-name-point',
      subject: 'geography',
      topic: 'dams',
      prompt: `Locate the dam built on the ${dam.river} river and name it.`,
      helperText: 'Click along the river basin/state on the map and type or pick the dam’s name.',
      validPointIds: [dam.id],
      riverIds: dam.riverId ? [dam.riverId] : undefined,
      choices: buildMcqChoices([dam.name], getPoolNamesForPoint(dam), rng),
      canonicalAnswerLabel: dam.displayLabel,
      allSyllabusMatches: [`${dam.displayLabel} — ${dam.river} (${dam.state})`],
      explanation: dam.notes,
    });
  }

  // Type 3: Feature clue for Minerals, Energy, Cotton Textiles, Iron & Steel, Ports, Airports, Software Parks
  const featureClueIds = [
    'oil-mumbai-high',
    'oil-digboi',
    'oil-bassein',
    'oil-ankleshwar',
    'iron-mayurbhanj',
    'iron-bailadila',
    'iron-kudremukh',
    'coal-raniganj',
    'coal-bokaro',
    'coal-talcher',
    'coal-neyveli',
    'thermal-namrup',
    'thermal-singrauli',
    'thermal-ramagundam',
    'nuclear-narora',
    'nuclear-kakrapara',
    'nuclear-tarapur',
    'nuclear-kalpakkam',
    'cotton-mumbai',
    'cotton-kanpur',
    'cotton-coimbatore',
    'cotton-surat',
    'cotton-indore',
    'steel-jamshedpur',
    'steel-bhilai',
    'steel-durgapur',
    'steel-bokaro',
    'steel-vijayanagar',
    'steel-salem',
    'stp-bengaluru',
    'port-kandla',
    'port-kochi',
    'port-vishakhapatnam',
    'port-marmagao',
    'airport-indira-gandhi',
    'airport-meenam-bakkam',
  ];

  for (const id of featureClueIds) {
    const pt = corePoints.find((p) => p.id === id);
    if (!pt || !pt.eventClue) continue;
    questions.push({
      id: `t3-${pt.id}`,
      type: 'type3',
      interaction: 'locate-and-name-point',
      subject: pt.subject,
      topic: pt.topic,
      prompt: `Locate and name ${pt.eventClue}.`,
      helperText: 'Click the general area on the map and type or select the syllabus name.',
      validPointIds: [pt.id],
      choices: buildMcqChoices([pt.name], getPoolNamesForPoint(pt), rng),
      canonicalAnswerLabel: pt.displayLabel,
      allSyllabusMatches: [`${pt.displayLabel} (${pt.state})`],
      explanation: pt.notes,
    });
  }

  // Type 3: History Event Clue + Locate & Name (all 8 NCERT History sites!)
  const historyPoints = corePoints.filter((p) => p.topic === 'history');
  for (const hp of historyPoints) {
    questions.push({
      id: `t3-${hp.id}`,
      type: 'type3',
      interaction: 'locate-and-name-point',
      subject: 'history',
      topic: 'history',
      prompt: `Locate and name ${hp.eventClue}.`,
      helperText: 'Click the state or general region on the map and type or select the place name.',
      validPointIds: [hp.id],
      choices: buildMcqChoices(
        [hp.name],
        historyPoints.map((h) => h.name),
        rng
      ),
      canonicalAnswerLabel: hp.displayLabel,
      allSyllabusMatches: [`${hp.displayLabel} (${hp.state})`],
      explanation: hp.notes,
    });
  }

  // Type 3: Soil Clue + Locate & Name (including Western Rajasthan desert belt!)
  for (const soil of SOIL_TYPES) {
    const prompt =
      soil.id === 'soil-arid'
        ? 'Locate the soil type found in the Western Rajasthan desert belt and name it.'
        : `Locate the region of ${soil.clueText} and name the soil type.`;

    questions.push({
      id: `t3-clue-${soil.id}`,
      type: 'type3',
      interaction: 'soil-clue-locate-name',
      subject: 'geography',
      topic: 'soils',
      prompt,
      helperText: 'Click inside a state where this soil occurs, then type or select the soil type.',
      targetSoilId: soil.id,
      validStates: soil.dominantStates,
      choices: buildMcqChoices(
        [soil.name],
        SOIL_TYPES.map((s) => s.name),
        rng
      ),
      canonicalAnswerLabel: soil.name,
      allSyllabusMatches: [soil.name, ...soil.dominantStates],
      explanation: soil.notes,
    });

    // Map-to-Name shaded soil belt question!
    questions.push({
      id: `t3-map-${soil.id}`,
      type: 'type3',
      interaction: 'soil-map-to-name',
      subject: 'geography',
      topic: 'soils',
      prompt: 'Identify the major soil type shaded on the India map.',
      helperText: 'Examine the shaded geographic belt on the map and type or pick the soil type.',
      targetSoilId: soil.id,
      validStates: soil.dominantStates,
      choices: buildMcqChoices(
        [soil.name],
        SOIL_TYPES.map((s) => s.name),
        rng
      ),
      canonicalAnswerLabel: soil.name,
      allSyllabusMatches: [soil.name, ...soil.dominantStates],
      explanation: soil.notes,
    });
  }

  return questions;
}

/**
 * Generates a balanced Practice Round for either a TopicId preset or an explicit list of chapters.
 * When multiple chapters are selected, questions rotate round-robin across chapters and question types
 * so every selected chapter is well represented.
 */
export function generatePracticeRound(
  topicSelection: TopicId | ConcreteTopicId[],
  typeFilter: QuestionTypeFilter,
  count = 8,
  rng: () => number = Math.random
): QuizQuestion[] {
  const bank = buildQuestionBank(rng);

  const selectedSet: Set<ConcreteTopicId> | null = Array.isArray(topicSelection)
    ? new Set(topicSelection)
    : null;

  const matchesTopic = (q: QuizQuestion) => {
    if (selectedSet) {
      return selectedSet.size === 0 ? true : selectedSet.has(q.topic);
    }
    if (topicSelection === 'all') return true;
    if (topicSelection === 'all-geography') return q.subject === 'geography';
    return q.topic === topicSelection;
  };

  let filtered = bank.filter((q) => {
    const topicMatch = matchesTopic(q);
    const typeMatch = typeFilter === 'mixed' || q.type === typeFilter;
    return topicMatch && typeMatch;
  });

  // Fallback if a narrow topic+type combo has zero items (e.g. soils + type2)
  if (filtered.length === 0) {
    filtered = bank.filter(matchesTopic);
  }

  // Multi-chapter explicit selection (2+ chapters): round-robin across chosen chapters while mixing typologies
  if (selectedSet && selectedSet.size > 1) {
    const chapterIds = shuffleWithRng(Array.from(selectedSet), rng);
    const chapterBuckets = chapterIds
      .map((chId) => {
        const chQs = filtered.filter((q) => q.topic === chId);
        if (typeFilter !== 'mixed') return shuffleWithRng(chQs, rng);
        // Interleave Type 1 / Type 2 / Type 3 inside each chapter bucket
        const byType = [
          shuffleWithRng(chQs.filter((q) => q.type === 'type1'), rng),
          shuffleWithRng(chQs.filter((q) => q.type === 'type2'), rng),
          shuffleWithRng(chQs.filter((q) => q.type === 'type3'), rng),
        ];
        const interleaved: QuizQuestion[] = [];
        let tIdx = Math.floor(rng() * 3);
        let guard = 0;
        while (interleaved.length < chQs.length && guard < 100) {
          const next = byType[tIdx % 3].shift();
          if (next) interleaved.push(next);
          tIdx++;
          guard++;
        }
        return interleaved;
      })
      .filter((b) => b.length > 0);

    const picked: QuizQuestion[] = [];
    const targetCount = Math.min(count, filtered.length);
    let cIdx = 0;
    let guard = 0;
    while (picked.length < targetCount && chapterBuckets.length > 0 && guard < 200) {
      const bucket = chapterBuckets[cIdx % chapterBuckets.length];
      const next = bucket.shift();
      if (next && !picked.some((p) => p.id === next.id)) {
        picked.push(next);
      }
      cIdx++;
      guard++;
    }
    return picked;
  }

  if (
    typeFilter === 'mixed' &&
    !Array.isArray(topicSelection) &&
    (topicSelection === 'all' || topicSelection === 'all-geography')
  ) {
    // Ensure a crisp mix of Type 1, Type 2, and Type 3 across varied chapters
    const t1 = shuffleWithRng(filtered.filter((q) => q.type === 'type1'), rng);
    const t2 = shuffleWithRng(filtered.filter((q) => q.type === 'type2'), rng);
    const t3 = shuffleWithRng(filtered.filter((q) => q.type === 'type3'), rng);

    const picked: QuizQuestion[] = [];
    const buckets = [t1, t2, t3];
    let idx = 0;
    while (picked.length < Math.min(count, filtered.length)) {
      const bucket = buckets[idx % 3];
      const next = bucket.shift();
      if (next && !picked.some((p) => p.id === next.id)) {
        picked.push(next);
      }
      idx++;
      if (idx > 60) break;
    }
    return picked;
  }

  return shuffleWithRng(filtered, rng).slice(0, Math.min(count, filtered.length));
}

/**
 * 5-Mark CBSE Board Mock: strictly 2 History map questions + 3 Geography map questions!
 */
export function generateBoardMockRound(
  rng: () => number = Math.random
): QuizQuestion[] {
  const bank = buildQuestionBank(rng);

  // Pick 2 distinct History questions (prefer 1 Congress session + 1 Movement centre, mixing typologies)
  const historyPool = shuffleWithRng(
    bank.filter((q) => q.subject === 'history'),
    rng
  );
  const pickedHistory: QuizQuestion[] = [];
  const usedTargets = new Set<string>();

  for (const q of historyPool) {
    const key = (q.validPointIds ?? [q.id]).join(',');
    if (usedTargets.has(key)) continue;
    // Encourage typology variety across the 2 history questions
    if (pickedHistory.length === 1 && pickedHistory[0].type === q.type && historyPool.length > 4) {
      continue;
    }
    pickedHistory.push(q);
    usedTargets.add(key);
    if (pickedHistory.length === 2) break;
  }
  // Ensure 2 history items even under restrictive RNG
  while (pickedHistory.length < 2 && historyPool.length > pickedHistory.length) {
    const candidate = historyPool.find((q) => !pickedHistory.includes(q));
    if (!candidate) break;
    pickedHistory.push(candidate);
  }

  // Pick 3 distinct Geography questions from 3 different Geography chapters!
  const geoTopics: Exclude<TopicId, 'all' | 'all-geography' | 'history'>[] = shuffleWithRng(
    [
      'dams',
      'mineral-resources',
      'coal-mines',
      'oil-fields',
      'thermal-power',
      'nuclear-power',
      'cotton-textiles',
      'iron-steel',
      'software',
      'lifelines',
      'soils',
      'crops',
    ],
    rng
  );
  const pickedGeo: QuizQuestion[] = [];

  for (const geoTopic of geoTopics) {
    if (pickedGeo.length === 3) break;
    const candidates = shuffleWithRng(
      bank.filter((q) => q.subject === 'geography' && q.topic === geoTopic),
      rng
    );
    if (candidates.length > 0) {
      pickedGeo.push(candidates[0]);
    }
  }

  // Authentic Board order: 2 History questions first (Q1–Q2), then 3 Geography questions (Q3–Q5)
  return [...pickedHistory, ...pickedGeo];
}
