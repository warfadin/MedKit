import { topics, hospitalURL, universityURL } from './config.js';
import { cached, read, refresh, write } from './cache.js';
import { selectGuideEntry, validGuide } from './guide-content.js';
import { agents, calculate, decimal, sliderDose, sliderLimit, sliderProgress } from './calculator.js';
import { albuminCorrectedAnionGap, anionGap, indexedUrineOutput, meanArterialPressure, oxygenationRatio, saturationToFio2Ratio, winterCompensation } from './icu.js';
import { calciumCreatinineClearanceRatio, estimatedGfr, fractionalExcretionSodium, fractionalExcretionUrea, nonIndexedEgfr, phosphateHandling, serumOsmolality, urineAlbuminCreatinineRatio, urineExcretion24h } from './renal.js';
import { hyponatremiaView } from './hyponatremia-view.js';
import { watchAppUpdates } from './updates.js';

const $ = (id) => document.getElementById(id);
const main = $('main');
const labels = {
  araclar: ['Araçlar', 'Araçlar', 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],
  hesaplayici: ['Vazoaktif Ajan Hesaplayıcı', 'Hesaplayıcı', 'M5 3h14v18H5z M8 7h8 M8 11h2 M14 11h2 M8 15h2 M14 15h2 M8 18h2 M14 18h2'],
  kilavuzlar: ['Kılavuz Güncellemeleri', 'Kılavuzlar', 'M12 7c-3-3-6-3-10-3v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 3z M12 7v14'],
  menuler: ['Yemek Menüleri', 'Menüler', 'M4 3v6a3 3 0 0 0 6 0V3 M7 3v18 M19 21V3c-3 0-5 4-5 9h5']
};
const desc = {
  hesaplayici: 'Doz, infüzyon hızı ve karışım konsantrasyonu',
  kilavuzlar: 'Klinik değişiklikler, karşılaştırmalar ve kaynaklar',
  menuler: 'BUÜ Hastane, Çamlık ve Personel menüleri'
};
const clinicalTools = {
  hiponatremi: {
    title: 'Hiponatremi ve SIADH', description: 'Serum ve idrar bulguları, volüm durumu ve dışlama kriterleri',
    path: 'M12 3C8 9 5 12 5 16a7 7 0 0 0 14 0c0-4-3-7-7-13z',
    render: () => hyponatremiaView(main)
  },
  'yogun-bakim': {
    title: 'Yoğun Bakım Araçları', description: 'Ortalama arter basıncı, PaO₂/FiO₂, SpO₂/FiO₂, anyon açığı, Winter formülü ve idrar çıkışı',
    sections: {
      map:['MAP','map-title','Ortalama Arter Basıncı (MAP)'],
      pf:['PaO₂/FiO₂','pf-title','PaO₂/FiO₂ Oranı','p/f p-f pf oksijen oksijenlenme'],
      sf:['SpO₂/FiO₂','sf-title','SpO₂/FiO₂ Oranı','s/f s-f sf spo2 satürasyon pulse oksimetre ards hipoksemi'],
      'anyon-acigi':['Anyon açığı','anion-gap-title','Anyon Açığı','anion gap anyon gap bikarbonat asit baz albumin duzeltilmis'],
      winter:['Winter formülü','winter-title','Winter Formülü','paco2 metabolik asidoz solunumsal kompansasyon kan gazı'],
      'idrar-cikisi':['İdrar çıkışı','urine-output-title','Saatlik İdrar Çıkışı','oligüri diürez aki abh akut böbrek hasarı urine output']
    },
    path: 'M2 12h5l3-7 4 14 3-7h5', render: intensiveCare
  },
  nefroloji: {
    title: 'Nefroloji Araçları', description: 'eGFR, FENa, FEüre, uACR, serum osmolalitesi ve kalsiyum/kreatinin klirens oranı',
    sections: {
      egfr:['eGFR','egfr-title','Tahmini Glomerüler Filtrasyon Hızı (eGFR)','ckd-epi gfr'],
      absoluteGfr:['İndekssiz eGFR','absolute-gfr-title','İndekssiz eGFR','mutlak gfr bsa vücut yüzey alanı vya mosteller'],
      uacr:['uACR','uacr-title','İdrar Albümin/Kreatinin Oranı (uACR)','acr albuminuri mikroalbumin'],
      '24-saat-idrar':['24 saatlik idrar','urine-24h-title','24 Saatlik İdrarda Albümin ve Protein','proteinüri albuminuri mg/gün mg/24 saat aer idrar proteini'],
      fena:['FENa','fena-title','Fraksiyonel Sodyum Atılımı (FENa)','fe na'],
      feure:['FEüre','feure-title','Fraksiyonel Üre Atılımı (FEüre)','fe urea fe ure feurea akut böbrek hasarı'],
      osmolalite:['Osmolalite ve tonisite','osm-title','Serum Osmolalitesi ve Tonisite','osmolarite efektif osmolalite'],
      cccr:['CCCR','cccr-title','Kalsiyum/Kreatinin Klirens Oranı (CCCR)','ca cr klirens feCa fhh phpt hiperkalsemi hiperparatiroidi'],
      fosfat:['Fosfat atılımı','phosphate-title','Renal Fosfat Atılımı','fosfor hipofosfatemi tmp/gfr tmpgfr trp fep fepo4']
    },
    path: 'M9 4C5 2 3 6 3 10s2 7 5 7c2 0 3-2 3-4V9c0-2-1-4-2-5z M15 4c4-2 6 2 6 6s-2 7-5 7c-2 0-3-2-3-4V9c0-2 1-4 2-5z M9 14v6 M15 14v6',
    render: nephrology
  }
};
const importance = {
  practiceChanging:'Pratiği değiştirebilir', high:'Çok önemli', important:'Çok önemli',
  moderate:'Nispeten önemli', minor:'Küçük değişiklik', low:'Düşük öncelik', editorial:'Editoryal'
};
const changeType = {
  newRecommendation:'Yeni öneri', removedRecommendation:'Kaldırılan öneri', modifiedThreshold:'Değişen eşik',
  expandedIndication:'Genişleyen endikasyon', narrowedIndication:'Daralan endikasyon', changedDrugOrDose:'İlaç veya doz değişikliği',
  changedTerminology:'Terminoloji değişikliği', changedEvidenceLevel:'Kanıt düzeyi değişikliği',
  noMajorChange:'Büyük değişiklik yok', practicePoint:'Pratik nokta'
};
const icon = (path) => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>';
const arrow = icon('M4 12h15 M13 6l6 6-6 6');
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const link = (value) => {
  try { const url = new URL(value); return url.protocol === 'https:' ? esc(url.href) : ''; } catch { return ''; }
};
const title = (name, description = '') => '<header class="page-head"><h1>' + esc(name) + '</h1>' + (description ? '<p>' + esc(description) + '</p>' : '') + '</header>';
const button = (label, id, pressed) => '<button type="button" id="' + id + '"' + (pressed === undefined ? '' : ' aria-pressed="' + pressed + '"') + '>' + esc(label) + '</button>';
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const date = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Istanbul'}).format(new Date());
const prettyDay = (value) => date(value) ? new Intl.DateTimeFormat('tr-TR', {dateStyle:'long', timeZone:'UTC'}).format(new Date(value)) : '';
const time = (value) => new Intl.DateTimeFormat('tr-TR', {dateStyle:'short',timeStyle:'short',timeZone:'Europe/Istanbul'}).format(value);
const number = new Intl.NumberFormat('tr-TR', {maximumSignificantDigits: 7});
const showNumber = (value) => value > 0 && value < 0.000001 ? value.toExponential(4).replace('.', ',') : number.format(value);
let route = '';
let detail = '';
let screen = 0;
let guideTab = 'recent';
let menu = 'hospital';
let mealDate = '';
const expanded = new Set();
let toastTimer;
let seed = {};
let toolQuery = '';
let guideQuery = '';
const recommendationQueries = new Map();
const normalizeSearch = (value) => value.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i')
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
const seedReady = fetch('./snapshot.json').then((r) => r.ok ? r.json() : {}).then((data) => { seed = data; }).catch(() => {});
const available = (key) => cached(key) ?? (seed[key] ? {data:seed[key]} : null);

function notify(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4500);
}

function updateConnection() {
  document.body.toggleAttribute('data-offline', !navigator.onLine);
  $('connection').textContent = navigator.onLine ? 'Çevrimiçi' : 'Çevrimdışı';
  $('offline-ready').textContent = navigator.onLine ? offlineReady ? 'Çevrimdışı kullanıma hazır' : '' : 'Çevrimdışı · kayıtlı içerik';
}
let offlineReady = false;
if ('serviceWorker' in navigator) {
  watchAppUpdates(navigator.serviceWorker, () => {
    $('app-update').hidden = false;
  });
  $('app-reload').onclick = () => location.reload();
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    offlineReady = true;
    updateConnection();
  }).catch(() => {});
}
$('theme').value = read('theme') ?? 'system';
function updateTheme() { document.documentElement.dataset.theme = $('theme').value; }
updateTheme();
$('theme').onchange = () => { write('theme', $('theme').value); updateTheme(); };
$('share').onclick = async () => {
  try {
    if (navigator.share) await navigator.share({title:'MedKit+', url:location.href});
    else if (navigator.clipboard) { await navigator.clipboard.writeText(location.href); notify('Bağlantı kopyalandı.'); }
    else window.prompt('Bağlantıyı kopyala', location.href);
  } catch (error) {
    if (error.name !== 'AbortError') window.prompt('Bağlantıyı kopyala', location.href);
  }
};
$('nav').innerHTML = Object.entries(labels).map(([id, [,name,path]]) =>
  '<a href="#' + id + '">' + icon(path) + '<span>' + name + '</span></a>').join('');
document.querySelector('.skip').onclick = (event) => { event.preventDefault(); main.focus(); };
for (const event of ['online','offline']) window.addEventListener(event, () => {
  updateConnection();
  if (route === 'kilavuzlar' || route === 'menuler') draw();
});

