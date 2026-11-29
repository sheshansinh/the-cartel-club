import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import {
  deleteMediaAssetByUrl,
  saveDataUrlToMedia,
} from '@/lib/services/media-storage'

const STAFF_ROLES = [
  'SUPER_ADMIN',
  'CO_FOUNDER',
  'BUSINESS_OWNER',
  'MANAGER',
  'RECEPTIONIST',
  'CASHIER',
  'INVENTORY_MANAGER',
  'ACCOUNTANT',
  'SUPPORT_AGENT',
]

async function saveCompressedDataUrl(dataUrl, title = 'gallery') {
  const filename = await saveDataUrlToMedia(dataUrl, 'gallery', title)
  return `/api/gallery/image/${filename}`
}

async function tryDeleteUploadedImage(imageUrl) {
  await deleteMediaAssetByUrl(imageUrl, 'gallery', '/api/gallery/image/')
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const images = await prisma.galleryImage.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    })

    return NextResponse.json({ images })
  } catch (error) {
    console.error('Admin gallery GET error:', error)
    return NextResponse.json({ error: 'Failed to fetch gallery images' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { title, category = 'Pool', sortOrder = 0, isActive = true, imageDataUrl, imageUrl } = body

    if (!title || !String(title).trim()) {
      return NextResponse.json({ error: 'Image title is required' }, { status: 400 })
    }

    let finalUrl = imageUrl ? String(imageUrl).trim() : ''
    if (imageDataUrl) {
      finalUrl = await saveCompressedDataUrl(imageDataUrl, title)
    }

    if (!finalUrl) {
      return NextResponse.json({ error: 'Please upload an image or provide an image URL' }, { status: 400 })
    }

    const created = await prisma.galleryImage.create({
      data: {
        title: String(title).trim(),
        category: String(category || 'Pool').trim(),
        imageUrl: finalUrl,
        sortOrder: Number(sortOrder || 0),
        isActive: Boolean(isActive),
      },
    })

    return NextResponse.json({ image: created }, { status: 201 })
  } catch (error) {
    console.error('Admin gallery POST error:', error)
    return NextResponse.json({ error: error.message || 'Failed to add gallery image' }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { id, title, category, sortOrder, isActive, imageDataUrl, imageUrl } = body

    if (!id) {
      return NextResponse.json({ error: 'Image id is required' }, { status: 400 })
    }

    const existing = await prisma.galleryImage.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Gallery image not found' }, { status: 404 })
    }

    const updateData = {}
    if (title !== undefined) updateData.title = String(title).trim() || existing.title
    if (category !== undefined) updateData.category = String(category).trim() || existing.category
    if (sortOrder !== undefined) updateData.sortOrder = Number(sortOrder || 0)
    if (isActive !== undefined) updateData.isActive = Boolean(isActive)

    if (imageDataUrl) {
      updateData.imageUrl = await saveCompressedDataUrl(imageDataUrl, title || existing.title)
      if (existing.imageUrl && existing.imageUrl !== updateData.imageUrl) {
        await tryDeleteUploadedImage(existing.imageUrl)
      }
    } else if (imageUrl !== undefined && String(imageUrl).trim()) {
      updateData.imageUrl = String(imageUrl).trim()
    }

    const updated = await prisma.galleryImage.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({ image: updated })
  } catch (error) {
    console.error('Admin gallery PATCH error:', error)
    return NextResponse.json({ error: error.message || 'Failed to update gallery image' }, { status: 500 })
  }
}

export async function DELETE(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'Image id is required' }, { status: 400 })
    }

    const existing = await prisma.galleryImage.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Gallery image not found' }, { status: 404 })
    }

    await prisma.galleryImage.delete({ where: { id } })
    await tryDeleteUploadedImage(existing.imageUrl)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Admin gallery DELETE error:', error)
    return NextResponse.json({ error: error.message || 'Failed to delete gallery image' }, { status: 500 })
  }
}
