import { useRef, useState } from 'preact/hooks';
import type { Lang } from '../lib/types';
import { triggerSnowPuff } from '../lib/snowPhysics';
import SnowCapButton from './ui/SnowCapButton';
import FrostMeltCard from './ui/FrostMeltCard';

export interface WidgetProductSpec {
  title: string;
  priceDaily: string;
  sizes: Array<{ label: string; stock: number }>;
}

export interface AlpineWidgetKitProps {
  lang: Lang;
  shopName: string;
  tempC: number;
  windSpeedMs: number;
  powderCm?: number;
  bookingHref: string;
  catalogHref: string;
  productSpec: WidgetProductSpec | null;
}

const COPY = {
  tr: {
    eyebrow: 'FİZİK TABANLI ALPİN BİLEŞEN SİSTEMİ',
    heading: 'SnowPeak Alpine UI & Widget Kit',
    subheading:
      'İmleçle üzerindeki taze karı sıyır, buzlu camı erit, bağlama kilitlerini aç ve Palandöken telemetrisini canlı test et.',
    sec1Title: '1. Kar Kaplı Dokunsal Butonlar',
    sec1Hint: 'Üst kenara imleçle dokununca kar parçaları dökülür; tıklayınca radyal toz püskürür (7 sn sonra yeniden birikir).',
    regrow: 'Karı Yeniden Biriktir',
    btnBook: 'PAKET REZERVE ET',
    btnSlopes: 'PİSTLERİ KEŞFET',
    btnLab: 'EKİPMAN LAB',
    sec2Title: '2. Alpin Bento Widget İçerikleri',
    powderLabel: 'CM TAZE TOZ KAR',
    windLabel: 'Rüzgar',
    trailPeak: '3.176 m EJDER ZİRVE',
    trailBlack: 'Black Diamond',
    trailRed: 'Red Run',
    passActive: 'AKTİF',
    passFlex: 'Esneklik',
    passLength: 'Boy',
    passTerrain: 'Arazi',
    condVis: 'GÖRÜŞ 14 KM',
    condSub: 'EZİLMİŞ PİST • ÇIĞ RİSKİ DÜŞÜK',
    sec3Title: '3. Kayak İlhamlı Kontroller & Mikro Widgetlar',
    goggleTabsLabel: 'Kayak Gözlüğü Mod Seçici',
    bindingTitle: 'Bağlama Kilit Anahtarları',
    sliderTitle: 'Dağ Profili İrtifa Filtresi',
    inputTitle: 'Buzlu Cam Giriş Alanları',
    riderPlaceholder: 'Sürücü Adı (örn. Emirhan)',
    passPlaceholder: 'Geçiş Kodu (SP-3176)',
  },
  en: {
    eyebrow: 'PHYSICS-DRIVEN ALPINE COMPONENT SYSTEM',
    heading: 'SnowPeak Alpine UI & Widget Kit',
    subheading:
      'Brush fresh snow off the buttons, melt crystalline frost under your cursor, snap ski-binding toggles, and test live Palandöken telemetry.',
    sec1Title: '1. Snow-Capped Tactile Buttons',
    sec1Hint: 'Hovering sheds snow clumps along the top edge; clicking fires a radial carve burst (regrows after 7s).',
    regrow: 'Regrow Snow Caps',
    btnBook: 'BOOK PASS',
    btnSlopes: 'EXPLORE SLOPES',
    btnLab: 'GEAR LAB',
    sec2Title: '2. Alpine Bento Widget Interiors',
    powderLabel: 'CM POWDER',
    windLabel: 'Wind',
    trailPeak: '3,176 m PEAK',
    trailBlack: 'Black Diamond',
    trailRed: 'Red Run',
    passActive: 'ACTIVE',
    passFlex: 'Flex',
    passLength: 'Length',
    passTerrain: 'Terrain',
    condVis: 'VISIBILITY 14KM',
    condSub: 'FRESH GROOMER • LOW AVALANCHE RISK',
    sec3Title: '3. Ski-Inspired Controls & Micro-Widgets',
    goggleTabsLabel: 'Ski-Goggle Terrain Tabs',
    bindingTitle: 'Tactile Binding Toggles',
    sliderTitle: 'Mountain-Profile Altitude Slider',
    inputTitle: 'Frosted Alpine Inputs',
    riderPlaceholder: 'Rider Name (e.g. Alex)',
    passPlaceholder: 'Pass Code (SP-3176)',
  },
  ru: {
    eyebrow: 'АЛЬПИЙСКАЯ UI-СИСТЕМА С ФИЗИКОЙ',
    heading: 'SnowPeak Alpine UI & Widget Kit',
    subheading:
      'Смахните свежий снег с кнопок, растопите иней курсором и проверьте телеметрию Паландокена.',
    sec1Title: '1. Тактильные кнопки со снегом',
    sec1Hint: 'Наведение сбрасывает снег с верхней кромки; клик создаёт снежный всплеск.',
    regrow: 'Нарастить снег',
    btnBook: 'БРОНЬ',
    btnSlopes: 'ТРАССЫ',
    btnLab: 'ЛАБОРАТОРИЯ',
    sec2Title: '2. Виджеты Bento',
    powderLabel: 'СМ ПУХЛЯКА',
    windLabel: 'Ветер',
    trailPeak: '3 176 м ПИК',
    trailBlack: 'Чёрная трасса',
    trailRed: 'Красная трасса',
    passActive: 'АКТИВЕН',
    passFlex: 'Жёсткость',
    passLength: 'Длина',
    passTerrain: 'Рельеф',
    condVis: 'ВИДИМОСТЬ 14 КМ',
    condSub: 'СВЕЖИЙ РАТРАК • НИЗКИЙ РИСК',
    sec3Title: '3. Элементы управления',
    goggleTabsLabel: 'Режимы маски',
    bindingTitle: 'Переключатели креплений',
    sliderTitle: 'Профиль высоты',
    inputTitle: 'Поля ввода',
    riderPlaceholder: 'Имя райдера',
    passPlaceholder: 'Код карты (SP-3176)',
  },
  ar: {
    eyebrow: 'نظام واجهات جبال الألب الفيزيائي',
    heading: 'مجموعة واجهات SnowPeak التفاعلية',
    subheading:
      'امسح الثلج المتراكم عن الأزرار، وأذب الصقيع بمؤشر الفأرة، وجرّب مفاتيح التثبيت ومقياس الارتفاع المباشر.',
    sec1Title: '1. أزرار مغطاة بالثلج التفاعلي',
    sec1Hint: 'التمرير يسقط كتل الثلج من الحافة العلوية والنقر يطلق رذاذاً ثلجياً.',
    regrow: 'إعادة تراكم الثلج',
    btnBook: 'احجز الباقة',
    btnSlopes: 'استكشف المنحدرات',
    btnLab: 'مختبر المعدات',
    sec2Title: '2. بطاقات بينتو الجبلية',
    powderLabel: 'سم ثلج ناعم',
    windLabel: 'الرياح',
    trailPeak: '3,176 م القمة',
    trailBlack: 'ماسة سوداء',
    trailRed: 'مسار أحمر',
    passActive: 'نشط',
    passFlex: 'المرونة',
    passLength: 'الطول',
    passTerrain: 'التضاريس',
    condVis: 'الرؤية 14 كم',
    condSub: 'مسار ممهّد حديثاً • استقرار عالٍ',
    sec3Title: '3. أدوات تحكم مستوحاة من التزلج',
    goggleTabsLabel: 'تبويبات نظارة التزلج',
    bindingTitle: 'مفاتيح تثبيت التزلج',
    sliderTitle: 'شريط ارتفاع الجبل',
    inputTitle: 'حقول إدخال زجاجية متجمدة',
    riderPlaceholder: 'اسم المتزلج',
    passPlaceholder: 'رمز البطاقة (SP-3176)',
  },
} as const;

