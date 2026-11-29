import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getContactSettings, saveContactSettings } from '@/lib/services/contact-settings'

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
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const [contactInfo, messages] = await Promise.all([
      getContactSettings(),
      prisma.contactMessage.findMany({
        orderBy: { createdAt: 'desc' },
      }),
    ])

    return NextResponse.json({ contactInfo, messages })
  } catch (error) {
    console.error('Admin contact GET error:', error)
    return NextResponse.json({ error: 'Failed to load contact management data' }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()

    if (body.action === 'UPDATE_CONTACT_INFO' || body.contactInfo) {
      const saved = await saveContactSettings(body.contactInfo || body)
      return NextResponse.json({ contactInfo: saved })
    }

    const { id, name, phone, email, message, status } = body
    if (!id) {
      return NextResponse.json({ error: 'Message id is required' }, { status: 400 })
    }

    const existing = await prisma.contactMessage.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 })
    }

    const validStatuses = ['NEW', 'READ', 'RESOLVED']
    const updateData = {}
    if (name !== undefined) updateData.name = String(name).trim() || existing.name
    if (phone !== undefined) updateData.phone = String(phone).trim() || existing.phone
    if (email !== undefined) updateData.email = String(email || '').trim() || null
    if (message !== undefined) updateData.message = String(message).trim() || existing.message
    if (status !== undefined && validStatuses.includes(status)) {
      updateData.status = status
    }

    const updated = await prisma.contactMessage.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({ message: updated })
  } catch (error) {
    console.error('Admin contact PATCH error:', error)
    return NextResponse.json({ error: error.message || 'Failed to update' }, { status: 500 })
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
      return NextResponse.json({ error: 'Message id is required' }, { status: 400 })
    }

    await prisma.contactMessage.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Admin contact DELETE error:', error)
    return NextResponse.json({ error: error.message || 'Failed to delete message' }, { status: 500 })
  }
}
