import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// Import raw 196 countries & 121 cities from LIVE-WORLDMAP-3D via dynamic tsx import
const worldMapCountriesPath = 'file:///D:/ANTIGRAVITY%20PROJECT/LIVE-WORLDMAP-3D/src/game/countries.ts';
const { COUNTRIES, WORLD_CITIES } = await import(worldMapCountriesPath);

/**
 * Complete ISO2 -> [ISO3, PrimaryDial, AllDialCodes[], NativeName, AccentHex, SceneryTheme]
 * Verified across all 196 nations & regions.
 */
const NATION_META = {
  // === ASIA ===
  VN: ['VNM', '+84', ['84'], 'Việt Nam', '#da251d', 'sea_south_asia'],
  JP: ['JPN', '+81', ['81'], '日本', '#bc002d', 'east_asia'],
  KR: ['KOR', '+82', ['82'], '대한민국', '#0047a0', 'east_asia'],
  TW: ['TWN', '+886', ['886'], '台灣', '#1d4ed8', 'east_asia'],
  TH: ['THA', '+66', ['66'], 'ประเทศไทย', '#241d4f', 'sea_south_asia'],
  SG: ['SGP', '+65', ['65'], 'Singapore', '#ef3340', 'sea_south_asia'],
  ID: ['IDN', '+62', ['62'], 'Indonesia', '#ce1126', 'sea_south_asia'],
  PH: ['PHL', '+63', ['63'], 'Pilipinas', '#0038a8', 'sea_south_asia'],
  MY: ['MYS', '+60', ['60'], 'Malaysia', '#010066', 'sea_south_asia'],
  CN: ['CHN', '+86', ['86'], '中国', '#de2910', 'east_asia'],
  IN: ['IND', '+91', ['91'], 'भारत', '#ff9933', 'sea_south_asia'],
  AE: ['ARE', '+971', ['971'], 'الإمارات', '#00732f', 'mena_desert'],
  TR: ['TUR', '+90', ['90'], 'Türkiye', '#e30a17', 'mena_desert'],
  SA: ['SAU', '+966', ['966'], 'السعودية', '#006c35', 'mena_desert'],
  LA: ['LAO', '+856', ['856'], 'ປະເທດລາວ', '#ce1126', 'sea_south_asia'],
  KH: ['KHM', '+855', ['855'], 'កម្ពុជា', '#032ea1', 'sea_south_asia'],
  MM: ['MMR', '+95', ['95'], 'မြန်မာ', '#fecb00', 'sea_south_asia'],
  BN: ['BRN', '+673', ['673'], 'Brunei', '#f7e017', 'sea_south_asia'],
  TL: ['TLS', '+670', ['670'], 'Timor-Leste', '#dc241f', 'sea_south_asia'],
  KP: ['PRK', '+850', ['850'], '조선', '#024fa2', 'east_asia'],
  MN: ['MNG', '+976', ['976'], 'Монгол', '#da2032', 'east_asia'],
  NP: ['NPL', '+977', ['977'], 'नेपाल', '#dc143c', 'sea_south_asia'],
  BT: ['BTN', '+975', ['975'], 'འབྲུག་ཡུལ་', '#ff4e12', 'sea_south_asia'],
  BD: ['BGD', '+880', ['880'], 'বাংলাদেশ', '#006a4e', 'sea_south_asia'],
  LK: ['LKA', '+94', ['94'], 'ශ්‍රී ලංකාව', '#8d153a', 'sea_south_asia'],
  MV: ['MDV', '+960', ['960'], 'ދިވެހިރާއްޖެ', '#d21034', 'sea_south_asia'],
  PK: ['PAK', '+92', ['92'], 'پاکستان', '#01411c', 'sea_south_asia'],
  AF: ['AFG', '+93', ['93'], 'افغانستان', '#007a36', 'mena_desert'],
  KZ: ['KAZ', '+77', ['77', '7'], 'Қазақстан', '#00afca', 'east_asia'],
  UZ: ['UZB', '+998', ['998'], 'Oʻzbekiston', '#0099b5', 'mena_desert'],
  TM: ['TKM', '+993', ['993'], 'Türkmenistan', '#00843d', 'mena_desert'],
  KG: ['KGZ', '+996', ['996'], 'Кыргызстан', '#e8112d', 'east_asia'],
  TJ: ['TJK', '+992', ['992'], 'Тоҷикистон', '#006600', 'mena_desert'],
  IR: ['IRN', '+98', ['98'], 'ایران', '#239f40', 'mena_desert'],
  IQ: ['IRQ', '+964', ['964'], 'العراق', '#ce1126', 'mena_desert'],
  IL: ['ISR', '+972', ['972'], 'ישראל', '#0038b8', 'mena_desert'],
  PS: ['PSE', '+970', ['970'], 'فلسطين', '#007a3d', 'mena_desert'],
  JO: ['JOR', '+962', ['962'], 'الأردن', '#ce1126', 'mena_desert'],
  LB: ['LBN', '+961', ['961'], 'لبنان', '#ed1c24', 'mena_desert'],
  SY: ['SYR', '+963', ['963'], 'سوريا', '#ce1126', 'mena_desert'],
  QA: ['QAT', '+974', ['974'], 'قطر', '#8a1538', 'mena_desert'],
  KW: ['KWT', '+965', ['965'], 'الكويت', '#007a3d', 'mena_desert'],
  BH: ['BHR', '+973', ['973'], 'البحرين', '#ce1126', 'mena_desert'],
  OM: ['OMN', '+968', ['968'], 'عُمان', '#db161b', 'mena_desert'],
  YE: ['YEM', '+967', ['967'], 'اليمن', '#ce1126', 'mena_desert'],
  GE: ['GEO', '+995', ['995'], 'საქართველო', '#ff0000', 'europe_classic'],
  AM: ['ARM', '+374', ['374'], 'Հայաստան', '#d90012', 'europe_classic'],
  AZ: ['AZE', '+994', ['994'], 'Azərbaycan', '#00b5e2', 'mena_desert'],
  CY: ['CYP', '+357', ['357'], 'Κύπρος', '#d57800', 'europe_classic'],

  // === EUROPE ===
  GB: ['GBR', '+44', ['44'], 'United Kingdom', '#012169', 'europe_classic'],
  FR: ['FRA', '+33', ['33'], 'France', '#0055a4', 'europe_classic'],
  DE: ['DEU', '+49', ['49'], 'Deutschland', '#dd0000', 'europe_classic'],
  IT: ['ITA', '+39', ['39'], 'Italia', '#008c45', 'europe_classic'],
  ES: ['ESP', '+34', ['34'], 'España', '#aa151b', 'europe_classic'],
  RU: ['RUS', '+7', ['7'], 'Россия', '#0039a6', 'europe_classic'],
  NL: ['NLD', '+31', ['31'], 'Nederland', '#ff6600', 'europe_classic'],
  CH: ['CHE', '+41', ['41'], 'Schweiz', '#da291c', 'europe_classic'],
  PL: ['POL', '+48', ['48'], 'Polska', '#dc143c', 'europe_classic'],
  CZ: ['CZE', '+420', ['420'], 'Česko', '#11457e', 'europe_classic'],
  SE: ['SWE', '+46', ['46'], 'Sverige', '#006aa7', 'europe_classic'],
  NO: ['NOR', '+47', ['47'], 'Norge', '#ba0c2f', 'europe_classic'],
  GR: ['GRC', '+30', ['30'], 'Ελλάδα', '#0d5eaf', 'europe_classic'],
  AT: ['AUT', '+43', ['43'], 'Österreich', '#ed2939', 'europe_classic'],
  BE: ['BEL', '+32', ['32'], 'België', '#fdda24', 'europe_classic'],
  PT: ['PRT', '+351', ['351'], 'Portugal', '#006600', 'europe_classic'],
  IE: ['IRL', '+353', ['353'], 'Éire', '#169b62', 'europe_classic'],
  DK: ['DNK', '+45', ['45'], 'Danmark', '#c8102e', 'europe_classic'],
  FI: ['FIN', '+358', ['358'], 'Suomi', '#003580', 'europe_classic'],
  IS: ['ISL', '+354', ['354'], 'Ísland', '#02529c', 'europe_classic'],
  HU: ['HUN', '+36', ['36'], 'Magyarország', '#477050', 'europe_classic'],
  RO: ['ROU', '+40', ['40'], 'România', '#002b7f', 'europe_classic'],
  BG: ['BGR', '+359', ['359'], 'България', '#00966e', 'europe_classic'],
  UA: ['UKR', '+380', ['380'], 'Україна', '#0057b7', 'europe_classic'],
  BY: ['BLR', '+375', ['375'], 'Беларусь', '#c8313e', 'europe_classic'],
  SK: ['SVK', '+421', ['421'], 'Slovensko', '#0b4ea2', 'europe_classic'],
  SI: ['SVN', '+386', ['386'], 'Slovenija', '#005da4', 'europe_classic'],
  HR: ['HRV', '+385', ['385'], 'Hrvatska', '#ff0000', 'europe_classic'],
  RS: ['SRB', '+381', ['381'], 'Србија', '#c6363c', 'europe_classic'],
  BA: ['BIH', '+387', ['387'], 'Bosna i Hercegovina', '#002395', 'europe_classic'],
  ME: ['MNE', '+382', ['382'], 'Crna Gora', '#d4af37', 'europe_classic'],
  MK: ['MKD', '+389', ['389'], 'Северна Македонија', '#d20000', 'europe_classic'],
  AL: ['ALB', '+355', ['355'], 'Shqipëria', '#e41e20', 'europe_classic'],
  LT: ['LTU', '+370', ['370'], 'Lietuva', '#fdb913', 'europe_classic'],
  LV: ['LVA', '+371', ['371'], 'Latvija', '#9e3039', 'europe_classic'],
  EE: ['EST', '+372', ['372'], 'Eesti', '#0072ce', 'europe_classic'],
  MD: ['MDA', '+373', ['373'], 'Moldova', '#0046ae', 'europe_classic'],
  LU: ['LUX', '+352', ['352'], 'Lëtzebuerg', '#00a1de', 'europe_classic'],
  MT: ['MLT', '+356', ['356'], 'Malta', '#cf142b', 'europe_classic'],
  MC: ['MCO', '+377', ['377'], 'Monaco', '#ce1126', 'europe_classic'],
  LI: ['LIE', '+423', ['423'], 'Liechtenstein', '#002b7f', 'europe_classic'],
  AD: ['AND', '+376', ['376'], 'Andorra', '#10069f', 'europe_classic'],
  SM: ['SMR', '+378', ['378'], 'San Marino', '#5eb6e4', 'europe_classic'],
  VA: ['VAT', '+379', ['379'], 'Città del Vaticano', '#ffe000', 'europe_classic'],

  // === AMERICAS ===
  US: ['USA', '+1', ['1'], 'United States', '#0a3161', 'americas_modern'],
  CA: ['CAN', '+1-CA', ['1'], 'Canada', '#d80621', 'americas_modern'],
  MX: ['MEX', '+52', ['52'], 'México', '#006847', 'americas_modern'],
  BR: ['BRA', '+55', ['55'], 'Brasil', '#009c3b', 'americas_modern'],
  AR: ['ARG', '+54', ['54'], 'Argentina', '#74acdf', 'americas_modern'],
  CU: ['CUB', '+53', ['53'], 'Cuba', '#002a8f', 'americas_modern'],
  CO: ['COL', '+57', ['57'], 'Colombia', '#fcd116', 'americas_modern'],
  PE: ['PER', '+51', ['51'], 'Perú', '#d91023', 'americas_modern'],
  CL: ['CHL', '+56', ['56'], 'Chile', '#d52b1e', 'americas_modern'],
  VE: ['VEN', '+58', ['58'], 'Venezuela', '#ffcc00', 'americas_modern'],
  EC: ['ECU', '+593', ['593'], 'Ecuador', '#ffd100', 'americas_modern'],
  BO: ['BOL', '+591', ['591'], 'Bolivia', '#007934', 'americas_modern'],
  UY: ['URY', '+598', ['598'], 'Uruguay', '#0038a8', 'americas_modern'],
  PY: ['PRY', '+595', ['595'], 'Paraguay', '#d52b1e', 'americas_modern'],
  GY: ['GUY', '+592', ['592'], 'Guyana', '#009e49', 'americas_modern'],
  SR: ['SUR', '+597', ['597'], 'Suriname', '#377e3f', 'americas_modern'],
  PA: ['PAN', '+507', ['507'], 'Panamá', '#072357', 'americas_modern'],
  CR: ['CRI', '+506', ['506'], 'Costa Rica', '#002b7f', 'americas_modern'],
  GT: ['GTM', '+502', ['502'], 'Guatemala', '#4997d0', 'americas_modern'],
  HN: ['HND', '+504', ['504'], 'Honduras', '#0073cf', 'americas_modern'],
  SV: ['SLV', '+503', ['503'], 'El Salvador', '#0f47af', 'americas_modern'],
  NI: ['NIC', '+505', ['505'], 'Nicaragua', '#0067c6', 'americas_modern'],
  BZ: ['BLZ', '+501', ['501'], 'Belize', '#003f87', 'americas_modern'],
  DO: ['DOM', '+1809', ['1809', '1829', '1849'], 'República Dominicana', '#002d62', 'americas_modern'],
  HT: ['HTI', '+509', ['509'], 'Haïti', '#00209f', 'americas_modern'],
  JM: ['JAM', '+1876', ['1876'], 'Jamaica', '#009b3a', 'americas_modern'],
  BS: ['BHS', '+1242', ['1242'], 'Bahamas', '#00778b', 'americas_modern'],
  TT: ['TTO', '+1868', ['1868'], 'Trinidad and Tobago', '#da1a35', 'americas_modern'],
  BB: ['BRB', '+1246', ['1246'], 'Barbados', '#00267f', 'americas_modern'],
  LC: ['LCA', '+1758', ['1758'], 'Saint Lucia', '#66ccff', 'americas_modern'],
  GD: ['GRD', '+1473', ['1473'], 'Grenada', '#ce1126', 'americas_modern'],
  AG: ['ATG', '+1268', ['1268'], 'Antigua and Barbuda', '#ce1126', 'americas_modern'],
  DM: ['DMA', '+1767', ['1767'], 'Dominica', '#006b3f', 'americas_modern'],
  KN: ['KNA', '+1869', ['1869'], 'Saint Kitts and Nevis', '#009e49', 'americas_modern'],
  VC: ['VCT', '+1784', ['1784'], 'Saint Vincent', '#0072c6', 'americas_modern'],

  // === OCEANIA ===
  AU: ['AUS', '+61', ['61'], 'Australia', '#00008b', 'africa_oceania'],
  NZ: ['NZL', '+64', ['64'], 'Aotearoa New Zealand', '#00247d', 'africa_oceania'],
  PG: ['PNG', '+675', ['675'], 'Papua Niugini', '#ce1126', 'africa_oceania'],
  FJ: ['FJI', '+679', ['679'], 'Viti Fiji', '#68bfe5', 'africa_oceania'],
  SB: ['SLB', '+677', ['677'], 'Solomon Islands', '#0051ba', 'africa_oceania'],
  VU: ['VUT', '+678', ['678'], 'Vanuatu', '#009543', 'africa_oceania'],
  WS: ['WSM', '+685', ['685'], 'Sāmoa', '#ce1126', 'africa_oceania'],
  TO: ['TON', '+676', ['676'], 'Tonga', '#c10000', 'africa_oceania'],
  KI: ['KIR', '+686', ['686'], 'Kiribati', '#ce1126', 'africa_oceania'],
  FM: ['FSM', '+691', ['691'], 'Micronesia', '#75b2dd', 'africa_oceania'],
  PW: ['PLW', '+680', ['680'], 'Belau Palau', '#4aadd6', 'africa_oceania'],
  MH: ['MHL', '+692', ['692'], 'Marshall Islands', '#003893', 'africa_oceania'],
  NR: ['NRU', '+674', ['674'], 'Naoero Nauru', '#002b7f', 'africa_oceania'],
  TV: ['TUV', '+688', ['688'], 'Tuvalu', '#009fca', 'africa_oceania'],

  // === AFRICA ===
  EG: ['EGY', '+20', ['20'], 'مصر', '#c09300', 'mena_desert'],
  ZA: ['ZAF', '+27', ['27'], 'South Africa', '#007749', 'africa_oceania'],
  NG: ['NGA', '+234', ['234'], 'Nigeria', '#008751', 'africa_oceania'],
  MA: ['MAR', '+212', ['212'], 'المغرب', '#c1272d', 'mena_desert'],
  DZ: ['DZA', '+213', ['213'], 'الجزائر', '#006233', 'mena_desert'],
  TN: ['TUN', '+216', ['216'], 'تونس', '#e70013', 'mena_desert'],
  LY: ['LBY', '+218', ['218'], 'ليبيا', '#239e46', 'mena_desert'],
  SD: ['SDN', '+249', ['249'], 'السودان', '#d21034', 'mena_desert'],
  SS: ['SSD', '+211', ['211'], 'South Sudan', '#0f47af', 'africa_oceania'],
  ET: ['ETH', '+251', ['251'], 'ኢትዮጵያ', '#078930', 'africa_oceania'],
  KE: ['KEN', '+254', ['254'], 'Kenya', '#bb0000', 'africa_oceania'],
  TZ: ['TZA', '+255', ['255'], 'Tanzania', '#1eb53a', 'africa_oceania'],
  UG: ['UGA', '+256', ['256'], 'Uganda', '#fcdc04', 'africa_oceania'],
  RW: ['RWA', '+250', ['250'], 'Rwanda', '#00a1de', 'africa_oceania'],
  BI: ['BDI', '+257', ['257'], 'Burundi', '#1eb53a', 'africa_oceania'],
  SO: ['SOM', '+252', ['252'], 'Soomaaliya', '#4189dd', 'africa_oceania'],
  DJ: ['DJI', '+253', ['253'], 'Djibouti', '#6ab2e7', 'africa_oceania'],
  ER: ['ERI', '+291', ['291'], 'ኤርትራ', '#4189dd', 'africa_oceania'],
  GH: ['GHA', '+233', ['233'], 'Ghana', '#fcd116', 'africa_oceania'],
  CI: ['CIV', '+225', ['225'], 'Côte d’Ivoire', '#f77f00', 'africa_oceania'],
  SN: ['SEN', '+221', ['221'], 'Sénégal', '#00853f', 'africa_oceania'],
  ML: ['MLI', '+223', ['223'], 'Mali', '#14b53a', 'africa_oceania'],
  BF: ['BFA', '+226', ['226'], 'Burkina Faso', '#ef2b2d', 'africa_oceania'],
  NE: ['NER', '+227', ['227'], 'Niger', '#e05206', 'africa_oceania'],
  TD: ['TCD', '+235', ['235'], 'Tchad', '#002664', 'africa_oceania'],
  CM: ['CMR', '+237', ['237'], 'Cameroun', '#007a5e', 'africa_oceania'],
  CD: ['COD', '+243', ['243'], 'RD Congo', '#007fff', 'africa_oceania'],
  CG: ['COG', '+242', ['242'], 'Congo', '#009543', 'africa_oceania'],
  GA: ['GAB', '+241', ['241'], 'Gabon', '#009e60', 'africa_oceania'],
  GQ: ['GNQ', '+240', ['240'], 'Guinea Ecuatorial', '#3e9a00', 'africa_oceania'],
  CF: ['CAF', '+236', ['236'], 'Centrafrique', '#003082', 'africa_oceania'],
  AO: ['AGO', '+244', ['244'], 'Angola', '#cc092f', 'africa_oceania'],
  ZM: ['ZMB', '+260', ['260'], 'Zambia', '#198a00', 'africa_oceania'],
  ZW: ['ZWE', '+263', ['263'], 'Zimbabwe', '#006400', 'africa_oceania'],
  NA: ['NAM', '+264', ['264'], 'Namibia', '#003580', 'africa_oceania'],
  BW: ['BWA', '+267', ['267'], 'Botswana', '#6da9d2', 'africa_oceania'],
  MZ: ['MOZ', '+258', ['258'], 'Moçambique', '#009a44', 'africa_oceania'],
  MG: ['MDG', '+261', ['261'], 'Madagasikara', '#fc3d32', 'africa_oceania'],
  MU: ['MUS', '+230', ['230'], 'Maurice Mauritius', '#ea2839', 'africa_oceania'],
  SC: ['SYC', '+248', ['248'], 'Seychelles', '#003f87', 'africa_oceania'],
  KM: ['COM', '+269', ['269'], 'Comores', '#3a75c4', 'africa_oceania'],
  CV: ['CPV', '+238', ['238'], 'Cabo Verde', '#003893', 'africa_oceania'],
  ST: ['STP', '+239', ['239'], 'São Tomé e Príncipe', '#12ad2b', 'africa_oceania'],
  MW: ['MWI', '+265', ['265'], 'Malawi', '#ce1126', 'africa_oceania'],
  LS: ['LSO', '+266', ['266'], 'Lesotho', '#00209f', 'africa_oceania'],
  SZ: ['SWZ', '+268', ['268'], 'Eswatini', '#3e5eb9', 'africa_oceania'],
  GN: ['GIN', '+224', ['224'], 'Guinée', '#ce1126', 'africa_oceania'],
  GW: ['GNB', '+245', ['245'], 'Guiné-Bissau', '#ce1126', 'africa_oceania'],
  SL: ['SLE', '+232', ['232'], 'Sierra Leone', '#1eb53a', 'africa_oceania'],
  LR: ['LBR', '+231', ['231'], 'Liberia', '#bf0a30', 'africa_oceania'],
  TG: ['TGO', '+228', ['228'], 'Togo', '#006a4e', 'africa_oceania'],
  BJ: ['BEN', '+229', ['229'], 'Bénin', '#008751', 'africa_oceania'],
  GM: ['GMB', '+220', ['220'], 'Gambia', '#3a7728', 'africa_oceania'],
  MR: ['MRT', '+222', ['222'], 'موريتانيا', '#006233', 'mena_desert'],
};

