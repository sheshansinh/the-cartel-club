import { NextResponse } from 'next/server'
import { getFooterSettings } from '@/lib/services/footer-settings'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const footer = await getFooterSettings()
    return NextResponse.json({ footer })
  } catch (error) {
    console.error('Error loading public footer settings:', error)
    return NextResponse.json({ error: 'Failed to load footer settings' }, { status: 500 })
  }
}
