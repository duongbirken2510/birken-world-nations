import type {
  CharacterSlotId,
  ResolvedNationMedia,
  WorldNationDef,
} from './types';

export const GITHUB_REPO_SLUG = 'duongbirken2510/birken-world-nations';
export const GITHUB_RAW_BASE = `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/main`;
export const GITHUB_RELEASE_CLIPS_BASE = `https://github.com/${GITHUB_REPO_SLUG}/releases/download/media-v1`;

export interface MediaResolveOptions {
  /**
   * Optional local/proxy prefix (e.g. '/api/nation-media' or '/assets/nations')
   * used by desktop/mobile game servers that cache assets in BirkenShared SSD storage.
   * Defaults to direct GitHub Raw + GitHub Releases CDN URLs.
   */
  flagsSvgBaseUrl?: string;
  flagsPngBaseUrl?: string;
  portraitsBaseUrl?: string;
  clipsBaseUrl?: string;
}

export function resolveNationSlotMedia(
  nation: WorldNationDef,
  slotId: CharacterSlotId = 'female_1',
  options?: MediaResolveOptions
): ResolvedNationMedia {
  const charDef = nation.characters[slotId] || nation.characters.female_1;
  const flagsSvgBase = (options?.flagsSvgBaseUrl || `${GITHUB_RAW_BASE}/assets/flags/svg`).replace(/\/$/, '');
  const flagsPngBase = (options?.flagsPngBaseUrl || `${GITHUB_RAW_BASE}/assets/flags/w160`).replace(/\/$/, '');
  const portraitsBase = (options?.portraitsBaseUrl || `${GITHUB_RAW_BASE}/assets/portraits`).replace(/\/$/, '');
  const clipsBase = (options?.clipsBaseUrl || GITHUB_RELEASE_CLIPS_BASE).replace(/\/$/, '');

  return {
    nationId: nation.id,
    slotId: charDef.slotId,
    gender: charDef.gender,
    titleEn: charDef.titleEn,
    titleVi: charDef.titleVi,
    flagSvgUrl: `${flagsSvgBase}/${nation.id}.svg`,
    flagPngUrl: `${flagsPngBase}/${nation.id}.png`,
    portraitUrl: `${portraitsBase}/${nation.id}_${charDef.slotId}.jpg`,
    clipUrl: `${clipsBase}/${nation.id}_${charDef.slotId}.mp4`,
  };
}

export function resolveAllNationSlotsMedia(
  nation: WorldNationDef,
  options?: MediaResolveOptions
): Record<CharacterSlotId, ResolvedNationMedia> {
  return {
    female_1: resolveNationSlotMedia(nation, 'female_1', options),
    female_2: resolveNationSlotMedia(nation, 'female_2', options),
    male_1: resolveNationSlotMedia(nation, 'male_1', options),
    male_2: resolveNationSlotMedia(nation, 'male_2', options),
  };
}

export function pickCharacterSlot(params: {
  gender?: 'female' | 'male';
  ceremonial?: boolean;
  variationSeed?: number;
}): CharacterSlotId {
  const gender = params.gender || 'female';
  if (typeof params.ceremonial === 'boolean') {
    return gender === 'male'
      ? params.ceremonial
        ? 'male_2'
        : 'male_1'
      : params.ceremonial
        ? 'female_2'
        : 'female_1';
  }
  const idx = Math.abs(params.variationSeed || 0) % 2;
  return gender === 'male'
    ? idx === 0
      ? 'male_1'
      : 'male_2'
    : idx === 0
      ? 'female_1'
      : 'female_2';
}
