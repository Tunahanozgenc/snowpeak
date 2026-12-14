import type { Lang, PisteStatusCode } from './types.ts';

export interface PalandokenPisteItem {
  id: string;
  code: string;
  elevation: string;
  hours: string;
  defaultStatus: PisteStatusCode;
  name: Record<Lang, string>;
  note: Record<Lang, string>;
}

export const PALANDOKEN_PISTES: PalandokenPisteItem[] = [
  {
    id: 'ejder-3200',
    code: 'LIFT 01',
    elevation: '3.176 m',
    hours: '08:30 – 16:30',
    defaultStatus: 'open',
    name: {
      tr: 'Ejder 3200 Zirve',
      en: 'Ejder 3200 Summit',
      ru: 'Пик Эдждер 3200',
      ar: 'قمة إيجدر 3200',
    },
    note: {
      tr: 'Siyah & Kırmızı pist · Toz kar',
      en: 'Black & Red runs · Fresh powder',
      ru: 'Чёрная и красная трассы · Пухляк',
      ar: 'مسارات سوداء وحمراء · ثلج طازج',
    },
  },
  {
    id: 'gondol',
    code: 'GONDOLA',
    elevation: '2,650M',
    hours: '08:30 – 17:00',
    defaultStatus: 'open',
    name: {
      tr: 'Ana Gondol Teleferik',
      en: 'Main Gondola Lift',
      ru: 'Главная гондола',
      ar: 'التلفريك الرئيسي',
    },
    note: {
      tr: 'Dükkandan 7 dk yürüyüş mesafesi',
      en: '7 min walk from our shop',
      ru: '7 минут пешком от проката',
      ar: '7 دقائق سيراً من المتجر',
    },
  },
  {
    id: 'kardelen',
    code: 'LIFT 02',
    elevation: '2,620M',
    hours: '08:30 – 16:30',
    defaultStatus: 'open',
    name: {
      tr: 'Kardelen Telesiyej',
      en: 'Kardelen Chairlift',
      ru: 'Кресельный подъёмник Карделен',
      ar: 'تلفريك كارديلين',
    },
    note: {
      tr: 'Kırmızı & Mavi · Geniş carving hattı',
      en: 'Red & Blue · Wide carving corridor',
      ru: 'Красная и синяя · Широкий карвинг',
      ar: 'أحمر وأزرق · مسار واسع متعرج',
    },
  },
  {
    id: 'murat-dedeman',
    code: 'RUN 02',
    elevation: '2,780M',
    hours: '08:30 – 16:30',
    defaultStatus: 'open',
    name: {
      tr: 'Murat Dedeman Pisti',
      en: 'Murat Dedeman Run',
      ru: 'Трасса Мурата Дедемана',
      ar: 'مسار مراد ديديمان',
    },
    note: {
      tr: 'Kırmızı pist · Hızlı kesintisiz iniş',
      en: 'Red slope · Fast continuous descent',
      ru: 'Красная трасса · Скоростной спуск',
      ar: 'مسار أحمر · نزول سريع متواصل',
    },
  },
  {
    id: 'vadi-pisti',
    code: 'RUN 03',
    elevation: '2,520M',
    hours: '08:30 – 16:30',
    defaultStatus: 'open',
    name: {
      tr: 'Vadi Uzun Pist',
      en: 'Valley Long Run',
      ru: 'Длинная трасса Вади',
      ar: 'مسار الوادي الطويل',
    },
    note: {
      tr: 'Mavi & Kırmızı · Kesintisiz 12 km',
      en: 'Blue & Red · Non-stop 12 km',
      ru: 'Синяя и красная · 12 км спуск',
      ar: 'أزرق وأحمر · 12 كم متواصلة',
    },
  },
  {
    id: 'gece-kayagi',
    code: 'NIGHT',
    elevation: '2,400M',
    hours: '16:00 – 20:00',
    defaultStatus: 'night',
    name: {
      tr: 'Gece Kayağı Pisti',
      en: 'Floodlit Night Ski',
      ru: 'Ночное катание',
      ar: 'التزلج الليلي المضاء',
    },
    note: {
      tr: 'LED aydınlatmalı özel akşam seansı',
      en: 'LED-illuminated evening session',
      ru: 'Освещённая вечерняя трасса',
      ar: 'جلسة مسائية مضاءة',
    },
  },
  {
    id: 'baslangic-pisti',
    code: 'ZONE 01',
    elevation: '2,200M',
    hours: '08:30 – 17:00',
    defaultStatus: 'open',
    name: {
      tr: 'Başlangıç & Eğitim Alanı',
      en: 'Beginner & Academy Zone',
      ru: 'Учебный склон',
      ar: 'منطقة المبتدئين',
    },
    note: {
      tr: 'Yürüyen bant · İlk dersler için ideal',
      en: 'Magic carpet · Ideal for first turns',
      ru: 'Траволатор · Идеально для старта',
      ar: 'سير متحرك · مثالي للتعلم',
    },
  },
];

