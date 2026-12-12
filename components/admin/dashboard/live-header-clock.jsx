"use client"

import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'

export function LiveStatusPill() {
  const [nowMs, setNowMs] = useState(null)

  useEffect(() => {
    setNowMs(Date.now())
    const id = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  if (!nowMs) return null

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#B6F36B]/10 border border-[#B6F36B]/30 text-xs font-mono font-semibold text-[#B6F36B]">
      <span className="w-2 h-2 rounded-full bg-[#B6F36B] animate-pulse" />
      LIVE{' '}
      {new Date(nowMs).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      })}
    </span>
  )
}

export function LiveHeaderClock() {
  const [nowMs, setNowMs] = useState(null)

  useEffect(() => {
    setNowMs(Date.now())
    const id = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  if (!nowMs) return null

  return (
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
  )
}
