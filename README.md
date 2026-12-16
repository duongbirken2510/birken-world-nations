# 🌍 `@birken/world-nations` — Shared 195+ World Nations & Cultural Ambassadors Library

Public shared data & media repository powering **World Ambassador** and international TikTok LIVE interactive games by **Duong Birken** ([duongbirken.deta.vn](https://duongbirken.deta.vn)).

---

## ✨ What This Shared Library Provides

1. **Complete 196 World Nations & Regions + 121 Major Cities Registry (`src/nationsData.ts` & `data/nations.json`)**:
   - **Names**: English (`nameEn`), Vietnamese (`nameVi`), Native Script (`nameNative` — `日本`, `대한민국`, `ประเทศไทย`, `Deutschland`, `الإمارات`...).
   - **Codes & Numbers**:
     - **International Calling Codes (`callingCodes` & `primaryDialCode`)**: `+84`, `+1`, `+81`, `+82`, `+44`, `+33`, `+49`, `+1876`...
     - **ISO Letter & GIS Codes**: `iso2` (`VN`, `US`, `JP`...), `iso3` (`VNM`, `USA`, `JPN`...), `isoNumeric` (`704`, `840`, `392`... for `TopoJSON` world maps), and `nationNo` (`1..196`).
   - **Cultural Metadata**: Continent, 6 World Scenery Themes, Flag Accent Hex, Capitals, Landmarks, Cuisine, and Cultural Facts (EN & VI).
2. **O(1) Multi-Language & Code Matcher (`matchWorldNation` in `src/matcher.ts`)**:
   - Matches international dialing codes (`+84`, `84`, `+81`, `+1`, `+1-CA`, `+1876`), ISO-2/ISO-3 letter codes (`VN`, `USA`, `UK`, `UAE` with anti-false-positive guards against everyday English/Vietnamese words), full names, concatenated names, native scripts, and 121+ world cities.
3. **100% Offline Crisp National Flags (`assets/flags/`)**:
   - `assets/flags/svg/{iso2}.svg` (`196` vector flags)
   - `assets/flags/w160/{iso2}.png` (`196` `160px` crisp PNG flags — eliminates Windows missing-flag emoji issues offline).
4. **4 Cultural Ambassador Characters per Nation (`2 Female + 2 Male = 784 Slots`) with Biometric Canonical Scale Lock**:
   - Every nation defines **4 distinct culturally authentic character slots**:
     - `female_1`: Classic Traditional Female Ambassador
     - `female_2`: Royal / Ceremonial / Festival Female Ambassador
     - `male_1`: Classic Traditional Male Ambassador
     - `male_2`: Royal / Ceremonial / Heritage Male Ambassador
   - **Strict Canonical Pixel & Anatomical Proportions (`CANONICAL_CHARACTER_SPEC` + YuNet AI Normalizer `scripts/normalize_character_scale.py`)**:
     - **Portraits (`assets/portraits/{id}_{slot}.jpg`)**: Exact **`576 × 1024`** (`9:16`)
     - **Motion Videos (GitHub Release `media-v1` `{id}_{slot}.mp4`)**: Exact **`432 × 768`** (`9:16`, `24 FPS`, H.264 `yuv420p`, `+faststart`, silent `ping-pong` loop)
     - **Biometric Scale Lock**: Every single character's face height is locked to **`15.0%`** of frame height (`153.6 px`), eye-line midpoint locked to **`Y = 28.5%`** (`292 px` from top — preserving generous headroom for both hairstyles and tall royal crowns), and horizontal center locked to **`X = 50.0%`** (`288 px`). Zero big-head / tiny-body discrepancies across all 784 characters!

---

## 🚀 Usage Across Games

```ts
import {
  WORLD_NATIONS,
  matchWorldNation,
  resolveAllNationSlotsMedia,
} from '@birken/world-nations';

const hit = matchWorldNation('+84 cố lên!');
// -> { nation: { iso2: 'VN', primaryDialCode: '+84', nameEn: 'Vietnam', ... }, matchedBy: 'calling_code' }

if (hit) {
  const slots = resolveAllNationSlotsMedia(hit.nation);
  console.log(slots.female_1.portraitUrl, slots.male_1.clipUrl);
}
```

---

## 🛠️ Commands

```bash
npm install
npm run build:data      # Rebuild 196 nations & 784 character prompts
npm run fetch:flags     # Download/verify all 196 SVG + w160 PNG flags
npm run validate        # Run full dataset, flag & matcher test suite
npm run generate:flow -- --wave=1 --stage=both --push
```
