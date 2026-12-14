export type TopicId =
  | 'all'
  | 'all-geography'
  | 'dams'
  | 'mineral-resources'
  | 'coal-mines'
  | 'oil-fields'
  | 'thermal-power'
  | 'nuclear-power'
  | 'cotton-textiles'
  | 'iron-steel'
  | 'software'
  | 'lifelines'
  | 'soils'
  | 'crops'
  | 'history';

export type ConcreteTopicId = Exclude<TopicId, 'all' | 'all-geography'>;

export type SubCategory =
  | 'dam'
  | 'iron-ore'
  | 'coal'
  | 'oil'
  | 'thermal'
  | 'nuclear'
  | 'cotton-textile'
  | 'iron-steel'
  | 'software-park'
  | 'seaport'
  | 'airport'
  | 'congress-session'
  | 'movement-centre';

export type QuestionType = 'type1' | 'type2' | 'type3';
export type QuestionTypeFilter = 'mixed' | QuestionType;
export type AppMode = 'study' | 'exam';
export type RoundKind = 'practice' | 'board-mock';

export type LonLat = [number, number];

export interface MapPointItem {
  id: string;
  name: string;
  displayLabel: string;
  aliases: string[];
  topic: Exclude<TopicId, 'all' | 'all-geography' | 'soils' | 'crops'>;
  subject: 'geography' | 'history';
  subCategory: SubCategory;
  state: string;
  acceptedStates: string[];
  coords: LonLat;
  toleranceKm?: number;
  river?: string;
  riverId?: string;
  year?: string;
  regionHint?: string;
  eventClue?: string;
  notes: string;
  isBonus?: boolean;
}

export interface RiverFeature {
  id: string;
  name: string;
  isMajor: boolean;
  parentRiver?: string;
  coords: LonLat[];
  labelCoord: LonLat;
  notes: string;
}

export interface SoilTypeItem {
  id: string;
  name: string;
  aliases: string[];
  colorLight: string;
  colorDark: string;
  strokeLight: string;
  strokeDark: string;
  dominantStates: string[];
  regionSummary: string;
  clueText: string;
  notes: string;
  /** Geographic polygons [lon, lat][] defining NCERT soil belt zones (clipped to India outline) */
  beltPolygons: LonLat[][];
}

export interface CropItem {
  id: string;
  name: string;
  aliases: string[];
  majorStates: string[];
  northIndiaStates?: string[];
  southIndiaStates?: string[];
  eastIndiaStates?: string[];
  westIndiaStates?: string[];
  clueText: string;
  notes: string;
  accentColor: string;
}

export type QuestionInteraction =
  | 'locate-point'          // Type 1: Click map for a named point
  | 'locate-soil-state'     // Type 1: Click state/region for a named soil
  | 'locate-crop-state'     // Type 1: Click state for a named crop
  | 'locate-and-name-point' // Type 2/3: Click map + type/pick point name
  | 'locate-and-name-crop-state' // Type 2: Click a crop-producing state in region + name state
  | 'soil-map-to-name'      // Type 3/2: Soil belt shaded on map -> name the soil type
  | 'soil-clue-locate-name'; // Type 3: Region clue -> click region + name soil type

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  interaction: QuestionInteraction;
  subject: 'geography' | 'history';
  topic: Exclude<TopicId, 'all' | 'all-geography'>;
  prompt: string;
  helperText: string;
  /** Valid point items that satisfy this question (can be >1 for broad clues like "Satyagraha centre in Gujarat") */
  validPointIds?: string[];
  /** For soil questions */
  targetSoilId?: string;
  /** For crop questions */
  targetCropId?: string;
  /** Valid state names for state-based questions */
  validStates?: string[];
  /** River ID if river-corridor forgiveness applies */
  riverIds?: string[];
  /** Choices when student toggles Multiple Choice */
  choices?: string[];
  /** Primary display answer for summary */
  canonicalAnswerLabel: string;
  /** Full list of valid syllabus answer labels to show after answering */
  allSyllabusMatches: string[];
  /** Learning note displayed after answering */
  explanation: string;
}

export interface UserMapClick {
  coords: LonLat;
  clickedState: string | null;
}

export interface ValidationResult {
  isCorrect: boolean;
  locationCorrect: boolean;
  nameCorrect: boolean;
  matchedItemId?: string;
  matchedLabel?: string;
  nearestItemId?: string;
  distanceKm?: number;
  feedbackTitle: string;
  feedbackMessage: string;
}

export interface AttemptRecord {
  question: QuizQuestion;
  userClick: UserMapClick | null;
  typedAnswer: string;
  usedMcq: boolean;
  result: ValidationResult;
}