function home() {
  const keywords = {
    hesaplayici: 'infüzyon infuzyon vazopressör noradrenalin adrenalin dopamin dobutamin',
    kilavuzlar: 'guideline rehber referans',
    menuler: 'yemek hastane çamlık personel',
    'araclar/hiponatremi': 'siad siadh uygunsuz adh sodyum duzeltilmis sodyum hiperglisemi glukoz hillier seri sodyum takibi sodyum degisimi',
    'araclar/yogun-bakim': 'map ortalama arter basıncı oksijen pao2 fio2',
    'araclar/nefroloji': 'böbrek kreatinin egfr albümin protein idrar osmolalite tonisite fena fraksiyonel sodyum atılımı'
  };
  const tiles = [
    ...Object.entries(desc).map(([id, description]) => [id, labels[id][0], description, labels[id][2]]),
    ...Object.entries(clinicalTools).map(([id, tool]) => ['araclar/' + id, tool.title, tool.description, tool.path])
  ];
  const sections = Object.entries(clinicalTools).flatMap(([id, tool]) =>
    Object.entries(tool.sections ?? {}).map(([section, [, , name, aliases = '']]) => ({
      id: 'araclar/' + id + '/' + section,
      parent: 'araclar/' + id,
      name,
      aliases,
      group: tool.title,
      path: tool.path
    }))
  );
  const tile = (id, name, description, path) =>
    '<a class="tile" data-tool="' + id + '" href="#' + id + '"><span class="tile-icon">' + icon(path) +
    '</span><div><h2>' + esc(name) + '</h2><p>' + esc(description) + '</p></div><span class="arrow">' + arrow + '</span></a>';
  main.innerHTML = '<section class="hero"><h1>Klinik Araçlar</h1><p>Dahiliye ve yoğun bakım için hesaplayıcılar, kılavuz karşılaştırmaları ve BUÜ yemek menüleri.</p></section>' +
    '<h2 class="section-title">Araçlar</h2><label class="field tool-search">Araç ara' +
    '<input id="tool-search" type="search" autocomplete="off" placeholder="Ör. FENa, SIADH, MAP" value="' + esc(toolQuery) + '"></label>' +
    '<p id="tool-count" class="status" role="status"></p><div class="tiles">' +
    sections.map(({id, name, group, path}) => tile(id, name, group, path)).join('') +
    tiles.map(([id, name, description, path]) => tile(id, name, description, path)).join('') + '</div>';
  const links = new Map([...main.querySelectorAll('[data-tool]')].map(link => [link.dataset.tool, link]));
  const show = (id, visible) => { links.get(id).hidden = !visible; };
  function filterTools() {
    toolQuery = $('tool-search').value;
    const words = normalizeSearch(toolQuery).trim().split(/\s+/).filter(Boolean);
    const matches = (value) => {
      const searchable = normalizeSearch(value);
      return words.every(word => searchable.includes(word));
    };
    let count = 0;
    const matchedGroups = new Set();
    for (const {id, parent, name, group, aliases} of sections) {
      const visible = words.length > 0 && matches([name, group, aliases].join(' '));
      show(id, visible);
      if (visible) {
        matchedGroups.add(parent);
        count++;
      }
    }
    for (const [id, name, description] of tiles) {
      const visible = !matchedGroups.has(id) && matches([name, description, keywords[id]].join(' '));
      show(id, visible);
      if (visible) count++;
    }
    $('tool-count').textContent = count ? count + ' araç' : 'Eşleşen araç yok. Farklı bir sözcük deneyin.';
  }
  $('tool-search').oninput = filterTools;
  filterTools();
}

