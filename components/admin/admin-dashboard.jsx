"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Calendar,
  Clock,
  CreditCard,
  TrendingUp,
  CheckCircle,
  XCircle,
  Gamepad2,
  Table2,
  UserPlus,
  ShoppingCart,
  Plus,
  Trash2,
  CheckCircle2,
  RefreshCw,
  User,
  Users,
  UserCheck,
  Sparkles,
  LogOut,
  Search,
  Pause,
  Play,
  Gift,
  Trophy,
  Edit2,
  BookOpen,
  FileText,
  Check,
  Phone,
  AlertTriangle,
  Volume2,
  VolumeX,
  Bell,
  ShoppingBag,
} from 'lucide-react'
import { toast } from 'sonner'

/**
 * Computes the live countdown timer for a table session.
 * When a user books 1 hour (60 mins = 3600s), it starts at 59:59 min and counts down to 00:00!
 */
function formatClockTime(dateObj) {
  if (!dateObj || Number.isNaN(dateObj.getTime())) return '--:--'
  return dateObj.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

function getCountdownTimer(sess, nowMs) {
  if (!sess) {
    return {
      formatted: '00:00',
      remainingSec: 0,
      totalSec: 0,
      isExpired: false,
      isOvertime: false,
      overtimeSec: 0,
      overtimeFormatted: '+00:00',
      isLowTime: false,
      progressPct: 0,
      startTimeLabel: '--:--',
      endTimeLabel: '--:--',
    }
  }

  const totalSec = Math.max(60, Math.round(Number(sess.durationHours || 1) * 3600))
  const startMs = sess.startTime ? new Date(sess.startTime).getTime() : nowMs
  const isPaused = sess.status === 'PAUSED'
  const effectiveNow = isPaused && sess.pausedAtMs ? Number(sess.pausedAtMs) : nowMs
  const totalPausedMs = Number(sess.totalPausedMs || 0)
  const endMs = startMs + totalSec * 1000 + totalPausedMs
  const elapsedSec = Math.max(0, Math.floor((effectiveNow - startMs - totalPausedMs) / 1000))

  const isCountUpMode =
    sess.snookerGameMode === 'RD' || sess.snookerGameMode === 'EXTRA_GAME'
  if (isCountUpMode) {
    const upMins = Math.floor(elapsedSec / 60)
    const upSecs = elapsedSec % 60
    const formatted = `${String(upMins).padStart(2, '0')}:${String(upSecs).padStart(2, '0')}`
    const elapsedMinsCeil = Math.max(1, Math.ceil(elapsedSec / 60))
    const rdRate = Number(sess.rdRatePerMin ?? 5)
    const liveRdCharge =
      sess.snookerGameMode === 'RD'
        ? sess.isPriceLocked
          ? Number(sess.tableCharge ?? 0)
          : Number((elapsedMinsCeil * rdRate).toFixed(2))
        : null

    return {
      formatted,
      remainingSec: 0,
      totalSec,
      isCountUp: true,
      isPaused,
      isExpired: false,
      isOvertime: false,
      overtimeSec: 0,
      overtimeFormatted: '+00:00',
      isLowTime: false,
      progressPct: 100,
      liveRdCharge,
      startTimeLabel: formatClockTime(new Date(startMs)),
      endTimeLabel: sess.isRdCompleted
        ? 'Completed'
        : isPaused
        ? 'Paused'
        : sess.snookerGameMode === 'RD'
        ? `₹${rdRate}/min`
        : 'Live',
    }
  }

  const isExpired = elapsedSec >= totalSec
  const overtimeSec = isExpired ? elapsedSec - totalSec : 0
  const otMins = Math.floor(overtimeSec / 60)
  const otSecs = overtimeSec % 60
  const overtimeFormatted = `+${String(otMins).padStart(2, '0')}:${String(otSecs).padStart(2, '0')}`

  // Start at (totalSec - 1) so 1 hour (3600s) starts at 3599s = 59:59 min and goes to 00:00
  const remainingSec = Math.max(0, totalSec - 1 - elapsedSec)
  const mins = Math.floor(remainingSec / 60)
  const secs = remainingSec % 60
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  const progressPct = isExpired
    ? 0
    : Math.min(
        100,
        Math.max(0, (remainingSec / Math.max(1, totalSec - 1)) * 100)
      )

  return {
    formatted,
    remainingSec,
    totalSec,
    isExpired,
    isOvertime: isExpired,
    overtimeSec,
    overtimeFormatted,
    isLowTime: !isExpired && remainingSec > 0 && remainingSec <= 300, // Last 5 minutes warning
    progressPct,
    startTimeLabel: formatClockTime(new Date(startMs)),
    endTimeLabel: formatClockTime(new Date(endMs)),
  }
}

/**
 * Synthesizes an emergency overtime siren sound using Web Audio API
 */
function playOvertimeSiren() {
  if (typeof window === 'undefined') return
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    const ctx = new AudioContextClass()
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sawtooth'

    // Oscillating dual-tone emergency siren sound (740Hz -> 980Hz repeating pulses)
    const cycleTime = 0.35
    for (let i = 0; i < 4; i++) {
      const t = now + i * cycleTime
      osc.frequency.setValueAtTime(740, t)
      osc.frequency.linearRampToValueAtTime(980, t + cycleTime * 0.5)
      osc.frequency.linearRampToValueAtTime(740, t + cycleTime)
    }

    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(0.35, now + 0.05)
    gain.gain.setValueAtTime(0.35, now + 1.35)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.45)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    osc.stop(now + 1.45)
  } catch (e) {
    console.error('Audio siren error:', e)
  }
}

function StatCard({ title, value, sub, icon: Icon, accent = false, loading }) {
  return (
    <Card className="bg-[#111615] border-white/10">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-[#929B95]">
          {title}
        </CardTitle>
        <Icon className={`w-4 h-4 ${accent ? 'text-[#D6B36A]' : 'text-[#B6F36B]'}`} />
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="h-8 w-24 bg-white/5 rounded animate-pulse" />
        ) : (
          <>
            <div className="text-2xl font-bold text-[#F4F1E8]">{value}</div>
            {sub && <p className="text-xs text-[#929B95] mt-1">{sub}</p>}
          </>
        )}
      </CardContent>
    </Card>
  )
}

const STATUS_COLORS = {
  CONFIRMED: 'bg-green-500/20 text-green-400',
  PENDING_PAYMENT: 'bg-yellow-500/20 text-yellow-400',
  CANCELLED: 'bg-red-500/20 text-red-400',
  COMPLETED: 'bg-blue-500/20 text-blue-400',
  CHECKED_IN: 'bg-[#B6F36B]/20 text-[#B6F36B]',
  IN_PROGRESS: 'bg-purple-500/20 text-purple-400',
  EXPIRED: 'bg-gray-500/20 text-gray-400',
  NO_SHOW: 'bg-orange-500/20 text-orange-400',
}

