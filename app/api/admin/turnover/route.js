import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const STAFF_ROLES = [
  'SUPER_ADMIN',
  'CO_FOUNDER',
  'BUSINESS_OWNER',
  'MANAGER',
  'RECEPTIONIST',
  'CASHIER',
  'ACCOUNTANT',
  'INVENTORY_MANAGER',
  'SUPPORT_AGENT',
]

function formatClockTime(dateObj) {
  if (!dateObj || Number.isNaN(new Date(dateObj).getTime())) return ''
  const d = new Date(dateObj)
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

function parseDateRange({ preset = 'this_month', from = null, to = null }) {
  const now = new Date()

  let startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
  let endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)

  if (from && to) {
    startDate = new Date(from)
    startDate.setHours(0, 0, 0, 0)
    endDate = new Date(to)
    endDate.setHours(23, 59, 59, 999)
    return { startDate, endDate }
  }

  switch (preset) {
    case 'today': {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
      break
    }
    case 'yesterday': {
      const y = new Date(now)
      y.setDate(y.getDate() - 1)
      startDate = new Date(y.getFullYear(), y.getMonth(), y.getDate(), 0, 0, 0, 0)
      endDate = new Date(y.getFullYear(), y.getMonth(), y.getDate(), 23, 59, 59, 999)
      break
    }
    case 'this_week': {
      const day = now.getDay()
      const diffToMon = (day === 0 ? -6 : 1) - day
      const mon = new Date(now)
      mon.setDate(now.getDate() + diffToMon)
      startDate = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate(), 0, 0, 0, 0)
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
      break
    }
    case 'last_7_days': {
      startDate = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000)
      startDate.setHours(0, 0, 0, 0)
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
      break
    }
    case 'this_month': {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)
      break
    }
    case 'last_month': {
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0)
      endDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)
      break
    }
    case 'this_year': {
      startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0)
      endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999)
      break
    }
    default: {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)
    }
  }

  return { startDate, endDate }
}

function extractCustomerDetails({ customer, booking, notes, defaultName = 'Counter Customer' }) {
  let name = null
  let phone = null

  if (booking) {
    if (booking.customerName) name = String(booking.customerName).trim()
    if (booking.phone) phone = String(booking.phone).trim()
  }

  if (!name && customer) {
    if (customer.user?.name) name = String(customer.user.name).trim()
  }
  if (!phone && customer) {
    if (customer.phone) phone = String(customer.phone).trim()
    else if (customer.user?.phone) phone = String(customer.user.phone).trim()
  }

  if (notes) {
    const raw = String(notes)

    if (!name) {
      const match = raw.match(/(?:Guest|Customer|Player|Walk-in Player|Counter Customer):\s*([^(—\n\r]+)/i)
      if (match && match[1]) {
        name = match[1].trim()
      }
    }

    if (!phone) {
      const parenMatch = raw.match(/\((?:Phone:\s*)?([+0-9\s-]{10,15})\)/i)
      if (parenMatch && parenMatch[1]) {
        phone = parenMatch[1].replace(/[\s-]/g, '').trim()
      } else {
        const phoneMatch = raw.match(/\b(?:\+?91)?[6-9]\d{9}\b/)
        if (phoneMatch && phoneMatch[0]) {
          phone = phoneMatch[0].trim()
        }
      }
    }
  }

  return {
    customerName: name || defaultName,
    customerPhone: phone || '—',
  }
}

function extractPartnerStarting({ partnerStartedBy, employee, notes }) {
  if (partnerStartedBy && String(partnerStartedBy).trim()) {
    return String(partnerStartedBy).trim()
  }
  if (employee?.user?.name) {
    return String(employee.user.name).trim()
  }
  if (employee?.name) {
    return String(employee.name).trim()
  }
  if (notes) {
    const match = String(notes).match(/\[Partner Starting:\s*([^\]]+)\]/i)
    if (match && match[1]) {
      return match[1].trim()
    }
  }
  return 'Vijay (Admin)'
}

