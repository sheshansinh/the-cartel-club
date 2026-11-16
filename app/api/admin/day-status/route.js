import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createAuditLog, getRequestMeta } from '@/lib/services/audit'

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

function getTodayStr(date = new Date()) {
  const d = new Date(date)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const now = new Date()

    // 1. Check for currently active open shift
    const activeShift = await prisma.clubDay.findFirst({
      where: { isOpen: true },
      orderBy: { startedAt: 'desc' },
    })

    // 2. Fetch last closed shift for fallback reference
    const lastClosedShift = await prisma.clubDay.findFirst({
      where: { isOpen: false },
      orderBy: { endedAt: 'desc' },
    })

    // 3. Fetch past shifts history (most recent first)
    const shifts = await prisma.clubDay.findMany({
      orderBy: { startedAt: 'desc' },
      take: 100,
    })

    const isOpen = !!activeShift
    let activeSessionsCount = 0
    let totalBookingsCount = 0
    let totalRevenue = 0
    let cashRevenue = 0
    let onlineRevenue = 0
    let paymentsCount = 0

    if (isOpen && activeShift?.startedAt) {
      const operationalStart = new Date(activeShift.startedAt)

      const [activeSessions, shiftPayments, shiftSessions, shiftPosSales, bookingsCount] =
        await Promise.all([
          prisma.gamingSession.count({
            where: { status: { in: ['ACTIVE', 'PAUSED'] } },
          }),
          prisma.payment.findMany({
            where: {
              status: 'PAID',
              OR: [
                { paidAt: { gte: operationalStart, lte: now } },
                { createdAt: { gte: operationalStart, lte: now } },
              ],
            },
            select: {
              id: true,
              amount: true,
              paymentMethod: true,
            },
          }),
          prisma.gamingSession.findMany({
            where: {
              paymentStatus: 'PAID',
              OR: [
                { endTime: { gte: operationalStart, lte: now } },
                { createdAt: { gte: operationalStart, lte: now } },
              ],
            },
            select: {
              id: true,
              finalAmount: true,
              paymentMethod: true,
            },
          }),
          prisma.pOSSale.findMany({
            where: {
              paymentStatus: 'PAID',
              createdAt: { gte: operationalStart, lte: now },
            },
            select: {
              id: true,
              totalAmount: true,
              paymentMethod: true,
            },
          }),
          prisma.booking.count({
            where: {
              OR: [
                { bookingDate: { gte: operationalStart, lte: now } },
                { createdAt: { gte: operationalStart, lte: now } },
              ],
            },
          }),
        ])

      activeSessionsCount = activeSessions
      totalBookingsCount = bookingsCount

      if (shiftPayments.length > 0) {
        for (const p of shiftPayments) {
          const amt = Number(p.amount || 0)
          totalRevenue += amt
          if (p.paymentMethod === 'CASH') {
            cashRevenue += amt
          } else {
            onlineRevenue += amt
          }
        }
        paymentsCount = shiftPayments.length
      } else {
        // Fallback: direct completed sessions + direct completed counter sales
        for (const s of shiftSessions) {
          const amt = Number(s.finalAmount || 0)
          totalRevenue += amt
          if (s.paymentMethod === 'CASH') {
            cashRevenue += amt
          } else {
            onlineRevenue += amt
          }
        }
        for (const pos of shiftPosSales) {
          const amt = Number(pos.totalAmount || 0)
          totalRevenue += amt
          if (pos.paymentMethod === 'CASH') {
            cashRevenue += amt
          } else {
            onlineRevenue += amt
          }
        }
        paymentsCount = shiftSessions.length + shiftPosSales.length
      }
    }

    return NextResponse.json({
      clubDay: activeShift || lastClosedShift || null,
      activeShift: activeShift || null,
      lastShift: lastClosedShift || null,
      isOpen,
      shifts,
      stats: {
        activeSessionsCount,
        totalBookingsCount,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        cashRevenue: Number(cashRevenue.toFixed(2)),
        onlineRevenue: Number(onlineRevenue.toFixed(2)),
        drawerCash: Number(cashRevenue.toFixed(2)),
        paymentsCount,
      },
    })
  } catch (error) {
    console.error('Error fetching day status:', error)
    return NextResponse.json(
      { error: 'Failed to fetch day status' },
      { status: 500 }
    )
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { action, closingCash, notes } = body
    const { ipAddress, userAgent } = getRequestMeta(request)
    const now = new Date()
    const todayStr = getTodayStr(now)
    const adminName = session.user.name || session.user.email || 'Admin'

    if (action === 'START_DAY') {
      // 1. Check if an active shift is already open
      const existingOpen = await prisma.clubDay.findFirst({
        where: { isOpen: true },
        orderBy: { startedAt: 'desc' },
      })

      if (existingOpen) {
        return NextResponse.json({
          success: true,
          clubDay: existingOpen,
          activeShift: existingOpen,
          isOpen: true,
          message: 'A club day shift is already open.',
        })
      }

      // 2. Count shifts started today to generate readable shiftRef e.g. SHIFT-20261128-1
      const shiftsTodayCount = await prisma.clubDay.count({
        where: { date: todayStr },
      })
      const shiftRef = `SHIFT-${todayStr.replace(/-/g, '')}-${shiftsTodayCount + 1}`

      const newShift = await prisma.clubDay.create({
        data: {
          shiftRef,
          date: todayStr,
          isOpen: true,
          startedAt: now,
          startedBy: adminName,
          notes: notes ? String(notes).trim() : null,
        },
      })

      await createAuditLog({
        userId: session.user.id,
        action: 'CLUB_DAY_STARTED',
        entityType: 'ClubDay',
        entityId: newShift.id,
        newValues: { shiftRef, date: todayStr, startedBy: adminName, startedAt: now },
        ipAddress,
        userAgent,
      })

      return NextResponse.json({
        success: true,
        clubDay: newShift,
        activeShift: newShift,
        isOpen: true,
      })
    }

    if (action === 'END_DAY') {
      // 1. Find active open shift
      const activeShift = await prisma.clubDay.findFirst({
        where: { isOpen: true },
        orderBy: { startedAt: 'desc' },
      })

      if (!activeShift) {
        return NextResponse.json(
          { error: 'No active club day is currently open.' },
          { status: 400 }
        )
      }

      const operationalStart = new Date(activeShift.startedAt)
      const durationMs = Math.max(0, now.getTime() - operationalStart.getTime())
      const durationHours = Number((durationMs / (1000 * 60 * 60)).toFixed(2))

      // 2. Auto-calculate total and cash revenue for the exact shift duration
      const [shiftPayments, shiftSessions, shiftPosSales] = await Promise.all([
        prisma.payment.findMany({
          where: {
            status: 'PAID',
            OR: [
              { paidAt: { gte: operationalStart, lte: now } },
              { createdAt: { gte: operationalStart, lte: now } },
            ],
          },
          select: { amount: true, paymentMethod: true },
        }),
        prisma.gamingSession.findMany({
          where: {
            paymentStatus: 'PAID',
            OR: [
              { endTime: { gte: operationalStart, lte: now } },
              { createdAt: { gte: operationalStart, lte: now } },
            ],
          },
          select: { finalAmount: true, paymentMethod: true },
        }),
        prisma.pOSSale.findMany({
          where: {
            paymentStatus: 'PAID',
            createdAt: { gte: operationalStart, lte: now },
          },
          select: { totalAmount: true, paymentMethod: true },
        }),
      ])

      let totalRev = 0
      let cashRev = 0
      let onlineRev = 0

      if (shiftPayments.length > 0) {
        for (const p of shiftPayments) {
          const amt = Number(p.amount || 0)
          totalRev += amt
          if (p.paymentMethod === 'CASH') cashRev += amt
          else onlineRev += amt
        }
      } else {
        for (const s of shiftSessions) {
          const amt = Number(s.finalAmount || 0)
          totalRev += amt
          if (s.paymentMethod === 'CASH') cashRev += amt
          else onlineRev += amt
        }
        for (const pos of shiftPosSales) {
          const amt = Number(pos.totalAmount || 0)
          totalRev += amt
          if (pos.paymentMethod === 'CASH') cashRev += amt
          else onlineRev += amt
        }
      }

      const finalClosingCash =
        closingCash !== undefined && closingCash !== '' && !Number.isNaN(Number(closingCash))
          ? Number(closingCash)
          : cashRev

      const updatedShift = await prisma.clubDay.update({
        where: { id: activeShift.id },
        data: {
          isOpen: false,
          endedAt: now,
          endedBy: adminName,
          durationHours,
          totalRevenue: Number(totalRev.toFixed(2)),
          cashRevenue: Number(cashRev.toFixed(2)),
          onlineRevenue: Number(onlineRev.toFixed(2)),
          closingCash: Number(finalClosingCash.toFixed(2)),
          notes: notes ? String(notes).trim() : activeShift.notes,
        },
      })

      await createAuditLog({
        userId: session.user.id,
        action: 'CLUB_DAY_ENDED',
        entityType: 'ClubDay',
        entityId: updatedShift.id,
        newValues: {
          shiftRef: updatedShift.shiftRef,
          endedBy: adminName,
          endedAt: now,
          durationHours,
          totalRevenue: totalRev,
          cashRevenue: cashRev,
          closingCash: finalClosingCash,
          notes,
        },
        ipAddress,
        userAgent,
      })

      return NextResponse.json({
        success: true,
        clubDay: updatedShift,
        isOpen: false,
        durationHours,
        totalRevenue: totalRev,
        cashRevenue: cashRev,
        closingCash: finalClosingCash,
      })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error updating day status:', error)
    return NextResponse.json(
      { error: 'Failed to update day status' },
      { status: 500 }
    )
  }
}