export default function AdminDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedTableId, setSelectedTableId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [mounted, setMounted] = useState(false)
  const [dayStatus, setDayStatus] = useState({ isOpen: false, activeShift: null })

  const fetchDayStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/day-status', { cache: 'no-store' })
      if (res.ok) {
        const json = await res.json()
        setDayStatus(json)
      }
    } catch (err) {
      console.error('Error fetching day status:', err)
    }
  }, [])

  const handleQuickStartDay = async () => {
    try {
      const res = await fetch('/api/admin/day-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'START_DAY' }),
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error || 'Failed to start day')
      toast.success('🌅 Club Day Started! Floor operations are now LIVE.')
      fetchDayStatus()
      fetchDashboard(true)
    } catch (e) {
      toast.error(e.message)
    }
  }

  // Walk-in start form inside Table modal
  const [walkInName, setWalkInName] = useState('')
  const [walkInPhone, setWalkInPhone] = useState('')
  const [walkInEmail, setWalkInEmail] = useState('')
  const [walkInDuration, setWalkInDuration] = useState('1')
  const [walkInPrice, setWalkInPrice] = useState('')
  const [walkInPartnerStarting, setWalkInPartnerStarting] = useState('')
  const [walkInType, setWalkInType] = useState('WALK_IN') // 'WALK_IN' (Pending) | 'ONLINE_PAID' (Paid)
  const [applyFreeReward, setApplyFreeReward] = useState(true)
  const [walkInIsFrameMode, setWalkInIsFrameMode] = useState(false)
  const [walkInSnookerGame, setWalkInSnookerGame] = useState('REGULAR') // 'REGULAR' | 'RD' | 'EXTRA_GAME'

  // Quick Walk-in Point of Sale modal (for extras without a table bill)
  const [quickPosOpen, setQuickPosOpen] = useState(false)
  const [quickPosCustomerNote, setQuickPosCustomerNote] = useState('')
  const [quickPosCart, setQuickPosCart] = useState({}) // { [productId]: qty }
  const [quickPosOtherNote, setQuickPosOtherNote] = useState('')
  const [quickPosOtherAmount, setQuickPosOtherAmount] = useState('0')
  const [quickPosPaymentMethod, setQuickPosPaymentMethod] = useState('CASH')
  const [quickPosSubmitting, setQuickPosSubmitting] = useState(false)

  const openQuickPosModal = () => {
    setQuickPosCustomerNote('')
    setQuickPosCart({})
    setQuickPosOtherNote('')
    setQuickPosOtherAmount('0')
    setQuickPosPaymentMethod('CASH')
    setQuickPosOpen(true)
  }

  const updateQuickPosQty = (productId, delta, maxStock = 9999) => {
    setQuickPosCart((prev) => {
      const cur = Number(prev[productId] || 0)
      const next = Math.max(0, Math.min(maxStock, cur + delta))
      if (next === 0) {
        const copy = { ...prev }
        delete copy[productId]
        return copy
      }
      return { ...prev, [productId]: next }
    })
  }

  // Inline editor for modifying an active session's Duration & Table Price
  const [editingActiveSession, setEditingActiveSession] = useState(false)
  const [editSessionDuration, setEditSessionDuration] = useState('1')
  const [editSessionPrice, setEditSessionPrice] = useState('200')

  // Loyalty & Rewards Engine inline rule editor state on Dashboard
  const [editingRule, setEditingRule] = useState(null)
  const [ruleForm, setRuleForm] = useState({
    id: '',
    name: '5-Hour Milestone',
    hoursRequired: '5',
    bonusHours: '1',
    validForDays: '90',
    isActive: true,
  })

  // POS Tab state inside Table modal
  const [posCategory, setPosCategory] = useState('ALL')
  const [posSearch, setPosSearch] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('CASH')

  // Unified Add Entry / Booking Modal state (One dialog for Past Notepad & Future Phone Call)
  const [entryModalOpen, setEntryModalOpen] = useState(false)
  const [entryMode, setEntryMode] = useState('FUTURE') // 'FUTURE' | 'PAST_SESSION' | 'POS_SALE'

  // Past Entry (Offline Notepad) state
  const [pastEntryModalOpen, setPastEntryModalOpen] = useState(false)
  const [pastEntrySubmitting, setPastEntrySubmitting] = useState(false)
  const [pastEntryType, setPastEntryType] = useState('TABLE_SESSION') // 'TABLE_SESSION' | 'POS_SALE'
  const [pastEntryDate, setPastEntryDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [pastEntryTableId, setPastEntryTableId] = useState('')
  const [pastEntryStartTime, setPastEntryStartTime] = useState('14:00')
  const [pastEntryEndTime, setPastEntryEndTime] = useState('16:00')
  const [pastEntryDuration, setPastEntryDuration] = useState('2')
  const [pastEntryPlayerName, setPastEntryPlayerName] = useState('')
  const [pastEntryPlayerPhone, setPastEntryPlayerPhone] = useState('')
  const [pastEntryPlayerEmail, setPastEntryPlayerEmail] = useState('')
  const [pastEntryCustomPrice, setPastEntryCustomPrice] = useState('')
  const [pastEntryPaymentStatus, setPastEntryPaymentStatus] = useState('PAID')
  const [pastEntryPaymentMethod, setPastEntryPaymentMethod] = useState('CASH')
  const [pastEntryNotes, setPastEntryNotes] = useState('')
  const [pastPartnerStarting, setPastPartnerStarting] = useState('')
  const [futurePartnerStarting, setFuturePartnerStarting] = useState('')
  const [employeesList, setEmployeesList] = useState([])
  const [pastEntryPosItems, setPastEntryPosItems] = useState([]) // [{ productId, quantity, unitPrice, productName }]
  const [pastSelectedPosProduct, setPastSelectedPosProduct] = useState('')
  const [pastPosQty, setPastPosQty] = useState(1)
  const [clientSearchFilter, setClientSearchFilter] = useState('')

  // Future Booking (Phone Call / Advance) state
  const [futureBookingModalOpen, setFutureBookingModalOpen] = useState(false)
  const [futureBookingSubmitting, setFutureBookingSubmitting] = useState(false)
  const [futureDate, setFutureDate] = useState(() => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    return tomorrow.toISOString().slice(0, 10)
  })
  const [futureTableId, setFutureTableId] = useState('')
  const [futureStartTime, setFutureStartTime] = useState('18:00')
  const [futureDuration, setFutureDuration] = useState('1')
  const [futureCustomerName, setFutureCustomerName] = useState('')
  const [futureCustomerPhone, setFutureCustomerPhone] = useState('')
  const [futureCustomerEmail, setFutureCustomerEmail] = useState('')
  const [futureCustomPrice, setFutureCustomPrice] = useState('')
  const [futureAdvanceAmount, setFutureAdvanceAmount] = useState('0')
  const [futurePaymentMethod, setFuturePaymentMethod] = useState('UPI')
  const [futureNotes, setFutureNotes] = useState('')
  const [futureScheduleBookings, setFutureScheduleBookings] = useState([])
  const [loadingFutureSchedule, setLoadingFutureSchedule] = useState(false)

  // Fetch all bookings on futureDate so the admin sees the table schedule in real-time
  useEffect(() => {
    if (!entryModalOpen || entryMode !== 'FUTURE' || !futureDate) return
    let active = true
    setLoadingFutureSchedule(true)
    fetch(`/api/tables?date=${futureDate}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return
        if (data.allDayBookings) {
          setFutureScheduleBookings(data.allDayBookings)
        }
      })
      .catch((e) => console.error('Error fetching table schedule:', e))
      .finally(() => {
        if (active) setLoadingFutureSchedule(false)
      })
    return () => {
      active = false
    }
  }, [entryModalOpen, entryMode, futureDate])

  const openEntryModal = (mode = 'FUTURE') => {
    setEntryMode(mode)
    if (mode === 'POS_SALE') {
      setPastEntryType('POS_SALE')
    } else if (mode === 'PAST_SESSION') {
      setPastEntryType('TABLE_SESSION')
    }
    if (tables.length > 0) {
      if (!futureTableId) setFutureTableId(tables[0].id)
      if (!pastEntryTableId) setPastEntryTableId(tables[0].id)
    }
    setEntryModalOpen(true)
  }

  const closeEntryModal = () => {
    setEntryModalOpen(false)
    setPastEntryModalOpen(false)
    setFutureBookingModalOpen(false)
    setFutureCustomerName('')
    setFutureCustomerPhone('')
    setFutureCustomerEmail('')
    setFutureCustomPrice('')
    setFutureAdvanceAmount('0')
    setFutureNotes('')
    setFuturePartnerStarting('')
    setPastPartnerStarting('')
    setPastEntryPosItems([])
    setPastEntryCustomPrice('')
    setPastEntryPlayerName('')
    setPastEntryPlayerPhone('')
    setPastEntryPlayerEmail('')
    setPastEntryNotes('')
  }

  const fetchDashboard = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      fetchDayStatus()
      const res = await fetch('/api/admin/dashboard', { cache: 'no-store' })
      const rawText = await res.text()
      let json = {}
      try {
        json = rawText ? JSON.parse(rawText) : {}
      } catch {
        throw new Error(`Server error (${res.status}) while loading dashboard`)
      }
      if (!res.ok) throw new Error(json.error || 'Failed to load dashboard')
      setData(json)
      setError(null)
    } catch (e) {
      setError(e.message)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [fetchDayStatus])

  const handleQuickApproveBooking = async (bookingId) => {
    try {
      const res = await fetch('/api/admin/bookings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, status: 'CONFIRMED' }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Failed to approve booking')
        return
      }
      toast.success('Booking approved! Table is now locked and payment confirmed.')
      fetchDashboard(true)
    } catch (err) {
      toast.error('Failed to approve booking')
    }
  }

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    fetchDashboard()
    fetch('/api/admin/employees')
      .then((r) => r.json())
      .then((d) => {
        const list = Array.isArray(d) ? d : d.employees || []
        const formatted = list.map((e) => ({
          id: e.id,
          name: e.user?.name || e.name || 'Staff',
          role: e.user?.role || e.role || 'Staff',
        }))
        if (formatted.length > 0) setEmployeesList(formatted)
      })
      .catch(() => {})
    const timerInterval = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    const pollInterval = setInterval(() => {
      fetchDashboard(true)
    }, 20000)
    return () => {
      clearInterval(timerInterval)
      clearInterval(pollInterval)
    }
  }, [fetchDashboard])

  const [sirenMuted, setSirenMuted] = useState(false)
  const lastAlertedTimesRef = useRef({})

  // Real-time Overtime Monitor: Plays audio siren & fires toast alert when a pool session hits 00:00
  useEffect(() => {
    if (!data?.tables || data.tables.length === 0) return

    const now = Date.now()
    for (const table of data.tables) {
      const sess = table.activeSession
      if (sess && sess.status === 'ACTIVE') {
        const timer = getCountdownTimer(sess, now)
        if (timer.isExpired) {
          const lastAlert = lastAlertedTimesRef.current[sess.id] || 0
          // Trigger siren alert when first reaching 00:00, and re-alert every 60 seconds
          if (now - lastAlert >= 60000) {
            lastAlertedTimesRef.current[sess.id] = now
            if (!sirenMuted) {
              playOvertimeSiren()
            }
            toast.error(
              `🚨 TIME'S UP on ${table.name}! (${sess.playerName}) — Overtime started!`,
              {
                duration: 7000,
                action: {
                  label: 'Manage Table',
                  onClick: () => setSelectedTableId(table.id),
                },
              }
            )
          }
        }
      }
    }
  }, [nowMs, data?.tables, sirenMuted])

  const stats = data?.stats ?? {}
  const recent = data?.recentBookings ?? []
  const recentPast = data?.recentPastSessions ?? []
  const recentPosSales = data?.recentPosSales ?? []
  const tables = data?.tables ?? []
  const products = data?.products ?? []
  const quickPosProductsTotal = products.reduce((sum, p) => {
    const qty = Number(quickPosCart[p.id] || 0)
    return sum + qty * Number(p.sellingPrice || 0)
  }, 0)
  const quickPosOtherNum = Math.max(0, Number(quickPosOtherAmount || 0) || 0)
  const quickPosTotal = Number((quickPosProductsTotal + quickPosOtherNum).toFixed(2))

  const handleSubmitQuickPos = async (e) => {
    if (e) e.preventDefault()
    if (quickPosTotal <= 0) {
      toast.error('Add at least one item or custom amount')
      return
    }
    try {
      setQuickPosSubmitting(true)
      const items = Object.entries(quickPosCart)
        .filter(([, qty]) => Number(qty) > 0)
        .map(([productId, quantity]) => ({ productId, quantity: Number(quantity) }))

      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE_WALKIN_POS_SALE',
          customerNote: quickPosCustomerNote.trim(),
          items,
          otherItemNote: quickPosOtherNote.trim(),
          otherItemAmount: quickPosOtherNum,
          paymentMethod: quickPosPaymentMethod,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to add sale')

      toast.success(`🛒 Sale added to Today's Total, Inventory & Turnover (₹${quickPosTotal})!`)
      setQuickPosOpen(false)
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message || 'Failed to record sale')
    } finally {
      setQuickPosSubmitting(false)
    }
  }
  const categories = data?.categories ?? []
  const savedClients = data?.savedClients ?? []
  const loyaltyRules = data?.loyaltyRules ?? []
  const allEmployees =
    employeesList.length > 0 ? employeesList : data?.employees ?? []

  const selectedTable = tables.find((t) => t.id === selectedTableId) || null
  const activeSession = selectedTable?.activeSession || null

  // Match typed phone, email, or name against savedClients (Walk-in & Online clients)
  const rawTypedDigits = walkInPhone ? String(walkInPhone).replace(/\D/g, '') : ''
  const cleanTypedPhone =
    rawTypedDigits.length >= 10
      ? rawTypedDigits.slice(-10)
      : rawTypedDigits.length >= 6
      ? rawTypedDigits
      : ''
  const cleanTypedEmail = walkInEmail ? walkInEmail.trim().toLowerCase() : ''
  const cleanTypedName = walkInName ? walkInName.trim().toLowerCase() : ''

  const matchedClientByPhone =
    (cleanTypedPhone
      ? savedClients.find(
          (c) =>
            c.phone &&
            (c.phone === cleanTypedPhone || c.phone.endsWith(cleanTypedPhone))
        )
      : null) ||
    (cleanTypedEmail
      ? savedClients.find(
          (c) => c.email && c.email.toLowerCase() === cleanTypedEmail
        )
      : null) ||
    (cleanTypedName
      ? savedClients.find(
          (c) => c.name && c.name.trim().toLowerCase() === cleanTypedName
        )
      : null) ||
    null

  const isNoOfferMode =
    walkInIsFrameMode ||
    walkInSnookerGame === 'RD' ||
    walkInSnookerGame === 'EXTRA_GAME'
  const availableRewardHours = Number(matchedClientByPhone?.rewardBalance || 0)
  const plannedWalkInHours = Math.max(0.1, Number(walkInDuration || 1))
  const redeemableHoursNow =
    !isNoOfferMode && applyFreeReward && availableRewardHours > 0
      ? Math.min(availableRewardHours, plannedWalkInHours)
      : 0

  const handleSelectSavedClient = (client) => {
    if (!client) return
    setWalkInName(client.name || '')
    setWalkInPhone(client.phone || '')
    setWalkInEmail(client.email || '')
    setApplyFreeReward(true)
  }

  const handlePhoneInputChange = (val) => {
    setWalkInPhone(val)
    const digits = String(val).replace(/\D/g, '')
    const clean = digits.length >= 10 ? digits.slice(-10) : digits
    if (clean.length >= 10) {
      const found = savedClients.find(
        (c) => c.phone && (c.phone === clean || c.phone.endsWith(clean))
      )
      if (found) {
        if (!walkInName.trim()) setWalkInName(found.name)
        if (!walkInEmail.trim() && found.email) setWalkInEmail(found.email)
        setApplyFreeReward(true)
      }
    }
  }

  const handleEmailInputChange = (val) => {
    setWalkInEmail(val)
    const clean = String(val).trim().toLowerCase()
    if (clean.includes('@')) {
      const found = savedClients.find(
        (c) => c.email && c.email.toLowerCase() === clean
      )
      if (found) {
        if (!walkInName.trim()) setWalkInName(found.name)
        if (!walkInPhone.trim() && found.phone) setWalkInPhone(found.phone)
        setApplyFreeReward(true)
      }
    }
  }

  // Past Entry calculations & helpers
  const handleStartTimeChange = (newStart) => {
    setPastEntryStartTime(newStart)
    const [sh, sm] = String(newStart || '14:00').split(':').map(Number)
    const dur = parseFloat(pastEntryDuration) || 1
    const totalMins = (sh || 0) * 60 + (sm || 0) + Math.round(dur * 60)
    const endH = Math.floor(totalMins / 60) % 24
    const endM = totalMins % 60
    setPastEntryEndTime(`${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`)
  }

  const handleEndTimeChange = (newEnd) => {
    setPastEntryEndTime(newEnd)
    const [sh, sm] = String(pastEntryStartTime || '14:00').split(':').map(Number)
    const [eh, em] = String(newEnd || '15:00').split(':').map(Number)
    let startMins = (sh || 0) * 60 + (sm || 0)
    let endMins = (eh || 0) * 60 + (em || 0)
    if (endMins <= startMins) endMins += 1440
    const diffHours = Number(((endMins - startMins) / 60).toFixed(1))
    setPastEntryDuration(String(diffHours))
  }

  const handleDurationSelect = (durHours) => {
    setPastEntryDuration(String(durHours))
    const [sh, sm] = String(pastEntryStartTime || '14:00').split(':').map(Number)
    const totalMins = (sh || 0) * 60 + (sm || 0) + Math.round(Number(durHours) * 60)
    const endH = Math.floor(totalMins / 60) % 24
    const endM = totalMins % 60
    setPastEntryEndTime(`${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`)
  }

  const handleSelectPastSavedClient = (client) => {
    if (!client) return
    setPastEntryPlayerName(client.name || '')
    setPastEntryPlayerPhone(client.phone || '')
    setPastEntryPlayerEmail(client.email || '')
  }

  const handleAddPastPosItem = () => {
    if (!pastSelectedPosProduct) return
    const prod = products.find((p) => p.id === pastSelectedPosProduct)
    if (!prod) return
    const qty = Math.max(1, Number(pastPosQty || 1))
    setPastEntryPosItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.productId === prod.id)
      if (existingIdx >= 0) {
        const copy = [...prev]
        copy[existingIdx].quantity += qty
        return copy
      }
      return [
        ...prev,
        {
          productId: prod.id,
          productName: prod.name,
          quantity: qty,
          unitPrice: Number(prod.sellingPrice),
        },
      ]
    })
    setPastSelectedPosProduct('')
    setPastPosQty(1)
  }

  const handleRemovePastPosItem = (idx) => {
    setPastEntryPosItems((prev) => prev.filter((_, i) => i !== idx))
  }

  const selectedPastTable = tables.find((t) => t.id === pastEntryTableId) || tables[0] || null
  const pastTableHourlyRate = Number(selectedPastTable?.hourlyRate || 200)
  const pastCalculatedTableCharge = Number(
    ((parseFloat(pastEntryDuration) || 1) * pastTableHourlyRate).toFixed(2)
  )
  const pastEffectiveTableAmount =
    pastEntryCustomPrice !== '' && !Number.isNaN(Number(pastEntryCustomPrice))
      ? Number(pastEntryCustomPrice)
      : pastCalculatedTableCharge

  const pastPosSubtotal = pastEntryPosItems.reduce(
    (acc, it) => acc + Number(it.unitPrice || 0) * Number(it.quantity || 1),
    0
  )
  const pastGrandTotal =
    (pastEntryType === 'TABLE_SESSION' ? pastEffectiveTableAmount : 0) + pastPosSubtotal

  const handleSavePastEntry = async () => {
    const targetTableId = pastEntryTableId || tables[0]?.id
    if (pastEntryType === 'TABLE_SESSION' && !targetTableId) {
      toast.error('Please select a table')
      return
    }
    if (pastEntryType === 'POS_SALE' && pastEntryPosItems.length === 0) {
      toast.error('Please add at least one product for the POS sale')
      return
    }

    try {
      setPastEntrySubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_PAST_ENTRY',
          entryType: pastEntryType,
          tableId: targetTableId,
          date: pastEntryDate,
          startTime: pastEntryStartTime,
          endTime: pastEntryEndTime,
          durationHours: parseFloat(pastEntryDuration) || 1,
          tablePrice: pastEntryCustomPrice !== '' ? Number(pastEntryCustomPrice) : null,
          playerName: pastEntryPlayerName,
          playerPhone: pastEntryPlayerPhone,
          playerEmail: pastEntryPlayerEmail,
          paymentStatus: pastEntryPaymentStatus,
          paymentMethod: pastEntryPaymentMethod,
          posItems: pastEntryPosItems.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
          partnerStartedBy: pastPartnerStarting,
          notes: pastEntryNotes,
        }),
      })

      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to save past entry')

      toast.success(
        pastEntryType === 'TABLE_SESSION'
          ? `Past table session saved successfully! (₹${pastGrandTotal})`
          : `Past counter POS sale of ₹${pastGrandTotal} saved successfully!`
      )

      closeEntryModal()

      fetchDashboard()
    } catch (err) {
      toast.error(err.message || 'Error saving past entry')
    } finally {
      setPastEntrySubmitting(false)
    }
  }

  // Future Phone Booking calculations & helpers
  const targetFutureTableId = futureTableId || tables[0]?.id || ''
  const selectedFutureTable = tables.find((t) => t.id === targetFutureTableId) || tables[0] || null
  const futureHourlyRate = Number(selectedFutureTable?.hourlyRate || 200)
  const futureCalculatedTotal = Number(
    ((parseFloat(futureDuration) || 1) * futureHourlyRate).toFixed(2)
  )
  const futureFinalTotal =
    futureCustomPrice !== '' && !Number.isNaN(Number(futureCustomPrice))
      ? Number(futureCustomPrice)
      : futureCalculatedTotal

  // Filter schedule for the selected table on this day
  const currentTableFutureBookings = futureScheduleBookings.filter(
    (b) => b.tableId === targetFutureTableId
  )

  // Check if current chosen time slot conflicts with any existing booking
  const selectedFutureConflict = (() => {
    if (!futureStartTime || !futureDuration) return null
    const [sh, sm] = futureStartTime.split(':').map(Number)
    const durHours = parseFloat(futureDuration) || 1
    const endTotalMins = (sh || 0) * 60 + (sm || 0) + Math.round(durHours * 60)
    const endH = Math.floor(endTotalMins / 60) % 24
    const endM = endTotalMins % 60

    const overlaps = (bStart, bEnd) => {
      const [bsh, bsm] = bStart.split(':').map(Number)
      const [beh, bem] = bEnd.split(':').map(Number)
      const sA = (bsh || 0) * 60 + (bsm || 0)
      let eA = (beh || 0) * 60 + (bem || 0)
      if (eA <= sA) eA += 1440
      const sB = (sh || 0) * 60 + (sm || 0)
      let eB = (endH || 0) * 60 + (endM || 0)
      if (eB <= sB) eB += 1440
      return sA < eB && eA > sB
    }

    return (
      currentTableFutureBookings.find((b) => overlaps(b.startTime, b.endTime)) || null
    )
  })()

  const handleSelectFutureSavedClient = (client) => {
    if (!client) return
    setFutureCustomerName(client.name || '')
    setFutureCustomerPhone(client.phone || '')
    setFutureCustomerEmail(client.email || '')
  }

  const handleSaveFutureBooking = async () => {
    const targetTableId = futureTableId || tables[0]?.id
    if (!targetTableId) {
      toast.error('Please select a table')
      return
    }
    if (!futureCustomerName.trim() || !futureCustomerPhone.trim()) {
      toast.error('Customer Name and Phone Number are required for phone reservations')
      return
    }

    if (selectedFutureConflict) {
      toast.error(
        `Conflict: ${selectedFutureTable?.name} is already booked from ${selectedFutureConflict.startTime} to ${selectedFutureConflict.endTime} by ${selectedFutureConflict.customerName}`
      )
      return
    }

    try {
      setFutureBookingSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE_FUTURE_BOOKING',
          tableId: targetTableId,
          date: futureDate,
          startTime: futureStartTime,
          durationHours: parseFloat(futureDuration) || 1,
          totalAmount: futureCustomPrice !== '' ? Number(futureCustomPrice) : null,
          advanceAmount: parseFloat(futureAdvanceAmount) || 0,
          customerName: futureCustomerName,
          phone: futureCustomerPhone,
          email: futureCustomerEmail,
          paymentMethod: futurePaymentMethod,
          partnerStartedBy: futurePartnerStarting,
          notes: futureNotes,
        }),
      })

      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to create booking')

      toast.success(
        `Phone reservation confirmed for ${futureCustomerName} on ${new Date(futureDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} at ${futureStartTime}!`
      )

      closeEntryModal()

      fetchDashboard()

      fetch(`/api/tables?date=${futureDate}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.allDayBookings) setFutureScheduleBookings(d.allDayBookings)
        })
        .catch(() => {})
    } catch (err) {
      toast.error(err.message || 'Error creating phone booking')
    } finally {
      setFutureBookingSubmitting(false)
    }
  }

  const handleDurationChange = (newDurStr, tableObj = selectedTable) => {
    setWalkInIsFrameMode(false)
    setWalkInDuration(newDurStr)
    const numDur = Number(newDurStr)
    if (!Number.isNaN(numDur) && numDur > 0) {
      const tiers = Array.isArray(tableObj?.pricingTiers)
        ? tableObj.pricingTiers
        : []
      const matchedTier = tiers.find(
        (t) => Math.abs(Number(t.durationHours) - numDur) < 0.001
      )
      if (matchedTier) {
        setWalkInPrice(String(matchedTier.price))
      } else {
        setWalkInPrice(
          String(Math.round(numDur * Number(tableObj?.hourlyRate || 200)))
        )
      }
    }
  }

  const openTableModal = (table) => {
    setSelectedTableId(table.id)
    setWalkInName('')
    setWalkInPhone('')
    setWalkInEmail('')
    setWalkInPartnerStarting('')
    const tiers = Array.isArray(table?.pricingTiers) ? table.pricingTiers : []
    const defaultTier =
      tiers.find((t) => Number(t.durationHours) === 1) || tiers[0]
    setWalkInDuration(String(defaultTier?.durationHours ?? 1))
    setWalkInPrice(String(defaultTier?.price ?? Number(table.hourlyRate || 200)))
    setWalkInType('WALK_IN')
    setApplyFreeReward(true)
    setWalkInIsFrameMode(false)
    setWalkInSnookerGame('REGULAR')
    setEditingActiveSession(false)
    if (table.activeSession) {
      setEditSessionDuration(String(table.activeSession.durationHours || 1))
      setEditSessionPrice(String(table.activeSession.tableCharge ?? table.hourlyRate ?? 200))
    }
    setPosCategory('ALL')
    setPosSearch('')
  }

  const handleSaveTableRate = async (newHourlyRate) => {
    if (!selectedTable || !newHourlyRate || Number(newHourlyRate) <= 0) return
    try {
      setSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_TABLE_RATE',
          tableId: selectedTable.id,
          hourlyRate: Number(newHourlyRate),
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to update table rate')
      toast.success(
        `Updated ${selectedTable.name} default rate to ₹${Number(newHourlyRate)}/hr!`
      )
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdateActiveSessionDurationPrice = async (e) => {
    if (e) e.preventDefault()
    if (!activeSession) return
    const isLiveRdRateEdit =
      activeSession.snookerGameMode === 'RD' && !activeSession.isRdCompleted
    try {
      setSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isLiveRdRateEdit
            ? {
                action: 'UPDATE_SESSION_DURATION_PRICE',
                sessionId: activeSession.id,
                rdRatePerMin: Number(editSessionPrice || 0),
              }
            : {
                action: 'UPDATE_SESSION_DURATION_PRICE',
                sessionId: activeSession.id,
                durationHours: Number(editSessionDuration || 1),
                tablePrice: Number(editSessionPrice || 0),
              }
        ),
      })
      const json = await res.json()
      if (!res.ok)
        throw new Error(json.error || 'Failed to update session')
      toast.success(
        isLiveRdRateEdit
          ? `Updated RD rate to ₹${editSessionPrice}/min (live total ₹${json.liveCharge ?? editSessionPrice})!`
          : `Updated session to ${editSessionDuration}h (₹${editSessionPrice})!`
      )
      setEditingActiveSession(false)
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSaveLoyaltyRule = async (e) => {
    e.preventDefault()
    try {
      setSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_LOYALTY_RULE',
          id: ruleForm.id || undefined,
          name: ruleForm.name,
          hoursRequired: Number(ruleForm.hoursRequired),
          bonusHours: Number(ruleForm.bonusHours),
          validForDays: Number(ruleForm.validForDays || 90),
          isActive: ruleForm.isActive,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to save milestone rule')
      toast.success(
        `Milestone rule saved: Play ${ruleForm.hoursRequired}h → +${ruleForm.bonusHours}h Free Reward!`
      )
      setEditingRule(null)
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleQuickGrantReward = async (client, hours = 1) => {
    if (!client?.id) return
    try {
      setSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'GRANT_LOYALTY_REWARD',
          customerId: client.id,
          actionType: 'GRANT',
          hours,
          reason: `Quick +${hours}h Bonus Reward granted on Dashboard`,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to grant reward')
      toast.success(`🎁 Granted +${hours} Free Reward Hour to ${client.name}!`)
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleStartWalkInOrOnline = async (bookingId = null) => {
    if (!selectedTable) return
    if (!dayStatus.isOpen) {
      toast.error('⚠️ Club Day is currently closed (Read-Only Mode). Please start the day first to start live sessions.')
      return
    }
    if (!bookingId && !walkInName.trim()) {
      toast.error('Please enter player name (e.g. Sheshan)')
      return
    }
    try {
      setSubmitting(true)
      const parsedCustomPrice =
        walkInPrice !== '' && !Number.isNaN(Number(walkInPrice))
          ? Number(walkInPrice)
          : Number(walkInDuration || 1) * selectedTable.hourlyRate

      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'START_TABLE_SESSION',
          tableId: selectedTable.id,
          bookingId: bookingId || null,
          customerId: matchedClientByPhone?.id || null,
          playerName: walkInName.trim(),
          playerPhone: walkInPhone.trim(),
          playerEmail: walkInEmail.trim(),
          durationHours: Number(walkInDuration || 1),
          customTablePrice: parsedCustomPrice,
          redeemRewardHours: redeemableHoursNow,
          isFrameMode: walkInIsFrameMode,
          snookerGameMode:
            String(selectedTable?.type).toUpperCase() === 'SNOOKER'
              ? walkInSnookerGame
              : 'REGULAR',
          rdRate: Number(data?.frameSettings?.rdPricePerMin ?? 5),
          frameConfig: walkInIsFrameMode
            ? {
                frameMins:
                  String(selectedTable?.type).toUpperCase() === 'SNOOKER'
                    ? Number(data?.frameSettings?.snookerFrameMins ?? 25)
                    : Number(data?.frameSettings?.poolFrameMins ?? 20),
                framePrice:
                  walkInPrice !== '' && !Number.isNaN(Number(walkInPrice))
                    ? Number(walkInPrice)
                    : String(selectedTable?.type).toUpperCase() === 'SNOOKER'
                    ? Number(data?.frameSettings?.snookerFramePrice ?? 130)
                    : Number(data?.frameSettings?.poolFramePrice ?? 70),
                graceMins: Number(data?.frameSettings?.frameGraceMins ?? 5),
                overtimeRate: Number(data?.frameSettings?.frameOvertimeRate ?? 5),
              }
            : null,
          isPrepaid: walkInType === 'ONLINE_PAID',
          partnerStartedBy: walkInPartnerStarting || null,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to start table')

      if (bookingId) {
        toast.success(`Online booking checked in on ${selectedTable.name}`)
      } else if (json.redeemedReward) {
        toast.success(
          `🎁 ${redeemableHoursNow}h Loyalty Reward Applied for ${walkInName.trim()} — ₹0 Table Fee!`
        )
      } else if (json.isExistingClient) {
        toast.success(
          `Re-entry linked to saved client ${walkInName.trim()} — Loyalty & Hours updated!`
        )
      } else {
        toast.success(
          `Saved new client ${walkInName.trim()} in User DB & started ${selectedTable.name}!`
        )
      }
      setNowMs(Date.now())
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleExtendTable = async (
    additionalHours,
    sessionIdOverride = null,
    tableNameOverride = null,
    e = null
  ) => {
    if (e) e.stopPropagation()
    const targetSessionId = sessionIdOverride || activeSession?.id
    const targetTableName = tableNameOverride || selectedTable?.name || 'Table'
    if (!targetSessionId) return
    try {
      setSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'EXTEND_TABLE_SESSION',
          sessionId: targetSessionId,
          additionalHours,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to extend time')

      toast.success(`Added +${additionalHours}h to ${targetTableName}`)
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleTogglePauseSession = async (sessionId, currentStatus, e = null) => {
    if (e) e.stopPropagation()
    if (!sessionId) return
    try {
      setSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'TOGGLE_PAUSE_SESSION',
          sessionId,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to pause/resume session')

      toast.success(
        currentStatus === 'PAUSED' ? 'Session resumed' : 'Session paused'
      )
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleCompleteRdGame = async (sessionId) => {
    if (!sessionId) return
    try {
      setSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'COMPLETE_RD_GAME',
          sessionId,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to complete RD game')

      toast.success(`RD Game completed! Final table price locked at ₹${json.rdCharge}`)
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleAddPosProductToTable = async (product) => {
    if (!activeSession) return
    if (product.currentStock <= 0) {
      toast.error(`"${product.name}" is out of stock`)
      return
    }
    try {
      setSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_TABLE_POS_ITEM',
          sessionId: activeSession.id,
          productId: product.id,
          quantity: 1,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to add POS item')

      toast.success(
        `Added ${product.name} (₹${product.sellingPrice} Pending) to ${activeSession.playerName}'s tab`
      )
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleRemovePosItem = async (posSaleId, itemName) => {
    try {
      setSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REMOVE_TABLE_POS_ITEM',
          posSaleId,
        }),
      })
      if (!res.ok) throw new Error('Failed to remove item')
      toast.success(`Removed ${itemName} from player tab`)
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleMarkPaid = async ({
    scope = 'ALL',
    posSaleId = null,
    endSession = false,
  }) => {
    if (!activeSession) return
    try {
      setSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'MARK_PAID',
          sessionId: activeSession.id,
          scope,
          posSaleId,
          paymentMethod,
          endSession,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to mark paid')

      if (endSession) {
        toast.success(
          `All dues settled & ${selectedTable?.name} is now Available to Play!`
        )
        setSelectedTableId(null)
      } else {
        toast.success('Marked as PAID!')
      }
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleEndSessionOnly = async () => {
    if (!activeSession) return
    try {
      setSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'END_TABLE_SESSION',
          sessionId: activeSession.id,
          paymentMethod,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to finish session')

      toast.success(`${selectedTable?.name} freed and ready for next player!`)
      setSelectedTableId(null)
      await fetchDashboard(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const filteredPosProducts = products.filter((p) => {
    const matchesCat = posCategory === 'ALL' || p.categoryId === posCategory
    const matchesSearch =
      p.name?.toLowerCase().includes(posSearch.toLowerCase()) ||
      p.sku?.toLowerCase().includes(posSearch.toLowerCase())
    return matchesCat && matchesSearch
  })

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold font-space-grotesk text-[#F4F1E8]">
              Live Floor &amp; Club Dashboard
            </h1>
            {/* Live Clock Badge */}
            {mounted && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111615] border border-[#B6F36B]/30 shadow-sm shadow-[#B6F36B]/10">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#B6F36B] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#B6F36B]"></span>
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#B6F36B]">
                  LIVE
                </span>
                <span className="font-mono text-xs font-semibold text-[#F4F1E8]">
                  {new Date(nowMs).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: true,
                  })}
                </span>
              </div>
            )}
          </div>
          <p className="text-[#929B95] mt-1">
            Click any table to view the active player, manage their POS tab, or mark dues paid
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Prominent Live Digital Clock Widget */}
          {mounted && (
            <div className="hidden sm:flex items-center gap-3.5 px-4 py-2 rounded-xl bg-[#080A0A] border border-white/10 shadow-inner">
              <div className="w-10 h-10 rounded-lg bg-[#B6F36B]/10 border border-[#B6F36B]/20 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-[#B6F36B]" />
              </div>
              <div className="text-right">
                <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#F4F1E8] tracking-wider leading-none tabular-nums">
                  {new Date(nowMs).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: true,
                  })}
                </div>
                <div className="text-xs font-medium text-[#929B95] mt-1">
                  {new Date(nowMs).toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
              </div>
            </div>
          )}
          <Button
            onClick={openQuickPosModal}
            className="bg-[#D6B36A] hover:bg-[#D6B36A]/90 text-black font-semibold shadow-lg shadow-[#D6B36A]/20"
          >
            <ShoppingBag className="w-4 h-4 mr-1.5" />
            Point of Sale
          </Button>
          <Button
            onClick={() => openEntryModal('FUTURE')}
            className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold shadow-lg shadow-[#B6F36B]/20"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            + Add Booking / Entry
          </Button>
          <Button
            variant="outline"
            onClick={() => fetchDashboard()}
            className="border-white/15 text-[#F4F1E8] hover:bg-white/10"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh Floor
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 text-red-400 text-sm">
          Failed to load dashboard data: {error}
        </div>
      )}

      {/* Read-Only Mode Banner if Club Day is Closed */}
      {!dayStatus.isOpen && mounted && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-lg shadow-amber-500/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-amber-400 uppercase tracking-wider font-mono">
                  Club Day is Closed — Read-Only Mode
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30">
                  FLOOR LOCKED
                </span>
              </div>
              <p className="text-xs text-[#929B95] mt-0.5">
                Table sessions, timers, and counter POS sales are in read-only mode until you start today’s operations.
              </p>
            </div>
          </div>
          <Button
            onClick={handleQuickStartDay}
            className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold text-xs px-4 py-2 shrink-0 shadow-lg shadow-[#B6F36B]/20"
          >
            <Play className="w-3.5 h-3.5 mr-1.5 fill-black" />
            Start Day Operations Now
          </Button>
        </div>
      )}

      {/* ── MAIN FEATURE: Interactive Live Floor Tables (All 6+ Tables) ── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Table2 className="w-5 h-5 text-[#B6F36B]" />
            <h2 className="text-xl font-bold font-space-grotesk text-[#F4F1E8]">
              Live Club Tables ({tables.length})
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#929B95] flex-wrap">
            <button
              type="button"
              onClick={openQuickPosModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#D6B36A] hover:bg-[#D6B36A]/90 text-black shadow-sm shadow-[#D6B36A]/20 transition-all"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Point of Sale
            </button>
            <button
              type="button"
              onClick={() => {
                if (sirenMuted) {
                  setSirenMuted(false)
                  playOvertimeSiren()
                  toast.success('Overtime siren sound enabled')
                } else {
                  setSirenMuted(true)
                  toast.info('Overtime siren sound muted')
                }
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                sirenMuted
                  ? 'bg-white/5 border-white/10 text-[#929B95] hover:text-white'
                  : 'bg-red-500/15 border-red-500/30 text-red-300 hover:bg-red-500/25'
              }`}
              title={sirenMuted ? 'Click to enable siren sound alert' : 'Click to mute siren alert'}
            >
              {sirenMuted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#929B95]" />
                  Siren: Muted
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-red-400 animate-pulse" />
                  Siren Alert: ON
                </>
              )}
            </button>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#B6F36B]" />
              Available ({tables.filter((t) => !t.activeSession).length})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              Playing ({tables.filter((t) => Boolean(t.activeSession)).length})
            </span>
          </div>
        </div>

        {/* Global Overtime Banner across Floor */}
        {tables.some((t) => t.activeSession && getCountdownTimer(t.activeSession, nowMs).isExpired) && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 shadow-lg shadow-red-500/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-pulse">
            <div className="flex items-center gap-2.5 text-red-200">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 animate-bounce" />
              <div>
                <span className="font-bold text-white text-sm">
                  🚨 Siren Notification: Table Session Overtime!
                </span>
                <p className="text-xs text-red-300">
                  {tables
                    .filter((t) => t.activeSession && getCountdownTimer(t.activeSession, nowMs).isExpired)
                    .map((t) => `${t.name} (${t.activeSession?.playerName})`)
                    .join(', ')}{' '}
                  has reached 00:00 and overtime is active.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                size="sm"
                onClick={() => playOvertimeSiren()}
                className="bg-red-500 hover:bg-red-600 text-white text-xs h-7 px-2.5 font-bold"
              >
                <Volume2 className="w-3.5 h-3.5 mr-1" />
                Play Siren
              </Button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="h-52 bg-[#111615] border border-white/10 rounded-2xl animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {tables.map((table) => {
              const sess = table.activeSession
              const isPlaying = Boolean(sess)
              const timer = isPlaying ? getCountdownTimer(sess, nowMs) : null

              return (
                <div
                  key={table.id}
                  onClick={() => openTableModal(table)}
                  className={`group cursor-pointer rounded-2xl border p-5 transition-all duration-300 flex flex-col justify-between min-h-[245px] ${
                    isPlaying
                      ? timer?.isExpired
                        ? 'bg-gradient-to-br from-[#2a0e0e] via-[#1a0909] to-[#0D1211] border-red-500 shadow-xl shadow-red-500/25 ring-2 ring-red-500/50'
                        : 'bg-gradient-to-br from-[#161D1B] to-[#0D1211] border-[#D6B36A]/50 hover:border-[#D6B36A] shadow-lg shadow-black/40'
                      : 'bg-[#111615] border-white/10 hover:border-[#B6F36B]/60 hover:bg-[#141B19]'
                  }`}
                >
                  {/* Top Bar: Table Name + Status Badge */}
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[#929B95]">
                          Table #{table.tableNumber} &bull; {table.type}
                        </span>
                        <h3 className="text-lg font-bold font-space-grotesk text-[#F4F1E8] mt-0.5">
                          {table.name}
                        </h3>
                      </div>

                      {isPlaying ? (
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
                            sess.status === 'PAUSED'
                              ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'
                              : timer?.isExpired
                              ? 'bg-red-500 text-white border-red-400 shadow-md shadow-red-500/40 animate-pulse font-extrabold'
                              : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              sess.status === 'PAUSED'
                                ? 'bg-yellow-400'
                                : timer?.isExpired
                                ? 'bg-white animate-ping'
                                : 'bg-amber-400 animate-ping'
                            }`}
                          />
                          {sess.status === 'PAUSED'
                            ? 'PAUSED'
                            : timer?.isExpired
                            ? `TIME'S UP! (${timer.overtimeFormatted})`
                            : 'PLAYING'}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#B6F36B]/20 text-[#B6F36B] border border-[#B6F36B]/30">
                          AVAILABLE TO PLAY
                        </span>
                      )}
                    </div>

                    {/* Middle Body: Active Player + Live Countdown Timer + Session Controls OR Available Prompt */}
                    {isPlaying ? (
                      <div className="mt-3.5 p-3.5 rounded-xl bg-[#080A0A]/90 border border-white/10 space-y-2.5">
                        {/* Player Row */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div className="w-8 h-8 rounded-full bg-[#B6F36B]/20 text-[#B6F36B] flex items-center justify-center font-bold text-sm shrink-0">
                              {sess.playerName?.[0]?.toUpperCase() || 'P'}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-base font-bold text-[#F4F1E8] truncate leading-tight" title={sess.playerName}>
                                {sess.playerName}
                              </p>
                              <p className="text-[11px] text-[#929B95] truncate">
                                {sess.isOnlineBooking ? 'Online Booking' : 'Walk-in Customer'}{' '}
                                &bull; {sess.durationHours}h Booked
                              </p>
                            </div>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                              sess.isOnlineBooking
                                ? 'bg-blue-500/20 text-blue-300'
                                : 'bg-purple-500/20 text-purple-300'
                            }`}
                          >
                            {sess.isOnlineBooking ? 'ONLINE' : 'WALK-IN'}
                          </span>
                        </div>

                        {/* Live Session Countdown Timer (Starts from 59:59 min -> 00:00) */}
                        <div className="p-3 rounded-lg bg-[#111615] border border-white/10 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-[#929B95] flex items-center gap-1.5">
                              {timer?.isExpired ? (
                                <>
                                  <AlertTriangle className="w-4 h-4 text-red-400 animate-bounce shrink-0" />
                                  <strong className="text-red-300">Overtime:</strong>
                                </>
                              ) : timer?.isCountUp ? (
                                <>
                                  <Clock className="w-4 h-4 text-pink-400 shrink-0" />
                                  <span className="text-pink-300 font-semibold">
                                    {sess.snookerGameMode === 'RD' ? 'RD Live:' : 'Extra Live:'}
                                  </span>
                                  {timer.liveRdCharge !== null && (
                                    <span className="px-1.5 py-0.5 rounded bg-pink-500/20 text-pink-300 font-mono font-bold text-[11px]">
                                      ₹{timer.liveRdCharge}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <>
                                  <Clock className="w-4 h-4 text-[#B6F36B] shrink-0" />
                                  Time Left:
                                </>
                              )}
                            </span>
                            <span
                              className={`font-mono text-2xl sm:text-3xl font-extrabold tracking-wider tabular-nums leading-none ${
                                timer?.isExpired
                                  ? 'text-red-400'
                                  : timer?.isLowTime
                                  ? 'text-amber-400'
                                  : 'text-[#B6F36B]'
                              }`}
                            >
                              {timer?.isExpired ? (
                                timer.overtimeFormatted
                              ) : (
                                <>
                                  {timer?.formatted}
                                  <span className="text-xs font-semibold ml-1 opacity-80">min</span>
                                </>
                              )}
                            </span>
                          </div>

                          {/* Start Time & End Time row */}
                          <div className="flex items-center justify-between text-[11px] text-[#929B95] bg-[#080A0A]/80 px-2 py-1 rounded border border-white/5">
                            <span>
                              Start:{' '}
                              <strong className="text-[#F4F1E8] font-mono">
                                {timer?.startTimeLabel}
                              </strong>
                            </span>
                            <span className="text-white/20">→</span>
                            <span>
                              End:{' '}
                              <strong className="text-[#D6B36A] font-mono">
                                {timer?.endTimeLabel}
                              </strong>
                            </span>
                          </div>

                          {/* Depleting Countdown Progress Bar */}
                          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-1000 ${
                                timer?.isExpired
                                  ? 'bg-red-500'
                                  : timer?.isLowTime
                                  ? 'bg-amber-400'
                                  : 'bg-[#B6F36B]'
                              }`}
                              style={{ width: `${timer?.progressPct ?? 0}%` }}
                            />
                          </div>

                          {/* Overtime Alert Badge under progress bar */}
                          {timer?.isExpired && (
                            <div className="p-2 rounded bg-red-500/20 border border-red-500/30 flex items-center justify-between text-xs text-red-300 font-medium">
                              <span className="flex items-center gap-1.5 font-bold">
                                <Bell className="w-3.5 h-3.5 text-red-400 shrink-0 animate-bounce" />
                                00:00 Reached &bull; Siren Alert Fired
                              </span>
                              <span className="text-[11px] text-white underline cursor-pointer hover:text-[#B6F36B]">
                                Manage Table &rarr;
                              </span>
                            </div>
                          )}

                          {/* Quick Inline Live Session Controls on the Pool Table Card */}
                          <div className="flex items-center justify-between pt-1 gap-1.5">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={(e) =>
                                  handleExtendTable(0.5, sess.id, table.name, e)
                                }
                                className="px-2 py-0.5 rounded bg-white/5 hover:bg-[#B6F36B]/20 text-[10px] font-semibold text-[#F4F1E8] hover:text-[#B6F36B] border border-white/10 transition-colors"
                              >
                                +30m
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={(e) =>
                                  handleExtendTable(1, sess.id, table.name, e)
                                }
                                className="px-2 py-0.5 rounded bg-white/5 hover:bg-[#B6F36B]/20 text-[10px] font-semibold text-[#F4F1E8] hover:text-[#B6F36B] border border-white/10 transition-colors"
                              >
                                +1h
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={(e) =>
                                  handleTogglePauseSession(sess.id, sess.status, e)
                                }
                                className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 text-[10px] font-semibold text-[#929B95] hover:text-[#F4F1E8] border border-white/10 transition-colors flex items-center gap-1"
                              >
                                {sess.status === 'PAUSED' ? (
                                  <>
                                    <Play className="w-2.5 h-2.5" /> Resume
                                  </>
                                ) : (
                                  <>
                                    <Pause className="w-2.5 h-2.5" /> Pause
                                  </>
                                )}
                              </button>
                            </div>
                            <span className="text-[10px] text-[#D6B36A] font-medium">
                              Tap for POS →
                            </span>
                          </div>
                        </div>

                        {/* Itemized Mini Summary: Table Fee + POS Tab */}
                        <div className="space-y-1 pt-1.5 border-t border-white/10 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-[#929B95]">
                              Table ({sess.durationHours}h):
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-[#F4F1E8]">
                                ₹{sess.tableCharge}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  sess.tablePaymentStatus === 'PAID'
                                    ? 'bg-emerald-500/20 text-emerald-400'
                                    : 'bg-amber-500/20 text-amber-400'
                                }`}
                              >
                                {sess.tablePaymentStatus === 'PAID'
                                  ? 'PAID'
                                  : 'PENDING'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-[#929B95]">
                              POS Tab ({sess.posItems.length} items):
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-[#F4F1E8]">
                                ₹{sess.posPendingTotal + sess.posPaidTotal}
                              </span>
                              {sess.posItems.length > 0 && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    sess.posPendingTotal === 0
                                      ? 'bg-emerald-500/20 text-emerald-400'
                                      : 'bg-amber-500/20 text-amber-400'
                                  }`}
                                >
                                  {sess.posPendingTotal === 0
                                    ? 'PAID'
                                    : `₹${sess.posPendingTotal} PENDING`}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 p-4 rounded-xl bg-[#080A0A]/60 border border-dashed border-white/15 flex flex-col items-center justify-center text-center min-h-[125px]">
                        <UserPlus className="w-5 h-5 text-[#B6F36B] mb-1.5 group-hover:scale-110 transition-transform" />
                        <p className="text-sm font-semibold text-[#F4F1E8]">
                          Available to Play / Add Player
                        </p>
                        <p className="text-xs text-[#929B95] mt-0.5">
                          ₹{table.hourlyRate}/hr &bull; Click to start Walk-in or Online Booking
                        </p>
                        {table.readyBookings && table.readyBookings.length > 0 && (
                          <div className="mt-2.5 px-2.5 py-1 rounded-md bg-[#B6F36B]/15 border border-[#B6F36B]/30 text-[11px] text-[#B6F36B] font-semibold flex items-center gap-1.5">
                            <Clock className="w-3 h-3 text-[#B6F36B]" />
                            <span>
                              Next: {table.readyBookings[0].startTime} ({table.readyBookings[0].customerName})
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                    {isPlaying ? (
                      <>
                        <div>
                          <span className="text-[#929B95]">Paid: </span>
                          <span className="font-bold text-emerald-400">
                            ₹{sess.totalPaid}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#929B95]">Pending Due: </span>
                          <span
                            className={`text-sm font-bold ${
                              sess.totalPending > 0
                                ? 'text-amber-400'
                                : 'text-[#B6F36B]'
                            }`}
                          >
                            ₹{sess.totalPending}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="text-[#929B95]">
                          Rate: <strong className="text-[#F4F1E8]">₹{table.hourlyRate}/hr</strong>
                        </span>
                        <span className={`font-semibold group-hover:underline ${dayStatus.isOpen ? 'text-[#B6F36B]' : 'text-amber-400'}`}>
                          {dayStatus.isOpen ? 'Start Session + POS →' : 'Day Closed (Read-Only) →'}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── LOYALTY & REWARDS ENGINE (Directly on Dashboard) ── */}
      <Card className="bg-[#111615] border-white/10">
        <CardContent className="p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold font-space-grotesk text-[#F4F1E8] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#D6B36A]" />
                Loyalty &amp; Rewards Engine
              </h2>
              <p className="text-xs text-[#929B95] mt-0.5">
                Configure automatic playing-hour milestones and manage customer bonus hours. When a player hits the milestone limit, their next booking automatically shows ₹0 to pay!
              </p>
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const firstRule = loyaltyRules[0]
                if (editingRule) {
                  setEditingRule(null)
                } else if (firstRule) {
                  setRuleForm({
                    id: firstRule.id,
                    name: firstRule.name,
                    hoursRequired: String(firstRule.hoursRequired),
                    bonusHours: String(firstRule.bonusHours),
                    validForDays: String(firstRule.validForDays || 90),
                    isActive: firstRule.isActive,
                  })
                  setEditingRule(true)
                } else {
                  setRuleForm({
                    id: '',
                    name: '5-Hour Milestone',
                    hoursRequired: '5',
                    bonusHours: '1',
                    validForDays: '90',
                    isActive: true,
                  })
                  setEditingRule(true)
                }
              }}
              className="border-[#B6F36B]/40 text-[#B6F36B] hover:bg-[#B6F36B]/10 text-xs"
            >
              <Edit2 className="w-3.5 h-3.5 mr-1.5" />
              {editingRule ? 'Close Rule Editor' : 'Configure Milestone Limit'}
            </Button>
          </div>

          {/* Inline Milestone Rule Configurator */}
          {editingRule && (
            <form
              onSubmit={handleSaveLoyaltyRule}
              className="p-4 rounded-xl bg-[#080A0A] border border-[#B6F36B]/30 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="text-[11px] text-[#929B95] mb-1 block">
                  Milestone Name
                </label>
                <Input
                  value={ruleForm.name}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, name: e.target.value })
                  }
                  placeholder="e.g. 5-Hour Milestone"
                  className="h-9 bg-[#111615] border-white/20 text-xs text-[#F4F1E8]"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-[#929B95] mb-1 block">
                  Hours Played Limit (e.g. 5)
                </label>
                <Input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={ruleForm.hoursRequired}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, hoursRequired: e.target.value })
                  }
                  className="h-9 bg-[#111615] border-white/20 text-xs text-[#F4F1E8]"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-[#929B95] mb-1 block">
                  Free Reward Hours (e.g. 1)
                </label>
                <Input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={ruleForm.bonusHours}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, bonusHours: e.target.value })
                  }
                  className="h-9 bg-[#111615] border-white/20 text-xs text-[#F4F1E8]"
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={submitting}
                className="h-9 bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-bold text-xs"
              >
                Save Milestone Rule
              </Button>
            </form>
          )}

          {/* Active Milestone Rules + Client Progress Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left 5 Cols: Active Milestone Rules */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="text-xs font-semibold text-[#929B95] uppercase tracking-wider">
                Active Milestone Rules ({loyaltyRules.length})
              </div>
              <div className="space-y-2">
                {loyaltyRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#F4F1E8]">
                          {rule.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#B6F36B]/20 text-[#B6F36B]">
                          ACTIVE
                        </span>
                      </div>
                      <p className="text-xs text-[#929B95] mt-1">
                        Play{' '}
                        <strong className="text-[#F4F1E8]">
                          {rule.hoursRequired} Hours
                        </strong>{' '}
                        → Get{' '}
                        <strong className="text-[#B6F36B]">
                          +{rule.bonusHours} Hour(s) FREE
                        </strong>{' '}
                        (₹0 to Pay)
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setRuleForm({
                          id: rule.id,
                          name: rule.name,
                          hoursRequired: String(rule.hoursRequired),
                          bonusHours: String(rule.bonusHours),
                          validForDays: String(rule.validForDays || 90),
                          isActive: rule.isActive,
                        })
                        setEditingRule(true)
                      }}
                      className="h-8 px-2.5 text-xs text-[#929B95] hover:text-[#F4F1E8]"
                    >
                      <Edit2 className="w-3.5 h-3.5 mr-1" />
                      Edit
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            {/* Right 7 Cols: Client Loyalty & Unlocked Free Hours */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#929B95] uppercase tracking-wider">
                  Client Milestone Progress &amp; Free Bonus Hours (
                  {savedClients.length})
                </span>
                <span className="text-[#B6F36B]">
                  Auto-fetched when booking Walk-in or Online
                </span>
              </div>

              {savedClients.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#080A0A] border border-white/10 text-xs text-[#929B95]">
                  No saved clients yet. Start a table session to track client playing hours automatically.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
                  {savedClients.slice(0, 8).map((c) => {
                    const targetHours = Number(
                      loyaltyRules[0]?.hoursRequired || 5
                    )
                    const cycleHours = Number(
                      c.milestoneCycleHours ?? c.totalPlayingHours ?? 0
                    )
                    const progress = Math.min(
                      100,
                      Math.round(
                        ((cycleHours % targetHours) /
                          Math.max(1, targetHours)) *
                          100
                      )
                    )
                    const hasReward = Number(c.rewardBalance || 0) > 0
                    return (
                      <div
                        key={c.id}
                        className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                          hasReward
                            ? 'bg-gradient-to-br from-[#B6F36B]/15 to-[#080A0A] border-[#B6F36B]/50'
                            : 'bg-[#080A0A] border-white/10'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[#F4F1E8] flex items-center gap-1.5">
                              <span>{c.name}</span>
                              {hasReward && (
                                <span className="px-1.5 py-0.5 rounded bg-[#B6F36B] text-[#080A0A] text-[10px] font-extrabold">
                                  🎁 {c.rewardBalance}h FREE
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-[#929B95]">
                              {c.phone || c.email || 'Saved Client'}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={submitting}
                            onClick={() => handleQuickGrantReward(c, 1)}
                            className="h-6 px-2 text-[10px] border-white/15 text-[#B6F36B] hover:bg-[#B6F36B]/15"
                          >
                            +1h Gift
                          </Button>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] text-[#929B95]">
                            <span>
                              Cycle Hours: <strong className="text-[#F4F1E8]">{cycleHours}h / {targetHours}h</strong>
                            </span>
                            <span>
                              {hasReward
                                ? '🎁 Next 1h Booking = ₹0 FREE'
                                : `Goal: ${targetHours}h`}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-[#B6F36B]"
                              style={{
                                width: `${hasReward ? 100 : progress}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Today's Revenue"
          value={`₹${(stats.todayRevenue ?? 0).toLocaleString('en-IN')}`}
          icon={TrendingUp}
          loading={loading}
        />
        <StatCard
          title="Total Revenue"
          value={`₹${(stats.totalRevenue ?? 0).toLocaleString('en-IN')}`}
          icon={CreditCard}
          loading={loading}
          accent
        />
        <StatCard
          title="Today's Bookings"
          value={stats.todayBookings ?? '—'}
          sub={`${stats.totalBookings ?? 0} all time`}
          icon={Calendar}
          loading={loading}
        />
        <StatCard
          title="Active Sessions"
          value={stats.activeSessions ?? '—'}
          sub="Tables in use right now"
          icon={Gamepad2}
          loading={loading}
          accent
        />
      </div>

      {/* Recent Bookings */}
      <Card className="bg-[#111615] border-white/10">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-[#F4F1E8] text-base flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#B6F36B]" />
            Recent Online &amp; Phone Bookings
          </CardTitle>
          <Button
            size="sm"
            onClick={() => openEntryModal('FUTURE')}
            className="bg-[#B6F36B]/20 text-[#B6F36B] hover:bg-[#B6F36B]/30 text-xs h-8 border border-[#B6F36B]/30"
          >
            <Phone className="w-3.5 h-3.5 mr-1" />
            + Phone Call Booking
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-14 bg-white/5 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : recent.length === 0 ? (
            <p className="text-[#929B95] text-sm">No bookings yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {recent.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between p-3 bg-[#080A0A] rounded-lg border border-white/5"
                >
                  <div>
                    <p className="font-medium text-[#F4F1E8] text-sm flex items-center gap-2">
                      <span>{b.customerName}</span>
                      {b.phone && (
                        <span className="text-[#929B95] text-xs font-mono font-normal">
                          📞 {b.phone}
                        </span>
                      )}
                      {b.notes?.includes('Phone Call Booking') && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#B6F36B]/15 text-[#B6F36B] border border-[#B6F36B]/30">
                          Phone Call
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#929B95]">
                      {b.table?.name} &bull; {b.startTime} to {b.endTime} &bull;{' '}
                      {new Date(b.bookingDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[#F4F1E8] text-sm font-medium">
                      ₹{Number(b.totalAmount ?? 0).toLocaleString('en-IN')}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        b.status === 'PENDING_PAYMENT'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : STATUS_COLORS[b.status] ?? 'bg-gray-500/20 text-gray-400'
                      }`}
                    >
                      {b.status === 'PENDING_PAYMENT' ? 'Pending Approval' : b.status.replace(/_/g, ' ')}
                    </span>
                    {b.status === 'PENDING_PAYMENT' && (
                      <Button
                        size="sm"
                        onClick={() => handleQuickApproveBooking(b.id)}
                        className="h-7 px-2.5 bg-emerald-500 hover:bg-emerald-600 text-black text-xs font-semibold"
                        title="Approve booking after WhatsApp payment verification"
                      >
                        <Check className="w-3.5 h-3.5 mr-1" />
                        Approve
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {recentPosSales.length > 0 && (
            <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#D6B36A] flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5" />
                Recent Counter Point of Sale ({recentPosSales.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {recentPosSales.map((pos) => (
                  <div
                    key={pos.id}
                    className="p-3 bg-[#080A0A] rounded-lg border border-white/5 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#F4F1E8] text-sm">
                        {pos.customerName}
                      </span>
                      <span className="font-bold text-[#D6B36A] text-sm">
                        ₹{pos.totalAmount}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#929B95]">
                      <span className="truncate max-w-[220px]" title={pos.itemsSummary}>
                        {pos.itemsSummary}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        PAID ({pos.paymentMethod})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Completed & Offline Notepad Entries */}
      <Card className="bg-[#111615] border-white/10">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-[#F4F1E8] text-base flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            Recent Completed &amp; Offline Notepad Entries
          </CardTitle>
          <Button
            size="sm"
            onClick={() => openEntryModal('PAST_SESSION')}
            className="bg-amber-400/20 text-amber-300 hover:bg-amber-400/30 text-xs h-8 border border-amber-400/30"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            + Past Entry
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-14 bg-white/5 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : recentPast.length === 0 ? (
            <div className="text-center py-6 text-sm text-[#929B95]">
              <p>No offline notepad entries logged yet.</p>
              <p className="text-xs text-[#929B95]/70 mt-1">
                Whenever your partner writes sessions on a paper notepad, click &quot;+ Past Entry (Offline Notepad)&quot; above to log them anytime!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {recentPast.map((s) => (
                <div
                  key={s.id}
                  className="p-3 bg-[#080A0A] rounded-lg border border-white/5 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#F4F1E8] text-sm flex items-center gap-2">
                      <span>{s.playerName}</span>
                      {s.notes?.includes('Offline Notepad') && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-400/15 text-amber-300 border border-amber-400/30">
                          Offline Notepad
                        </span>
                      )}
                    </span>
                    <span className="text-[#B6F36B] font-semibold text-sm">
                      ₹{s.finalAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#929B95]">
                    <span>
                      {s.tableName} &bull; {s.durationHours}h played &bull;{' '}
                      {new Date(s.startTime).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                      , {formatClockTime(new Date(s.startTime))}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                        s.paymentStatus === 'PAID'
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-red-500/15 text-red-400 border border-red-500/30'
                      }`}
                    >
                      {s.paymentStatus} ({s.paymentMethod || 'CASH'})
                    </span>
                  </div>
                  {s.notes && (
                    <p className="text-[11px] text-[#929B95]/80 truncate pt-0.5">
                      {s.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── INTERACTIVE TABLE COMMAND CENTER MODAL (Player + POS Tab + One-Click Paid) ── */}
      <Dialog
        open={Boolean(selectedTable)}
        onOpenChange={(open) => !open && setSelectedTableId(null)}
      >
        <DialogContent className="bg-[#111615] border-white/20 text-[#F4F1E8] max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center justify-between gap-2 text-xl font-space-grotesk">
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-1 rounded-lg bg-[#B6F36B]/15 text-[#B6F36B] font-mono text-sm">
                  #{selectedTable?.tableNumber}
                </span>
                <span>{selectedTable?.name}</span>
                <span className="text-sm font-normal text-[#929B95]">
                  (₹{selectedTable?.hourlyRate}/hr)
                </span>
              </div>

              {activeSession ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  PLAYER ACTIVE: {activeSession.playerName.toUpperCase()}
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#B6F36B]/20 text-[#B6F36B]">
                  AVAILABLE TO PLAY
                </span>
              )}
            </DialogTitle>
          </DialogHeader>

          {selectedTable && !activeSession && (
            /* ── STATE 1: TABLE IS AVAILABLE -> ADD WALK-IN PLAYER ── */
            <div className="pt-2">
              <div className="p-5 rounded-xl bg-[#080A0A] border border-white/10 space-y-4">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-[#B6F36B]" />
                  <h3 className="font-bold text-[#F4F1E8] text-base">
                    Add Player to {selectedTable.name}
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Player Name * with Inline Ghost Autocomplete + Smart Search */}
                  <div className="relative">
                    <label className="text-xs text-[#929B95] mb-1 block">
                      Player Name *
                    </label>
                    {(() => {
                      const typedName = walkInName
                      const qName = typedName.trim().toLowerCase()
                      const prefixMatch =
                        qName.length > 0
                          ? savedClients.find(
                              (c) =>
                                c.name &&
                                c.name.toLowerCase().startsWith(qName) &&
                                c.name.toLowerCase() !== qName
                            )
                          : null
                      const ghostSuffix = prefixMatch
                        ? prefixMatch.name.slice(typedName.length)
                        : ''
                      const nameMatches =
                        qName.length > 0
                          ? savedClients
                              .filter(
                                (c) =>
                                  c.name &&
                                  c.name.toLowerCase().includes(qName) &&
                                  !(
                                    c.name.toLowerCase() === qName &&
                                    (!c.phone || c.phone === walkInPhone)
                                  )
                              )
                              .slice(0, 4)
                          : []

                      return (
                        <>
                          <div className="relative flex items-center">
                            {ghostSuffix && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 flex items-center px-3 text-sm font-normal overflow-hidden whitespace-pre"
                              >
                                <span className="text-transparent">
                                  {typedName}
                                </span>
                                <span className="text-[#929B95]/50">
                                  {ghostSuffix}
                                </span>
                                {prefixMatch?.phone && (
                                  <span className="ml-2 text-[11px] text-[#B6F36B]/60 font-mono">
                                    • {prefixMatch.phone} (Tab ↹)
                                  </span>
                                )}
                              </div>
                            )}
                            <Input
                              value={walkInName}
                              onChange={(e) => setWalkInName(e.target.value)}
                              onKeyDown={(e) => {
                                if (
                                  (e.key === 'Tab' ||
                                    e.key === 'ArrowRight' ||
                                    e.key === 'Enter') &&
                                  (prefixMatch || nameMatches[0])
                                ) {
                                  const target = prefixMatch || nameMatches[0]
                                  if (
                                    target &&
                                    target.name.toLowerCase() !== qName
                                  ) {
                                    e.preventDefault()
                                    handleSelectSavedClient(target)
                                  }
                                }
                              }}
                              placeholder="e.g. Sheshan"
                              className="bg-[#111615] border-white/20 text-[#F4F1E8] relative z-10 bg-transparent"
                            />
                          </div>

                          {/* Smart Search Dropdown under Player Name */}
                          {nameMatches.length > 0 && (
                            <div className="mt-1 rounded-lg bg-[#111615] border border-white/15 shadow-xl overflow-hidden z-20">
                              {nameMatches.map((c) => {
                                const idx = c.name
                                  .toLowerCase()
                                  .indexOf(qName)
                                const before =
                                  idx >= 0 ? c.name.slice(0, idx) : ''
                                const matchPart =
                                  idx >= 0
                                    ? c.name.slice(idx, idx + qName.length)
                                    : c.name
                                const after =
                                  idx >= 0
                                    ? c.name.slice(idx + qName.length)
                                    : ''
                                return (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => handleSelectSavedClient(c)}
                                    className="w-full px-3 py-2 text-left text-xs hover:bg-[#B6F36B]/15 flex items-center justify-between border-b border-white/5 last:border-0 transition-colors"
                                  >
                                    <div>
                                      <span className="text-[#929B95]">
                                        {before}
                                      </span>
                                      <span className="text-[#F4F1E8] font-bold">
                                        {matchPart}
                                      </span>
                                      <span className="text-[#B6F36B] font-semibold">
                                        {after}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 font-mono text-[11px]">
                                      {c.phone && (
                                        <span className="text-[#F4F1E8]">
                                          {c.phone}
                                        </span>
                                      )}
                                      <span className="text-[#D6B36A] text-[10px]">
                                        {c.totalPlayingHours}h
                                      </span>
                                      {Number(c.rewardBalance) > 0 && (
                                        <span className="px-1.5 py-0.5 rounded bg-[#B6F36B] text-[#080A0A] text-[10px] font-bold">
                                          🎁 {c.rewardBalance}h FREE
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </>
                      )
                    })()}
                  </div>

                  <div>
                    <label className="text-xs text-[#929B95] mb-1 flex items-center justify-between">
                      <span>
                        {String(selectedTable?.type).toUpperCase() === 'SNOOKER' &&
                        (walkInSnookerGame === 'RD' || walkInSnookerGame === 'EXTRA_GAME')
                          ? 'Billing Mode'
                          : 'Duration (Hours)'}
                      </span>
                      <span className="text-[10px] text-[#B6F36B]">
                        {String(selectedTable?.type).toUpperCase() === 'SNOOKER' &&
                        walkInSnookerGame === 'RD'
                          ? 'Billed by minutes played'
                          : String(selectedTable?.type).toUpperCase() === 'SNOOKER' &&
                            walkInSnookerGame === 'EXTRA_GAME'
                          ? 'Live timer • custom price'
                          : 'Select preset or type custom hrs'}
                      </span>
                    </label>
                    {String(selectedTable?.type).toUpperCase() === 'SNOOKER' &&
                    (walkInSnookerGame === 'RD' || walkInSnookerGame === 'EXTRA_GAME') ? (
                      <div className="h-10 rounded-md bg-[#111615] border border-pink-500/40 px-3 flex items-center justify-between text-xs">
                        <span className="text-pink-300 font-semibold">
                          {walkInSnookerGame === 'RD'
                            ? `🎯 Live RD Counter (₹${Number(data?.frameSettings?.rdPricePerMin ?? 5)}/min)`
                            : '➕ Extra Game Live Timer'}
                        </span>
                        <span className="text-[11px] text-[#929B95]">
                          {walkInSnookerGame === 'RD' ? 'Auto-counted' : `₹${walkInPrice || 0}`}
                        </span>
                      </div>
                    ) : (() => {
                      const tableTiers =
                        Array.isArray(selectedTable.pricingTiers) &&
                        selectedTable.pricingTiers.length > 0
                          ? selectedTable.pricingTiers
                          : [
                              { durationHours: 0.5, price: Math.round(selectedTable.hourlyRate * 0.5) },
                              { durationHours: 1, price: selectedTable.hourlyRate },
                              { durationHours: 1.5, price: Math.round(selectedTable.hourlyRate * 1.5) },
                              { durationHours: 2, price: selectedTable.hourlyRate * 2 },
                              { durationHours: 3, price: selectedTable.hourlyRate * 3 },
                            ]
                      const hasMatchingPreset = tableTiers.some(
                        (t) =>
                          Math.abs(
                            Number(t.durationHours) - Number(walkInDuration)
                          ) < 0.001
                      )
                      const fs = data?.frameSettings || {}
                      const isSnooker = String(selectedTable?.type).toUpperCase() === 'SNOOKER'
                      const fMins = isSnooker ? Number(fs.snookerFrameMins ?? 25) : Number(fs.poolFrameMins ?? 20)
                      const fPrice = isSnooker ? Number(fs.snookerFramePrice ?? 130) : Number(fs.poolFramePrice ?? 70)
                      const fGrace = Number(fs.frameGraceMins ?? 5)
                      const fOvertime = Number(fs.frameOvertimeRate ?? 5)

                      return (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <select
                              value={
                                walkInIsFrameMode
                                  ? 'FRAME'
                                  : hasMatchingPreset
                                  ? String(walkInDuration)
                                  : 'custom'
                              }
                              onChange={(e) => {
                                if (e.target.value === 'FRAME') {
                                  setWalkInIsFrameMode(true)
                                  setWalkInDuration(String(Number((fMins / 60).toFixed(4))))
                                  setWalkInPrice(String(fPrice))
                                } else if (e.target.value !== 'custom') {
                                  handleDurationChange(
                                    e.target.value,
                                    selectedTable
                                  )
                                } else {
                                  setWalkInIsFrameMode(false)
                                }
                              }}
                              className="flex-1 min-w-0 h-10 rounded-md bg-[#111615] border border-white/20 px-2.5 text-sm text-[#F4F1E8]"
                            >
                              <option value="FRAME">
                                🎱 Frame — {fMins} min · ₹{fPrice} (+₹{fOvertime}/min after {fGrace} min grace) (no offers / 5+1)
                              </option>
                              {tableTiers.map((tier) => (
                                <option
                                  key={tier.durationHours}
                                  value={String(tier.durationHours)}
                                >
                                  {Number(tier.durationHours) === 1
                                    ? '1 Hour'
                                    : `${tier.durationHours} Hours`}{' '}
                                  (₹{tier.price})
                                </option>
                              ))}
                              <option value="custom">Custom Duration...</option>
                            </select>
                            {!walkInIsFrameMode && (
                              <div className="relative w-24 shrink-0">
                                <Input
                                  type="number"
                                  step="0.25"
                                  min="0.25"
                                  value={walkInDuration}
                                  onChange={(e) =>
                                    handleDurationChange(
                                      e.target.value,
                                      selectedTable
                                    )
                                  }
                                  className="h-10 pr-7 bg-[#111615] border-white/20 text-sm font-bold text-[#B6F36B]"
                                />
                                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#929B95]">
                                  hr
                                </span>
                              </div>
                            )}
                          </div>
                          {walkInIsFrameMode && (
                            <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300">
                              🎱 Frame Mode Active: {fMins} min · ₹{fPrice} (+₹{fOvertime}/min after {fGrace} min grace) • No offers / 5+1 loyalty
                            </div>
                          )}
                        </div>
                      )
                    })()}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Phone (Optional) with Inline Remaining-Digits Ghost Autocomplete (e.g. 63514579 -> 58) */}
                  <div className="relative">
                    <label className="text-xs text-[#929B95] mb-1 block">
                      Phone (Optional)
                    </label>
                    {(() => {
                      const qPhone = walkInPhone.trim()
                      const phonePrefixMatch =
                        qPhone.length > 0
                          ? savedClients.find(
                              (c) =>
                                c.phone &&
                                c.phone.startsWith(qPhone) &&
                                c.phone !== qPhone
                            )
                          : null
                      const phoneGhostSuffix = phonePrefixMatch
                        ? phonePrefixMatch.phone.slice(qPhone.length)
                        : ''
                      const phoneMatches =
                        qPhone.length > 0
                          ? savedClients
                              .filter(
                                (c) =>
                                  c.phone &&
                                  c.phone.includes(qPhone) &&
                                  !(
                                    c.phone === qPhone &&
                                    c.name.toLowerCase() ===
                                      walkInName.trim().toLowerCase()
                                  )
                              )
                              .slice(0, 4)
                          : []

                      return (
                        <>
                          <div className="relative flex items-center">
                            {phoneGhostSuffix && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 flex items-center px-3 text-sm font-normal overflow-hidden whitespace-pre"
                              >
                                <span className="text-transparent">
                                  {walkInPhone}
                                </span>
                                <span className="text-[#B6F36B]/70 font-semibold">
                                  {phoneGhostSuffix}
                                </span>
                                {phonePrefixMatch?.name && (
                                  <span className="ml-2 text-[11px] text-[#929B95]">
                                    • {phonePrefixMatch.name} (Tab ↹)
                                  </span>
                                )}
                              </div>
                            )}
                            <Input
                              value={walkInPhone}
                              onChange={(e) =>
                                handlePhoneInputChange(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (
                                  (e.key === 'Tab' ||
                                    e.key === 'ArrowRight' ||
                                    e.key === 'Enter') &&
                                  (phonePrefixMatch || phoneMatches[0])
                                ) {
                                  const target =
                                    phonePrefixMatch || phoneMatches[0]
                                  if (target && target.phone !== qPhone) {
                                    e.preventDefault()
                                    handleSelectSavedClient(target)
                                  }
                                }
                              }}
                              placeholder="e.g. 6351457958"
                              className="bg-[#111615] border-white/20 text-[#F4F1E8] relative z-10 bg-transparent"
                            />
                          </div>

                          {/* Smart Search Dropdown under Phone */}
                          {phoneMatches.length > 0 && (
                            <div className="mt-1 rounded-lg bg-[#111615] border border-white/15 shadow-xl overflow-hidden z-20">
                              {phoneMatches.map((c) => {
                                const idx = c.phone.indexOf(qPhone)
                                const before =
                                  idx >= 0 ? c.phone.slice(0, idx) : ''
                                const matchPart =
                                  idx >= 0
                                    ? c.phone.slice(idx, idx + qPhone.length)
                                    : c.phone
                                const after =
                                  idx >= 0
                                    ? c.phone.slice(idx + qPhone.length)
                                    : ''
                                return (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => handleSelectSavedClient(c)}
                                    className="w-full px-3 py-2 text-left text-xs hover:bg-[#B6F36B]/15 flex items-center justify-between border-b border-white/5 last:border-0 transition-colors"
                                  >
                                    <div className="font-mono">
                                      <span className="text-[#929B95]">
                                        {before}
                                      </span>
                                      <span className="text-[#F4F1E8] font-bold">
                                        {matchPart}
                                      </span>
                                      <span className="text-[#B6F36B] font-bold">
                                        {after}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-[11px]">
                                      <span className="text-[#F4F1E8] font-medium">
                                        {c.name}
                                      </span>
                                      <span className="text-[#D6B36A] text-[10px]">
                                        {c.totalPlayingHours}h
                                      </span>
                                      {Number(c.rewardBalance) > 0 && (
                                        <span className="px-1.5 py-0.5 rounded bg-[#B6F36B] text-[#080A0A] text-[10px] font-bold">
                                          🎁 {c.rewardBalance}h FREE
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </>
                      )
                    })()}
                  </div>

                  <div>
                    <label className="text-xs text-[#929B95] mb-1 block">
                      Email (Optional)
                    </label>
                    <Input
                      type="email"
                      value={walkInEmail}
                      onChange={(e) => handleEmailInputChange(e.target.value)}
                      placeholder="e.g. sheshan@gmail.com"
                      className="bg-[#111615] border-white/20 text-[#F4F1E8]"
                    />
                  </div>
                </div>

                {/* Snooker-Only GAME Mode Dropdown */}
                {String(selectedTable?.type).toUpperCase() === 'SNOOKER' && (() => {
                  const rdRate = Number(data?.frameSettings?.rdPricePerMin ?? 5)
                  return (
                    <div>
                      <label className="text-xs text-[#929B95] mb-1 flex items-center justify-between uppercase tracking-wider font-semibold">
                        <span>GAME</span>
                        <span className="text-[10px] text-[#D6B36A] normal-case tracking-normal font-normal">
                          Snooker Game Mode
                        </span>
                      </label>
                      <select
                        value={walkInSnookerGame}
                        onChange={(e) => {
                          const mode = e.target.value
                          setWalkInSnookerGame(mode)
                          if (mode === 'RD') {
                            setWalkInIsFrameMode(false)
                            setWalkInPrice('0')
                          } else if (mode === 'EXTRA_GAME') {
                            setWalkInIsFrameMode(false)
                            if (!walkInPrice || walkInPrice === '0') setWalkInPrice('100')
                          } else {
                            handleDurationChange(walkInDuration || '1', selectedTable)
                          }
                        }}
                        className="w-full h-10 rounded-md bg-[#111615] border border-[#D6B36A]/40 px-2.5 text-sm text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-[#D6B36A]"
                      >
                        <option value="REGULAR">Regular (table rate)</option>
                        <option value="RD">🎯 RD — ₹{rdRate} per minute (live counter)</option>
                        <option value="EXTRA_GAME">➕ Extra Game — live timer, custom price</option>
                      </select>
                      {walkInSnookerGame === 'RD' && (
                        <div className="mt-1.5 text-[11px] px-2.5 py-1.5 rounded-lg bg-pink-500/10 border border-pink-500/30 text-pink-300">
                          🎯 RD Mode: Live counter at ₹{rdRate}/min (saved in Frame/RD Settings) — total calculates automatically as minutes run.
                        </div>
                      )}
                      {walkInSnookerGame === 'EXTRA_GAME' && (
                        <div className="mt-2 p-2.5 rounded-lg bg-purple-500/10 border border-purple-500/30 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-purple-300 font-medium">
                              ➕ Extra Game Custom Price (₹) — one-time, not saved to RD
                            </span>
                            <div className="relative w-28 shrink-0">
                              <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-purple-300">
                                ₹
                              </span>
                              <Input
                                type="number"
                                min="0"
                                step="10"
                                value={walkInPrice}
                                onChange={(e) => setWalkInPrice(e.target.value)}
                                placeholder="100 / 200 / 300"
                                className="h-8 pl-6 pr-2 bg-[#080A0A] border-purple-500/40 text-sm font-bold text-purple-200"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })()}

                {/* Partner Starting (Staff / Partner who handles this player) */}
                <div>
                  <label className="text-xs text-[#929B95] mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-medium text-[#F4F1E8]">
                      <UserCheck className="w-3.5 h-3.5 text-[#B6F36B]" />
                      Partner Starting *
                    </span>
                    <span className="text-[10px] text-[#B6F36B]">Select Partner / Staff</span>
                  </label>
                  <select
                    value={walkInPartnerStarting}
                    onChange={(e) => setWalkInPartnerStarting(e.target.value)}
                    className="w-full h-10 rounded-md bg-[#111615] border border-white/20 px-3 text-xs text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-[#B6F36B]"
                  >
                    <option value="">-- Select Partner Starting (Staff / Partner) --</option>
                    {allEmployees.map((emp) => (
                      <option key={emp.id || emp.name} value={emp.name}>
                        {emp.name} ({emp.role || 'Staff'})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-[#929B95] mt-1">
                    Select which partner or staff member handles this player for Turnover &amp; History records.
                  </p>
                </div>

                {/* Automatic Loyalty Reward Unlocked Banner when Client Hits Milestone Limit (disabled in Frame / RD / Extra Game modes) */}
                {!isNoOfferMode && matchedClientByPhone && availableRewardHours > 0 && (() => {
                  const fs = data?.frameSettings || {}
                  let insideWindow = true
                  if (fs.loyaltyWindowEnabled) {
                    const nowHHMM = new Date(nowMs).toLocaleTimeString('en-GB', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false,
                    })
                    const toMins = (s) => {
                      const [h, m] = String(s || '').split(':').map(Number)
                      return Number.isNaN(h) || Number.isNaN(m) ? null : h * 60 + m
                    }
                    const sm = toMins(fs.loyaltyStartTime || '12:00')
                    const em = toMins(fs.loyaltyEndTime || '18:00')
                    const tm = toMins(nowHHMM)
                    if (sm !== null && em !== null && tm !== null) {
                      insideWindow = sm <= em ? tm >= sm && tm <= em : tm >= sm || tm <= em
                    }
                  }
                  return (
                    <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#B6F36B]/20 via-[#B6F36B]/10 to-[#111615] border border-[#B6F36B]/50 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#B6F36B] text-[#080A0A] flex items-center justify-center font-bold shrink-0">
                          <Gift className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-[#B6F36B] flex flex-wrap items-center gap-2">
                            <span>🎁 Loyalty Milestone Reached! ({matchedClientByPhone.totalPlayingHours}h Played)</span>
                            {!insideWindow && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold">
                                Outside {fs.loyaltyStartTime}–{fs.loyaltyEndTime} (Admin Choice)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#F4F1E8]">
                            {matchedClientByPhone.name} has{' '}
                            <strong>{availableRewardHours} Free Reward Hour(s)</strong>{' '}
                            unlocked!
                          </div>
                        </div>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#B6F36B]">
                        <input
                          type="checkbox"
                          checked={applyFreeReward}
                          onChange={(e) => setApplyFreeReward(e.target.checked)}
                          className="rounded border-[#B6F36B] bg-[#080A0A] text-[#B6F36B]"
                        />
                        {insideWindow ? 'Auto-Apply Free Hour' : 'Give 1h Free (Admin Choice)'}
                      </label>
                    </div>
                  )
                })()}

                {(() => {
                  const defaultCalculatedFee = Math.round(
                    Number(walkInDuration || 1) * selectedTable.hourlyRate
                  )
                  const baseFee =
                    walkInPrice !== '' && !Number.isNaN(Number(walkInPrice))
                      ? Math.max(0, Number(walkInPrice))
                      : defaultCalculatedFee
                  const effectiveHourlyRate =
                    Number(walkInDuration || 1) > 0
                      ? Math.round(baseFee / Number(walkInDuration || 1))
                      : selectedTable.hourlyRate
                  const rewardDiscount = Math.min(
                    baseFee,
                    Math.round(redeemableHoursNow * effectiveHourlyRate)
                  )
                  const netFee = Math.max(0, baseFee - rewardDiscount)
                  const rateChangedFromDefault =
                    effectiveHourlyRate > 0 &&
                    effectiveHourlyRate !== Number(selectedTable.hourlyRate)

                  return (
                    <>
                      {String(selectedTable?.type).toUpperCase() === 'SNOOKER' &&
                      walkInSnookerGame === 'RD' ? (
                        <div className="p-3 rounded-lg bg-pink-500/10 border border-pink-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-pink-200 font-medium">
                            🎯 RD Live Billing: Charged automatically at{' '}
                            <strong className="text-pink-300">
                              ₹{Number(data?.frameSettings?.rdPricePerMin ?? 5)}/min
                            </strong>{' '}
                            based on actual time played (configured in Tables → Frame / RD Settings).
                          </span>
                          <span className="px-2 py-0.5 rounded bg-pink-500/20 text-pink-300 font-bold">
                            LIVE COUNTER
                          </span>
                        </div>
                      ) : (
                      <div className="p-3 rounded-lg bg-[#111615] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="text-[#929B95]">
                            Walk-in Table Fee (Editable Price):
                          </span>
                          {!walkInIsFrameMode && walkInSnookerGame === 'REGULAR' && rateChangedFromDefault && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() =>
                                handleSaveTableRate(effectiveHourlyRate)
                              }
                              className="px-2 py-0.5 rounded bg-[#B6F36B]/15 border border-[#B6F36B]/40 text-[#B6F36B] text-[10px] font-semibold hover:bg-[#B6F36B]/25 transition-colors"
                            >
                              Save ₹{effectiveHourlyRate}/hr as Table Rate
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div className="relative w-28">
                            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#929B95]">
                              ₹
                            </span>
                            <Input
                              type="number"
                              min="0"
                              step="10"
                              value={walkInPrice}
                              onChange={(e) => setWalkInPrice(e.target.value)}
                              className="h-8 pl-6 pr-2 bg-[#080A0A] border-white/25 text-sm font-bold text-amber-400"
                            />
                          </div>

                          {redeemableHoursNow > 0 ? (
                            <span className="font-bold text-[#B6F36B] text-xs">
                              → ₹{netFee}{' '}
                              {netFee === 0
                                ? `(FREE • 🎁 ${redeemableHoursNow}h Reward)`
                                : `PENDING (-₹${rewardDiscount} Reward)`}
                            </span>
                          ) : (
                            <span className="font-bold text-amber-400 text-xs">
                              — PENDING
                            </span>
                          )}
                        </div>
                      </div>
                      )}

                      {!dayStatus.isOpen && (
                        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                          <span>Club Day is Closed (Read-Only Mode). Start the day first to begin live table play.</span>
                        </div>
                      )}

                      <Button
                        disabled={submitting || !dayStatus.isOpen}
                        onClick={() => handleStartWalkInOrOnline(null)}
                        className={`w-full h-11 font-bold ${
                          !dayStatus.isOpen
                            ? 'bg-white/10 text-[#929B95] cursor-not-allowed hover:bg-white/10'
                            : 'bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90'
                        }`}
                      >
                        {!dayStatus.isOpen
                          ? 'Club Day Closed (Read-Only Mode)'
                          : submitting
                          ? 'Starting Table...'
                          : redeemableHoursNow > 0 && netFee === 0
                          ? `🎁 Start FREE Reward Table for ${
                              walkInName.trim() || 'Player'
                            } (₹0 to Pay)`
                          : walkInSnookerGame === 'RD'
                          ? `🎯 Start RD Game for ${
                              walkInName.trim() || 'Player'
                            } (₹${Number(data?.frameSettings?.rdPricePerMin ?? 5)}/min Live)`
                          : walkInSnookerGame === 'EXTRA_GAME'
                          ? `➕ Start Extra Game for ${
                              walkInName.trim() || 'Player'
                            } (₹${netFee})`
                          : walkInIsFrameMode
                          ? `🎱 Start Frame for ${
                              walkInName.trim() || 'Player'
                            } (${Math.round(Number(walkInDuration || 0) * 60)}m • ₹${netFee})`
                          : `Start Table for ${
                              walkInName.trim() || 'Player'
                            } (${walkInDuration}h • ₹${netFee})`}
                      </Button>
                    </>
                  )
                })()}
              </div>
            </div>
          )}

          {selectedTable && activeSession && (
            /* ── STATE 2: PLAYER IS PLAYING -> SHOW PLAYER BILL + POINT OF SALE (POS) TAB ── */
            <div className="space-y-6 pt-2">
              {/* Top Player & Settlement Banner */}
              <div className="p-4 rounded-xl bg-[#080A0A] border border-white/15 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-4 flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-[#B6F36B]/20 border border-[#B6F36B]/40 flex items-center justify-center text-lg font-bold text-[#B6F36B] shrink-0">
                    {activeSession.playerName?.[0]?.toUpperCase() || 'P'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg sm:text-xl font-bold text-[#F4F1E8] truncate" title={activeSession.playerName}>
                        {activeSession.playerName}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                          activeSession.isOnlineBooking
                            ? 'bg-blue-500/20 text-blue-300'
                            : 'bg-purple-500/20 text-purple-300'
                        }`}
                      >
                        {activeSession.isOnlineBooking
                          ? 'ONLINE BOOKING'
                          : 'WALK-IN'}
                      </span>
                    </div>
                    {(() => {
                      const modalTimer = getCountdownTimer(activeSession, nowMs)
                      return (
                        <>
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            <span className="text-xs text-[#929B95]">
                              {modalTimer.isCountUp
                                ? `${activeSession.snookerGameMode === 'RD' ? 'RD Live' : 'Extra Game'} • Elapsed:`
                                : `Booked ${activeSession.durationHours}h • ${modalTimer.isExpired ? 'Overtime:' : 'Left:'}`}
                            </span>
                            <span
                              className={`px-3 py-1 rounded-md font-mono text-base sm:text-lg font-extrabold tabular-nums ${
                                modalTimer.isExpired
                                  ? 'bg-red-500 text-white animate-pulse'
                                  : modalTimer.isCountUp
                                  ? 'bg-pink-500/20 text-pink-300'
                                  : 'bg-[#B6F36B]/15 text-[#B6F36B]'
                              }`}
                            >
                              {modalTimer.isExpired
                                ? `TIME'S UP! (${modalTimer.overtimeFormatted})`
                                : `${modalTimer.formatted} min`}
                            </span>
                            {modalTimer.liveRdCharge !== null && modalTimer.liveRdCharge !== undefined && (
                              <span className="px-2.5 py-1 rounded-md bg-pink-500/20 border border-pink-500/40 font-mono text-sm font-bold text-pink-300">
                                ₹{modalTimer.liveRdCharge}
                              </span>
                            )}
                          </div>
                          {modalTimer.isExpired && (
                            <div className="mt-2 p-2.5 rounded-lg bg-red-500/20 border border-red-500/40 flex items-center justify-between gap-2 text-xs text-red-200">
                              <span className="flex items-center gap-1.5 font-bold text-red-300">
                                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 animate-bounce" />
                                00:00 Expired &bull; Siren Alert Fired
                              </span>
                              <Button
                                size="sm"
                                type="button"
                                onClick={() => playOvertimeSiren()}
                                className="h-6 px-2 text-[10px] bg-red-500 hover:bg-red-600 text-white font-bold"
                              >
                                <Volume2 className="w-3 h-3 mr-1" />
                                Siren
                              </Button>
                            </div>
                          )}
                          <div className="flex items-center gap-2 mt-1.5 text-[11px] bg-[#111615] border border-white/10 px-2.5 py-1 rounded-md w-fit">
                            <Clock className="w-3 h-3 text-[#B6F36B] shrink-0" />
                            <span className="text-[#929B95]">
                              Start:{' '}
                              <strong className="text-[#F4F1E8] font-mono">
                                {modalTimer.startTimeLabel}
                              </strong>
                            </span>
                            <span className="text-white/30">&bull;</span>
                            <span className="text-[#929B95]">
                              End:{' '}
                              <strong className="text-[#D6B36A] font-mono">
                                {modalTimer.endTimeLabel}
                              </strong>
                            </span>
                          </div>
                        </>
                      )
                    })()}
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {activeSession.snookerGameMode !== 'RD' &&
                        activeSession.snookerGameMode !== 'EXTRA_GAME' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={submitting}
                              onClick={() => handleExtendTable(0.5)}
                              className="h-6 px-2 text-[11px] border-white/20 text-[#F4F1E8]"
                            >
                              +30m
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={submitting}
                              onClick={() => handleExtendTable(1)}
                              className="h-6 px-2 text-[11px] border-white/20 text-[#F4F1E8]"
                            >
                              +1 Hour
                            </Button>
                          </>
                        )}
                      {activeSession.snookerGameMode === 'RD' &&
                        !activeSession.isRdCompleted && (
                          <Button
                            size="sm"
                            disabled={submitting}
                            onClick={() => handleCompleteRdGame(activeSession.id)}
                            className="h-6 px-2.5 text-[11px] bg-pink-500 hover:bg-pink-600 text-white font-bold"
                          >
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Complete Game
                          </Button>
                        )}
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => {
                          setEditSessionDuration(
                            String(activeSession.durationHours || 1)
                          )
                          setEditSessionPrice(
                            String(
                              activeSession.snookerGameMode === 'RD' &&
                                !activeSession.isRdCompleted
                                ? activeSession.rdRatePerMin ?? 5
                                : activeSession.tableCharge ?? 200
                            )
                          )
                          setEditingActiveSession(!editingActiveSession)
                        }}
                        className="h-6 px-2 text-[11px] border-[#B6F36B]/40 text-[#B6F36B] hover:bg-[#B6F36B]/15"
                      >
                        <Edit2 className="w-3 h-3 mr-1" />
                        {activeSession.snookerGameMode === 'RD' &&
                        !activeSession.isRdCompleted
                          ? 'Edit ₹/min'
                          : activeSession.snookerGameMode === 'RD'
                          ? 'Edit Price'
                          : 'Edit Duration & Price'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={submitting}
                        onClick={() =>
                          handleTogglePauseSession(
                            activeSession.id,
                            activeSession.status
                          )
                        }
                        className="h-6 px-2 text-[11px] border-white/20 text-[#929B95] hover:text-[#F4F1E8]"
                      >
                        {activeSession.status === 'PAUSED' ? 'Resume' : 'Pause'}
                      </Button>
                    </div>

                    {editingActiveSession && (
                      <form
                        onSubmit={handleUpdateActiveSessionDurationPrice}
                        className="mt-2.5 p-2.5 rounded-lg bg-[#111615] border border-[#B6F36B]/40 flex flex-wrap items-end gap-2"
                      >
                        {activeSession.snookerGameMode !== 'RD' && (
                          <div>
                            <label className="text-[10px] text-[#929B95] block mb-0.5">
                              Duration (Hrs)
                            </label>
                            <Input
                              type="number"
                              step="0.25"
                              min="0.25"
                              value={editSessionDuration}
                              onChange={(e) => {
                                const d = e.target.value
                                setEditSessionDuration(d)
                                if (!Number.isNaN(Number(d)) && Number(d) > 0) {
                                  setEditSessionPrice(
                                    String(
                                      Math.round(
                                        Number(d) *
                                          Number(selectedTable.hourlyRate || 200)
                                      )
                                    )
                                  )
                                }
                              }}
                              className="h-7 w-20 bg-[#080A0A] border-white/20 text-xs text-[#F4F1E8]"
                            />
                          </div>
                        )}
                        <div>
                          <label className="text-[10px] text-[#929B95] block mb-0.5">
                            {activeSession.snookerGameMode === 'RD' &&
                            !activeSession.isRdCompleted
                              ? 'RD Rate (₹ / min)'
                              : 'Table Price (₹)'}
                          </label>
                          <Input
                            type="number"
                            step="1"
                            min="0"
                            value={editSessionPrice}
                            onChange={(e) =>
                              setEditSessionPrice(e.target.value)
                            }
                            className="h-7 w-24 bg-[#080A0A] border-white/20 text-xs text-amber-400 font-bold"
                          />
                        </div>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={submitting}
                          className="h-7 px-2.5 bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 text-[11px] font-bold"
                        >
                          Save
                        </Button>
                      </form>
                    )}
                  </div>
                </div>

                {/* Middle: Paid vs Pending Totals */}
                <div className="lg:col-span-4 grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-[#111615] border border-emerald-500/25">
                    <span className="text-[11px] uppercase text-[#929B95] block">
                      Already Paid
                    </span>
                    <span className="text-xl font-bold text-emerald-400">
                      ₹{activeSession.totalPaid}
                    </span>
                    <span className="text-[11px] text-[#929B95] block mt-0.5">
                      {activeSession.tablePaymentStatus === 'PAID'
                        ? `Includes ₹${activeSession.tableCharge} Table`
                        : ' POS Paid only'}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-[#111615] border border-amber-500/35">
                    <span className="text-[11px] uppercase text-[#929B95] block">
                      Pending to Pay
                    </span>
                    <span className="text-xl font-bold text-amber-400">
                      ₹{activeSession.totalPending}
                    </span>
                    <span className="text-[11px] text-[#929B95] block mt-0.5">
                      {activeSession.tablePaymentStatus !== 'PAID'
                        ? `₹${activeSession.tableCharge} Table + ₹${activeSession.posPendingTotal} POS`
                        : `₹${activeSession.posPendingTotal} POS Tab`}
                    </span>
                  </div>
                </div>

                {/* Right: One-Click Paid & Checkout Controls */}
                <div className="lg:col-span-4 flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="h-9 rounded-md bg-[#111615] border border-white/20 px-2.5 text-xs text-[#F4F1E8]"
                    >
                      <option value="CASH">CASH</option>
                      <option value="UPI">UPI / QR</option>
                      <option value="CARD">CARD</option>
                    </select>

                    {activeSession.totalPending > 0 ? (
                      <Button
                        disabled={submitting}
                        onClick={() =>
                          handleMarkPaid({ scope: 'ALL', endSession: false })
                        }
                        className="flex-1 h-9 bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-bold text-xs"
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1.5" />
                        Paid (₹{activeSession.totalPending})
                      </Button>
                    ) : (
                      <span className="flex-1 text-center py-1.5 rounded bg-emerald-500/20 text-emerald-400 text-xs font-bold">
                        ✓ All Dues Paid
                      </span>
                    )}
                  </div>

                  <Button
                    variant="outline"
                    disabled={submitting}
                    onClick={() =>
                      activeSession.totalPending > 0
                        ? handleMarkPaid({ scope: 'ALL', endSession: true })
                        : handleEndSessionOnly()
                    }
                    className="w-full h-9 border-[#D6B36A]/50 text-[#D6B36A] hover:bg-[#D6B36A]/10 text-xs font-semibold"
                  >
                    <LogOut className="w-3.5 h-3.5 mr-1.5" />
                    {activeSession.totalPending > 0
                      ? `Collect ₹${activeSession.totalPending} & Free Table`
                      : 'Finish Session & Free Table'}
                  </Button>
                </div>
              </div>

              {/* ── UNDER PLAYER: POINT OF SALE (POS) & PLAYER ITEMIZED BILL ── */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left 7 Cols: Point of Sale (POS) Quick Add Catalog */}
                <div className="lg:col-span-7 p-4 rounded-xl bg-[#080A0A] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4 text-[#B6F36B]" />
                      <h4 className="font-bold text-sm text-[#F4F1E8]">
                        Point of Sale (POS) — Tap to Add to {activeSession.playerName}&apos;s Tab
                      </h4>
                    </div>
                    <span className="text-[11px] text-[#929B95]">
                      Isolated from table booking cost
                    </span>
                  </div>

                  {/* Search & Category Pills */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-[#929B95] absolute left-2.5 top-2.5" />
                      <Input
                        value={posSearch}
                        onChange={(e) => setPosSearch(e.target.value)}
                        placeholder="Search Coca-Cola, Red Bull, snacks..."
                        className="h-8 pl-8 bg-[#111615] border-white/15 text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Button
                        size="sm"
                        variant={posCategory === 'ALL' ? 'default' : 'outline'}
                        onClick={() => setPosCategory('ALL')}
                        className={`h-8 px-2.5 text-xs ${
                          posCategory === 'ALL'
                            ? 'bg-[#B6F36B] text-[#080A0A]'
                            : 'border-white/15 text-[#929B95]'
                        }`}
                      >
                        All
                      </Button>
                      {categories.map((cat) => (
                        <Button
                          key={cat.id}
                          size="sm"
                          variant={posCategory === cat.id ? 'default' : 'outline'}
                          onClick={() => setPosCategory(cat.id)}
                          className={`h-8 px-2.5 text-xs ${
                            posCategory === cat.id
                              ? 'bg-[#B6F36B] text-[#080A0A]'
                              : 'border-white/15 text-[#929B95]'
                          }`}
                        >
                          {cat.name}
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* Product Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                    {filteredPosProducts.map((prod) => {
                      const outOfStock = prod.currentStock <= 0
                      return (
                        <button
                          key={prod.id}
                          disabled={outOfStock || submitting}
                          onClick={() => handleAddPosProductToTable(prod)}
                          className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                            outOfStock
                              ? 'bg-[#111615]/40 border-white/5 opacity-40 cursor-not-allowed'
                              : 'bg-[#111615] border-white/10 hover:border-[#B6F36B] hover:bg-[#161F1C]'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-semibold text-[#F4F1E8] line-clamp-1">
                              {prod.name}
                            </div>
                            <div className="text-[10px] text-[#929B95] mt-0.5">
                              {prod.currentStock} {prod.unit} in stock
                            </div>
                          </div>
                          <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-white/5">
                            <span className="text-sm font-bold text-[#B6F36B]">
                              +₹{prod.sellingPrice}
                            </span>
                            <span className="w-6 h-6 rounded bg-[#B6F36B]/15 text-[#B6F36B] flex items-center justify-center">
                              <Plus className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Right 5 Cols: Itemized Player Account (Table Fee + POS Tab Items) */}
                <div className="lg:col-span-5 p-4 rounded-xl bg-[#080A0A] border border-white/10 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <h4 className="font-bold text-sm text-[#F4F1E8] flex items-center justify-between">
                      <span>{activeSession.playerName}&apos;s Account Breakdown</span>
                      <span className="text-xs font-normal text-[#929B95]">
                        {activeSession.posItems.length + 1} line(s)
                      </span>
                    </h4>

                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {/* 1. Table Fee Row */}
                      <div className="p-3 rounded-lg bg-[#111615] border border-white/10 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-[#F4F1E8]">
                            {selectedTable.name} ({activeSession.durationHours} hr)
                          </div>
                          <div className="text-[11px] text-[#929B95]">
                            {activeSession.isOnlineBooking
                              ? 'Online Table Reservation'
                              : 'Walk-in Table Charge'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#F4F1E8]">
                            ₹{activeSession.tableCharge}
                          </span>
                          {activeSession.tablePaymentStatus === 'PAID' ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400">
                              PAID
                            </span>
                          ) : (
                            <Button
                              size="sm"
                              disabled={submitting}
                              onClick={() =>
                                handleMarkPaid({
                                  scope: 'TABLE_ONLY',
                                  endSession: false,
                                })
                              }
                              className="h-6 px-2 bg-amber-500/20 text-amber-300 hover:bg--[#B6F36B] hover:text-[#080A0A] border border-amber-500/40 text-[10px] font-bold"
                            >
                              PENDING • Click Paid
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* 2. POS Tab Rows */}
                      {activeSession.posItems.length === 0 ? (
                        <div className="text-center py-6 text-xs text-[#929B95] border border-dashed border-white/10 rounded-lg">
                          No POS drinks or snacks added yet. Tap any item on the left to add to {activeSession.playerName}&apos;s tab.
                        </div>
                      ) : (
                        activeSession.posItems.map((item) => {
                          const isPaid = item.paymentStatus === 'PAID'
                          return (
                            <div
                              key={item.id}
                              className="p-2.5 rounded-lg bg-[#111615] border border-white/10 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-medium text-[#F4F1E8] truncate">
                                  {item.productName} ×{item.quantity}
                                </div>
                                <div className="text-[10px] text-[#929B95]">
                                  POS Tab Item (Not in booking cost)
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-[#F4F1E8]">
                                  ₹{item.totalPrice}
                                </span>
                                {isPaid ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400">
                                    PAID
                                  </span>
                                ) : (
                                  <>
                                    <Button
                                      size="sm"
                                      disabled={submitting}
                                      onClick={() =>
                                        handleMarkPaid({
                                          scope: 'SINGLE_POS',
                                          posSaleId: item.posSaleId,
                                          endSession: false,
                                        })
                                      }
                                      className="h-6 px-2 bg-amber-500/20 text-amber-300 hover:bg-[#B6F36B] hover:text-[#080A0A] border border-amber-500/40 text-[10px] font-bold"
                                    >
                                      PENDING • Paid
                                    </Button>
                                    <button
                                      type="button"
                                      disabled={submitting}
                                      onClick={() =>
                                        handleRemovePosItem(
                                          item.posSaleId,
                                          item.productName
                                        )
                                      }
                                      className="p-1 text-red-400 hover:text-red-300"
                                      title="Remove item"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          )
                        })
                      )}
                    </div>
                  </div>

                  {/* Bottom Summary Box */}
                  <div className="p-3 rounded-lg bg-[#111615] border border-white/10 space-y-1.5 text-xs">
                    <div className="flex justify-between text-[#929B95]">
                      <span>Table Charge ({activeSession.tablePaymentStatus})</span>
                      <span>₹{activeSession.tableCharge}</span>
                    </div>
                    <div className="flex justify-between text-[#929B95]">
                      <span>POS Tab Total</span>
                      <span>
                        ₹{activeSession.posPaidTotal + activeSession.posPendingTotal}
                      </span>
                    </div>
                    <div className="flex justify-between text-emerald-400 font-semibold pt-1 border-t border-white/10">
                      <span>Paid Amount</span>
                      <span>₹{activeSession.totalPaid}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-amber-400">
                      <span>Pending to Collect</span>
                      <span>₹{activeSession.totalPending}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── UNIFIED ADD ENTRY / RESERVATION MODAL ── */}
      <Dialog
        open={entryModalOpen}
        onOpenChange={(open) => {
          if (!open) closeEntryModal()
        }}
      >
        <DialogContent className="bg-[#111615] border-white/20 text-[#F4F1E8] max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5 text-xl font-space-grotesk text-[#F4F1E8]">
              <span
                className={`p-2 rounded-lg border ${
                  entryMode === 'FUTURE'
                    ? 'bg-[#B6F36B]/15 text-[#B6F36B] border-[#B6F36B]/30'
                    : 'bg-amber-400/15 text-amber-300 border-amber-400/30'
                }`}
              >
                {entryMode === 'FUTURE' ? (
                  <Phone className="w-5 h-5" />
                ) : entryMode === 'POS_SALE' ? (
                  <ShoppingCart className="w-5 h-5" />
                ) : (
                  <BookOpen className="w-5 h-5" />
                )}
              </span>
              <div>
                <span>
                  {entryMode === 'FUTURE'
                    ? 'New Future Booking (Phone Call)'
                    : entryMode === 'POS_SALE'
                    ? 'Record Counter POS / Snack Sale'
                    : 'Add Past Table Session (Offline Notepad)'}
                </span>
                <p className="text-xs font-normal text-[#929B95] mt-0.5">
                  {entryMode === 'FUTURE'
                    ? 'Reserve a table for customers calling on phone or booking in advance'
                    : entryMode === 'POS_SALE'
                    ? 'Log offline cold drink & snack counter sales written in paper notepad'
                    : 'Log completed sessions, offline payments, or hours from paper notepad'}
                </p>
              </div>
            </DialogTitle>
          </DialogHeader>

          {/* Unified Mode Switcher Tabs */}
          <div className="flex rounded-xl bg-[#080A0A] p-1.5 border border-white/10 gap-1.5">
            <button
              type="button"
              onClick={() => setEntryMode('FUTURE')}
              className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                entryMode === 'FUTURE'
                  ? 'bg-[#B6F36B] text-black shadow-md shadow-[#B6F36B]/20'
                  : 'text-[#929B95] hover:text-[#F4F1E8] hover:bg-white/5'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Future Booking (Phone Call)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryMode('PAST_SESSION')
                setPastEntryType('TABLE_SESSION')
              }}
              className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                entryMode === 'PAST_SESSION'
                  ? 'bg-amber-400 text-black shadow-md shadow-amber-400/20'
                  : 'text-[#929B95] hover:text-[#F4F1E8] hover:bg-white/5'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Past Table Session (Notepad)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryMode('POS_SALE')
                setPastEntryType('POS_SALE')
              }}
              className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                entryMode === 'POS_SALE'
                  ? 'bg-amber-400 text-black shadow-md shadow-amber-400/20'
                  : 'text-[#929B95] hover:text-[#F4F1E8] hover:bg-white/5'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Counter POS / Snacks</span>
            </button>
          </div>

          {/* Mode 2 & 3: PAST ENTRY (TABLE SESSION OR POS SALE) */}
          {entryMode !== 'FUTURE' && (
            <div className="space-y-4 pt-1">
            {/* Common: Date Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[#929B95] flex items-center gap-1.5 mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  Date of Session / Sale
                </label>
                <Input
                  type="date"
                  value={pastEntryDate}
                  onChange={(e) => setPastEntryDate(e.target.value)}
                  className="bg-[#080A0A] border-white/15 text-[#F4F1E8]"
                />
              </div>

              {pastEntryType === 'TABLE_SESSION' && (
                <div>
                  <label className="text-xs font-medium text-[#929B95] flex items-center gap-1.5 mb-1.5">
                    <Table2 className="w-3.5 h-3.5 text-[#B6F36B]" />
                    Table Played On
                  </label>
                  <select
                    value={pastEntryTableId || tables[0]?.id || ''}
                    onChange={(e) => setPastEntryTableId(e.target.value)}
                    className="w-full h-9 rounded-md bg-[#080A0A] border border-white/15 px-3 text-sm text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-amber-400"
                  >
                    {tables.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} — ₹{t.hourlyRate}/hr
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* If TABLE_SESSION: Time Range & Duration */}
            {pastEntryType === 'TABLE_SESSION' && (
              <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    Time Range &amp; Duration
                  </span>
                  <span className="text-xs text-amber-400 font-medium">
                    {pastEntryDuration} hr{Number(pastEntryDuration) > 1 ? 's' : ''}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">Start Time</label>
                    <Input
                      type="time"
                      value={pastEntryStartTime}
                      onChange={(e) => handleStartTimeChange(e.target.value)}
                      className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">End Time</label>
                    <Input
                      type="time"
                      value={pastEntryEndTime}
                      onChange={(e) => handleEndTimeChange(e.target.value)}
                      className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                    />
                  </div>
                </div>

                {/* Quick duration selector pills */}
                <div>
                  <span className="text-[10px] text-[#929B95] block mb-1">Quick Select Duration:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[0.5, 1, 1.5, 2, 2.5, 3, 4].map((h) => {
                      const isActive = Math.abs(Number(pastEntryDuration) - h) < 0.05
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => handleDurationSelect(h)}
                          className={`px-2.5 py-1 rounded text-xs transition-colors ${
                            isActive
                              ? 'bg-amber-400 text-black font-semibold'
                              : 'bg-white/5 text-[#929B95] hover:bg-white/10 hover:text-[#F4F1E8]'
                          }`}
                        >
                          {h === 0.5 ? '30 min' : `${h}h`}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Partner Starting (Handled By Employee / Partner) */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-2">
              <label className="text-xs font-semibold text-[#F4F1E8] flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  Partner Starting
                </span>
                <span className="text-[10px] text-[#929B95] font-normal">Active employees &amp; partners</span>
              </label>
              <select
                value={pastPartnerStarting}
                onChange={(e) => setPastPartnerStarting(e.target.value)}
                className="w-full h-9 rounded-md bg-[#111615] border border-white/15 px-3 text-xs text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-amber-400"
              >
                <option value="">-- Select Partner Starting (Staff / Partner) --</option>
                {allEmployees.map((emp) => (
                  <option key={emp.id || emp.name} value={emp.name}>
                    {emp.name} ({emp.role || 'Staff'})
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-[#929B95]">
                Select which partner or staff member started/recorded this offline note session
              </p>
            </div>

            {/* Player Info (Name & Phone) */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Player / Customer Info (Optional)
                </span>
                <span className="text-[10px] text-[#929B95]">Auto-credits loyalty playing hours</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Player Name</label>
                  <Input
                    placeholder="e.g. Ramesh Patel"
                    value={pastEntryPlayerName}
                    onChange={(e) => setPastEntryPlayerName(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Phone Number</label>
                  <Input
                    placeholder="e.g. 9876543210"
                    value={pastEntryPlayerPhone}
                    onChange={(e) => setPastEntryPlayerPhone(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                </div>
              </div>

              {/* Quick Saved Clients Suggestions */}
              {savedClients.length > 0 && (
                <div>
                  <span className="text-[10px] text-[#929B95] block mb-1">
                    Or select from regular club clients:
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                    {savedClients.slice(0, 8).map((client) => (
                      <button
                        key={client.id}
                        type="button"
                        onClick={() => handleSelectPastSavedClient(client)}
                        className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                          pastEntryPlayerName === client.name
                            ? 'bg-[#B6F36B] text-black font-semibold'
                            : 'bg-white/5 text-[#929B95] hover:bg-white/10 hover:text-[#F4F1E8]'
                        }`}
                      >
                        {client.name} {client.phone ? `(${client.phone.slice(-4)})` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Pricing & Settlement */}
            {pastEntryType === 'TABLE_SESSION' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#080A0A] border border-white/10">
                <div>
                  <label className="text-xs font-medium text-[#929B95] block mb-1">
                    Table Charge (₹)
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      placeholder={`Calculated: ₹${pastCalculatedTableCharge}`}
                      value={pastEntryCustomPrice}
                      onChange={(e) => setPastEntryCustomPrice(e.target.value)}
                      className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                    />
                  </div>
                  <p className="text-[10px] text-[#929B95] mt-1">
                    Auto-calc: {pastEntryDuration}h &times; ₹{pastTableHourlyRate} = ₹{pastCalculatedTableCharge}. Type to override.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-medium text-[#929B95] block mb-1">
                    Payment Method
                  </label>
                  <select
                    value={pastEntryPaymentMethod}
                    onChange={(e) => setPastEntryPaymentMethod(e.target.value)}
                    className="w-full h-9 rounded-md bg-[#111615] border border-white/15 px-3 text-sm text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-amber-400"
                  >
                    <option value="CASH">CASH (Notepad default)</option>
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="CARD">Credit / Debit Card</option>
                    <option value="NET_BANKING">Net Banking</option>
                    <option value="WALLET">Wallet</option>
                  </select>
                </div>

                <div className="sm:col-span-2 flex items-center justify-between pt-1">
                  <span className="text-xs text-[#929B95]">Payment Status:</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPastEntryPaymentStatus('PAID')}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                        pastEntryPaymentStatus === 'PAID'
                          ? 'bg-emerald-500 text-black'
                          : 'bg-white/5 text-[#929B95] hover:bg-white/10'
                      }`}
                    >
                      PAID (Settled)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPastEntryPaymentStatus('UNPAID')}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                        pastEntryPaymentStatus === 'UNPAID'
                          ? 'bg-amber-400 text-black'
                          : 'bg-white/5 text-[#929B95] hover:bg-white/10'
                      }`}
                    >
                      UNPAID (Pending Tab)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Optional POS Snacks & Cold Drinks */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                  <ShoppingCart className="w-3.5 h-3.5 text-amber-400" />
                  {pastEntryType === 'TABLE_SESSION' ? 'Add Snacks / Drinks from Notepad (Optional)' : 'Items Sold at Counter'}
                </span>
                {pastPosSubtotal > 0 && (
                  <span className="text-xs font-bold text-amber-400">
                    POS Subtotal: ₹{pastPosSubtotal}
                  </span>
                )}
              </div>

              {/* Add item row */}
              <div className="flex items-center gap-2">
                <select
                  value={pastSelectedPosProduct}
                  onChange={(e) => setPastSelectedPosProduct(e.target.value)}
                  className="flex-1 h-9 rounded-md bg-[#111615] border border-white/15 px-3 text-xs text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-amber-400"
                >
                  <option value="">-- Choose Cold Drink / Snack --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (₹{p.sellingPrice})
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1 w-20">
                  <Input
                    type="number"
                    min="1"
                    value={pastPosQty}
                    onChange={(e) => setPastPosQty(Math.max(1, parseInt(e.target.value) || 1))}
                    className="h-9 bg-[#111615] border-white/15 text-center text-xs text-[#F4F1E8]"
                  />
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddPastPosItem}
                  disabled={!pastSelectedPosProduct}
                  className="bg-amber-400 hover:bg-amber-300 text-black text-xs font-semibold h-9 px-3"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Add
                </Button>
              </div>

              {/* Added items list */}
              {pastEntryPosItems.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {pastEntryPosItems.map((item, idx) => (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between p-2 rounded bg-[#111615] text-xs border border-white/5"
                    >
                      <span className="text-[#F4F1E8]">
                        {item.productName} &times; {item.quantity}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-amber-300 font-semibold">
                          ₹{item.unitPrice * item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemovePastPosItem(idx)}
                          className="text-red-400 hover:text-red-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* If POS_SALE: Payment details */}
            {pastEntryType === 'POS_SALE' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#080A0A] border border-white/10">
                <div>
                  <label className="text-xs font-medium text-[#929B95] block mb-1">
                    Payment Method
                  </label>
                  <select
                    value={pastEntryPaymentMethod}
                    onChange={(e) => setPastEntryPaymentMethod(e.target.value)}
                    className="w-full h-9 rounded-md bg-[#111615] border border-white/15 px-3 text-sm text-[#F4F1E8]"
                  >
                    <option value="CASH">CASH (Notepad default)</option>
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="CARD">Credit / Debit Card</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#929B95] block mb-1">
                    Payment Status
                  </label>
                  <div className="flex items-center gap-2 h-9">
                    <button
                      type="button"
                      onClick={() => setPastEntryPaymentStatus('PAID')}
                      className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        pastEntryPaymentStatus === 'PAID'
                          ? 'bg-emerald-500 text-black'
                          : 'bg-white/5 text-[#929B95]'
                      }`}
                    >
                      PAID
                    </button>
                    <button
                      type="button"
                      onClick={() => setPastEntryPaymentStatus('UNPAID')}
                      className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        pastEntryPaymentStatus === 'UNPAID'
                          ? 'bg-amber-400 text-black'
                          : 'bg-white/5 text-[#929B95]'
                      }`}
                    >
                      UNPAID
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Offline Notepad Shift Notes */}
            <div>
              <label className="text-xs font-medium text-[#929B95] block mb-1">
                Partner / Shift Notes (From paper notepad)
              </label>
              <Input
                placeholder="e.g. Afternoon shift - ₹400 cash collected by partner"
                value={pastEntryNotes}
                onChange={(e) => setPastEntryNotes(e.target.value)}
                className="bg-[#080A0A] border-white/15 text-[#F4F1E8] text-sm"
              />
            </div>

            {/* Bottom Summary & Submit */}
            <div className="p-3 rounded-lg bg-[#080A0A] border border-amber-400/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs text-[#929B95] block">Total Amount to Record</span>
                <span className="text-xl font-bold font-space-grotesk text-amber-400">
                  ₹{pastGrandTotal.toLocaleString('en-IN')}
                </span>
                {pastEntryType === 'TABLE_SESSION' && pastPosSubtotal > 0 && (
                  <span className="text-[11px] text-[#929B95] block">
                    (Table ₹{pastEffectiveTableAmount} + Snacks ₹{pastPosSubtotal})
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeEntryModal}
                  className="border-white/15 text-[#929B95] hover:bg-white/10"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleSavePastEntry}
                  disabled={pastEntrySubmitting}
                  className="bg-amber-400 hover:bg-amber-300 text-black font-semibold shadow-lg shadow-amber-400/20"
                >
                  {pastEntrySubmitting ? (
                    'Saving Entry...'
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-1.5" />
                      Save Past Entry
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
          )}

          {/* Mode 1: FUTURE BOOKING (PHONE CALL) */}
          {entryMode === 'FUTURE' && (
            <div className="space-y-4 pt-1">
            {/* Row 1: Date & Table */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[#929B95] flex items-center gap-1.5 mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Booking Date
                </label>
                <Input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={futureDate}
                  onChange={(e) => setFutureDate(e.target.value)}
                  className="bg-[#080A0A] border-white/15 text-[#F4F1E8]"
                />
                <div className="flex gap-1.5 mt-1.5">
                  {['Today', 'Tomorrow', 'Day After'].map((label, idx) => {
                    const d = new Date()
                    d.setDate(d.getDate() + idx)
                    const iso = d.toISOString().slice(0, 10)
                    const isActive = futureDate === iso
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setFutureDate(iso)}
                        className={`px-2 py-0.5 rounded text-[10px] transition-colors ${
                          isActive
                            ? 'bg-[#B6F36B] text-black font-semibold'
                            : 'bg-white/5 text-[#929B95] hover:bg-white/10'
                        }`}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-[#929B95] flex items-center gap-1.5 mb-1.5">
                  <Table2 className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Table to Reserve
                </label>
                <select
                  value={futureTableId || tables[0]?.id || ''}
                  onChange={(e) => setFutureTableId(e.target.value)}
                  className="w-full h-9 rounded-md bg-[#080A0A] border border-white/15 px-3 text-sm text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-[#B6F36B]"
                >
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — ₹{t.hourlyRate}/hr
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-[#929B95] mt-1.5">
                  Locks this table so online bookings cannot take the same slot
                </p>
              </div>
            </div>

            {/* Live Table Schedule on Selected Date */}
            <div className="p-3 rounded-lg bg-[#080A0A] border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Schedule on {new Date(futureDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} for {selectedFutureTable?.name}:
                </span>
                {loadingFutureSchedule ? (
                  <span className="text-[10px] text-[#929B95] animate-pulse">Checking schedule...</span>
                ) : (
                  <span className="text-[10px] text-[#929B95]">
                    {currentTableFutureBookings.length} booking{currentTableFutureBookings.length === 1 ? '' : 's'} today
                  </span>
                )}
              </div>

              {currentTableFutureBookings.length === 0 ? (
                <div className="p-2 rounded bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>All time slots are open on this table for this day.</span>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {currentTableFutureBookings.map((b) => (
                    <div
                      key={b.id}
                      className="p-2 rounded bg-red-500/10 border border-red-500/25 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-red-400">{b.startTime} – {b.endTime}</span>
                        <span className="text-[#F4F1E8] font-medium">👤 {b.customerName}</span>
                        {b.phone && <span className="text-[#929B95] font-mono text-[11px]">({b.phone})</span>}
                      </div>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-500/20 text-red-300">
                        Booked
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Row 2: Time Slot & Duration */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Start Time &amp; Duration
                </span>
                <span className="text-xs text-[#B6F36B] font-medium">
                  {futureDuration} hr{Number(futureDuration) > 1 ? 's' : ''} slot
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Start Time</label>
                  <Input
                    type="time"
                    value={futureStartTime}
                    onChange={(e) => setFutureStartTime(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Select Duration</label>
                  <div className="flex flex-wrap gap-1.5">
                    {[0.5, 1, 1.5, 2, 2.5, 3, 4].map((h) => {
                      const isActive = Math.abs(Number(futureDuration) - h) < 0.05
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setFutureDuration(String(h))}
                          className={`px-2.5 py-1.5 rounded text-xs transition-colors ${
                            isActive
                              ? 'bg-[#B6F36B] text-black font-semibold'
                              : 'bg-white/5 text-[#929B95] hover:bg-white/10 hover:text-[#F4F1E8]'
                          }`}
                        >
                          {h === 0.5 ? '30 min' : `${h}h`}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Slot Conflict Banner if overlapping */}
            {selectedFutureConflict && (
              <div className="p-3.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-300 space-y-1.5 animate-pulse">
                <div className="font-bold text-red-400 flex items-center gap-1.5 text-sm">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  Table Slot Conflict Detected!
                </div>
                <p className="text-xs text-[#F4F1E8]">
                  <strong className="text-white">{selectedFutureTable?.name}</strong> is ALREADY booked on{' '}
                  <strong>{new Date(futureDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</strong> from{' '}
                  <span className="text-amber-300 font-mono font-bold">{selectedFutureConflict.startTime} to {selectedFutureConflict.endTime}</span>.
                </p>
                <div className="flex items-center gap-2 pt-1 text-[11px]">
                  <span className="text-[#929B95]">Reserved Person:</span>
                  <span className="text-white font-semibold">👤 {selectedFutureConflict.customerName}</span>
                  {selectedFutureConflict.phone && (
                    <span className="font-mono text-[#B6F36B]">📞 {selectedFutureConflict.phone}</span>
                  )}
                </div>
              </div>
            )}

            {/* Partner Starting (Handled By Employee / Partner) */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-2">
              <label className="text-xs font-semibold text-[#F4F1E8] flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Partner Starting
                </span>
                <span className="text-[10px] text-[#929B95] font-normal">Active employees &amp; partners</span>
              </label>
              <select
                value={futurePartnerStarting}
                onChange={(e) => setFuturePartnerStarting(e.target.value)}
                className="w-full h-9 rounded-md bg-[#111615] border border-white/15 px-3 text-xs text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-[#B6F36B]"
              >
                <option value="">-- Select Partner Starting (Staff / Partner) --</option>
                {allEmployees.map((emp) => (
                  <option key={emp.id || emp.name} value={emp.name}>
                    {emp.name} ({emp.role || 'Staff'})
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-[#929B95]">
                Select which partner or staff member is taking this advance phone booking
              </p>
            </div>

            {/* Row 3: Caller Customer Info */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Caller Details (Customer Info)
                </span>
                <span className="text-[10px] text-[#929B95]">Auto-links loyalty profile</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">
                    Caller Name <span className="text-red-400">*</span>
                  </label>
                  <Input
                    placeholder="e.g. Vikram Singh"
                    value={futureCustomerName}
                    onChange={(e) => setFutureCustomerName(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">
                    Phone Number <span className="text-red-400">*</span>
                  </label>
                  <Input
                    placeholder="e.g. 9876543210"
                    value={futureCustomerPhone}
                    onChange={(e) => setFutureCustomerPhone(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                </div>
              </div>

              {savedClients.length > 0 && (
                <div>
                  <span className="text-[10px] text-[#929B95] block mb-1">
                    Regular caller? Click to auto-fill:
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                    {savedClients.slice(0, 8).map((client) => (
                      <button
                        key={client.id}
                        type="button"
                        onClick={() => handleSelectFutureSavedClient(client)}
                        className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                          futureCustomerName === client.name
                            ? 'bg-[#B6F36B] text-black font-semibold'
                            : 'bg-white/5 text-[#929B95] hover:bg-white/10 hover:text-[#F4F1E8]'
                        }`}
                      >
                        {client.name} {client.phone ? `(${client.phone.slice(-4)})` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Row 4: Total & Advance Payment */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Total Price &amp; Advance Payment
                </span>
                <span className="text-xs font-bold text-[#B6F36B]">
                  Estimated: ₹{futureCalculatedTotal}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">
                    Booking Total Price (₹)
                  </label>
                  <Input
                    type="number"
                    placeholder={`Calculated: ₹${futureCalculatedTotal}`}
                    value={futureCustomPrice}
                    onChange={(e) => setFutureCustomPrice(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                  <p className="text-[10px] text-[#929B95] mt-1">
                    Leave blank to use standard rate (₹{futureHourlyRate}/hr)
                  </p>
                </div>

                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">
                    Advance Payment Received (₹)
                  </label>
                  <Input
                    type="number"
                    value={futureAdvanceAmount}
                    onChange={(e) => setFutureAdvanceAmount(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                  <div className="flex gap-1.5 mt-1.5">
                    {[
                      { label: '₹0 (Pay at club)', val: '0' },
                      { label: '₹100', val: '100' },
                      { label: '₹200', val: '200' },
                      { label: `Full (₹${futureFinalTotal})`, val: String(futureFinalTotal) },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setFutureAdvanceAmount(opt.val)}
                        className={`px-2 py-0.5 rounded text-[10px] transition-colors ${
                          futureAdvanceAmount === opt.val
                            ? 'bg-[#B6F36B] text-black font-semibold'
                            : 'bg-white/5 text-[#929B95] hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {Number(futureAdvanceAmount) > 0 && (
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">
                    Advance Payment Mode
                  </label>
                  <select
                    value={futurePaymentMethod}
                    onChange={(e) => setFuturePaymentMethod(e.target.value)}
                    className="w-full h-8 rounded-md bg-[#111615] border border-white/15 px-3 text-xs text-[#F4F1E8]"
                  >
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="CASH">CASH</option>
                    <option value="CARD">Credit / Debit Card</option>
                  </select>
                </div>
              )}
            </div>

            {/* Row 5: Notes */}
            <div>
              <label className="text-xs font-medium text-[#929B95] block mb-1">
                Call / Special Request Notes
              </label>
              <Input
                placeholder="e.g. Phone booking via Aman — VIP cues requested, will arrive 5 mins early"
                value={futureNotes}
                onChange={(e) => setFutureNotes(e.target.value)}
                className="bg-[#080A0A] border-white/15 text-[#F4F1E8] text-sm"
              />
            </div>

            {/* Bottom Summary & Actions */}
            <div className="p-3 rounded-lg bg-[#080A0A] border border-[#B6F36B]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs text-[#929B95] block">Reservation Summary</span>
                <span className="text-base font-bold font-space-grotesk text-[#B6F36B]">
                  {selectedFutureTable?.name} &bull; {futureDuration}h on {new Date(futureDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} at {futureStartTime}
                </span>
                <span className="text-xs text-[#929B95] block">
                  Total: ₹{futureFinalTotal} {Number(futureAdvanceAmount) > 0 ? `(Advance: ₹${futureAdvanceAmount})` : '(Pay on arrival)'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeEntryModal}
                  className="border-white/15 text-[#929B95] hover:bg-white/10"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveFutureBooking}
                  disabled={futureBookingSubmitting || Boolean(selectedFutureConflict)}
                  className={`font-semibold shadow-lg ${
                    selectedFutureConflict
                      ? 'bg-red-500/25 text-red-300 border border-red-500/40 cursor-not-allowed hover:bg-red-500/25'
                      : 'bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black shadow-[#B6F36B]/20'
                  }`}
                >
                  {futureBookingSubmitting ? (
                    'Confirming...'
                  ) : selectedFutureConflict ? (
                    <>
                      <AlertTriangle className="w-4 h-4 mr-1.5 text-red-400" />
                      Slot Already Booked
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-1.5" />
                      Confirm Future Reservation
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── QUICK WALK-IN POINT OF SALE MODAL ── */}
      <Dialog open={quickPosOpen} onOpenChange={setQuickPosOpen}>
        <DialogContent className="bg-[#111615] border-white/15 text-[#F4F1E8] max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold font-space-grotesk text-[#F4F1E8] flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#D6B36A]" />
              Point of Sale
            </DialogTitle>
            <p className="text-xs text-[#929B95]">
              For anyone buying extras without a table bill. Added to today&apos;s total and to Inventory sales &amp; profit.
            </p>
          </DialogHeader>

          <form onSubmit={handleSubmitQuickPos} className="space-y-4 pt-2 text-xs">
            <div>
              <label className="text-xs font-medium text-[#929B95] block mb-1.5">
                Walk-in Customer Name / Note (Optional)
              </label>
              <Input
                value={quickPosCustomerNote}
                onChange={(e) => setQuickPosCustomerNote(e.target.value)}
                placeholder="e.g. Rahul (optional — leave blank for Walk-in)"
                className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
              />
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#929B95]">
                Products
              </div>
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {products.length === 0 ? (
                  <p className="text-xs text-[#929B95] p-3 rounded-lg bg-[#080A0A] border border-white/10">
                    No active products in inventory.
                  </p>
                ) : (
                  products.map((prod) => {
                    const qty = Number(quickPosCart[prod.id] || 0)
                    const stock = Number(prod.currentStock || 0)
                    return (
                      <div
                        key={prod.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                          qty > 0
                            ? 'bg-[#B6F36B]/10 border-[#B6F36B]/40'
                            : 'bg-[#080A0A] border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[#F4F1E8] truncate">
                            {prod.name}
                          </div>
                          <div className="text-[11px] text-[#929B95]">
                            ₹{Number(prod.sellingPrice || 0)} each • Stock: {stock}
                          </div>
                        </div>

                        {qty === 0 ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={stock <= 0}
                            onClick={() => updateQuickPosQty(prod.id, 1, stock)}
                            className="h-8 w-8 p-0 rounded-lg bg-white/10 hover:bg-[#B6F36B] hover:text-black text-[#F4F1E8] font-bold text-base shrink-0"
                          >
                            +
                          </Button>
                        ) : (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => updateQuickPosQty(prod.id, -1, stock)}
                              className="h-7 w-7 p-0 rounded bg-white/10 hover:bg-white/20 text-[#F4F1E8] font-bold"
                            >
                              -
                            </Button>
                            <span className="w-6 text-center font-mono font-bold text-[#B6F36B] text-sm">
                              {qty}
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              disabled={qty >= stock}
                              onClick={() => updateQuickPosQty(prod.id, 1, stock)}
                              className="h-7 w-7 p-0 rounded bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-bold"
                            >
                              +
                            </Button>
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="text-xs font-medium text-[#929B95] block mb-1">
                  Other item — note
                </label>
                <Input
                  value={quickPosOtherNote}
                  onChange={(e) => setQuickPosOtherNote(e.target.value)}
                  placeholder="Anything not in the list"
                  className="bg-[#080A0A] border-white/15 text-xs text-[#F4F1E8]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#929B95] block mb-1">
                  Other item amount (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={quickPosOtherAmount}
                  onChange={(e) => setQuickPosOtherAmount(e.target.value)}
                  className="bg-[#080A0A] border-white/15 text-sm font-mono font-bold text-[#F4F1E8]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[#929B95] font-medium">Payment Method</span>
              <div className="flex items-center gap-1.5">
                {['CASH', 'UPI', 'CARD'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setQuickPosPaymentMethod(m)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      quickPosPaymentMethod === m
                        ? 'bg-[#B6F36B] text-black border-[#B6F36B]'
                        : 'bg-[#080A0A] text-[#929B95] border-white/10 hover:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 flex items-center justify-between">
              <div>
                <div className="text-xs text-[#929B95]">Total</div>
                <div className="text-2xl font-bold font-space-grotesk text-[#B6F36B]">
                  ₹{quickPosTotal}
                </div>
              </div>
              <div className="text-right">
                {quickPosTotal <= 0 ? (
                  <span className="text-xs text-[#929B95]">No payment due.</span>
                ) : (
                  <span className="text-xs text-emerald-400 font-semibold">
                    Paid via {quickPosPaymentMethod}
                  </span>
                )}
              </div>
            </div>

            <Button
              type="submit"
              disabled={quickPosSubmitting || quickPosTotal <= 0}
              className="w-full h-11 bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-bold text-sm disabled:opacity-40"
            >
              {quickPosSubmitting ? 'Adding Sale...' : `Add Sale to Today (₹${quickPosTotal})`}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
