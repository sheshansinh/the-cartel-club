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
} from 'lucide-react'
import { toast } from 'sonner'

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
                    <th className="py-3 px-4 font-medium text-right">Inspect</th>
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
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedTx(tx)}
                            className="text-[#B6F36B] hover:text-[#B6F36B] hover:bg-[#B6F36B]/10 text-xs h-7 px-2"
                          >
                            View
                          </Button>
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
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(data.shifts || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-[#929B95]">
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

              <div className="flex justify-end pt-2">
                <Button
                  size="sm"
                  onClick={() => setSelectedTx(null)}
                  className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold text-xs"
                >
                  Close
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
