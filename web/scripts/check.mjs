import test from 'node:test';
import assert from 'node:assert/strict';
import {agents,calculate,decimal,sliderDose,sliderLimit,sliderProgress} from '../public/calculator.js';
import {parseUniversity} from '../worker/university.js';
import {cached,refresh} from '../public/cache.js';
import {topics} from '../public/config.js';
import {selectGuideEntry,validGuide} from '../public/guide-content.js';
import {albuminCorrectedAnionGap,anionGap,indexedUrineOutput,meanArterialPressure,oxygenationRatio,saturationToFio2Ratio,winterCompensation} from '../public/icu.js';

test('indexed urine output handles timed collections, zero volume and invalid inputs', () => {
  assert.equal(indexedUrineOutput(210, 70, 6), 0.5);
  assert.equal(indexedUrineOutput(168, 70, 6), 0.4);
  assert.equal(indexedUrineOutput(75, 60, 2.5), 0.5);
  assert.equal(indexedUrineOutput(0, 70, 6), 0);
  assert.equal(indexedUrineOutput(-1, 70, 6), null);
  for (const invalid of [0, -1, NaN, Infinity, undefined, '6']) {
    assert.equal(indexedUrineOutput(210, invalid, 6), null);
    assert.equal(indexedUrineOutput(210, 70, invalid), null);
  }
  assert.equal(indexedUrineOutput(Infinity, 70, 6), null);
});

test('Winter formula computes the expected arterial PaCO₂ interval and compares inclusive limits', () => {
  assert.deepEqual(winterCompensation(12), {expected:26, low:24, high:28, comparison:null});
  assert.deepEqual(winterCompensation(12.5), {expected:26.75, low:24.75, high:28.75, comparison:null});
  for (const [measured, comparison] of [[23.9, 'below'], [24, 'within'], [26, 'within'], [28, 'within'], [28.1, 'above']]) {
    assert.equal(winterCompensation(12, measured).comparison, comparison);
  }
  for (const invalid of [0, -1, NaN, Infinity, '12']) {
    assert.equal(winterCompensation(invalid), null);
    assert.equal(winterCompensation(12, invalid), null);
  }
  assert.equal(winterCompensation(Number.MAX_VALUE), null);
});

test('albumin correction agrees across units and requires valid albumin', () => {
  assert.equal(albuminCorrectedAnionGap(anionGap(140, 104, 24), 2, 'g/dL'), 17);
  assert.equal(albuminCorrectedAnionGap(12, 20, 'g/L'), 17);
  assert.equal(albuminCorrectedAnionGap(12, 4, 'g/dL'), 12);
  assert.equal(albuminCorrectedAnionGap(12, 45, 'g/L'), 10.75);
  assert.equal(albuminCorrectedAnionGap(0, 20, 'g/L'), 5);
  assert.equal(albuminCorrectedAnionGap(null, 20, 'g/L'), null);
  assert.equal(albuminCorrectedAnionGap(12, 0, 'g/dL'), null);
  assert.equal(albuminCorrectedAnionGap(12, NaN, 'g/dL'), null);
  assert.equal(albuminCorrectedAnionGap(12, 2, ''), null);
});

test('anion gap omits potassium and preserves zero and negative results', () => {
  assert.equal(anionGap(140, 104, 24), 12);
  assert.equal(anionGap(140, 104, 12), 24);
  assert.equal(anionGap(140, 116, 24), 0);
  assert.equal(anionGap(140, 120, 24), -4);
  assert.equal(anionGap(140, 104, 0), 36);
  assert.equal(anionGap(140, 104, NaN), null);
  assert.equal(anionGap(140, 0, 24), null);
  assert.equal(anionGap(140, 104, -1), null);
});
import {calciumCreatinineClearanceRatio,estimatedGfr,fractionalExcretionSodium,fractionalExcretionUrea,nonIndexedEgfr,phosphateHandling,serumOsmolality,urineAlbuminCreatinineRatio,urineExcretion24h} from '../public/renal.js';

