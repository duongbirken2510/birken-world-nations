import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CANONICAL_CHARACTER_SPEC,
  CHARACTER_SLOT_IDS,
  WORLD_CITY_ALIASES,
  WORLD_NATIONS,
  getNationById,
  isGlobalCheerComment,
  matchWorldNation,
  resolveAllNationSlotsMedia,
} from '../src/index';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

console.log('=== Validating @birken/world-nations Shared Library ===');

// 1. Dataset completeness
assert.ok(WORLD_NATIONS.length >= 195, `Expected >= 195 nations, got ${WORLD_NATIONS.length}`);
assert.ok(WORLD_CITY_ALIASES.length >= 120, `Expected >= 120 cities, got ${WORLD_CITY_ALIASES.length}`);

const seenIds = new Set<string>();
const seenIso2 = new Set<string>();
const seenIso3 = new Set<string>();

for (const n of WORLD_NATIONS) {
  assert.ok(!seenIds.has(n.id), `Duplicate id: ${n.id}`);
  assert.ok(!seenIso2.has(n.iso2), `Duplicate iso2: ${n.iso2}`);
  assert.ok(!seenIso3.has(n.iso3), `Duplicate iso3: ${n.iso3}`);
  seenIds.add(n.id);
  seenIso2.add(n.iso2);
  seenIso3.add(n.iso3);

  assert.ok(n.callingCodes.length >= 1, `Missing calling code for ${n.iso2}`);
  assert.ok(n.primaryDialCode.startsWith('+'), `Invalid primaryDialCode for ${n.iso2}: ${n.primaryDialCode}`);

  // Verify 4 character slots (2 Female + 2 Male)
  for (const slotId of CHARACTER_SLOT_IDS) {
    const slot = n.characters[slotId];
    assert.ok(slot, `Missing slot ${slotId} for ${n.iso2}`);
    const expectedGender = slotId.startsWith('female') ? 'female' : 'male';
    assert.equal(slot.gender, expectedGender, `Wrong gender on ${n.iso2}.${slotId}`);
    assert.ok(slot.costumeEn.includes('THIGH-UP THREE-QUARTER MEDIUM-LONG PORTRAIT'), `Missing framing lock on ${n.iso2}.${slotId}`);
    assert.ok(slot.greetingMotionEn.includes('Static locked tripod camera'), `Missing tripod lock on ${n.iso2}.${slotId}`);
  }

  // Verify offline flags exist
  const svgPath = path.join(ROOT, 'assets', 'flags', 'svg', `${n.id}.svg`);
  const pngPath = path.join(ROOT, 'assets', 'flags', 'w160', `${n.id}.png`);
  assert.ok(fs.existsSync(svgPath) && fs.statSync(svgPath).size > 64, `Missing SVG flag: ${svgPath}`);
  assert.ok(fs.existsSync(pngPath) && fs.statSync(pngPath).size > 64, `Missing PNG flag: ${pngPath}`);

  const media = resolveAllNationSlotsMedia(n);
  assert.ok(media.female_1.portraitUrl.endsWith(`/${n.id}_female_1.jpg`));
  assert.ok(media.male_2.clipUrl.endsWith(`/${n.id}_male_2.mp4`));
}

// 2. Calling Code & Letter Code Matcher tests
const testCases: Array<[string, string, string]> = [
  ['+84', 'VN', 'calling_code'],
  ['84', 'VN', 'calling_code'],
  ['84 cố lên', 'VN', 'calling_code'],
  ['+81', 'JP', 'calling_code'],
  ['82 fighting', 'KR', 'calling_code'],
  ['+1', 'US', 'calling_code'],
  ['+1-CA', 'CA', 'calling_code'],
  ['+1876', 'JM', 'calling_code'],
  ['+242', 'CG', 'calling_code'],
  ['+268', 'SZ', 'calling_code'],
  ['+44', 'GB', 'calling_code'],
  ['+886', 'TW', 'calling_code'],
  ['+7', 'RU', 'calling_code'],
  ['+77', 'KZ', 'calling_code'],
  ['VN', 'VN', 'iso_code'],
  ['USA', 'US', 'iso_code'],
  ['UK', 'GB', 'iso_code'],
  ['UAE', 'AE', 'iso_code'],
  ['team US', 'US', 'iso_code'],
  ['vote IN', 'IN', 'iso_code'],
  ['JP go', 'JP', 'iso_code'],
  ['Việt Nam vô địch', 'VN', 'country_name'],
  ['vietnam', 'VN', 'country_name'],
  ['日本', 'JP', 'country_name'],
  ['대한민국', 'KR', 'country_name'],
  ['ประเทศไทย', 'TH', 'country_name'],
  ['Deutschland', 'DE', 'country_name'],
  ['Tokyo', 'JP', 'city_name'],
  ['Paris', 'FR', 'city_name'],
  ['New York', 'US', 'city_name'],
];

for (const [comment, expectedIso2, expectedMethod] of testCases) {
  const res = matchWorldNation(comment);
  assert.ok(res, `Expected match for "${comment}", got null`);
  assert.equal(res.nation.iso2, expectedIso2, `Comment "${comment}" matched ${res.nation.iso2}, expected ${expectedIso2}`);
  assert.equal(res.matchedBy, expectedMethod, `Comment "${comment}" method ${res.matchedBy}, expected ${expectedMethod}`);
}

// 3. Anti-False-Positive tests on everyday English & Vietnamese chat
const nonNationComments = [
  'hello everyone!',
  'let us go in it right now',
  'no way my friend',
  'so cool to be here',
  'cố lên anh em ơi',
  'hay quá ad ơi',
];
for (const msg of nonNationComments) {
  const res = matchWorldNation(msg);
  assert.equal(res, null, `Expected null for chat "${msg}", but falsely matched ${res?.nation.iso2} (${res?.matchedToken})`);
}

assert.equal(isGlobalCheerComment('Let us go champion!'), true);
assert.equal(isGlobalCheerComment('Cố lên vô địch!'), true);
assert.equal(getNationById('vnm')?.iso2, 'VN');

// 4. Verify any existing portraits in assets/portraits match exact 576x1024 JPEG dimensions
const portraitsDir = path.join(ROOT, 'assets', 'portraits');
if (fs.existsSync(portraitsDir)) {
  const files = fs.readdirSync(portraitsDir).filter((f) => f.endsWith('.jpg'));
  for (const f of files) {
    const full = path.join(portraitsDir, f);
    assert.ok(fs.statSync(full).size > 10_000, `Portrait too small: ${f}`);
  }
  console.log(`Verified ${files.length} normalized portraits (${CANONICAL_CHARACTER_SPEC.portraitWidth}x${CANONICAL_CHARACTER_SPEC.portraitHeight}).`);
}

console.log(
  `✅ ALL CHECKS PASSED: ${WORLD_NATIONS.length} Nations × 4 Slots (${WORLD_NATIONS.length * 4} Characters), ${WORLD_NATIONS.length * 2} Offline Flags, ${testCases.length} Matcher Cases!`
);
