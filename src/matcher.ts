import { WORLD_CITY_ALIASES, WORLD_NATIONS } from './nationsData';
import type { NationMatchResult, WorldNationDef } from './types';

export function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

const NATION_BY_ID = new Map<string, WorldNationDef>();
const NATION_BY_ISO2 = new Map<string, WorldNationDef>();
const NATION_BY_ISO3 = new Map<string, WorldNationDef>();
const DIAL_TO_NATION = new Map<string, WorldNationDef>();

for (const n of WORLD_NATIONS) {
  NATION_BY_ID.set(n.id, n);
  NATION_BY_ISO2.set(n.iso2, n);
  NATION_BY_ISO3.set(n.iso3, n);

  for (const code of n.callingCodes) {
    const existing = DIAL_TO_NATION.get(code);
    if (!existing || n.isPrimaryForSharedDialCode) {
      DIAL_TO_NATION.set(code, n);
    }
  }
}

// Common aliases for ISO codes people type in chat
const EXTRA_LETTER_CODES: Record<string, string> = {
  UK: 'GB',
  UAE: 'AE',
  KSA: 'SA',
  ROK: 'KR',
  PRC: 'CN',
  ROC: 'TW',
  VN: 'VN',
  USA: 'US',
};
for (const [aliasCode, targetIso2] of Object.entries(EXTRA_LETTER_CODES)) {
  const hit = NATION_BY_ISO2.get(targetIso2);
  if (hit) {
    if (aliasCode.length === 2) NATION_BY_ISO2.set(aliasCode, hit);
    else NATION_BY_ISO3.set(aliasCode, hit);
  }
}

// 2-letter codes that collide with very common everyday English or Vietnamese chat words
const AMBIGUOUS_ISO2 = new Set([
  'IN', 'IT', 'IS', 'NO', 'ME', 'US', 'AM', 'DO', 'TO', 'SO', 'MY', 'AT', 'BE', 'BY',
  'LA', 'MA', 'BA', 'CA', 'CO', 'BO', 'VE', 'GA', 'NA', 'NE', 'NI', 'SI', 'LI', 'PA',
  'PE', 'OM', 'YE', 'AL', 'AD', 'AG', 'AI', 'AS', 'BI', 'CD', 'CF', 'CU', 'CV', 'DM',
  'EC', 'EE', 'ER', 'ET', 'FI', 'FM', 'GD', 'GE', 'GH', 'GI', 'GM', 'GN', 'GQ', 'GT',
  'GW', 'GY', 'HN', 'HR', 'HT', 'HU', 'ID', 'IE', 'IL', 'IQ', 'IR', 'JM', 'JO', 'KE',
  'KG', 'KH', 'KI', 'KM', 'KN', 'KP', 'KW', 'KY', 'LC', 'LK', 'LR', 'LS', 'LT', 'LU',
  'LV', 'LY', 'MC', 'MD', 'MG', 'MH', 'MK', 'ML', 'MM', 'MN', 'MR', 'MT', 'MU', 'MV',
  'MW', 'MZ', 'NG', 'NR', 'NU', 'OM', 'PG', 'PH', 'PK', 'PL', 'PR', 'PS', 'PT', 'PW',
  'PY', 'QA', 'RO', 'RS', 'RW', 'SA', 'SB', 'SC', 'SD', 'SE', 'SG', 'SI', 'SK', 'SL',
  'SM', 'SN', 'SR', 'SS', 'ST', 'SV', 'SY', 'SZ', 'TD', 'TG', 'TH', 'TJ', 'TL', 'TM',
  'TN', 'TR', 'TT', 'TV', 'TZ', 'UA', 'UG', 'UY', 'UZ', 'VA', 'VC', 'VN', 'VU', 'WS',
  'ZA', 'ZM', 'ZW',
]);

