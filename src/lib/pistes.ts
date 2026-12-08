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
    elevation: '3,176M',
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
};

export function resolvePisteStatuses(
  overrides?: Record<string, PisteStatusCode>
): Array<PalandokenPisteItem & { status: PisteStatusCode }> {
  return PALANDOKEN_PISTES.map((p) => ({
    ...p,
    status: overrides?.[p.id] ?? p.defaultStatus,
  }));
}