/**
 * Hand-crafted country-specific 4-slot cultural costumes (female_1, female_2, male_1, male_2)
 * for major distinctive nations, paired with rich sub-regional cultural templates for all 196 countries.
 */
const BESPOKE_CULTURE = {
  VN: {
    heritage: 'Vietnamese',
    f1: ['Lotus Silk Áo Dài', 'Nữ Đại Sứ Áo Dài Sen', 'ivory-gold embroidered lotus Vietnamese silk Áo Dài with matching low silk Mấn headband'],
    f2: ['Imperial Nhật Bình', 'Nữ Hoàng Cung Nhật Bình', 'crimson-and-gold embroidered Huế Imperial Nhật Bình silk robe with delicate golden phoenix hairpin'],
    m1: ['Heritage Áo Ngũ Thân', 'Nam Đại Sứ Áo Ngũ Thân', 'royal sapphire Vietnamese silk Áo Ngũ Thân tunic with gold dragon medallion and neat Khăn Đóng turban'],
    m2: ['Royal Golden Áo Tấc', 'Nam Lễ Phục Hoàng Gia', 'imperial burgundy-and-24k-gold embroidered Vietnamese Áo Tấc ceremonial robe with silk Khăn Đóng'],
    greet: 'clasps hands respectfully in a graceful Vietnamese greeting bow with a warm radiant smile',
  },
  JP: {
    heritage: 'Japanese',
    f1: ['Sakura Furisode Kimono', 'Nữ Đại Sứ Kimono Anh Đào', 'soft blush-ivory and crimson sakura-embroidered silk Furisode Kimono with golden brocade Obi sash and kanzashi floral hairpin'],
    f2: ['Golden Crane Uchikake', 'Nữ Lễ Phục Uchikake Hoàng Kim', 'resplendent vermilion-and-gold crane brocade Japanese Uchikake ceremonial kimono over white silk eri collar'],
    m1: ['Crested Montsuki Hakama', 'Nam Đại Sứ Hakama Truyền Thống', 'dignified black-and-indigo silk Japanese Montsuki Haori jacket with golden family crest over formal striped Hakama'],
    m2: ['Imperial Brocade Kariginu', 'Nam Lễ Phục Hoàng Cung Nhật', 'regal deep-navy and gold brocade Kyoto court Kariginu formal silk robe with refined cord sash'],
    greet: 'bows respectfully with hands resting gracefully at the front in traditional Japanese ojigi greeting',
  },
  KR: {
    heritage: 'Korean',
    f1: ['Royal Pastel Hanbok', 'Nữ Đại Sứ Hanbok Truyền Thống', 'graceful ivory silk Jeogori jacket with coral-pink Chima Hanbok embroidered with delicate silver mugunghwa blossoms'],
    f2: ['Ceremonial Gold Dangui', 'Nữ Lễ Phục Hoàng Gia Hanbok', 'regal emerald-and-crimson Joseon royal Dangui Hanbok embroidered with golden phoenix medallion and delicate pearl Binyeo hairpin'],
    m1: ['Scholar Silk Dopo', 'Nam Đại Sứ Hanbok Học Giả', 'refined sky-blue and navy Korean silk Dopo coat with silver-embroidered chest sash over white collar'],
    m2: ['Imperial Gonryongpo', 'Nam Lễ Phục Vương Triều Hàn', 'majestic crimson Korean ceremonial Gonryongpo silk robe with circular golden dragon emblem on chest and shoulders'],
    greet: 'places hands neatly together at waist and bows courteously with a bright warm Korean greeting smile',
  },
  TW: {
    heritage: 'Taiwanese East Asian',
    f1: ['Jade Brocade Qipao', 'Nữ Đại Sứ Sườn Xám Ngọc Bích', 'elegant pearl-ivory and jade-green floral silk mandarin-collar Qipao gown with delicate gold plum-blossom embroidery'],
    f2: ['Lantern Festival Royal Gown', 'Nữ Lễ Phục Hoa Đăng Đài Bắc', 'luxurious crimson-and-champagne gold embroidered ceremonial silk jacket over pleated brocade skirt with pearl hairpin'],
    m1: ['Classic Silk Tang Suit', 'Nam Đại Sứ Đường Trang Lụa', 'tailored midnight-blue silk mandarin-collar Tangzhuang jacket with golden frog buttons and subtle cloud brocade'],
    m2: ['Grand Gala Brocade Tunic', 'Nam Lễ Phục Hoàng Kim', 'regal burgundy-and-gold silk ceremonial Zhongshan heritage tunic with intricate auspicious embroidery'],
    greet: 'clasps one fist in palm respectfully at chest level with a warm welcoming smile',
  },
  CN: {
    heritage: 'Chinese',
    f1: ['Peony Silk Hanfu', 'Nữ Đại Sứ Hán Phục Mẫu Đơn', 'flowing ivory-and-vermilion Tang-style silk Ruqun Hanfu embroidered with golden peony blossoms and jade hair ornament'],
    f2: ['Imperial Phoenix Ming Robe', 'Nữ Lễ Phục Phượng Bào', 'magnificent crimson-and-24k-gold embroidered Chinese ceremonial phoenix brocade robe with pearl collar'],
    m1: ['Brocade Tangzhuang', 'Nam Đại Sứ Đường Trang Cổ Điển', 'dignified deep-crimson silk Tangzhuang jacket with golden auspicious cloud patterns and mandarin collar'],
    m2: ['Scholar Jade Shenyi', 'Nam Lễ Phục Cẩm Bào', 'regal navy-and-gold embroidered ceremonial Shenyi silk robe with structured brocade collar'],
    greet: 'clasps hands respectfully in front of chest in a poised traditional Chinese greeting',
  },
  TH: {
    heritage: 'Thai',
    f1: ['Golden Chut Thai Chakri', 'Nữ Đại Sứ Chut Thai Vàng Kim', 'luminous champagne-gold silk Chut Thai Chakri with intricate zari-woven Sabai draped elegantly over one shoulder and jasmine garland'],
    f2: ['Royal Chut Thai Siwalai', 'Nữ Lễ Phục Hoàng Gia Thái', 'opulent emerald-and-24k-gold brocade Thai royal Chut Thai Siwalai gown with ornate golden belt and delicate tiara'],
    m1: ['Silk Rajpattern Tunic', 'Nam Đại Sứ Lễ Phục Rajpattern', 'crisp ivory Thai silk Rajpattern five-button mandarin-collar formal jacket with gold-woven Phaa Biang sash'],
    m2: ['Royal Suea Phraratchathan', 'Nam Lễ Phục Hoàng Kim Thái', 'regal royal-blue and gold brocade Thai Suea Phraratchathan ceremonial silk tunic with golden trim'],
    greet: 'presses palms together at chest level in a graceful Thai Wai greeting with a gentle bow and warm smile',
  },
  US: {
    heritage: 'American',
    f1: ['Sapphire Liberty Gala Gown', 'Nữ Đại Sứ Dạ Hội Mỹ', 'sophisticated royal-sapphire and ivory satin American diplomatic evening gown with subtle silver star-motif embroidery on shoulder'],
    f2: ['Golden Presidential Ball Gown', 'Nữ Lễ Phục Hoàng Kim Hoa Kỳ', 'glamorous champagne-gold and crimson-velvet accented couture ceremonial gala gown with pearl jewelry'],
    m1: ['Diplomatic Navy Tailored Suit', 'Nam Đại Sứ Lễ Phục Ngoại Giao', 'impeccably tailored midnight-navy American diplomatic tuxedo suit with crisp white shirt, crimson silk tie, and golden lapel pin'],
    m2: ['Heritage Western Gala Attire', 'Nam Lễ Phục Di Sản Hoa Kỳ', 'distinguished charcoal-and-silver embroidered formal American heritage dress jacket with satin bolo-inspired gold collar accent'],
    greet: 'places one hand warmly over heart and offers a confident friendly diplomatic wave and radiant smile',
  },
  GB: {
    heritage: 'British',
    f1: ['Royal Windsor Court Gown', 'Nữ Đại Sứ Hoàng Gia Anh', 'refined ivory-and-royal-blue British court satin gown with delicate Tudor rose gold lace embroidery and pearl brooch'],
    f2: ['Crimson Coronation Velvet Gown', 'Nữ Lễ Phục Đăng Quang Anh Quốc', 'majestic crimson velvet and ermine-trimmed gold-embroidered British ceremonial state gown with delicate diamond tiara'],
    m1: ['Savile Row Diplomatic Coat', 'Nam Đại Sứ Lễ Phục Quý Tộc Anh', 'bespoke charcoal-navy British Savile Row ceremonial morning coat with gold-piped waistcoat and silk cravat'],
    m2: ['Royal Highland Tartan Regalia', 'Nam Lễ Phục Hoàng Gia Scotland', 'regal dark-velvet Prince Charlie jacket with silver buttons, Royal Stewart tartan plaid sash over shoulder, and lace jabot'],
    greet: 'inclines head graciously in a poised royal British diplomatic nod with a warm dignified smile',
  },
  FR: {
    heritage: 'French',
    f1: ['Parisian Haute Couture Gown', 'Nữ Đại Sứ Thời Trang Pháp', 'exquisite champagne-ivory and cobalt-blue Parisian haute couture silk gown with golden fleur-de-lis lace embroidery'],
    f2: ['Versailles Royal Brocade Gown', 'Nữ Lễ Phục Cung Điện Versailles', 'opulent pearl-and-24k-gold embroidered French Versailles ceremonial court gown with delicate crystal necklace'],
    m1: ['Champs-Élysées Gala Tuxedo', 'Nam Đại Sứ Lịch Lãm Pháp', 'sharp Parisian midnight-blue velvet diplomatic gala jacket with satin lapels, silk pocket square, and gold rosette pin'],
    m2: ['French Heritage Cavalier Coat', 'Nam Lễ Phục Hoàng Gia Pháp', 'aristocratic sapphire-and-gold embroidered French ceremonial formal coat with high brocade collar'],
    greet: 'places hand gracefully at chest and gives a charming refined French diplomatic bow and warm smile',
  },
  DE: {
    heritage: 'German',
    f1: ['Bavarian Silk Festival Dirndl', 'Nữ Đại Sứ Lễ Phục Dirndl Đức', 'luxurious emerald-and-gold silk Bavarian ceremonial Dirndl dress with intricate lace bodice and pearl edelweiss brooch'],
    f2: ['Imperial Prussian Gala Gown', 'Nữ Lễ Phục Hoàng Gia Đức', 'regal burgundy-and-champagne gold embroidered German royal court satin gown with delicate tiara headband'],
    m1: ['Alpine Trachten Janker Coat', 'Nam Đại Sứ Lễ Phục Truyền Thống Đức', 'distinguished charcoal-and-forest-green wool-silk Bavarian Trachten formal jacket with silverstag buttons and embroidered collar'],
    m2: ['Royal Diplomatic Gala Regalia', 'Nam Lễ Phục Ngoại Giao Đức', 'commanding black-crimson-and-gold accented formal German diplomatic dress tunic with golden braid trim'],
    greet: 'nods respectfully with warm European poise and an inviting confident smile',
  },
  IN: {
    heritage: 'Indian',
    f1: ['Banarasi Zari Silk Sari', 'Nữ Đại Sứ Sari Lụa Ấn Độ', 'vibrant saffron-crimson Banarasi pure silk Sari woven with shimmering 24k gold zari borders, kundan necklace, and delicate bindi'],
    f2: ['Royal Zardozi Lehenga', 'Nữ Lễ Phục Hoàng Gia Ấn Độ', 'opulent emerald-and-ruby royal Rajasthani Lehenga Choli richly embroidered with gold zardozi and sheer golden dupatta'],
    m1: ['Ivory Gold Silk Sherwani', 'Nam Đại Sứ Sherwani Truyền Thống', 'regal ivory-and-gold embroidered Indian silk Sherwani coat with maroon stole draped neatly over shoulder'],
    m2: ['Maharaja Bandhgala Regalia', 'Nam Lễ Phục Hoàng Gia Ấn Độ', 'majestic royal-blue velvet Jodhpuri Bandhgala tunic with golden buttons, pearl brooch, and crisp saffron silk safa turban'],
    greet: 'joins palms together at chest in a warm respectful Indian Namaste greeting with a gentle bow',
  },
  AE: {
    heritage: 'Emirati Arab',
    f1: ['Gold-Embroidered Emirati Thobe', 'Nữ Đại Sứ Lễ Phục UAE', 'luxurious pearl-white and desert-gold Talli-embroidered Emirati silk Kaftan gown with graceful matching sheer Shayla headscarf'],
    f2: ['Royal Dubai Couture Abaya', 'Nữ Lễ Phục Hoàng Kim Dubai', 'majestic emerald-and-24k-gold thread embroidered velvet Emirati royal ceremonial Abaya and gilded silk headscarf'],
    m1: ['Crisp Kandura & Bisht', 'Nam Đại Sứ Lễ Phục Ả Rập UAE', 'pristine white Emirati Kandura draped with a black-and-gold zari-trimmed ceremonial Bisht cloak and neatly folded Ghutra with Agal'],
    m2: ['Royal Falconer Golden Bisht', 'Nam Lễ Phục Hoàng Gia UAE', 'regal sand-ivory silk Bisht cloak with wide 24k gold Zari collar over crisp tunic and traditional Emirati Ghutra headdress'],
    greet: 'places right hand warmly over heart in a noble Arab Marhaba greeting with a dignified welcoming smile',
  },
  SA: {
    heritage: 'Saudi Arabian',
    f1: ['Najdi Gold-Thread Jalabiya', 'Nữ Đại Sứ Lễ Phục Ả Rập Xê Út', 'rich emerald-green and 24k-gold embroidered Saudi heritage silk Jalabiya gown with graceful matching draped Shayla headscarf'],
    f2: ['Hejaz Royal Velvet Couture', 'Nữ Lễ Phục Hoàng Kim Saudi', 'opulent burgundy-and-gold brocade Saudi ceremonial gown with intricate palm-and-geometric gold embroidery and silk headscarf'],
    m1: ['Royal Saudi Thobe & Shemagh', 'Nam Đại Sứ Lễ Phục Saudi', 'crisp white Saudi Thobe worn beneath a noble camel-and-gold trimmed Bisht cloak with classic red-and-white checkered Shemagh and black Agal'],
    m2: ['Ceremonial Dark-Gold Bisht', 'Nam Lễ Phục Hoàng Gia Saudi', 'majestic obsidian-and-24k-gold braided royal Saudi ceremonial Bisht over pristine Thobe and traditional Ghutra headdress'],
    greet: 'places right hand respectfully over chest in a dignified Saudi greeting with a warm hospitable smile',
  },
  RU: {
    heritage: 'Russian',
    f1: ['Royal Brocade Sarafan & Kokoshnik', 'Nữ Đại Sứ Lễ Phục Nga', 'resplendent crimson-and-gold brocade Russian ceremonial Sarafan gown over white puff sleeves with pearl-studded crescent Kokoshnik headdress'],
    f2: ['Winter Palace Sapphire Regalia', 'Nữ Lễ Phục Cung Điện Mùa Đông', 'imperial ice-blue and silver-gold embroidered Russian Tsaritsa court gown with crystal pearl Kokoshnik crown'],
    m1: ['Imperial Velvet Kaftan Tunic', 'Nam Đại Sứ Lễ Phục Truyền Thống Nga', 'dignified royal-blue and gold-braided Russian heritage velvet Kaftan coat with embroidered standing collar'],
    m2: ['Kremlin Gala Diplomatic Coat', 'Nam Lễ Phục Hoàng Gia Nga', 'majestic crimson-and-24k-gold embroidered Russian ceremonial court tunic with golden shoulder brocade'],
    greet: 'places hand respectfully over chest and bows slightly with a warm dignified Slavic smile',
  },
  BR: {
    heritage: 'Brazilian',
    f1: ['Emerald Gold Gala Couture', 'Nữ Đại Sứ Lễ Phục Brazil', 'radiant emerald-green and sunlit-gold Brazilian silk couture festival gown with delicate tropical floral gold beadwork'],
    f2: ['Bahiana Royal Lace & Satin', 'Nữ Lễ Phục Văn Hóa Brazil', 'vibrant ivory-gold and sapphire embroidered Brazilian ceremonial lace-and-satin heritage gown with golden hair ornament'],
    m1: ['Rio Diplomatic Gala Suit', 'Nam Đại Sứ Lịch Lãm Brazil', 'tailored ivory-and-emerald accented Brazilian formal gala jacket with golden silk pocket square and warm charismatic poise'],
    m2: ['Imperial Tropics Ceremonial Coat', 'Nam Lễ Phục Lễ Hội Brazil', 'regal deep-green and 24k-gold embroidered Brazilian ceremonial dress jacket with crisp white silk shirt'],
    greet: 'offers a warm radiant Brazilian smile with an inviting hand-over-heart greeting gesture',
  },
  MX: {
    heritage: 'Mexican',
    f1: ['Embroidered Tehuana Gala Dress', 'Nữ Đại Sứ Lễ Phục Mexico', 'stunning velvet-crimson and vibrant floral hand-embroidered Mexican Tehuana ceremonial blouse with delicate lace ruffle collar and braided floral hair'],
    f2: ['China Poblana Royal Gown', 'Nữ Lễ Phục Truyền Thống Mexico', 'festive emerald-ivory-and-red sequined Mexican China Poblana heritage silk bodice with intricate golden eagle-floral embroidery'],
    m1: ['Silver-Studded Charro Gala Suit', 'Nam Đại Sứ Lễ Phục Charro Mexico', 'dignified midnight-black Mexican Charro formal gala jacket richly embroidered with silver-and-gold grecas and crimson silk bow tie'],
    m2: ['Royal Ivory Charro Regalia', 'Nam Lễ Phục Hoàng Kim Mexico', 'regal ivory-and-24k-gold embroidered Mexican ceremonial Charro jacket with red-green silk moño tie'],
    greet: 'tips head respectfully with hand over chest and beams a warm proud Mexican greeting smile',
  },
};