test('phosphate handling computes FE and TRP with both TmP/GFR branches', () => {
  const low = phosphateHandling(2, 40, 1, 100);
  assert.equal(low.excretionPercent, 20);
  assert.equal(low.reabsorptionPercent, 80);
  assert.equal(low.tmpGfr, 1.6);
  assert.equal(phosphateHandling(2, 28, 1, 100).tmpGfr, 1.72);
  assert.ok(Math.abs(phosphateHandling(2, 20, 1, 100).tmpGfr - (0.54 / 0.28)) < 1e-12);
  assert.equal(phosphateHandling(2, 0, 1, 100).reabsorptionPercent, 100);
  assert.equal(phosphateHandling(2, 200, 1, 100).tmpGfr, 0);
  assert.equal(phosphateHandling(2, 201, 1, 100), null);
  assert.equal(phosphateHandling(2, 40, 1, 0), null);
  assert.equal(phosphateHandling(2, -1, 1, 100), null);
});

test('fractional urea excretion returns a percent and detects invalid denominators', () => {
  assert.equal(fractionalExcretionUrea(80, 1200, 2, 100), 30);
  assert.equal(fractionalExcretionUrea(80, 1400, 2, 100), 35);
  assert.equal(fractionalExcretionUrea(80, 1200, 2.5, 100), 37.5);
  assert.equal(fractionalExcretionUrea(80, 0, 2, 100), 0);
  assert.equal(fractionalExcretionUrea(80, -1, 2, 100), null);
  for (const invalid of [0, -1, NaN, Infinity, undefined, '2']) {
    assert.equal(fractionalExcretionUrea(invalid, 1200, 2, 100), null);
    assert.equal(fractionalExcretionUrea(80, 1200, invalid, 100), null);
    assert.equal(fractionalExcretionUrea(80, 1200, 2, invalid), null);
  }
});

test('calcium creatinine clearance ratio returns a fraction from paired concentrations', () => {
  assert.equal(calciumCreatinineClearanceRatio(12, 1.2, 6, 60), 0.01);
  assert.equal(calciumCreatinineClearanceRatio(10, 1, 20, 100), 0.02);
  assert.equal(calciumCreatinineClearanceRatio(10, 1, 5, 100), 0.005);
  for (const invalid of [0, -1, NaN, Infinity, undefined, '1']) {
    for (const index of [0, 1, 2, 3]) {
      const concentrations = [12, 1.2, 6, 60];
      concentrations[index] = invalid;
      assert.equal(calciumCreatinineClearanceRatio(...concentrations), null);
    }
  }
});
import {assessHyponatremia,glucoseCorrectedSodium,measuredSodiumChange} from '../public/hyponatremia.js';

test('measured sodium change preserves direction and requires both measurements', () => {
  assert.equal(measuredSodiumChange(126, 120), 6);
  assert.equal(measuredSodiumChange(126, 116), 10);
  assert.equal(measuredSodiumChange(118, 120), -2);
  assert.equal(measuredSodiumChange(120, 120), 0);
  for (const invalid of [undefined, NaN, 0, -1, Infinity, '120']) {
    assert.equal(measuredSodiumChange(126, invalid), null);
    assert.equal(measuredSodiumChange(invalid, 120), null);
  }
});

test('Hillier sodium correction applies only at or above the glucose reference', () => {
  assert.equal(glucoseCorrectedSodium(128, 350), 134);
  assert.equal(glucoseCorrectedSodium(125, 200), 127.4);
  assert.equal(glucoseCorrectedSodium(128, 100), 128);
  for (const value of [undefined, NaN, Infinity, 0, -1, '350']) {
    assert.equal(glucoseCorrectedSodium(128, value), null);
    assert.equal(glucoseCorrectedSodium(value, 350), null);
  }
  assert.equal(glucoseCorrectedSodium(128, 99.9), null);
  assert.equal(assessHyponatremia({sodium:128, glucose:500}), 'need-serum-osm');
});
import {watchAppUpdates} from '../public/updates.js';

