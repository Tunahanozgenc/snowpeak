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
