export type AlpineSkillLevel = 'beginner' | 'intermediate' | 'advanced';
export type AlpineDiscipline = 'ski' | 'snowboard' | 'kids';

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
  bootFlex: string;
  recommendedTier: 'economy' | 'performance' | 'pro';
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function calculateAlpineSizing(input: AlpineSizingInput): AlpineSizingResult {
  const height = clamp(Math.round(input.heightCm || 175), 110, 210);
  const weight = clamp(Math.round(input.weightKg || 72), 25, 130);
  const bootEu = clamp(Math.round(input.bootEu || 42), 28, 48);

  const skillSkiOffset =
    input.skill === 'beginner' ? -15 : input.skill === 'advanced' ? -4 : -10;
  const weightSkiOffset = weight > 90 ? 3 : weight < 55 ? -3 : 0;
  const rawSki =
    input.discipline === 'kids'
      ? clamp(height - 18, 90, 145)
      : clamp(height + skillSkiOffset + weightSkiOffset, 135, 190);

  const skillBoardOffset =
    input.skill === 'beginner' ? -22 : input.skill === 'advanced' ? -14 : -18;
  const weightBoardOffset = weight > 88 ? 3 : weight < 55 ? -2 : 0;
  const rawBoard =
    input.discipline === 'kids'
      ? clamp(height - 22, 95, 138)
      : clamp(height + skillBoardOffset + weightBoardOffset, 138, 168);

  const isWide = bootEu >= 45;
  const bootFlex =
    input.discipline === 'kids'
      ? '45–60 Soft'
      : input.skill === 'beginner'
        ? '75–85 Comfort'
        : input.skill === 'advanced'
          ? `110–125 Pro${isWide ? ' (Wide)' : ''}`
          : `90–105 All-Mtn${isWide ? ' (Wide)' : ''}`;

  const recommendedTier =
    input.skill === 'advanced'
      ? 'pro'
      : input.skill === 'intermediate'
        ? 'performance'
        : 'economy';

  return {
    skiLengthCm: Math.round(rawSki),
    boardLengthCm: Math.round(rawBoard),
    bootFlex,
    recommendedTier,
  };
}
