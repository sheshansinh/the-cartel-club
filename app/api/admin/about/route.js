import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import {
  getAboutSettings,
  saveAboutSettings,
  DEFAULT_ABOUT_SETTINGS,
} from '@/lib/services/about-settings'
import { saveDataUrlToMedia } from '@/lib/services/media-storage'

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

async function saveCompressedAboutImage(dataUrl) {
  const filename = await saveDataUrlToMedia(dataUrl, 'about', 'about')
  return `/api/about/image/${filename}`
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const about = await getAboutSettings()
    return NextResponse.json({ about })
  } catch (error) {
    console.error('Admin about GET error:', error)
    return NextResponse.json({ error: 'Failed to load about settings' }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    if (body.action === 'RESET_DEFAULTS') {
      const about = await saveAboutSettings(DEFAULT_ABOUT_SETTINGS)
      return NextResponse.json({ about })
    }

    const payload = { ...(body.about || body) }
    if (payload.storyImageDataUrl) {
      payload.storyImageUrl = await saveCompressedAboutImage(payload.storyImageDataUrl)
      delete payload.storyImageDataUrl
    }

    const about = await saveAboutSettings(payload)
    return NextResponse.json({ about })
  } catch (error) {
    console.error('Admin about PATCH error:', error)
    return NextResponse.json({ error: error.message || 'Failed to save about settings' }, { status: 500 })
  }
}
