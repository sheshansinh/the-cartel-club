"use client"

import { useState, useEffect, useCallback, useMemo } from 'react'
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
  Clock,
  Calendar,
  DollarSign,
  TrendingUp,
  RefreshCw,
  Search,
  Filter,
  Play,
  Square,
  AlertTriangle,
  CheckCircle2,
  Timer,
  User,
  FileText,
  CreditCard,
  Banknote,
  Flame,
  History,
  Pencil,
  Trash2,
  Save,
  X,
  Calculator,
} from 'lucide-react'
import { toast } from 'sonner'

function toDatetimeLocal(dateInput) {
  if (!dateInput) return ''
  const d = new Date(dateInput)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  const yyyy = d.getFullYear()
  const MM = pad(d.getMonth() + 1)
  const dd = pad(d.getDate())
  const hh = pad(d.getHours())
  const mm = pad(d.getMinutes())
  return `${yyyy}-${MM}-${dd}T${hh}:${mm}`
}

function formatDateTime(dateInput) {
  if (!dateInput) return '—'
  const d = new Date(dateInput)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })
}

function formatDuration(hoursDecimal, startIso, endIso) {
  let ms = 0
  if (hoursDecimal !== null && hoursDecimal !== undefined && !Number.isNaN(Number(hoursDecimal))) {
    ms = Number(hoursDecimal) * 3600 * 1000
  } else if (startIso) {
    const s = new Date(startIso).getTime()
    const e = endIso ? new Date(endIso).getTime() : Date.now()
    ms = Math.max(0, e - s)
  }

  const totalSec = Math.floor(ms / 1000)
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60

  const parts = []
  if (days > 0) parts.push(`${days}d`)
  if (hours > 0 || days > 0) parts.push(`${hours}h`)
  parts.push(`${minutes}m`)
  if (days === 0 && hours === 0) parts.push(`${seconds}s`)

  return {
    label: parts.join(' '),
    rawHours: Number((totalSec / 3600).toFixed(2)),
    isMarathon: totalSec >= 24 * 3600, // shifts longer than 24h
  }
}

