import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import { getMediaAsset } from '@/lib/services/media-storage'

export async function GET(request, { params }) {
  try {
    const resolvedParams = await params
    const rawName = String(resolvedParams?.name || '')
    const safeName = path.basename(rawName)
    if (!safeName || safeName !== rawName) {
      return new NextResponse('Invalid filename', { status: 400 })
    }

    const dbAsset = await getMediaAsset('gallery', safeName)
    if (dbAsset) {
      return new NextResponse(dbAsset.buffer, {
        status: 200,
        headers: {
          'Content-Type': dbAsset.mimeType,
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      })
    }

    const filePath = path.join(process.cwd(), 'public', 'uploads', 'gallery', safeName)
    if (!fs.existsSync(filePath)) {
      return new NextResponse('Image not found', { status: 404 })
    }

    const ext = path.extname(safeName).toLowerCase()
    const contentType =
      ext === '.webp'
        ? 'image/webp'
        : ext === '.png'
        ? 'image/png'
        : ext === '.gif'
        ? 'image/gif'
        : 'image/jpeg'

    const buffer = fs.readFileSync(filePath)
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch (err) {
    console.error('Gallery image serve error:', err)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}