// Highly collides with natural language even in 3-letter lowercase ("can", "are", "and", "per", "sur", "pan", "nic", "som", "ton", "ben", "gin", "cod", "cog", "gab", "ago", "nam", "com", "pry", "guy", "bra", "cub", "col", "ven", "ecu", "bol", "ury", "cri", "gtm", "hnd", "slv", "blz", "dom", "hti", "jam", "bhs", "tto", "brb", "grd", "dma", "png", "slb", "vut", "wsm", "kir", "plw", "mhl", "nru", "tuv", "egy", "zaf", "nga", "mar", "dza", "tun", "lby", "sdn", "ssd", "eth", "ken", "tza", "uga", "rwa", "bdi", "dji", "eri", "gha", "civ", "sen", "mli", "bfa", "ner", "tcd", "cmr", "gnq", "caf", "zmb", "zwe", "bwa", "moz", "mdg", "mus", "syc", "cpv", "stp", "mwi", "lso", "swz", "gnb", "sle", "lbr", "tgo", "gmb", "mrt")
const UNAMBIGUOUS_INLINE_CODES = new Set(['USA', 'VNM', 'JPN', 'KOR', 'TWN', 'THA', 'SGP', 'IDN', 'PHL', 'MYS', 'CHN', 'UAE', 'KSA', 'GBR', 'FRA', 'DEU']);

interface AliasEntry {
  norm: string;
  compact: string;
  rawLower: string;
  hasNonLatin: boolean;
  nation: WorldNationDef;
  cityLabel?: string;
}

const NAME_ALIAS_ENTRIES: AliasEntry[] = [];

for (const n of WORLD_NATIONS) {
  const candidates = new Set<string>([
    n.nameEn,
    n.nameVi,
    n.nameNative,
    ...n.aliases,
  ]);

  // Common informal names
  if (n.iso2 === 'US') {
    candidates.add('america');
    candidates.add('united states of america');
    candidates.add('nuoc my');
    candidates.add('hoa ky');
  } else if (n.iso2 === 'GB') {
    candidates.add('england');
    candidates.add('scotland');
    candidates.add('wales');
    candidates.add('britain');
    candidates.add('great britain');
    candidates.add('nuoc anh');
    candidates.add('vuong quoc anh');
  } else if (n.iso2 === 'KR') {
    candidates.add('nam han');
    candidates.add('dai han');
  } else if (n.iso2 === 'AE') {
    candidates.add('united arab emirates');
    candidates.add('dubai uae');
  } else if (n.iso2 === 'NL') {
    candidates.add('holland');
    candidates.add('ha lan');
  } else if (n.iso2 === 'FR') {
    candidates.add('nuoc phap');
  } else if (n.iso2 === 'DE') {
    candidates.add('nuoc duc');
  } else if (n.iso2 === 'RU') {
    candidates.add('nuoc nga');
    candidates.add('lien bang nga');
  } else if (n.iso2 === 'AU') {
    candidates.add('nuoc uc');
  }

  for (const raw of candidates) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const rawLower = trimmed.toLowerCase();
    // Skip 2-3 letter ASCII codes here since ISO matcher handles them with strict boundaries
    if (/^[a-z]{1,3}$/.test(rawLower)) continue;
    const hasNonLatin = /[^\u0000-\u024f\u1e00-\u1eff\s\-'.]/.test(rawLower);
    const norm = stripDiacritics(trimmed)
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!hasNonLatin && norm.length < 4) continue;
    NAME_ALIAS_ENTRIES.push({
      norm,
      compact: norm.replace(/\s+/g, ''),
      rawLower,
      hasNonLatin,
      nation: n,
    });
  }
}

for (const city of WORLD_CITY_ALIASES) {
  const nation = NATION_BY_ISO2.get(city.countryIso2);
  if (!nation) continue;
  const cityNames = new Set<string>([city.nameEn, city.nameVi, ...city.aliases]);
  for (const raw of cityNames) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const rawLower = trimmed.toLowerCase();
    const hasNonLatin = /[^\u0000-\u024f\u1e00-\u1eff\s\-'.]/.test(rawLower);
    const norm = stripDiacritics(trimmed)
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!hasNonLatin && norm.length < 4) continue;
    NAME_ALIAS_ENTRIES.push({
      norm,
      compact: norm.replace(/\s+/g, ''),
      rawLower,
      hasNonLatin,
      nation,
      cityLabel: city.nameEn,
    });
  }
}

