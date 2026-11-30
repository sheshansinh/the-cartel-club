"use client"

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { CheckCircle, Calendar, Clock, Printer, LayoutDashboard, Home, MessageSquare, PhoneCall } from 'lucide-react'
import Link from 'next/link'

export default function PaymentSuccess() {
  const searchParams = useSearchParams()
  const [bookingDetails, setBookingDetails] = useState(null)
  const [loading, setLoading] = useState(true)
  const [waUrl, setWaUrl] = useState('')

  const isPendingParam = searchParams.get('pending') === 'true'

  useEffect(() => {
    try {
      const storedWa = sessionStorage.getItem('pending_wa_url')
      if (storedWa) setWaUrl(storedWa)
    } catch {
      // Ignore storage errors
    }

    const bookingId = searchParams.get('bookingId')
    const fallbackData = {
      bookingId,
      bookingRef: bookingId ? bookingId.slice(-8).toUpperCase() : '',
      amount: searchParams.get('amount'),
      date: searchParams.get('date'),
      time: searchParams.get('time'),
      duration: searchParams.get('duration'),
      table: searchParams.get('table'),
    }

    if (bookingId) {
      setBookingDetails(fallbackData)
      setLoading(false)
    }

    async function loadBooking() {
      if (!bookingId) {
        setBookingDetails(fallbackData)
        setLoading(false)
        return
      }
      try {
        const res = await fetch(`/api/bookings/${bookingId}`)
        if (res.ok) {
          const { booking } = await res.json()
          setBookingDetails({
            bookingId: booking.id,
            bookingRef: booking.bookingRef.slice(-8).toUpperCase(),
            status: booking.status,
            amount: Number(booking.totalAmount).toFixed(0),
            date: new Date(booking.bookingDate).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            }),
            time: `${booking.startTime} – ${booking.endTime}`,
            duration: `${Number(booking.durationHours)} Hour(s)`,
            table: `${booking.table?.name || 'Table'} (#${booking.table?.tableNumber || ''})`,
          })
        } else {
          setBookingDetails(fallbackData)
        }
      } catch {
        setBookingDetails(fallbackData)
      } finally {
        setLoading(false)
      }
    }

    loadBooking()
  }, [searchParams])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080A0A] flex items-center justify-center">
        <div className="text-[#B6F36B]">Loading confirmation...</div>
      </div>
    )
  }

  const isPending = isPendingParam || bookingDetails?.status === 'PENDING_PAYMENT'

  return (
    <div className="min-h-screen bg-[#080A0A] flex items-center justify-center py-20 px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-2xl"
      >
        <Card className={`bg-[#111615] border shadow-2xl ${
          isPending ? 'border-amber-400/40' : 'border-[#B6F36B]/30'
        }`}>
          <CardContent className="p-8">
            {/* Status Icon */}
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
              className="flex justify-center mb-6"
            >
              {isPending ? (
                <div className="w-20 h-20 rounded-full bg-amber-400/20 border border-amber-400/30 flex items-center justify-center">
                  <Clock className="w-10 h-10 text-amber-400" />
                </div>
              ) : (
                <div className="w-20 h-20 rounded-full bg-[#B6F36B]/20 border border-[#B6F36B]/30 flex items-center justify-center">
                  <CheckCircle className="w-10 h-10 text-[#B6F36B]" />
                </div>
              )}
            </motion.div>

            {/* Title & Status Message */}
            <div className="text-center mb-8">
              <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-2.5 ${
                isPending
                  ? 'bg-amber-400/15 text-amber-400 border border-amber-400/30'
                  : 'bg-[#B6F36B]/15 text-[#B6F36B] border border-[#B6F36B]/30'
              }`}>
                {isPending ? '⏳ Status: Pending Admin Approval' : '✓ Status: Confirmed'}
              </span>
              <h1 className="text-3xl font-bold font-space-grotesk text-[#F4F1E8] mb-2">
                {isPending ? 'Booking Request Submitted!' : 'Booking Confirmed!'}
              </h1>
              <p className="text-sm text-[#929B95] max-w-md mx-auto">
                {isPending
                  ? 'Your reservation request was sent to The Cartel Club via WhatsApp. Please complete payment or send your payment confirmation on WhatsApp. Your table will be confirmed upon admin verification.'
                  : 'Your payment was verified and your table is officially reserved.'}
              </p>
            </div>

            {/* Booking Details */}
            <div className="bg-[#080A0A] rounded-xl p-5 mb-6 space-y-3.5 border border-white/5">
              <div className="flex justify-between items-center pb-3 border-b border-white/10">
                <span className="text-xs text-[#929B95]">Booking Reference</span>
                <span className="text-sm text-[#F4F1E8] font-mono font-bold">
                  #{bookingDetails?.bookingRef || bookingDetails?.bookingId}
                </span>
              </div>

              <div className="flex justify-between items-center text-sm">
                <span className="text-[#929B95] flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#B6F36B]" />
                  Date
                </span>
                <span className="text-[#F4F1E8] font-medium">{bookingDetails?.date}</span>
              </div>

              <div className="flex justify-between items-center text-sm">
                <span className="text-[#929B95] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#B6F36B]" />
                  Time Slot
                </span>
                <span className="text-[#F4F1E8] font-medium">{bookingDetails?.time}</span>
              </div>

              <div className="flex justify-between items-center text-sm">
                <span className="text-[#929B95]">Duration</span>
                <span className="text-[#F4F1E8]">{bookingDetails?.duration}</span>
              </div>

              <div className="flex justify-between items-center text-sm">
                <span className="text-[#929B95]">Table</span>
                <span className="text-[#F4F1E8] font-semibold">{bookingDetails?.table}</span>
              </div>

              <div className="flex justify-between items-center pt-3 border-t border-white/10">
                <span className="text-sm font-medium text-[#929B95]">
                  {isPending ? 'Amount to Pay' : 'Amount Paid'}
                </span>
                <span className={`font-bold text-xl ${isPending ? 'text-amber-400' : 'text-[#B6F36B]'}`}>
                  ₹{bookingDetails?.amount}
                </span>
              </div>
            </div>

            {/* Notice */}
            <div className={`rounded-xl p-4 mb-6 border text-xs ${
              isPending
                ? 'bg-amber-400/10 border-amber-400/30 text-amber-200'
                : 'bg-[#D6B36A]/10 border-[#D6B36A]/30 text-[#929B95]'
            }`}>
              {isPending ? (
                <p>
                  <strong className="text-amber-300">Next Step:</strong> Complete payment via WhatsApp Pay / UPI. When the admin verifies and approves your booking, your table slot is officially locked.
                </p>
              ) : (
                <p>
                  <strong className="text-[#D6B36A]">Important:</strong> Please arrive 10 minutes before your reserved time slot.
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-3">
              {isPending && (
                <a
                  href={
                    waUrl ||
                    `https://wa.me/919998640711?text=${encodeURIComponent(
                      `Hello The Cartel Club! I submitted booking #${bookingDetails?.bookingRef || bookingDetails?.bookingId || ''} for ${bookingDetails?.table || 'Table'} on ${bookingDetails?.date || ''} (${bookingDetails?.time || ''}) for ₹${bookingDetails?.amount || '0'}. Please confirm payment and approve my booking.`
                    )}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full"
                >
                  <Button className="w-full bg-[#25D366] text-black hover:bg-[#20ba5a] font-bold h-12 text-base shadow-lg">
                    <MessageSquare className="w-5 h-5 mr-2" />
                    Open WhatsApp to Pay (₹{bookingDetails?.amount})
                  </Button>
                </a>
              )}
              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  href={
                    bookingDetails?.bookingId
                      ? `/bookings/${bookingDetails.bookingId}`
                      : '/bookings'
                  }
                  className="flex-1"
                >
                  <Button className="w-full bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-semibold h-11">
                    <LayoutDashboard className="w-4 h-4 mr-2" />
                    View in My Bookings
                  </Button>
                </Link>
                <Link href="/dashboard" className="flex-1">
                  <Button
                    variant="outline"
                    className="w-full border-white/20 text-[#F4F1E8] hover:bg-white/10 h-11"
                  >
                    <Home className="w-4 h-4 mr-2" />
                    Customer Dashboard
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
