import { prisma } from '@/lib/prisma'

export const DEFAULT_FRAME_SETTINGS = {
  poolFrameMins: 20,
  poolFramePrice: 70,
  snookerFrameMins: 25,
  snookerFramePrice: 130,
  frameGraceMins: 5,
  frameOvertimeRate: 5,
  rdPricePerMin: 5,
  loyaltyWindowEnabled: false,
  loyaltyStartTime: '12:00',
  loyaltyEndTime: '18:00',
}

async function ensureFrameSettingsTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS frame_settings (
      id VARCHAR(32) PRIMARY KEY,
      poolFrameMins INT NOT NULL DEFAULT 20,
      poolFramePrice DECIMAL(10,2) NOT NULL DEFAULT 70.00,
      snookerFrameMins INT NOT NULL DEFAULT 25,
      snookerFramePrice DECIMAL(10,2) NOT NULL DEFAULT 130.00,
      frameGraceMins INT NOT NULL DEFAULT 5,
      frameOvertimeRate DECIMAL(10,2) NOT NULL DEFAULT 5.00,
      rdPricePerMin DECIMAL(10,2) NOT NULL DEFAULT 5.00,
      loyaltyWindowEnabled TINYINT(1) NOT NULL DEFAULT 0,
      loyaltyStartTime VARCHAR(10) NOT NULL DEFAULT '12:00',
      loyaltyEndTime VARCHAR(10) NOT NULL DEFAULT '18:00',
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `)
  const alterStatements = [
    `ALTER TABLE frame_settings ADD COLUMN rdPricePerMin DECIMAL(10,2) NOT NULL DEFAULT 5.00`,
    `ALTER TABLE frame_settings ADD COLUMN loyaltyWindowEnabled TINYINT(1) NOT NULL DEFAULT 0`,
    `ALTER TABLE frame_settings ADD COLUMN loyaltyStartTime VARCHAR(10) NOT NULL DEFAULT '12:00'`,
    `ALTER TABLE frame_settings ADD COLUMN loyaltyEndTime VARCHAR(10) NOT NULL DEFAULT '18:00'`,
  ]
  for (const sql of alterStatements) {
    try {
      await prisma.$executeRawUnsafe(sql)
    } catch {
      // Column already exists
    }
  }
}

export async function getFrameSettings() {
  try {
    await ensureFrameSettingsTable()
    const rows = await prisma.$queryRawUnsafe(
      `SELECT poolFrameMins, poolFramePrice, snookerFrameMins, snookerFramePrice, frameGraceMins, frameOvertimeRate, rdPricePerMin, loyaltyWindowEnabled, loyaltyStartTime, loyaltyEndTime FROM frame_settings WHERE id = 'default' LIMIT 1`
    )
    if (Array.isArray(rows) && rows.length > 0) {
      const r = rows[0]
      return {
        poolFrameMins: Number(r.poolFrameMins ?? DEFAULT_FRAME_SETTINGS.poolFrameMins),
        poolFramePrice: Number(r.poolFramePrice ?? DEFAULT_FRAME_SETTINGS.poolFramePrice),
        snookerFrameMins: Number(r.snookerFrameMins ?? DEFAULT_FRAME_SETTINGS.snookerFrameMins),
        snookerFramePrice: Number(r.snookerFramePrice ?? DEFAULT_FRAME_SETTINGS.snookerFramePrice),
        frameGraceMins: Number(r.frameGraceMins ?? DEFAULT_FRAME_SETTINGS.frameGraceMins),
        frameOvertimeRate: Number(r.frameOvertimeRate ?? DEFAULT_FRAME_SETTINGS.frameOvertimeRate),
        rdPricePerMin: Number(r.rdPricePerMin ?? DEFAULT_FRAME_SETTINGS.rdPricePerMin),
        loyaltyWindowEnabled: Boolean(r.loyaltyWindowEnabled),
        loyaltyStartTime: String(r.loyaltyStartTime || DEFAULT_FRAME_SETTINGS.loyaltyStartTime),
        loyaltyEndTime: String(r.loyaltyEndTime || DEFAULT_FRAME_SETTINGS.loyaltyEndTime),
      }
    }
    await prisma.$executeRawUnsafe(
      `INSERT IGNORE INTO frame_settings (id, poolFrameMins, poolFramePrice, snookerFrameMins, snookerFramePrice, frameGraceMins, frameOvertimeRate, rdPricePerMin, loyaltyWindowEnabled, loyaltyStartTime, loyaltyEndTime) VALUES ('default', 20, 70.00, 25, 130.00, 5, 5.00, 5.00, 0, '12:00', '18:00')`
    )
    return { ...DEFAULT_FRAME_SETTINGS }
  } catch (err) {
    console.warn('[frame-settings] fallback to defaults:', err?.message)
    return { ...DEFAULT_FRAME_SETTINGS }
  }
}

export async function saveFrameSettings(input = {}) {
  await ensureFrameSettingsTable()
  const current = await getFrameSettings()
  const next = {
    poolFrameMins: Math.max(1, Math.round(Number(input.poolFrameMins ?? current.poolFrameMins))),
    poolFramePrice: Math.max(0, Number(input.poolFramePrice ?? current.poolFramePrice)),
    snookerFrameMins: Math.max(1, Math.round(Number(input.snookerFrameMins ?? current.snookerFrameMins))),
    snookerFramePrice: Math.max(0, Number(input.snookerFramePrice ?? current.snookerFramePrice)),
    frameGraceMins: Math.max(0, Math.round(Number(input.frameGraceMins ?? current.frameGraceMins))),
    frameOvertimeRate: Math.max(0, Number(input.frameOvertimeRate ?? current.frameOvertimeRate)),
    rdPricePerMin: Math.max(0, Number(input.rdPricePerMin ?? current.rdPricePerMin)),
    loyaltyWindowEnabled:
      input.loyaltyWindowEnabled !== undefined
        ? Boolean(input.loyaltyWindowEnabled)
        : current.loyaltyWindowEnabled,
    loyaltyStartTime: String(input.loyaltyStartTime || current.loyaltyStartTime || '12:00').slice(0, 5),
    loyaltyEndTime: String(input.loyaltyEndTime || current.loyaltyEndTime || '18:00').slice(0, 5),
  }

  await prisma.$executeRawUnsafe(
    `INSERT INTO frame_settings (id, poolFrameMins, poolFramePrice, snookerFrameMins, snookerFramePrice, frameGraceMins, frameOvertimeRate, rdPricePerMin, loyaltyWindowEnabled, loyaltyStartTime, loyaltyEndTime)
     VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       poolFrameMins = VALUES(poolFrameMins),
       poolFramePrice = VALUES(poolFramePrice),
       snookerFrameMins = VALUES(snookerFrameMins),
       snookerFramePrice = VALUES(snookerFramePrice),
       frameGraceMins = VALUES(frameGraceMins),
       frameOvertimeRate = VALUES(frameOvertimeRate),
       rdPricePerMin = VALUES(rdPricePerMin),
       loyaltyWindowEnabled = VALUES(loyaltyWindowEnabled),
       loyaltyStartTime = VALUES(loyaltyStartTime),
       loyaltyEndTime = VALUES(loyaltyEndTime)`,
    next.poolFrameMins,
    next.poolFramePrice,
    next.snookerFrameMins,
    next.snookerFramePrice,
    next.frameGraceMins,
    next.frameOvertimeRate,
    next.rdPricePerMin,
    next.loyaltyWindowEnabled ? 1 : 0,
    next.loyaltyStartTime,
    next.loyaltyEndTime
  )

  return next
}

function toMinutesOfDay(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return null
  const [hStr, mStr] = hhmm.trim().split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  return h * 60 + m
}

export function isTimeWithinLoyaltyWindow(timeHHMM, settings) {
  if (!settings?.loyaltyWindowEnabled) return true
  const startM = toMinutesOfDay(settings.loyaltyStartTime || '12:00')
  const endM = toMinutesOfDay(settings.loyaltyEndTime || '18:00')
  const targetM = toMinutesOfDay(timeHHMM)
  if (startM === null || endM === null || targetM === null) return true
  if (startM <= endM) {
    return targetM >= startM && targetM <= endM
  }
  // Overnight window (e.g. 22:00 to 02:00)
  return targetM >= startM || targetM <= endM
}

export function parseSnookerRDFromNotes(notes) {
  if (!notes) return null
  const match = String(notes).match(/\[SNOOKER_GAME:RD,rate=([\d.]+)\]/i)
  if (!match) return null
  return { ratePerMin: Number(match[1]) }
}

export function parsePauseMetaFromNotes(notes) {
  const str = String(notes || '')
  const atMatch = str.match(/\[PAUSED_AT:(\d+)\]/i)
  const msMatch = str.match(/\[PAUSED_MS:(\d+)\]/i)
  return {
    pausedAtMs: atMatch ? Number(atMatch[1]) : null,
    totalPausedMs: msMatch ? Number(msMatch[1]) : 0,
  }
}

export function hasManualPriceLock(notes) {
  const str = String(notes || '')
  return str.includes('[MANUAL_PRICE]') || str.includes('[RD_COMPLETED]')
}

export function getEffectiveElapsedMs(session, nowMs = Date.now()) {
  if (!session?.startTime) return 0
  const startMs = new Date(session.startTime).getTime()
  const { pausedAtMs, totalPausedMs } = parsePauseMetaFromNotes(session.notes)
  const isPaused = session.status === 'PAUSED'
  const effectiveNow = isPaused && pausedAtMs ? pausedAtMs : nowMs
  return Math.max(0, effectiveNow - startMs - totalPausedMs)
}

export function calculateLiveRdCharge(session, nowMs = Date.now()) {
  const rdMeta = parseSnookerRDFromNotes(session?.notes)
  const ratePerMin = Number(rdMeta?.ratePerMin ?? 5)
  const elapsedMs = getEffectiveElapsedMs(session, nowMs)
  const rdMins = Math.max(1, Math.ceil(elapsedMs / 60000))
  const totalCharge = Number((rdMins * ratePerMin).toFixed(2))
  return { rdMins, ratePerMin, elapsedMs, totalCharge }
}

export function parseFrameMetaFromNotes(notes) {
  if (!notes) return null
  const match = String(notes).match(
    /\[FRAME_MODE:mins=(\d+),price=([\d.]+),grace=(\d+),overtime=([\d.]+)\]/i
  )
  if (!match) return null
  return {
    frameMins: Number(match[1]),
    framePrice: Number(match[2]),
    graceMins: Number(match[3]),
    overtimeRate: Number(match[4]),
  }
}

export function calculateFrameCharge(elapsedMs, frameMeta) {
  const elapsedMins = Math.max(0, Math.floor(elapsedMs / 60000))
  const allowedMins = frameMeta.frameMins + frameMeta.graceMins
  const overtimeMins = Math.max(0, elapsedMins - allowedMins)
  const overtimeCharge = Number((overtimeMins * frameMeta.overtimeRate).toFixed(2))
  const totalCharge = Number((frameMeta.framePrice + overtimeCharge).toFixed(2))
  return {
    elapsedMins,
    allowedMins,
    overtimeMins,
    overtimeCharge,
    totalCharge,
  }
}