export const PISTE_STATUS_LABELS: Record<PisteStatusCode, Record<Lang, string>> = {
  open: { tr: 'AÇIK', en: 'OPEN', ru: 'ОТКРЫТО', ar: 'مفتوح' },
  windy: { tr: 'RÜZGARLI', en: 'WINDY', ru: 'ВЕТРЕНО', ar: 'رياح' },
  maintenance: { tr: 'BAKIMDA', en: 'MAINT.', ru: 'СЕРВИС', ar: 'صيانة' },
  night: { tr: 'GECE KAYAĞI', en: 'NIGHT SKI', ru: 'НОЧЬ 16-20', ar: 'ليلي' },
  closed: { tr: 'KAPALI', en: 'CLOSED', ru: 'ЗАКРЫТО', ar: 'مغلق' },
  unknown: { tr: 'KONTROL EDİLİYOR', en: 'CHECKING', ru: 'ПРОВЕРЯЕТСЯ', ar: 'قيد الفحص' },
};

export function resolvePisteStatuses(
  overrides?: Record<string, PisteStatusCode>,
  now = new Date(),
  lang: Lang = 'tr'
): Array<PalandokenPisteItem & { status: PisteStatusCode }> {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
  const localMinutes = hour * 60 + minute;
  const daytimeOpen = localMinutes >= 8 * 60 + 30 && localMinutes < 16 * 60 + 30;
  const nightOpen = localMinutes >= 16 * 60 && localMinutes < 20 * 60;
  const tomorrowLabel: Record<Lang, string> = {
    tr: 'Yarın 08:30',
    en: 'Tomorrow 08:30',
    ru: 'Завтра 08:30',
    ar: 'غداً 08:30',
  };

  return PALANDOKEN_PISTES.map((p) => ({
    ...p,
    hours:
      p.id === 'gece-kayagi'
        ? '16:00 – 20:00'
        : daytimeOpen
          ? '08:30 – 16:30'
          : tomorrowLabel[lang],
    status:
      overrides?.[p.id] === 'maintenance' || overrides?.[p.id] === 'windy'
        ? overrides[p.id]
        : p.id === 'gece-kayagi'
          ? nightOpen
            ? 'night'
            : 'closed'
          : daytimeOpen
            ? 'open'
            : 'closed',
  }));
}

export type PisteDifficulty = 'blue' | 'red' | 'black';

export interface PisteGearMatch {
  id: PisteDifficulty;
  packageSlug: 'economy-kayak' | 'performance-kayak' | 'pro-vip-head';
  secondarySlug: 'cocuk-set' | 'burton-snowboard';
  skill: 'beginner' | 'intermediate' | 'advanced';
  flexRange: string;
  badgeColor: string;
  pisteNames: Record<Lang, string>;
  difficultyLabel: Record<Lang, string>;
  recommendedClass: Record<Lang, string>;
  reason: Record<Lang, string>;
}