function nephrology() {
  main.innerHTML = '<p><a href="#araclar">← Araçlar</a></p>' + title(clinicalTools.nefroloji.title) + `
    <div class="grid">
    <section class="card stack" aria-labelledby="egfr-title">
      <h2 id="egfr-title">Tahmini Glomerüler Filtrasyon Hızı (eGFR)</h2>
      <p>CKD-EPI 2021 kreatinin denklemi · 18 yaş ve üzeri</p>
      <div class="fields">
        <label class="field">Yaş (yıl)<input id="egfr-age" inputmode="numeric" autocomplete="off"></label>
        <label class="field">Cinsiyet<select id="egfr-sex">
          <option value="">Seçin</option><option value="female">Kadın</option><option value="male">Erkek</option>
        </select></label>
        <label class="field">Kreatinin birimi<select id="egfr-unit">
          <option value="mg/dL">mg/dL</option><option value="µmol/L">µmol/L</option>
        </select></label>
        <label class="field">Serum kreatinin<input id="egfr-creatinine" inputmode="decimal" autocomplete="off"></label>
      </div>
      <div class="result"><span>eGFR</span><strong id="egfr-value" aria-live="polite">—</strong></div>
      <p class="status" id="egfr-message" role="status"></p>
      <div><button type="button" id="egfr-transfer" disabled>Sonucu indekssiz eGFR hesabına aktar</button></div>
      <p class="note">Kreatinin hızla değişiyorsa bu tahmin güvenilir değildir. Kronik böbrek hastalığı tanısında sonucu süre ve diğer böbrek hasarı göstergeleriyle birlikte değerlendirin.</p>
      <p class="status"><a href="https://pubmed.ncbi.nlm.nih.gov/34554658/" target="_blank" rel="noopener noreferrer">Inker ve ark. · 2021</a> ·
        <a href="https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/glomerular-filtration-rate-equations/adults" target="_blank" rel="noopener noreferrer">NIDDK · Denklem ve birimler</a> ·
        <a href="https://kdigo.org/guidelines/ckd-evaluation-and-management/" target="_blank" rel="noopener noreferrer">KDIGO · 2024 KBH kılavuzu</a></p>
    </section>
    <section class="card stack" aria-labelledby="absolute-gfr-title">
      <h2 id="absolute-gfr-title">İndekssiz eGFR</h2>
      <p>Yetişkinlerde raporlanan veya yukarıdaki CKD-EPI kartından aktarılan eGFR’yi mL/dk cinsine çevirin.</p>
      <div class="fields">
        <label class="field">Raporlanan eGFR (mL/dk/1,73 m²)<input id="absolute-gfr-indexed" inputmode="decimal" autocomplete="off"></label>
        <label class="field">Boy (cm)<input id="absolute-gfr-height" inputmode="decimal" autocomplete="off"></label>
        <label class="field">Ağırlık (kg)<input id="absolute-gfr-weight" inputmode="decimal" autocomplete="off"></label>
      </div>
      <div class="result" aria-live="polite">
        <span>Vücut yüzey alanı (VYA)</span><strong id="absolute-gfr-bsa">—</strong>
        <span>İndekssiz eGFR</span><strong id="absolute-gfr-value">—</strong>
      </div>
      <p class="status" id="absolute-gfr-message" role="status"></p>
      <p>VYA = √(boy × ağırlık ÷ 3600). İndekssiz eGFR = raporlanan eGFR × VYA ÷ 1,73.</p>
      <p class="note">KBH evrelemesinde 1,73 m²’ye indeksli eGFR kullanılır. İlaç dozunu değerlendirirken ürün bilgisinde belirtilen böbrek fonksiyonu ölçütünü esas alın. Kreatinin hızla değiştiğinde eGFR güvenilir olmayabilir.</p>
      <p class="status"><a href="https://pubmed.ncbi.nlm.nih.gov/3657876/" target="_blank" rel="noopener noreferrer">Mosteller · 1987</a> ·
        <a href="https://kdigo.org/guidelines/ckd-evaluation-and-management/" target="_blank" rel="noopener noreferrer">KDIGO · 2024, 4.2.4</a> ·
        <a href="https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/ckd-drug-dosing-providers" target="_blank" rel="noopener noreferrer">NIDDK · 2024</a></p>
    </section>
    <section class="card stack" aria-labelledby="uacr-title">
      <h2 id="uacr-title">İdrar Albümin/Kreatinin Oranı (uACR)</h2>
      <p>İki değeri aynı spot idrar örneğinden girin.</p>
      <div class="fields">
        <label class="field">Albümin birimi<select id="uacr-albumin-unit">
          <option value="mg/L">mg/L</option><option value="mg/dL">mg/dL</option>
        </select></label>
        <label class="field">İdrar albümini<input id="uacr-albumin" inputmode="decimal" autocomplete="off"></label>
        <label class="field">Kreatinin birimi<select id="uacr-creatinine-unit">
          <option value="mg/dL">mg/dL</option><option value="g/L">g/L</option>
        </select></label>
        <label class="field">İdrar kreatinini<input id="uacr-creatinine" inputmode="decimal" autocomplete="off"></label>
      </div>
      <div class="result" aria-live="polite"><span>uACR</span><strong id="uacr-value">—</strong><span id="uacr-category"></span></div>
      <p class="status" id="uacr-message" role="status"></p>
      <p class="note">İlk sabah idrarı tercih edilir. Tek bir yüksek sonuçla kroniklik varsaymayın.</p>
      <p class="status"><a href="https://www.niddk.nih.gov/health-information/professionals/advanced-search/quick-reference-uacr-gfr" target="_blank" rel="noopener noreferrer">NIDDK · Hesaplama</a> ·
        <a href="https://kdigo.org/guidelines/ckd-evaluation-and-management/" target="_blank" rel="noopener noreferrer">KDIGO · 2024 albüminüri kategorileri</a></p>
    </section>
    <section class="card stack" aria-labelledby="urine-24h-title">
      <h2 id="urine-24h-title">24 Saatlik İdrarda Albümin ve Protein</h2>
      <p>Tam 24 saatlik koleksiyonun toplam hacmini ve aynı koleksiyondan ölçülen konsantrasyonu girin.</p>
      <div class="fields">
        <label class="field">Ölçülen madde<select id="urine-24h-analyte">
          <option value="albumin">Albümin</option><option value="protein">Total protein</option>
        </select></label>
        <label class="field">Konsantrasyon birimi<select id="urine-24h-unit">
          <option value="mg/L">mg/L</option><option value="mg/dL">mg/dL</option><option value="g/L">g/L</option>
        </select></label>
        <label class="field">İdrar konsantrasyonu<input id="urine-24h-concentration" inputmode="decimal" autocomplete="off"></label>
        <label class="field">24 saatlik toplam hacim (mL)<input id="urine-24h-volume" inputmode="decimal" autocomplete="off"></label>
      </div>
      <div class="result" aria-live="polite"><span id="urine-24h-label">24 saatlik albümin atılımı</span><strong id="urine-24h-value">—</strong></div>
      <p class="status" id="urine-24h-message" role="status"></p>
      <p>Atılım (mg/24 saat) = konsantrasyon (mg/L) × toplam hacim (L).</p>
      <p class="note">Spot uACR mg/g cinsinden bir orandır. Bu hesap, tam 24 saatte toplanan idrardaki miktarı mg/24 saat cinsinden verir. Eksik toplama sonucu etkiler.</p>
      <p class="status"><a href="https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf#page=77" target="_blank" rel="noopener noreferrer">KDIGO · 2024 KBH kılavuzu · Bölüm 1.3</a></p>
    </section>
    <section class="card stack" aria-labelledby="fena-title">
      <h2 id="fena-title">Fraksiyonel Sodyum Atılımı (FENa)</h2>
      <p>Serum ve spot idrar değerlerini aynı zamanda alınan örneklerden girin. Her kreatinin değerinin birimini ayrı seçin.</p>
      <div class="fields">
        <label class="field">Serum sodyumu (mmol/L)<input id="fena-plasma-sodium" inputmode="decimal" autocomplete="off"></label>
        <label class="field">İdrar sodyumu (mmol/L)<input id="fena-urine-sodium" inputmode="decimal" autocomplete="off"></label>
        <label class="field">Serum kreatinin birimi<select id="fena-plasma-unit"><option value="mg/dL">mg/dL</option><option value="µmol/L">µmol/L</option></select></label>
        <label class="field">Serum kreatinini<input id="fena-plasma-creatinine" inputmode="decimal" autocomplete="off"></label>
        <label class="field">İdrar kreatinin birimi<select id="fena-urine-unit"><option value="mg/dL">mg/dL</option><option value="µmol/L">µmol/L</option></select></label>
        <label class="field">İdrar kreatinini<input id="fena-urine-creatinine" inputmode="decimal" autocomplete="off"></label>
      </div>
      <div class="result"><span>FENa</span><strong id="fena-value" aria-live="polite">—</strong></div>
      <p class="status" id="fena-message" role="status"></p>
      <p>FENa (%) = (idrar Na × serum kreatinini) ÷ (serum Na × idrar kreatinini) × 100. Kreatininler hesaplama sırasında aynı birime çevrilir.</p>
      <p class="note">FENa tek başına akut böbrek hasarının nedenini belirlemez. Diüretik kullanımı, kronik böbrek hastalığı ve sepsis yorumu etkileyebilir; düşük bir sonuç intrensek böbrek hasarını dışlamaz.</p>
      <p class="status"><a href="https://kdigo.org/wp-content/uploads/2016/10/KDIGO-AKI-Suppl-Appendices-A-F_March2012.pdf#page=67" target="_blank" rel="noopener noreferrer">KDIGO AKI · 2012 ekleri, s. 67–68</a></p>
    </section>
    <section class="card stack" aria-labelledby="feure-title">
      <h2 id="feure-title">Fraksiyonel Üre Atılımı (FEüre)</h2>
      <p>Eşzamanlı serum ve spot idrar örneklerinin konsantrasyonlarını mg/dL cinsinden girin. Üre alanlarında total üre konsantrasyonunu kullanın.</p>
      <div class="fields">
        <label class="field">Serum üresi (mg/dL)<input id="feure-serum-urea" inputmode="decimal" autocomplete="off"></label>
        <label class="field">İdrar üresi (mg/dL)<input id="feure-urine-urea" inputmode="decimal" autocomplete="off"></label>
        <label class="field">Serum kreatinini (mg/dL)<input id="feure-serum-creatinine" inputmode="decimal" autocomplete="off"></label>
        <label class="field">İdrar kreatinini (mg/dL)<input id="feure-urine-creatinine" inputmode="decimal" autocomplete="off"></label>
      </div>
      <div class="result"><span>FEüre</span><strong id="feure-value" aria-live="polite">—</strong></div>
      <p class="status" id="feure-message" role="status"></p>
      <p>FEüre (%) = (idrar üresi × serum kreatinini) ÷ (serum üresi × idrar kreatinini) × 100.</p>
      <p class="note">Akut böbrek hasarında FEüre’yi klinik değerlendirme ve diğer bulgularla birlikte yorumlayın. Tanısal performansı hasta grubuna göre değişir.</p>
      <p class="status"><a href="https://academic.oup.com/jalm/article/6/5/1316/6272705" target="_blank" rel="noopener noreferrer">AACC · Akut böbrek hasarında laboratuvar değerlendirmesi, 2021</a></p>
    </section>
    <section class="card stack" aria-labelledby="osm-title">
      <h2 id="osm-title">Serum Osmolalitesi ve Tonisite</h2>
      <div class="fields">
        <label class="field">Ölçülen serum sodyumu (mmol/L)<input id="osm-sodium" inputmode="decimal" autocomplete="off"></label>
        <label class="field">Glukoz birimi<select id="osm-glucose-unit">
          <option value="mg/dL">mg/dL</option><option value="mmol/L">mmol/L</option>
        </select></label>
        <label class="field">Glukoz<input id="osm-glucose" inputmode="decimal" autocomplete="off"></label>
        <label class="field">Üre veya BUN birimi<select id="osm-urea-unit">
          <option value="urea-mg">Üre (mg/dL)</option><option value="urea-mmol">Üre (mmol/L)</option><option value="bun-mg">BUN (mg/dL)</option>
        </select></label>
        <label class="field">Üre veya BUN (isteğe bağlı)<input id="osm-urea" inputmode="decimal" autocomplete="off"></label>
      </div>
      <div class="result" aria-live="polite">
        <span>Efektif osmolalite (tonisite)</span><strong id="osm-tonicity">—</strong>
        <span>Hesaplanan toplam osmolalite</span><strong id="osm-total">—</strong>
      </div>
      <p class="status" id="osm-message" role="status"></p>
      <p>Tonisite = 2 × Na + glukoz. Toplam osmolalite için üre eklenir. Formülde tüm girdiler mmol/L cinsindendir.</p>
      <p class="status"><a href="https://doi.org/10.2337/dci24-0032" target="_blank" rel="noopener noreferrer">ADA/EASD ve ark. · 2024 konsensüsü</a></p>
    </section>
    <section class="card stack" aria-labelledby="cccr-title">
      <h2 id="cccr-title">Kalsiyum/Kreatinin Klirens Oranı (CCCR)</h2>
      <p>PTH’ye bağlı hiperkalsemide ayırıcı tanıyı destekler. Aynı dönemde alınan serum ve 24 saatlik idrar örneğinin mg/dL cinsinden konsantrasyonlarını girin. İdrar raporunda mg/24 saat yerine mg/dL sütununu kullanın.</p>
      <div class="fields">
        <label class="field">Serum total kalsiyumu (mg/dL)<input id="cccr-serum-calcium" inputmode="decimal" autocomplete="off"></label>
        <label class="field">Serum kreatinini (mg/dL)<input id="cccr-serum-creatinine" inputmode="decimal" autocomplete="off"></label>
        <label class="field">24 saatlik idrar kalsiyumu (mg/dL)<input id="cccr-urine-calcium" inputmode="decimal" autocomplete="off"></label>
        <label class="field">24 saatlik idrar kreatinini (mg/dL)<input id="cccr-urine-creatinine" inputmode="decimal" autocomplete="off"></label>
      </div>
      <div class="result"><span>CCCR (birimsiz oran)</span><strong id="cccr-value" aria-live="polite">—</strong></div>
      <p class="status" id="cccr-message" role="status"></p>
      <p>CCCR = (idrar kalsiyumu × serum kreatinini) ÷ (serum kalsiyumu × idrar kreatinini).</p>
      <p class="note">0,01’in altındaki sonuçlarda ailesel hipokalsiürik hiperkalsemi (FHH) düşünülür. Primer hiperparatiroidiyle örtüşme vardır. Böbrek işlev bozukluğu, D vitamini yetersizliği, gebelik ve tiyazid kullanımı yorumu sınırlar.</p>
      <p class="status"><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8789028/" target="_blank" rel="noopener noreferrer">ESE PARAT 2021 konsensüsü · 2022, Soru 1</a> · <a href="https://www.nbt.nhs.uk/sites/default/files/Diagnosis%20of%20primary%20hyperparathyroidism%20and%20familial%20benign%20hypercalcaemia%20FBH.pdf#page=4" target="_blank" rel="noopener noreferrer">Hesaplama · North Bristol NHS, sürüm 5</a></p>
    </section>
    <section class="card stack" aria-labelledby="phosphate-title">
      <h2 id="phosphate-title">Renal Fosfat Atılımı</h2>
      <p>Erişkinlerde açlık kanı ve eşzamanlı ikinci sabah idrarından fosfat ve kreatinin konsantrasyonlarını girin.</p>
      <div class="fields">
        <label class="field">Serum fosfatı (mg/dL)<input id="phosphate-serum" inputmode="decimal" autocomplete="off"></label>
        <label class="field">İdrar fosfatı (mg/dL)<input id="phosphate-urine" inputmode="decimal" autocomplete="off"></label>
        <label class="field">Serum kreatinini (mg/dL)<input id="phosphate-serum-creatinine" inputmode="decimal" autocomplete="off"></label>
        <label class="field">İdrar kreatinini (mg/dL)<input id="phosphate-urine-creatinine" inputmode="decimal" autocomplete="off"></label>
      </div>
      <div class="result" aria-live="polite">
        <span>Fraksiyonel fosfat atılımı</span><strong id="phosphate-excretion">—</strong>
        <span>Tübüler fosfat geri emilimi (TRP)</span><strong id="phosphate-reabsorption">—</strong>
        <span>Hesaplanan TmP/GFR</span><strong id="phosphate-tmpgfr">—</strong>
      </div>
      <p class="status" id="phosphate-message" role="status"></p>
      <p>Fraksiyonel atılım (%) = (idrar fosfatı × serum kreatinini) ÷ (serum fosfatı × idrar kreatinini) × 100. TRP (%) = 100 − fraksiyonel atılım (%).</p>
      <p class="note">Hipofosfatemide sonuçları eşzamanlı serum fosfatı ve yaşa uygun TmP/GFR referans aralığıyla birlikte değerlendirin.</p>
      <p class="status"><a href="https://doi.org/10.1111/joim.13593" target="_blank" rel="noopener noreferrer">Jan de Beur ve ark. · Tümör kaynaklı osteomalazi rehberi, 2023</a></p>
    </section>
    </div>`;

  const age = $('egfr-age');
  const sex = $('egfr-sex');
  const creatinine = $('egfr-creatinine');
  const unit = $('egfr-unit');
  const format = new Intl.NumberFormat('tr-TR', {maximumFractionDigits: 1});
  const inputFormat = new Intl.NumberFormat('tr-TR', {maximumFractionDigits: 1, useGrouping:false});
  const transfer = $('egfr-transfer');
  let transferableValue = '';
  function update() {
    const complete = age.value.trim() !== '' && sex.value !== '' && creatinine.value.trim() !== '';
    const result = complete ? estimatedGfr({
      age: decimal(age.value), sex: sex.value, creatinine: decimal(creatinine.value), unit: unit.value
    }) : null;
    // Transfer the same rounded value displayed in the source card.
    transferableValue = result === null ? '' : inputFormat.format(result);
    transfer.disabled = !(decimal(transferableValue) > 0);
    $('egfr-value').textContent = result === null ? '—' : format.format(result) + ' mL/dk/1,73 m²';
    $('egfr-message').textContent = complete && result === null ? '18 veya üzeri tam yaş ve pozitif kreatinin girin.' : '';
  }
  age.oninput = creatinine.oninput = sex.onchange = update;
  unit.onchange = () => {
    const hadValue = creatinine.value.trim() !== '';
    creatinine.value = '';
    update();
    if (hadValue) $('egfr-message').textContent = 'Kreatinin değerini seçtiğiniz birimle tekrar girin.';
  };
  bindNonIndexedEgfr();
  transfer.onclick = () => {
    const indexedInput = $('absolute-gfr-indexed');
    indexedInput.value = transferableValue;
    indexedInput.dispatchEvent(new Event('input', {bubbles:true}));
    const target = '#araclar/nefroloji/absoluteGfr';
    if (location.hash === target) draw(true);
    else location.hash = target;
    notify('eGFR değeri aktarıldı.');
  };
  bindUrineAlbuminRatio();
  bindUrineExcretion24h();
  bindSerumOsmolality();
  bindFractionalSodium();
  bindFractionalUrea();
  bindCalciumCreatinineClearanceRatio();
  bindPhosphateHandling();
}