test('FENa reproduces manual examples, mixed creatinine units and invalid inputs', () => {
  const values = {plasmaSodium:140, urineSodium:35, plasmaCreatinine:2, urineCreatinine:100, plasmaUnit:'mg/dL', urineUnit:'mg/dL'};
  assert.equal(fractionalExcretionSodium(values), 0.5);
  assert.equal(fractionalExcretionSodium({...values, urineSodium:140}), 2);
  assert.equal(fractionalExcretionSodium({...values, urineSodium:0}), 0);
  for (const plasmaUnit of ['mg/dL','µmol/L']) for (const urineUnit of ['mg/dL','µmol/L']) {
    const result = fractionalExcretionSodium({...values, plasmaUnit, urineUnit,
      plasmaCreatinine:plasmaUnit === 'mg/dL' ? 2 : 176.8,
      urineCreatinine:urineUnit === 'mg/dL' ? 100 : 8840});
    assert.ok(Math.abs(result - 0.5) < 1e-12);
  }
  for (const key of ['plasmaSodium','plasmaCreatinine','urineCreatinine']) {
    for (const value of [0,-1,NaN,Infinity,undefined]) assert.equal(fractionalExcretionSodium({...values,[key]:value}),null);
  }
  for (const urineSodium of [-1,NaN,Infinity,undefined]) assert.equal(fractionalExcretionSodium({...values,urineSodium}),null);
  assert.equal(fractionalExcretionSodium({...values,plasmaUnit:'mmol/L'}),null);
  assert.equal(fractionalExcretionSodium({...values,urineUnit:'g/L'}),null);
  assert.equal(fractionalExcretionSodium({...values,plasmaCreatinine:1e308,urineCreatinine:1e-308}),null);
});

test('app update notice waits for a replacement controller and ignores initial installation', () => {
  const workers = new EventTarget();
  let notices = 0;
  workers.controller = null;
  watchAppUpdates(workers, () => { notices++; });
  workers.controller = {};
  workers.dispatchEvent(new Event('controllerchange'));
  assert.equal(notices, 0);
  workers.controller = {};
  workers.dispatchEvent(new Event('controllerchange'));
  assert.equal(notices, 1);
  workers.dispatchEvent(new Event('controllerchange'));
  assert.equal(notices, 1);
  workers.controller = null;
  workers.dispatchEvent(new Event('controllerchange'));
  assert.equal(notices, 1);
});

test('SIAD assessment requires all exclusions and handles diagnostic boundaries', () => {
  const base = {sodium:125,serumOsm:265,urineOsm:363,urineSodium:36};
  assert.equal(assessHyponatremia(base),'incomplete');
  const complete = {...base,volume:'normal',adrenal:'yes',thyroid:'yes',renal:'yes',diuretics:'yes',intake:'yes'};
  assert.equal(assessHyponatremia(complete),'siadh-compatible');
  for (const key of ['adrenal','thyroid','renal','diuretics','intake']) {
    assert.equal(assessHyponatremia({...complete,[key]:'no'}),'confounded');
    assert.equal(assessHyponatremia({...complete,[key]:''}),'incomplete');
  }
  assert.equal(assessHyponatremia({...complete,sodium:135}),'no-hyponatremia');
  assert.equal(assessHyponatremia({...complete,serumOsm:275}),'check-tonicity');
  assert.equal(assessHyponatremia({...complete,urineOsm:100}),'dilute-urine');
  assert.equal(assessHyponatremia({...complete,urineSodium:30}),'low-effective-volume');
  assert.equal(assessHyponatremia({...complete,volume:'high'}),'volume-disorder');
  assert.equal(assessHyponatremia({...base,urineSodium:NaN}),null);
});