const REGION_TEMPLATES = {
  east_asia: {
    heritageByCode: { MN: 'Mongolian', KP: 'Korean', KZ: 'Kazakh Central Asian', KG: 'Kyrgyz Central Asian' },
    defaultHeritage: 'East Asian',
    f1: (c) => [`Traditional ${c.nameEn} Silk Attire`, `Nữ Đại Sứ Truyền Thống ${c.nameVi}`, `authentic ${c.nameEn} traditional silk ceremonial robe in vibrant ${c.accentHex} and warm ivory-gold brocade with refined cultural hair ornament`],
    f2: (c) => [`Royal ${c.nameEn} Court Regalia`, `Nữ Lễ Phục Hoàng Gia ${c.nameVi}`, `opulent ${c.nameEn} royal festival silk-and-gold embroidered ceremonial gown with delicate heritage headdress`],
    m1: (c) => [`Heritage ${c.nameEn} Silk Tunic`, `Nam Đại Sứ Truyền Thống ${c.nameVi}`, `dignified ${c.nameEn} traditional silk formal coat with intricate golden embroidery and authentic cultural headwear`],
    m2: (c) => [`Ceremonial ${c.nameEn} Noble Robe`, `Nam Lễ Phục Hoàng Gia ${c.nameVi}`, `regal ${c.nameEn} ceremonial brocade tunic accented in ${c.accentHex} and 24k gold trim`],
    greet: 'bows courteously with hands clasped respectfully in traditional greeting and a warm smile',
  },
  sea_south_asia: {
    heritageByCode: {
      ID: 'Indonesian', PH: 'Filipino', MY: 'Malaysian', SG: 'Singaporean', LA: 'Lao', KH: 'Cambodian Khmer',
      MM: 'Burmese Myanmar', BN: 'Bruneian Malay', TL: 'Timorese', NP: 'Nepali', BT: 'Bhutanese',
      BD: 'Bengali Bangladeshi', LK: 'Sri Lankan', MV: 'Maldivian', PK: 'Pakistani',
    },
    defaultHeritage: 'Southeast Asian',
    f1: (c) => [`Traditional ${c.nameEn} Silk Dress`, `Nữ Đại Sứ Truyền Thống ${c.nameVi}`, `authentic ${c.nameEn} traditional woven silk attire (such as national Kebaya, Filipiniana, Sinh, Sampot, or Sari heritage) in rich gold and ${c.accentHex} embroidery`],
    f2: (c) => [`Royal ${c.nameEn} Festival Regalia`, `Nữ Lễ Phục Hoàng Gia ${c.nameVi}`, `resplendent ${c.nameEn} royal ceremonial gold-brocade gown with delicate traditional floral/gold hairpiece`],
    m1: (c) => [`Heritage ${c.nameEn} Formal Tunic`, `Nam Đại Sứ Truyền Thống ${c.nameVi}`, `dignified ${c.nameEn} traditional formal silk tunic (such as Barong Tagalog, Baju Melayu, Batik, Gho, or Sherwani heritage) with golden woven sash`],
    m2: (c) => [`Royal ${c.nameEn} Ceremonial Attire`, `Nam Lễ Phục Hoàng Gia ${c.nameVi}`, `regal ${c.nameEn} ceremonial silk-and-gold jacket in ${c.accentHex} and ivory brocade`],
    greet: 'joins hands respectfully in a graceful traditional greeting bow with a warm radiant smile',
  },
  mena_desert: {
    defaultHeritage: 'Middle Eastern / North African',
    f1: (c) => [`Traditional ${c.nameEn} Embroidered Gown`, `Nữ Đại Sứ Truyền Thống ${c.nameVi}`, `graceful ${c.nameEn} traditional gold-embroidered silk Kaftan / heritage gown in rich ${c.accentHex} and ivory with elegant matching draped silk headscarf`],
    f2: (c) => [`Royal ${c.nameEn} Couture Regalia`, `Nữ Lễ Phục Hoàng Gia ${c.nameVi}`, `opulent ${c.nameEn} royal velvet-and-24k-gold thread embroidered ceremonial gown with refined jewel headband`],
    m1: (c) => [`Heritage ${c.nameEn} Formal Cloak`, `Nam Đại Sứ Truyền Thống ${c.nameVi}`, `dignified ${c.nameEn} traditional crisp formal tunic and gold-trimmed ceremonial cloak / coat representing ${c.nameEn} cultural heritage`],
    m2: (c) => [`Royal ${c.nameEn} Gala Regalia`, `Nam Lễ Phục Hoàng Gia ${c.nameVi}`, `majestic ${c.nameEn} royal ceremonial embroidered tunic and brocade outer robe accented in gold and ${c.accentHex}`],
    greet: 'places right hand warmly over heart in a noble hospitable greeting with a dignified smile',
  },
  europe_classic: {
    defaultHeritage: 'European',
    f1: (c) => [`Traditional ${c.nameEn} Heritage Dress`, `Nữ Đại Sứ Truyền Thống ${c.nameVi}`, `authentic ${c.nameEn} traditional folk-royal silk and fine lace embroidered bodice dress in ${c.accentHex}, ivory, and gold accents`],
    f2: (c) => [`Royal ${c.nameEn} Gala Gown`, `Nữ Lễ Phục Hoàng Gia ${c.nameVi}`, `regal ${c.nameEn} European royal court satin-and-velvet ceremonial gown with delicate 24k gold embroidery and pearl jewelry`],
    m1: (c) => [`Heritage ${c.nameEn} Noble Coat`, `Nam Đại Sứ Truyền Thống ${c.nameVi}`, `distinguished ${c.nameEn} traditional embroidered ceremonial vest and tailored heritage jacket with silver-gold buttons`],
    m2: (c) => [`Diplomatic ${c.nameEn} Gala Regalia`, `Nam Lễ Phục Hoàng Gia ${c.nameVi}`, `aristocratic ${c.nameEn} midnight-navy and gold-braided ceremonial diplomatic gala coat with crisp silk cravat`],
    greet: 'places hand gracefully at chest and gives a poised European diplomatic nod and warm smile',
  },
  americas_modern: {
    defaultHeritage: 'Latin American / Caribbean',
    heritageByCode: { CA: 'Canadian', AR: 'Argentine', UY: 'Uruguayan', CL: 'Chilean',JM: 'Jamaican Afro-Caribbean', HT: 'Haitian Afro-Caribbean', BS: 'Bahamian Afro-Caribbean', BB: 'Barbadian Afro-Caribbean', TT: 'Trinidadian Caribbean' },
    f1: (c) => [`Traditional ${c.nameEn} Festival Gown`, `Nữ Đại Sứ Truyền Thống ${c.nameVi}`, `vibrant ${c.nameEn} traditional hand-embroidered silk and ruffle lace ceremonial dress in rich ${c.accentHex}, ivory, and gold with floral hair accent`],
    f2: (c) => [`Grand ${c.nameEn} Gala Couture`, `Nữ Lễ Phục Dạ Hội ${c.nameVi}`, `glamorous ${c.nameEn} diplomatic royal gala satin gown embroidered with golden national motifs`],
    m1: (c) => [`Heritage ${c.nameEn} Formal Jacket`, `Nam Đại Sứ Truyền Thống ${c.nameVi}`, `dignified ${c.nameEn} traditional embroidered formal heritage tunic / Guayabera gala jacket with crisp tailoring and silk accent`],
    m2: (c) => [`Diplomatic ${c.nameEn} Gala Suit`, `Nam Lễ Phục Hoàng Kim ${c.nameVi}`, `distinguished ${c.nameEn} tailored ceremonial gala coat accented with gold embroidery and ${c.accentHex} silk pocket square`],
    greet: 'offers a warm charismatic smile with hand over heart and a welcoming diplomatic gesture',
  },
  africa_oceania: {
    defaultHeritage: 'African',
    heritageByCode: {
      AU: 'Australian', NZ: 'New Zealand Kiwi / Māori heritage', PG: 'Melanesian Pacific Islander',
      FJ: 'Fijian Pacific Islander', SB: 'Melanesian Solomon Islander', VU: 'Ni-Vanuatu Pacific Islander',
      WS: 'Samoan Polynesian', TO: 'Tongan Polynesian', KI: 'Micronesian Pacific Islander',
      FM: 'Micronesian Pacific Islander', PW: 'Palauan Pacific Islander', MH: 'Marshallese Pacific Islander',
      NR: 'Nauruan Pacific Islander', TV: 'Tuvaluan Polynesian',
    },
    f1: (c) => [`Traditional ${c.nameEn} Woven Regalia`, `Nữ Đại Sứ Truyền Thống ${c.nameVi}`, `radiant ${c.nameEn} traditional hand-woven royal heritage gown (rich cultural patterns in ${c.accentHex} and 24k gold) with matching sculpted cultural headwrap or floral crown`],
    f2: (c) => [`Royal ${c.nameEn} Ceremonial Couture`, `Nữ Lễ Phục Hoàng Gia ${c.nameVi}`, `majestic ${c.nameEn} royal beaded and gold-embroidered ceremonial gala gown celebrating ${c.nameEn} pride`],
    m1: (c) => [`Heritage ${c.nameEn} Grand Tunic`, `Nam Đại Sứ Truyền Thống ${c.nameVi}`, `dignified ${c.nameEn} traditional embroidered royal tunic / woven ceremonial robe in rich ${c.accentHex}, ivory, and gold thread`],
    m2: (c) => [`Royal ${c.nameEn} Statesman Regalia`, `Nam Lễ Phục Hoàng Gia ${c.nameVi}`, `commanding ${c.nameEn} ceremonial gala jacket and gold-woven heritage stole draped proudly over shoulder`],
    greet: 'smiles warmly with noble poise and places hand respectfully over chest in welcoming greeting',
  },
};

