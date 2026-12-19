import { SUPABASE, isConfigured, type Nullable } from '../config'

export type Category = {
  id: string
  name_ar: string
  name_en: string
  emoji: string
  color: string
  accent: string
  position: number
}

export type Item = {
  id: string
  cat: string
  name_ar: string
  name_en: string
  desc_ar: string
  desc_en: string
  price: number
  old_price: Nullable<number>
  image_url: Nullable<string>
  emoji: string
  available: boolean
  position: number
}

export type Menu = { categories: Category[]; items: Item[]; fetchedAt: number }

const CACHE = 'belahma.menu.v2'

async function rest<T>(path: string): Promise<T> {
  const res = await fetch(SUPABASE.url + '/rest/v1/' + path, {
    headers: { apikey: SUPABASE.key, Authorization: 'Bearer ' + SUPABASE.key },
  })
  if (!res.ok) throw new Error('supabase ' + res.status)
  return (await res.json()) as T
}

type Row = Record<string, unknown>
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d)
const num = (v: unknown, d = 0) => (typeof v === 'number' ? v : Number(v ?? d) || d)

export async function fetchMenu(): Promise<Menu> {
  const [cats, items] = await Promise.all([
    rest<Row[]>('categories?select=*&order=position.asc'),
    rest<Row[]>('items?select=*&order=position.asc'),
  ])

  const categories: Category[] = cats
    .filter(r => r.visible !== false)
    .map(r => ({
      id: str(r.id),
      name_ar: str(r.name_ar),
      name_en: str(r.name_en),
      emoji: str(r.emoji, '🍽️'),
      color: str(r.color_primary, '#FF5A1F'),
      accent: str(r.color_secondary, '#C9A227'),
      position: num(r.position),
    }))

  const allowed = new Set(categories.map(c => c.id))
  const menuItems: Item[] = items
    .filter(r => r.visible !== false && allowed.has(str(r.category_id)))
    .map(r => ({
      id: str(r.id),
      cat: str(r.category_id),
      name_ar: str(r.name_ar),
      name_en: str(r.name_en),
      desc_ar: str(r.description_ar),
      desc_en: str(r.description_en),
      price: num(r.price),
      old_price: r.old_price == null ? null : num(r.old_price),
      image_url: isConfigured(r.image_url) ? (r.image_url as string) : null,
      emoji: str(r.emoji, '🍖'),
      available: r.available !== false,
      position: num(r.position),
    }))
    .filter(i => i.name_ar.length > 0)

  const menu: Menu = { categories, items: menuItems, fetchedAt: Date.now() }
  try { localStorage.setItem(CACHE, JSON.stringify(menu)) } catch { /* ignore */ }
  return menu
}

export function cachedMenu(): Nullable<Menu> {
  try {
    const raw = localStorage.getItem(CACHE)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Menu
    return parsed && Array.isArray(parsed.items) && parsed.items.length ? parsed : null
  } catch { return null }
}

export function price(v: number, lang: 'ar' | 'en'): string {
  const r = Math.round(v * 100) / 100
  const body = Number.isInteger(r) ? String(r) : r.toFixed(2)
  return lang === 'ar' ? body + ' ج.م' : 'EGP ' + body
}