test('hyponatremia assessment progresses with partial labs and never treats missing as zero', () => {
  assert.equal(assessHyponatremia({}),'need-sodium');
  assert.equal(assessHyponatremia({sodium:140}),'no-hyponatremia');
  assert.equal(assessHyponatremia({sodium:125}),'need-serum-osm');
  assert.equal(assessHyponatremia({sodium:125,serumOsm:290}),'check-tonicity');
  const hypotonic = {sodium:125,serumOsm:265};
  assert.equal(assessHyponatremia(hypotonic),'need-urine-osm');
  assert.equal(assessHyponatremia({...hypotonic,urineOsm:90}),'dilute-urine');
  assert.equal(assessHyponatremia({...hypotonic,urineOsm:363}),'need-urine-sodium');
  assert.equal(assessHyponatremia({...hypotonic,urineOsm:363,urineSodium:0}),'low-effective-volume');
  assert.equal(assessHyponatremia({...hypotonic,urineOsm:NaN}),null);
});

test('serum osmolality keeps tonicity independent of urea and distinguishes laboratory units', () => {
  const values = {sodium:125,glucose:5,glucoseUnit:'mmol/L'};
  const calculate = (overrides) => serumOsmolality({...values,...overrides});
  assert.deepEqual(calculate(),{tonicity:255,total:null});
  assert.deepEqual(calculate({urea:10,ureaUnit:'urea-mmol'}),{tonicity:255,total:265});
  assert.deepEqual(calculate({urea:60,ureaUnit:'urea-mg'}),{tonicity:255,total:264.99});
  assert.deepEqual(calculate({urea:28,ureaUnit:'bun-mg'}),{tonicity:255,total:264.996});
  assert.equal(calculate({glucose:180,glucoseUnit:'mg/dL'}).tonicity,259.9918);
  for (const invalid of [{sodium:0},{glucose:NaN},{glucoseUnit:'g/L'},{urea:-1,ureaUnit:'bun-mg'},{urea:1,ureaUnit:'mg/dL'}]) {
    assert.equal(calculate(invalid),null);
  }
});

test('spot uACR converts concentrations and applies the KDIGO 2024 mg/g boundaries', () => {
  const sample = {albumin:30,albuminUnit:'mg/L',creatinine:100,creatinineUnit:'mg/dL'};
  const calculate = (overrides) => urineAlbuminCreatinineRatio({...sample,...overrides});
  assert.deepEqual(calculate(),{ratio:30,category:'A2'});
  assert.deepEqual(calculate({albumin:3,albuminUnit:'mg/dL',creatinine:1,creatinineUnit:'g/L'}),{ratio:30,category:'A2'});
  assert.deepEqual(calculate({albumin:29.99}),{ratio:29.99,category:'A1'});
  assert.deepEqual(calculate({albumin:300}),{ratio:300,category:'A2'});
  assert.deepEqual(calculate({albumin:300.01}),{ratio:300.01,category:'A3'});
  assert.deepEqual(calculate({albumin:0}),{ratio:0,category:'A1'});
  for (const invalid of [{albumin:-1},{albumin:NaN},{albuminUnit:'g/L'},{creatinine:0},{creatinine:Infinity},{creatinineUnit:'mg/L'}]) {
    assert.equal(calculate(invalid),null);
  }
});

test('nonindexed eGFR uses Mosteller surface area without rounding the intermediate value', () => {
  const short = nonIndexedEgfr(51.9, 144, 36);
  assert.equal(short.bodySurfaceArea, 1.2);
  assert.ok(Math.abs(short.estimate - 36) < 1e-10);

  const tall = nonIndexedEgfr(60, 180, 100);
  assert.ok(Math.abs(tall.bodySurfaceArea - 2.2360679775) < 1e-10);
  assert.ok(Math.abs(tall.estimate - 77.5514905491) < 1e-8);

  for (const args of [[0, 180, 100], [60, 0, 100], [60, 180, -1], [60, NaN, 100], [60, 180, Infinity], [60, 180, '100'], [60, Number.MAX_VALUE, 100]]) {
    assert.equal(nonIndexedEgfr(...args), null);
  }
});

