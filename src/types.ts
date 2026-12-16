export type ContinentCode = 'AS' | 'EU' | 'AM' | 'OC' | 'AF';

export type WorldSceneryThemeId =
  | 'east_asia'
  | 'sea_south_asia'
  | 'europe_classic'
  | 'americas_modern'
  | 'mena_desert'
  | 'africa_oceania';

/**
 * 4 standardized cultural ambassador character slots per country:
 * - female_1: Classic Traditional Female Ambassador
 * - female_2: Royal / Ceremonial / Festival Female Ambassador
 * - male_1:   Classic Traditional Male Ambassador
 * - male_2:   Royal / Ceremonial / Heritage Male Ambassador
 */
export type CharacterSlotId = 'female_1' | 'female_2' | 'male_1' | 'male_2';

export const CHARACTER_SLOT_IDS: readonly CharacterSlotId[] = [
  'female_1',
  'female_2',
  'male_1',
  'male_2',
] as const;

/**
 * Strict Canonical Character Frame & Anatomical Scale Specification.
 * Every portrait and motion video across all 195+ countries MUST conform to these exact
 * pixel dimensions and biometric landmarks so no character ever appears larger or smaller
 * than another character when displayed side-by-side or swapped on stage.
 */
export const CANONICAL_CHARACTER_SPEC = {
  /** Exact portrait dimensions (9:16 vertical) */
  portraitWidth: 576,
  portraitHeight: 1024,
  /** Exact H.264 ping-pong video dimensions (9:16 vertical, macroblock-aligned) */
  clipWidth: 432,
  clipHeight: 768,
  clipFps: 24,
  /** Biometric face height (forehead-to-chin YuNet box / total frame height) */
  targetFaceHeightRatio: 0.15,
  minFaceHeightRatio: 0.141,
  maxFaceHeightRatio: 0.159,
  /** Biometric eye-line Y midpoint from top edge (crown-safe: ~16% hair headroom & ~8.5% tall royal crown headroom) */
  targetEyeLineYRatio: 0.285,
  minEyeLineYRatio: 0.27,
  maxEyeLineYRatio: 0.3,
  /** Horizontal center X alignment */
  targetCenterXRatio: 0.5,
  maxCenterXDriftRatio: 0.025,
} as const;

export interface NationCharacterSlotDef {
  slotId: CharacterSlotId;
  slotIndex: 0 | 1 | 2 | 3;
  gender: 'female' | 'male';
  variant: 'traditional' | 'ceremonial';
  titleEn: string;
  titleVi: string;
  costumeEn: string;
  greetingMotionEn: string;
}

export interface WorldNationDef {
  /** Lowercase ISO 3166-1 alpha-2 slug ('vn', 'us', 'jp', 'kr'...) */
  id: string;
  /** Uppercase ISO 3166-1 alpha-2 ('VN', 'US', 'JP', 'KR'...) */
  iso2: string;
  /** Uppercase ISO 3166-1 alpha-3 ('VNM', 'USA', 'JPN', 'KOR'...) */
  iso3: string;
  /** 3-digit ISO 3166-1 numeric ('704', '840', '392'...) for GIS / TopoJSON polygons */
  isoNumeric: string;
  /** Deterministic 1..196 deck number */
  nationNo: number;
  /** International telephone calling code digits without '+' (e.g. ['84'], ['81'], ['1', '1876']) */
  callingCodes: string[];
  /** Primary display badge calling code (e.g. '+84', '+1', '+81', '+44') */
  primaryDialCode: string;
  /** Whether this nation is the primary holder when a bare shared calling code (+1 -> US, +7 -> RU) is typed */
  isPrimaryForSharedDialCode?: boolean;
  continent: ContinentCode;
  sceneryTheme: WorldSceneryThemeId;
  accentHex: string;
  nameEn: string;
  nameVi: string;
  nameNative: string;
  flagEmoji: string;
  capitalEn: string;
  capitalVi: string;
  lat: number;
  lon: number;
  population: string;
  landmarksEn: string;
  landmarksVi: string;
  factEn: string;
  factVi: string;
  sloganEn: string;
  sloganVi: string;
  /** Rollout priority wave: 1 = Top 45 global TikTok traffic, 2 = Next 65, 3 = Remaining 86 */
  waveTier: 1 | 2 | 3;
  /** Optional cultural/economic region toggle flag */
  isOptionalRegion?: boolean;
  aliases: string[];
  strictPhrases?: string[];
  characters: Record<CharacterSlotId, NationCharacterSlotDef>;
}

export interface WorldCityAliasDef {
  key: string;
  nameEn: string;
  nameVi: string;
  countryIso2: string;
  lat: number;
  lon: number;
  aliases: string[];
}

export type NationMatchMethod =
  | 'calling_code'
  | 'iso_code'
  | 'country_name'
  | 'city_name';

export interface NationMatchResult {
  nation: WorldNationDef;
  matchedBy: NationMatchMethod;
  matchedToken: string;
  dialCodeMatched?: string;
  cityMatched?: string;
}

export interface ResolvedNationMedia {
  nationId: string;
  slotId: CharacterSlotId;
  gender: 'female' | 'male';
  titleEn: string;
  titleVi: string;
  flagSvgUrl: string;
  flagPngUrl: string;
  portraitUrl: string;
  clipUrl: string;
}
