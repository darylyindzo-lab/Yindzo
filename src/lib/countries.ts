export type AfricanCountry = {
  code: string
  nameFr: string
  nameEn: string
  dialCode: string
  searchNames?: string[]
}

export const DEFAULT_COUNTRY_CODE = 'CI'

const countryCurrencyCodes: Record<string, string> = {
  DZ: 'DZD', AO: 'AOA', BJ: 'XOF', BW: 'BWP', BF: 'XOF', BI: 'BIF',
  CV: 'CVE', CM: 'XAF', CF: 'XAF', KM: 'KMF', CG: 'XAF', CD: 'CDF',
  CI: 'XOF', DJ: 'DJF', EG: 'EGP', GQ: 'XAF', ER: 'ERN', SZ: 'SZL',
  ET: 'ETB', GA: 'XAF', GM: 'GMD', GH: 'GHS', GN: 'GNF', GW: 'XOF',
  KE: 'KES', LS: 'LSL', LR: 'LRD', LY: 'LYD', MG: 'MGA', MW: 'MWK',
  ML: 'XOF', MA: 'MAD', MU: 'MUR', MR: 'MRU', MZ: 'MZN', NA: 'NAD',
  NE: 'XOF', NG: 'NGN', UG: 'UGX', RW: 'RWF', ST: 'STN', SN: 'XOF',
  SC: 'SCR', SL: 'SLE', SO: 'SOS', ZA: 'ZAR', SS: 'SSP', SD: 'SDG',
  TZ: 'TZS', TD: 'XAF', TG: 'XOF', TN: 'TND', ZM: 'ZMW', ZW: 'ZWG',
}

const currencyUnitsPerEur: Record<string, number> = {
  AOA: 1025.090094,
  BIF: 3221.761928,
  BWP: 15.93627,
  CDF: 2472.119403,
  CVE: 110.265,
  DJF: 189.772344,
  DZD: 149.936742,
  EGP: 57.5418,
  ERN: 16.017157,
  ETB: 177.796754,
  GMD: 79.852455,
  GHS: 12.878428,
  GNF: 9524.187566,
  KES: 139.198662,
  KMF: 491.96775,
  LRD: 172.431844,
  LSL: 18.986909,
  LYD: 6.978533,
  MAD: 11.012203,
  MGA: 4931.055524,
  MRU: 44.010097,
  MUR: 50.513583,
  MWK: 1860.550787,
  MZN: 68.092125,
  NAD: 18.986909,
  NGN: 1479.920212,
  RWF: 1586.788216,
  SCR: 15.702936,
  SDG: 477.325648,
  SLE: 25.049261,
  SOS: 610.062615,
  SSP: 6645.172299,
  STN: 24.5,
  SZL: 18.986909,
  TND: 3.30661,
  TZS: 2947.970573,
  UGX: 4504.761077,
  XAF: 655.957,
  XOF: 655.957,
  ZAR: 18.986945,
  ZMW: 24.021271,
  ZWG: 28.1397,
}

const countryPriceLevelFactorsVsCongo: Record<string, number> = {
  CD: 1.06812188,
  CF: 1.13550011,
  KM: 1.45159196,
  CV: 1.36361861,
  DJ: 1.34189917,
  GQ: 1.14480942,
  GA: 1.22195966,
  MA: 1.06179775,
  MU: 1.12176913,
  ST: 1.56947655,
  SC: 1.55681504,
  ZA: 1.09854394,
  SS: 1.18055757,
  SD: 1.10667249,
}

export const FEE_RATE_REFERENCE_DATE = '24/12/2026'
const XOF_UNITS_PER_EUR = 655.957
const PPP_ADJUSTMENT_THRESHOLD = 1.05

