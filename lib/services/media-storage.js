import { prisma } from '@/lib/prisma'
import fs from 'fs'
import path from 'path'

let tableEnsured = false

async function ensureMediaTable() {
  if (tableEnsured) return
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS media_assets (
      id VARCHAR(191) PRIMARY KEY,
      folder VARCHAR(64) NOT NULL,
      filename VARCHAR(191) NOT NULL,
      mimeType VARCHAR(64) NOT NULL,
      data LONGBLOB NOT NULL,
      sizeBytes INT NOT NULL,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX idx_media_folder_filename (folder, filename)
    )
  `)
  tableEnsured = true
}

export async function saveDataUrlToMedia(dataUrl, folder = 'gallery', title = 'image') {
  const match = String(dataUrl || '').match(/^data:image\/(webp|jpeg|jpg|png|gif);base64,(.+)$/i)
  if (!match) {
    throw new Error('Invalid image format. Please upload a valid image file.')
  }

  const extRaw = match[1].toLowerCase()
  const ext = extRaw === 'jpeg' ? 'jpg' : extRaw
  const mimeType = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`
  const buffer = Buffer.from(match[2], 'base64')

  const slug =
    String(title || 'image')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 32) || 'image'

  const filename = `${Date.now()}-${slug}.${ext}`
  const id = `${folder}:${filename}`

  await ensureMediaTable()
  await prisma.$executeRawUnsafe(
    `INSERT INTO media_assets (id, folder, filename, mimeType, data, sizeBytes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    id,
    folder,
    filename,
    mimeType,
    buffer,
    buffer.length
  )

  return filename
}

export async function getMediaAsset(folder, filename) {
  await ensureMediaTable()
  const rows = await prisma.$queryRawUnsafe(
    'SELECT mimeType, data FROM media_assets WHERE folder = ? AND filename = ? LIMIT 1',
    folder,
    filename
  )

  if (!Array.isArray(rows) || rows.length === 0) {
    return null
  }

  const row = rows[0]
  return {
    mimeType: row.mimeType || 'image/webp',
    buffer: Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data),
  }
}

export async function deleteMediaAssetByUrl(imageUrl, folder, prefix) {
  try {
    if (!imageUrl || !String(imageUrl).startsWith(prefix)) return
    const filename = path.basename(String(imageUrl).slice(prefix.length))
    if (!filename) return

    await ensureMediaTable()
    await prisma.$executeRawUnsafe(
      'DELETE FROM media_assets WHERE folder = ? AND filename = ?',
      folder,
      filename
    )

    // Non-fatal cleanup for any legacy local disk files
    const filePath = path.join(process.cwd(), 'public', 'uploads', folder, filename)
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
    }
  } catch {
    // Non-fatal cleanup
  }
}