export const PALANDOKEN_PISTE_MATCHES: readonly PisteGearMatch[] = [
  {
    id: 'blue',
    packageSlug: 'economy-kayak',
    secondarySlug: 'cocuk-set',
    skill: 'beginner',
    flexRange: 'Flex 60–80',
    badgeColor: '#38BDF8',
    pisteNames: {
      tr: 'Kızılgeçit / Eğerli',
      en: 'Kızılgeçit / Eğerli',
      ru: 'Кызылгечит / Ээрли',
      ar: 'كيزيل غيتشيت / إغيرلي',
    },
    difficultyLabel: {
      tr: 'Mavi Pistler',
      en: 'Blue Runs',
      ru: 'Синие трассы',
      ar: 'المسارات الزرقاء',
    },
    recommendedClass: {
      tr: 'Ekonomi Kayak & Çocuk Seti',
      en: 'Economy Ski & Junior Set',
      ru: 'Эконом-лыжи и детский комплект',
      ar: 'طقم اقتصادي وطقم أطفال',
    },
    reason: {
      tr: 'Yumuşak dönüş tepkisi ve affedici kenar tutuşu ile akıcı gelişim sağlar.',
      en: 'Forgiving edge grip and smooth turn initiation for relaxed progression.',
      ru: 'Мягкая передача усилий и предсказуемый кант для комфортного прогресса.',
      ar: 'تحكم سلس في المنعطفات وثبات مريح لتطوير المهارة.',
    },
  },
  {
    id: 'red',
    packageSlug: 'performance-kayak',
    secondarySlug: 'burton-snowboard',
    skill: 'intermediate',
    flexRange: 'Flex 90–105',
    badgeColor: '#EF4444',
    pisteNames: {
      tr: 'Kardelen / Murat Dedeman',
      en: 'Kardelen / Murat Dedeman',
      ru: 'Карделен / Мурат Дедеман',
      ar: 'كارديلين / مراد ديديمان',
    },
    difficultyLabel: {
      tr: 'Kırmızı Pistler',
      en: 'Red Runs',
      ru: 'Красные трассы',
      ar: 'المسارات الحمراء',
    },
    recommendedClass: {
      tr: 'Performans Carving & Snowboard',
      en: 'Performance Carving & Snowboard',
      ru: 'Перформанс карвинг и сноуборд',
      ar: 'أداء عالي وسنوبورد',
    },
    reason: {
      tr: 'Titanyum çekirdek ve sertleşmiş zeminlerde yüksek hız stabilitesi sunar.',
      en: 'Titanium core delivers crisp edge hold and high-speed stability on groomed reds.',
      ru: 'Титановый сердечник даёт уверенный кант и стабильность на высокой скорости.',
      ar: 'قلب تيتانيوم يمنح ثباتاً عالياً وتحكماً دقيقاً في المنحدرات السريعة.',
    },
  },
  {
    id: 'black',
    packageSlug: 'pro-vip-head',
    secondarySlug: 'burton-snowboard',
    skill: 'advanced',
    flexRange: 'Flex 110–130',
    badgeColor: '#E2E8F0',
    pisteNames: {
      tr: 'Ejder 3200 Zirve',
      en: 'Ejder 3200 Summit',
      ru: 'Пик Эдждер 3200',
      ar: 'قمة إيجدر 3200',
    },
    difficultyLabel: {
      tr: 'Siyah Pistler',
      en: 'Black Runs',
      ru: 'Чёрные трассы',
      ar: 'المسارات السوداء',
    },
    recommendedClass: {
      tr: 'Pro VIP Head Yarış Serisi',
      en: 'Pro VIP Head Race Series',
      ru: 'Pro VIP Head Гоночная серия',
      ar: 'سلسلة سباق Pro VIP Head',
    },
    reason: {
      tr: '3.176m dik buzlu ve toz kar hatları için maksimum burulma direnci ve KERS tepkisi.',
      en: 'Maximum torsional rigidity and race-grade precision for steep 3,176m descents.',
      ru: 'Максимальная торсионная жёсткость и точность для крутых склонов 3 176 м.',
      ar: 'صلابة التواء قصوى ودقة سباق للمنحدرات الشديدة على ارتفاع 3,176 م.',
    },
  },
];