export const AFRICAN_COUNTRIES: readonly AfricanCountry[] = [
  { code: 'DZ', nameFr: 'Algérie', nameEn: 'Algeria', dialCode: '+213' },
  { code: 'AO', nameFr: 'Angola', nameEn: 'Angola', dialCode: '+244' },
  { code: 'BJ', nameFr: 'Bénin', nameEn: 'Benin', dialCode: '+229' },
  { code: 'BW', nameFr: 'Botswana', nameEn: 'Botswana', dialCode: '+267' },
  { code: 'BF', nameFr: 'Burkina Faso', nameEn: 'Burkina Faso', dialCode: '+226' },
  { code: 'BI', nameFr: 'Burundi', nameEn: 'Burundi', dialCode: '+257' },
  { code: 'CV', nameFr: 'Cap-Vert', nameEn: 'Cabo Verde', dialCode: '+238', searchNames: ['Cape Verde'] },
  { code: 'CM', nameFr: 'Cameroun', nameEn: 'Cameroon', dialCode: '+237' },
  { code: 'CF', nameFr: 'République centrafricaine', nameEn: 'Central African Republic', dialCode: '+236' },
  { code: 'KM', nameFr: 'Comores', nameEn: 'Comoros', dialCode: '+269' },
  { code: 'CG', nameFr: 'Congo', nameEn: 'Republic of the Congo', dialCode: '+242', searchNames: ['Congo-Brazzaville'] },
  { code: 'CD', nameFr: 'République démocratique du Congo', nameEn: 'Democratic Republic of the Congo', dialCode: '+243', searchNames: ['DR Congo', 'DRC'] },
  { code: 'CI', nameFr: "Côte d'Ivoire", nameEn: 'Côte d’Ivoire', dialCode: '+225', searchNames: ['Ivory Coast'] },
  { code: 'DJ', nameFr: 'Djibouti', nameEn: 'Djibouti', dialCode: '+253' },
  { code: 'EG', nameFr: 'Égypte', nameEn: 'Egypt', dialCode: '+20' },
  { code: 'GQ', nameFr: 'Guinée équatoriale', nameEn: 'Equatorial Guinea', dialCode: '+240' },
  { code: 'ER', nameFr: 'Érythrée', nameEn: 'Eritrea', dialCode: '+291' },
  { code: 'SZ', nameFr: 'Eswatini', nameEn: 'Eswatini', dialCode: '+268', searchNames: ['Swaziland'] },
  { code: 'ET', nameFr: 'Éthiopie', nameEn: 'Ethiopia', dialCode: '+251' },
  { code: 'GA', nameFr: 'Gabon', nameEn: 'Gabon', dialCode: '+241' },
  { code: 'GM', nameFr: 'Gambie', nameEn: 'The Gambia', dialCode: '+220' },
  { code: 'GH', nameFr: 'Ghana', nameEn: 'Ghana', dialCode: '+233' },
  { code: 'GN', nameFr: 'Guinée', nameEn: 'Guinea', dialCode: '+224' },
  { code: 'GW', nameFr: 'Guinée-Bissau', nameEn: 'Guinea-Bissau', dialCode: '+245' },
  { code: 'KE', nameFr: 'Kenya', nameEn: 'Kenya', dialCode: '+254' },
  { code: 'LS', nameFr: 'Lesotho', nameEn: 'Lesotho', dialCode: '+266' },
  { code: 'LR', nameFr: 'Libéria', nameEn: 'Liberia', dialCode: '+231' },
  { code: 'LY', nameFr: 'Libye', nameEn: 'Libya', dialCode: '+218' },
  { code: 'MG', nameFr: 'Madagascar', nameEn: 'Madagascar', dialCode: '+261' },
  { code: 'MW', nameFr: 'Malawi', nameEn: 'Malawi', dialCode: '+265' },
  { code: 'ML', nameFr: 'Mali', nameEn: 'Mali', dialCode: '+223' },
  { code: 'MA', nameFr: 'Maroc', nameEn: 'Morocco', dialCode: '+212' },
  { code: 'MU', nameFr: 'Maurice', nameEn: 'Mauritius', dialCode: '+230' },
  { code: 'MR', nameFr: 'Mauritanie', nameEn: 'Mauritania', dialCode: '+222' },
  { code: 'MZ', nameFr: 'Mozambique', nameEn: 'Mozambique', dialCode: '+258' },
  { code: 'NA', nameFr: 'Namibie', nameEn: 'Namibia', dialCode: '+264' },
  { code: 'NE', nameFr: 'Niger', nameEn: 'Niger', dialCode: '+227' },
  { code: 'NG', nameFr: 'Nigéria', nameEn: 'Nigeria', dialCode: '+234' },
  { code: 'UG', nameFr: 'Ouganda', nameEn: 'Uganda', dialCode: '+256' },
  { code: 'RW', nameFr: 'Rwanda', nameEn: 'Rwanda', dialCode: '+250' },
  { code: 'ST', nameFr: 'Sao Tomé-et-Principe', nameEn: 'São Tomé and Príncipe', dialCode: '+239' },
  { code: 'SN', nameFr: 'Sénégal', nameEn: 'Senegal', dialCode: '+221' },
  { code: 'SC', nameFr: 'Seychelles', nameEn: 'Seychelles', dialCode: '+248' },
  { code: 'SL', nameFr: 'Sierra Leone', nameEn: 'Sierra Leone', dialCode: '+232' },
  { code: 'SO', nameFr: 'Somalie', nameEn: 'Somalia', dialCode: '+252' },
  { code: 'ZA', nameFr: 'Afrique du Sud', nameEn: 'South Africa', dialCode: '+27' },
  { code: 'SS', nameFr: 'Soudan du Sud', nameEn: 'South Sudan', dialCode: '+211' },
  { code: 'SD', nameFr: 'Soudan', nameEn: 'Sudan', dialCode: '+249' },
  { code: 'TZ', nameFr: 'Tanzanie', nameEn: 'Tanzania', dialCode: '+255' },
  { code: 'TD', nameFr: 'Tchad', nameEn: 'Chad', dialCode: '+235' },
  { code: 'TG', nameFr: 'Togo', nameEn: 'Togo', dialCode: '+228' },
  { code: 'TN', nameFr: 'Tunisie', nameEn: 'Tunisia', dialCode: '+216' },
  { code: 'ZM', nameFr: 'Zambie', nameEn: 'Zambia', dialCode: '+260' },
  { code: 'ZW', nameFr: 'Zimbabwe', nameEn: 'Zimbabwe', dialCode: '+263' },
]

