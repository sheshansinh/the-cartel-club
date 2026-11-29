import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import {
  getCustomerHoursBreakdown,
  recalculateCustomerLoyaltyState,
} from '@/lib/services/loyalty'

const CUSTOMER_ROLES = [
  'SUPER_ADMIN',
  'BUSINESS_OWNER',
  'MANAGER',
  'RECEPTIONIST',
  'CASHIER',
  'SUPPORT_AGENT',
]

export async function GET(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !CUSTOMER_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const customerId = searchParams.get('id')

    if (customerId) {
      const profile = await prisma.customerProfile.findUnique({
        where: { id: customerId },
        include: {
          user: { select: { id: true, name: true, email: true, createdAt: true } },
          bookings: {
            orderBy: { bookingDate: 'desc' },
            include: { table: { select: { name: true, tableNumber: true } } },
          },
          gamingSessions: {
            orderBy: { startTime: 'desc' },
            include: { table: { select: { name: true, tableNumber: true } } },
          },
          posSales: {
            where: { voidedAt: null },
            orderBy: { saleDate: 'desc' },
            include: { items: { include: { product: { select: { name: true } } } } },
          },
          customerPackages: {
            orderBy: { purchasedAt: 'desc' },
            include: { package: { select: { name: true, totalHours: true, price: true } } },
          },
        },
      })

      if (!profile) {
        return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
      }

      const [breakdown, syncedProfile, rules] = await Promise.all([
        getCustomerHoursBreakdown(profile.id),
        recalculateCustomerLoyaltyState(profile.id),
        prisma.loyaltyProgram.findMany({
          where: { isActive: true },
          orderBy: { hoursRequired: 'asc' },
        }),
      ])

      const rawEmail = profile.user?.email || '—'
      const isSyntheticEmail =
        rawEmail.endsWith('@thecartelclub.com') ||
        rawEmail.endsWith('@cartelclub.local') ||
        rawEmail.endsWith('@cueclub.com') ||
        rawEmail.endsWith('@cueclub.local')

      return NextResponse.json({
        customer: {
          id: profile.id,
          name: profile.user?.name || 'Customer',
          email: isSyntheticEmail ? '—' : rawEmail,
          phone: profile.phone || '—',
          membershipTier: syncedProfile?.membershipTier || profile.membershipTier || 'BRONZE',
          totalPlayingHours: breakdown.lifetimeTotalHours,
          milestoneCycleHours: breakdown.milestoneCycleHours,
          rewardBalance: Number(syncedProfile?.rewardBalance ?? profile.rewardBalance ?? 0),
          totalSpent: breakdown.lifetimeSpending,
          joinedAt: new Date(profile.createdAt).toLocaleDateString('en-IN'),
        },
        milestones: rules.map((r) => {
          const req = Number(r.hoursRequired || 5)
          const cyc = Number(breakdown.milestoneCycleHours || 0)
          return {
            id: r.id,
            name: r.name,
            hoursRequired: req,
            bonusHours: Number(r.bonusHours || 0),
            completed: cyc >= req,
            progressPct: Math.min(100, Math.round((cyc / Math.max(1, req)) * 100)),
            remainingHours: Math.max(0, Number((req - cyc).toFixed(2))),
          }
        }),
        sessions: profile.gamingSessions.map((s) => ({
          id: s.id,
          sessionRef: s.sessionRef,
          sessionType: s.sessionType,
          status: s.status,
          tableName: s.table?.name || `Table ${s.table?.tableNumber || ''}`,
          startTime: s.startTime,
          endTime: s.endTime,
          actualDuration: Number(s.actualDuration || 0),
          finalAmount: Number(s.finalAmount || s.totalCharge || 0),
          paymentStatus: s.paymentStatus,
          paymentMethod: s.paymentMethod,
          partnerStartedBy: s.partnerStartedBy,
        })),
        bookings: profile.bookings.map((b) => ({
          id: b.id,
          bookingRef: b.bookingRef,
          tableName: b.table?.name || `Table ${b.table?.tableNumber || ''}`,
          bookingDate: b.bookingDate,
          startTime: b.startTime,
          endTime: b.endTime,
          durationHours: Number(b.durationHours || 0),
          totalAmount: Number(b.totalAmount || 0),
          status: b.status,
          paymentStatus: b.paymentStatus,
        })),
        purchases: profile.posSales.map((p) => ({
          id: p.id,
          saleRef: p.saleRef,
          saleDate: p.saleDate,
          totalAmount: Number(p.totalAmount || 0),
          paymentMethod: p.paymentMethod,
          items: (p.items || []).map((it) => ({
            name: it.product?.name || 'Item',
            quantity: Number(it.quantity || 1),
            totalPrice: Number(it.totalPrice || 0),
          })),
        })),
        packages: profile.customerPackages.map((cp) => ({
          id: cp.id,
          name: cp.package?.name || 'Package',
          totalHours: Number(cp.totalHours || cp.package?.totalHours || 0),
          remainingHours: Number(cp.remainingHours || 0),
          status: cp.status,
          purchasedAt: cp.purchasedAt,
        })),
      })
    }

    const profiles = await prisma.customerProfile.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true, createdAt: true } },
        bookings: {
          orderBy: { bookingDate: 'desc' },
          select: { id: true, bookingDate: true, totalAmount: true },
        },
        gamingSessions: {
          orderBy: { startTime: 'desc' },
          take: 1,
          select: { id: true, startTime: true },
        },
        _count: {
          select: { bookings: true, gamingSessions: true },
        },
      },
    })

    const customers = []
    for (const p of profiles) {
      const breakdown = await getCustomerHoursBreakdown(p.id)
      if (
        Number(p.totalPlayingHours || 0) !== breakdown.lifetimeTotalHours ||
        Number(p.lifetimeSpending || 0) !== breakdown.lifetimeSpending
      ) {
        await prisma.customerProfile.update({
          where: { id: p.id },
          data: {
            totalPlayingHours: breakdown.lifetimeTotalHours,
            lifetimeSpending: breakdown.lifetimeSpending,
          },
        })
      }
      const syncedProfile = await recalculateCustomerLoyaltyState(p.id)

      const latestBookingDate = p.bookings?.[0]?.bookingDate
        ? new Date(p.bookings[0].bookingDate)
        : null
      const latestSessionDate = p.gamingSessions?.[0]?.startTime
        ? new Date(p.gamingSessions[0].startTime)
        : null
      const mostRecentDate =
        latestBookingDate && latestSessionDate
          ? latestBookingDate > latestSessionDate
            ? latestBookingDate
            : latestSessionDate
          : latestBookingDate || latestSessionDate

      const lastBookingDate = mostRecentDate
        ? mostRecentDate.toLocaleDateString('en-IN')
        : '—'

      const rawEmail = p.user?.email || '—'
      const isSyntheticEmail =
        rawEmail.endsWith('@thecartelclub.com') ||
        rawEmail.endsWith('@cartelclub.local') ||
        rawEmail.endsWith('@cueclub.com') ||
        rawEmail.endsWith('@cueclub.local')

      customers.push({
        id: p.id,
        name: p.user?.name || 'Customer',
        email: isSyntheticEmail ? '—' : rawEmail,
        phone: p.phone || '—',
        membershipTier: syncedProfile?.membershipTier || p.membershipTier || 'BRONZE',
        // All-time total hours played (never resets — shown in Customers Directory)
        totalPlayingHours: breakdown.lifetimeTotalHours,
        lifetimeTotalHours: breakdown.lifetimeTotalHours,
        // Current milestone cycle hours (resets to 0h when bonus is claimed)
        milestoneCycleHours: breakdown.milestoneCycleHours,
        rewardBalance: Number(syncedProfile?.rewardBalance ?? p.rewardBalance ?? 0),
        totalBookings:
          (p._count?.bookings || 0) + (p._count?.gamingSessions || 0),
        totalSpent: breakdown.lifetimeSpending,
        lastBooking: lastBookingDate,
        joinedAt: new Date(p.createdAt).toLocaleDateString('en-IN'),
      })
    }

    return NextResponse.json({ customers })
  } catch (error) {
    console.error('Error fetching customers:', error)
    return NextResponse.json({ error: 'Failed to fetch customers' }, { status: 500 })
  }
}
