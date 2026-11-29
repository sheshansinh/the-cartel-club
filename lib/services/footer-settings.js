import { prisma } from '@/lib/prisma'

export const DEFAULT_FOOTER_SETTINGS = {
  brandName: 'THE CARTEL CLUB',
  tagline: 'The Cartel Club — Premium Pool & Snooker Lounge. Where Every Shot Tells a Story.',
  quickLinks: [
    { label: 'About Us', href: '/about' },
    { label: 'Gallery', href: '/gallery' },
    { label: 'Book Your Table', href: '#book-modal' },
    { label: 'Contact', href: '/contact' },
  ],
  phone: '+91 98765 43210',
  email: 'hello@thecartelclub.com',
  address: '123 Premium Street, City Center',
  openingHours: [
    'Mon - Thu: 12 PM - 11 PM',
    'Fri - Sat: 12 PM - 1 AM',
    'Sunday: 2 PM - 10 PM',
  ],
  copyrightText: '© 2026 The Cartel Club. All rights reserved.',
  socialLinks: [
    { platform: 'instagram', label: 'Instagram', url: '#' },
    { platform: 'facebook', label: 'Facebook', url: '#' },
  ],
}

let tableEnsured = false

async function ensureFooterTable() {
  if (tableEnsured) return
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS footer_settings (
      id INT PRIMARY KEY,
      contentJson LONGTEXT NOT NULL,
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
    )
  `)
  tableEnsured = true
}

function normalizeText(value, fallback = '') {
  if (typeof value !== 'string') return fallback
  return value.trim()
}

function normalizeQuickLinks(links) {
  if (!Array.isArray(links)) return DEFAULT_FOOTER_SETTINGS.quickLinks
  const cleaned = links
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      label: normalizeText(item.label),
      href: normalizeText(item.href, '#'),
    }))
    .filter((item) => item.label)
  return cleaned
}

function normalizeHours(hours) {
  if (!Array.isArray(hours)) return DEFAULT_FOOTER_SETTINGS.openingHours
  return hours
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
}

function normalizeSocialLinks(links) {
  if (!Array.isArray(links)) return DEFAULT_FOOTER_SETTINGS.socialLinks
  const allowedPlatforms = new Set([
    'instagram',
    'facebook',
    'linkedin',
    'youtube',
    'twitter',
    'whatsapp',
    'globe',
  ])
  return links
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const rawPlatform = normalizeText(item.platform, 'globe').toLowerCase()
      const platform = allowedPlatforms.has(rawPlatform) ? rawPlatform : 'globe'
      return {
        platform,
        label: normalizeText(item.label) || platform.charAt(0).toUpperCase() + platform.slice(1),
        url: normalizeText(item.url, '#'),
      }
    })
    .filter((item) => item.label || item.url)
}

export function normalizeFooterSettings(input = {}) {
  return {
    brandName: normalizeText(input.brandName, DEFAULT_FOOTER_SETTINGS.brandName) || DEFAULT_FOOTER_SETTINGS.brandName,
    tagline: normalizeText(input.tagline, DEFAULT_FOOTER_SETTINGS.tagline),
    quickLinks: normalizeQuickLinks(input.quickLinks),
    phone: normalizeText(input.phone, DEFAULT_FOOTER_SETTINGS.phone),
    email: normalizeText(input.email, DEFAULT_FOOTER_SETTINGS.email),
    address: normalizeText(input.address, DEFAULT_FOOTER_SETTINGS.address),
    openingHours: normalizeHours(input.openingHours),
    copyrightText: normalizeText(input.copyrightText, DEFAULT_FOOTER_SETTINGS.copyrightText),
    socialLinks: normalizeSocialLinks(input.socialLinks),
  }
}

export async function getFooterSettings() {
  await ensureFooterTable()
  const rows = await prisma.$queryRawUnsafe(
    'SELECT contentJson FROM footer_settings WHERE id = 1 LIMIT 1'
  )

  if (!Array.isArray(rows) || rows.length === 0) {
    return DEFAULT_FOOTER_SETTINGS
  }

  try {
    const parsed = JSON.parse(rows[0].contentJson)
    return normalizeFooterSettings(parsed)
  } catch {
    return DEFAULT_FOOTER_SETTINGS
  }
}

export async function saveFooterSettings(input) {
  await ensureFooterTable()
  const normalized = normalizeFooterSettings(input)
  const json = JSON.stringify(normalized)

  await prisma.$executeRawUnsafe(
    `INSERT INTO footer_settings (id, contentJson)
     VALUES (1, ?)
     ON DUPLICATE KEY UPDATE contentJson = VALUES(contentJson)`,
    json
  )

  return normalized
}

export async function resetFooterSettings() {
  return saveFooterSettings(DEFAULT_FOOTER_SETTINGS)
}