export function getAfricanCountry(code: string | null | undefined) {
  return AFRICAN_COUNTRIES.find((country) => country.code === code) ?? null
}

export function getCountryCurrencyCode(countryCode: string) {
  const currencyCode = countryCurrencyCodes[countryCode]
  if (!currencyCode) {
    throw new Error(`Aucune devise n’est configurée pour le pays « ${countryCode} ».`)
  }
  return currencyCode
}

export function convertXofToLocalCurrency(amount: number, countryCode: string) {
  const currencyCode = getCountryCurrencyCode(countryCode)
  const unitsPerEur = currencyUnitsPerEur[currencyCode]
  if (unitsPerEur === undefined) {
    throw new Error(`Aucun taux de référence n’est configuré pour ${currencyCode}.`)
  }

  const exchangeRateAmount = (amount / XOF_UNITS_PER_EUR) * unitsPerEur
  const priceLevelFactor = countryPriceLevelFactorsVsCongo[countryCode] ?? 1

  return Math.round(
    exchangeRateAmount *
      (priceLevelFactor > PPP_ADJUSTMENT_THRESHOLD ? priceLevelFactor : 1),
  )
}

export function getCountryFeePolicy(countryCode: string) {
  return {
    fixedFee: convertXofToLocalCurrency(8000, countryCode),
    rentThreshold: convertXofToLocalCurrency(35000, countryCode),
  }
}

export function getAfricanCountryCodeFromPhone(phone: string | undefined) {
  if (!phone?.startsWith('+')) return null
  return [...AFRICAN_COUNTRIES]
    .sort((left, right) => right.dialCode.length - left.dialCode.length)
    .find((country) => phone.startsWith(country.dialCode))
    ?.code ?? null
}

export function normalizeSearchText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
}
