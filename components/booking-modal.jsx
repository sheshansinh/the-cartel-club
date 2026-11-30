"use client"

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { useSession, signIn } from 'next-auth/react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  X,
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  Loader2,
  ShieldCheck,
  Sparkles,
  Gift,
  Trophy,
} from 'lucide-react'
import { toast } from 'sonner'

export default function BookingModal({ isOpen, onClose, initialTable = null }) {
  const router = useRouter()
  const { data: session, status: authStatus } = useSession()
  const [mounted, setMounted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [paymentLoading, setPaymentLoading] = useState(false)
  const [tables, setTables] = useState([])
  const [bookedSlotsByTable, setBookedSlotsByTable] = useState({})
  const [allDayBookings, setAllDayBookings] = useState([])
  const [loyaltyProfile, setLoyaltyProfile] = useState(null)
  const [loyaltyRules, setLoyaltyRules] = useState([])
  const [loyaltyWin, setLoyaltyWin] = useState(null)
  const [claimGiftReward, setClaimGiftReward] = useState(true)
  const [settings, setSettings] = useState({
    fullPaymentOnly: true,
    advanceAmount: 100,
    bookingHoldMins: 15,
    maxBookingDays: 30,
  })
  const [policyAccepted, setPolicyAccepted] = useState(false)
  const [loginEmail, setLoginEmail] = useState('sheshan@gmail.com')
  const [loginPassword, setLoginPassword] = useState('Sheshan@2004')
  const [loginLoading, setLoginLoading] = useState(false)
  const [bookingData, setBookingData] = useState({
    date: '',
    time: '',
    duration: '1 Hour',
    table: null,
    name: '',
    phone: '',
    email: '',
  })

  useEffect(() => {
    setMounted(true)
  }, [])

  const formatDurationOption = (hours) => {
    const h = Number(hours)
    return h === 1 ? '1 Hour' : `${h} Hours`
  }

  const parseHours = (durStr) => {
    const m = String(durStr || '1').match(/^(\d+(?:\.\d+)?)/)
    return m ? parseFloat(m[1]) : 1
  }

  const getTablePackagePrice = (table, hours) => {
    if (!table) return 0
    const h = Number(hours) > 0 ? Number(hours) : 1
    const tiers = Array.isArray(table.pricingTiers) ? table.pricingTiers : []
    const exact = tiers.find((t) => Math.abs(Number(t.durationHours) - h) < 0.001)
    if (exact) return Number(exact.price)
    return Number((Number(table.hourlyRate || 200) * h).toFixed(2))
  }

  // Build available duration options from selected table or union of all tables' pricingTiers
  const availableDurationHours = (() => {
    if (
      bookingData.table &&
      Array.isArray(bookingData.table.pricingTiers) &&
      bookingData.table.pricingTiers.length > 0
    ) {
      return bookingData.table.pricingTiers.map((t) => Number(t.durationHours))
    }
    const set = new Set()
    tables.forEach((t) => {
      if (Array.isArray(t.pricingTiers)) {
        t.pricingTiers.forEach((tier) => set.add(Number(tier.durationHours)))
      }
    })
    if (set.size === 0) return [0.5, 1, 1.5, 2, 3]
    return Array.from(set).sort((a, b) => a - b)
  })()

  const durations = availableDurationHours.map(formatDurationOption)

  const timeSlots = (() => {
    const opening = settings?.openingTime || '12:00'
    const closing = settings?.closingTime || '23:00'
    const [oh, om] = String(opening).split(':').map(Number)
    const [ch, cm] = String(closing).split(':').map(Number)
    let startMinutes = (oh || 0) * 60 + (om || 0)
    let endMinutes = (ch || 0) * 60 + (cm || 0)
    if (endMinutes <= startMinutes) {
      endMinutes += 1440 // spans past midnight
    }
    const slots = []
    for (let m = startMinutes; m < endMinutes; m += 60) {
      const totalHour = Math.floor(m / 60) % 24
      const min = m % 60
      const period = totalHour >= 12 ? 'PM' : 'AM'
      const displayHour = totalHour % 12 === 0 ? 12 : totalHour % 12
      const displayMin = min === 0 ? ':00' : `:${String(min).padStart(2, '0')}`
      slots.push(`${displayHour}${displayMin} ${period}`)
    }
    return slots.length > 0
      ? slots
      : [
          '12:00 PM',
          '1:00 PM',
          '2:00 PM',
          '3:00 PM',
          '4:00 PM',
          '5:00 PM',
          '6:00 PM',
          '7:00 PM',
          '8:00 PM',
          '9:00 PM',
          '10:00 PM',
        ]
  })()

  const getTodayDate = () => {
    const today = new Date()
    return today.toISOString().split('T')[0]
  }

  const getMaxDate = () => {
    const maxDate = new Date()
    maxDate.setDate(maxDate.getDate() + (settings.maxBookingDays || 30))
    return maxDate.toISOString().split('T')[0]
  }

  // Reset & prefill form when modal opens or session updates
  useEffect(() => {
    if (isOpen) {
      setBookingData((prev) => ({
        date: prev.date || getTodayDate(),
        time: prev.time || '',
        duration: prev.duration || '1 Hour',
        table: initialTable || null,
        name: session?.user?.name || prev.name || '',
        phone: session?.user?.phone || prev.phone || '',
        email: session?.user?.email || prev.email || '',
      }))
      setClaimGiftReward(true)
      setPolicyAccepted(false)

      // Auto-fill saved phone/name/email from database profile so user doesn't re-enter it
      if (session?.user) {
        fetch('/api/profile?lite=1', { cache: 'no-store' })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (!data) return
            setBookingData((prev) => ({
              ...prev,
              name: prev.name || data.user?.name || '',
              phone: prev.phone || data.profile?.phone || '',
              email: prev.email || data.user?.email || '',
            }))
          })
          .catch(() => {})
      }
    }
  }, [isOpen, session, initialTable])

  // Fetch Loyalty & Rewards profile whenever modal opens or phone/name/email changes
  useEffect(() => {
    if (!isOpen) return
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams()
        if (bookingData.phone) params.set('phone', bookingData.phone)
        if (bookingData.email) params.set('email', bookingData.email)
        if (bookingData.name) params.set('name', bookingData.name)
        const res = await fetch(`/api/rewards?${params.toString()}`)
        if (res.ok) {
          const data = await res.json()
          setLoyaltyProfile(data.profile || null)
          setLoyaltyRules(data.rules || [])
          setLoyaltyWin(data.loyaltyWindow || null)
          if (data.profile?.phone && !bookingData.phone) {
            setBookingData((prev) => ({
              ...prev,
              phone: prev.phone || data.profile.phone,
            }))
          }
        }
      } catch (err) {
        console.error('Error fetching loyalty rewards:', err)
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [isOpen, session, bookingData.phone, bookingData.email, bookingData.name])

  // Fetch tables whenever date, time, or duration changes
  useEffect(() => {
    const fetchTables = async () => {
      if (!isOpen) return
      setLoading(true)
      try {
        const params = new URLSearchParams()
        if (bookingData.date) params.set('date', bookingData.date)
        if (bookingData.time) params.set('time', bookingData.time)
        if (bookingData.duration) {
          params.set('durationHours', String(parseHours(bookingData.duration)))
        }

        const response = await fetch(`/api/tables?${params.toString()}`)
        const data = await response.json()
        const fetchedTables = data.tables || []
        setTables(fetchedTables)
        if (data.bookedSlotsByTable) setBookedSlotsByTable(data.bookedSlotsByTable)
        if (data.allDayBookings) setAllDayBookings(data.allDayBookings)
        if (data.settings) setSettings(data.settings)

        // Clear selected table if it became unavailable for the new slot
        if (bookingData.table) {
          const updatedSelected = fetchedTables.find((t) => t.id === bookingData.table.id)
          if (!updatedSelected || !updatedSelected.isAvailable) {
            setBookingData((prev) => ({ ...prev, table: null }))
            if (updatedSelected?.isSlotBooked && updatedSelected?.conflict) {
              toast.error(
                `"${bookingData.table.name}" is already booked on this day from ${updatedSelected.conflict.startTime} to ${updatedSelected.conflict.endTime}. Please pick another table or time.`
              )
            }
          } else {
            setBookingData((prev) => ({ ...prev, table: updatedSelected }))
          }
        }
      } catch (error) {
        console.error('Error fetching tables:', error)
        toast.error('Failed to load table availability')
      } finally {
        setLoading(false)
      }
    }

    fetchTables()
  }, [isOpen, bookingData.date, bookingData.time, bookingData.duration])

  const durationHours = parseHours(bookingData.duration)

  // Helper to determine if a time slot is already booked for current table or across all tables
  const getSlotStatusInfo = (slot) => {
    const [sh, sm] = slot.split(':').map(Number)
    const durHours = durationHours || 1
    const endMins = (sh || 0) * 60 + (sm || 0) + Math.round(durHours * 60)
    const endH = Math.floor(endMins / 60) % 24
    const endM = endMins % 60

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

    if (bookingData.table) {
      const tableSlots = bookedSlotsByTable[bookingData.table.id] || []
      const conflict = tableSlots.find((b) => overlaps(b.startTime, b.endTime))
      if (conflict) {
        return { isBooked: true, label: `(Slot Booked: ${conflict.startTime} - ${conflict.endTime})` }
      }
    } else if (tables.length > 0) {
      const activeTables = tables.filter((t) => t.status !== 'MAINTENANCE' && t.status !== 'INACTIVE')
      if (activeTables.length > 0) {
        const allBooked = activeTables.every((t) => {
          const tableSlots = bookedSlotsByTable[t.id] || []
          return tableSlots.some((b) => overlaps(b.startTime, b.endTime))
        })
        if (allBooked) {
          return { isBooked: true, label: '(All Tables Booked)' }
        }
      }
    }
    return { isBooked: false, label: '' }
  }

  const selectedRate = bookingData.table ? Number(bookingData.table.hourlyRate) : 0
  const baseTotalAmount = bookingData.table
    ? getTablePackagePrice(bookingData.table, durationHours)
    : 0
  const effectivePerHourRate =
    durationHours > 0 ? baseTotalAmount / durationHours : selectedRate
  const availableGiftHours = Number(loyaltyProfile?.rewardBalance || 0)
  const isSlotInLoyaltyWindow = (() => {
    if (!loyaltyWin?.loyaltyWindowEnabled) return true
    const targetHHMM = bookingData.time
      ? String(bookingData.time).slice(0, 5)
      : new Date().toLocaleTimeString('en-GB', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
    const toMins = (s) => {
      const [h, m] = String(s || '').split(':').map(Number)
      return Number.isNaN(h) || Number.isNaN(m) ? null : h * 60 + m
    }
    const sm = toMins(loyaltyWin.loyaltyStartTime || '12:00')
    const em = toMins(loyaltyWin.loyaltyEndTime || '18:00')
    const tm = toMins(targetHHMM)
    if (sm === null || em === null || tm === null) return true
    return sm <= em ? tm >= sm && tm <= em : tm >= sm || tm <= em
  })()

  const redeemableGiftHours =
    isSlotInLoyaltyWindow && claimGiftReward && availableGiftHours > 0
      ? Math.min(availableGiftHours, durationHours)
      : 0
  const giftDiscountAmount = Number(
    (redeemableGiftHours * effectivePerHourRate).toFixed(2)
  )
  const totalAmount = Math.max(
    0,
    Number((baseTotalAmount - giftDiscountAmount).toFixed(2))
  )
  const payableAmount = settings.fullPaymentOnly
    ? totalAmount
    : Math.min(totalAmount, Number(settings.advanceAmount || 100))

  const getStatusColor = (table) => {
    if (table.isSlotBooked || (!table.isAvailable && bookingData.time)) {
      return 'bg-red-500/20 text-red-400 border border-red-500/30'
    }
    if (table.bookedSlots && table.bookedSlots.length > 0 && !bookingData.time) {
      return 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
    }
    switch (table.status) {
      case 'AVAILABLE':
        return 'bg-[#B6F36B]/20 text-[#B6F36B] border border-[#B6F36B]/30'
      case 'MAINTENANCE':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
      case 'INACTIVE':
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
      default:
        return 'bg-[#B6F36B]/20 text-[#B6F36B] border border-[#B6F36B]/30'
    }
  }

  const getStatusLabel = (table) => {
    if (table.status === 'MAINTENANCE') return 'Maintenance'
    if (table.isSlotBooked || (!table.isAvailable && bookingData.time)) {
      return 'Slot Booked'
    }
    if (table.bookedSlots && table.bookedSlots.length > 0 && !bookingData.time) {
      return `${table.bookedSlots.length} Booked Slot${table.bookedSlots.length > 1 ? 's' : ''}`
    }
    return table.status || 'Available'
  }

  const validateForm = () => {
    if (!bookingData.date) {
      toast.error('Please select a reservation date')
      return false
    }
    if (!bookingData.time || String(bookingData.time).trim() === '') {
      toast.error('Time slot selection is required! Please choose a starting time slot.')
      return false
    }
    if (!bookingData.duration) {
      toast.error('Please select playing duration')
      return false
    }
    if (!bookingData.table) {
      toast.error('Please select an available table')
      return false
    }
    if (!bookingData.name || bookingData.name.trim().length < 2) {
      toast.error('Please enter your full name')
      return false
    }
    const phoneRegex = /^[0-9]{10}$/
    if (!phoneRegex.test(bookingData.phone)) {
      toast.error('Please enter a valid 10-digit mobile number')
      return false
    }
    if (!policyAccepted) {
      toast.error('Please accept the booking policy to proceed')
      return false
    }
    return true
  }

  const handlePayment = async () => {
    if (!validateForm()) return

    try {
      setPaymentLoading(true)

      // 1. Create booking in database (starts in PENDING_PAYMENT / PENDING until admin approves)
      const bookingResponse = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableId: bookingData.table.id,
          bookingDate: bookingData.date,
          startTime: bookingData.time,
          duration: bookingData.duration,
          durationHours,
          customerName: bookingData.name.trim(),
          phone: bookingData.phone.trim(),
          email: bookingData.email?.trim() || null,
          redeemRewardHours: redeemableGiftHours,
          notes: 'WhatsApp Pay - Pending Admin Approval',
        }),
      })

      const bookingResData = await bookingResponse.json()
      if (!bookingResponse.ok) {
        throw new Error(bookingResData.error || 'Failed to submit booking request')
      }

      const booking = bookingResData.booking
      const bookingId = booking.id
      const bookingRef = (booking.bookingRef || bookingId).slice(-8).toUpperCase()

      // If 100% covered by Loyalty Gift Reward (₹0 to pay), confirm immediately!
      if (
        bookingResData.isFreeRewardBooking ||
        Number(bookingResData.pricing?.totalAmount ?? totalAmount) === 0
      ) {
        toast.success('🎁 Free Loyalty Gift Reward Redeemed! Table booked for ₹0!')
        window.location.href = `/payment/success?bookingId=${bookingId}&amount=0&date=${bookingData.date}&time=${encodeURIComponent(
          bookingData.time
        )}&duration=${encodeURIComponent(
          bookingData.duration
        )}&table=${encodeURIComponent(
          bookingData.table?.name || bookingData.table?.tableNumber
        )}`
        return
      }

      // 2. Build pre-filled WhatsApp message for payment
      const rawNumber = String(
        settings.whatsappNumber || settings.phone || '919998640711'
      ).replace(/\D/g, '')
      const clubPhone = rawNumber.length === 10 ? `91${rawNumber}` : rawNumber

      const formattedDate = new Date(bookingData.date).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
      const slotRange = `${bookingData.time} – ${booking.endTime || ''}`
      const totalRupees = payableAmount.toFixed(0)

      const whatsappMsg =
        `🎱 *THE CARTEL CLUB - TABLE BOOKING REQUEST*\n` +
        `─────────────────────────────\n` +
        `📋 *Booking Ref:* #${bookingRef}\n` +
        `👤 *Customer Name:* ${bookingData.name.trim()}\n` +
        `📱 *Customer Phone:* ${bookingData.phone.trim()}\n` +
        `🎱 *Table:* ${bookingData.table.name} (${bookingData.table.type || 'Pool'})\n` +
        `📅 *Date:* ${formattedDate}\n` +
        `⏰ *Time Slot:* ${slotRange} (${bookingData.duration})\n` +
        `💰 *Amount Payable:* ₹${totalRupees}\n` +
        `─────────────────────────────\n` +
        `💬 *Payment Mode:* WhatsApp Pay / UPI (GPay / PhonePe / Paytm)\n\n` +
        `_Hello The Cartel Club! I have submitted this table booking request online. Please confirm your UPI / QR code so I can complete payment and have my reservation approved._`

      const waUrl = `https://wa.me/${clubPhone}?text=${encodeURIComponent(whatsappMsg)}`

      try {
        sessionStorage.setItem('pending_wa_url', waUrl)
      } catch {
        // Ignore storage errors in private mode
      }

      // Try opening WhatsApp immediately (desktop / permissive browsers)
      window.open(waUrl, '_blank', 'noopener,noreferrer')

      toast.success('Booking submitted! Redirecting to WhatsApp for payment...')
      setPaymentLoading(false)
      onClose?.()

      // Client-side navigation avoids slow full-page reload on mobile
      router.push(
        `/payment/success?bookingId=${bookingId}&amount=${totalRupees}&date=${bookingData.date}&time=${encodeURIComponent(
          bookingData.time
        )}&duration=${encodeURIComponent(
          bookingData.duration
        )}&table=${encodeURIComponent(
          bookingData.table?.name || bookingData.table?.tableNumber
        )}&pending=true`
      )
    } catch (error) {
      console.error('Booking error:', error)
      toast.error(error.message || 'Failed to process booking')
      setPaymentLoading(false)
    }
  }

  if (!isOpen || !mounted) return null

  const modalContent = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto"
        >
          <Card className="bg-[#080A0A] border border-white/10 shadow-2xl">
            <CardContent className="p-6">
              {/* Header */}
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-2xl font-bold font-space-grotesk text-[#F4F1E8]">
                    Book Your Table
                  </h2>
                  <p className="text-xs text-[#929B95] mt-0.5">
                    Instant online reservation • {settings.bookingHoldMins || 15}-minute payment hold
                  </p>
                </div>
                <button
                  onClick={onClose}
                  className="text-[#929B95] hover:text-[#F4F1E8] transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              {/* Auth Gate: Prompt Email/Password or Google Sign-In if not authenticated */}
              {authStatus === 'loading' ? (
                <div className="py-16 flex justify-center">
                  <Loader2 className="w-8 h-8 text-[#B6F36B] animate-spin" />
                </div>
              ) : !session?.user ? (
                <div className="py-6 px-4 max-w-md mx-auto space-y-5">
                  <div className="text-center space-y-2">
                    <div className="w-14 h-14 rounded-2xl bg-[#B6F36B]/15 border border-[#B6F36B]/30 flex items-center justify-center mx-auto">
                      <Sparkles className="w-7 h-7 text-[#B6F36B]" />
                    </div>
                    <h3 className="text-xl font-bold font-space-grotesk text-[#F4F1E8]">
                      Sign in to Reserve Your Table
                    </h3>
                    <p className="text-xs text-[#929B95]">
                      Sign in with your email &amp; password or Google to book tables and claim free loyalty hours.
                    </p>
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault()
                      setLoginLoading(true)
                      const res = await signIn('credentials', {
                        email: loginEmail.trim().toLowerCase(),
                        password: loginPassword,
                        redirect: false,
                      })
                      setLoginLoading(false)
                      if (res?.error) {
                        toast.error('Invalid email or password')
                      } else {
                        toast.success('Signed in successfully!')
                      }
                    }}
                    className="space-y-3 text-left bg-[#111615] p-4 rounded-xl border border-white/10"
                  >
                    <div>
                      <label className="text-xs text-[#929B95] block mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        className="w-full h-10 rounded-md border border-white/15 bg-[#080A0A] px-3 text-sm text-[#F4F1E8]"
                        placeholder="sheshan@gmail.com"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs text-[#929B95] block mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        className="w-full h-10 rounded-md border border-white/15 bg-[#080A0A] px-3 text-sm text-[#F4F1E8]"
                        placeholder="Sheshan@2004"
                        required
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#929B95] pt-0.5">
                      <span>
                        Demo: <strong className="text-[#F4F1E8]">sheshan@gmail.com</strong> /{' '}
                        <strong className="text-[#B6F36B]">Sheshan@2004</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLoginEmail('sheshan@gmail.com')
                          setLoginPassword('Sheshan@2004')
                        }}
                        className="text-[#B6F36B] font-semibold hover:underline"
                      >
                        Fill
                      </button>
                    </div>
                    <Button
                      type="submit"
                      disabled={loginLoading}
                      className="w-full bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-bold h-10"
                    >
                      {loginLoading ? 'Signing in...' : 'Sign In with Email'}
                    </Button>
                  </form>

                  <div className="text-center">
                    <Button
                      type="button"
                      onClick={() => signIn('google', { callbackUrl: '/book' })}
                      className="w-full bg-[#F4F1E8] text-[#080A0A] hover:bg-white font-semibold h-10 text-sm"
                    >
                      Continue with Google
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-6">
                    {/* Date & Time Section */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-sm font-medium text-[#929B95] mb-2">
                          <Calendar className="inline w-4 h-4 mr-2" />
                          Select Date *
                        </label>
                        <input
                          type="date"
                          value={bookingData.date}
                          onChange={(e) =>
                            setBookingData({ ...bookingData, date: e.target.value })
                          }
                          min={getTodayDate()}
                          max={getMaxDate()}
                          className="w-full h-10 rounded-md border border-input bg-[#080A0A] px-3 py-2 text-sm text-[#F4F1E8]"
                          required
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="block text-sm font-medium text-[#929B95]">
                            <Clock className="inline w-4 h-4 mr-2 text-[#B6F36B]" />
                            Time Slot *
                          </label>
                          {!bookingData.time && (
                            <span className="text-[11px] font-semibold text-amber-400">
                              * Time Selection Required
                            </span>
                          )}
                        </div>
                        <select
                          value={bookingData.time}
                          onChange={(e) =>
                            setBookingData({ ...bookingData, time: e.target.value })
                          }
                          className={`w-full h-10 rounded-md border bg-[#080A0A] px-3 py-2 text-sm text-[#F4F1E8] transition-colors ${
                            !bookingData.time
                              ? 'border-amber-400/60 ring-1 ring-amber-400/30'
                              : 'border-[#B6F36B]/60 ring-1 ring-[#B6F36B]/20'
                          }`}
                          required
                        >
                          <option value="">-- Choose Starting Time Slot (Required) --</option>
                          {timeSlots.map((slot) => {
                            const slotInfo = getSlotStatusInfo(slot)
                            return (
                              <option
                                key={slot}
                                value={slot}
                                disabled={slotInfo.isBooked}
                                className={slotInfo.isBooked ? 'text-red-400 bg-[#1a0808] font-medium' : ''}
                              >
                                {slot} {slotInfo.label ? `— ${slotInfo.label}` : ''}
                              </option>
                            )
                          })}
                        </select>
                      </div>
                    </div>

                    {/* Duration */}
                    <div>
                      <label className="block text-sm font-medium text-[#929B95] mb-2">
                        Duration *
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        {durations.map((duration) => {
                          const h = parseHours(duration)
                          const tierPrice = bookingData.table
                            ? getTablePackagePrice(bookingData.table, h)
                            : null
                          return (
                            <button
                              key={duration}
                              type="button"
                              onClick={() =>
                                setBookingData({ ...bookingData, duration })
                              }
                              className={`p-2.5 rounded-lg border text-sm font-medium transition-all flex flex-col items-center justify-center ${
                                bookingData.duration === duration
                                  ? 'border-[#B6F36B] bg-[#B6F36B]/20 text-[#B6F36B]'
                                  : 'border-white/10 bg-[#080A0A] text-[#929B95] hover:border-white/20'
                              }`}
                            >
                              <span>{duration}</span>
                              {tierPrice !== null && (
                                <span className="text-[11px] font-bold text-[#F4F1E8] mt-0.5">
                                  ₹{tierPrice}
                                </span>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Table Selection Helper when time slot not chosen yet */}
                    {!bookingData.time && (
                      <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/30 text-xs text-amber-300 flex items-center gap-2">
                        <Clock className="w-4 h-4 shrink-0 text-amber-400" />
                        <span>
                          Please choose your starting <strong>Time Slot</strong> above to view available tables for your session.
                        </span>
                      </div>
                    )}

                    {/* Table Selection */}
                    <div>
                      <label className="block text-sm font-medium text-[#929B95] mb-2">
                        Select Table *
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        {loading ? (
                          <div className="col-span-3 flex justify-center py-8">
                            <Loader2 className="w-6 h-6 text-[#B6F36B] animate-spin" />
                          </div>
                        ) : (
                          tables.map((table) => {
                            const pkgPrice = getTablePackagePrice(
                              table,
                              durationHours
                            )
                            return (
                              <Card
                                key={table.id}
                                className={`bg-[#080A0A] border-white/10 transition-all ${
                                  bookingData.table?.id === table.id
                                    ? 'border-[#B6F36B] ring-1 ring-[#B6F36B]'
                                    : ''
                                } ${
                                  !table.isAvailable
                                    ? 'border-red-500/30 bg-red-950/15 cursor-not-allowed opacity-80'
                                    : 'cursor-pointer hover:border-[#B6F36B]/50'
                                }`}
                                onClick={() => {
                                  if (!table.isAvailable) {
                                    if (table.conflict) {
                                      toast.error(
                                        `"${table.name}" is already booked on ${bookingData.date} from ${table.conflict.startTime} to ${table.conflict.endTime}. Please pick another time slot or table.`
                                      )
                                    } else {
                                      toast.error(`"${table.name}" is not available for this time slot.`)
                                    }
                                    return
                                  }
                                  setBookingData({ ...bookingData, table })
                                }}
                              >
                                <CardContent className="p-3.5">
                                  <div className="flex justify-between items-start mb-2">
                                    <div>
                                      <h3 className="font-semibold text-[#F4F1E8] text-sm">
                                        {table.name}
                                      </h3>
                                      <p className="text-xs text-[#929B95]">
                                        {table.type}
                                      </p>
                                      {table.isSlotBooked ? (
                                        <p className="text-xs text-red-400 mt-1 font-semibold flex items-center gap-1">
                                          <span>🔒 Booked: {table.conflict?.startTime} – {table.conflict?.endTime}</span>
                                        </p>
                                      ) : (
                                        <p className="text-xs text-[#B6F36B] mt-1 font-medium">
                                          ₹{pkgPrice} for {durationHours}h{' '}
                                          <span className="text-[10px] text-[#929B95]">
                                            (₹{Number(table.hourlyRate)}/hr)
                                          </span>
                                        </p>
                                      )}
                                      {!bookingData.time && table.bookedSlots && table.bookedSlots.length > 0 && (
                                        <p className="text-[11px] text-amber-300 mt-1">
                                          Booked slots: {table.bookedSlots.map(s => `${s.startTime}-${s.endTime}`).join(', ')}
                                        </p>
                                      )}
                                    </div>
                                    <Badge className={getStatusColor(table)}>
                                      {getStatusLabel(table)}
                                    </Badge>
                                  </div>
                                </CardContent>
                              </Card>
                            )
                          })
                        )}
                      </div>
                    </div>

                    {/* Customer Details */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-sm font-medium text-[#929B95] mb-2">
                          <User className="inline w-4 h-4 mr-2" />
                          Full Name *
                        </label>
                        <input
                          type="text"
                          value={bookingData.name}
                          onChange={(e) =>
                            setBookingData({ ...bookingData, name: e.target.value })
                          }
                          className="w-full h-10 rounded-md border border-input bg-[#080A0A] px-3 py-2 text-sm text-[#F4F1E8]"
                          placeholder="Enter your name"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-[#929B95] mb-2">
                          <Phone className="inline w-4 h-4 mr-2" />
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          value={bookingData.phone}
                          onChange={(e) => {
                            const value = e.target.value.replace(/\D/g, '')
                            setBookingData({ ...bookingData, phone: value })
                          }}
                          maxLength={10}
                          className="w-full h-10 rounded-md border border-input bg-[#080A0A] px-3 py-2 text-sm text-[#F4F1E8]"
                          placeholder="10-digit mobile number"
                          required
                        />
                      </div>
                    </div>

                    {/* ── UNIQUE LOYALTY GIFT REWARD VOUCHER / PROGRESS ── */}
                    {availableGiftHours > 0 ? (
                      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#B6F36B]/20 via-[#D6B36A]/15 to-[#111615] border-2 border-[#B6F36B] shadow-lg shadow-[#B6F36B]/10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-xl bg-[#B6F36B] text-[#080A0A] flex items-center justify-center font-bold shadow">
                              <Gift className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-extrabold text-[#B6F36B] tracking-wide">
                                  🎁 VIP LOYALTY GIFT REWARD UNLOCKED!
                                </span>
                                {loyaltyProfile?.giftVoucherCode && (
                                  <span className="px-2 py-0.5 rounded bg-[#080A0A] border border-[#B6F36B]/40 font-mono text-[10px] font-bold text-[#B6F36B]">
                                    {loyaltyProfile.giftVoucherCode}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#F4F1E8] mt-0.5">
                                You played{' '}
                                <strong>
                                  {loyaltyProfile?.totalPlayingHours || 0} hours
                                </strong>{' '}
                                &amp; hit our milestone limit! You have{' '}
                                <strong className="text-[#B6F36B]">
                                  {availableGiftHours} Free Hour(s)
                                </strong>{' '}
                                ready to claim.
                              </p>
                            </div>
                          </div>

                          {!isSlotInLoyaltyWindow ? (
                            <span className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              ⏰ Free hours valid only {loyaltyWin?.loyaltyStartTime}–{loyaltyWin?.loyaltyEndTime}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setClaimGiftReward(!claimGiftReward)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all ${
                                claimGiftReward
                                  ? 'bg-[#B6F36B] text-[#080A0A] shadow-md'
                                  : 'bg-[#080A0A] text-[#F4F1E8] border border-white/20 hover:border-[#B6F36B]'
                              }`}
                            >
                              {claimGiftReward
                                ? `✓ Gift Applied (-${
                                    redeemableGiftHours || availableGiftHours
                                  }h FREE)`
                                : '🎁 Click to Claim Free Hour'}
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      loyaltyProfile && (
                        <div className="p-3 rounded-xl bg-[#111615] border border-white/10 flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 text-[#929B95]">
                            <Trophy className="w-4 h-4 text-[#D6B36A]" />
                            <span>
                              Loyalty Progress:{' '}
                              <strong className="text-[#F4F1E8]">
                                {loyaltyProfile.totalPlayingHours}h /{' '}
                                {loyaltyProfile.nextMilestone?.hoursRequired ||
                                  5}
                                h
                              </strong>{' '}
                              played
                            </span>
                          </div>
                          <span className="text-[#B6F36B] font-medium">
                            Play{' '}
                            {loyaltyProfile.nextMilestone?.hoursRemaining || 5}h
                            more → Get +
                            {loyaltyProfile.nextMilestone?.bonusHours || 1}h
                            FREE Gift!
                          </span>
                        </div>
                      )
                    )}

                    {/* Price Summary & Policy Acceptance */}
                    {bookingData.table && (
                      <div className="p-4 rounded-xl bg-[#111615] border border-white/10 space-y-3">
                        <div className="flex justify-between text-sm">
                          <span className="text-[#929B95]">
                            {bookingData.table.name} × {durationHours} hr(s) @ ₹{selectedRate}/hr
                          </span>
                          <span
                            className={
                              redeemableGiftHours > 0
                                ? 'text-[#929B95] line-through'
                                : 'text-[#F4F1E8] font-medium'
                            }
                          >
                            ₹{baseTotalAmount.toFixed(0)}
                          </span>
                        </div>

                        {redeemableGiftHours > 0 && (
                          <div className="flex justify-between text-sm text-[#B6F36B] font-semibold">
                            <span>
                              🎁 Loyalty Gift Reward ({redeemableGiftHours} hr Free)
                            </span>
                            <span>-₹{giftDiscountAmount.toFixed(0)}</span>
                          </div>
                        )}

                        <div className="flex justify-between items-center pt-2 border-t border-white/10">
                          <span className="text-sm font-medium text-[#F4F1E8]">
                            {payableAmount === 0
                              ? 'Total Payable Now (100% Free Gift Reward)'
                              : settings.fullPaymentOnly
                              ? 'Total Payable Now'
                              : 'Advance Payable Now'}
                          </span>
                          <span className="text-xl font-bold text-[#B6F36B]">
                            ₹{payableAmount.toFixed(0)}
                            {payableAmount === 0 && ' (FREE)'}
                          </span>
                        </div>
                      </div>
                    )}

                    <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#929B95]">
                      <input
                        type="checkbox"
                        checked={policyAccepted}
                        onChange={(e) => setPolicyAccepted(e.target.checked)}
                        className="mt-0.5 rounded border-white/20 bg-[#080A0A] text-[#B6F36B]"
                      />
                      <span>
                        I agree to The Cartel Club booking policy. Selected slots are held pending WhatsApp payment verification and admin confirmation.
                      </span>
                    </label>
                  </div>

                  {/* Submit Button */}
                  <div className="mt-6">
                    <Button
                      onClick={handlePayment}
                      disabled={paymentLoading || !bookingData.table || !bookingData.time}
                      className="w-full bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 py-6 text-lg font-semibold disabled:opacity-50 shadow-lg shadow-[#B6F36B]/20"
                    >
                      {paymentLoading ? (
                        <>
                          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                          Redirecting to WhatsApp...
                        </>
                      ) : !bookingData.time ? (
                        'Select a Time Slot to Continue'
                      ) : bookingData.table ? (
                        payableAmount === 0 && redeemableGiftHours > 0 ? (
                          `🎁 Claim Free Gift & Book Table (₹0 to Pay)`
                        ) : (
                          `Confirm & Pay ₹${payableAmount.toFixed(0)}`
                        )
                      ) : (
                        'Select a Table to Continue'
                      )}
                    </Button>
                    <p className="text-[11px] text-center text-[#929B95] mt-2">
                      💬 Pressing Confirm &amp; Pay redirects you to WhatsApp to complete payment with The Cartel Club. Your booking will show as Pending until approved by admin.
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </AnimatePresence>
  )

  return createPortal(modalContent, document.body)
}