function bindUrineExcretion24h() {
  const analyte = $('urine-24h-analyte');
  const unit = $('urine-24h-unit');
  const concentration = $('urine-24h-concentration');
  const volume = $('urine-24h-volume');
  const message = $('urine-24h-message');

  function update() {
    const complete = concentration.value.trim() !== '' && volume.value.trim() !== '';
    const mass = complete ? urineExcretion24h(decimal(concentration.value), unit.value, decimal(volume.value)) : null;
    $('urine-24h-value').textContent = mass === null ? '—' : showNumber(mass) + ' mg/24 saat';
    message.textContent = complete && mass === null ? 'Sıfır veya pozitif konsantrasyon ve pozitif hacim girin.' : '';
  }
  concentration.oninput = volume.oninput = update;
  analyte.onchange = unit.onchange = () => {
    const hadValue = concentration.value.trim() !== '';
    concentration.value = '';
    $('urine-24h-label').textContent = analyte.value === 'protein'
      ? '24 saatlik total protein atılımı' : '24 saatlik albümin atılımı';
    update();
    if (hadValue) message.textContent = 'Konsantrasyonu seçtiğiniz madde ve birimle tekrar girin.';
  };
}

function bindNonIndexedEgfr() {
  const fields = ['indexed', 'height', 'weight'].map(id => $('absolute-gfr-' + id));
  function update() {
    const complete = fields.every(field => field.value.trim() !== '');
    const result = complete ? nonIndexedEgfr(...fields.map(field => decimal(field.value))) : null;
    $('absolute-gfr-bsa').textContent = result ? showNumber(result.bodySurfaceArea) + ' m²' : '—';
    $('absolute-gfr-value').textContent = result ? showNumber(result.estimate) + ' mL/dk' : '—';
    $('absolute-gfr-message').textContent = complete && !result ? 'eGFR, boy ve ağırlık için pozitif sayılar girin.' : '';
  }
  fields.forEach(field => { field.oninput = update; });
}

function bindPhosphateHandling() {
  const fields = ['serum', 'urine', 'serum-creatinine', 'urine-creatinine'].map(id => $('phosphate-' + id));
  function update() {
    const complete = fields.every(field => field.value.trim() !== '');
    const result = complete ? phosphateHandling(...fields.map(field => decimal(field.value))) : null;
    $('phosphate-excretion').textContent = result ? '%' + showNumber(result.excretionPercent) : '—';
    $('phosphate-reabsorption').textContent = result ? '%' + showNumber(result.reabsorptionPercent) : '—';
    $('phosphate-tmpgfr').textContent = result ? showNumber(result.tmpGfr) + ' mg/dL' : '—';
    $('phosphate-message').textContent = complete && !result
      ? 'Girdileri, birimlerini ve örneklerin eşzamanlı alındığını kontrol edin.' : '';
  }
  fields.forEach(field => { field.oninput = update; });
}

function bindFractionalUrea() {
  const fields = ['serum-urea', 'urine-urea', 'serum-creatinine', 'urine-creatinine'].map(id => $('feure-' + id));
  function update() {
    const complete = fields.every(field => field.value.trim() !== '');
    const percent = complete ? fractionalExcretionUrea(...fields.map(field => decimal(field.value))) : null;
    $('feure-value').textContent = percent === null ? '—' : showNumber(percent) + ' %';
    $('feure-message').textContent = complete && percent === null
      ? 'Pozitif serum üresi ve kreatinin değerleriyle sıfır veya pozitif idrar üresi girin.' : '';
  }
  fields.forEach(field => { field.oninput = update; });
}

function bindCalciumCreatinineClearanceRatio() {
  const fields = ['serum-calcium', 'serum-creatinine', 'urine-calcium', 'urine-creatinine'].map(id => $('cccr-' + id));
  function update() {
    const complete = fields.every(field => field.value.trim() !== '');
    const ratio = complete ? calciumCreatinineClearanceRatio(...fields.map(field => decimal(field.value))) : null;
    $('cccr-value').textContent = ratio === null ? '—' : showNumber(ratio);
    $('cccr-message').textContent = complete && ratio === null ? 'Dört alan için de mg/dL cinsinden pozitif bir sayı girin.' : '';
  }
  fields.forEach(field => { field.oninput = update; });
}

function bindFractionalSodium() {
  const fields = ['plasma-sodium', 'urine-sodium', 'plasma-creatinine', 'urine-creatinine'].map(id => $('fena-' + id));
  function update() {
    const complete = fields.every(field => field.value.trim() !== '');
    const result = complete ? fractionalExcretionSodium({
      plasmaSodium: decimal(fields[0].value), urineSodium: decimal(fields[1].value),
      plasmaCreatinine: decimal(fields[2].value), urineCreatinine: decimal(fields[3].value),
      plasmaUnit: $('fena-plasma-unit').value, urineUnit: $('fena-urine-unit').value
    }) : null;
    $('fena-value').textContent = result === null ? '—' : showNumber(result) + ' %';
    $('fena-message').textContent = complete && result === null ? 'Pozitif serum sodyumu ve kreatinin değerleri; sıfır veya pozitif idrar sodyumu girin.' : '';
  }
  for (const field of fields) field.oninput = update;
  for (const [unit, input] of [[$('fena-plasma-unit'), fields[2]], [$('fena-urine-unit'), fields[3]]]) {
    unit.onchange = () => {
      const hadValue = input.value.trim() !== '';
      input.value = '';
      update();
      if (hadValue) $('fena-message').textContent = 'Kreatinin değerini seçtiğiniz birimle tekrar girin.';
    };
  }
}

function bindSerumOsmolality() {
  const sodium = $('osm-sodium');
  const glucose = $('osm-glucose');
  const urea = $('osm-urea');
  const glucoseUnit = $('osm-glucose-unit');
  const ureaUnit = $('osm-urea-unit');
  const format = new Intl.NumberFormat('tr-TR', {maximumFractionDigits: 1});
  const output = (value) => value == null ? '—' : format.format(value) + ' mOsm/kg';

  function update() {
    const complete = sodium.value.trim() !== '' && glucose.value.trim() !== '';
    const hasUrea = urea.value.trim() !== '';
    const values = { sodium: decimal(sodium.value), glucose: decimal(glucose.value), glucoseUnit: glucoseUnit.value };
    const effective = complete ? serumOsmolality(values) : null;
    const total = effective && hasUrea ? serumOsmolality({
      ...values, urea: decimal(urea.value), ureaUnit: ureaUnit.value
    }) : null;
    $('osm-tonicity').textContent = output(effective?.tonicity);
    $('osm-total').textContent = output(total?.total);
    let message = '';
    if (complete && !effective) message = 'Pozitif sodyum ve glukoz değerleri girin.';
    if (effective && hasUrea && !total) message = 'Üre veya BUN için sıfır ya da pozitif bir sayı girin.';
    $('osm-message').textContent = message;
  }
  sodium.oninput = glucose.oninput = urea.oninput = update;
  for (const [unit, input] of [[glucoseUnit, glucose], [ureaUnit, urea]]) {
    unit.onchange = () => {
      const hadValue = input.value.trim() !== '';
      input.value = '';
      update();
      if (hadValue) $('osm-message').textContent = 'Değeri seçtiğiniz birimle tekrar girin.';
    };
  }
}

