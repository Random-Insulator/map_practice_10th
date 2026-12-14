import { geoContains } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { LonLat } from '../types/map';

const EARTH_RADIUS_KM = 6371;

export function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(a: LonLat, b: LonLat): number {
  const [lon1, lat1] = a;
  const [lon2, lat2] = b;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sinLon * sinLon;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Shortest approximate distance (km) from a point to a polyline segment in lon/lat.
 */
function distanceToSegmentKm(p: LonLat, a: LonLat, b: LonLat): number {
  const cosLat = Math.cos(toRad((a[1] + b[1]) / 2));
  const ax = a[0] * cosLat;
  const ay = a[1];
  const bx = b[0] * cosLat;
  const by = b[1];
  const px = p[0] * cosLat;
  const py = p[1];

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return haversineKm(p, a);

  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const proj: LonLat = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  return haversineKm(p, proj);
}

export function distanceToPolylineKm(p: LonLat, polyline: LonLat[]): number {
  if (polyline.length === 0) return Infinity;
  if (polyline.length === 1) return haversineKm(p, polyline[0]);
  let minKm = Infinity;
  for (let i = 0; i < polyline.length - 1; i++) {
    const d = distanceToSegmentKm(p, polyline[i], polyline[i + 1]);
    if (d < minKm) minKm = d;
  }
  return minKm;
}

/**
 * Simple 2D ray-casting point-in-polygon for small regional polygons like soil belts.
 */
export function pointInPolygon(point: LonLat, ring: LonLat[]): boolean {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export interface StateFeatureProperties {
  name: string;
  code: string;
}

export type IndiaStateFeature = Feature<Geometry, StateFeatureProperties>;
export type IndiaFeatureCollection = FeatureCollection<Geometry, StateFeatureProperties>;

export function findClickedState(
  coords: LonLat,
  features: IndiaStateFeature[]
): string | null {
  for (const feature of features) {
    if (geoContains(feature, coords)) {
      return feature.properties.name;
    }
  }
  return null;
}

// =========================================================================
// Spelling Tolerance & Fuzzy Matching for Exam Answers
// =========================================================================

const STATE_ABBREVIATIONS: Record<string, string> = {
  up: 'uttar pradesh',
  mp: 'madhya pradesh',
  wb: 'west bengal',
  ap: 'andhra pradesh',
  tn: 'tamil nadu',
  hp: 'himachal pradesh',
  uk: 'uttarakhand',
  ua: 'uttarakhand',
  jk: 'jammu and kashmir',
  'j&k': 'jammu and kashmir',
  'j and k': 'jammu and kashmir',
  mh: 'maharashtra',
  gj: 'gujarat',
  rj: 'rajasthan',
  pb: 'punjab',
  hr: 'haryana',
  ka: 'karnataka',
  kl: 'kerala',
  or: 'odisha',
  orissa: 'odisha',
  odisa: 'odisha',
  cg: 'chhattisgarh',
  chattisgarh: 'chhattisgarh',
  chhatisgarh: 'chhattisgarh',
  jh: 'jharkhand',
  ts: 'telangana',
  tg: 'telangana',
  br: 'bihar',
  as: 'assam',
  dl: 'delhi',
  'new delhi': 'delhi',
  ga: 'goa',
  pondicherry: 'puducherry',
  uttaranchal: 'uttarakhand',
  calcutta: 'kolkata',
  bombay: 'mumbai',
  madras: 'chennai',
  bangalore: 'bengaluru',
  trivandrum: 'thiruvananthapuram',
  cochin: 'kochi',
  bellary: 'ballari',
};

export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[().,/\\'"-]/g, ' ')
    .replace(/\b(the|of|in|at|dam|port|airport|mine|mines|oil|field|thermal|nuclear|power|plant|station|software|technology|park|soil|state|session|satyagraha|cotton|textile|steel|iron|centre|city)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeBasic(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[().,/\\'"-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export function expandAbbreviation(raw: string): string {
  const basic = normalizeBasic(raw);
  return STATE_ABBREVIATIONS[basic] ?? basic;
}

/**
 * Checks whether `userInput` matches any string in `acceptedAliases` with balanced spelling tolerance:
 * - Exact match on normalized, abbreviation-expanded, or stopword-stripped form
 * - Strict edit tolerance: 0 edits for <=4 chars, 1 edit for 5–10 chars, 2 edits for >=11 chars
 * - Prefix match only for very long official names (>=10 typed chars matching the start of target)
 */
export function isFuzzyMatch(userInput: string, acceptedAliases: string[]): boolean {
  const trimmed = userInput.trim();
  if (!trimmed) return false;

  const basicInput = normalizeBasic(trimmed);
  const expandedInput = expandAbbreviation(trimmed);
  const strippedInput = normalizeText(trimmed);

  for (const alias of acceptedAliases) {
    const basicAlias = normalizeBasic(alias);
    const expandedAlias = expandAbbreviation(alias);
    const strippedAlias = normalizeText(alias);

    // Exact match on basic, expanded, or stripped form
    if (
      basicInput === basicAlias ||
      expandedInput === expandedAlias ||
      (strippedInput.length >= 3 && strippedInput === strippedAlias)
    ) {
      return true;
    }

    // Compare normalized forms with tighter spelling tolerance
    const pairs: [string, string][] = [
      [basicInput, basicAlias],
      [expandedInput, expandedAlias],
    ];
    if (strippedInput.length >= 4 && strippedAlias.length >= 4) {
      pairs.push([strippedInput, strippedAlias]);
    }

    for (const [u, target] of pairs) {
      if (!u || !target) continue;

      // Only allow prefix match for very long official names (e.g. "netaji subhash" -> "netaji subhash chandra bose")
      if (u.length >= 10 && target.startsWith(u)) return true;

      const maxLen = Math.max(u.length, target.length);
      const minLen = Math.min(u.length, target.length);
      // Reject wildly mismatched lengths
      if (maxLen - minLen > 2) continue;

      const allowedEdits = maxLen <= 4 ? 0 : maxLen <= 10 ? 1 : 2;
      if (allowedEdits > 0 && levenshtein(u, target) <= allowedEdits) {
        return true;
      }
    }
  }

  return false;
}