function buildCharacterSlots(nation) {
  const bespoke = BESPOKE_CULTURE[nation.iso2];
  const tpl = REGION_TEMPLATES[nation.sceneryTheme];
  const heritage =
    bespoke?.heritage ||
    tpl.heritageByCode?.[nation.iso2] ||
    tpl.defaultHeritage;

  const f1 = bespoke ? bespoke.f1 : tpl.f1(nation);
  const f2 = bespoke ? bespoke.f2 : tpl.f2(nation);
  const m1 = bespoke ? bespoke.m1 : tpl.m1(nation);
  const m2 = bespoke ? bespoke.m2 : tpl.m2(nation);
  const greet = bespoke ? bespoke.greet : tpl.greet;

  const framingLock =
    'Vertical 9:16 semi-realistic 8k studio portrait, STRICT HIP-UP MEDIUM SHOT (cropped cleanly at hip level — DO NOT show legs, knees, or full body; eye-line positioned at 24.5% from top edge with generous 16% clean warm-ivory sky headroom #FBF6EA above head/headdress, face occupies 15.5% of frame height, shoulders centered at 50% width spanning 54% of frame width, shot on 85mm f/1.8 portrait lens at fixed 1.9m distance).';

  const bgLock = `Soft golden-hour sunlight over a dreamy out-of-focus bokeh backdrop of ${nation.landmarksEn} in ${nation.nameEn} with warm ivory upper sky margins (#FBF6EA), crisp studio rim lighting, photorealistic skin and fabric texture, zero text, zero watermark, zero flag overlay.`;

  const mkMotion = (genderLabel) =>
    `Static locked tripod camera, zero camera zoom, zero camera pan, constant character scale. The ${heritage} ${genderLabel} ambassador of ${nation.nameEn} stands gracefully in place, blinks naturally, turns shoulders gently 8 degrees, and ${greet}, while fine fabric sways softly in a light breeze. Smooth natural motion, 100% consistent face.`;

  return {
    female_1: {
      slotId: 'female_1',
      slotIndex: 0,
      gender: 'female',
      variant: 'traditional',
      titleEn: f1[0],
      titleVi: f1[1],
      costumeEn: `${framingLock} A graceful 23-year-old ${heritage} female cultural ambassador representing ${nation.nameEn}, natural warm radiant smile, wearing ${f1[2]}. ${bgLock}`,
      greetingMotionEn: mkMotion('female'),
    },
    female_2: {
      slotId: 'female_2',
      slotIndex: 1,
      gender: 'female',
      variant: 'ceremonial',
      titleEn: f2[0],
      titleVi: f2[1],
      costumeEn: `${framingLock} A poised 24-year-old ${heritage} female royal cultural ambassador representing ${nation.nameEn}, warm confident smile, wearing ${f2[2]}. ${bgLock}`,
      greetingMotionEn: mkMotion('female'),
    },
    male_1: {
      slotId: 'male_1',
      slotIndex: 2,
      gender: 'male',
      variant: 'traditional',
      titleEn: m1[0],
      titleVi: m1[1],
      costumeEn: `${framingLock} A handsome dignified 25-year-old ${heritage} male cultural ambassador representing ${nation.nameEn}, warm confident smile, wearing ${m1[2]}. ${bgLock}`,
      greetingMotionEn: mkMotion('male'),
    },
    male_2: {
      slotId: 'male_2',
      slotIndex: 3,
      gender: 'male',
      variant: 'ceremonial',
      titleEn: m2[0],
      titleVi: m2[1],
      costumeEn: `${framingLock} A noble charismatic 26-year-old ${heritage} male ceremonial ambassador representing ${nation.nameEn}, warm proud smile, wearing ${m2[2]}. ${bgLock}`,
      greetingMotionEn: mkMotion('male'),
    },
  };
}

