import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { cancelBooking, expireOldHolds } from '@/lib/services/booking'
import { getRequestMeta } from '@/lib/services/audit'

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

export async function GET(request, { params }) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    await expireOldHolds()

    const [booking, businessSettings] = await Promise.all([
      prisma.booking.findUnique({
        where: { id },
        include: {
          table: true,
          payments: { orderBy: { createdAt: 'desc' } },
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
      }),
      prisma.businessSettings.findFirst({
        select: { phone: true, whatsappNumber: true, businessName: true },
      }),
    ])

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    const isStaff = session?.user?.role && STAFF_ROLES.includes(session.user.role)

    // Enforce customer data isolation: if booking belongs to a customer profile,
    // only that customer or staff can view it.
    if (booking.customerId && !isStaff) {
      if (!session?.user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
      const myProfile = await prisma.customerProfile.findUnique({
        where: { userId: session.user.id },
        select: { id: true, phone: true },
      })
      const ownsBySessionProfile =
        session.user.customerProfileId &&
        session.user.customerProfileId === booking.customerId
      const ownsByDbProfile = myProfile?.id && myProfile.id === booking.customerId
      const ownsByUser = booking.userId && booking.userId === session.user.id
      const ownsByPhone =
        myProfile?.phone &&
        booking.phone &&
        String(booking.phone).replace(/\D/g, '').slice(-10) ===
          String(myProfile.phone).replace(/\D/g, '').slice(-10)

      if (!ownsBySessionProfile && !ownsByDbProfile && !ownsByUser && !ownsByPhone) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    }

    return NextResponse.json({ booking, businessSettings })
  } catch (error) {
    console.error('Error fetching booking:', error)
    return NextResponse.json({ error: 'Failed to fetch booking' }, { status: 500 })
  }
}

/**
 * PATCH /api/bookings/[id]
 * Allows a customer (or staff) to cancel an upcoming booking.
 */
export async function PATCH(request, { params }) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const { action, status, reason } = body
    const { ipAddress, userAgent } = getRequestMeta(request)
    const isStaff = STAFF_ROLES.includes(session.user.role)

    if (action === 'cancel' || status === 'CANCELLED') {
      const booking = await cancelBooking({
        bookingId: id,
        userId: session.user.id,
        customerProfileId: session.user.customerProfileId,
        isStaff,
        reason: reason || (isStaff ? 'Cancelled by staff' : 'Cancelled by customer'),
        ipAddress,
        userAgent,
      })

      return NextResponse.json({ booking })
    }

    if (isStaff && (status === 'CONFIRMED' || status === 'CHECKED_IN' || status === 'COMPLETED')) {
      const updated = await prisma.booking.update({
        where: { id },
        data: {
          status,
          ...(status === 'CONFIRMED' && { paymentStatus: 'PAID', holdExpiresAt: null }),
          ...(status === 'CHECKED_IN' && { checkedInAt: new Date() }),
        },
        include: { table: true, payments: { take: 1 } },
      })

      if (status === 'CONFIRMED') {
        const existingPayment = await prisma.payment.findFirst({ where: { bookingId: id } })
        if (!existingPayment) {
          await prisma.payment.create({
            data: {
              booking: { connect: { id } },
              amount: updated.totalAmount,
              currency: 'INR',
              paymentMethod: 'UPI',
              paymentType: 'BOOKING_FULL',
              status: 'PAID',
              metadata: JSON.stringify({
                note: 'Confirmed via staff update',
                approvedBy: session.user.id,
              }),
              paidAt: new Date(),
            },
          })
        }
      }

      await prisma.bookingStatusHistory.create({
        data: {
          bookingId: id,
          oldStatus: updated.status,
          newStatus: status,
          changedBy: session.user.id,
          reason: reason || `Updated to ${status} by staff`,
        },
      })
      return NextResponse.json({ booking: updated })
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 })
  } catch (error) {
    console.error('Error updating booking:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to update booking' },
      { status: error.status || 500 }
    )
  }
}
