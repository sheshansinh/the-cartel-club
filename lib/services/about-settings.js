import { prisma } from '@/lib/prisma'

export const DEFAULT_ABOUT_SETTINGS = {
  heroTitle: 'OUR STORY',
  heroSubtitle:
    'More than just a pool hall. A destination for those who appreciate the art of billiards.',
  storyImageUrl: '/images/logo.jpg',
  storyHeading: 'The Beginning',
  storyParagraph1:
    'The Cartel Club was born from a simple idea: create a space where billiards enthusiasts could experience the game at its finest. We envisioned a place that combines professional-grade equipment with a sophisticated atmosphere.',
  storyParagraph2:
    "Since opening our doors, we've welcomed thousands of players — from beginners learning their first shot to seasoned competitors honing their skills.",
  philosophyHeading: 'Our Philosophy',
  philosophySubtitle:
    'We believe that every shot tells a story. Our mission is to provide the perfect canvas for those stories—a space where skill meets style, and competition meets camaraderie.',
  pillars: [
    {
      title: 'Quality',
      desc: 'Professional equipment maintained to tournament standards.',
    },
    {
      title: 'Atmosphere',
      desc: 'A sophisticated environment that enhances the gaming experience.',
    },
    {
      title: 'Community',
      desc: 'A welcoming space for players of all skill levels.',
    },
  ],
  ctaHeading: 'Experience It Yourself',
  ctaSubtitle:
    'The best way to understand The Cartel Club is to visit us. Book your table today.',
  ctaButtonText: 'Book Your Table',
}

async function ensureAboutSettingsTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS about_settings (
      id VARCHAR(32) PRIMARY KEY,
      contentJson LONGTEXT NOT NULL,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `)
}

export async function getAboutSettings() {
  try {
    await ensureAboutSettingsTable()
    const rows = await prisma.$queryRawUnsafe(
      `SELECT contentJson FROM about_settings WHERE id = 'default' LIMIT 1`
    )
    if (Array.isArray(rows) && rows.length > 0 && rows[0].contentJson) {
      const parsed = JSON.parse(rows[0].contentJson)
      return {
        ...DEFAULT_ABOUT_SETTINGS,
        ...parsed,
        pillars: Array.isArray(parsed.pillars)
          ? parsed.pillars
          : DEFAULT_ABOUT_SETTINGS.pillars,
      }
    }

    await prisma.$executeRawUnsafe(
      `INSERT IGNORE INTO about_settings (id, contentJson) VALUES ('default', ?)`,
      JSON.stringify(DEFAULT_ABOUT_SETTINGS)
    )
    return { ...DEFAULT_ABOUT_SETTINGS }
  } catch (err) {
    console.warn('[about-settings] fallback to defaults:', err?.message)
    return { ...DEFAULT_ABOUT_SETTINGS }
  }
}

export async function saveAboutSettings(input = {}) {
  await ensureAboutSettingsTable()
  const current = await getAboutSettings()
  const cleanPillars = Array.isArray(input.pillars)
    ? input.pillars
        .map((p) => ({
          title: String(p?.title || '').trim(),
          desc: String(p?.desc || '').trim(),
        }))
        .filter((p) => p.title || p.desc)
    : current.pillars

  const next = {
    heroTitle: String(input.heroTitle ?? current.heroTitle).trim() || DEFAULT_ABOUT_SETTINGS.heroTitle,
    heroSubtitle: String(input.heroSubtitle ?? current.heroSubtitle).trim(),
    storyImageUrl: String(input.storyImageUrl ?? current.storyImageUrl).trim() || '/images/logo.jpg',
    storyHeading: String(input.storyHeading ?? current.storyHeading).trim(),
    storyParagraph1: String(input.storyParagraph1 ?? current.storyParagraph1).trim(),
    storyParagraph2: String(input.storyParagraph2 ?? current.storyParagraph2).trim(),
    philosophyHeading: String(input.philosophyHeading ?? current.philosophyHeading).trim(),
    philosophySubtitle: String(input.philosophySubtitle ?? current.philosophySubtitle).trim(),
    pillars: cleanPillars,
    ctaHeading: String(input.ctaHeading ?? current.ctaHeading).trim(),
    ctaSubtitle: String(input.ctaSubtitle ?? current.ctaSubtitle).trim(),
    ctaButtonText: String(input.ctaButtonText ?? current.ctaButtonText).trim() || 'Book Your Table',
  }

  await prisma.$executeRawUnsafe(
    `INSERT INTO about_settings (id, contentJson)
     VALUES ('default', ?)
     ON DUPLICATE KEY UPDATE contentJson = VALUES(contentJson)`,
    JSON.stringify(next)
  )

  return next
}