// Primary owners for shared bare dialing codes ('1' -> US, '7' -> RU, '242' -> CG vs 1242 BS)
const PRIMARY_SHARED_DIAL_HOLDER = {
  US: true,
  RU: true,
};

const WAVE_1_SET = new Set([
  'VN', 'US', 'JP', 'KR', 'TW', 'TH', 'SG', 'ID', 'PH', 'MY',
  'CN', 'IN', 'GB', 'FR', 'DE', 'IT', 'ES', 'RU', 'CA', 'AU',
  'BR', 'MX', 'AE', 'SA', 'TR', 'NL', 'CH', 'SE', 'NO', 'PL',
  'LA', 'KH', 'MM', 'NZ', 'AR', 'CO', 'EG', 'ZA', 'NG', 'MA',
  'UA', 'PT', 'GR', 'QA', 'KW',
]);

const nations = COUNTRIES.map((c, idx) => {
  const iso2 = c.id.toUpperCase();
  const meta = NATION_META[iso2];
  if (!meta) {
    throw new Error(`Missing NATION_META entry for ${iso2} (${c.nameEn})`);
  }
  const [iso3, primaryDialCode, callingCodes, nameNative, accentHex, sceneryTheme] = meta;
  const waveTier = WAVE_1_SET.has(iso2) ? 1 : idx < 110 ? 2 : 3;

  const base = {
    id: iso2.toLowerCase(),
    iso2,
    iso3,
    isoNumeric: String(c.isoNum).padStart(3, '0'),
    nationNo: idx + 1,
    callingCodes,
    primaryDialCode,
    isPrimaryForSharedDialCode: Boolean(PRIMARY_SHARED_DIAL_HOLDER[iso2]),
    continent: c.continent,
    sceneryTheme,
    accentHex,
    nameEn: c.nameEn,
    nameVi: c.nameVi,
    nameNative,
    flagEmoji: c.flag,
    capitalEn: c.capitalEn,
    capitalVi: c.capitalVi,
    lat: c.lat,
    lon: c.lon,
    population: c.population,
    landmarksEn: c.landmarksEn,
    landmarksVi: c.landmarksVi,
    factEn: c.factEn,
    factVi: c.factVi,
    sloganEn: `${c.nameEn} — ${c.landmarksEn}`,
    sloganVi: `${c.nameVi} — ${c.landmarksVi}`,
    waveTier,
    isOptionalRegion: iso2 === 'TW' ? true : undefined,
    aliases: Array.from(
      new Set([
        ...c.aliases,
        c.nameEn.toLowerCase(),
        c.nameVi.toLowerCase(),
        nameNative.toLowerCase(),
      ])
    ),
    strictPhrases: c.strictPhrases,
  };

  return {
    ...base,
    characters: buildCharacterSlots(base),
  };
});

const cities = WORLD_CITIES.map((city) => ({
  key: city.key,
  nameEn: city.nameEn,
  nameVi: city.nameVi,
  countryIso2: city.countryId.toUpperCase(),
  lat: city.lat,
  lon: city.lon,
  aliases: city.aliases,
}));

fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, 'data', 'nations.json'),
  JSON.stringify({ version: '1.0.0', count: nations.length, nations, cities }, null, 2),
  'utf8'
);

const tsOut = `// AUTO-GENERATED BY scripts/build-nations-dataset.mjs — DO NOT EDIT MANUALLY
import type { WorldCityAliasDef, WorldNationDef } from './types';

export const WORLD_NATIONS: readonly WorldNationDef[] = ${JSON.stringify(nations, null, 2)} as const;

export const WORLD_CITY_ALIASES: readonly WorldCityAliasDef[] = ${JSON.stringify(cities, null, 2)} as const;
`;

fs.writeFileSync(path.join(ROOT, 'src', 'nationsData.ts'), tsOut, 'utf8');

console.log(
  `Built ${nations.length} nations (${nations.length * 4} character slots) and ${cities.length} cities successfully!`
);
