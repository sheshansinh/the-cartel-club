import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import {
  getFooterSettings,
  resetFooterSettings,
  saveFooterSettings,
} from '@/lib/services/footer-settings'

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

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const footer = await getFooterSettings()
    return NextResponse.json({ footer })
  } catch (error) {
    console.error('Error loading admin footer settings:', error)
    return NextResponse.json({ error: 'Failed to load footer settings' }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const action = body?.action || 'UPDATE'

    if (action === 'RESET_DEFAULTS') {
      const footer = await resetFooterSettings()
      return NextResponse.json({ footer })
    }

    const footer = await saveFooterSettings(body?.footer || body || {})
    return NextResponse.json({ footer })
  } catch (error) {
    console.error('Error updating footer settings:', error)
    return NextResponse.json({ error: 'Failed to save footer settings' }, { status: 500 })
  }
}