function bindUrineAlbuminRatio() {
  const albumin = $('uacr-albumin');
  const creatinine = $('uacr-creatinine');
  const albuminUnit = $('uacr-albumin-unit');
  const creatinineUnit = $('uacr-creatinine-unit');
  const categories = {A1:'Normal veya hafif artmış', A2:'Orta derecede artmış', A3:'Belirgin artmış'};
  function update() {
    const complete = albumin.value.trim() !== '' && creatinine.value.trim() !== '';
    const result = complete ? urineAlbuminCreatinineRatio({
      albumin: decimal(albumin.value), albuminUnit: albuminUnit.value,
      creatinine: decimal(creatinine.value), creatinineUnit: creatinineUnit.value
    }) : null;
    $('uacr-value').textContent = result ? showNumber(result.ratio) + ' mg/g' : '—';
    $('uacr-category').textContent = result ? result.category + ' · ' + categories[result.category] : '';
    $('uacr-message').textContent = complete && !result ? 'Sayısal albümin değeri ve pozitif kreatinin değeri girin.' : '';
  }
  albumin.oninput = creatinine.oninput = update;
  for (const [unit, input] of [[albuminUnit, albumin], [creatinineUnit, creatinine]]) {
    unit.onchange = () => {
      const hadValue = input.value.trim() !== '';
      input.value = '';
      update();
      if (hadValue) $('uacr-message').textContent = 'Değeri seçtiğiniz birimle tekrar girin.';
    };
  }
}

function intensiveCare() {
  main.innerHTML = '<p><a href="#araclar">← Araçlar</a></p>' + title('Yoğun Bakım Araçları') + `
    <div class="grid">
      <section class="card stack" aria-labelledby="map-title">
        <h2 id="map-title">Ortalama Arter Basıncı (MAP)</h2>
        <div class="fields">
          <label class="field">Sistolik basınç (mmHg)<input id="systolic" inputmode="decimal" autocomplete="off"></label>
          <label class="field">Diyastolik basınç (mmHg)<input id="diastolic" inputmode="decimal" autocomplete="off"></label>
        </div>
        <div class="result"><span>Tahmini MAP</span><strong id="map-value" aria-live="polite">—</strong></div>
        <p class="status" id="map-message" role="status"></p>
        <p>MAP ≈ diyastolik basınç + (sistolik − diyastolik) ÷ 3.</p>
        <p class="status"><a href="https://www.ncbi.nlm.nih.gov/books/NBK482189/" target="_blank" rel="noopener noreferrer">Kaynak · StatPearls</a></p>
      </section>
      <section class="card stack" aria-labelledby="pf-title">
        <h2 id="pf-title">PaO₂/FiO₂ Oranı</h2>
        <div class="fields">
          <label class="field">Arteriyel PaO₂ (mmHg)<input id="pao2" inputmode="decimal" autocomplete="off"></label>
          <label class="field">FiO₂ (%)<input id="fio2" inputmode="decimal" autocomplete="off" placeholder="Ör. 40"></label>
        </div>
        <div class="result"><span>PaO₂/FiO₂</span><strong id="pf-value" aria-live="polite">—</strong></div>
        <p class="status" id="pf-message" role="status"></p>
        <p>PaO₂ ÷ (FiO₂ % ÷ 100). FiO₂ değerini kan gazı örneğinin alındığı andaki oksijen desteğine göre girin.</p>
        <p class="status"><a href="https://pubmed.ncbi.nlm.nih.gov/23370826/" target="_blank" rel="noopener noreferrer">Kaynak · Villar ve ark.</a></p>
      </section>
      <section class="card stack" aria-labelledby="sf-title">
        <h2 id="sf-title">SpO₂/FiO₂ Oranı</h2>
        <p>Güvenilir oksimetre sinyaliyle ölçülen SpO₂’yi ve aynı andaki FiO₂’yi girin.</p>
        <div class="fields">
          <label class="field">SpO₂ (%)<input id="sf-spo2" inputmode="decimal" autocomplete="off"></label>
          <label class="field">SpO₂ ölçümü sırasındaki FiO₂ (%)<input id="sf-fio2" inputmode="decimal" autocomplete="off" placeholder="Ör. 40"></label>
        </div>
        <div class="result"><span>SpO₂/FiO₂</span><strong id="sf-value" aria-live="polite">—</strong></div>
        <p class="status" id="sf-message" role="status"></p>
        <p>Oran = SpO₂ (%) ÷ (FiO₂ (%) ÷ 100). Küresel ARDS tanımında bu oran SpO₂ %97 veya altındayken kullanılır.</p>
        <p class="note">ARDS değerlendirmesinde oranı diğer tanı ölçütleri ve solunum desteğiyle birlikte yorumlayın. Hesap rakım düzeltmesi içermez. Deniz seviyesinden 1.000 m’nin üzerinde kaynakta belirtilen düzeltmeyi uygulayın.</p>
        <p class="status"><a href="https://doi.org/10.1164/rccm.202303-0558WS" target="_blank" rel="noopener noreferrer">Matthay ve ark. · Küresel ARDS Tanımı, 2024 · Tablo 1</a></p>
      </section>
      <section class="card stack" aria-labelledby="anion-gap-title">
        <h2 id="anion-gap-title">Anyon Açığı</h2>
        <p>Aynı örnekten ölçülen değerleri girin.</p>
        <div class="fields">
          <label class="field">Sodyum (mmol/L)<input id="ag-sodium" inputmode="decimal" autocomplete="off"></label>
          <label class="field">Klorür (mmol/L)<input id="ag-chloride" inputmode="decimal" autocomplete="off"></label>
          <label class="field">Bikarbonat (mmol/L)<input id="ag-bicarbonate" inputmode="decimal" autocomplete="off"></label>
          <label class="field">Albümin (isteğe bağlı)<input id="ag-albumin" inputmode="decimal" autocomplete="off"></label>
          <label class="field">Albümin birimi<select id="ag-albumin-unit">
            <option value="">Birim seçin</option><option value="g/dL">g/dL</option><option value="g/L">g/L</option>
          </select></label>
        </div>
        <div class="result"><span>Düzeltilmemiş anyon açığı</span><strong id="ag-value" aria-live="polite">—</strong></div>
        <p class="status" id="ag-message" role="status"></p>
        <div class="result"><span>Albümine göre düzeltilmiş anyon açığı</span><strong id="ag-corrected" aria-live="polite">—</strong></div>
        <p class="status" id="ag-albumin-message" role="status"></p>
        <p>Na⁺ − (Cl⁻ + HCO₃⁻). Düzeltilmiş sonuç = anyon açığı + 0,25 × (40 − albümin [g/L]). Sonucu laboratuvar referans aralığıyla birlikte değerlendirin.</p>
        <p class="status"><a href="https://doi.org/10.1007/s00125-024-06183-8" target="_blank" rel="noopener noreferrer">ADA/EASD ve diğer dernekler · Hiperglisemik krizler konsensüsü, 2024</a></p>
        <p class="status"><a href="https://www.sfmu.org/upload/consensus/rfe%202019_acidose_metaboliqueSFMUv1-2.pdf#page=6" target="_blank" rel="noopener noreferrer">SRLF/SFMU · Metabolik asidoz, 2019 · Öneri 1.4</a></p>
      </section>
      <section class="card stack" aria-labelledby="winter-title">
        <h2 id="winter-title">Winter Formülü</h2>
        <p>Metabolik asidozda beklenen arteriyel PaCO₂ aralığını hesaplayın. Karşılaştırma için aynı arter kan gazından ölçülen PaCO₂’yi girin.</p>
        <div class="fields">
          <label class="field">Arteriyel HCO₃⁻ (mmol/L)<input id="winter-bicarbonate" inputmode="decimal" autocomplete="off"></label>
          <label class="field">Ölçülen arteriyel PaCO₂ (mmHg, isteğe bağlı)<input id="winter-paco2" inputmode="decimal" autocomplete="off"></label>
        </div>
        <div class="result"><span>Beklenen PaCO₂ aralığı</span><strong id="winter-range" aria-live="polite">—</strong></div>
        <p class="status" id="winter-message" role="status"></p>
        <p>Beklenen PaCO₂ = (1,5 × HCO₃⁻ + 8) ± 2 mmHg. Sonucu arteriyel pH ve klinik bağlamla birlikte değerlendirin.</p>
        <p class="status"><a href="https://www.sfmu.org/upload/consensus/rfe%202019_acidose_metaboliqueSFMUv1-2.pdf#page=4" target="_blank" rel="noopener noreferrer">SRLF/SFMU · Metabolik asidoz, 2019 · Öneri 1.1</a></p>
      </section>
      <section class="card stack" aria-labelledby="urine-output-title">
        <h2 id="urine-output-title">Saatlik İdrar Çıkışı</h2>
        <p>Takip aralığında ölçülen toplam idrar hacmini ve o aralığın süresini girin.</p>
        <div class="fields">
          <label class="field">Toplam idrar hacmi (mL)<input id="urine-output-volume" inputmode="decimal" autocomplete="off"></label>
          <label class="field">Vücut ağırlığı (kg)<input id="urine-output-weight" inputmode="decimal" autocomplete="off"></label>
          <label class="field">Ölçüm süresi (saat)<input id="urine-output-hours" inputmode="decimal" autocomplete="off"></label>
        </div>
        <div class="result"><span>Ortalama idrar çıkışı</span><strong id="urine-output-value" aria-live="polite">—</strong></div>
        <p class="status" id="urine-output-message" role="status"></p>
        <p>Ortalama = toplam idrar hacmi ÷ süre ÷ ağırlık.</p>
        <p class="note">KDIGO 2012’de 6 saat boyunca 0,5 mL/kg/saatin altında idrar çıkışı akut böbrek hasarı ölçütlerinden biridir. Ortalamayı saatlik ölçümler ve serum kreatinin seyriyle birlikte değerlendirin.</p>
        <p class="status"><a href="https://kdigo.org/wp-content/uploads/2019/01/KDIGO-2012-AKI-Guideline-English.pdf#page=11" target="_blank" rel="noopener noreferrer">KDIGO · Akut böbrek hasarı, 2012 · Bölüm 2.1</a></p>
      </section>
    </div>`;

  function bind(inputIds, calculateValue, outputId, messageId, invalidMessage, unit = 'mmHg') {
    const inputs = inputIds.map($);
    function update() {
      const complete = inputs.every(input => input.value.trim() !== '');
      const result = complete ? calculateValue(...inputs.map(input => decimal(input.value))) : null;
      $(outputId).textContent = result === null ? '—' : showNumber(result) + (unit ? ' ' + unit : '');
      $(messageId).textContent = complete && result === null ? invalidMessage : '';
    }
    inputs.forEach(input => { input.oninput = update; });
  }
  bind(['systolic', 'diastolic'], meanArterialPressure, 'map-value', 'map-message',
    'Pozitif basınç değerleri girin. Sistolik basınç diyastolik basınçtan yüksek olmalı.');
  bind(['pao2', 'fio2'], oxygenationRatio, 'pf-value', 'pf-message',
    'Pozitif bir PaO₂ ve yüzde 21 ile 100 arasında bir FiO₂ girin.');
  bind(['sf-spo2', 'sf-fio2'], saturationToFio2Ratio, 'sf-value', 'sf-message',
    'SpO₂ için 0’dan büyük, en fazla %97; FiO₂ için %21–100 arasında bir değer girin.', '');
  bind(['urine-output-volume', 'urine-output-weight', 'urine-output-hours'], indexedUrineOutput,
    'urine-output-value', 'urine-output-message',
    'İdrar hacmi sıfır veya pozitif, ağırlık ve ölçüm süresi pozitif olmalı.', 'mL/kg/saat');
  const electrolytes = ['ag-sodium', 'ag-chloride', 'ag-bicarbonate'].map($);
  const albumin = $('ag-albumin');
  const albuminUnit = $('ag-albumin-unit');
  function updateAnionGap() {
    const complete = electrolytes.every(input => input.value.trim() !== '');
    const gap = complete ? anionGap(...electrolytes.map(input => decimal(input.value))) : null;
    const concentration = decimal(albumin.value);
    const corrected = albuminCorrectedAnionGap(gap, concentration, albuminUnit.value);
    $('ag-value').textContent = gap === null ? '—' : showNumber(gap) + ' mmol/L';
    $('ag-corrected').textContent = corrected === null ? '—' : showNumber(corrected) + ' mmol/L';
    $('ag-message').textContent = complete && gap === null
      ? 'Pozitif sodyum ve klorür ile sıfır veya daha büyük bikarbonat değeri girin.' : '';
    let albuminMessage = '';
    if (albumin.value.trim()) {
      if (!Number.isFinite(concentration) || concentration <= 0) albuminMessage = 'Pozitif bir albümin değeri girin.';
      else if (!albuminUnit.value) albuminMessage = 'Albümin birimini seçin.';
    }
    $('ag-albumin-message').textContent = albuminMessage;
  }
  for (const input of [...electrolytes, albumin]) input.oninput = updateAnionGap;
  let previousAlbuminUnit = albuminUnit.value;
  albuminUnit.onchange = () => {
    const needsReentry = previousAlbuminUnit && albumin.value.trim();
    if (needsReentry) albumin.value = '';
    previousAlbuminUnit = albuminUnit.value;
    updateAnionGap();
    if (needsReentry) $('ag-albumin-message').textContent = 'Albümini seçtiğiniz birimle tekrar girin.';
  };

  const winterBicarbonate = $('winter-bicarbonate');
  const winterPaco2 = $('winter-paco2');
  const comparisons = {
    below: 'Ölçülen PaCO₂ beklenen aralığın altında.',
    above: 'Ölçülen PaCO₂ beklenen aralığın üstünde.',
    within: 'Ölçülen PaCO₂ beklenen aralıkta.'
  };
  function updateWinter() {
    const bicarbonate = decimal(winterBicarbonate.value);
    const range = winterCompensation(bicarbonate);
    $('winter-range').textContent = range ? showNumber(range.low) + '–' + showNumber(range.high) + ' mmHg' : '—';
    let message = '';
    if (winterBicarbonate.value.trim() && !range) message = 'Pozitif bir arteriyel HCO₃⁻ değeri girin.';
    if (range && winterPaco2.value.trim()) {
      const result = winterCompensation(bicarbonate, decimal(winterPaco2.value));
      message = result ? comparisons[result.comparison] : 'Pozitif bir arteriyel PaCO₂ değeri girin.';
    }
    $('winter-message').textContent = message;
  }
  winterBicarbonate.oninput = winterPaco2.oninput = updateWinter;
}

