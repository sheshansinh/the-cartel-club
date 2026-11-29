import { NextResponse } from 'next/server'
import { getAboutSettings } from '@/lib/services/about-settings'

export async function GET() {
  try {
    const about = await getAboutSettings()
    return NextResponse.json({ about })
  } catch (error) {
    console.error('Public about GET error:', error)
    return NextResponse.json({ error: 'Failed to load about page data' }, { status: 500 })
  }
}
