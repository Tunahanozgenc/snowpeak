import type { Lang } from './types.ts';
import { formatCurrencyTRY, sanitizeText } from './i18n.ts';

export interface WhatsAppBookingInput {
  shopWhatsapp: string | null | undefined;
  shopName: string;
  lang: Lang;
  leadId: string;
  customerName: string;
  items: Array<{ title: string; size?: string; quantity: number }>;
  days: number;
  estimatedTotal: number | null;
  riderCount?: number;
  discountPercent?: number;
  discountAmount?: number;
  damageProtection?: boolean;
  hotelDelivery?: {
    hotelName: string;
    roomOrNote?: string;
    window?: 'morning' | 'evening';
  } | null;
  measurements?: {
    heightCm?: number;
    weightKg?: number;
    shoeSize?: number;
    skillLevel?: string;
    groupCount?: number;
  } | null;
  groupMembers?: Array<{
    heightCm: number;
    equipmentType: 'ski' | 'snowboard' | 'kids';
    size?: string;
  }>;
  refSource?: string | null;
}

export interface AdminQuickTemplate {
  key: 'ready' | 'availability' | 'location' | 'return_reminder' | 'google_review';
  label: string;
  message: string;
}

export function normalizeWhatsAppPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  if (!trimmed) return null;

  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Turkish local mobile / landline formats: 05xxxxxxxxx -> 905xxxxxxxxx, 5xxxxxxxxx -> 905xxxxxxxxx
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = `90${digits.slice(1)}`;
  } else if (digits.length === 10 && digits.startsWith('5')) {
    digits = `90${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) {
    return null;
  }

  return digits;
}

function formatShortRef(leadId: string): string {
  return sanitizeText(leadId).slice(0, 8).toUpperCase();
}

export function buildWhatsAppBookingUrl(input: WhatsAppBookingInput): string | null {
  const digits = normalizeWhatsAppPhone(input.shopWhatsapp);
  if (!digits) return null;

  const shopName = sanitizeText(input.shopName) || 'SnowPeak';
  const customerName = sanitizeText(input.customerName);
  const shortRef = formatShortRef(input.leadId);
  const days = Math.max(1, Math.trunc(input.days));

  const itemLines = input.items.map((item) => {
    const cleanTitle = sanitizeText(item.title);
    const cleanSize = item.size ? ` (${sanitizeText(item.size)})` : '';
    return `- ${cleanTitle}${cleanSize} x${item.quantity}`;
  });

  const measurementParts: string[] = [];
  if (input.measurements?.heightCm) {
    measurementParts.push(`${input.measurements.heightCm} cm`);
  }
  if (input.measurements?.weightKg) {
    measurementParts.push(`${input.measurements.weightKg} kg`);
  }
  if (input.measurements?.shoeSize) {
    measurementParts.push(`EU ${input.measurements.shoeSize}`);
  }
  if (input.measurements?.skillLevel) {
    measurementParts.push(sanitizeText(input.measurements.skillLevel));
  }
  if (input.measurements?.groupCount && input.measurements.groupCount > 1) {
    measurementParts.push(`${input.measurements.groupCount}x`);
  }

  const riderCount =
    typeof input.riderCount === 'number' && input.riderCount > 1
      ? Math.trunc(input.riderCount)
      : input.measurements?.groupCount && input.measurements.groupCount > 1
        ? Math.trunc(input.measurements.groupCount)
        : undefined;
  const discountPercent =
    typeof input.discountPercent === 'number' && input.discountPercent > 0
      ? Math.round(input.discountPercent)
      : 0;
  const discountAmount =
    typeof input.discountAmount === 'number' && input.discountAmount > 0
      ? input.discountAmount
      : 0;
  const memberDetails = (input.groupMembers ?? []).map((member, index) => {
    const equipment = input.lang === 'tr'
      ? { ski: 'Kayak', snowboard: 'Snowboard', kids: 'Çocuk seti' }[member.equipmentType]
      : input.lang === 'ru'
        ? { ski: 'лыжи', snowboard: 'сноуборд', kids: 'детский комплект' }[member.equipmentType]
        : input.lang === 'ar'
          ? { ski: 'تزلج', snowboard: 'سنوبورد', kids: 'طقم أطفال' }[member.equipmentType]
          : { ski: 'Ski', snowboard: 'Snowboard', kids: 'Kids set' }[member.equipmentType];
    const size = member.size ? ` · ${sanitizeText(member.size)}` : '';
    return input.lang === 'tr'
      ? `- Kişi ${index + 1}: ${member.heightCm} cm · ${equipment}${size}`
      : input.lang === 'ru'
        ? `- Участник ${index + 1}: ${member.heightCm} см · ${equipment}${size}`
        : input.lang === 'ar'
          ? `- الشخص ${index + 1}: ${member.heightCm} سم · ${equipment}${size}`
          : `- Person ${index + 1}: ${member.heightCm} cm · ${equipment}${size}`;
  });
  const groupHeading = input.lang === 'tr'
    ? 'Kişi bazında ekipman:'
    : input.lang === 'ru'
      ? 'Подбор по участникам:'
      : input.lang === 'ar'
        ? 'المعدات لكل شخص:'
        : 'Equipment per person:';

  const lines: string[] = [];
  if (input.lang === 'en') {
    lines.push(`Hello ${shopName}, I created a rental request (#${shortRef}).`);
    lines.push(`Name: ${customerName}`);
    lines.push(`Duration: ${days} day(s)`);
    if (riderCount) {
      lines.push(`Group size: ${riderCount} riders`);
    }
    if (memberDetails.length) lines.push(groupHeading, ...memberDetails);
    lines.push('Items:');
    lines.push(...itemLines);
    if (input.damageProtection) {
      lines.push('Add-on: Damage Protection & Unlimited Size Swap');
    }
    if (input.hotelDelivery?.hotelName) {
      const win =
        input.hotelDelivery.window === 'evening'
          ? 'Evening pickup'
          : input.hotelDelivery.window === 'morning'
            ? 'Morning drop-off'
            : '';
      const note = input.hotelDelivery.roomOrNote
        ? ` (${sanitizeText(input.hotelDelivery.roomOrNote)})`
        : '';
      lines.push(
        `Hotel delivery: ${sanitizeText(input.hotelDelivery.hotelName)}${win ? ` - ${win}` : ''}${note}`
      );
    }
    if (discountPercent > 0) {
      const savedPart =
        discountAmount > 0 ? ` (-${formatCurrencyTRY(discountAmount, 'en')})` : '';
      lines.push(`Applied savings: ${discountPercent}%${savedPart}`);
    }
    if (input.estimatedTotal !== null) {
      lines.push(`Estimated total: ${formatCurrencyTRY(input.estimatedTotal, 'en')}`);
    }
    if (measurementParts.length > 0) {
      lines.push(`Fit notes: ${measurementParts.join(', ')}`);
    }
    if (input.refSource) {
      lines.push(`Ref: ${sanitizeText(input.refSource)}`);
    }
  } else if (input.lang === 'ru') {
    lines.push(`Здравствуйте, ${shopName}! Я оформил(а) заявку на прокат (#${shortRef}).`);
    lines.push(`Имя: ${customerName}`);
    lines.push(`Срок: ${days} дн.`);
    if (riderCount) {
      lines.push(`Группа: ${riderCount} чел.`);
    }
    if (memberDetails.length) lines.push(groupHeading, ...memberDetails);
    lines.push('Снаряжение:');
    lines.push(...itemLines);
    if (input.damageProtection) {
      lines.push('Опция: Защита от повреждений и безлимитная замена размера');
    }
    if (input.hotelDelivery?.hotelName) {
      const win =
        input.hotelDelivery.window === 'evening'
          ? 'Вечерний забор'
          : input.hotelDelivery.window === 'morning'
            ? 'Утренняя доставка'
            : '';
      const note = input.hotelDelivery.roomOrNote
        ? ` (${sanitizeText(input.hotelDelivery.roomOrNote)})`
        : '';
      lines.push(
        `Доставка в отель: ${sanitizeText(input.hotelDelivery.hotelName)}${win ? ` - ${win}` : ''}${note}`
      );
    }
    if (discountPercent > 0) {
      const savedPart =
        discountAmount > 0 ? ` (-${formatCurrencyTRY(discountAmount, 'ru')})` : '';
      lines.push(`Скидка: ${discountPercent}%${savedPart}`);
    }
    if (input.estimatedTotal !== null) {
      lines.push(`Ориентировочная сумма: ${formatCurrencyTRY(input.estimatedTotal, 'ru')}`);
    }
    if (measurementParts.length > 0) {
      lines.push(`Параметры: ${measurementParts.join(', ')}`);
    }
    if (input.refSource) {
      lines.push(`Источник: ${sanitizeText(input.refSource)}`);
    }
  } else if (input.lang === 'ar') {
    lines.push(`مرحباً ${shopName}، قمت بإنشاء طلب تأجير (#${shortRef}).`);
    lines.push(`الاسم: ${customerName}`);
    lines.push(`المدة: ${days} يوم`);
    if (riderCount) {
      lines.push(`عدد الأشخاص: ${riderCount}`);
    }
    if (memberDetails.length) lines.push(groupHeading, ...memberDetails);
    lines.push('المعدات:');
    lines.push(...itemLines);
    if (input.damageProtection) {
      lines.push('إضافة: حماية من الأضرار وتبديل غير محدود للمقاس');
    }
    if (input.hotelDelivery?.hotelName) {
      const win =
        input.hotelDelivery.window === 'evening'
          ? 'استلام مسائي'
          : input.hotelDelivery.window === 'morning'
            ? 'توصيل صباحي'
            : '';
      const note = input.hotelDelivery.roomOrNote
        ? ` (${sanitizeText(input.hotelDelivery.roomOrNote)})`
        : '';
      lines.push(
        `التوصيل للفندق: ${sanitizeText(input.hotelDelivery.hotelName)}${win ? ` - ${win}` : ''}${note}`
      );
    }
    if (discountPercent > 0) {
      const savedPart =
        discountAmount > 0 ? ` (-${formatCurrencyTRY(discountAmount, 'ar')})` : '';
      lines.push(`الخصم المطبق: ${discountPercent}%${savedPart}`);
    }
    if (input.estimatedTotal !== null) {
      lines.push(`الإجمالي التقديري: ${formatCurrencyTRY(input.estimatedTotal, 'ar')}`);
    }
    if (measurementParts.length > 0) {
      lines.push(`المقاسات: ${measurementParts.join(', ')}`);
    }
    if (input.refSource) {
      lines.push(`المصدر: ${sanitizeText(input.refSource)}`);
    }
  } else {
    lines.push(`Merhaba ${shopName}, kiralama talebi oluşturdum (#${shortRef}).`);
    lines.push(`Ad: ${customerName}`);
    lines.push(`Süre: ${days} gün`);
    if (riderCount) {
      lines.push(`Grup kişi sayısı: ${riderCount} kişi`);
    }
    if (memberDetails.length) lines.push(groupHeading, ...memberDetails);
    lines.push('Ekipmanlar:');
    lines.push(...itemLines);
    if (input.damageProtection) {
      lines.push('Ek güvence: Hasar Koruması ve Sınırsız Gün İçi Beden Değişimi');
    }
    if (input.hotelDelivery?.hotelName) {
      const win =
        input.hotelDelivery.window === 'evening'
          ? 'Akşam iade alımı'
          : input.hotelDelivery.window === 'morning'
            ? 'Sabah otele teslim'
            : '';
      const note = input.hotelDelivery.roomOrNote
        ? ` (${sanitizeText(input.hotelDelivery.roomOrNote)})`
        : '';
      lines.push(
        `Otel teslimat: ${sanitizeText(input.hotelDelivery.hotelName)}${win ? ` - ${win}` : ''}${note}`
      );
    }
    if (discountPercent > 0) {
      const savedPart =
        discountAmount > 0 ? ` (-${formatCurrencyTRY(discountAmount, 'tr')})` : '';
      lines.push(`Uygulanan indirim: %${discountPercent}${savedPart}`);
    }
    if (input.estimatedTotal !== null) {
      lines.push(`Tahmini tutar: ${formatCurrencyTRY(input.estimatedTotal, 'tr')}`);
    }
    if (measurementParts.length > 0) {
      lines.push(`Ölçüler: ${measurementParts.join(', ')}`);
    }
    if (input.refSource) {
      lines.push(`Kaynak: ${sanitizeText(input.refSource)}`);
    }
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildAdminQuickTemplates(params: {
  customerName: string;
  shopName: string;
  leadId: string;
  reservationCode?: string | null;
  googleMapsUrl?: string | null;
  googleReviewUrl?: string | null;
}): AdminQuickTemplate[] {
  const name = sanitizeText(params.customerName) || 'Misafirimiz';
  const shop = sanitizeText(params.shopName) || 'SnowPeak Palandöken';
  const ref = sanitizeText(params.reservationCode) || `SP-${formatShortRef(params.leadId).slice(0, 6)}`;
  const mapsUrl =
    params.googleMapsUrl && params.googleMapsUrl.startsWith('https://')
      ? params.googleMapsUrl
      : 'https://www.google.com/maps/search/?api=1&query=SnowPeak+Palandoken+Erzurum';
  const reviewUrl =
    params.googleReviewUrl && params.googleReviewUrl.startsWith('https://')
      ? params.googleReviewUrl
      : mapsUrl;

  return [
    {
      key: 'ready',
      label: 'Ekipman Hazır ✅',
      message: `Merhaba ${name}, ${shop} atölyesinde #${ref} numaralı ekipmanlarınız ozonlanıp hazırlandı. Dükkana geldiğinizde beklemeden teslim alabilirsiniz.`,
    },
    {
      key: 'availability',
      label: 'Müsaitlik Onayı 🎿',
      message: `Merhaba ${name}, #${ref} numaralı rezervasyonunuz için seçtiğiniz tüm bedenler stoklarımızda müsaittir ve adınıza ayrılmıştır. — ${shop}`,
    },
    {
      key: 'location',
      label: 'Konum 📍',
      message: `Merhaba ${name}, ${shop} mağazamız Palandöken Gondola istasyonuna 350 m mesafededir. Konum bağlantısı: ${mapsUrl}`,
    },
    {
      key: 'return_reminder',
      label: 'İade Saati Hatırlatma ⏰',
      message: `Merhaba ${name}, #${ref} numaralı kiralama ekipmanlarınızın iade saatini hatırlatmak isteriz. 17:00 sonrası veya otel teslim alımı için bize yazabilirsiniz. — ${shop}`,
    },
    {
      key: 'google_review',
      label: 'Google Yorum İsteme ⭐',
      message: `Merhaba ${name}, ${shop} deneyiminizden memnun kaldıysanız 15 saniyenizi ayırıp Google üzerinden değerlendirmeniz bizi çok mutlu eder: ${reviewUrl}`,
    },
  ];
}

export function buildAdminReplyWhatsAppUrl(params: {
  customerPhone: string;
  customerName: string;
  shopName: string;
  leadId: string;
  lang?: Lang;
}): string | null {
  const digits = normalizeWhatsAppPhone(params.customerPhone);
  if (!digits) return null;

  const lang = params.lang ?? 'tr';
  const customerName = sanitizeText(params.customerName);
  const shopName = sanitizeText(params.shopName) || 'SnowPeak';
  const shortRef = formatShortRef(params.leadId);

  let message: string;
  if (lang === 'en') {
    message = `Hello ${customerName}, this is ${shopName} regarding your rental request #${shortRef}.`;
  } else if (lang === 'ru') {
    message = `Здравствуйте, ${customerName}! Это ${shopName} по поводу вашей заявки на прокат #${shortRef}.`;
  } else if (lang === 'ar') {
    message = `مرحباً ${customerName}، نتواصل معك من ${shopName} بخصوص طلب التأجير #${shortRef}.`;
  } else {
    message = `Merhaba ${customerName}, ${shopName} olarak #${shortRef} numaralı kiralama talebiniz için ulaşıyoruz.`;
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
