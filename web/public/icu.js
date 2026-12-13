export function indexedUrineOutput(volumeMl, weightKg, hours) {
  if (!Number.isFinite(volumeMl) || volumeMl < 0 ||
      ![weightKg, hours].every(value => Number.isFinite(value) && value > 0)) return null;
  const output = volumeMl / hours / weightKg;
  return Number.isFinite(output) && (output > 0 || volumeMl === 0) ? output : null;
}

export function anionGap(sodium, chloride, bicarbonate) {
  if (![sodium, chloride, bicarbonate].every(Number.isFinite) ||
      sodium <= 0 || chloride <= 0 || bicarbonate < 0) return null;
  const gap = sodium - (chloride + bicarbonate);
  return Number.isFinite(gap) ? gap : null;
}

export function meanArterialPressure(systolic, diastolic) {
  if (!Number.isFinite(systolic) || !Number.isFinite(diastolic) || diastolic <= 0 || systolic <= diastolic) return null;
  return diastolic + (systolic - diastolic) / 3;
}

export function oxygenationRatio(pao2, fio2Percent) {
  if (!Number.isFinite(pao2) || pao2 <= 0 || !Number.isFinite(fio2Percent) || fio2Percent < 21 || fio2Percent > 100) return null;
  const ratio = pao2 / (fio2Percent / 100);
  return Number.isFinite(ratio) ? ratio : null;
}
export function saturationToFio2Ratio(spo2Percent, fio2Percent) {
  // Matthay et al. (2024), Table 1 limits use of the S/F ratio to SpO₂ ≤97%.
  return spo2Percent <= 97 ? oxygenationRatio(spo2Percent, fio2Percent) : null;
}

export function albuminCorrectedAnionGap(gap, albumin, unit) {
  if (!Number.isFinite(gap) || !Number.isFinite(albumin) || albumin <= 0) return null;
  if (unit !== 'g/L' && unit !== 'g/dL') return null;
  const gramsPerLiter = unit === 'g/dL' ? albumin * 10 : albumin;
  const corrected = gap + 0.25 * (40 - gramsPerLiter);
  return Number.isFinite(corrected) ? corrected : null;
}

export function winterCompensation(bicarbonate, measuredPaco2 = null) {
  if (!Number.isFinite(bicarbonate) || bicarbonate <= 0) return null;
  if (measuredPaco2 !== null && (!Number.isFinite(measuredPaco2) || measuredPaco2 <= 0)) return null;
  const expected = 1.5 * bicarbonate + 8;
  if (!Number.isFinite(expected)) return null;
  const low = expected - 2;
  const high = expected + 2;
  let comparison = null;
  if (measuredPaco2 !== null) {
    if (measuredPaco2 < low) comparison = 'below';
    else if (measuredPaco2 > high) comparison = 'above';
    else comparison = 'within';
  }
  return { expected, low, high, comparison };
}