export default function AdminDayLogs() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({
    isOpen: false,
    activeShift: null,
    lastShift: null,
    shifts: [],
    stats: {},
  })
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL') // 'ALL' | 'OPEN' | 'CLOSED'
  const [selectedShift, setSelectedShift] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)

  // End day dialog inside this page
  const [endDialogOpen, setEndDialogOpen] = useState(false)
  const [closingNotes, setClosingNotes] = useState('')

  // Edit shift modal state
  const [editingShift, setEditingShift] = useState(null)
  const [editForm, setEditForm] = useState({
    id: '',
    shiftRef: '',
    date: '',
    isOpen: false,
    startedAt: '',
    endedAt: '',
    durationHours: '',
    startedBy: '',
    endedBy: '',
    totalRevenue: '',
    cashRevenue: '',
    onlineRevenue: '',
    closingCash: '',
    notes: '',
  })
  const [editSaving, setEditSaving] = useState(false)

  // Delete shift modal state
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [shiftToDelete, setShiftToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const openEditDialog = (shift) => {
    if (!shift) return
    setEditingShift(shift)
    setEditForm({
      id: shift.id,
      shiftRef: shift.shiftRef || '',
      date: shift.date || (shift.startedAt ? shift.startedAt.slice(0, 10) : ''),
      isOpen: Boolean(shift.isOpen),
      startedAt: toDatetimeLocal(shift.startedAt),
      endedAt: toDatetimeLocal(shift.endedAt),
      durationHours:
        shift.durationHours !== null && shift.durationHours !== undefined
          ? String(shift.durationHours)
          : '',
      startedBy: shift.startedBy || '',
      endedBy: shift.endedBy || '',
      totalRevenue:
        shift.totalRevenue !== null && shift.totalRevenue !== undefined
          ? String(shift.totalRevenue)
          : '0',
      cashRevenue:
        shift.cashRevenue !== null && shift.cashRevenue !== undefined
          ? String(shift.cashRevenue)
          : '0',
      onlineRevenue:
        shift.onlineRevenue !== null && shift.onlineRevenue !== undefined
          ? String(shift.onlineRevenue)
          : '0',
      closingCash:
        shift.closingCash !== null && shift.closingCash !== undefined
          ? String(shift.closingCash)
          : '',
      notes: shift.notes || '',
    })
  }

  const handleSaveEdit = async (e) => {
    if (e) e.preventDefault()
    if (!editForm.id) return

    try {
      setEditSaving(true)
      const payload = {
        id: editForm.id,
        shiftRef: editForm.shiftRef,
        date: editForm.date,
        isOpen: editForm.isOpen,
        startedAt: editForm.startedAt ? new Date(editForm.startedAt).toISOString() : undefined,
        endedAt: editForm.isOpen
          ? null
          : editForm.endedAt
          ? new Date(editForm.endedAt).toISOString()
          : null,
        durationHours: editForm.durationHours !== '' ? Number(editForm.durationHours) : undefined,
        startedBy: editForm.startedBy,
        endedBy: editForm.isOpen ? null : editForm.endedBy,
        totalRevenue: editForm.totalRevenue !== '' ? Number(editForm.totalRevenue) : 0,
        cashRevenue: editForm.cashRevenue !== '' ? Number(editForm.cashRevenue) : 0,
        onlineRevenue: editForm.onlineRevenue !== '' ? Number(editForm.onlineRevenue) : 0,
        closingCash: editForm.closingCash !== '' ? Number(editForm.closingCash) : null,
        notes: editForm.notes,
      }

      const res = await fetch('/api/admin/day-status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const result = await res.json()
      if (!res.ok) throw new Error(result.error || 'Failed to update shift')

      toast.success('Shift record updated successfully!')
      setEditingShift(null)
      if (selectedShift?.id === editForm.id) {
        setSelectedShift(result.shift)
      }
      await fetchDayLogs(true)
    } catch (err) {
      toast.error(err.message || 'Failed to update shift')
    } finally {
      setEditSaving(false)
    }
  }

  const autoCalculateDuration = () => {
    if (!editForm.startedAt) {
      toast.error('Start time is required to calculate duration')
      return
    }
    const s = new Date(editForm.startedAt).getTime()
    const e = editForm.endedAt ? new Date(editForm.endedAt).getTime() : Date.now()
    if (e < s) {
      toast.error('End time cannot be earlier than start time')
      return
    }
    const hours = ((e - s) / (1000 * 3600)).toFixed(2)
    setEditForm((prev) => ({ ...prev, durationHours: hours }))
    toast.success(`Calculated duration: ${hours} hours`)
  }

  const autoSumRevenue = () => {
    const cash = Number(editForm.cashRevenue || 0)
    const online = Number(editForm.onlineRevenue || 0)
    const total = (cash + online).toFixed(2)
    setEditForm((prev) => ({ ...prev, totalRevenue: total }))
    toast.success(`Total revenue set to ₹${total}`)
  }

  const handleDeleteShift = async () => {
    if (!shiftToDelete) return
    try {
      setDeleting(true)
      const res = await fetch(`/api/admin/day-status?id=${shiftToDelete.id}`, {
        method: 'DELETE',
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error || 'Failed to delete shift')

      toast.success('Shift log deleted successfully')
      setDeleteConfirmOpen(false)
      setShiftToDelete(null)
      if (selectedShift?.id === shiftToDelete.id) {
        setSelectedShift(null)
      }
      if (editingShift?.id === shiftToDelete.id) {
        setEditingShift(null)
      }
      await fetchDayLogs(true)
    } catch (err) {
      toast.error(err.message || 'Failed to delete shift')
    } finally {
      setDeleting(false)
    }
  }

  // 1-second interval for real-time live stopwatch
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const fetchDayLogs = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      const res = await fetch('/api/admin/day-status', { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to fetch day logs')
      const json = await res.json()
      setData(json)
    } catch (err) {
      console.error(err)
      if (!silent) toast.error('Failed to load day logs')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDayLogs()
  }, [fetchDayLogs])

  const handleStartDay = async () => {
    try {
      setActionLoading(true)
      const res = await fetch('/api/admin/day-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'START_DAY' }),
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error || 'Failed to start day')
      toast.success('🌅 Club Day Started! Operational mode is now ACTIVE.')
      await fetchDayLogs(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setActionLoading(false)
    }
  }

  const handleEndDay = async () => {
    try {
      setActionLoading(true)
      const res = await fetch('/api/admin/day-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'END_DAY',
          notes: closingNotes,
        }),
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error || 'Failed to end day')
      setEndDialogOpen(false)
      setClosingNotes('')
      toast.success(`🌙 Shift finalized! Total Duration: ${result.durationHours || 0} hrs.`)
      await fetchDayLogs(true)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setActionLoading(false)
    }
  }

  const activeShift = data.activeShift
  const shifts = useMemo(() => data.shifts || [], [data.shifts])

  // Overall statistics computed across historical shifts
  const aggregateMetrics = useMemo(() => {
    let totalOperatingHours = 0
    let totalRevenue = 0
    let totalCash = 0
    let marathonShiftsCount = 0

    for (const s of shifts) {
      const dur = Number(s.durationHours || 0)
      totalOperatingHours += dur
      totalRevenue += Number(s.totalRevenue || 0)
      totalCash += Number(s.cashRevenue || 0)
      if (dur >= 24) marathonShiftsCount += 1
    }

    // Add running shift elapsed hours if open
    if (activeShift?.startedAt) {
      const elapsedHours = (nowMs - new Date(activeShift.startedAt).getTime()) / (1000 * 3600)
      if (elapsedHours > 0) {
        totalOperatingHours += elapsedHours
      }
      totalRevenue += Number(data.stats?.totalRevenue || 0)
      totalCash += Number(data.stats?.cashRevenue || 0)
    }

    const completedCount = shifts.filter((s) => !s.isOpen).length
    const avgDuration =
      completedCount > 0 ? (totalOperatingHours / Math.max(1, shifts.length)).toFixed(1) : '0'

    return {
      totalShifts: shifts.length,
      totalOperatingHours: totalOperatingHours.toFixed(1),
      totalRevenue: totalRevenue.toFixed(2),
      totalCash: totalCash.toFixed(2),
      avgDuration,
      marathonShiftsCount,
    }
  }, [shifts, activeShift, nowMs, data.stats])

  // Filtered shifts
  const filteredShifts = useMemo(() => {
    return shifts.filter((s) => {
      const q = search.trim().toLowerCase()
      const matchesSearch =
        !q ||
        s.shiftRef?.toLowerCase().includes(q) ||
        s.date?.toLowerCase().includes(q) ||
        s.startedBy?.toLowerCase().includes(q) ||
        s.endedBy?.toLowerCase().includes(q) ||
        s.notes?.toLowerCase().includes(q)

      if (!matchesSearch) return false

      if (statusFilter === 'OPEN') return s.isOpen
      if (statusFilter === 'CLOSED') return !s.isOpen
      return true
    })
  }, [shifts, search, statusFilter])

  // Live active duration calculation (updates smoothly with 1s nowMs tick)
  const liveActiveDuration = activeShift?.startedAt
    ? formatDuration(null, activeShift.startedAt, null)
    : null

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#B6F36B]/10 border border-[#B6F36B]/20 flex items-center justify-center">
              <History className="w-5 h-5 text-[#B6F36B]" />
            </div>
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold font-space-grotesk text-[#F4F1E8]">
                Club Day &amp; Shift Logs
              </h1>
              <p className="text-sm text-[#929B95]">
                Full timeline of club opening cycles, multi-day operational shifts, and financial closures
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchDayLogs()}
            disabled={loading}
            className="border-white/10 text-[#F4F1E8] hover:bg-white/5"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {!data.isOpen ? (
            <Button
              onClick={handleStartDay}
              disabled={actionLoading}
              className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold shadow-lg shadow-[#B6F36B]/20"
            >
              <Play className="w-4 h-4 mr-1.5 fill-black" />
              Start Club Day
            </Button>
          ) : (
            <Button
              onClick={() => setEndDialogOpen(true)}
              disabled={actionLoading}
              className="bg-red-500 hover:bg-red-600 text-white font-semibold shadow-lg shadow-red-500/20"
            >
              <Square className="w-4 h-4 mr-1.5 fill-white" />
              End Shift &amp; Close Day
            </Button>
          )}
        </div>
      </div>

      {/* Active Shift Live Beacon Card */}
      {data.isOpen && activeShift ? (
        <Card className="bg-gradient-to-r from-[#111615] via-[#151D1A] to-[#111615] border-[#B6F36B]/30 shadow-xl shadow-[#B6F36B]/5">
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#B6F36B] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-[#B6F36B]"></span>
                  </span>
                  <span className="text-sm font-bold font-mono tracking-wider text-[#B6F36B] uppercase">
                    ACTIVE OPERATIONAL SHIFT IN PROGRESS
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-xs font-mono font-semibold text-[#F4F1E8]">
                    {activeShift.shiftRef || 'CURRENT-SHIFT'}
                  </span>
                  {liveActiveDuration?.isMarathon && (
                    <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-xs font-bold text-amber-300">
                      <Flame className="w-3.5 h-3.5 text-amber-400" />
                      MARATHON SHIFT (24h+)
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  <div>
                    <div className="text-xs text-[#929B95] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#B6F36B]" />
                      Shift Opened At
                    </div>
                    <div className="text-sm font-medium text-[#F4F1E8] mt-1">
                      {formatDateTime(activeShift.startedAt)}
                    </div>
                    <div className="text-xs text-[#929B95] mt-0.5">
                      By: <span className="text-[#F4F1E8]">{activeShift.startedBy || 'Admin'}</span>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-[#929B95] flex items-center gap-1.5">
                      <Timer className="w-3.5 h-3.5 text-[#B6F36B]" />
                      Continuous Operating Time
                    </div>
                    <div className="text-2xl font-bold font-mono text-[#B6F36B] tracking-wide mt-0.5">
                      {liveActiveDuration?.label || '0m 00s'}
                    </div>
                    <div className="text-xs text-[#929B95]">
                      ({liveActiveDuration?.rawHours} total hours)
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-[#929B95] flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5 text-[#D6B36A]" />
                      Current Shift Revenue
                    </div>
                    <div className="text-2xl font-bold font-space-grotesk text-[#F4F1E8] mt-0.5">
                      ₹{data.stats?.totalRevenue ?? 0}
                    </div>
                    <div className="text-xs text-[#929B95]">
                      Cash (Drawer): <span className="text-emerald-400 font-semibold">₹{data.stats?.cashRevenue ?? 0}</span> • Online: ₹{data.stats?.onlineRevenue ?? 0}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEditDialog(activeShift)}
                  className="border-[#B6F36B]/30 bg-[#B6F36B]/10 hover:bg-[#B6F36B]/20 text-[#B6F36B] font-semibold text-xs py-2 px-3 shadow"
                >
                  <Pencil className="w-3.5 h-3.5 mr-1.5" />
                  Edit Active Shift
                </Button>
                <Button
                  onClick={() => setEndDialogOpen(true)}
                  className="bg-red-500/90 hover:bg-red-500 text-white font-semibold text-xs py-2 px-4 shadow-lg shadow-red-500/20"
                >
                  <Square className="w-3.5 h-3.5 mr-1.5 fill-white" />
                  Close Shift &amp; Finalize Day
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-[#111615] border-amber-500/30">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-amber-400 uppercase tracking-wider font-mono">
                      Club Day is Currently Closed
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30">
                      READ-ONLY MODE
                    </span>
                  </div>
                  <p className="text-xs text-[#929B95] mt-0.5">
                    Floor tables, session timers, and counter sales are locked until you start today’s club operations.
                  </p>
                </div>
              </div>
              <Button
                onClick={handleStartDay}
                disabled={actionLoading}
                className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold text-xs px-4 py-2 shrink-0 shadow-lg shadow-[#B6F36B]/20"
              >
                <Play className="w-3.5 h-3.5 mr-1.5 fill-black" />
                Start Club Day Operations
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Metric Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-[#111615] border-white/10">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-[#929B95]">Total Shifts Logged</CardTitle>
            <History className="w-4 h-4 text-[#B6F36B]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-space-grotesk text-[#F4F1E8]">
              {aggregateMetrics.totalShifts}
            </div>
            <p className="text-xs text-[#929B95] mt-1">
              {data.isOpen ? '1 active shift running' : 'Day currently closed'}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-[#929B95]">Total Operating Hours</CardTitle>
            <Clock className="w-4 h-4 text-[#B6F36B]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-[#F4F1E8]">
              {aggregateMetrics.totalOperatingHours} hrs
            </div>
            <p className="text-xs text-[#929B95] mt-1">
              {aggregateMetrics.marathonShiftsCount} marathon shifts (24h+)
            </p>
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-[#929B95]">Total Shift Revenue</CardTitle>
            <DollarSign className="w-4 h-4 text-[#D6B36A]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-space-grotesk text-[#F4F1E8]">
              ₹{Number(aggregateMetrics.totalRevenue).toLocaleString('en-IN')}
            </div>
            <p className="text-xs text-[#929B95] mt-1">
              ₹{Number(aggregateMetrics.totalCash).toLocaleString('en-IN')} cash in drawer
            </p>
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-[#929B95]">Average Shift Length</CardTitle>
            <Timer className="w-4 h-4 text-[#B6F36B]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-[#F4F1E8]">
              {aggregateMetrics.avgDuration} hrs
            </div>
            <p className="text-xs text-[#929B95] mt-1">Per opening cycle</p>
          </CardContent>
        </Card>
      </div>

      {/* Shift Logs Table & Search Controls */}
      <Card className="bg-[#111615] border-white/10">
        <CardHeader className="pb-3 border-b border-white/10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg font-bold font-space-grotesk text-[#F4F1E8]">
                Shift Timeline History
              </CardTitle>
              <p className="text-xs text-[#929B95] mt-0.5">
                Every opening and closing cycle with exact start date, end date, and total working hours
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#929B95]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search shifts, staff..."
                  className="pl-9 bg-[#080A0A] border-white/10 text-xs text-[#F4F1E8]"
                />
              </div>

              <div className="flex items-center rounded-lg bg-[#080A0A] p-0.5 border border-white/10">
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`px-3 py-1 text-xs rounded-md font-medium transition ${
                    statusFilter === 'ALL'
                      ? 'bg-[#B6F36B] text-black font-semibold'
                      : 'text-[#929B95] hover:text-[#F4F1E8]'
                  }`}
                >
                  All ({shifts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('OPEN')}
                  className={`px-3 py-1 text-xs rounded-md font-medium transition ${
                    statusFilter === 'OPEN'
                      ? 'bg-[#B6F36B] text-black font-semibold'
                      : 'text-[#929B95] hover:text-[#F4F1E8]'
                  }`}
                >
                  Running ({shifts.filter((s) => s.isOpen).length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('CLOSED')}
                  className={`px-3 py-1 text-xs rounded-md font-medium transition ${
                    statusFilter === 'CLOSED'
                      ? 'bg-[#B6F36B] text-black font-semibold'
                      : 'text-[#929B95] hover:text-[#F4F1E8]'
                  }`}
                >
                  Completed ({shifts.filter((s) => !s.isOpen).length})
                </button>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[#929B95] bg-[#080A0A]/50">
                  <th className="py-3 px-4 font-medium">Shift Reference</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Opened (Start Time)</th>
                  <th className="py-3 px-4 font-medium">Closed (End Time)</th>
                  <th className="py-3 px-4 font-medium">Duration Worked</th>
                  <th className="py-3 px-4 font-medium">Shift Revenue</th>
                  <th className="py-3 px-4 font-medium">Drawer Cash</th>
                  <th className="py-3 px-4 font-medium">Staff</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredShifts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-[#929B95]">
                      {search ? 'No shifts match your search filter.' : 'No shift logs recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  filteredShifts.map((s) => {
                    const dur = formatDuration(s.durationHours, s.startedAt, s.endedAt)
                    const isCurrent = s.isOpen

                    return (
                      <tr
                        key={s.id || s.shiftRef}
                        className={`hover:bg-white/[0.02] transition ${
                          isCurrent ? 'bg-[#B6F36B]/[0.03]' : ''
                        }`}
                      >
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#F4F1E8]">
                          <div className="flex items-center gap-1.5">
                            {isCurrent && (
                              <span className="h-2 w-2 rounded-full bg-[#B6F36B] animate-pulse shrink-0"></span>
                            )}
                            {s.shiftRef || `SHIFT-${s.date}`}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#B6F36B]/20 border border-[#B6F36B]/30 text-[10px] font-bold font-mono text-[#B6F36B]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#B6F36B] animate-ping"></span>
                              RUNNING NOW
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-medium text-[#929B95]">
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                              COMPLETED
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="text-[#F4F1E8] font-medium">
                            {formatDateTime(s.startedAt)}
                          </div>
                          <div className="text-[10px] text-[#929B95]">
                            By {s.startedBy || 'Admin'}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {isCurrent ? (
                            <span className="text-amber-400 font-mono italic">Still in progress...</span>
                          ) : (
                            <div>
                              <div className="text-[#F4F1E8] font-medium">
                                {formatDateTime(s.endedAt)}
                              </div>
                              <div className="text-[10px] text-[#929B95]">
                                By {s.endedBy || s.startedBy || 'Admin'}
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 font-mono">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded text-xs font-bold ${
                                dur.isMarathon
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                  : isCurrent
                                  ? 'bg-[#B6F36B]/20 text-[#B6F36B]'
                                  : 'bg-white/5 text-[#F4F1E8]'
                              }`}
                            >
                              {dur.label}
                            </span>
                            {dur.isMarathon && (
                              <Flame className="w-3.5 h-3.5 text-amber-400" title="Marathon Shift (24h+)" />
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-medium text-[#F4F1E8]">
                          ₹{Number(s.totalRevenue || (isCurrent ? data.stats?.totalRevenue : 0) || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3.5 px-4 text-emerald-400 font-medium">
                          ₹{Number(s.closingCash || s.cashRevenue || (isCurrent ? data.stats?.cashRevenue : 0) || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3.5 px-4 text-[#929B95]">
                          <div>{s.startedBy || 'Admin'}</div>
                          {s.endedBy && s.endedBy !== s.startedBy && (
                            <div className="text-[10px] text-[#929B95]/70">Ended by: {s.endedBy}</div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditDialog(s)}
                              className="border-[#B6F36B]/30 bg-[#B6F36B]/10 hover:bg-[#B6F36B]/20 text-[#B6F36B] hover:text-[#B6F36B] text-xs h-7 px-2.5 font-medium flex items-center gap-1 transition"
                              title="Edit all shift data"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedShift(s)}
                              className="text-[#929B95] hover:text-[#F4F1E8] hover:bg-white/5 text-xs h-7 px-2"
                              title="Inspect Details"
                            >
                              Inspect
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* End Day Confirmation Dialog */}
      <Dialog open={endDialogOpen} onOpenChange={setEndDialogOpen}>
        <DialogContent className="bg-[#111615] border-white/10 text-[#F4F1E8] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold font-space-grotesk text-[#F4F1E8] flex items-center gap-2">
              <Square className="w-4 h-4 text-red-400 fill-red-400" />
              Finalize Shift &amp; Close Club Day
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <p className="text-xs text-[#929B95]">
              You are about to close this operational shift. Once closed, the floor operations will revert to Read-Only mode until the next shift is started.
            </p>

            <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#929B95]">Shift Reference:</span>
                <span className="font-mono font-bold text-[#F4F1E8]">{activeShift?.shiftRef || 'CURRENT'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#929B95]">Started At:</span>
                <span className="text-[#F4F1E8]">{formatDateTime(activeShift?.startedAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#929B95]">Current Duration:</span>
                <span className="font-mono font-bold text-[#B6F36B]">{liveActiveDuration?.label}</span>
              </div>
              <div className="border-t border-white/10 pt-2 flex justify-between">
                <span className="text-[#929B95]">Auto-Calculated Total Revenue:</span>
                <span className="font-bold text-[#F4F1E8]">₹{data.stats?.totalRevenue ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#929B95]">Auto-Calculated Drawer Cash:</span>
                <span className="font-bold text-emerald-400">₹{data.stats?.cashRevenue ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#929B95]">Online / UPI:</span>
                <span className="font-bold text-[#D6B36A]">₹{data.stats?.onlineRevenue ?? 0}</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#929B95] block mb-1.5">
                Closing Notes (Optional)
              </label>
              <Input
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                placeholder="e.g. Cleaned all 6 tables, restocked cues..."
                className="bg-[#080A0A] border-white/10 text-xs text-[#F4F1E8]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEndDialogOpen(false)}
                className="border-white/10 text-[#929B95] hover:text-[#F4F1E8] hover:bg-white/5"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleEndDay}
                disabled={actionLoading}
                className="bg-red-500 hover:bg-red-600 text-white font-semibold"
              >
                {actionLoading ? 'Closing Shift...' : 'Confirm & Close Day'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Inspect Shift Details Dialog */}
      <Dialog open={!!selectedShift} onOpenChange={() => setSelectedShift(null)}>
        {selectedShift && (
          <DialogContent className="bg-[#111615] border-white/10 text-[#F4F1E8] max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold font-space-grotesk text-[#F4F1E8] flex items-center justify-between">
                <span>Shift Details: {selectedShift.shiftRef || selectedShift.date}</span>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-mono font-bold ${
                    selectedShift.isOpen
                      ? 'bg-[#B6F36B]/20 text-[#B6F36B] border border-[#B6F36B]/30'
                      : 'bg-white/10 text-white'
                  }`}
                >
                  {selectedShift.isOpen ? 'ACTIVE' : 'COMPLETED'}
                </span>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 pt-2 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#080A0A] border border-white/10">
                <div>
                  <span className="text-[#929B95] block">Opened Date &amp; Time:</span>
                  <span className="font-medium text-[#F4F1E8] mt-0.5 block">
                    {formatDateTime(selectedShift.startedAt)}
                  </span>
                  <span className="text-[10px] text-[#929B95]">Started By: {selectedShift.startedBy || 'Admin'}</span>
                </div>

                <div>
                  <span className="text-[#929B95] block">Closed Date &amp; Time:</span>
                  <span className="font-medium text-[#F4F1E8] mt-0.5 block">
                    {selectedShift.isOpen ? 'Still Running' : formatDateTime(selectedShift.endedAt)}
                  </span>
                  <span className="text-[10px] text-[#929B95]">
                    Ended By: {selectedShift.endedBy || selectedShift.startedBy || 'Admin'}
                  </span>
                </div>

                <div className="border-t border-white/10 pt-2 col-span-2 flex items-center justify-between">
                  <span className="text-[#929B95]">Total Operating Duration:</span>
                  <span className="font-mono font-bold text-[#B6F36B] text-sm">
                    {formatDuration(selectedShift.durationHours, selectedShift.startedAt, selectedShift.endedAt).label}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#929B95]">Total Revenue:</span>
                  <span className="font-bold text-[#F4F1E8]">
                    ₹{Number(selectedShift.totalRevenue || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#929B95]">Cash in Register / Drawer:</span>
                  <span className="font-bold text-emerald-400">
                    ₹{Number(selectedShift.closingCash || selectedShift.cashRevenue || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#929B95]">Online / UPI Revenue:</span>
                  <span className="font-bold text-[#D6B36A]">
                    ₹{Number(selectedShift.onlineRevenue || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {selectedShift.notes && (
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <span className="text-[#929B95] block font-medium mb-1">Shift Notes:</span>
                  <p className="text-[#F4F1E8] italic">{selectedShift.notes}</p>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-white/10">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    const toDel = selectedShift
                    setSelectedShift(null)
                    setShiftToDelete(toDel)
                    setDeleteConfirmOpen(true)
                  }}
                  className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs h-8"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                  Delete Shift
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedShift(null)}
                    className="border-white/10 text-[#929B95] hover:text-[#F4F1E8] hover:bg-white/5 text-xs h-8"
                  >
                    Close
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      const toEdit = selectedShift
                      setSelectedShift(null)
                      openEditDialog(toEdit)
                    }}
                    className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold text-xs h-8 flex items-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit Shift
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Edit Shift Dialog */}
      <Dialog open={!!editingShift} onOpenChange={(open) => !open && setEditingShift(null)}>
        {editingShift && (
          <DialogContent className="bg-[#111615] border-white/10 text-[#F4F1E8] max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between gap-3 pr-6">
                <DialogTitle className="text-lg font-bold font-space-grotesk text-[#F4F1E8] flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#B6F36B]/10 border border-[#B6F36B]/20 flex items-center justify-center shrink-0">
                    <Pencil className="w-4 h-4 text-[#B6F36B]" />
                  </div>
                  <span>Edit Shift Record</span>
                </DialogTitle>
                <span
                  className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-bold ${
                    editForm.isOpen
                      ? 'bg-[#B6F36B]/20 text-[#B6F36B] border border-[#B6F36B]/30'
                      : 'bg-white/10 text-[#929B95]'
                  }`}
                >
                  {editForm.isOpen ? 'RUNNING' : 'CLOSED'}
                </span>
              </div>
              <p className="text-xs text-[#929B95] mt-1">
                Modify operational shift dates, timings, duration, assigned staff, and revenues.
              </p>
            </DialogHeader>

            <form onSubmit={handleSaveEdit} className="space-y-4 pt-2 text-xs">
              {/* Status & Identification */}
              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-3">
                <div className="font-semibold text-[#F4F1E8] text-xs flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Shift Status &amp; Identification
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Operational Status
                    </label>
                    <div className="flex items-center gap-2 p-1 bg-[#111615] rounded-lg border border-white/10">
                      <button
                        type="button"
                        onClick={() => setEditForm((prev) => ({ ...prev, isOpen: true }))}
                        className={`flex-1 py-1.5 rounded text-[11px] font-semibold transition ${
                          editForm.isOpen
                            ? 'bg-[#B6F36B] text-black shadow'
                            : 'text-[#929B95] hover:text-[#F4F1E8]'
                        }`}
                      >
                        Running
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditForm((prev) => ({ ...prev, isOpen: false }))}
                        className={`flex-1 py-1.5 rounded text-[11px] font-semibold transition ${
                          !editForm.isOpen
                            ? 'bg-white/20 text-[#F4F1E8] shadow'
                            : 'text-[#929B95] hover:text-[#F4F1E8]'
                        }`}
                      >
                        Closed
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Shift Reference ID
                    </label>
                    <Input
                      value={editForm.shiftRef}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, shiftRef: e.target.value }))}
                      placeholder="e.g. SHIFT-20261128-1"
                      className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Shift Date (YYYY-MM-DD)
                    </label>
                    <Input
                      type="date"
                      value={editForm.date}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, date: e.target.value }))}
                      className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                    />
                  </div>
                </div>
              </div>

              {/* Timings & Duration */}
              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-3">
                <div className="font-semibold text-[#F4F1E8] text-xs flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#B6F36B]" />
                    Operational Timings &amp; Working Duration
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={autoCalculateDuration}
                    className="h-6 text-[10px] text-[#B6F36B] hover:text-[#B6F36B] hover:bg-[#B6F36B]/10 px-2 flex items-center gap-1"
                    title="Calculate duration based on Start and End time"
                  >
                    <Calculator className="w-3 h-3" />
                    Auto Calculate
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Shift Opened (Start Time)
                    </label>
                    <Input
                      type="datetime-local"
                      value={editForm.startedAt}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, startedAt: e.target.value }))}
                      className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Shift Closed (End Time)
                    </label>
                    <div className="flex gap-1.5">
                      <Input
                        type="datetime-local"
                        value={editForm.endedAt}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, endedAt: e.target.value }))}
                        disabled={editForm.isOpen}
                        className={`bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9 ${
                          editForm.isOpen ? 'opacity-40 cursor-not-allowed' : ''
                        }`}
                      />
                      {editForm.endedAt && !editForm.isOpen && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditForm((prev) => ({ ...prev, endedAt: '' }))}
                          className="h-9 px-2 text-[#929B95] hover:text-white"
                          title="Clear end time"
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Duration (Hours)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editForm.durationHours}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, durationHours: e.target.value }))}
                      placeholder="e.g. 8.50"
                      className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                    />
                  </div>
                </div>
              </div>

              {/* Staff Handling */}
              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-3">
                <div className="font-semibold text-[#F4F1E8] text-xs flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Staff Responsibility
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Shift Started By (Staff Name / Email)
                    </label>
                    <Input
                      value={editForm.startedBy}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, startedBy: e.target.value }))}
                      placeholder="e.g. Manager John or Receptionist"
                      className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Shift Ended By (Staff Name / Email)
                    </label>
                    <Input
                      value={editForm.endedBy}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, endedBy: e.target.value }))}
                      placeholder="e.g. Cashier Sarah or Admin"
                      className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                    />
                  </div>
                </div>
              </div>

              {/* Financial Metrics */}
              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-3">
                <div className="font-semibold text-[#F4F1E8] text-xs flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-[#D6B36A]" />
                    Financial Breakdown &amp; Cash Balances
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={autoSumRevenue}
                    className="h-6 text-[10px] text-[#D6B36A] hover:text-[#D6B36A] hover:bg-[#D6B36A]/10 px-2 flex items-center gap-1"
                    title="Set Total Revenue = Cash + Online"
                  >
                    <Banknote className="w-3 h-3" />
                    Sum Cash + Online
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Total Revenue (₹)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editForm.totalRevenue}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, totalRevenue: e.target.value }))}
                      placeholder="0.00"
                      className="bg-[#111615] border-white/10 text-xs font-mono font-bold text-[#F4F1E8] h-9"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-emerald-400 block mb-1">
                      Cash Revenue (₹)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editForm.cashRevenue}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, cashRevenue: e.target.value }))}
                      placeholder="0.00"
                      className="bg-[#111615] border-emerald-500/20 text-xs font-mono text-emerald-400 h-9"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-[#D6B36A] block mb-1">
                      Online / UPI (₹)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editForm.onlineRevenue}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, onlineRevenue: e.target.value }))}
                      placeholder="0.00"
                      className="bg-[#111615] border-[#D6B36A]/20 text-xs font-mono text-[#D6B36A] h-9"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Closing Drawer Cash (₹)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editForm.closingCash}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, closingCash: e.target.value }))}
                      placeholder="e.g. In register"
                      className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                    />
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-[11px] font-medium text-[#929B95] block mb-1.5">
                  Shift Notes &amp; Handover Remarks
                </label>
                <textarea
                  rows={3}
                  value={editForm.notes}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="e.g. Any table issues, inventory notes, cash discrepancies..."
                  className="w-full rounded-md bg-[#080A0A] border border-white/10 px-3 py-2 text-xs text-[#F4F1E8] placeholder:text-[#929B95]/50 focus:outline-none focus:border-[#B6F36B]/50"
                />
              </div>

              {/* Footer controls */}
              <div className="flex items-center justify-between pt-4 border-t border-white/10">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    const toDelete = editingShift
                    setEditingShift(null)
                    setShiftToDelete(toDelete)
                    setDeleteConfirmOpen(true)
                  }}
                  className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs h-9"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                  Delete Shift
                </Button>

                <div className="flex items-center gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingShift(null)}
                    disabled={editSaving}
                    className="border-white/10 text-[#929B95] hover:text-[#F4F1E8] hover:bg-white/5 text-xs h-9"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={editSaving}
                    className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold text-xs h-9 px-4 flex items-center gap-1.5 shadow-lg shadow-[#B6F36B]/20"
                  >
                    {editSaving ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5 mr-1" />
                        Save Changes
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>

      {/* Delete Shift Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="bg-[#111615] border-red-500/30 text-[#F4F1E8] max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-bold font-space-grotesk text-red-400 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
              Delete Shift Record?
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 pt-2 text-xs">
            <p className="text-[#929B95]">
              Are you sure you want to permanently delete this shift log?
            </p>
            {shiftToDelete && (
              <div className="p-3 rounded-lg bg-[#080A0A] border border-white/10 space-y-1 font-mono text-[11px]">
                <div>
                  <span className="text-[#929B95]">Shift:</span>{' '}
                  <span className="text-[#F4F1E8] font-bold">{shiftToDelete.shiftRef || shiftToDelete.date}</span>
                </div>
                <div>
                  <span className="text-[#929B95]">Opened:</span>{' '}
                  <span className="text-[#F4F1E8]">{formatDateTime(shiftToDelete.startedAt)}</span>
                </div>
                <div>
                  <span className="text-[#929B95]">Revenue:</span>{' '}
                  <span className="text-[#B6F36B]">₹{Number(shiftToDelete.totalRevenue || 0).toLocaleString('en-IN')}</span>
                </div>
              </div>
            )}
            <p className="text-red-400/80 text-[11px]">
              This action cannot be undone. An audit log entry will be created.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setDeleteConfirmOpen(false)
                  setShiftToDelete(null)
                }}
                disabled={deleting}
                className="border-white/10 text-[#929B95] hover:text-[#F4F1E8] text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleDeleteShift}
                disabled={deleting}
                className="bg-red-500 hover:bg-red-600 text-white font-semibold text-xs"
              >
                {deleting ? 'Deleting...' : 'Yes, Delete Shift'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
