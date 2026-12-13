export function phosphateHandling(serumPhosphate, urinePhosphate, serumCreatinine, urineCreatinine) {
  if (![serumPhosphate, serumCreatinine, urineCreatinine].every(value => Number.isFinite(value) && value > 0) ||
      !Number.isFinite(urinePhosphate) || urinePhosphate < 0) return null;
  const excretion = (urinePhosphate / serumPhosphate) * (serumCreatinine / urineCreatinine);
  if (!Number.isFinite(excretion) || excretion > 1 || (excretion === 0 && urinePhosphate > 0)) return null;

  // Walton–Bijvoet calculation as reproduced by Jan de Beur et al. (2023).
  const reabsorption = 1 - excretion;
  const capacity = reabsorption <= 0.86
    ? reabsorption
    : 0.3 * reabsorption / (1 - 0.8 * reabsorption);
  const tmpGfr = capacity * serumPhosphate;
  return Number.isFinite(tmpGfr) ? {
    excretionPercent: 100 * excretion, reabsorptionPercent: 100 * reabsorption, tmpGfr
  } : null;
}

export function fractionalExcretionUrea(serumUrea, urineUrea, serumCreatinine, urineCreatinine) {
  if (![serumUrea, serumCreatinine, urineCreatinine].every(value => Number.isFinite(value) && value > 0)
      || !Number.isFinite(urineUrea) || urineUrea < 0) return null;
  const percent = (urineUrea / serumUrea) * (serumCreatinine / urineCreatinine) * 100;
  return Number.isFinite(percent) && (percent > 0 || urineUrea === 0) ? percent : null;
}

export function calciumCreatinineClearanceRatio(serumCalcium, serumCreatinine, urineCalcium, urineCreatinine) {
  if (![serumCalcium, serumCreatinine, urineCalcium, urineCreatinine].every(value => Number.isFinite(value) && value > 0)) return null;
  const ratio = (urineCalcium / serumCalcium) * (serumCreatinine / urineCreatinine);
  return Number.isFinite(ratio) && ratio > 0 ? ratio : null;
}

export function fractionalExcretionSodium({ plasmaSodium, urineSodium, plasmaCreatinine, urineCreatinine, plasmaUnit, urineUnit }) {
  if (![plasmaSodium, plasmaCreatinine, urineCreatinine].every(value => Number.isFinite(value) && value > 0)
      || !Number.isFinite(urineSodium) || urineSodium < 0) return null;
  if (![plasmaUnit, urineUnit].every(unit => unit === 'mg/dL' || unit === 'µmol/L')) return null;
  const plasmaMg = plasmaUnit === 'µmol/L' ? plasmaCreatinine / 88.4 : plasmaCreatinine;
  const urineMg = urineUnit === 'µmol/L' ? urineCreatinine / 88.4 : urineCreatinine;
  // KDIGO AKI 2012, Online Appendices, pp. 67–68; multiply the fraction by 100 for percent.
  const percent = (urineSodium / plasmaSodium) * (plasmaMg / urineMg) * 100;
  return Number.isFinite(percent) && (percent > 0 || urineSodium === 0) ? percent : null;
}

export function estimatedGfr({ age, sex, creatinine, unit }) {
  if (!Number.isInteger(age) || age < 18 || !Number.isFinite(creatinine) || creatinine <= 0) return null;
  if (sex !== 'female' && sex !== 'male') return null;
  if (unit !== 'mg/dL' && unit !== 'µmol/L') return null;

  const female = sex === 'female';
  const mgPerDl = unit === 'µmol/L' ? creatinine / 88.4 : creatinine;
  const ratio = mgPerDl / (female ? 0.7 : 0.9);
  // 2021 CKD-EPI creatinine equation, Inker et al.
  const estimate = 142 * Math.min(ratio, 1) ** (female ? -0.241 : -0.302) *
    Math.max(ratio, 1) ** -1.2 * 0.9938 ** age * (female ? 1.012 : 1);
  return Number.isFinite(estimate) && estimate > 0 ? estimate : null;
}

export function nonIndexedEgfr(indexedEgfr, heightCm, weightKg) {
  if (![indexedEgfr, heightCm, weightKg].every(value => Number.isFinite(value) && value > 0)) return null;

  const bodySurfaceArea = Math.sqrt(heightCm * weightKg / 3600);
  const estimate = indexedEgfr * (bodySurfaceArea / 1.73);
  return Number.isFinite(estimate) && estimate > 0 ? { bodySurfaceArea, estimate } : null;
}

export function urineAlbuminCreatinineRatio({ albumin, albuminUnit, creatinine, creatinineUnit }) {
  if (!Number.isFinite(albumin) || albumin < 0 || !Number.isFinite(creatinine) || creatinine <= 0) return null;
  if (albuminUnit !== 'mg/L' && albuminUnit !== 'mg/dL') return null;
  if (creatinineUnit !== 'mg/dL' && creatinineUnit !== 'g/L') return null;

  const albuminMgPerL = albuminUnit === 'mg/dL' ? albumin * 10 : albumin;
  const creatinineGPerL = creatinineUnit === 'mg/dL' ? creatinine / 100 : creatinine;
  let ratio = albuminMgPerL / creatinineGPerL;
  if (!Number.isFinite(ratio) || (ratio === 0 && albumin > 0)) return null;

  // Keep equivalent decimal inputs on the same side of KDIGO's boundaries.
  for (const boundary of [30, 300]) {
    if (Math.abs(ratio - boundary) <= 4 * Number.EPSILON * boundary) ratio = boundary;
  }
  const category = ratio < 30 ? 'A1' : ratio <= 300 ? 'A2' : 'A3';
  return { ratio, category };
}

export function urineExcretion24h(concentration, unit, volumeMl) {
  const toMgPerL = { 'mg/L': 1, 'mg/dL': 10, 'g/L': 1000 };
  if (!Object.hasOwn(toMgPerL, unit) || !Number.isFinite(concentration) || concentration < 0 ||
      !Number.isFinite(volumeMl) || volumeMl <= 0) return null;
  const mass = concentration * toMgPerL[unit] * (volumeMl / 1000);
  return Number.isFinite(mass) && (mass > 0 || concentration === 0) ? mass : null;
}

export function serumOsmolality({ sodium, glucose, glucoseUnit, urea, ureaUnit }) {
  if (!Number.isFinite(sodium) || sodium <= 0 || !Number.isFinite(glucose) || glucose <= 0) return null;
  if (glucoseUnit !== 'mg/dL' && glucoseUnit !== 'mmol/L') return null;

  // ADA/EASD 2024 consensus uses 2 × sodium plus glucose, with solutes in mmol/L.
  const tonicity = 2 * sodium + glucose * (glucoseUnit === 'mg/dL' ? 0.05551 : 1);
  if (!Number.isFinite(tonicity)) return null;
  if (urea === undefined) return { tonicity, total: null };
  const ureaFactors = { 'urea-mg': 0.1665, 'bun-mg': 0.357, 'urea-mmol': 1 };
  if (!Number.isFinite(urea) || urea < 0 || !Object.hasOwn(ureaFactors, ureaUnit)) return null;
  const total = tonicity + urea * ureaFactors[ureaUnit];
  return Number.isFinite(total) ? { tonicity, total } : null;
}