const TERRAIN_MODES = [
  { id: 'all', label: 'All-Mountain', slope: '2,200m – 3,176m', pitch: '26°' },
  { id: 'freeride', label: 'Freeride', pitch: '38°', slope: '2,650m – 3,176m' },
  { id: 'carving', label: 'Carving', pitch: '22°', slope: '1,950m – 2,850m' },
  { id: 'touring', label: 'Touring', pitch: '31°', slope: '2,400 m – 3,176 m' },
] as const;

export default function AlpineWidgetKit({
  lang,
  shopName,
  tempC,
  windSpeedMs,
  powderCm = 185,
  bookingHref,
  catalogHref,
  productSpec,
}: AlpineWidgetKitProps) {
  const c = COPY[lang] ?? COPY.tr;
  const [regrowSignal, setRegrowSignal] = useState(0);
  const [trailMode, setTrailMode] = useState<'black' | 'red'>('black');
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const [bindings, setBindings] = useState({
    heatedBoots: true,
    edgeTune: true,
    gondolaExpress: false,
  });
  const [altitude, setAltitude] = useState(2840);
  const [riderName, setRiderName] = useState('');
  const [passCode, setPassCode] = useState('SP-3176');

  const sliderPuffRef = useRef(0);

  const handleToggle = (key: keyof typeof bindings, e: MouseEvent) => {
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    triggerSnowPuff({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      count: 7,
    });
    setBindings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleAltitudeInput = (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const val = Number(input.value);
    setAltitude(val);
    const now = performance.now();
    if (now - sliderPuffRef.current > 90) {
      sliderPuffRef.current = now;
      const rect = input.getBoundingClientRect();
      const ratio = (val - 1900) / (3176 - 1900);
      triggerSnowPuff({
        x: rect.left + rect.width * ratio,
        y: rect.top + rect.height / 2,
        count: 5,
      });
    }
  };

  const activeMode = TERRAIN_MODES[activeTabIdx] ?? TERRAIN_MODES[0];

  return (
    <div class="relative min-h-screen bg-[#050811] text-[#F8FAFC]">
      {/* Ambient deep alpine glow */}
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(56,189,248,0.16),transparent_70%)]"
      />

      <div class="relative mx-auto max-w-6xl px-4 py-10 sm:py-14 space-y-12">
        {/* Header */}
        <header class="space-y-4">
          <div class="inline-flex items-center gap-2 rounded-full border border-[#38BDF8]/35 bg-[#0F172A]/80 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.18em] text-[#38BDF8] uppercase">
            <span class="h-2 w-2 rounded-full bg-[#38BDF8] animate-pulse" />
            <span>{c.eyebrow}</span>
            <span class="text-slate-400">• {shopName}</span>
          </div>
          <h1 class="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F8FAFC]">
            {c.heading}
          </h1>
          <p class="max-w-2xl text-sm sm:text-base text-slate-300/90 leading-relaxed">
            {c.subheading}
          </p>
        </header>

        {/* SECTION 1: Snow-Capped Tactile Buttons */}
        <section class="space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-display text-xl sm:text-2xl font-bold text-[#F8FAFC]">{c.sec1Title}</h2>
              <p class="text-xs sm:text-sm text-slate-400 mt-1">{c.sec1Hint}</p>
            </div>
            <button
              type="button"
              onClick={() => setRegrowSignal((n) => n + 1)}
              class="rounded-full border border-white/15 bg-[#0F172A]/80 px-4 py-2 text-xs font-semibold text-sky-300 hover:border-[#38BDF8]/50 transition-colors cursor-pointer"
            >
              {c.regrow}
            </button>
          </div>

          <div class="rounded-3xl border border-white/10 bg-[#0F172A]/55 backdrop-blur-xl p-6 sm:p-8 flex flex-wrap items-center gap-5 sm:gap-7">
            <SnowCapButton
              label={c.btnBook}
              href={bookingHref}
              variant="primary"
              icon="ski"
              regrowSignal={regrowSignal}
            />
            <SnowCapButton
              label={c.btnSlopes}
              href={catalogHref}
              variant="secondary"
              icon="compass"
              regrowSignal={regrowSignal}
            />
            <SnowCapButton
              label={c.btnLab}
              variant="primary"
              icon="snowflake"
              regrowSignal={regrowSignal}
            />
            <SnowCapButton
              variant="icon"
              ariaLabel="Ice Bolt Action"
              icon="bolt"
              regrowSignal={regrowSignal}
            />
            <SnowCapButton
              variant="icon"
              ariaLabel="Snowflake Action"
              icon="snowflake"
              regrowSignal={regrowSignal}
            />
          </div>
        </section>

        {/* SECTION 2: 4 Alpine Bento Widget Interiors */}
        <section class="space-y-5">
          <h2 class="font-display text-xl sm:text-2xl font-bold text-[#F8FAFC]">{c.sec2Title}</h2>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Card 1: Live Powder & Weather */}
            <FrostMeltCard topSnowDusting className="min-h-[250px]">
              <div class="flex h-full flex-col justify-between gap-6">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <span class="text-[11px] font-bold tracking-[0.18em] text-[#38BDF8] uppercase">
                      PALANDÖKEN LIVE TELEMETRY
                    </span>
                    <div class="mt-2 flex items-baseline gap-2.5">
                      <span class="font-display text-5xl sm:text-6xl font-black tracking-tighter text-[#F8FAFC]">
                        {powderCm}
                      </span>
                      <span class="text-xs sm:text-sm font-bold tracking-[0.16em] text-sky-300 uppercase">
                        {c.powderLabel}
                      </span>
                    </div>
                  </div>

                  {/* Wind direction compass ring */}
                  <div class="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-[#38BDF8]/35 bg-[#050811]/75">
                    <svg viewBox="0 0 80 80" class="h-full w-full" aria-hidden="true">
                      <circle cx="40" cy="40" r="32" fill="none" stroke="rgba(56,189,248,0.22)" stroke-dasharray="3 4" />
                      <polygon points="40,12 45,38 40,34 35,38" fill="#38BDF8" />
                      <polygon points="40,68 44,44 40,47 36,44" fill="rgba(248,250,252,0.35)" />
                    </svg>
                    <span class="absolute bottom-1.5 text-[9px] font-bold tracking-widest text-slate-300">
                      NW
                    </span>
                  </div>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
                  <div class="flex items-center gap-3">
                    <span class="font-display text-3xl font-extrabold text-[#F8FAFC]">
                      {tempC}°C
                    </span>
                    <span class="text-xs text-slate-400">
                      {c.windLabel}: {windSpeedMs} m/s
                    </span>
                  </div>
                  <div class="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#050811]/70 px-3 py-1.5 text-xs text-sky-200">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" stroke-width="2" aria-hidden="true">
                      <path d="M12 2v20M4.93 7l14.14 10M19.07 7L4.93 17" />
                    </svg>
                    <span>Dry Alpine Crystal</span>
                  </div>
                </div>
              </div>
            </FrostMeltCard>

            {/* Card 2: Topographic Trail & Elevation */}
            <FrostMeltCard topSnowDusting className="min-h-[250px]">
              <div class="flex h-full flex-col justify-between gap-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-[#38BDF8]">
                    {c.trailPeak}
                  </span>
                  <div class="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTrailMode('black')}
                      class={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        trailMode === 'black'
                          ? 'bg-[#050811] text-[#F8FAFC] border border-[#38BDF8]/60'
                          : 'bg-white/5 text-slate-400 border border-white/10'
                      }`}
                    >
                      ◆ {c.trailBlack}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrailMode('red')}
                      class={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        trailMode === 'red'
                          ? 'bg-rose-500/20 text-rose-200 border border-rose-400/50'
                          : 'bg-white/5 text-slate-400 border border-white/10'
                      }`}
                    >
                      ● {c.trailRed}
                    </button>
                  </div>
                </div>

                {/* Topographic contour + glowing descent trajectory */}
                <div class="relative h-36 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#050811]/85 p-3">
                  <svg viewBox="0 0 360 120" class="h-full w-full" aria-hidden="true">
                    {/* Contour lines */}
                    <path d="M-10,95 Q80,65 170,82 T370,64" fill="none" stroke="rgba(56,189,248,0.16)" stroke-width="1" />
                    <path d="M-10,75 Q90,42 185,60 T370,40" fill="none" stroke="rgba(56,189,248,0.22)" stroke-width="1" />
                    <path d="M-10,55 Q110,20 200,38 T370,18" fill="none" stroke="rgba(56,189,248,0.14)" stroke-width="1" />

                    {/* Animated glowing ski-descent trajectory */}
                    <path
                      key={trailMode}
                      d={
                        trailMode === 'black'
                          ? 'M28,22 C92,28 118,64 182,58 C242,52 276,94 332,98'
                          : 'M28,30 C110,48 158,34 224,68 C275,92 305,86 334,96'
                      }
                      fill="none"
                      stroke={trailMode === 'black' ? '#38BDF8' : '#FB7185'}
                      stroke-width="2.6"
                      stroke-linecap="round"
                      class="sp-trail-path is-drawing"
                    />
                    <circle
                      cx="332"
                      cy={trailMode === 'black' ? '98' : '96'}
                      r="5"
                      fill="#F8FAFC"
                      stroke={trailMode === 'black' ? '#38BDF8' : '#FB7185'}
                      stroke-width="2.5"
                    />
                  </svg>
                  <div class="absolute bottom-2.5 start-3 text-[11px] font-medium text-slate-300">
                    {trailMode === 'black' ? 'Ejder North Couloir • 1,120m Drop' : 'Gondola Ridge • 780m Drop'}
                  </div>
                </div>
              </div>
            </FrostMeltCard>

            {/* Card 3: Digital Ski Pass / Equipment Spec */}
            <FrostMeltCard className="min-h-[250px]">
              <div class="flex h-full flex-col justify-between gap-5">
                <div class="flex items-start justify-between gap-4">
                  <div class="space-y-1">
                    <div class="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.16em] text-emerald-300">
                      <span class="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span>{c.passActive}</span>
                    </div>
                    <h3 class="font-display text-lg sm:text-xl font-bold text-[#F8FAFC] pt-1">
                      {productSpec?.title ?? 'Rossignol Forza Pro 70°'}
                    </h3>
                    <p class="text-xs text-sky-300 font-semibold">
                      {productSpec?.priceDaily ?? '₺1.450 / gün'}
                    </p>
                  </div>

                  {/* Minimalist carving skier silhouette */}
                  <svg width="44" height="44" viewBox="0 0 48 48" fill="none" class="shrink-0 text-[#38BDF8]" aria-hidden="true">
                    <circle cx="29" cy="11" r="3.5" fill="#F8FAFC" />
                    <path d="M19 20l9-3 4 7-7 4-4 8" stroke="#F8FAFC" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
                    <path d="M9 39L38 30" stroke="#38BDF8" stroke-width="2.4" stroke-linecap="round" />
                    <path d="M12 43L41 34" stroke="#38BDF8" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round" />
                  </svg>
                </div>

                {/* Gear specs grid */}
                <div class="grid grid-cols-3 gap-2.5">
                  <div class="rounded-2xl border border-white/10 bg-[#050811]/75 p-2.5">
                    <div class="text-[10px] uppercase tracking-wider text-slate-400">{c.passFlex}</div>
                    <div class="mt-0.5 font-display text-sm font-bold text-[#F8FAFC]">110 PRO</div>
                  </div>
                  <div class="rounded-2xl border border-white/10 bg-[#050811]/75 p-2.5">
                    <div class="text-[10px] uppercase tracking-wider text-slate-400">{c.passLength}</div>
                    <div class="mt-0.5 font-display text-sm font-bold text-[#F8FAFC]">165–175</div>
                  </div>
                  <div class="rounded-2xl border border-white/10 bg-[#050811]/75 p-2.5">
                    <div class="text-[10px] uppercase tracking-wider text-slate-400">{c.passTerrain}</div>
                    <div class="mt-0.5 font-display text-sm font-bold text-[#38BDF8]">All-Mtn</div>
                  </div>
                </div>

                {/* Micro-barcode & Pass code */}
                <div class="flex items-center justify-between gap-4 border-t border-white/10 pt-3">
                  <svg viewBox="0 0 180 22" class="h-5 w-40 text-slate-200/80" aria-hidden="true">
                    {[2, 7, 10, 15, 19, 25, 29, 34, 41, 45, 51, 55, 62, 67, 71, 78, 84, 88, 95, 101, 106, 112, 118, 125, 130, 137, 143, 148, 156, 162, 168, 174].map(
                      (x, idx) => (
                        <rect key={x} x={x} y="2" width={idx % 3 === 0 ? 3 : 1.5} height="18" fill="currentColor" />
                      )
                    )}
                  </svg>
                  <span class="font-mono text-xs tracking-widest text-sky-300">{passCode || 'SP-3176'}</span>
                </div>
              </div>
            </FrostMeltCard>

            {/* Card 4: Interactive Condition Card (Crystalline Frost Rim) */}
            <FrostMeltCard crystallineRim className="min-h-[250px] flex items-center justify-center">
              <div class="flex h-full flex-col items-center justify-center text-center gap-3 py-4">
                <span class="text-[10px] font-bold tracking-[0.26em] text-[#38BDF8] uppercase">
                  CRYSTAL FROST TELEMETRY
                </span>
                <div class="font-display text-3xl sm:text-4xl font-black tracking-tight text-[#F8FAFC]">
                  {c.condVis}
                </div>
                <p class="text-xs font-semibold tracking-[0.16em] text-slate-300 uppercase">
                  {c.condSub}
                </p>
                <div class="mt-2 inline-flex items-center gap-2 rounded-full border border-[#38BDF8]/30 bg-[#050811]/70 px-4 py-1.5 text-xs text-sky-200">
                  <span>{tempC}°C</span>
                  <span class="text-slate-500">•</span>
                  <span>{altitude}m Base</span>
                </div>
              </div>
            </FrostMeltCard>
          </div>
        </section>

        {/* SECTION 3: Ski-Inspired Controls & Micro-Widgets */}
        <section class="space-y-5">
          <h2 class="font-display text-xl sm:text-2xl font-bold text-[#F8FAFC]">{c.sec3Title}</h2>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Ski-Goggle Segmented Tabs + Mountain Slider */}
            <div class="rounded-3xl border border-white/10 bg-[#0F172A]/70 backdrop-blur-xl p-6 space-y-6">
              <div class="space-y-2.5">
                <div class="flex items-center justify-between text-xs text-slate-400">
                  <span class="font-semibold uppercase tracking-wider">{c.goggleTabsLabel}</span>
                  <span class="text-[#38BDF8] font-mono">
                    {activeMode.pitch} • {activeMode.slope}
                  </span>
                </div>

                {/* Goggle Visor Segmented Control */}
                <div class="sp-goggle-shell relative grid grid-cols-4 rounded-2xl border border-[#38BDF8]/30 p-1.5">
                  <div
                    aria-hidden="true"
                    class="pointer-events-none absolute top-1.5 bottom-1.5 start-1.5 w-[calc(25%-0.375rem)] rounded-xl border border-[#38BDF8]/60 bg-[#38BDF8]/20 backdrop-blur-md shadow-[0_0_16px_rgba(56,189,248,0.28)] transition-transform duration-300 ease-out"
                    style={{
                      transform: `translateX(${lang === 'ar' ? -activeTabIdx * 100 : activeTabIdx * 100}%)`,
                    }}
                  />
                  {TERRAIN_MODES.map((mode, idx) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={(e) => {
                        setActiveTabIdx(idx);
                        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                        triggerSnowPuff({
                          x: rect.left + rect.width / 2,
                          y: rect.top + rect.height / 2,
                          count: 5,
                        });
                      }}
                      class={`relative z-10 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                        activeTabIdx === idx ? 'text-[#F8FAFC]' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mountain-Profile Altitude Slider */}
              <div class="space-y-3 pt-2">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-semibold uppercase tracking-wider text-slate-400">{c.sliderTitle}</span>
                  <span class="font-display text-base font-extrabold text-[#38BDF8]">{altitude} m</span>
                </div>
                <div class="relative rounded-2xl border border-white/10 bg-[#050811]/80 px-4 pt-6 pb-4">
                  <svg
                    viewBox="0 0 320 44"
                    preserveAspectRatio="none"
                    class="pointer-events-none absolute inset-x-4 top-2 h-9 w-[calc(100%-2rem)] opacity-35"
                    aria-hidden="true"
                  >
                    <path
                      d="M0,42 L45,26 L90,34 L145,12 L195,28 L255,6 L320,42 Z"
                      fill="rgba(56,189,248,0.2)"
                      stroke="#38BDF8"
                      stroke-width="1"
                    />
                  </svg>
                  <input
                    type="range"
                    min="1900"
                    max="3176"
                    step="10"
                    value={altitude}
                    onInput={handleAltitudeInput}
                    aria-label={c.sliderTitle}
                    class="sp-mountain-range relative z-10 w-full"
                  />
                </div>
              </div>
            </div>

            {/* Binding Toggles + Frosted Inputs */}
            <div class="rounded-3xl border border-white/10 bg-[#0F172A]/70 backdrop-blur-xl p-6 space-y-6">
              <div class="space-y-3">
                <div class="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {c.bindingTitle}
                </div>
                <div class="space-y-2.5">
                  {(
                    [
                      ['heatedBoots', 'Heated Boot Liner'],
                      ['edgeTune', 'Ceramic Edge Tune'],
                      ['gondolaExpress', 'Express Gondola Lock'],
                    ] as const
                  ).map(([key, label]) => {
                    const active = bindings[key];
                    return (
                      <div
                        key={key}
                        class="flex items-center justify-between rounded-2xl border border-white/10 bg-[#050811]/75 px-4 py-3"
                      >
                        <span class="text-sm font-medium text-[#F8FAFC]">{label}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={active}
                          aria-label={label}
                          onClick={(e) => handleToggle(key, e)}
                          class={`relative inline-flex h-7 w-14 shrink-0 items-center rounded-full border transition-all duration-200 cursor-pointer ${
                            active
                              ? 'border-[#38BDF8]/80 bg-gradient-to-r from-slate-800 to-sky-950 shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                              : 'border-white/15 bg-slate-900'
                          }`}
                        >
                          <span
                            class={`inline-block h-5 w-5 rounded-full transition-transform duration-200 ${
                              active
                                ? 'translate-x-7 bg-[#38BDF8] shadow-[0_0_10px_#38BDF8]'
                                : 'translate-x-1 bg-slate-400'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div class="space-y-2.5">
                <div class="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {c.inputTitle}
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    id="sp-lab-rider"
                    name="riderName"
                    type="text"
                    value={riderName}
                    onInput={(e) => setRiderName((e.currentTarget as HTMLInputElement).value)}
                    placeholder={c.riderPlaceholder}
                    class="min-h-11 rounded-xl border border-white/15 bg-[#050811]/80 px-3.5 text-sm text-[#F8FAFC] placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                  />
                  <input
                    id="sp-lab-pass"
                    name="passCode"
                    type="text"
                    value={passCode}
                    onInput={(e) => setPassCode((e.currentTarget as HTMLInputElement).value)}
                    placeholder={c.passPlaceholder}
                    class="min-h-11 rounded-xl border border-white/15 bg-[#050811]/80 px-3.5 font-mono text-sm text-sky-300 placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
