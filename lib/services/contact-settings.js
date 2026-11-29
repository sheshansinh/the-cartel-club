import { prisma } from '@/lib/prisma'

export const DEFAULT_CONTACT_SETTINGS = {
  address: '123 Premium Street\nCity Center',
  phone: '+91 98765 43210',
  email: 'hello@thecartelclub.com',
  instagram: '@thecartelclub',
  instagramUrl: 'https://instagram.com/thecartelclub',
  openingHours: 'Mon - Thu: 12 PM - 11 PM\nFri - Sat: 12 PM - 1 AM\nSunday: 2 PM - 10 PM',
  googleMapsEmbedUrl: '',
  googleMapsLink: '',
}

function extractIframeSrc(raw) {
  const val = String(raw || '').trim()
  if (!val) return ''
  const srcMatch = val.match(/src=["']([^"']+)["']/i)
  if (srcMatch?.[1]) return srcMatch[1].trim()
  return val
}

async function ensureContactSettingsTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS contact_settings (
      id VARCHAR(32) PRIMARY KEY,
      address TEXT NOT NULL,
      phone VARCHAR(64) NOT NULL,
      email VARCHAR(191) NOT NULL,
      instagram VARCHAR(191) NOT NULL,
      instagramUrl VARCHAR(512) NOT NULL,
      openingHours TEXT NOT NULL,
      googleMapsEmbedUrl TEXT NOT NULL,
      googleMapsLink VARCHAR(512) NOT NULL,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `)
}

export async function getContactSettings() {
  try {
    await ensureContactSettingsTable()
    const rows = await prisma.$queryRawUnsafe(
      `SELECT address, phone, email, instagram, instagramUrl, openingHours, googleMapsEmbedUrl, googleMapsLink FROM contact_settings WHERE id = 'default' LIMIT 1`
    )
    if (Array.isArray(rows) && rows.length > 0) {
      const r = rows[0]
      return {
        address: String(r.address || DEFAULT_CONTACT_SETTINGS.address),
        phone: String(r.phone || DEFAULT_CONTACT_SETTINGS.phone),
        email: String(r.email || DEFAULT_CONTACT_SETTINGS.email),
        instagram: String(r.instagram || DEFAULT_CONTACT_SETTINGS.instagram),
        instagramUrl: String(r.instagramUrl || DEFAULT_CONTACT_SETTINGS.instagramUrl),
        openingHours: String(r.openingHours || DEFAULT_CONTACT_SETTINGS.openingHours),
        googleMapsEmbedUrl: String(r.googleMapsEmbedUrl || ''),
        googleMapsLink: String(r.googleMapsLink || ''),
      }
    }

    await prisma.$executeRawUnsafe(
      `INSERT IGNORE INTO contact_settings (id, address, phone, email, instagram, instagramUrl, openingHours, googleMapsEmbedUrl, googleMapsLink) VALUES ('default', ?, ?, ?, ?, ?, ?, '', '')`,
      DEFAULT_CONTACT_SETTINGS.address,
      DEFAULT_CONTACT_SETTINGS.phone,
      DEFAULT_CONTACT_SETTINGS.email,
      DEFAULT_CONTACT_SETTINGS.instagram,
      DEFAULT_CONTACT_SETTINGS.instagramUrl,
      DEFAULT_CONTACT_SETTINGS.openingHours
    )
    return { ...DEFAULT_CONTACT_SETTINGS }
  } catch (err) {
    console.warn('[contact-settings] fallback to defaults:', err?.message)
    return { ...DEFAULT_CONTACT_SETTINGS }
  }
}

export async function saveContactSettings(input = {}) {
  await ensureContactSettingsTable()
  const current = await getContactSettings()
  const next = {
    address: input.address !== undefined ? String(input.address) : current.address,
    phone: input.phone !== undefined ? String(input.phone).trim() : current.phone,
    email: input.email !== undefined ? String(input.email).trim() : current.email,
    instagram: input.instagram !== undefined ? String(input.instagram).trim() : current.instagram,
    instagramUrl: input.instagramUrl !== undefined ? String(input.instagramUrl).trim() : current.instagramUrl,
    openingHours: input.openingHours !== undefined ? String(input.openingHours) : current.openingHours,
    googleMapsEmbedUrl:
      input.googleMapsEmbedUrl !== undefined
        ? extractIframeSrc(input.googleMapsEmbedUrl)
        : current.googleMapsEmbedUrl,
    googleMapsLink:
      input.googleMapsLink !== undefined
        ? String(input.googleMapsLink).trim()
        : current.googleMapsLink,
  }

  await prisma.$executeRawUnsafe(
    `INSERT INTO contact_settings (id, address, phone, email, instagram, instagramUrl, openingHours, googleMapsEmbedUrl, googleMapsLink)
     VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       address = VALUES(address),
       phone = VALUES(phone),
       email = VALUES(email),
       instagram = VALUES(instagram),
       instagramUrl = VALUES(instagramUrl),
       openingHours = VALUES(openingHours),
       googleMapsEmbedUrl = VALUES(googleMapsEmbedUrl),
       googleMapsLink = VALUES(googleMapsLink)`,
    next.address,
    next.phone,
    next.email,
    next.instagram,
    next.instagramUrl,
    next.openingHours,
    next.googleMapsEmbedUrl,
    next.googleMapsLink
  )

  return next
}
