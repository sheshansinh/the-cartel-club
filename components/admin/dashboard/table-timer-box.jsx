"use client"

import { useEffect, useState } from 'react'
import { AlertTriangle, Clock, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getCountdownTimer } from './dashboard-utils'

export function TableCardTimerBox({ session }) {
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!session || session.status === 'PAUSED') return
    const id = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(id)
  }, [session])

  const timer = getCountdownTimer(session, nowMs)

  return (
    <div className="p-3 rounded-lg bg-[#111615] border border-white/10 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-[#929B95] flex items-center gap-1.5">
          {timer.isExpired ? (
            <>
              <AlertTriangle className="w-4 h-4 text-red-400 animate-bounce shrink-0" />
              <strong className="text-red-300">Overtime:</strong>
            </>
          ) : timer.isCountUp ? (
            <>
              <Clock className="w-4 h-4 text-pink-400 shrink-0" />
              <span className="text-pink-300 font-semibold">
                {session.snookerGameMode === 'RD' ? 'RD Live:' : 'Extra Live:'}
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
            timer.isExpired
              ? 'text-red-400'
              : timer.isLowTime
              ? 'text-amber-400'
              : 'text-[#B6F36B]'
          }`}
        >
          {timer.isExpired ? (
            timer.overtimeFormatted
          ) : (
            <>
              {timer.formatted}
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
            {timer.startTimeLabel}
          </strong>
        </span>
        <span className="text-white/20">→</span>
        <span>
          End:{' '}
          <strong className="text-[#D6B36A] font-mono">
            {timer.endTimeLabel}
          </strong>
        </span>
      </div>

      {/* Depleting Countdown Progress Bar */}
      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className={`h-full transition-all duration-1000 ${
            timer.isExpired
              ? 'bg-red-500 w-full animate-pulse'
              : timer.isLowTime
              ? 'bg-amber-400'
              : 'bg-[#B6F36B]'
          }`}
          style={{
            width: `${timer.isExpired ? 100 : timer.progressPct}%`,
          }}
        />
      </div>
    </div>
  )
}

export function SessionModalTimerBox({ session, onPlaySiren }) {
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!session || session.status === 'PAUSED') return
    const id = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(id)
  }, [session])

  const modalTimer = getCountdownTimer(session, nowMs)

  return (
    <>
      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
        <span className="text-xs text-[#929B95]">
          {modalTimer.isCountUp
            ? `${session.snookerGameMode === 'RD' ? 'RD Live' : 'Extra Game'} • Elapsed:`
            : `Booked ${session.durationHours}h • ${modalTimer.isExpired ? 'Overtime:' : 'Left:'}`}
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
            onClick={onPlaySiren}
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
}