function calculator() {
  main.innerHTML = title(labels.hesaplayici[0], 'İnfüzyon dozu ve pompa hızı arasında dönüşüm yapın.') +
    '<div class="grid"><section class="card stack"><h2>Karışım</h2><div class="fields">' +
    '<label class="field">Ajan<select id="agent">' + agents.map((agent,i) => '<option value="' + i + '">' + agent.name + '</option>').join('') + '</select></label>' +
    '<label class="field">Hasta ağırlığı (kg)<input id="weight" inputmode="decimal" autocomplete="off" placeholder="Ör. 70"></label>' +
    '<label class="field wide">Hazırlama seçeneği<select id="mix"></select></label>' +
    '<label class="field manual" hidden>Etkin madde (mg)<input id="mg" inputmode="decimal" autocomplete="off"></label>' +
    '<label class="field manual" hidden>Son toplam hacim (mL)<input id="volume" inputmode="decimal" autocomplete="off"></label></div>' +
    '<p class="status" id="mix-summary"></p><p class="note">Hazır karışımları, ürünün etkin madde miktarını ve son toplam hacmi kurum protokolüyle doğrulayın.</p></section>' +
    '<section class="card stack"><h2>İnfüzyon dönüşümü</h2><div class="row">' +
    button('Doz → hız','dose-mode',true) + button('Hız → doz','rate-mode',false) + '</div>' +
    '<label class="field"><span id="input-label">Doz (µg/kg/dk)</span><input id="quantity" inputmode="decimal" autocomplete="off"></label>' +
    '<label class="field" id="slider-row" hidden>Doz kaydırıcısı<input id="slider" type="range" min="0" max="1000" step="1" value="0"></label>' +
    '<div class="result" aria-live="polite"><span id="result-label"></span><strong id="result"></strong><span id="concentration"></span></div>' +
    '<p id="calc-message" class="status"></p><details><summary>Hesaplama formülü</summary><p>Konsantrasyon (µg/mL) = mg × 1.000 ÷ son hacim (mL).</p><p>Hız (mL/sa) = doz (µg/kg/dk) × kg × 60 ÷ konsantrasyon (µg/mL).</p></details></section></div>';

  let direction = 'dose';
  const getAgent = () => agents[Number($('agent').value)];
  const getInputs = () => {
    const manual = $('mix').value === 'manual';
    const [mg, volume] = manual ? [decimal($('mg').value), decimal($('volume').value)] : getAgent().mixes[Number($('mix').value)];
    return { weight:decimal($('weight').value), mg, volume };
  };
  function update() {
    const manual = $('mix').value === 'manual';
    document.querySelectorAll('.manual').forEach((field) => { field.hidden = !manual; });
    const values = getInputs();
    const base = calculate({...values,input:0,direction});
    const result = calculate({...values,input:decimal($('quantity').value),direction});
    $('mix-summary').textContent = base ? showNumber(values.mg) + ' mg / ' + showNumber(values.volume) + ' mL son hacim' : '';
    $('result-label').textContent = direction === 'rate' ? 'Hesaplanan doz' : 'Hesaplanan hız';
    $('result').textContent = result ? showNumber(direction === 'rate' ? result.dose : result.rate) + (direction === 'rate' ? ' µg/kg/dk' : ' mL/sa') : '—';
    $('concentration').textContent = base ? 'Konsantrasyon ' + showNumber(base.concentration) + ' µg/mL' : '';
    $('calc-message').textContent = result ? '' : base ? 'Dönüştürmek istediğiniz değeri girin.' : 'Pozitif ağırlık, etkin madde ve son hacim girin.';
    $('slider-row').hidden = direction !== 'dose' || !base || !Number.isFinite(sliderLimit(getAgent(), values.weight, base.concentration) * values.weight * 60 / base.concentration);
    if (!$('slider-row').hidden) $('slider').value = result ? Math.round(sliderProgress(result.dose,sliderLimit(getAgent(),values.weight,base.concentration),values.weight,base.concentration) * 1000) : 0;
  }
  function setAgent() {
    const agent = getAgent();
    $('mix').innerHTML = agent.mixes.map(([mg,ml],i) => '<option value="' + i + '">' + mg + ' mg / ' + ml + ' mL ' + agent.solvent + '</option>').join('') +
      '<option value="manual">Manuel karışım</option>';
    $('mg').value = agent.mixes[0][0];
    $('volume').value = agent.mixes[0][1];
    $('quantity').value = '';
    update();
  }
  function setDirection(next) {
    if (direction === next) return;
    const result = calculate({...getInputs(),input:decimal($('quantity').value),direction});
    direction = next;
    $('dose-mode').setAttribute('aria-pressed', direction === 'dose');
    $('rate-mode').setAttribute('aria-pressed', direction === 'rate');
    $('input-label').textContent = direction === 'dose' ? 'Doz (µg/kg/dk)' : 'Hız (mL/sa)';
    $('quantity').value = result ? Number((direction === 'dose' ? result.dose : result.rate).toPrecision(12)).toLocaleString('en-US',{useGrouping:false,maximumSignificantDigits:12}) : '';
    update();
  }
  $('slider').oninput = (event) => {
    const values = getInputs();
    const {concentration} = calculate({...values,input:0,direction});
    const dose = sliderDose(Number(event.target.value)/1000,sliderLimit(getAgent(),values.weight,concentration),values.weight,concentration);
    $('quantity').value = dose.toFixed(5).replace(/\.?0+$/, '') || '0';
    update();
  };
  $('agent').onchange = setAgent;
  $('mix').onchange = update;
  for (const id of ['weight','mg','volume','quantity']) $(id).oninput = update;
  $('dose-mode').onclick = () => setDirection('dose');
  $('rate-mode').onclick = () => setDirection('rate');
  setAgent();
}