// Sort longest phrases first so "south korea" / "united states" / "dominican republic" match before shorter substrings
NAME_ALIAS_ENTRIES.sort((a, b) => {
  const lenA = a.hasNonLatin ? a.rawLower.length : a.norm.length;
  const lenB = b.hasNonLatin ? b.rawLower.length : b.norm.length;
  return lenB - lenA;
});

const VOTE_PREFIX_RE =
  '(?:vote|team|go|from|rep|country|nation|code|dial|chon|binh\\s*chon|tham\\s*gia|que|nuoc|doi|ung\\s*ho|ma)';
const VOTE_SUFFIX_RE =
  '(?:go|lets\\s*go|win|champion|no\\s*1|top\\s*1|fighting|vamos|allez|bravo|co\\s*len|vo\\s*dich|mai\\s*dinh|quyet\\s*thang)';

/**
 * Resolve any TikTok LIVE viewer chat comment into one of the 196 World Nations
 * using International Calling Codes (+84, 84, +1, +81...), ISO Letter Codes (VN, USA, JP...),
 * Multi-Language Country Names (EN / VI / Native Script), or Major World Cities.
 */
export function matchWorldNation(rawComment: string): NationMatchResult | null {
  const raw = String(rawComment || '').trim();
  if (!raw) return null;

  // Special explicit "+1 CA" / "+1-CA" for Canada
  if (/^(?:\+|00)?1[\s\-]*(?:ca|can|canada)\b/i.test(raw)) {
    const ca = NATION_BY_ISO2.get('CA');
    if (ca) {
      return {
        nation: ca,
        matchedBy: 'calling_code',
        matchedToken: '+1-CA',
        dialCodeMatched: '+1',
      };
    }
  }

  // 1. Explicit '+' or '00' International Calling Code anywhere at start or after vote prefix (e.g., "+84", "+81", "+1-876", "0084", "vote +44")
  const explicitPlusMatch = raw.match(
    new RegExp(`^(?:${VOTE_PREFIX_RE}\\s+)?(?:\\+|00)(\\d{1,4})(?:[\\s\\-]?(\\d{3}))?(?:\\b|\\s|$)`, 'i')
  );
  if (explicitPlusMatch) {
    const d1 = explicitPlusMatch[1];
    const d2 = explicitPlusMatch[2] || '';
    // Try combined 4-digit NANP code first (e.g. +1 876 -> 1876 Jamaica)
    if (d1 === '1' && d2.length === 3) {
      const nanpHit = DIAL_TO_NATION.get(`1${d2}`);
      if (nanpHit) {
        return {
          nation: nanpHit,
          matchedBy: 'calling_code',
          matchedToken: `+1${d2}`,
          dialCodeMatched: `+1${d2}`,
        };
      }
    }
    // Try exact 4->1 digit prefix match
    for (const candidate of [d1, d1.slice(0, 3), d1.slice(0, 2), d1.slice(0, 1)]) {
      if (!candidate) continue;
      const hit = DIAL_TO_NATION.get(candidate);
      if (hit) {
        return {
          nation: hit,
          matchedBy: 'calling_code',
          matchedToken: `+${candidate}`,
          dialCodeMatched: `+${candidate}`,
        };
      }
    }
  }

  const norm = stripDiacritics(raw)
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 2. Bare Calling Code digits (e.g. "84", "81", "82", "44", "84 co len", "team 84", "code 66")
  const bareDialMatch = norm.match(
    new RegExp(`^(?:${VOTE_PREFIX_RE}\\s+)?(\\d{1,4})(?:\\s+${VOTE_SUFFIX_RE})?$`)
  );
  if (bareDialMatch) {
    const digits = bareDialMatch[1];
    const dialHit = DIAL_TO_NATION.get(digits);
    if (dialHit) {
      return {
        nation: dialHit,
        matchedBy: 'calling_code',
        matchedToken: digits,
        dialCodeMatched: `+${digits}`,
      };
    }
  }

  // 3. ISO-2 & ISO-3 Letter Codes (e.g. "VN", "US", "USA", "JP", "KR", "UK", "team VN", "VN vo dich", "US go")
  const codeMatch = norm.match(
    new RegExp(`^(?:(${VOTE_PREFIX_RE})\\s+)?([a-z]{2,3})(?:\\s+(${VOTE_SUFFIX_RE}))?$`)
  );
  if (codeMatch) {
    const hasIntent = Boolean(codeMatch[1] || codeMatch[3]);
    const upperCode = codeMatch[2].toUpperCase();
    const rawTrimmedAlpha = raw.replace(/[^A-Za-z]/g, '');
    const typedAllCapsStandalone =
      rawTrimmedAlpha.length === upperCode.length && rawTrimmedAlpha === upperCode;

    if (upperCode.length === 2) {
      const hit2 = NATION_BY_ISO2.get(upperCode);
      if (hit2) {
        // Standalone "vn", "VN", "US", "jp" or with vote prefix/suffix matches cleanly;
        // only reject lowercase 2-letter everyday words like "hi", "ok", "no", "me", "in", "it", "us", "my", "do", "so", "to", "am", "be", "by", "at", "is", "la" when typed lowercase without vote intent
        const VERY_COMMON_CHAT_2 = new Set([
          'IN', 'IT', 'IS', 'NO', 'ME', 'US', 'AM', 'DO', 'TO', 'SO', 'MY', 'AT', 'BE', 'BY',
          'LA', 'MA', 'BA', 'CO', 'BO', 'VE', 'GA', 'NA', 'NE', 'NI', 'SI', 'LI', 'PA', 'OM', 'AD', 'AS', 'ID',
        ]);
        if (!VERY_COMMON_CHAT_2.has(upperCode) || typedAllCapsStandalone || hasIntent) {
          return {
            nation: hit2,
            matchedBy: 'iso_code',
            matchedToken: upperCode,
          };
        }
      }
    } else if (upperCode.length === 3) {
      const hit3 = NATION_BY_ISO3.get(upperCode);
      if (hit3 && (UNAMBIGUOUS_INLINE_CODES.has(upperCode) || typedAllCapsStandalone || hasIntent)) {
        return {
          nation: hit3,
          matchedBy: 'iso_code',
          matchedToken: upperCode,
        };
      }
    }
  }

  // Also check inline unambiguous 3-letter codes like "USA", "UAE", "VNM" inside longer cheer messages
  for (const code3 of UNAMBIGUOUS_INLINE_CODES) {
    const re3 = new RegExp(`\\b${code3.toLowerCase()}\\b`);
    if (re3.test(norm)) {
      const hit3 = NATION_BY_ISO3.get(code3);
      if (hit3) {
        return {
          nation: hit3,
          matchedBy: 'iso_code',
          matchedToken: code3,
        };
      }
    }
  }

  // 4. Multi-language Country Names, Native Scripts & Major Cities
  const rawLower = raw.toLowerCase();
  const padded = ` ${norm} `;
  const compact = norm.replace(/\s+/g, '');

  // Check accented strict phrases first (e.g. Vietnamese "Nhật", "Mỹ", "Pháp", "Đức", "Nga", "Úc", "Anh", "Ý", "Ấn")
  const STRICT_VI_SHORT: Array<[RegExp, string]> = [
    [/(?:^|\s)(?:nước\s+mỹ|hoa\s+kỳ|(?:team|đội|chọn|quê|bình\s+chọn)\s+mỹ|^mỹ$)(?:\s|$)/i, 'US'],
    [/(?:^|\s)(?:nước\s+nhật|(?:team|đội|chọn|quê|bình\s+chọn)\s+nhật|^nhật$)(?:\s|$)/i, 'JP'],
    [/(?:^|\s)(?:nước\s+hàn|(?:team|đội|chọn|quê|bình\s+chọn)\s+hàn|^hàn$)(?:\s|$)/i, 'KR'],
    [/(?:^|\s)(?:nước\s+pháp|(?:team|đội|chọn|quê|bình\s+chọn)\s+pháp|^pháp$)(?:\s|$)/i, 'FR'],
    [/(?:^|\s)(?:nước\s+đức|(?:team|đội|chọn|quê|bình\s+chọn)\s+đức|^đức$)(?:\s|$)/i, 'DE'],
    [/(?:^|\s)(?:nước\s+nga|(?:team|đội|chọn|quê|bình\s+chọn)\s+nga|^nga$)(?:\s|$)/i, 'RU'],
    [/(?:^|\s)(?:nước\s+anh|(?:team|đội|chọn|quê|bình\s+chọn)\s+anh)(?:\s|$)/i, 'GB'],
    [/(?:^|\s)(?:nước\s+úc|(?:team|đội|chọn|quê|bình\s+chọn)\s+úc|^úc$)(?:\s|$)/i, 'AU'],
    [/(?:^|\s)(?:nước\s+ý|(?:team|đội|chọn|quê|bình\s+chọn)\s+ý)(?:\s|$)/i, 'IT'],
  ];
  for (const [reVi, iso2] of STRICT_VI_SHORT) {
    if (reVi.test(raw)) {
      const hit = NATION_BY_ISO2.get(iso2);
      if (hit) {
        return { nation: hit, matchedBy: 'country_name', matchedToken: hit.nameVi };
      }
    }
  }

  for (const entry of NAME_ALIAS_ENTRIES) {
    if (entry.hasNonLatin) {
      if (rawLower.includes(entry.rawLower)) {
        return {
          nation: entry.nation,
          matchedBy: entry.cityLabel ? 'city_name' : 'country_name',
          matchedToken: entry.rawLower,
          cityMatched: entry.cityLabel,
        };
      }
      continue;
    }

    if (entry.norm && padded.includes(` ${entry.norm} `)) {
      return {
        nation: entry.nation,
        matchedBy: entry.cityLabel ? 'city_name' : 'country_name',
        matchedToken: entry.norm,
        cityMatched: entry.cityLabel,
      };
    }

    if (entry.compact.length >= 5 && compact === entry.compact) {
      return {
        nation: entry.nation,
        matchedBy: entry.cityLabel ? 'city_name' : 'country_name',
        matchedToken: entry.compact,
        cityMatched: entry.cityLabel,
      };
    }
  }

  return null;
}

const GLOBAL_CHEER_REGEX =
  /\b(lets\s*go|let\s*s\s*go|go\s*go|win|winner|champion|victory|fighting|hwaiting|vamos|allez|forza|bravo|pride|proud|top\s*1|no\s*1|number\s*1|co\s*len|vo\s*dich|mai\s*dinh|chien\s*thang|quyet\s*thang|tu\s*hao|ung\s*ho|qua\s*dinh|tuyet\s*voi)\b/;

export function isGlobalCheerComment(rawComment: string): boolean {
  const norm = stripDiacritics(String(rawComment || '')).replace(/[^a-z0-9\s]/g, ' ');
  return GLOBAL_CHEER_REGEX.test(norm);
}

export function getNationById(idOrIso: string): WorldNationDef | undefined {
  const clean = String(idOrIso || '').trim();
  if (!clean) return undefined;
  return (
    NATION_BY_ID.get(clean.toLowerCase()) ||
    NATION_BY_ISO2.get(clean.toUpperCase()) ||
    NATION_BY_ISO3.get(clean.toUpperCase())
  );
}

// Keep AMBIGUOUS_ISO2 exported for diagnostics/tests
export { AMBIGUOUS_ISO2 };