test('2021 creatinine eGFR matches both equation branches and both units', () => {
  for (const [age,sex,creatinine,expected] of [
    [60,'male',1.2,69.2311275675], [50,'female',0.6,109.2830113378],
    [75,'female',2,25.5726032537], [40,'male',0.8,114.7350482313]
  ]) {
    assert.ok(Math.abs(estimatedGfr({age,sex,creatinine,unit:'mg/dL'}) - expected) < 1e-8);
    assert.ok(Math.abs(estimatedGfr({age,sex,creatinine:creatinine * 88.4,unit:'µmol/L'}) - expected) < 1e-8);
  }
  const example = {age:18,sex:'female',creatinine:0.7,unit:'mg/dL'};
  assert.ok(estimatedGfr(example) > 0);
  for (const invalid of [{age:17},{age:18.5},{sex:''},{creatinine:0},{creatinine:Infinity},{unit:'mmol/L'}]) {
    assert.equal(estimatedGfr({...example,...invalid}),null);
  }
});

test('SpO₂/FiO₂ uses percentage FiO₂ and accepts saturation through 97%', () => {
  assert.equal(saturationToFio2Ratio(92, 40), 230);
  assert.equal(saturationToFio2Ratio(97, 50), 194);
  assert.equal(saturationToFio2Ratio(94, 100), 94);
  assert.ok(Math.abs(saturationToFio2Ratio(92.5, 37) - 250) < 1e-10);
  assert.ok(Math.abs(saturationToFio2Ratio(94, 21) - 447.619047619) < 1e-9);
  for (const args of [[97.1, 40], [100, 40], [0, 40], [NaN, 40], [92, 20], [92, 101], [92, 0.4]]) {
    assert.equal(saturationToFio2Ratio(...args), null);
  }
});

test('ICU calculators handle percentage conversion and invalid values', () => {
  assert.equal(meanArterialPressure(120, 60), 80);
  assert.equal(meanArterialPressure(60, 120), null);
  assert.equal(meanArterialPressure(120, 0), null);
  assert.equal(meanArterialPressure(NaN, 60), null);
  assert.equal(oxygenationRatio(80, 40), 200);
  assert.equal(oxygenationRatio(90, 100), 90);
  assert.equal(oxygenationRatio(80, 0.4), null);
  assert.equal(oxygenationRatio(80, 101), null);
  assert.equal(oxygenationRatio(0, 40), null);
});

test('converts both directions for all Swift presets and accepts decimal comma', () => {
  for (const agent of agents) {
    for (const [mg,volume] of agent.mixes) {
      const base = {weight:70,mg,volume};
      const direct = calculate({...base,input:decimal('0,1'),direction:'dose'});
      assert.equal(direct.concentration,mg * 1000 / volume);
      assert.ok(Math.abs(direct.rate - 420 / direct.concentration) < 1e-10);
      assert.ok(Math.abs(calculate({...base,input:direct.rate,direction:'rate'}).dose - 0.1) < 1e-10);
      const max = sliderLimit(agent,70,direct.concentration);
      assert.ok(Math.abs(sliderProgress(sliderDose(0.72,max,70,direct.concentration),max,70,direct.concentration) - 0.72) < 1e-10);
    }
  }
  assert.equal(calculate({weight:70,mg:8,volume:0,input:1}),null);
  assert.ok(Number.isNaN(decimal('1,000.01')));
});

test('menu parser ignores breakfast, footers and one-day teaser blocks', () => {
  const html = '<h5>Personel Yemek Menüsü</h5><h5>Öğle Yemeği</h5>' +
    '<small>2.11.2026</small><small>Pazartesi</small><p>Çorba (1)</p>' +
    '<small>3.11.2026</small><small>Salı</small><p>Pilav</p><!-- #endregion Personel -->' +
    '<h5>Kahvaltı Menüsü</h5><small>3.11.2026</small><p>Peynir</p>';
  const result = parseUniversity(html);
  assert.equal(result.camlik,null);
  assert.deepEqual(result.personel.days.map((day) => day.lunch),[['Çorba'],['Pilav']]);
  assert.throws(() => parseUniversity('<p>Menü bulunamadı</p>'));
});

