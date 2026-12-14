import { z } from 'zod';

const PHONE_REGEX = /^\+?[0-9\s().-]{10,20}$/;
const REF_CODE_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const COUPON_CODE_REGEX = /^[A-Z0-9-]{4,32}$/;

const phoneSchema = z
  .string()
  .trim()
  .min(10)
  .max(20)
  .regex(PHONE_REGEX, 'Invalid phone number format')
  .refine((val) => {
    const digits = val.replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15;
  }, 'Phone number must contain 10 to 15 digits');

const personNameSchema = z
  .string()
  .trim()
  .min(2)
  .max(100);

const optionalTurnstileSchema = z.string().trim().max(2048).optional();

export const leadItemInputSchema = z
  .object({
    productId: z.uuid(),
    variantId: z.uuid().optional(),
    quantity: z.number().int().min(1).max(20),
  })
  .strict();

export const leadMeasurementsSchema = z
  .object({
    heightCm: z.number().int().min(80).max(230).optional(),
    weightKg: z.number().int().min(15).max(200).optional(),
    shoeSize: z.number().int().min(20).max(52).optional(),
  })
  .strict();

export const leadParticipantSchema = z.object({
  heightCm: z.number().int().min(80).max(230),
  equipmentType: z.enum(['ski', 'snowboard', 'kids']),
  productId: z.uuid(),
  variantId: z.uuid().optional(),
  addonProductIds: z.array(z.uuid()).max(10).default([]),
}).strict();

export const hotelDeliveryInputSchema = z
  .object({
    enabled: z.boolean(),
    hotelName: z.string().trim().max(120).optional(),
    roomOrNote: z.string().trim().max(200).optional(),
    window: z.enum(['morning', 'evening']).optional(),
  })
  .strict()
  .refine((v) => !v.enabled || (v.hotelName?.trim().length ?? 0) >= 2, {
    message: 'Hotel name is required when hotel delivery is enabled',
    path: ['hotelName'],
  });

export const leadInputSchema = z
  .object({
    customerName: personNameSchema,
    customerPhone: phoneSchema,
    isStudent: z.boolean().default(false),
    kvkkConsent: z.literal(true),
    marketingConsent: z.boolean(),
    days: z.number().int().min(1).max(60),
    items: z.array(leadItemInputSchema).max(20).default([]),
    participants: z.array(leadParticipantSchema).min(1).max(20).optional(),
    groupDiscountPercent: z.number().int().min(0).max(50).optional(),
    measurements: leadMeasurementsSchema.nullable().optional(),
    couponCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(COUPON_CODE_REGEX, 'Invalid coupon code format')
      .optional(),
    riderCount: z.number().int().min(1).max(20).optional(),
    damageProtection: z.boolean().optional(),
    hotelDelivery: hotelDeliveryInputSchema.nullable().optional(),
    selectedPiste: z.enum(['blue', 'red', 'black']).optional(),
    turnstileToken: optionalTurnstileSchema,
  })
  .strict()
  .refine((value) => value.items.length > 0 || (value.participants?.length ?? 0) > 0, {
    message: 'At least one item or group participant is required',
    path: ['items'],
  });

export const couponInputSchema = z
  .object({
    fullName: personNameSchema,
    phone: phoneSchema,
    isStudent: z.boolean().default(false),
    kvkkConsent: z.literal(true),
    marketingConsent: z.boolean(),
    turnstileToken: optionalTurnstileSchema,
  })
  .strict();

export const refVisitSchema = z
  .object({
    refCode: z.string().trim().regex(REF_CODE_REGEX, 'Invalid ref code'),
    turnstileToken: optionalTurnstileSchema,
  })
  .strict();

export const pushSubscribeSchema = z
  .object({
    endpoint: z.url().max(2048),
    keys: z
      .object({
        p256dh: z.string().trim().min(10).max(512),
        auth: z.string().trim().min(6).max(256),
      })
      .strict(),
    deviceType: z.enum(['ios', 'android', 'desktop']).default('desktop'),
    turnstileToken: optionalTurnstileSchema,
  })
  .strict();

export const adminLoginSchema = z
  .object({
    email: z.email().max(200),
    password: z.string().min(6).max(200),
  })
  .strict();

export const leadStatusUpdateSchema = z
  .object({
    id: z.uuid(),
    status: z.enum(['pending', 'contacted', 'active', 'returned', 'cancelled']),
  })
  .strict();

