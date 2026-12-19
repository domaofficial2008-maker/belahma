/* Single source of truth for anything the restaurant owner supplies.
   Nothing here may be invented: a null means NOT CONFIGURED and the UI says so. */

export const SUPABASE = {
  url: 'https://rkjfxxgvvhlsvpmccyxl.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJramZ4eGd2dmhsc3ZwbWNjeXhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNTg1MTAsImV4cCI6MjExMjkzNDUxMH0.xldfyycJA6nTlSdDO5P_U1anrf7MMoXVpNYaxe5IN0Q',
}

export type Nullable<T> = T | null

export const BRAND = {
  ar: 'بلحمة',
  en: 'Belahma',
  taglineAr: 'من دنيا الفحم',
  taglineEn: 'From the World of Charcoal',
  currencyAr: 'ج.م',
  currencyEn: 'EGP',
  timezone: 'Africa/Cairo',
}

/* Owner-supplied facts. All null until Adam supplies them. */
export const OWNER: {
  whatsapp: Nullable<string>
  phone: Nullable<string>
  addressAr: Nullable<string>
  addressEn: Nullable<string>
  mapsUrl: Nullable<string>
  hoursAr: Nullable<string>
  social: Record<string, Nullable<string>>
} = {
  whatsapp: null,
  phone: null,
  addressAr: null,
  addressEn: null,
  mapsUrl: null,
  hoursAr: null,
  social: { instagram: null, facebook: null, tiktok: null },
}

export const isConfigured = (v: unknown): v is string =>
  typeof v === 'string' && v.trim().length > 0

/* Deep links are only built from a real value. */
export function waLink(message: string): string | null {
  if (!isConfigured(OWNER.whatsapp)) return null
  const digits = OWNER.whatsapp.replace(/[^0-9]/g, '')
  if (digits.length < 8) return null
  return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(message)
}

export function telLink(): string | null {
  if (!isConfigured(OWNER.phone)) return null
  const digits = OWNER.phone.replace(/[^0-9+]/g, '')
  return digits.length >= 6 ? 'tel:' + digits : null
}
