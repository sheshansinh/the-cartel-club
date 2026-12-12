export function formatClockTime(dateObj) {
  if (!dateObj || Number.isNaN(dateObj.getTime())) return '--:--'
  return dateObj.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export function getCountdownTimer(sess, nowMs) {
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
    isLowTime: !isExpired && remainingSec > 0 && remainingSec <= 300,
    progressPct,
    startTimeLabel: formatClockTime(new Date(startMs)),
    endTimeLabel: formatClockTime(new Date(endMs)),
  }
}