const validMenu = (m) => text(m?.title) && Array.isArray(m.days) &&
  m.days.every((d) => date(d?.date) && Array.isArray(d.lunch) && d.lunch.every(text) &&
    ['ordovr','dinner'].every((key) => d[key] === undefined || Array.isArray(d[key]) && d[key].every(text)));
const keys = (item) => 'guide.' + item.id;
function guideEntry(topic) {
  const key = keys(topic);
  return selectGuideEntry(topic, cached(key), seed[key]);
}
const saved = () => new Set(read('saved') ?? []);
function dataStatus(entry) {
  if (!entry) return navigator.onLine ? 'İçerik yükleniyor veya kaynağa ulaşılamadı.' : 'Çevrimdışı · kayıtlı içerik bulunamadı.';
  const mode = navigator.onLine ? 'Kayıtlı veri' : 'Çevrimdışı · kayıtlı veri';
  return entry.fetchedAt ? mode + ' · son başarılı yenileme ' + time(entry.fetchedAt) : mode + ' · ilk sürüm arşivi';
}
async function loadGuide(items, force, token) {
  const results = await Promise.all(items.map((t) => refresh(keys(t), t.url, (guide) => validGuide(t, guide), force)));
  if (screen !== token) return;
  if (force) notify(results.includes('offline') ? 'Çevrimdışısınız. Kayıtlı içerik gösteriliyor.' :
    results.includes('failed') ? 'Bazı kaynaklar yenilenemedi. Varsa kayıtlı içerik korundu.' : 'Kılavuz içeriği yenilendi.');
  if (results.some((result) => result === 'updated')) guides();
  else if ($('refresh')) $('refresh').disabled = false;
}
function guideSource(s) {
  const url = link(s.url);
  const label = esc([s.name,s.year,s.version].filter(Boolean).join(' · '));
  return '<li>' + (url ? '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>' : label) + '</li>';
}
function guideUpdate(update, sources, topicId) {
  const key = topicId + '/' + update.id;
  const sections = [['Özet',update.summary],['Ne değişti?',update.whatChanged],['Klinik etki',update.clinicalImpact],['Kanıt düzeyi',update.evidenceLevel]];
  const sourcesHere = sources.filter((s) => Array.isArray(update.sourceIds) && update.sourceIds.includes(s.id));
  return '<details class="card update" data-update="' + esc(key) + '"' + (expanded.has(key) ? ' open' : '') +
    '><summary>' + esc(update.title) + '</summary>' +
    '<div class="row">' + [Object.hasOwn(changeType,update.changeType) ? changeType[update.changeType] : '', Object.hasOwn(importance,update.importance) ? importance[update.importance] : '', update.examRelevant ? 'Sınavla ilgili' : ''].filter(Boolean).map((v) => '<span class="badge">' + v + '</span>').join('') + '</div>' +
    sections.filter(([,value]) => text(value)).map(([name,value]) => '<h3>' + name + '</h3><p>' + esc(value) + '</p>').join('') +
    (update.oldRecommendation || update.newRecommendation ? '<div class="grid"><div><h3>Önceki</h3><p>' + esc(update.oldRecommendation || '—') +
      '</p></div><div><h3>Güncel</h3><p>' + esc(update.newRecommendation || '—') + '</p></div></div>' : '') +
    (sourcesHere.length ? '<h3>İlgili kaynaklar</h3><ul>' + sourcesHere.map(guideSource).join('') + '</ul>' : '') + '</details>';
}
function topicCard(topic, savedIds) {
  const entry = guideEntry(topic);
  const data = entry?.data;
  return '<article class="card topic" data-guide-topic="' + topic.id + '"><a href="#kilavuzlar/' + topic.id + '"><span class="status">' + esc(topic.specialty) + '</span><h2>' + esc(topic.title) +
    '</h2><span class="status">' + (data ? data.updates.length + ' değişiklik · ' + prettyDay(data.lastUpdated) : 'İçerik bekleniyor') +
    '</span></a><button type="button" data-save="' + topic.id + '" aria-pressed="' + savedIds.has(topic.id) + '" aria-label="' + esc(topic.title + ' kaydı') +
    '">' + (savedIds.has(topic.id) ? 'Kaydedildi' : 'Kaydet') + '</button></article>';
}
function guides() {
  const selected = topics.find((t) => t.id === detail);
  const items = selected ? [selected] : topics;
  const savedIds = saved();
  const refreshControl = '<button type="button" id="refresh">İçeriği yenile</button>';
  if (selected) {
    const entry = guideEntry(selected);
    const data = entry?.data;
    const draft = data?.sources.some((source) => /draft|taslak/i.test([source.name,source.version].join(' ')));
    const previousSearch = $('recommendation-search');
    const selection = previousSearch && document.activeElement === previousSearch
      ? [previousSearch.selectionStart, previousSearch.selectionEnd] : null;
    main.innerHTML = '<p><a href="#kilavuzlar">← Kılavuzlar</a></p>' + title(selected.title, selected.specialty) + '<div class="stack">' +
      '<div class="row"><button type="button" data-save="' + selected.id + '" aria-pressed="' + savedIds.has(selected.id) + '">' +
      (savedIds.has(selected.id) ? 'Kaydedildi' : 'Kaydet') + '</button>' + refreshControl + '</div><p class="status">' + dataStatus(entry) + '</p>' +
      (data ? '<p class="status">İçerik tarihi ' + prettyDay(data.lastUpdated) + '</p>' +
      (draft ? '<p class="note">Bu karşılaştırma taslak kılavuz içeriği içeriyor.</p>' : '') +
      (data.overview ? '<section class="card"><h2>Özet</h2><p>' + esc(data.overview) + '</p></section>' : '') +
      (data.updates.length
        ? '<label class="field tool-search">Bu kılavuzda ara<input type="search" id="recommendation-search" autocomplete="off" value="' +
          esc(recommendationQueries.get(selected.id)) + '"></label>' +
          '<p id="recommendation-count" class="status" role="status"></p>' +
          data.updates.map((update) => guideUpdate(update,data.sources,selected.id)).join('')
        : '<p class="card">Bu konuda listelenmiş değişiklik yok.</p>') +
      (data.sources.length ? '<section class="card"><h2>Kaynaklar</h2><ul>' + data.sources.map(guideSource).join('') + '</ul></section>' : '') : '') + '</div>';
    const search = $('recommendation-search');
    if (search) {
      const cards = [...main.querySelectorAll('[data-update]')].map((card) =>
        [card, normalizeSearch(card.textContent)]);
      const filter = () => {
        recommendationQueries.set(selected.id, search.value);
        const words = normalizeSearch(search.value).trim().split(/\s+/).filter(Boolean);
        let count = 0;
        for (const [card, searchable] of cards) {
          card.hidden = !words.every((word) => searchable.includes(word));
          if (!card.hidden) count++;
        }
        $('recommendation-count').textContent = count ? count + ' değişiklik' : 'Eşleşen değişiklik bulunamadı.';
      };
      search.oninput = filter;
      filter();
      if (selection) {
        search.focus({preventScroll:true});
        search.setSelectionRange(...selection);
      }
    }
  } else {
    const tabs = {recent:'Güncel',specialties:'Branşlar',topics:'Konular',saved:'Kaydedilenler'};
    const sorted = [...topics].sort((a,b) => (guideEntry(b)?.data.lastUpdated ?? '').localeCompare(guideEntry(a)?.data.lastUpdated ?? ''));
    const visible = guideTab === 'saved' ? sorted.filter((t) => savedIds.has(t.id)) : guideTab === 'topics' ?
      [...topics].sort((a,b) => a.title.localeCompare(b.title,'tr')) : sorted;
    const groups = [...new Set(visible.map((t) => t.specialty))];
    const grouped = groups.map((specialty) =>
      '<section class="stack" data-guide-group><h2>' + esc(specialty) + '</h2>' + visible.filter((t) => t.specialty === specialty).map((t) => topicCard(t,savedIds)).join('') + '</section>');
    const previousSearch = $('guide-search');
    const selection = document.activeElement === previousSearch && previousSearch
      ? [previousSearch.selectionStart, previousSearch.selectionEnd] : null;
    main.innerHTML = title(labels.kilavuzlar[0], 'Önceki ve güncel kılavuz önerilerini karşılaştırın.') + '<div class="stack"><div class="row spread"><div class="row">' +
      Object.entries(tabs).map(([id,label]) => button(label,'tab-' + id,guideTab === id)).join('') + '</div>' + refreshControl + '</div>' +
      '<label class="field tool-search">Kılavuz ara<input type="search" id="guide-search" autocomplete="off" placeholder="Ör. böbrek, AKI, sepsis" value="' + esc(guideQuery) + '"></label>' +
      '<p id="guide-count" class="status" role="status"></p><p id="guide-empty" class="card" hidden></p>' +
      '<p class="status">Kaynak: <a href="https://github.com/warfadin/medkit-data" target="_blank" rel="noopener noreferrer">warfadin/medkit-data</a></p>' +
      (guideTab === 'specialties' ? grouped.join('') : visible.map((t) => topicCard(t,savedIds)).join('')) + '</div>';
    const search = $('guide-search');
    const aliases = {aki:'ABH',ckd:'KBH',portal_hypertension:'portal HT Baveno',mash:'MASLD NASH NAFLD'};
    const byId = new Map(visible.map((topic) => [topic.id, topic]));
    const cards = [...main.querySelectorAll('[data-guide-topic]')].map((card) => {
      const topic = byId.get(card.dataset.guideTopic);
      const sources = guideEntry(topic)?.data.sources ?? [];
      const searchable = [topic.title, topic.specialty, topic.id, topic.remoteId, aliases[topic.id],
        ...sources.flatMap(({name, year, version}) => [name, year, version])].join(' ');
      return {card, searchable:normalizeSearch(searchable.replace(/_/g, ' '))};
    });
    function filterGuides() {
      guideQuery = search.value;
      const words = normalizeSearch(guideQuery).trim().split(/\s+/).filter(Boolean);
      let count = 0;
      for (const {card, searchable} of cards) {
        card.hidden = !words.every(word => searchable.includes(word));
        if (!card.hidden) count++;
      }
      main.querySelectorAll('[data-guide-group]').forEach((group) => {
        group.hidden = !group.querySelector('[data-guide-topic]:not([hidden])');
      });
      $('guide-count').textContent = count + ' konu';
      const empty = $('guide-empty');
      empty.hidden = count > 0;
      empty.textContent = visible.length ? 'Eşleşen kılavuz konusu bulunamadı.' : 'Kaydedilmiş konu bulunamadı.';
    }
    search.oninput = filterGuides;
    filterGuides();
    if (selection) {
      search.focus({preventScroll:true});
      search.setSelectionRange(...selection);
    }
    for (const id of Object.keys(tabs)) $('tab-' + id).onclick = () => { guideTab = id; guides(); $('tab-' + id).focus(); };
  }
  main.querySelectorAll('[data-save]').forEach((control) => {
    control.onclick = () => {
      const id = control.dataset.save;
      if (savedIds.has(id)) savedIds.delete(id);
      else savedIds.add(id);
      write('saved',[...savedIds]);
      guides();
      (main.querySelector('[data-save="' + id + '"]') ?? $('tab-saved'))?.focus();
    };
  });
  main.querySelectorAll('[data-update]').forEach((panel) => { panel.ontoggle = () => {
    if (panel.open) expanded.add(panel.dataset.update);
    else expanded.delete(panel.dataset.update);
  }; });
  $('refresh').onclick = () => { $('refresh').disabled = true; void loadGuide(items,true,screen); };
}

