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
  DollarSign,
  TrendingUp,
  Calendar,
  Download,
  RefreshCw,
  Search,
  Filter,
  FileSpreadsheet,
  Table2,
  ShoppingCart,
  CreditCard,
  Banknote,
  Smartphone,
  ChevronDown,
  Clock,
  User,
  UserCheck,
  Phone,
  CheckCircle2,
  FileText,
  ArrowUpRight,
  History,
  Pencil,
  Trash2,
  Save,
  X,
  Calculator,
  AlertTriangle,
} from 'lucide-react'
import { toast } from 'sonner'

function toDatetimeLocal(dateInput) {
  if (!dateInput) return ''
  const d = new Date(dateInput)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this_week', label: 'This Week' },
  { id: 'last_7_days', label: 'Last 7 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'this_year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
]

function formatCurrency(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  })
}

function formatFullDateTime(dateInput) {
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
    hour12: true,
  })
}

export default function AdminTurnover() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({
    meta: {},
    summary: {},
    dailyBreakdown: [],
    shifts: [],
    transactions: [],
  })

  // Filters
  const [preset, setPreset] = useState('this_month')
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
  })
  const [customTo, setCustomTo] = useState(() => {
    return new Date().toISOString().slice(0, 10)
  })
  const [streamFilter, setStreamFilter] = useState('ALL') // 'ALL' | 'SESSION' | 'POS' | 'BOOKING'
  const [methodFilter, setMethodFilter] = useState('ALL') // 'ALL' | 'CASH' | 'UPI' | 'CARD'
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState('transactions') // 'transactions' | 'daily' | 'shifts'

  // Inspect Modal
  const [selectedTx, setSelectedTx] = useState(null)

  // Edit Transaction Modal
  const [editingTx, setEditingTx] = useState(null)
  const [txForm, setTxForm] = useState({
    id: '',
    type: '',
    typeLabel: '',
    ref: '',
    timestamp: '',
    startTime: '',
    endTime: '',
    durationMinutes: '',
    customerName: '',
    customerPhone: '',
    partnerStarting: '',
    grossAmount: '',
    discountAmount: '',
    netAmount: '',
    paymentMethod: 'CASH',
    status: 'PAID',
    notes: '',
  })
  const [txSaving, setTxSaving] = useState(false)

  // Edit Shift Modal (for Shift Closures tab)
  const [editingShift, setEditingShift] = useState(null)
  const [shiftForm, setShiftForm] = useState({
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
  const [shiftSaving, setShiftSaving] = useState(false)

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null) // { kind: 'tx'|'shift', item }
  const [deleting, setDeleting] = useState(false)

  const openEditTx = (tx) => {
    if (!tx) return
    setEditingTx(tx)
    setTxForm({
      id: tx.id,
      type: tx.type,
      typeLabel: tx.typeLabel,
      ref: tx.ref || '',
      timestamp: toDatetimeLocal(tx.timestamp),
      startTime: toDatetimeLocal(tx.startTime || tx.timestamp),
      endTime: toDatetimeLocal(tx.endTime),
      durationMinutes: tx.durationMinutes !== undefined && tx.durationMinutes !== null ? String(tx.durationMinutes) : '',
      customerName: tx.customerName || '',
      customerPhone: tx.customerPhone && tx.customerPhone !== '—' ? tx.customerPhone : '',
      partnerStarting: tx.partnerStarting || '',
      grossAmount: tx.grossAmount !== undefined ? String(tx.grossAmount) : '0',
      discountAmount: tx.discountAmount !== undefined ? String(tx.discountAmount) : '0',
      netAmount: tx.netAmount !== undefined ? String(tx.netAmount) : '0',
      paymentMethod: tx.paymentMethod || 'CASH',
      status: tx.status || 'PAID',
      notes: tx.notes || '',
    })
  }

  const handleSaveTxEdit = async (e) => {
    if (e) e.preventDefault()
    if (!txForm.id) return
    try {
      setTxSaving(true)
      const payload = {
        id: txForm.id,
        type: txForm.type,
        ref: txForm.ref,
        timestamp: txForm.timestamp ? new Date(txForm.timestamp).toISOString() : undefined,
        startTime: txForm.startTime ? new Date(txForm.startTime).toISOString() : undefined,
        endTime: txForm.endTime ? new Date(txForm.endTime).toISOString() : null,
        durationMinutes: txForm.durationMinutes !== '' ? Number(txForm.durationMinutes) : undefined,
        customerName: txForm.customerName,
        customerPhone: txForm.customerPhone || '—',
        partnerStarting: txForm.partnerStarting,
        grossAmount: txForm.grossAmount !== '' ? Number(txForm.grossAmount) : 0,
        discountAmount: txForm.discountAmount !== '' ? Number(txForm.discountAmount) : 0,
        netAmount: txForm.netAmount !== '' ? Number(txForm.netAmount) : 0,
        paymentMethod: txForm.paymentMethod,
        status: txForm.status,
        notes: txForm.notes,
      }

      const res = await fetch('/api/admin/turnover', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to update transaction')

      toast.success('Transaction updated successfully')
      setEditingTx(null)
      await fetchTurnoverData(true)
    } catch (err) {
      toast.error(err.message || 'Failed to update transaction')
    } finally {
      setTxSaving(false)
    }
  }

  const openEditShift = (shift) => {
    if (!shift) return
    setEditingShift(shift)
    setShiftForm({
      id: shift.id,
      shiftRef: shift.shiftRef || '',
      date: shift.date || (shift.startedAt ? String(shift.startedAt).slice(0, 10) : ''),
      isOpen: Boolean(shift.isOpen),
      startedAt: toDatetimeLocal(shift.startedAt),
      endedAt: toDatetimeLocal(shift.endedAt),
      durationHours: shift.durationHours !== null && shift.durationHours !== undefined ? String(shift.durationHours) : '',
      startedBy: shift.startedBy || '',
      endedBy: shift.endedBy || '',
      totalRevenue: shift.totalRevenue !== null && shift.totalRevenue !== undefined ? String(shift.totalRevenue) : '0',
      cashRevenue: shift.cashRevenue !== null && shift.cashRevenue !== undefined ? String(shift.cashRevenue) : '0',
      onlineRevenue: shift.onlineRevenue !== null && shift.onlineRevenue !== undefined ? String(shift.onlineRevenue) : '0',
      closingCash: shift.closingCash !== null && shift.closingCash !== undefined ? String(shift.closingCash) : '',
      notes: shift.notes || '',
    })
  }

  const handleSaveShiftEdit = async (e) => {
    if (e) e.preventDefault()
    if (!shiftForm.id) return
    try {
      setShiftSaving(true)
      const payload = {
        id: shiftForm.id,
        shiftRef: shiftForm.shiftRef,
        date: shiftForm.date,
        isOpen: shiftForm.isOpen,
        startedAt: shiftForm.startedAt ? new Date(shiftForm.startedAt).toISOString() : undefined,
        endedAt: shiftForm.isOpen ? null : shiftForm.endedAt ? new Date(shiftForm.endedAt).toISOString() : null,
        durationHours: shiftForm.durationHours !== '' ? Number(shiftForm.durationHours) : undefined,
        startedBy: shiftForm.startedBy,
        endedBy: shiftForm.isOpen ? null : shiftForm.endedBy,
        totalRevenue: shiftForm.totalRevenue !== '' ? Number(shiftForm.totalRevenue) : 0,
        cashRevenue: shiftForm.cashRevenue !== '' ? Number(shiftForm.cashRevenue) : 0,
        onlineRevenue: shiftForm.onlineRevenue !== '' ? Number(shiftForm.onlineRevenue) : 0,
        closingCash: shiftForm.closingCash !== '' ? Number(shiftForm.closingCash) : null,
        notes: shiftForm.notes,
      }

      const res = await fetch('/api/admin/day-status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to update shift')

      toast.success('Shift closure updated successfully')
      setEditingShift(null)
      await fetchTurnoverData(true)
    } catch (err) {
      toast.error(err.message || 'Failed to update shift')
    } finally {
      setShiftSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      setDeleting(true)
      const url =
        deleteTarget.kind === 'shift'
          ? `/api/admin/day-status?id=${deleteTarget.item.id}`
          : `/api/admin/turnover?id=${deleteTarget.item.id}&type=${deleteTarget.item.type}`

      const res = await fetch(url, { method: 'DELETE' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to delete record')

      toast.success('Record deleted successfully')
      setDeleteTarget(null)
      setEditingTx(null)
      setEditingShift(null)
      setSelectedTx(null)
      await fetchTurnoverData(true)
    } catch (err) {
      toast.error(err.message || 'Failed to delete record')
    } finally {
      setDeleting(false)
    }
  }

  const fetchTurnoverData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      const params = new URLSearchParams()
      params.set('preset', preset)
      if (preset === 'custom' && customFrom && customTo) {
        params.set('from', customFrom)
        params.set('to', customTo)
      }
      if (streamFilter !== 'ALL') params.set('type', streamFilter)
      if (methodFilter !== 'ALL') params.set('method', methodFilter)

      const res = await fetch(`/api/admin/turnover?${params.toString()}`, { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to load turnover history')
      const json = await res.json()
      setData(json)
    } catch (err) {
      console.error(err)
      if (!silent) toast.error('Failed to load turnover data')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [preset, customFrom, customTo, streamFilter, methodFilter])

  useEffect(() => {
    fetchTurnoverData()
  }, [fetchTurnoverData])

  // Filtered transactions in view
  const filteredTransactions = useMemo(() => {
    const list = data.transactions || []
    if (!search.trim()) return list
    const q = search.trim().toLowerCase()
    return list.filter((t) => {
      return (
        t.ref?.toLowerCase().includes(q) ||
        t.customerName?.toLowerCase().includes(q) ||
        t.customerPhone?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.handler?.toLowerCase().includes(q) ||
        t.date?.toLowerCase().includes(q)
      )
    })
  }, [data.transactions, search])

  // Download Transactions CSV (Full Excel and UTF-8 Compatible)
  const downloadTransactionsCSV = () => {
    try {
      if (filteredTransactions.length === 0) {
        toast.warning('No transaction data to export for this selection.')
        return
      }

      const headers = [
        'Date',
        'Time',
        'Customer Name',
        'Customer Phone Number',
        'Time Played',
        'Duration',
        'Items / Consumables Taken (Drinks & Snacks)',
        'Amount (INR)',
        'Payment Status',
        'Payment Method',
        'Partner Starting',
      ]

      const escapeCSV = (val) => {
        if (val === null || val === undefined) return '""'
        const str = String(val).replace(/"/g, '""')
        return `"${str}"`
      }

      const rows = filteredTransactions.map((t) => {
        return [
          escapeCSV(t.date),
          escapeCSV(t.time),
          escapeCSV(t.customerName),
          escapeCSV(t.customerPhone),
          escapeCSV(t.timePlayed),
          escapeCSV(t.durationFormatted),
          escapeCSV(t.fullItemsTaken || t.consumablesTaken),
          t.netAmount ?? 0,
          escapeCSV(t.status),
          escapeCSV(t.paymentMethod),
          escapeCSV(t.partnerStarting),
        ].join(',')
      })

      const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n')
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      const dateLabel =
        preset === 'custom'
          ? `${customFrom}_to_${customTo}`
          : `${preset}_${data.meta?.startDate || ''}_to_${data.meta?.endDate || ''}`

      link.setAttribute('href', url)
      link.setAttribute('download', `TheCartelClub_Turnover_${dateLabel}.csv`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      toast.success('📊 CSV Report downloaded successfully!')
    } catch (err) {
      console.error(err)
      toast.error('Failed to generate CSV export')
    }
  }

  // Download Daily Breakdown CSV
  const downloadDailyCSV = () => {
    try {
      const daily = data.dailyBreakdown || []
      if (daily.length === 0) {
        toast.warning('No daily breakdown data to export.')
        return
      }

      const headers = [
        'Date',
        'Table Session Revenue (INR)',
        'POS Counter Revenue (INR)',
        'Advance Booking Revenue (INR)',
        'Cash Collected (INR)',
        'Online / UPI (INR)',
        'Total Turnover (INR)',
        'Orders / Sessions Count',
      ]

      const rows = daily.map((d) => [
        `"${d.date}"`,
        d.sessionRev ?? 0,
        d.posRev ?? 0,
        d.bookingRev ?? 0,
        d.cashRev ?? 0,
        d.onlineRev ?? 0,
        d.totalTurnover ?? 0,
        d.transactionsCount ?? 0,
      ].join(','))

      const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n')
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.setAttribute('href', url)
      link.setAttribute('download', `TheCartelClub_Daily_Turnover_${preset}.csv`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      toast.success('📅 Daily Turnover CSV downloaded successfully!')
    } catch (err) {
      console.error(err)
      toast.error('Failed to export daily CSV')
    }
  }

  const summary = data.summary || {}

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#B6F36B]/10 border border-[#B6F36B]/20 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-[#B6F36B]" />
            </div>
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold font-space-grotesk text-[#F4F1E8]">
                Turnover &amp; Financial History
              </h1>
              <p className="text-sm text-[#929B95]">
                Full turnover audits, cash drawer verification, and flexible CSV exports across all revenue channels
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchTurnoverData()}
            disabled={loading}
            className="border-white/10 text-[#F4F1E8] hover:bg-white/5"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            onClick={downloadTransactionsCSV}
            className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold text-xs px-3.5 py-2 shadow-lg shadow-[#B6F36B]/20"
          >
            <Download className="w-4 h-4 mr-1.5" />
            Download Transactions CSV
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={downloadDailyCSV}
            className="border-white/10 text-[#F4F1E8] hover:bg-white/5 text-xs"
          >
            <FileSpreadsheet className="w-4 h-4 mr-1.5 text-emerald-400" />
            Daily Summary CSV
          </Button>
        </div>
      </div>

      {/* Advanced Filters Card */}
      <Card className="bg-[#111615] border-white/10">
        <CardContent className="p-4 sm:p-5 space-y-4">
          {/* Quick Presets Pills */}
          <div>
            <span className="text-xs font-semibold text-[#929B95] uppercase tracking-wider block mb-2">
              Select Date Period:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {PRESETS.map((p) => {
                const active = preset === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={`px-3 py-1.5 text-xs rounded-lg font-medium transition ${
                      active
                        ? 'bg-[#B6F36B] text-black font-bold shadow-md shadow-[#B6F36B]/20'
                        : 'bg-[#080A0A] text-[#929B95] hover:text-[#F4F1E8] border border-white/5'
                    }`}
                  >
                    {p.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Custom Date Pickers & Stream Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
            {preset === 'custom' ? (
              <>
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">From Date</label>
                  <Input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="bg-[#080A0A] border-white/10 text-xs text-[#F4F1E8]"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">To Date</label>
                  <Input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="bg-[#080A0A] border-white/10 text-xs text-[#F4F1E8]"
                  />
                </div>
              </>
            ) : (
              <div className="sm:col-span-2 flex items-center gap-2 p-2.5 rounded-lg bg-[#080A0A] border border-white/5 text-xs text-[#929B95]">
                <Calendar className="w-4 h-4 text-[#B6F36B]" />
                <span>
                  Active Range:{' '}
                  <strong className="text-[#F4F1E8]">
                    {data.meta?.startDate || '—'}
                  </strong>{' '}
                  to{' '}
                  <strong className="text-[#F4F1E8]">
                    {data.meta?.endDate || '—'}
                  </strong>
                </span>
              </div>
            )}

            <div>
              <label className="text-[11px] text-[#929B95] block mb-1">Revenue Channel</label>
              <select
                value={streamFilter}
                onChange={(e) => setStreamFilter(e.target.value)}
                className="w-full h-9 rounded-md bg-[#080A0A] border border-white/10 px-3 text-xs text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-[#B6F36B]"
              >
                <option value="ALL">All Revenue Channels</option>
                <option value="SESSION">Table Sessions Only</option>
                <option value="POS">POS Counter Sales Only</option>
                <option value="BOOKING">Advance Bookings Only</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] text-[#929B95] block mb-1">Payment Method</label>
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="w-full h-9 rounded-md bg-[#080A0A] border border-white/10 px-3 text-xs text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-[#B6F36B]"
              >
                <option value="ALL">All Payment Methods</option>
                <option value="CASH">Cash (Drawer Only)</option>
                <option value="UPI">UPI / Online QR Only</option>
                <option value="CARD">Card / POS Swipe</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 6 Key Financial Metrics Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <Card className="bg-[#111615] border-[#B6F36B]/30 shadow-md shadow-[#B6F36B]/5">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-semibold text-[#929B95] flex items-center justify-between">
              <span>Total Net Turnover</span>
              <DollarSign className="w-4 h-4 text-[#B6F36B]" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold font-space-grotesk text-[#F4F1E8]">
              ₹{formatCurrency(summary.totalTurnover)}
            </div>
            <div className="text-[10px] text-[#929B95] mt-1">
              Gross: ₹{formatCurrency(summary.grossTurnover)}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-semibold text-[#929B95] flex items-center justify-between">
              <span>Cash in Register</span>
              <Banknote className="w-4 h-4 text-emerald-400" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold font-space-grotesk text-emerald-400">
              ₹{formatCurrency(summary.cashRevenue)}
            </div>
            <div className="text-[10px] text-[#929B95] mt-1">Physical drawer cash</div>
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-semibold text-[#929B95] flex items-center justify-between">
              <span>Online / UPI</span>
              <Smartphone className="w-4 h-4 text-[#D6B36A]" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold font-space-grotesk text-[#D6B36A]">
              ₹{formatCurrency(summary.upiRevenue)}
            </div>
            <div className="text-[10px] text-[#929B95] mt-1">Direct bank / QR</div>
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-semibold text-[#929B95] flex items-center justify-between">
              <span>Table Sessions</span>
              <Table2 className="w-4 h-4 text-[#B6F36B]" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold font-space-grotesk text-[#F4F1E8]">
              ₹{formatCurrency(summary.sessionRevenue)}
            </div>
            <div className="text-[10px] text-[#929B95] mt-1">Floor pool &amp; snooker</div>
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-semibold text-[#929B95] flex items-center justify-between">
              <span>POS Counter Sales</span>
              <ShoppingCart className="w-4 h-4 text-[#B6F36B]" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold font-space-grotesk text-[#F4F1E8]">
              ₹{formatCurrency(summary.posRevenue)}
            </div>
            <div className="text-[10px] text-[#929B95] mt-1">Snacks, drinks &amp; merch</div>
          </CardContent>
        </Card>

        <Card className="bg-[#111615] border-white/10">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-semibold text-[#929B95] flex items-center justify-between">
              <span>Avg Ticket Size</span>
              <ArrowUpRight className="w-4 h-4 text-[#D6B36A]" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold font-mono text-[#F4F1E8]">
              ₹{summary.averageTicket || 0}
            </div>
            <div className="text-[10px] text-[#929B95] mt-1">
              Across {summary.paidTransactionsCount || 0} paid orders
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs & Search Controls */}
      <Card className="bg-[#111615] border-white/10">
        <CardHeader className="pb-3 border-b border-white/10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#080A0A] border border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab('transactions')}
                className={`px-3.5 py-1.5 text-xs rounded-md font-semibold transition ${
                  activeTab === 'transactions'
                    ? 'bg-[#B6F36B] text-black shadow-sm'
                    : 'text-[#929B95] hover:text-[#F4F1E8]'
                }`}
              >
                Itemized Transactions ({filteredTransactions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('daily')}
                className={`px-3.5 py-1.5 text-xs rounded-md font-semibold transition ${
                  activeTab === 'daily'
                    ? 'bg-[#B6F36B] text-black shadow-sm'
                    : 'text-[#929B95] hover:text-[#F4F1E8]'
                }`}
              >
                Daily Summary ({data.dailyBreakdown?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('shifts')}
                className={`px-3.5 py-1.5 text-xs rounded-md font-semibold transition ${
                  activeTab === 'shifts'
                    ? 'bg-[#B6F36B] text-black shadow-sm'
                    : 'text-[#929B95] hover:text-[#F4F1E8]'
                }`}
              >
                Shift Closures ({data.shifts?.length || 0})
              </button>
            </div>

            {activeTab === 'transactions' && (
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#929B95]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ref, player, phone..."
                  className="pl-9 bg-[#080A0A] border-white/10 text-xs text-[#F4F1E8]"
                />
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {/* TAB 1: Itemized Transactions Table */}
          {activeTab === 'transactions' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[#929B95] bg-[#080A0A]/50">
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Time</th>
                    <th className="py-3 px-4 font-medium">Customer Name</th>
                    <th className="py-3 px-4 font-medium">Customer Phone Number</th>
                    <th className="py-3 px-4 font-medium">Time Played</th>
                    <th className="py-3 px-4 font-medium">Duration</th>
                    <th className="py-3 px-4 font-medium">Items Taken (Drinks/Snacks)</th>
                    <th className="py-3 px-4 font-medium text-right">Amount &amp; Status</th>
                    <th className="py-3 px-4 font-medium">Partner Starting</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-[#929B95]">
                        No turnover transactions recorded for the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((tx) => (
                      <tr key={tx.id || tx.ref} className="hover:bg-white/[0.02] transition">
                        <td className="py-3 px-4 font-mono font-medium text-[#F4F1E8] whitespace-nowrap">
                          {tx.date}
                        </td>

                        <td className="py-3 px-4 font-mono text-[#929B95] whitespace-nowrap">
                          {tx.time}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-[#B6F36B] shrink-0" />
                            <span>{tx.customerName}</span>
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap font-mono">
                          {tx.customerPhone && tx.customerPhone !== '—' ? (
                            <a
                              href={`tel:${tx.customerPhone}`}
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white/5 hover:bg-[#B6F36B]/15 text-[#B6F36B] border border-white/10 transition"
                              title="Click to call customer"
                            >
                              <Phone className="w-3 h-3 text-[#B6F36B]" />
                              <span>{tx.customerPhone}</span>
                            </a>
                          ) : (
                            <span className="text-[#929B95]">—</span>
                          )}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-[#F4F1E8]">
                          <span className="bg-white/5 px-2 py-0.5 rounded border border-white/10">
                            {tx.timePlayed}
                          </span>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap font-mono font-bold text-[#B6F36B]">
                          {tx.durationFormatted}
                        </td>

                        <td className="py-3 px-4 text-xs max-w-[240px]">
                          <div className="text-[#F4F1E8] font-medium truncate" title={tx.fullItemsTaken}>
                            {tx.fullItemsTaken}
                          </div>
                          {tx.consumablesTaken && tx.consumablesTaken !== 'None' && (
                            <div className="text-[10px] text-[#D6B36A] truncate">
                              Drinks/Snacks: {tx.consumablesTaken}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="font-bold text-sm text-[#F4F1E8]">
                            ₹{formatCurrency(tx.netAmount)}
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold font-mono ${
                              tx.status === 'PAID'
                                ? 'text-emerald-400 bg-emerald-500/10'
                                : 'text-amber-400 bg-amber-500/10'
                            }`}
                          >
                            {tx.status === 'PAID' ? 'PAID' : 'PENDING'}
                          </span>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-[#F4F1E8]">
                            <UserCheck className="w-3 h-3 text-[#B6F36B]" />
                            {tx.partnerStarting}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditTx(tx)}
                              className="border-[#B6F36B]/30 bg-[#B6F36B]/10 hover:bg-[#B6F36B]/20 text-[#B6F36B] hover:text-[#B6F36B] text-xs h-7 px-2.5 font-medium flex items-center gap-1"
                              title="Edit Transaction Data"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedTx(tx)}
                              className="text-[#929B95] hover:text-[#F4F1E8] hover:bg-white/5 text-xs h-7 px-2"
                            >
                              View
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: Daily Turnover Breakdown Table */}
          {activeTab === 'daily' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[#929B95] bg-[#080A0A]/50">
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium text-right">Table Revenue</th>
                    <th className="py-3 px-4 font-medium text-right">POS Counter</th>
                    <th className="py-3 px-4 font-medium text-right">Advance Bookings</th>
                    <th className="py-3 px-4 font-medium text-right">Cash Collected</th>
                    <th className="py-3 px-4 font-medium text-right">Online / UPI</th>
                    <th className="py-3 px-4 font-medium text-right font-bold">Total Turnover</th>
                    <th className="py-3 px-4 font-medium text-center">Orders</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(data.dailyBreakdown || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-[#929B95]">
                        No daily records found.
                      </td>
                    </tr>
                  ) : (
                    data.dailyBreakdown.map((d) => (
                      <tr key={d.date} className="hover:bg-white/[0.02] transition">
                        <td className="py-3 px-4 font-mono font-medium text-[#F4F1E8]">
                          {d.date}
                        </td>
                        <td className="py-3 px-4 text-right text-[#929B95]">
                          ₹{formatCurrency(d.sessionRev)}
                        </td>
                        <td className="py-3 px-4 text-right text-[#929B95]">
                          ₹{formatCurrency(d.posRev)}
                        </td>
                        <td className="py-3 px-4 text-right text-[#929B95]">
                          ₹{formatCurrency(d.bookingRev)}
                        </td>
                        <td className="py-3 px-4 text-right text-emerald-400 font-medium">
                          ₹{formatCurrency(d.cashRev)}
                        </td>
                        <td className="py-3 px-4 text-right text-[#D6B36A] font-medium">
                          ₹{formatCurrency(d.onlineRev)}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#B6F36B]">
                          ₹{formatCurrency(d.totalTurnover)}
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-[#F4F1E8]">
                          {d.transactionsCount}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: Shift Closures Table */}
          {activeTab === 'shifts' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[#929B95] bg-[#080A0A]/50">
                    <th className="py-3 px-4 font-medium">Shift Ref</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Started At</th>
                    <th className="py-3 px-4 font-medium">Ended At</th>
                    <th className="py-3 px-4 font-medium">Duration</th>
                    <th className="py-3 px-4 font-medium text-right">Shift Turnover</th>
                    <th className="py-3 px-4 font-medium text-right">Cash Drawer</th>
                    <th className="py-3 px-4 font-medium">Staff</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(data.shifts || []).length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-[#929B95]">
                        No shift closures recorded in this date range.
                      </td>
                    </tr>
                  ) : (
                    data.shifts.map((s) => (
                      <tr key={s.id || s.shiftRef} className="hover:bg-white/[0.02] transition">
                        <td className="py-3 px-4 font-mono font-bold text-[#F4F1E8]">
                          {s.shiftRef || s.date}
                        </td>
                        <td className="py-3 px-4 text-[#929B95]">{s.date}</td>
                        <td className="py-3 px-4 text-[#F4F1E8]">{formatFullDateTime(s.startedAt)}</td>
                        <td className="py-3 px-4 text-[#F4F1E8]">
                          {s.isOpen ? (
                            <span className="text-[#B6F36B] font-mono animate-pulse">Running Now</span>
                          ) : (
                            formatFullDateTime(s.endedAt)
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#B6F36B]">
                          {s.durationHours ? `${s.durationHours} hrs` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#F4F1E8]">
                          ₹{formatCurrency(s.totalRevenue)}
                        </td>
                        <td className="py-3 px-4 text-right text-emerald-400 font-medium">
                          ₹{formatCurrency(s.closingCash || s.cashRevenue)}
                        </td>
                        <td className="py-3 px-4 text-[#929B95]">{s.startedBy || 'Admin'}</td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditShift(s)}
                            className="border-[#B6F36B]/30 bg-[#B6F36B]/10 hover:bg-[#B6F36B]/20 text-[#B6F36B] hover:text-[#B6F36B] text-xs h-7 px-2.5 font-medium inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Transaction Details Modal */}
      <Dialog open={!!selectedTx} onOpenChange={() => setSelectedTx(null)}>
        {selectedTx && (
          <DialogContent className="bg-[#111615] border-white/10 text-[#F4F1E8] max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold font-space-grotesk text-[#F4F1E8] flex items-center justify-between">
                <span>{selectedTx.ref}</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#B6F36B]/20 text-[#B6F36B] font-mono">
                  {selectedTx.typeLabel}
                </span>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-3 pt-2 text-xs">
              {/* Customer Info Card */}
              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-[#B6F36B]/20 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-[#B6F36B]/10 flex items-center justify-center">
                      <User className="w-4 h-4 text-[#B6F36B]" />
                    </div>
                    <div>
                      <span className="text-[10px] text-[#929B95] uppercase block">Customer / Player</span>
                      <span className="text-sm font-bold text-[#F4F1E8]">{selectedTx.customerName}</span>
                    </div>
                  </div>
                  {selectedTx.customerPhone && selectedTx.customerPhone !== '—' && (
                    <a
                      href={`tel:${selectedTx.customerPhone}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black text-xs font-bold transition shadow-sm"
                      title="Direct Call"
                    >
                      <Phone className="w-3 h-3 fill-black" />
                      <span>{selectedTx.customerPhone}</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#929B95]">Date &amp; Time:</span>
                  <span className="text-[#F4F1E8] font-medium">{formatFullDateTime(selectedTx.timestamp)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#929B95]">Time Played:</span>
                  <span className="text-[#B6F36B] font-mono font-medium">{selectedTx.timePlayed}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#929B95]">Duration:</span>
                  <span className="text-[#B6F36B] font-mono font-bold">{selectedTx.durationFormatted}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#929B95]">Items / Drinks / Snacks:</span>
                  <span className="text-[#F4F1E8] font-medium text-right max-w-[200px]">{selectedTx.fullItemsTaken}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#929B95]">Partner Starting:</span>
                  <span className="text-[#B6F36B] font-medium">{selectedTx.partnerStarting}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#929B95]">Payment Status:</span>
                  <span className={`font-bold font-mono ${selectedTx.status === 'PAID' ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {selectedTx.status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#929B95]">Payment Method:</span>
                  <span className="font-bold text-[#B6F36B] font-mono">{selectedTx.paymentMethod}</span>
                </div>
                <div className="border-t border-white/10 pt-2 flex justify-between">
                  <span className="text-[#929B95] font-bold">Total Amount:</span>
                  <span className="font-bold text-base text-[#F4F1E8]">₹{formatCurrency(selectedTx.netAmount)}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/10">
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    const item = selectedTx
                    setSelectedTx(null)
                    setDeleteTarget({ kind: 'tx', item })
                  }}
                  className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs h-8"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                  Delete
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedTx(null)}
                    className="border-white/10 text-[#929B95] hover:text-[#F4F1E8] hover:bg-white/5 text-xs h-8"
                  >
                    Close
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      const item = selectedTx
                      setSelectedTx(null)
                      openEditTx(item)
                    }}
                    className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold text-xs h-8 flex items-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit Transaction
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Edit Transaction Dialog */}
      <Dialog open={!!editingTx} onOpenChange={(open) => !open && setEditingTx(null)}>
        {editingTx && (
          <DialogContent className="bg-[#111615] border-white/10 text-[#F4F1E8] max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between gap-3 pr-6">
                <DialogTitle className="text-lg font-bold font-space-grotesk text-[#F4F1E8] flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#B6F36B]/10 border border-[#B6F36B]/20 flex items-center justify-center shrink-0">
                    <Pencil className="w-4 h-4 text-[#B6F36B]" />
                  </div>
                  <span>Edit Transaction</span>
                </DialogTitle>
                <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full font-bold bg-[#B6F36B]/20 text-[#B6F36B] border border-[#B6F36B]/30">
                  {txForm.typeLabel}
                </span>
              </div>
              <p className="text-xs text-[#929B95] mt-1">
                Modify customer details, timings, payment method, status, and revenue figures.
              </p>
            </DialogHeader>

            <form onSubmit={handleSaveTxEdit} className="space-y-4 pt-2 text-xs">
              {/* Identification & Timestamp */}
              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-3">
                <div className="font-semibold text-[#F4F1E8] text-xs flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Reference &amp; Timing
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Reference ID
                    </label>
                    <Input
                      value={txForm.ref}
                      onChange={(e) => setTxForm((prev) => ({ ...prev, ref: e.target.value }))}
                      disabled={txForm.type === 'BOOKING_ADVANCE'}
                      className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Date &amp; Time
                    </label>
                    <Input
                      type="datetime-local"
                      value={txForm.timestamp}
                      onChange={(e) => setTxForm((prev) => ({ ...prev, timestamp: e.target.value }))}
                      className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                    />
                  </div>
                </div>

                {txForm.type === 'TABLE_SESSION' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div>
                      <label className="text-[11px] text-[#929B95] block mb-1">
                        Session Start Time
                      </label>
                      <Input
                        type="datetime-local"
                        value={txForm.startTime}
                        onChange={(e) => setTxForm((prev) => ({ ...prev, startTime: e.target.value }))}
                        className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#929B95] block mb-1">
                        Session End Time
                      </label>
                      <Input
                        type="datetime-local"
                        value={txForm.endTime}
                        onChange={(e) => setTxForm((prev) => ({ ...prev, endTime: e.target.value }))}
                        className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] text-[#929B95]">Duration (Mins)</label>
                        <button
                          type="button"
                          onClick={() => {
                            if (!txForm.startTime || !txForm.endTime) return
                            const mins = Math.max(1, Math.round((new Date(txForm.endTime).getTime() - new Date(txForm.startTime).getTime()) / 60000))
                            setTxForm((prev) => ({ ...prev, durationMinutes: String(mins) }))
                          }}
                          className="text-[10px] text-[#B6F36B] hover:underline flex items-center gap-0.5"
                        >
                          <Calculator className="w-3 h-3" /> Calc
                        </button>
                      </div>
                      <Input
                        type="number"
                        min="0"
                        value={txForm.durationMinutes}
                        onChange={(e) => setTxForm((prev) => ({ ...prev, durationMinutes: e.target.value }))}
                        className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                      />
                    </div>
                  </div>
                )}

                {txForm.type === 'BOOKING_ADVANCE' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="text-[11px] text-[#929B95] block mb-1">
                        Duration (Minutes)
                      </label>
                      <Input
                        type="number"
                        min="0"
                        value={txForm.durationMinutes}
                        onChange={(e) => setTxForm((prev) => ({ ...prev, durationMinutes: e.target.value }))}
                        className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Customer & Staff */}
              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-3">
                <div className="font-semibold text-[#F4F1E8] text-xs flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Customer &amp; Partner Starting
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Customer Name
                    </label>
                    <Input
                      value={txForm.customerName}
                      onChange={(e) => setTxForm((prev) => ({ ...prev, customerName: e.target.value }))}
                      placeholder="Customer name"
                      className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Customer Phone
                    </label>
                    <Input
                      value={txForm.customerPhone}
                      onChange={(e) => setTxForm((prev) => ({ ...prev, customerPhone: e.target.value }))}
                      placeholder="Phone number"
                      className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Partner Starting
                    </label>
                    <Input
                      value={txForm.partnerStarting}
                      onChange={(e) => setTxForm((prev) => ({ ...prev, partnerStarting: e.target.value }))}
                      placeholder="Staff / Partner name"
                      className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                    />
                  </div>
                </div>
              </div>

              {/* Financials & Status */}
              <div className="p-3.5 rounded-xl bg-[#080A0A] border border-white/10 space-y-3">
                <div className="font-semibold text-[#F4F1E8] text-xs flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-[#D6B36A]" />
                    Amounts &amp; Payment
                  </div>
                  {txForm.type !== 'BOOKING_ADVANCE' && (
                    <button
                      type="button"
                      onClick={() => {
                        const net = Math.max(0, Number(txForm.grossAmount || 0) - Number(txForm.discountAmount || 0))
                        setTxForm((prev) => ({ ...prev, netAmount: net.toFixed(2) }))
                      }}
                      className="text-[10px] text-[#D6B36A] hover:underline flex items-center gap-1"
                    >
                      <Calculator className="w-3 h-3" /> Net = Gross - Discount
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {txForm.type !== 'BOOKING_ADVANCE' && (
                    <>
                      <div>
                        <label className="text-[11px] text-[#929B95] block mb-1">
                          Gross Amount (₹)
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={txForm.grossAmount}
                          onChange={(e) => setTxForm((prev) => ({ ...prev, grossAmount: e.target.value }))}
                          className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-[#929B95] block mb-1">
                          Discount (₹)
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={txForm.discountAmount}
                          onChange={(e) => setTxForm((prev) => ({ ...prev, discountAmount: e.target.value }))}
                          className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                        />
                      </div>
                    </>
                  )}
                  <div>
                    <label className="text-[11px] text-[#B6F36B] block mb-1 font-semibold">
                      Final / Net Amount (₹)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={txForm.netAmount}
                      onChange={(e) => setTxForm((prev) => ({ ...prev, netAmount: e.target.value }))}
                      className="bg-[#111615] border-[#B6F36B]/30 text-xs font-mono font-bold text-[#F4F1E8] h-9"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Payment Method
                    </label>
                    <select
                      value={txForm.paymentMethod}
                      onChange={(e) => setTxForm((prev) => ({ ...prev, paymentMethod: e.target.value }))}
                      className="w-full h-9 rounded-md bg-[#111615] border border-white/10 px-3 text-xs text-[#F4F1E8]"
                    >
                      <option value="CASH">CASH</option>
                      <option value="UPI">UPI</option>
                      <option value="CARD">CARD</option>
                      <option value="RAZORPAY">RAZORPAY</option>
                      <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-[#929B95] block mb-1">
                      Payment Status
                    </label>
                    <select
                      value={txForm.status}
                      onChange={(e) => setTxForm((prev) => ({ ...prev, status: e.target.value }))}
                      className="w-full h-9 rounded-md bg-[#111615] border border-white/10 px-3 text-xs text-[#F4F1E8]"
                    >
                      <option value="PAID">PAID</option>
                      <option value="PENDING">PENDING</option>
                      <option value="UNPAID">UNPAID</option>
                      <option value="REFUNDED">REFUNDED</option>
                      <option value="PARTIALLY_REFUNDED">PARTIALLY_REFUNDED</option>
                      <option value="FAILED">FAILED</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-[11px] font-medium text-[#929B95] block mb-1.5">
                  Notes / Remarks
                </label>
                <textarea
                  rows={2}
                  value={txForm.notes}
                  onChange={(e) => setTxForm((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Transaction notes..."
                  className="w-full rounded-md bg-[#080A0A] border border-white/10 px-3 py-2 text-xs text-[#F4F1E8] placeholder:text-[#929B95]/50 focus:outline-none focus:border-[#B6F36B]/50"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    const item = editingTx
                    setEditingTx(null)
                    setDeleteTarget({ kind: 'tx', item })
                  }}
                  className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs h-9"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                  Delete
                </Button>

                <div className="flex items-center gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingTx(null)}
                    disabled={txSaving}
                    className="border-white/10 text-[#929B95] hover:text-[#F4F1E8] text-xs h-9"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={txSaving}
                    className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold text-xs h-9 px-4"
                  >
                    <Save className="w-3.5 h-3.5 mr-1.5" />
                    {txSaving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>

      {/* Edit Shift Closure Dialog */}
      <Dialog open={!!editingShift} onOpenChange={(open) => !open && setEditingShift(null)}>
        {editingShift && (
          <DialogContent className="bg-[#111615] border-white/10 text-[#F4F1E8] max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold font-space-grotesk text-[#F4F1E8] flex items-center gap-2">
                <Pencil className="w-4 h-4 text-[#B6F36B]" />
                Edit Shift Closure: {shiftForm.shiftRef || shiftForm.date}
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={handleSaveShiftEdit} className="space-y-4 pt-2 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#080A0A] border border-white/10">
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Status</label>
                  <div className="flex items-center gap-1 p-1 bg-[#111615] rounded-lg border border-white/10">
                    <button
                      type="button"
                      onClick={() => setShiftForm((prev) => ({ ...prev, isOpen: true }))}
                      className={`flex-1 py-1 rounded text-[11px] font-semibold ${shiftForm.isOpen ? 'bg-[#B6F36B] text-black' : 'text-[#929B95]'}`}
                    >
                      Running
                    </button>
                    <button
                      type="button"
                      onClick={() => setShiftForm((prev) => ({ ...prev, isOpen: false }))}
                      className={`flex-1 py-1 rounded text-[11px] font-semibold ${!shiftForm.isOpen ? 'bg-white/20 text-[#F4F1E8]' : 'text-[#929B95]'}`}
                    >
                      Closed
                    </button>
                  </div>
                </div>
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Shift Reference</label>
                  <Input
                    value={shiftForm.shiftRef}
                    onChange={(e) => setShiftForm((prev) => ({ ...prev, shiftRef: e.target.value }))}
                    className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Date</label>
                  <Input
                    type="date"
                    value={shiftForm.date}
                    onChange={(e) => setShiftForm((prev) => ({ ...prev, date: e.target.value }))}
                    className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#080A0A] border border-white/10">
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Started At</label>
                  <Input
                    type="datetime-local"
                    value={shiftForm.startedAt}
                    onChange={(e) => setShiftForm((prev) => ({ ...prev, startedAt: e.target.value }))}
                    className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Ended At</label>
                  <Input
                    type="datetime-local"
                    value={shiftForm.endedAt}
                    onChange={(e) => setShiftForm((prev) => ({ ...prev, endedAt: e.target.value }))}
                    disabled={shiftForm.isOpen}
                    className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Duration (Hours)</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={shiftForm.durationHours}
                    onChange={(e) => setShiftForm((prev) => ({ ...prev, durationHours: e.target.value }))}
                    className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#080A0A] border border-white/10">
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Started By</label>
                  <Input
                    value={shiftForm.startedBy}
                    onChange={(e) => setShiftForm((prev) => ({ ...prev, startedBy: e.target.value }))}
                    className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Ended By</label>
                  <Input
                    value={shiftForm.endedBy}
                    onChange={(e) => setShiftForm((prev) => ({ ...prev, endedBy: e.target.value }))}
                    className="bg-[#111615] border-white/10 text-xs text-[#F4F1E8] h-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#080A0A] border border-white/10">
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Total Revenue (₹)</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={shiftForm.totalRevenue}
                    onChange={(e) => setShiftForm((prev) => ({ ...prev, totalRevenue: e.target.value }))}
                    className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-emerald-400 block mb-1">Cash Revenue (₹)</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={shiftForm.cashRevenue}
                    onChange={(e) => setShiftForm((prev) => ({ ...prev, cashRevenue: e.target.value }))}
                    className="bg-[#111615] border-white/10 text-xs font-mono text-emerald-400 h-9"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#D6B36A] block mb-1">Online Revenue (₹)</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={shiftForm.onlineRevenue}
                    onChange={(e) => setShiftForm((prev) => ({ ...prev, onlineRevenue: e.target.value }))}
                    className="bg-[#111615] border-white/10 text-xs font-mono text-[#D6B36A] h-9"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Closing Cash (₹)</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={shiftForm.closingCash}
                    onChange={(e) => setShiftForm((prev) => ({ ...prev, closingCash: e.target.value }))}
                    className="bg-[#111615] border-white/10 text-xs font-mono text-[#F4F1E8] h-9"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-[#929B95] block mb-1">Shift Notes</label>
                <textarea
                  rows={2}
                  value={shiftForm.notes}
                  onChange={(e) => setShiftForm((prev) => ({ ...prev, notes: e.target.value }))}
                  className="w-full rounded-md bg-[#080A0A] border border-white/10 px-3 py-2 text-xs text-[#F4F1E8]"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    const item = editingShift
                    setEditingShift(null)
                    setDeleteTarget({ kind: 'shift', item })
                  }}
                  className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs h-9"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                  Delete Shift
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingShift(null)}
                    className="border-white/10 text-[#929B95] text-xs h-9"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={shiftSaving}
                    className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold text-xs h-9 px-4"
                  >
                    <Save className="w-3.5 h-3.5 mr-1.5" />
                    {shiftSaving ? 'Saving...' : 'Save Shift'}
                  </Button>
                </div>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="bg-[#111615] border-red-500/30 text-[#F4F1E8] max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-bold font-space-grotesk text-red-400 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
              Confirm Deletion
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2 text-xs">
            <p className="text-[#929B95]">
              Are you sure you want to permanently delete{' '}
              <span className="text-[#F4F1E8] font-mono font-bold">
                {deleteTarget?.item?.ref || deleteTarget?.item?.shiftRef || deleteTarget?.item?.date}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="border-white/10 text-[#929B95] text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="bg-red-500 hover:bg-red-600 text-white font-semibold text-xs"
              >
                {deleting ? 'Deleting...' : 'Yes, Delete'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
