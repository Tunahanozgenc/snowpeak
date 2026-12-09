import { getAnonClient } from './supabase.ts';
import type { Lang } from './types.ts';

export type InstructorDiscipline = 'ski' | 'snowboard' | 'both' | 'kids';

export interface ShopInstructorRecord {
  id: string;
  shop_id: string;
  full_name: string;
  slug: string;
  photo_url: string | null;
  discipline: InstructorDiscipline;
  certification: string | null;
  experience_years: number;
  languages: string[];
  bio_tr: string | null;
  bio_en: string | null;
  bio_ru: string | null;
  bio_ar: string | null;
  hourly_rate_try: number | null;
  phone: string | null;
  whatsapp: string | null;
  instagram: string | null;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export async function getActiveInstructors(shopId: string): Promise<ShopInstructorRecord[]> {
  try {
    const anon = getAnonClient();
    const rows = await anon.select<ShopInstructorRecord>('shop_instructors', {
      eq: { shop_id: shopId, is_active: true },
      order: 'sort_order.asc,created_at.asc',
    });
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export function pickInstructorBio(rec: ShopInstructorRecord, lang: Lang): string {
  const map: Record<Lang, string | null> = {
    tr: rec.bio_tr,
    en: rec.bio_en,
    ru: rec.bio_ru,
    ar: rec.bio_ar,
  };
  return (map[lang] || rec.bio_tr || rec.bio_en || rec.bio_ru || rec.bio_ar || '').trim();
}

export const ANONYMOUS_INSTRUCTOR_AVATAR = '/images/instructors/anonymous-instructor.jpg';

export function resolveInstructorPhoto(photoUrl: string | null | undefined): string {
  const clean = photoUrl?.trim();
  return clean ? clean : ANONYMOUS_INSTRUCTOR_AVATAR;
}

export function localizeCertification(cert: string | null | undefined, lang: Lang): string {
  if (!cert) return '';
  const clean = cert.trim();
  if (lang === 'tr') return clean;
  if (clean === 'TDF 3. Kademe Kayak Eğitmeni') {
    return lang === 'en'
      ? 'TDF Level 3 Alpine Ski Coach'
      : lang === 'ru'
        ? 'TDF 3-я категория · Горные лыжи'
        : 'مدرب تزلج معتمد TDF المستوى 3';
  }
  if (clean === 'TDF 2. Kademe Snowboard & Freeride') {
    return lang === 'en'
      ? 'TDF Level 2 Snowboard & Freeride'
      : lang === 'ru'
        ? 'TDF 2-я категория · Сноуборд и фрирайд'
        : 'مدرب سنوبورد معتمد TDF المستوى 2';
  }
  if (clean === 'TDF 2. Kademe Çocuk & Başlangıç') {
    return lang === 'en'
      ? 'TDF Level 2 Kids & Beginner Coach'
      : lang === 'ru'
        ? 'TDF 2-я категория · Дети и новички'
        : 'مدرب أطفال ومبتدئين TDF المستوى 2';
  }
  if (clean === 'TDF 2. Kademe Freeride & Kayak/Snowboard') {
    return lang === 'en'
      ? 'TDF Level 2 Freeride & Ski/Snowboard'
      : lang === 'ru'
        ? 'TDF 2-я категория · Фрирайд, лыжи и сноуборд'
        : 'مدرب فري رايد وتزلج وسنوبورد TDF المستوى 2';
  }
  return clean;
}

export const INSTRUCTOR_DISCIPLINE_LABELS: Record<InstructorDiscipline, Record<Lang, string>> = {
  ski: {
    tr: 'Kayak Eğitmeni',
    en: 'Ski Instructor',
    ru: 'Инструктор по лыжам',
    ar: 'مدرب تزلج',
  },
  snowboard: {
    tr: 'Snowboard Eğitmeni',
    en: 'Snowboard Instructor',
    ru: 'Инструктор по сноуборду',
    ar: 'مدرب سنوبورد',
  },
  both: {
    tr: 'Kayak & Snowboard',
    en: 'Ski & Snowboard',
    ru: 'Лыжи и сноуборд',
    ar: 'تزلج وسنوبورد',
  },
  kids: {
    tr: 'Çocuk & Başlangıç Uzmanı',
    en: 'Kids & Beginner Specialist',
    ru: 'Детский инструктор',
    ar: 'مدرب أطفال ومبتدئين',
  },
};