// ── PATCH: Edit any shift record ──────────────────────────────────────────────
export async function PATCH(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { ipAddress, userAgent } = getRequestMeta(request)
    const body = await request.json()
    const {
      id,
      shiftRef,
      date,
      isOpen,
      startedAt,
      endedAt,
      durationHours,
      startedBy,
      endedBy,
      closingCash,
      totalRevenue,
      cashRevenue,
      onlineRevenue,
      notes,
    } = body

    if (!id) {
      return NextResponse.json({ error: 'Shift id is required' }, { status: 400 })
    }

    const existing = await prisma.clubDay.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Shift not found' }, { status: 404 })
    }

    // Build update payload — only include fields that were actually sent
    const updateData = {}

    // 1. Shift Reference (unique)
    if (shiftRef !== undefined) {
      const trimmedRef = String(shiftRef || '').trim()
      if (trimmedRef && trimmedRef !== existing.shiftRef) {
        const duplicate = await prisma.clubDay.findUnique({ where: { shiftRef: trimmedRef } })
        if (duplicate && duplicate.id !== id) {
          return NextResponse.json({ error: 'Another shift already has this Shift Reference' }, { status: 400 })
        }
        updateData.shiftRef = trimmedRef
      } else if (!trimmedRef) {
        updateData.shiftRef = null
      }
    }

    // 2. Date
    if (date !== undefined) {
      updateData.date = String(date || '').trim() || existing.date
    }

    // 3. Status (isOpen)
    if (isOpen !== undefined) {
      updateData.isOpen = Boolean(isOpen)
    }

    // 4. Start Time
    if (startedAt !== undefined && startedAt !== '') {
      const d = new Date(startedAt)
      if (Number.isNaN(d.getTime())) return NextResponse.json({ error: 'Invalid start date/time' }, { status: 400 })
      updateData.startedAt = d
      // Keep date field in sync if date was not explicitly sent
      if (date === undefined) {
        updateData.date = getTodayStr(d)
      }
    }

    // 5. End Time
    if (endedAt !== undefined) {
      if (endedAt === '' || endedAt === null) {
        updateData.endedAt = null
      } else {
        const d = new Date(endedAt)
        if (Number.isNaN(d.getTime())) return NextResponse.json({ error: 'Invalid end date/time' }, { status: 400 })
        updateData.endedAt = d
      }
    }

    // 6. Staff assignments
    if (startedBy !== undefined) updateData.startedBy = String(startedBy || '').trim() || null
    if (endedBy   !== undefined) updateData.endedBy   = String(endedBy   || '').trim() || null

    // 7. Notes
    if (notes !== undefined) updateData.notes = String(notes || '').trim() || null

    // 8. Financial fields
    if (closingCash !== undefined) {
      updateData.closingCash = closingCash === '' || closingCash === null ? null : Number(closingCash)
    }
    if (totalRevenue !== undefined) {
      updateData.totalRevenue = totalRevenue === '' || totalRevenue === null ? 0 : Number(totalRevenue)
    }
    if (cashRevenue !== undefined) {
      updateData.cashRevenue = cashRevenue === '' || cashRevenue === null ? 0 : Number(cashRevenue)
    }
    if (onlineRevenue !== undefined) {
      updateData.onlineRevenue = onlineRevenue === '' || onlineRevenue === null ? 0 : Number(onlineRevenue)
    }

    // 9. Duration Hours
    if (durationHours !== undefined && durationHours !== '' && durationHours !== null) {
      updateData.durationHours = Number(durationHours)
    } else {
      const resolvedStart = updateData.startedAt ?? existing.startedAt
      const resolvedEnd   = updateData.endedAt !== undefined ? updateData.endedAt : existing.endedAt
      if (resolvedStart && resolvedEnd) {
        const ms = Math.max(0, new Date(resolvedEnd).getTime() - new Date(resolvedStart).getTime())
        updateData.durationHours = Number((ms / (1000 * 60 * 60)).toFixed(2))
      } else if (updateData.isOpen || (isOpen === undefined && existing.isOpen)) {
        updateData.durationHours = null
      }
    }

    const updated = await prisma.clubDay.update({
      where: { id },
      data:  updateData,
    })

    await createAuditLog({
      userId:     session.user.id,
      action:     'CLUB_DAY_EDITED',
      entityType: 'ClubDay',
      entityId:   id,
      changes:    JSON.stringify({ before: existing, after: updateData }),
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true, shift: updated })
  } catch (error) {
    console.error('Error editing shift:', error)
    return NextResponse.json({ error: error.message || 'Failed to update shift' }, { status: 500 })
  }
}

// ── DELETE: Remove a shift record ─────────────────────────────────────────────
export async function DELETE(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'Shift id is required' }, { status: 400 })
    }

    const existing = await prisma.clubDay.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Shift not found' }, { status: 404 })
    }

    await prisma.clubDay.delete({ where: { id } })

    const { ipAddress, userAgent } = getRequestMeta(request)
    await createAuditLog({
      userId:     session.user.id,
      action:     'CLUB_DAY_DELETED',
      entityType: 'ClubDay',
      entityId:   id,
      changes:    JSON.stringify({ deleted: existing }),
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true, message: 'Shift deleted successfully' })
  } catch (error) {
    console.error('Error deleting shift:', error)
    return NextResponse.json({ error: error.message || 'Failed to delete shift' }, { status: 500 })
  }
}
