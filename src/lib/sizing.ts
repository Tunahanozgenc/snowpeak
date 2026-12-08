export type AlpineSkillLevel = 'beginner' | 'intermediate' | 'advanced';
export type AlpineDiscipline = 'ski' | 'snowboard' | 'kids';

export interface HelmetSizeOption {
  code: 'XS' | 'S' | 'M' | 'L' | 'XL';
  rangeCm: string;
  label: string;
  noteTr: string;
}

export const HELMET_SIZES: readonly HelmetSizeOption[] = [
  { code: 'XS', rangeCm: '51–54 cm', label: 'XS (51–54 cm)', noteTr: 'Çocuk / Genç' },
  { code: 'S', rangeCm: '54–56 cm', label: 'S (54–56 cm)', noteTr: 'Yetişkin S' },
  { code: 'M', rangeCm: '56–59 cm', label: 'M (56–59 cm)', noteTr: 'Yetişkin M' },
  { code: 'L', rangeCm: '59–61 cm', label: 'L (59–61 cm)', noteTr: 'Yetişkin L' },
  { code: 'XL', rangeCm: '61–63 cm', label: 'XL (61–63 cm)', noteTr: 'Yetişkin XL' },
] as const;

export const OUTERWEAR_SIZES = [
  { code: 'XS', height: '155–165 cm', chest: '84–90 cm', spec: '20K / 20K Membran' },
  { code: 'S', height: '165–173 cm', chest: '90–96 cm', spec: '20K / 20K Membran' },
  { code: 'M', height: '173–180 cm', chest: '96–104 cm', spec: '20K / 20K Membran' },
  { code: 'L', height: '180–187 cm', chest: '104–112 cm', spec: '20K / 20K Membran' },
  { code: 'XL', height: '185–194 cm', chest: '112–120 cm', spec: '20K / 20K Membran' },
  { code: 'XXL', height: '190+ cm', chest: '120–128 cm', spec: '20K / 20K Membran' },
] as const;

export const GOGGLE_SPECS = [
  { code: 'S1/S2', label: 'S1/S2 Sis & Bulutlu Hava · Anti-Fog Çift Lens' },
  { code: 'S3', label: 'S3 Güneşli Zirve · UV400 Polarize' },
  { code: 'OTG', label: 'OTG · Numaralı Gözlük Uyumlu' },
] as const;

export interface AlpineSizingInput {
  heightCm: number;
  weightKg: number;
  bootEu: number;
  skill: AlpineSkillLevel;
  discipline: AlpineDiscipline;
}

export interface AlpineSizingResult {
  skiLengthCm: number;
  boardLengthCm: number;
  mondoPoint: number;
  bootFlex: string;
  wideBoardAlert: boolean;
  recommendedHelmetLabel: string;
  recommendedTier: 'economy' | 'performance' | 'pro';
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/** Converts EU boot size (26–48) to alpine Mondo Point (cm). */
export function euToMondoPoint(bootEu: number): number {
  const eu = clamp(Math.round(bootEu || 42), 26, 48);
  const mp = 16.5 + (eu - 26) * 0.65;
  return Math.round(mp * 2) / 2;
}

export function calculateAlpineSizing(input: AlpineSizingInput): AlpineSizingResult {
  const height = clamp(Math.round(input.heightCm || 175), 110, 210);
  const weight = clamp(Math.round(input.weightKg || 72), 25, 130);
  const bootEu = clamp(Math.round(input.bootEu || 42), 26, 48);

  const skillSkiOffset =
    input.skill === 'beginner' ? -15 : input.skill === 'advanced' ? -4 : -10;
  const weightSkiOffset = weight > 90 ? 3 : weight < 55 ? -3 : 0;
  const rawSki =
    input.discipline === 'kids'
      ? clamp(height - 18, 80, 135)
      : clamp(height + skillSkiOffset + weightSkiOffset, 145, 185);

  const skillBoardOffset =
    input.skill === 'beginner' ? -22 : input.skill === 'advanced' ? -14 : -18;
  const weightBoardOffset = weight > 88 ? 3 : weight < 55 ? -2 : 0;
  const rawBoard =
    input.discipline === 'kids'
      ? clamp(height - 22, 100, 138)
      : clamp(height + skillBoardOffset + weightBoardOffset, 138, 165);

  const mondoPoint = euToMondoPoint(bootEu);
  const wideBoardAlert = bootEu >= 44;

  const bootFlex =
    input.discipline === 'kids'
      ? '45–60 Çocuk'
      : input.skill === 'beginner'
        ? '60–80 Başlangıç'
        : input.skill === 'advanced'
          ? `110–130 İleri${wideBoardAlert ? ' (Wide)' : ''}`
          : `90–105 Orta${wideBoardAlert ? ' (Wide)' : ''}`;

  const recommendedHelmetLabel =
    input.discipline === 'kids' || height < 152
      ? HELMET_SIZES[0].label
      : height < 168
        ? HELMET_SIZES[1].label
        : height < 182
          ? HELMET_SIZES[2].label
          : height < 192
            ? HELMET_SIZES[3].label
            : HELMET_SIZES[4].label;

  const recommendedTier =
    input.skill === 'advanced'
      ? 'pro'
      : input.skill === 'intermediate'
        ? 'performance'
        : 'economy';

  return {
    skiLengthCm: Math.round(rawSki),
    boardLengthCm: Math.round(rawBoard),
    mondoPoint,
    bootFlex,
    wideBoardAlert,
    recommendedHelmetLabel,
    recommendedTier,
  };
}

export function getLocalizedBootFlex(
  skill: AlpineSkillLevel,
  discipline: AlpineDiscipline,
  wideBoardAlert: boolean,
  lang: 'tr' | 'en' | 'ru' | 'ar'
): string {
  const wide = wideBoardAlert ? ' (Wide)' : '';
  if (discipline === 'kids') {
    return lang === 'en'
      ? '45–60 Junior'
      : lang === 'ru'
        ? '45–60 Детский'
        : lang === 'ar'
          ? '45–60 أطفال'
          : '45–60 Çocuk';
  }
  if (skill === 'beginner') {
    return lang === 'en'
      ? '60–80 Comfort'
      : lang === 'ru'
        ? '60–80 Начинающий'
        : lang === 'ar'
          ? '60–80 مريح'
          : '60–80 Başlangıç';
  }
  if (skill === 'advanced') {
    return lang === 'en'
      ? `110–130 Pro${wide}`
      : lang === 'ru'
        ? `110–130 Профи${wide}`
        : lang === 'ar'
          ? `110–130 احترافي${wide}`
          : `110–130 İleri${wide}`;
  }
  return lang === 'en'
    ? `90–105 All-Mtn${wide}`
    : lang === 'ru'
      ? `90–105 Средний${wide}`
      : lang === 'ar'
        ? `90–105 متوسط${wide}`
        : `90–105 Orta${wide}`;
}
