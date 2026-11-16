import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { parseSchema, businessSettingsSchema } from '@/lib/validations'

const OWNER_ROLES = ['SUPER_ADMIN', 'BUSINESS_OWNER']

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    let settings = await prisma.businessSettings.findFirst()
    if (!settings) {
      settings = await prisma.businessSettings.create({
        data: {
          id: 'default',
          businessName: 'The Cartel Club',
          phone: '+91 98765 43210',
          email: 'hello@thecartelclub.com',
          address: '123 Main Street, Ahmedabad',
          timezone: 'Asia/Kolkata',
          openingTime: '12:00',
          closingTime: '23:00',
          advanceAmount: 100,
          fullPaymentOnly: true,
          bookingHoldMins: 15,
          maxBookingDays: 30,
          currency: 'INR',
          taxRate: 0,
        },
      })
    }
    return NextResponse.json({ settings })
  } catch (error) {
    console.error('Settings GET error:', error)
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || !OWNER_ROLES.includes(session.user?.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const { data, errors } = parseSchema(businessSettingsSchema.partial(), body)
    if (errors) return NextResponse.json({ error: 'Validation failed', errors }, { status: 422 })

    const existing = await prisma.businessSettings.findFirst()
    let settings
    if (existing) {
      settings = await prisma.businessSettings.update({
        where: { id: existing.id },
        data,
      })
    } else {
      settings = await prisma.businessSettings.create({
        data: {
          id: 'default',
          businessName: 'The Cartel Club',
          phone: '+91 98765 43210',
          email: 'hello@thecartelclub.com',
          address: '123 Main Street, Ahmedabad',
          timezone: 'Asia/Kolkata',
          openingTime: '12:00',
          closingTime: '23:00',
          advanceAmount: 100,
          fullPaymentOnly: true,
          bookingHoldMins: 15,
          maxBookingDays: 30,
          currency: 'INR',
          taxRate: 0,
          ...data,
        },
      })
    }

    return NextResponse.json({ settings })
  } catch (error) {
    console.error('Settings PATCH error:', error)
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 })
  }
}
