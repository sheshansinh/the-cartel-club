"use client"

import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Trophy, Clock, CheckCircle2, Gift, Loader2, History } from 'lucide-react'

const REWARD_STATUS_STYLES = {
  EARNED: 'bg-[#B6F36B]/20 text-[#B6F36B] border-[#B6F36B]/30',
  REDEEMED: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  EXPIRED: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
  REVOKED: 'bg-red-500/20 text-red-400 border-red-500/30',
}

export default function CustomerRewardsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)

  useEffect(() => {
    async function loadRewards() {
      try {
        setLoading(true)
        const res = await fetch('/api/rewards')
        if (res.ok) {
          setData(await res.json())
        }
      } catch (err) {
        console.error('Error loading rewards:', err)
      } finally {
        setLoading(false)
      }
    }
    loadRewards()
  }, [])

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-7 h-7 text-[#B6F36B] animate-spin" />
      </div>
    )
  }

  const profile = data?.profile || {
    totalPlayingHours: 0,
    rewardBalance: 0,
  }
  const rules = data?.rules || []
  const ledger = data?.ledger || []
  const totalHours = Number(profile.totalPlayingHours || 0)
  const rewardBalance = Number(profile.rewardBalance || 0)

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-space-grotesk text-[#F4F1E8]">
            Loyalty &amp; Rewards
          </h1>
          <p className="text-xs sm:text-sm text-[#929B95] mt-0.5">
            Play more at The Cartel Club to unlock free bonus playing hours.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setIsHistoryOpen(true)}
          className="border-[#D6B36A]/40 text-[#D6B36A] hover:bg-[#D6B36A]/10 rounded-xl self-start sm:self-auto"
        >
          <History className="w-4 h-4 mr-1.5" />
          See Reward History ({ledger.length})
        </Button>
      </div>

      {/* Compact Summary Banner (2 Cards - no Membership Tier) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Card className="bg-[#111615] border-[#D6B36A]/30">
          <CardContent className="p-4 sm:p-5 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] sm:text-xs uppercase tracking-wider text-[#929B95]">
                Available Bonus Hours
              </p>
              <p className="text-2xl sm:text-3xl font-bold font-space-grotesk text-[#D6B36A] mt-1">
                {rewardBalance.toFixed(1)} hrs
              </p>
              <p className="text-[11px] text-[#929B95] mt-0.5">
                Usable on online bookings
              </p>
            </div>
            <div className="hidden sm:flex w-11 h-11 rounded-xl bg-[#D6B36A]/15 items-center justify-center">
              <Gift className="w-5 h-5 text-[#D6B36A]" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10">
          <CardContent className="p-4 sm:p-5 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] sm:text-xs uppercase tracking-wider text-[#929B95]">
                Cycle Playing Hours
              </p>
              <p className="text-2xl sm:text-3xl font-bold font-space-grotesk text-[#B6F36B] mt-1">
                {totalHours.toFixed(1)} hrs
              </p>
              <p className="text-[11px] text-[#929B95] mt-0.5">
                Tracked across completed sessions
              </p>
            </div>
            <div className="hidden sm:flex w-11 h-11 rounded-xl bg-[#B6F36B]/15 items-center justify-center">
              <Clock className="w-5 h-5 text-[#B6F36B]" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Milestone Progress Cards */}
      <Card className="bg-[#111615] border-white/10">
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold font-space-grotesk text-[#F4F1E8] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#D6B36A]" />
              Reward Milestones
            </h2>
            <button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              className="text-xs text-[#D6B36A] hover:underline"
            >
              See More →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {rules.map((rule) => {
              const unlocked = totalHours >= rule.hoursRequired
              const pct = Math.min(
                100,
                Math.round((totalHours / rule.hoursRequired) * 100)
              )
              return (
                <div
                  key={rule.id}
                  className={`p-4 rounded-xl border space-y-3 ${
                    unlocked
                      ? 'bg-[#B6F36B]/10 border-[#B6F36B]/40'
                      : 'bg-[#080A0A] border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-[#F4F1E8]">
                        {rule.name}
                      </h3>
                      <p className="text-xs text-[#929B95]">
                        Complete <strong>{rule.hoursRequired}h</strong> → Get{' '}
                        <strong className="text-[#B6F36B]">
                          +{rule.bonusHours} Free Hour(s)
                        </strong>
                      </p>
                    </div>
                    {unlocked ? (
                      <Badge className="bg-[#B6F36B] text-[#080A0A] text-[10px]">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Unlocked
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-white/20 text-[#929B95] text-[10px]">
                        {pct}%
                      </Badge>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#B6F36B] to-[#D6B36A] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-[#929B95]">
                      <span>{totalHours.toFixed(1)}h played</span>
                      <span>
                        {unlocked
                          ? 'Milestone achieved'
                          : `${(rule.hoursRequired - totalHours).toFixed(1)}h left`}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Reward History Popup */}
      <Dialog open={isHistoryOpen} onOpenChange={setIsHistoryOpen}>
        <DialogContent className="bg-[#111615] border-white/15 text-[#F4F1E8] max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-space-grotesk">
              <History className="w-5 h-5 text-[#D6B36A]" />
              Reward History
            </DialogTitle>
            <DialogDescription className="text-xs text-[#929B95]">
              All earned and redeemed bonus playing hours.
            </DialogDescription>
          </DialogHeader>

          {ledger.length === 0 ? (
            <p className="text-sm text-[#929B95] py-6 text-center">
              No reward transactions yet. Keep playing to unlock your first bonus hour!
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
                        : ' • No expiry'}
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
    </div>
  )
}