const menuLabels = {hospital:'BUÜ Hastane',camlik:'Çamlık',personel:'Personel'};
function menuEntry() {
  const entry = available(menu === 'hospital' ? 'hospital' : 'university');
  return {entry, data:menu === 'hospital' ? entry?.data : entry?.data[menu]};
}
function meals() {
  const {entry,data} = menuEntry();
  const days = data?.days ?? [];
  const current = today();
  if (!days.some((day) => day.date === mealDate)) mealDate = days.find((day) => day.date >= current)?.date ?? days.at(-1)?.date ?? '';
  const selected = days.find((day) => day.date === mealDate);
  const isCurrent = days.some((day) => day.date.slice(0,7) === current.slice(0,7));
  const meal = (label, items) => '<section class="card"><h2>' + label + '</h2>' +
    (items?.length ? '<ul>' + items.map((item) => '<li>' + esc(item) + '</li>').join('') + '</ul>' : '<p class="muted">Bu öğün için kayıt yok.</p>') + '</section>';
  main.innerHTML = title(labels.menuler[0], 'Öğünleri tarihe göre görüntüleyin.') +
    '<div class="stack"><div class="row spread"><div class="row">' +
    Object.entries(menuLabels).map(([id,label]) => button(label,'menu-' + id,menu === id)).join('') +
    '</div><button type="button" id="refresh">Menüyü yenile</button></div><p class="status">' + dataStatus(entry) + '</p>' +
    (days.length && !isCurrent ? '<p class="note">Arşiv menüsü · içinde bulunduğumuz aya ait kayıt yok.</p>' :
      days.length && !days.some((day) => day.date === current) ? '<p class="note">Bugün için menü kaydı bulunmuyor.</p>' : '') +
    (selected ? '<label class="field card">Tarih<select id="meal-date">' + days.map((day) =>
      '<option value="' + day.date + '"' + (day.date === mealDate ? ' selected' : '') + '>' + prettyDay(day.date) + ' · ' + esc(day.weekday) + '</option>').join('') +
      '</select></label><div class="grid">' + meal('Öğle',selected.lunch) +
      (menu === 'camlik' ? meal('Ordövr',selected.ordovr) : meal('Akşam',selected.dinner)) + '</div>' :
      '<p class="card">' + (entry && menu === 'camlik' ? 'Üniversite kaynağında Çamlık menüsü yayımlanmıyor.' : 'Bu menü için gösterilebilecek kayıt yok.') + '</p>') +
    '<p class="status"><a href="' + (menu === 'hospital' ? hospitalURL : universityURL) + '" target="_blank" rel="noopener noreferrer">Menü kaynağı</a></p></div>';
  if ($('meal-date')) $('meal-date').onchange = () => { mealDate = $('meal-date').value; meals(); $('meal-date').focus(); };
  for (const id of Object.keys(menuLabels)) $('menu-' + id).onclick = () => {
    if (menu === id) return;
    menu = id;
    mealDate = '';
    const token = ++screen;
    meals();
    $('menu-' + id).focus();
    void loadMenu(false,token);
  };
  $('refresh').onclick = () => { $('refresh').disabled = true; void loadMenu(true,screen); };
}
async function loadMenu(force, token) {
  const result = menu === 'hospital'
    ? await refresh('hospital',hospitalURL,validMenu,force)
    : await refresh('university','./api/university-menu',
      (m) => (m?.camlik === null || validMenu(m?.camlik)) && (m?.personel === null || validMenu(m?.personel)) && (m.camlik || m.personel),force);
  if (screen !== token) return;
  if (result === 'updated') meals();
  if ($('refresh')) $('refresh').disabled = false;
  if (force) notify({
    updated:'Menü yenilendi.', failed:'Kaynağa ulaşılamadı. Varsa kayıtlı menü korundu.',
    offline:'Çevrimdışısınız. Kayıtlı menü gösteriliyor.'
  }[result] ?? 'Kayıtlı menü gösteriliyor.');
}

function renderAssessment(render, sections = {}) {
  render();
  const controls = document.createElement('div');
  controls.innerHTML = button('Değerlendirmeyi temizle', 'clear-assessment') +
    '<p id="clear-assessment-help" class="status">Bu ekrandaki girdiler temizlenir; seçimler başlangıç durumuna döner.</p>';
  main.querySelector('.page-head').append(controls);
  if (Object.keys(sections).length) {
    const nav = document.createElement('nav');
    nav.className = 'row section-nav';
    nav.setAttribute('aria-label', 'Bu ekrandaki hesaplayıcılar');
    nav.innerHTML = Object.entries(sections).map(([id, [label]]) =>
      '<a href="#araclar/' + detail + '/' + id + '">' + esc(label) + '</a>').join('');
    nav.onclick = (event) => {
      const anchor = event.target.closest('a');
      if (anchor && anchor.hash === location.hash) { event.preventDefault(); draw(true); }
    };
    controls.before(nav);
  }
  const clear = $('clear-assessment');
  clear.setAttribute('aria-describedby', 'clear-assessment-help');
  clear.onclick = () => {
    renderAssessment(render, sections);
    notify('Değerlendirme temizlendi. Yeni değerleri girebilirsiniz.');
    main.querySelector('input:not([type="range"]), select')?.focus();
  };
}

function draw(focus = false) {
  const [name,id,section] = location.hash.slice(1).split('/');
  const next = Object.hasOwn(labels,name) ? name : 'araclar';
  if (route === next && next === 'hesaplayici') return;
  const sameTool = route === next && detail === id && next === 'araclar' && Object.hasOwn(clinicalTools, id);
  route = next;
  detail = id ?? '';
  const token = ++screen;
  const tool = route === 'araclar' && Object.hasOwn(clinicalTools, detail) ? clinicalTools[detail] : null;
  $('crumb').textContent = tool?.title ?? labels[route][0];
  $('nav').querySelectorAll('a').forEach((a) => {
    if (a.hash === '#' + route) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  if (tool) {
    if (!sameTool) renderAssessment(tool.render, tool.sections);
  } else if (route === 'araclar') home();
  if (route === 'hesaplayici') renderAssessment(calculator);
  if (route === 'kilavuzlar') {
    guides();
    const selected = topics.find((t) => t.id === detail);
    void seedReady.then(() => { if (screen === token) guides(); });
    void loadGuide(selected ? [selected] : topics,false,token);
  }
  if (route === 'menuler') {
    meals();
    void seedReady.then(() => { if (screen === token) meals(); });
    void loadMenu(false,token);
  }
  if (tool?.sections && Object.hasOwn(tool.sections, section)) {
    const heading = $(tool.sections[section][1]);
    heading.setAttribute('tabindex', '-1');
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start'});
  } else if (focus) { window.scrollTo(0,0); main.focus({preventScroll:true}); }
}
window.addEventListener('hashchange', () => draw(true));
updateConnection();
draw();