export async function GET(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !STAFF_ROLES.includes(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const preset = searchParams.get('preset') || 'this_month'
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    const streamType = searchParams.get('type') || 'ALL'
    const paymentMethodFilter = searchParams.get('method') || 'ALL'

    const { startDate, endDate } = parseDateRange({ preset, from, to })

    // 1. Fetch Gaming Sessions in date window
    const sessions = await prisma.gamingSession.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
        ...(paymentMethodFilter !== 'ALL' ? { paymentMethod: paymentMethodFilter } : {}),
      },
      include: {
        table: true,
        employee: { include: { user: true } },
        customer: { include: { user: true } },
        booking: {
          include: {
            customer: { include: { user: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    // 2. Fetch all POS Sales in date window (including session tabs and counter sales)
    const allPosSales = await prisma.pOSSale.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
        ...(paymentMethodFilter !== 'ALL' ? { paymentMethod: paymentMethodFilter } : {}),
      },
      include: {
        employee: { include: { user: true } },
        customer: { include: { user: true } },
        items: { include: { product: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    // 3. Group POS sales by session ID (SESSION_TAB:sessionId)
    const sessionTabSalesMap = {}
    const standalonePosSales = []

    for (const pos of allPosSales) {
      if (pos.notes && pos.notes.includes('SESSION_TAB:')) {
        const match = pos.notes.match(/SESSION_TAB:([a-zA-Z0-9_-]+)/)
        if (match && match[1]) {
          const sId = match[1]
          if (!sessionTabSalesMap[sId]) sessionTabSalesMap[sId] = []
          sessionTabSalesMap[sId].push(pos)
          continue
        }
      }
      standalonePosSales.push(pos)
    }

    // 4. Fetch Payments in date window
    const payments = await prisma.payment.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
        ...(paymentMethodFilter !== 'ALL' ? { paymentMethod: paymentMethodFilter } : {}),
      },
      include: {
        booking: {
          include: {
            table: true,
            customer: { include: { user: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    // 5. Fetch ClubDay Shifts in date window
    const shifts = await prisma.clubDay.findMany({
      where: {
        startedAt: { gte: startDate, lte: endDate },
      },
      orderBy: { startedAt: 'desc' },
    })

    const transactions = []

    // Map Sessions with their playing time window, duration in minutes, consumables taken, and partner starting
    if (streamType === 'ALL' || streamType === 'SESSION') {
      for (const s of sessions) {
        let net = Number(s.finalAmount || s.totalCharge || 0)
        let gross = Number(s.totalCharge || s.finalAmount || 0)
        const disc = Number(s.discountAmount || 0)
        const method = s.paymentMethod || 'CASH'

        const { customerName, customerPhone } = extractCustomerDetails({
          customer: s.customer,
          booking: s.booking,
          notes: s.notes,
          defaultName: 'Walk-in Player',
        })

        const partnerStarting = extractPartnerStarting({
          partnerStartedBy: s.partnerStartedBy,
          employee: s.employee,
          notes: s.notes,
        })

        // Time window: e.g. "10:00 AM - 11:00 AM" or "from 10 to 11"
        const startStr = formatClockTime(s.startTime || s.createdAt)
        const endDateTime = s.endTime || s.expectedEndTime
        const endStr = endDateTime ? formatClockTime(endDateTime) : 'Playing Now'
        const timePlayed = `${startStr} to ${endStr}`

        // Duration in minutes
        let durationMinutes = 60
        if (s.actualDuration && Number(s.actualDuration) > 0) {
          durationMinutes = Math.round(Number(s.actualDuration) * 60)
        } else if (s.startTime && s.endTime) {
          durationMinutes = Math.max(1, Math.round((new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000))
        }
        const durationFormatted = `${durationMinutes} mins (${(durationMinutes / 60).toFixed(1)}h)`

        // Consumables / Items taken while playing (e.g. Coca Cola, Chips, Red Bull, etc.)
        const tabSalesForThisSession = sessionTabSalesMap[s.id] || []
        const consumablesList = []
        let consumablesTotal = 0

        for (const tabSale of tabSalesForThisSession) {
          consumablesTotal += Number(tabSale.totalAmount || 0)
          for (const it of tabSale.items || []) {
            const qty = Number(it.quantity || 1)
            const pName = it.product?.name || 'Item'
            consumablesList.push(`${qty}x ${pName}`)
          }
        }

        // Combine consumables total into overall amount if separate
        if (consumablesTotal > 0 && s.totalCharge === s.finalAmount) {
          net += consumablesTotal
          gross += consumablesTotal
        }

        const tableName = s.table?.name || `Table ${s.table?.tableNumber || 1}`
        const consumablesDisplay =
          consumablesList.length > 0 ? consumablesList.join(', ') : 'None'
        const fullItemsDisplay =
          consumablesList.length > 0
            ? `${tableName} + ${consumablesList.join(', ')}`
            : `${tableName} (Table Only)`

        const d = new Date(s.startTime || s.createdAt)
        const dateStr = !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : ''

        transactions.push({
          id: s.id,
          ref: s.sessionRef || `SESS-${s.id.slice(-6).toUpperCase()}`,
          timestamp: s.startTime || s.createdAt,
          date: dateStr,
          time: startStr,
          type: 'TABLE_SESSION',
          typeLabel: 'Table Session',
          customerName,
          customerPhone,
          timePlayed,
          durationMinutes,
          durationFormatted,
          consumablesTaken: consumablesDisplay,
          fullItemsTaken: fullItemsDisplay,
          tableName,
          grossAmount: Number(gross.toFixed(2)),
          discountAmount: Number(disc.toFixed(2)),
          netAmount: Number(net.toFixed(2)),
          paymentMethod: method,
          status: s.paymentStatus || 'PAID',
          partnerStarting,
        })
      }
    }

    // Map Standalone Counter POS Sales (Food, beverages, snacks bought directly at counter)
    if (streamType === 'ALL' || streamType === 'POS') {
      for (const p of standalonePosSales) {
        const net = Number(p.totalAmount || 0)
        const disc = Number(p.discountAmount || 0)
        const gross = Number(p.subtotal || net + disc)
        const method = p.paymentMethod || 'CASH'

        const { customerName, customerPhone } = extractCustomerDetails({
          customer: p.customer,
          notes: p.notes,
          defaultName: 'Counter Customer',
        })

        const partnerStarting = extractPartnerStarting({
          partnerStartedBy: null,
          employee: p.employee,
          notes: p.notes,
        })

        const itemNames = (p.items || [])
          .map((item) => `${Number(item.quantity || 1)}x ${item.product?.name || 'Item'}`)
          .join(', ')

        const d = new Date(p.createdAt)
        const dateStr = !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : ''
        const timeStr = formatClockTime(p.createdAt)

        transactions.push({
          id: p.id,
          ref: p.saleRef || `POS-${p.id.slice(-6).toUpperCase()}`,
          timestamp: p.createdAt,
          date: dateStr,
          time: timeStr,
          type: 'POS_SALE',
          typeLabel: 'Counter Sale',
          customerName,
          customerPhone,
          timePlayed: 'Counter Purchase',
          durationMinutes: 0,
          durationFormatted: '—',
          consumablesTaken: itemNames || 'Food & Beverages',
          fullItemsTaken: itemNames || 'Food & Beverages',
          tableName: 'Counter',
          grossAmount: Number(gross.toFixed(2)),
          discountAmount: Number(disc.toFixed(2)),
          netAmount: Number(net.toFixed(2)),
          paymentMethod: method,
          status: p.paymentStatus || 'PAID',
          partnerStarting,
        })
      }
    }

    // Map Booking Advance Payments
    if (streamType === 'ALL' || streamType === 'BOOKING') {
      const sessionBookingIds = new Set(sessions.map((s) => s.bookingId).filter(Boolean))
      for (const pay of payments) {
        if (pay.bookingId && sessionBookingIds.has(pay.bookingId)) {
          continue
        }
        const amt = Number(pay.amount || 0)
        const method = pay.paymentMethod || 'UPI'

        const { customerName, customerPhone } = extractCustomerDetails({
          customer: pay.booking?.customer,
          booking: pay.booking,
          notes: pay.metadata,
          defaultName: 'Advance Booking Guest',
        })

        const partnerStarting = extractPartnerStarting({
          partnerStartedBy: pay.booking?.partnerStartedBy,
          employee: null,
          notes: pay.metadata,
        })

        const d = new Date(pay.paidAt || pay.createdAt)
        const dateStr = !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : ''
        const timeStr = formatClockTime(pay.paidAt || pay.createdAt)

        const startB = pay.booking?.startTime || ''
        const endB = pay.booking?.endTime || ''
        const timePlayed = startB && endB ? `${startB} to ${endB}` : 'Advance Booking'
        const durHours = Number(pay.booking?.durationHours || 1)
        const durationMinutes = Math.round(durHours * 60)

        transactions.push({
          id: pay.id,
          ref: `PAY-${pay.id.slice(-6).toUpperCase()}`,
          timestamp: pay.paidAt || pay.createdAt,
          date: dateStr,
          time: timeStr,
          type: 'BOOKING_ADVANCE',
          typeLabel: 'Advance Booking Prepayment',
          customerName,
          customerPhone,
          timePlayed,
          durationMinutes,
          durationFormatted: `${durationMinutes} mins (${durHours}h)`,
          consumablesTaken: 'Advance Slot',
          fullItemsTaken: pay.booking?.table ? `${pay.booking.table.name} Advance Slot` : 'Online Booking Advance',
          tableName: pay.booking?.table?.name || 'Advance Slot',
          grossAmount: Number(amt.toFixed(2)),
          discountAmount: 0,
          netAmount: Number(amt.toFixed(2)),
          paymentMethod: method,
          status: pay.status || 'PAID',
          partnerStarting,
        })
      }
    }

    // Sort newest first
    transactions.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

    // Aggregates
    let totalGross = 0
    let totalNet = 0
    let totalDiscounts = 0
    let totalCash = 0
    let totalUpi = 0
    let totalCard = 0
    let sessionRevenue = 0
    let posRevenue = 0
    let bookingRevenue = 0

    const dailyMap = {}

    for (const t of transactions) {
      if (t.status === 'PAID' || t.status === 'CONFIRMED') {
        totalGross += t.grossAmount
        totalNet += t.netAmount
        totalDiscounts += t.discountAmount

        if (t.paymentMethod === 'CASH') totalCash += t.netAmount
        else if (t.paymentMethod === 'UPI' || t.paymentMethod === 'ONLINE') totalUpi += t.netAmount
        else if (t.paymentMethod === 'CARD') totalCard += t.netAmount
        else totalUpi += t.netAmount

        if (t.type === 'TABLE_SESSION') sessionRevenue += t.netAmount
        else if (t.type === 'POS_SALE') posRevenue += t.netAmount
        else if (t.type === 'BOOKING_ADVANCE') bookingRevenue += t.netAmount

        const dayKey = t.date
        if (!dailyMap[dayKey]) {
          dailyMap[dayKey] = {
            date: dayKey,
            sessionRev: 0,
            posRev: 0,
            bookingRev: 0,
            cashRev: 0,
            onlineRev: 0,
            totalTurnover: 0,
            transactionsCount: 0,
          }
        }
        dailyMap[dayKey].totalTurnover += t.netAmount
        dailyMap[dayKey].transactionsCount += 1
        if (t.type === 'TABLE_SESSION') dailyMap[dayKey].sessionRev += t.netAmount
        else if (t.type === 'POS_SALE') dailyMap[dayKey].posRev += t.netAmount
        else if (t.type === 'BOOKING_ADVANCE') dailyMap[dayKey].bookingRev += t.netAmount

        if (t.paymentMethod === 'CASH') dailyMap[dayKey].cashRev += t.netAmount
        else dailyMap[dayKey].onlineRev += t.netAmount
      }
    }

    const dailyBreakdown = Object.values(dailyMap).sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    )

    const paidCount = transactions.filter(
      (t) => t.status === 'PAID' || t.status === 'CONFIRMED'
    ).length
    const avgTicket = paidCount > 0 ? (totalNet / paidCount).toFixed(2) : 0

    return NextResponse.json({
      meta: {
        preset,
        startDate: startDate.toISOString().slice(0, 10),
        endDate: endDate.toISOString().slice(0, 10),
        streamType,
        paymentMethodFilter,
      },
      summary: {
        totalTurnover: Number(totalNet.toFixed(2)),
        grossTurnover: Number(totalGross.toFixed(2)),
        totalDiscounts: Number(totalDiscounts.toFixed(2)),
        cashRevenue: Number(totalCash.toFixed(2)),
        upiRevenue: Number(totalUpi.toFixed(2)),
        cardRevenue: Number(totalCard.toFixed(2)),
        sessionRevenue: Number(sessionRevenue.toFixed(2)),
        posRevenue: Number(posRevenue.toFixed(2)),
        bookingRevenue: Number(bookingRevenue.toFixed(2)),
        transactionsCount: transactions.length,
        paidTransactionsCount: paidCount,
        averageTicket: Number(avgTicket),
      },
      dailyBreakdown,
      shifts,
      transactions,
    })
  } catch (error) {
    console.error('Error fetching turnover history:', error)
    return NextResponse.json(
      { error: 'Failed to fetch turnover history' },
      { status: 500 }
    )
  }
}