test('automatic refresh is deduplicated and stale content survives failure and offline access', async () => {
  let calls = 0;
  const data = new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key) => data.get(key) ?? null,setItem:(key,value) => data.set(key,value)}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true}});
  globalThis.fetch = async () => ++calls === 1 ? Response.json({valid:true}) : new Response('',{status:503});
  const load = (force) => refresh('test','https://example.test',(value) => value.valid,force);
  assert.deepEqual(await Promise.all([load(false),load(false)]),['updated','updated']);
  assert.equal(await load(false),'skipped');
  assert.equal(await load(true),'failed');
  assert.equal(await load(false),'skipped');
  navigator.onLine = false;
  assert.equal(await load(true),'offline');
  assert.deepEqual(cached('test').data,{valid:true});
  assert.equal(calls,2);
});

test('guide validation accepts each configured ID and rejects a different topic', () => {
  const guide = {
    schemaVersion:1, title:'Örnek konu', specialty:'Örnek branş',
    lastUpdated:'2026-11-16', sources:[], updates:[{id:'sample',title:'Örnek güncelleme'}]
  };
  for (const [id,remoteId] of [
    ['aki','acute_kidney_injury'], ['ckd','chronic_kidney_disease'],
    ['portal_hypertension','portal_hypertension'], ['mash','mash'], ['sepsis','sepsis']
  ]) {
    const topic = topics.find((candidate) => candidate.id === id);
    assert.ok(validGuide(topic,{...guide,id}));
    assert.ok(validGuide(topic,{...guide,id:remoteId}));
    const differentId = id === 'sepsis' ? 'acute_kidney_injury' : 'sepsis';
    assert.equal(validGuide(topic,{...guide,id:differentId}),false);
    assert.equal(validGuide(topic,{...guide,id,updates:[null]}),false);
  }
});

test('a mismatched guide cannot replace a valid cache or take precedence over the snapshot', async (t) => {
  const topic = topics.find((candidate) => candidate.id === 'aki');
  const correct = {
    schemaVersion:1, id:'acute_kidney_injury', title:'Örnek konu',
    specialty:'Örnek branş', lastUpdated:'2026-11-16', sources:[], updates:[]
  };
  const wrong = {...correct, id:'sepsis'};
  const wrongEntry = {data:wrong, fetchedAt:1};
  assert.deepEqual(selectGuideEntry(topic,wrongEntry,correct),{data:correct});
  assert.equal(selectGuideEntry(topic,wrongEntry,wrong),null);

  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis,'navigator');
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true}});
  t.after(() => Object.defineProperty(globalThis,'navigator',previousNavigator));
  const load = () => refresh('guide.aki',topic.url,(value) => validGuide(topic,value),true);
  const upstream = t.mock.method(globalThis,'fetch',async () => Response.json(correct));
  assert.equal(await load(),'updated');
  const validEntry = cached('guide.aki');
  upstream.mock.mockImplementation(async () => Response.json(wrong));
  assert.equal(await load(),'failed');
  assert.deepEqual(cached('guide.aki'),validEntry);
  assert.deepEqual(selectGuideEntry(topic,cached('guide.aki'),wrong),validEntry);
});

test('24-hour urinary excretion converts concentration and uses total collected volume', () => {
  assert.equal(urineExcretion24h(32, 'mg/dL', 1500), 480);
  assert.equal(urineExcretion24h(320, 'mg/L', 1500), 480);
  assert.equal(urineExcretion24h(0.32, 'g/L', 1500), 480);
  assert.equal(urineExcretion24h(0, 'mg/L', 1500), 0);
  for (const args of [[30, 'mg/g', 1500], [30, 'mg/dL', 0], [-1, 'mg/L', 1500], [30, 'mg/L', NaN]]) {
    assert.equal(urineExcretion24h(...args), null);
  }
});