export const leadOperationsPatchSchema = z
  .object({
    id: z.uuid(),
    status: z.enum(['pending', 'contacted', 'active', 'returned', 'cancelled']).optional(),
    equipmentSerialNo: z.string().trim().max(120).nullable().optional(),
    depositNote: z.string().trim().max(240).nullable().optional(),
  })
  .strict()
  .refine(
    (v) => v.status !== undefined || v.equipmentSerialNo !== undefined || v.depositNote !== undefined,
    'At least one field is required'
  );

export const referralCreateSchema = z
  .object({
    refCode: z.string().trim().regex(REF_CODE_REGEX, 'Invalid ref code'),
    kind: z.enum(['hotel', 'instagram', 'other']).default('hotel'),
    label: z.string().trim().min(1).max(100),
  })
  .strict();

const localizedTitleSchema = z
  .object({
    tr: z.string().trim().min(1).max(160),
    en: z.string().trim().max(160).optional(),
    ar: z.string().trim().max(160).optional(),
  })
  .strict();

export const campaignInputSchema = z
  .object({
    title: localizedTitleSchema,
    discountPercent: z.number().int().min(0).max(100),
    isMembersOnly: z.boolean().default(false),
    isActive: z.boolean().default(false),
    validUntil: z.iso.datetime({ offset: true }).nullable().optional(),
  })
  .strict();

export const campaignPatchSchema = z
  .object({
    id: z.uuid(),
    title: localizedTitleSchema.optional(),
    discountPercent: z.number().int().min(0).max(100).optional(),
    isMembersOnly: z.boolean().optional(),
    isActive: z.boolean().optional(),
    validUntil: z.iso.datetime({ offset: true }).nullable().optional(),
  })
  .strict();

const imagesSchema = z.array(z.string().trim().max(500)).max(6).optional();

export const productPatchSchema = z
  .object({
    id: z.uuid(),
    isAvailable: z.boolean().optional(),
    priceDaily: z.number().min(0).max(100000).optional(),
    isFeatured: z.boolean().optional(),
    images: imagesSchema,
    variantUpdates: z
      .array(
        z
          .object({
            id: z.uuid(),
            stockCount: z.number().int().min(0).max(10000),
          })
          .strict()
      )
      .max(50)
      .optional(),
  })
  .strict();

export const productCreateSchema = z
  .object({
    category: z.enum(['rental', 'sale', 'addon']),
    title: localizedTitleSchema,
    description: z
      .object({
        tr: z.string().trim().max(1000).optional(),
        en: z.string().trim().max(1000).optional(),
        ar: z.string().trim().max(1000).optional(),
      })
      .strict()
      .nullable()
      .optional(),
    priceDaily: z.number().min(0).max(100000),
    isAvailable: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    images: imagesSchema,
  })
  .strict();

export const shopFeaturesPatchSchema = z
  .object({
    arabic: z.boolean().optional(),
    wizard: z.boolean().optional(),
    coupons: z.boolean().optional(),
    weather: z.boolean().optional(),
    push: z.boolean().optional(),
    show_prices: z.boolean().optional(),
  })
  .strict();

export const couponRedeemSchema = z
  .object({
    id: z.uuid().optional(),
    code: z.string().trim().toUpperCase().regex(COUPON_CODE_REGEX).optional(),
    leadId: z.uuid().nullable().optional(),
  })
  .strict()
  .refine((val) => Boolean(val.id || val.code), 'Either id or code is required');

export const adminPushSendSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    body: z.string().trim().min(1).max(240).optional(),
  })
  .strict();

export type LeadInput = z.infer<typeof leadInputSchema>;
export type CouponInput = z.infer<typeof couponInputSchema>;
export type RefVisitInput = z.infer<typeof refVisitSchema>;
export type PushSubscribeInput = z.infer<typeof pushSubscribeSchema>;
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type LeadStatusUpdateInput = z.infer<typeof leadStatusUpdateSchema>;
export type LeadOperationsPatchInput = z.infer<typeof leadOperationsPatchSchema>;
export type ReferralCreateInput = z.infer<typeof referralCreateSchema>;
export type CampaignInput = z.infer<typeof campaignInputSchema>;
export type CampaignPatchInput = z.infer<typeof campaignPatchSchema>;
export type ProductPatchInput = z.infer<typeof productPatchSchema>;
export type ShopFeaturesPatchInput = z.infer<typeof shopFeaturesPatchSchema>;

export function normalizeIban(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

export function isValidIban(raw: string): boolean {
  const compact = normalizeIban(raw);
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$/.test(compact)) {
    return false;
  }
  if (compact.startsWith('TR')) {
    return /^TR[0-9]{24}$/.test(compact);
  }
  return true;
}
