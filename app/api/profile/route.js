import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { logAudit, getRequestMeta } from '@/lib/services/audit'
import { mergeCustomerProfiles } from '@/lib/services/session'
import { getCustomerHoursBreakdown } from '@/lib/services/loyalty'

/**
 * GET /api/profile
 * Returns the authenticated customer's User + CustomerProfile + summary stats.
 */
export async function GET(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const isLite = searchParams.get('lite') === '1'

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        createdAt: true,
      },
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const customerProfile = await prisma.customerProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id },
    })

    if (isLite) {
      return NextResponse.json({
        user,
        profile: {
          ...customerProfile,
          totalPlayingHours: Number(customerProfile.totalPlayingHours || 0),
          lifetimeSpending: Number(customerProfile.lifetimeSpending || 0),
          rewardBalance: Number(customerProfile.rewardBalance || 0),
        },
      })
    }

    const [
      totalBookings,
      upcomingBookings,
      completedBookings,
      unreadNotifications,
      recentSessions,
      recentPurchases,
      hoursBreakdown,
      loyaltyRules,
    ] = await Promise.all([
      prisma.booking.count({ where: { customerId: customerProfile.id } }),
      prisma.booking.count({
        where: {
          customerId: customerProfile.id,
          status: { in: ['PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS'] },
        },
      }),
      prisma.booking.count({
        where: {
          customerId: customerProfile.id,
          status: 'COMPLETED',
        },
      }),
      prisma.notification.count({
        where: {
          userId: user.id,
          isRead: false,
        },
      }),
      prisma.gamingSession.findMany({
        where: { customerId: customerProfile.id },
        orderBy: { startTime: 'desc' },
        take: 25,
        include: {
          table: { select: { name: true, tableNumber: true } },
        },
      }),
      prisma.pOSSale.findMany({
        where: { customerId: customerProfile.id, voidedAt: null },
        orderBy: { saleDate: 'desc' },
        take: 25,
        include: {
          items: { include: { product: { select: { name: true } } } },
        },
      }),
      getCustomerHoursBreakdown(customerProfile.id),
      prisma.loyaltyProgram.findMany({
        where: { isActive: true },
        orderBy: { hoursRequired: 'asc' },
      }),
    ])

    const formattedSessions = recentSessions.map((s) => ({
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
    }))

    const formattedPurchases = recentPurchases.map((p) => ({
      id: p.id,
      saleRef: p.saleRef,
      saleDate: p.saleDate,
      totalAmount: Number(p.totalAmount || 0),
      paymentMethod: p.paymentMethod,
      paymentStatus: p.paymentStatus,
      items: (p.items || []).map((it) => ({
        name: it.product?.name || 'Item',
        quantity: Number(it.quantity || 1),
        totalPrice: Number(it.totalPrice || 0),
      })),
    }))

    const milestones = loyaltyRules.map((r) => {
      const req = Number(r.hoursRequired || 5)
      const cycleHrs = Number(hoursBreakdown.milestoneCycleHours || 0)
      return {
        id: r.id,
        name: r.name,
        hoursRequired: req,
        bonusHours: Number(r.bonusHours || 0),
        completed: cycleHrs >= req,
        progressPct: Math.min(100, Math.round((cycleHrs / Math.max(1, req)) * 100)),
        remainingHours: Math.max(0, Number((req - cycleHrs).toFixed(2))),
      }
    })

    return NextResponse.json({
      user,
      profile: {
        ...customerProfile,
        totalPlayingHours: hoursBreakdown.lifetimeTotalHours,
        milestoneCycleHours: hoursBreakdown.milestoneCycleHours,
        lifetimeSpending: hoursBreakdown.lifetimeSpending,
        rewardBalance: Number(customerProfile.rewardBalance),
      },
      stats: {
        totalBookings,
        upcomingBookings,
        completedBookings,
        unreadNotifications,
        totalSessions: recentSessions.length,
        totalPurchases: recentPurchases.length,
      },
      recentSessions: formattedSessions,
      recentPurchases: formattedPurchases,
      milestones,
    })
  } catch (error) {
    console.error('Error fetching profile:', error)
    return NextResponse.json({ error: 'Failed to fetch profile' }, { status: 500 })
  }
}

/**
 * PATCH /api/profile
 * Updates the customer's display name and optional phone number (marked Unverified).
 */
export async function PATCH(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, phone } = body
    const { ipAddress, userAgent } = getRequestMeta(request)

    if (name !== undefined && String(name).trim().length < 2) {
      return NextResponse.json(
        { error: 'Name must be at least 2 characters' },
        { status: 400 }
      )
    }

    let cleanedPhone = undefined
    if (phone !== undefined) {
      const digitsOnly = String(phone).replace(/\D/g, '')
      if (digitsOnly.length > 0 && digitsOnly.length !== 10) {
        return NextResponse.json(
          { error: 'Please enter a valid 10-digit mobile number' },
          { status: 400 }
        )
      }
      cleanedPhone = digitsOnly.length === 10 ? digitsOnly : null
    }

    const [updatedUser, myProfile] = await prisma.$transaction([
      prisma.user.update({
        where: { id: session.user.id },
        data: {
          ...(name !== undefined ? { name: String(name).trim() } : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          role: true,
          createdAt: true,
        },
      }),
      prisma.customerProfile.upsert({
        where: { userId: session.user.id },
        update: {},
        create: {
          userId: session.user.id,
          phone: null,
          phoneVerified: false,
        },
      }),
    ])

    let finalProfile = myProfile
    if (cleanedPhone !== undefined) {
      if (cleanedPhone && cleanedPhone !== myProfile.phone) {
        // Check if another profile already owns this phone number and merge it into this account
        const existingPhoneOwner = await prisma.customerProfile.findFirst({
          where: {
            id: { not: myProfile.id },
            OR: [{ phone: cleanedPhone }, { phone: { endsWith: cleanedPhone } }],
          },
        })

        if (existingPhoneOwner) {
          await mergeCustomerProfiles(existingPhoneOwner.id, myProfile.id)
        }
      }

      if (cleanedPhone !== myProfile.phone || myProfile.phoneVerified) {
        finalProfile = await prisma.customerProfile.update({
          where: { id: myProfile.id },
          data: { phone: cleanedPhone, phoneVerified: false },
        })
      }
    }
    const updatedProfile = finalProfile

    await logAudit({
      userId: session.user.id,
      action: 'PROFILE_UPDATED',
      module: 'CUSTOMER_PORTAL',
      entityId: updatedProfile.id,
      entityType: 'CustomerProfile',
      changes: { name: updatedUser.name, phone: updatedProfile.phone },
      ipAddress,
      userAgent,
    })

    return NextResponse.json({
      user: updatedUser,
      profile: {
        ...updatedProfile,
        totalPlayingHours: Number(updatedProfile.totalPlayingHours),
        lifetimeSpending: Number(updatedProfile.lifetimeSpending),
        rewardBalance: Number(updatedProfile.rewardBalance),
      },
    })
  } catch (error) {
    console.error('Error updating profile:', error)
    return NextResponse.json(
      { error: error?.message || 'Failed to update profile' },
      { status: 500 }
    )
  }
}

