"use client"

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  Calendar,
  Clock,
  Trophy,
  PlusCircle,
  ArrowRight,
  Phone,
  Loader2,
  CheckCircle2,
  Home,
  Gift,
  History,
} from 'lucide-react'
import BookingModal from '@/components/booking-modal'

const STATUS_STYLES = {
  PENDING_PAYMENT: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
  CONFIRMED: 'bg-[#B6F36B]/20 text-[#B6F36B] border-[#B6F36B]/30',
  CHECKED_IN: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  IN_PROGRESS: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  COMPLETED: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  CANCELLED: 'bg-red-500/20 text-red-400 border-red-500/30',
  EXPIRED: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
  NO_SHOW: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
}

const REWARD_STATUS_STYLES = {
  EARNED: 'bg-[#B6F36B]/20 text-[#B6F36B] border-[#B6F36B]/30',
  REDEEMED: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  EXPIRED: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
  REVOKED: 'bg-red-500/20 text-red-400 border-red-500/30',
}

export default function CustomerDashboardPage() {
  const [loading, setLoading] = useState(true)
  const [profileData, setProfileData] = useState(null)
  const [bookings, setBookings] = useState([])
  const [rewardsData, setRewardsData] = useState(null)
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false)
  const [isRewardHistoryOpen, setIsRewardHistoryOpen] = useState(false)

  const loadDashboard = async () => {
    try {
      setLoading(true)
      const [profRes, bookRes, rewRes] = await Promise.all([
        fetch('/api/profile'),
        fetch('/api/bookings?limit=5'),
        fetch('/api/rewards'),
      ])

      if (profRes.ok) {
        setProfileData(await profRes.json())
      }
      if (bookRes.ok) {
        const bData = await bookRes.json()
        setBookings(bData.bookings || [])
      }
      if (rewRes.ok) {
        setRewardsData(await rewRes.json())
      }
    } catch (err) {
      console.error('Error loading customer dashboard:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-7 h-7 text-[#B6F36B] animate-spin" />
      </div>
    )
  }

  const user = profileData?.user
  const profile = profileData?.profile
  const stats = profileData?.stats || {}
  const cycleHours = Number(
    rewardsData?.profile?.totalPlayingHours ?? profile?.totalPlayingHours ?? 0
  )
  const rewardBalance = Number(
    rewardsData?.profile?.rewardBalance ?? profile?.rewardBalance ?? 0
  )
  const ledger = rewardsData?.ledger || []

  const upcomingBookings = bookings.filter((b) =>
    ['PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS'].includes(
      b.status
    )
  )
  const nextBooking = upcomingBookings[0] || null

  const rules = rewardsData?.rules?.length
    ? rewardsData.rules
    : [
        { name: '5-Hour Milestone', hoursRequired: 5, bonusHours: 1 },
        { name: '31-Hour Milestone', hoursRequired: 31, bonusHours: 5 },
      ]
  const nextRule =
    rules.find((r) => cycleHours < Number(r.hoursRequired)) ||
    rules[rules.length - 1]
  const targetHours = Number(nextRule?.hoursRequired || 5)
  const progressPct =
    rewardBalance > 0
      ? 100
      : Math.min(100, Math.round((cycleHours / Math.max(1, targetHours)) * 100))

  return (
    <div className="space-y-4">
      {/* Compact Welcome Header */}
      <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#111615]">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {user?.image ? (
              <img
                src={user.image}
                alt={user.name || 'Member'}
                className="w-12 h-12 shrink-0 rounded-xl border border-[#B6F36B]/50 object-cover"
              />
            ) : (
              <div className="w-12 h-12 shrink-0 rounded-xl bg-[#B6F36B] text-[#080A0A] flex items-center justify-center text-lg font-extrabold font-space-grotesk">
                {(user?.name || 'M')[0].toUpperCase()}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold font-space-grotesk text-[#F4F1E8] truncate">
                  Welcome, {user?.name?.split(' ')[0] || 'Player'}
                </h1>
                {rewardBalance > 0 && (
                  <Badge className="bg-[#B6F36B] text-[#080A0A] text-[10px] font-bold">
                    🎁 {rewardBalance}h Free Reward
                  </Badge>
                )}
              </div>
              <p className="text-xs text-[#929B95] truncate">
                {user?.email || 'No email'}
                {profile?.phone ? ` • +91 ${profile.phone}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link href="/">
              <Button
                size="sm"
                variant="outline"
                className="border-white/15 bg-black/40 text-[#F4F1E8] hover:bg-white/10 rounded-xl h-9 text-xs"
              >
                <Home className="w-3.5 h-3.5 mr-1.5 text-[#B6F36B]" />
                Home
              </Button>
            </Link>
            <Button
              size="sm"
              onClick={() => setIsBookingModalOpen(true)}
              className="bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-bold rounded-xl h-9 text-xs"
            >
              <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
              Book Table
            </Button>
          </div>
        </div>
      </div>

      {/* Missing Phone Prompt */}
      {!profile?.phone && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#D6B36A]/10 border border-[#D6B36A]/30">
          <div className="flex items-center gap-2.5">
            <Phone className="w-4 h-4 text-[#D6B36A] shrink-0" />
            <p className="text-xs sm:text-sm text-[#F4F1E8]">
              Add your phone number in Profile so it auto-fills during booking.
            </p>
          </div>
          <Link href="/profile">
            <Button
              size="sm"
              variant="outline"
              className="border-[#D6B36A]/40 text-[#D6B36A] hover:bg-[#D6B36A]/10 rounded-lg h-8 text-xs shrink-0"
            >
              Add Phone
            </Button>
          </Link>
        </div>
      )}

      {/* Compact 3-Column Stats */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <Card className="bg-[#111615] border-white/10 rounded-xl">
          <CardContent className="p-3 sm:p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] sm:text-xs uppercase tracking-wider text-[#929B95]">
                Active Bookings
              </p>
              <p className="text-xl sm:text-2xl font-bold font-space-grotesk text-[#F4F1E8] mt-0.5">
                {stats.upcomingBookings ?? upcomingBookings.length}
              </p>
            </div>
            <div className="hidden sm:flex w-9 h-9 rounded-lg bg-[#B6F36B]/15 items-center justify-center">
              <Calendar className="w-4 h-4 text-[#B6F36B]" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10 rounded-xl">
          <CardContent className="p-3 sm:p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] sm:text-xs uppercase tracking-wider text-[#929B95]">
                Cycle Hours
              </p>
              <p className="text-xl sm:text-2xl font-bold font-space-grotesk text-[#F4F1E8] mt-0.5">
                {cycleHours.toFixed(1)}h
              </p>
            </div>
            <div className="hidden sm:flex w-9 h-9 rounded-lg bg-blue-500/15 items-center justify-center">
              <Clock className="w-4 h-4 text-blue-400" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10 rounded-xl">
          <CardContent className="p-3 sm:p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] sm:text-xs uppercase tracking-wider text-[#929B95]">
                Free Hours
              </p>
              <p className="text-xl sm:text-2xl font-bold font-space-grotesk text-[#D6B36A] mt-0.5">
                {rewardBalance.toFixed(1)}h
              </p>
            </div>
            <div className="hidden sm:flex w-9 h-9 rounded-lg bg-[#D6B36A]/15 items-center justify-center">
              <Trophy className="w-4 h-4 text-[#D6B36A]" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Next Reservation & Loyalty Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Next Upcoming Booking */}
        <Card className="bg-[#111615] border-white/10 rounded-xl">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold font-space-grotesk text-[#F4F1E8]">
                Next Reservation
              </h2>
              <Link
                href="/bookings"
                className="text-xs text-[#B6F36B] hover:underline flex items-center gap-1"
              >
                All Bookings <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {nextBooking ? (
              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-[#B6F36B]/25 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono text-[#929B95]">
                      #{nextBooking.bookingRef.slice(-8).toUpperCase()}
                    </p>
                    <h3 className="text-sm sm:text-base font-bold text-[#F4F1E8]">
                      {nextBooking.table?.name || 'Table'} ({nextBooking.table?.type})
                    </h3>
                  </div>
                  <Badge className={`text-[10px] ${
                    nextBooking.status === 'PENDING_PAYMENT'
                      ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                      : STATUS_STYLES[nextBooking.status] || ''
                  }`}>
                    {nextBooking.status === 'PENDING_PAYMENT'
                      ? 'Pending Approval'
                      : nextBooking.status.replace(/_/g, ' ')}
                  </Badge>
                </div>

                {nextBooking.status === 'PENDING_PAYMENT' && (
                  <div className="p-2.5 rounded-lg bg-amber-400/10 border border-amber-400/30 text-[11px] text-amber-200 flex items-center justify-between gap-2">
                    <span>WhatsApp payment pending approval</span>
                    <a
                      href={`https://wa.me/919998640711?text=${encodeURIComponent(
                        `Hello The Cartel Club! Regarding my booking #${nextBooking.bookingRef?.slice(-8)?.toUpperCase()} for ${nextBooking.table?.name}:`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded bg-emerald-500 text-black font-semibold text-[11px] shrink-0 hover:bg-emerald-400"
                    >
                      WhatsApp
                    </a>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-white/10">
                  <div>
                    <p className="text-[10px] text-[#929B95]">Date</p>
                    <p className="font-medium text-[#F4F1E8]">
                      {new Date(nextBooking.bookingDate).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#929B95]">Time</p>
                    <p className="font-medium text-[#F4F1E8]">
                      {nextBooking.startTime}–{nextBooking.endTime}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-[#929B95]">Total</p>
                    <p className="font-semibold text-[#B6F36B]">
                      ₹{Number(nextBooking.totalAmount).toFixed(0)}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-xl bg-[#080A0A] border border-white/5 text-center space-y-2.5">
                <p className="text-xs text-[#929B95]">
                  No upcoming table reservations right now.
                </p>
                <Button
                  size="sm"
                  onClick={() => setIsBookingModalOpen(true)}
                  className="bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-bold rounded-lg h-8 text-xs"
                >
                  Reserve a Table
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Compact Rewards Progress + See More Popup Trigger */}
        <Card className="bg-[#111615] border-white/10 rounded-xl">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold font-space-grotesk text-[#F4F1E8]">
                Rewards Progress
              </h2>
              <button
                type="button"
                onClick={() => setIsRewardHistoryOpen(true)}
                className="text-xs text-[#D6B36A] hover:underline flex items-center gap-1 font-medium"
              >
                <History className="w-3.5 h-3.5" />
                See More
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-3">
              {rewardBalance > 0 && (
                <div className="p-2.5 rounded-lg bg-[#B6F36B]/15 border border-[#B6F36B]/40 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-[#F4F1E8]">
                    <Gift className="w-3.5 h-3.5 text-[#B6F36B] shrink-0" />
                    <span>
                      <strong className="text-[#B6F36B]">{rewardBalance} Free Hour(s)</strong> ready!
                    </span>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => setIsBookingModalOpen(true)}
                    className="h-7 px-2.5 text-[11px] bg-[#B6F36B] text-[#080A0A] font-bold"
                  >
                    Claim
                  </Button>
                </div>
              )}

              <div className="flex items-center justify-between text-xs">
                <span className="text-[#929B95]">
                  Goal: <strong className="text-[#F4F1E8]">{nextRule?.name}</strong>
                </span>
                <span className="text-[#B6F36B] font-semibold">
                  {cycleHours.toFixed(1)} / {targetHours} hrs
                </span>
              </div>

              <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#B6F36B] to-[#D6B36A] transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                {rules.map((rule) => {
                  const unlocked =
                    rewardBalance > 0 || cycleHours >= Number(rule.hoursRequired)
                  return (
                    <div
                      key={rule.id || rule.name}
                      className={`p-2.5 rounded-lg border flex items-center justify-between ${
                        unlocked
                          ? 'bg-[#B6F36B]/10 border-[#B6F36B]/30'
                          : 'bg-[#111615] border-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#F4F1E8] truncate">
                          {rule.name}
                        </p>
                        <p className="text-[10px] text-[#929B95]">
                          {rule.hoursRequired}h → +{rule.bonusHours}h free
                        </p>
                      </div>
                      {unlocked ? (
                        <CheckCircle2 className="w-4 h-4 text-[#B6F36B] shrink-0" />
                      ) : (
                        <span className="text-[10px] text-[#929B95] shrink-0">
                          {Math.max(0, Number(rule.hoursRequired) - cycleHours).toFixed(1)}h
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Compact Recent Bookings & Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-[#111615] border-white/10 rounded-xl">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold font-space-grotesk text-[#F4F1E8]">
                Recent Bookings
              </h2>
              <Link
                href="/bookings"
                className="text-xs text-[#B6F36B] hover:underline flex items-center gap-1"
              >
                View All <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {bookings.length === 0 ? (
              <p className="text-xs text-[#929B95] py-4 text-center">
                No bookings recorded yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {bookings.map((b) => (
                  <Link
                    key={b.id}
                    href={`/bookings/${b.id}`}
                    className="p-2.5 rounded-lg bg-[#080A0A] border border-white/10 hover:border-[#B6F36B]/40 flex items-center justify-between text-xs transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#F4F1E8] truncate">
                        {b.table?.name} •{' '}
                        <span className="font-mono text-[10px] text-[#929B95]">
                          #{b.bookingRef.slice(-6).toUpperCase()}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#929B95]">
                        {new Date(b.bookingDate).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}{' '}
                        • {b.startTime}–{b.endTime}
                      </p>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <p className="font-bold text-[#B6F36B]">
                        ₹{Number(b.totalAmount).toFixed(0)}
                      </p>
                      <Badge className={`text-[9px] px-1.5 py-0 ${STATUS_STYLES[b.status] || ''}`}>
                        {b.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10 rounded-xl">
          <CardContent className="p-4 sm:p-5">
            <h2 className="text-base font-bold font-space-grotesk text-[#F4F1E8] mb-3">
              Walk-In &amp; Counter Activity ({(profileData?.recentSessions?.length || 0) + (profileData?.recentPurchases?.length || 0)})
            </h2>
            {(!profileData?.recentSessions?.length && !profileData?.recentPurchases?.length) ? (
              <p className="text-xs text-[#929B95] py-4 text-center">
                No walk-in sessions or counter items linked yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {(profileData?.recentSessions || []).map((s) => (
                  <div
                    key={s.id}
                    className="p-2.5 rounded-lg bg-[#080A0A] border border-white/10 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#F4F1E8] truncate">
                        {s.tableName}{' '}
                        <span className="ml-1 px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-mono text-[#B6F36B]">
                          {s.sessionType === 'WALK_IN' ? 'WALK-IN' : s.sessionType}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#929B95]">
                        {new Date(s.startTime).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}{' '}
                        • {s.actualDuration}h played
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <div className="font-bold text-[#B6F36B]">₹{s.finalAmount}</div>
                      <div className="text-[9px] text-[#929B95] font-mono">{s.paymentStatus}</div>
                    </div>
                  </div>
                ))}
                {(profileData?.recentPurchases || []).map((p) => (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-lg bg-[#080A0A] border border-white/10 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#F4F1E8] truncate">
                        {p.items.map((it) => `${it.quantity}x ${it.name}`).join(', ') || p.saleRef}
                      </div>
                      <div className="text-[11px] text-[#929B95]">
                        {new Date(p.saleDate).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}{' '}
                        • {p.paymentMethod}
                      </div>
                    </div>
                    <div className="font-bold text-[#D6B36A] shrink-0 ml-2">₹{p.totalAmount}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Reward History Popup */}
      <Dialog open={isRewardHistoryOpen} onOpenChange={setIsRewardHistoryOpen}>
        <DialogContent className="bg-[#111615] border-white/15 text-[#F4F1E8] max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-space-grotesk">
              <History className="w-5 h-5 text-[#D6B36A]" />
              Reward History
            </DialogTitle>
            <DialogDescription className="text-xs text-[#929B95]">
              Your earned and redeemed bonus playing hours.
            </DialogDescription>
          </DialogHeader>

          {ledger.length === 0 ? (
            <p className="text-sm text-[#929B95] py-6 text-center">
              No reward transactions yet. Keep playing to unlock your first free hour!
            </p>
          ) : (
            <div className="space-y-2.5 mt-2">
              {ledger.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-[#080A0A] border border-white/10 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#F4F1E8] truncate">
                      {item.reason || 'Loyalty Milestone Bonus'}
                    </p>
                    <p className="text-[11px] text-[#929B95] mt-0.5">
                      {new Date(item.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                      {item.validUntil
                        ? ` • Valid till ${new Date(item.validUntil).toLocaleDateString('en-IN')}`
                        : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-[#B6F36B]">
                      {item.hoursEarned > 0 ? `+${item.hoursEarned}h` : ''}
                      {item.hoursRedeemed > 0 ? `-${item.hoursRedeemed}h` : ''}
                    </p>
                    <Badge className={`text-[9px] mt-0.5 ${REWARD_STATUS_STYLES[item.status] || ''}`}>
                      {item.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => {
          setIsBookingModalOpen(false)
          loadDashboard()
        }}
      />
    </div>
  )
}
