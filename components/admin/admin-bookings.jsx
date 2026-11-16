"use client"

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Search,
  MoreVertical,
  Eye,
  Check,
  X,
  RefreshCw,
  PhoneCall,
  Calendar,
  Clock,
  User,
  Users,
  CreditCard,
  AlertTriangle,
  Table2,
} from 'lucide-react'
import { toast } from 'sonner'

export default function AdminBookings() {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage] = useState(12)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedBooking, setSelectedBooking] = useState(null)

  // Advance / Phone Booking modal state
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false)
  const [advanceSubmitting, setAdvanceSubmitting] = useState(false)
  const [tables, setTables] = useState([])
  const [savedClients, setSavedClients] = useState([])
  const [advanceDate, setAdvanceDate] = useState(() => {
    return new Date().toISOString().slice(0, 10)
  })
  const [advanceTableId, setAdvanceTableId] = useState('')
  const [advanceStartTime, setAdvanceStartTime] = useState('18:00')
  const [advanceDuration, setAdvanceDuration] = useState('1')
  const [advanceCustomerName, setAdvanceCustomerName] = useState('')
  const [advanceCustomerPhone, setAdvanceCustomerPhone] = useState('')
  const [advanceCustomerEmail, setAdvanceCustomerEmail] = useState('')
  const [advanceCustomPrice, setAdvanceCustomPrice] = useState('')
  const [advanceAmount, setAdvanceAmount] = useState('0')
  const [advancePaymentMethod, setAdvancePaymentMethod] = useState('UPI')
  const [advanceNotes, setAdvanceNotes] = useState('')
  const [advancePartnerStarting, setAdvancePartnerStarting] = useState('')
  const [employees, setEmployees] = useState([])
  const [dayScheduleBookings, setDayScheduleBookings] = useState([])
  const [loadingSchedule, setLoadingSchedule] = useState(false)

  const fetchBookings = useCallback(async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/bookings')
      if (!res.ok) throw new Error('Failed to load bookings')
      const data = await res.json()
      const list = Array.isArray(data) ? data : data.bookings || []
      setBookings(list)
    } catch (err) {
      console.error('Error loading bookings:', err)
      toast.error('Failed to load bookings')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchBookings()
  }, [fetchBookings])

  const filteredBookings = bookings.filter((booking) => {
    const tableName = booking.table?.name || ''
    const matchesSearch =
      String(booking.customerName || '')
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      String(booking.phone || '').includes(searchTerm) ||
      String(booking.bookingRef || '')
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      tableName.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus =
      statusFilter === 'all' || booking.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / itemsPerPage))
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const currentBookings = filteredBookings.slice(startIndex, endIndex)

  const getStatusColor = (status) => {
    switch (status) {
      case 'CONFIRMED':
      case 'CHECKED_IN':
        return 'bg-green-500/20 text-green-400 border-green-500/30'
      case 'PENDING_PAYMENT':
        return 'bg-amber-400/20 text-amber-300 border-amber-400/30'
      case 'CANCELLED':
      case 'EXPIRED':
        return 'bg-red-500/20 text-red-400 border-red-500/30'
      case 'COMPLETED':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
    }
  }

  const getPaymentStatusColor = (status) => {
    switch (status) {
      case 'PAID':
        return 'bg-green-500/20 text-green-400'
      case 'UNPAID':
        return 'bg-red-500/20 text-red-400'
      case 'REFUNDED':
        return 'bg-yellow-500/20 text-yellow-400'
      default:
        return 'bg-gray-500/20 text-gray-400'
    }
  }

  const handleStatusChange = async (bookingId, newStatus) => {
    try {
      const res = await fetch('/api/admin/bookings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, status: newStatus }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update status')
      toast.success(
        newStatus === 'CONFIRMED'
          ? 'Booking approved & table reserved!'
          : `Booking marked as ${newStatus}`
      )
      fetchBookings()
    } catch (err) {
      toast.error(err.message)
    }
  }

  // Load tables & clients
  useEffect(() => {
    fetch('/api/tables')
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : data.tables || []
        setTables(list)
        if (list.length > 0 && !advanceTableId) {
          setAdvanceTableId(list[0].id)
        }
      })
      .catch(() => {})

    fetch('/api/admin/customers')
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : data.customers || []
        setSavedClients(list)
      })
      .catch(() => {})

    fetch('/api/admin/employees')
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : data.employees || []
        const formatted = list.map((e) => ({
          id: e.id,
          name: e.user?.name || e.name || 'Staff',
          role: e.user?.role || e.role || 'Staff',
        }))
        setEmployees(formatted)
      })
      .catch(() => {})
  }, [advanceTableId])

  // Fetch real-time schedule for selected date
  useEffect(() => {
    if (!advanceDate) return
    let active = true
    setLoadingSchedule(true)
    fetch(`/api/tables?date=${advanceDate}`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return
        if (d.allDayBookings) {
          setDayScheduleBookings(d.allDayBookings)
        }
        if (d.tables && d.tables.length > 0) {
          setTables(d.tables)
          if (!advanceTableId) setAdvanceTableId(d.tables[0].id)
        }
      })
      .catch((err) => console.error('Error fetching schedule:', err))
      .finally(() => {
        if (active) setLoadingSchedule(false)
      })

    return () => {
      active = false
    }
  }, [advanceDate, advanceTableId])

  const targetAdvanceTableId = advanceTableId || tables[0]?.id
  const selectedAdvanceTable =
    tables.find((t) => t.id === targetAdvanceTableId) || tables[0]
  const advanceHourlyRate = Number(selectedAdvanceTable?.hourlyRate || 200)
  const advanceCalculatedTotal = Number(
    ((parseFloat(advanceDuration) || 1) * advanceHourlyRate).toFixed(2)
  )
  const advanceFinalTotal =
    advanceCustomPrice !== '' && !Number.isNaN(Number(advanceCustomPrice))
      ? Number(advanceCustomPrice)
      : advanceCalculatedTotal

  // Filter schedule for the selected table on this day
  const currentTableScheduleBookings = dayScheduleBookings.filter(
    (b) => b.tableId === targetAdvanceTableId
  )

  // Check if current chosen time slot conflicts with any existing booking
  const selectedAdvanceConflict = (() => {
    if (!advanceStartTime || !advanceDuration) return null
    const [sh, sm] = advanceStartTime.split(':').map(Number)
    const durHours = parseFloat(advanceDuration) || 1
    const endTotalMins = (sh || 0) * 60 + (sm || 0) + Math.round(durHours * 60)
    const endH = Math.floor(endTotalMins / 60) % 24
    const endM = endTotalMins % 60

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

    return (
      currentTableScheduleBookings.find((b) => overlaps(b.startTime, b.endTime)) || null
    )
  })()

  const handleSelectSavedClient = (client) => {
    if (!client) return
    setAdvanceCustomerName(client.name || '')
    setAdvanceCustomerPhone(client.phone || '')
    setAdvanceCustomerEmail(client.email || '')
  }

  const closeAdvanceModal = () => {
    setAdvanceModalOpen(false)
    setAdvanceCustomerName('')
    setAdvanceCustomerPhone('')
    setAdvanceCustomerEmail('')
    setAdvanceCustomPrice('')
    setAdvanceAmount('0')
    setAdvancePartnerStarting('')
    setAdvanceNotes('')
  }

  const handleSaveAdvanceBooking = async () => {
    const targetTableId = targetAdvanceTableId
    if (!targetTableId) {
      toast.error('Please select a table')
      return
    }
    if (!advanceCustomerName.trim() || !advanceCustomerPhone.trim()) {
      toast.error('Customer Name and Phone Number are required for phone reservations')
      return
    }

    if (selectedAdvanceConflict) {
      toast.error(
        `Conflict: ${selectedAdvanceTable?.name} is already booked from ${selectedAdvanceConflict.startTime} to ${selectedAdvanceConflict.endTime} by ${selectedAdvanceConflict.customerName}`
      )
      return
    }

    try {
      setAdvanceSubmitting(true)
      const res = await fetch('/api/admin/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE_FUTURE_BOOKING',
          tableId: targetTableId,
          date: advanceDate,
          startTime: advanceStartTime,
          durationHours: parseFloat(advanceDuration) || 1,
          totalAmount: advanceCustomPrice !== '' ? Number(advanceCustomPrice) : null,
          advanceAmount: parseFloat(advanceAmount) || 0,
          customerName: advanceCustomerName,
          phone: advanceCustomerPhone,
          email: advanceCustomerEmail,
          paymentMethod: advancePaymentMethod,
          partnerStartedBy: advancePartnerStarting,
          notes: advanceNotes,
        }),
      })

      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to create booking')

      toast.success(
        `Phone reservation confirmed for ${advanceCustomerName} on ${new Date(advanceDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} at ${advanceStartTime}!`
      )

      closeAdvanceModal()
      fetchBookings()

      fetch(`/api/tables?date=${advanceDate}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.allDayBookings) setDayScheduleBookings(d.allDayBookings)
        })
        .catch(() => {})
    } catch (err) {
      toast.error(err.message || 'Error creating advance booking')
    } finally {
      setAdvanceSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-space-grotesk text-[#F4F1E8]">
            Bookings
          </h1>
          <p className="text-[#929B95] mt-1">
            Live table reservations, holds, and check-ins
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setAdvanceModalOpen(true)}
            className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold shadow-lg shadow-[#B6F36B]/20"
          >
            <PhoneCall className="w-4 h-4 mr-2" />
            + Advance / Phone Booking
          </Button>
          <Button
            variant="outline"
            onClick={fetchBookings}
            className="border-white/15 text-[#F4F1E8] hover:bg-white/10"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="bg-[#111615] border-white/10">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#929B95]" />
              <Input
                placeholder="Search by customer name, phone, booking ref, or table..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-[#080A0A] border-white/20 text-[#F4F1E8] placeholder:text-[#929B95]"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-[200px] bg-[#080A0A] border-white/20 text-[#F4F1E8]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent className="bg-[#111615] border-white/20">
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="PENDING_PAYMENT">Pending Approval (WhatsApp)</SelectItem>
                <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                <SelectItem value="CHECKED_IN">Checked In</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Bookings Table */}
      <Card className="bg-[#111615] border-white/10">
        <CardContent className="p-6">
          {loading ? (
            <div className="text-center py-8 text-[#929B95]">Loading...</div>
          ) : currentBookings.length === 0 ? (
            <div className="text-center py-8 text-[#929B95]">
              No bookings found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/10">
                    <TableHead className="text-[#929B95]">Booking Ref</TableHead>
                    <TableHead className="text-[#929B95]">Customer</TableHead>
                    <TableHead className="text-[#929B95]">Table</TableHead>
                    <TableHead className="text-[#929B95]">Date &amp; Time</TableHead>
                    <TableHead className="text-[#929B95]">Duration</TableHead>
                    <TableHead className="text-[#929B95]">Status</TableHead>
                    <TableHead className="text-[#929B95]">Payment</TableHead>
                    <TableHead className="text-[#929B95]">Amount</TableHead>
                    <TableHead className="text-[#929B95]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {currentBookings.map((booking) => (
                    <TableRow key={booking.id} className="border-white/10">
                      <TableCell className="text-[#F4F1E8] font-mono text-xs">
                        {booking.bookingRef || booking.id.slice(-8)}
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-[#F4F1E8] font-medium">
                            {booking.customerName}
                          </p>
                          <p className="text-xs text-[#929B95]">{booking.phone}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-[#F4F1E8]">
                        {booking.table?.name || 'Table'} ({booking.table?.type || ''})
                      </TableCell>
                      <TableCell className="text-[#F4F1E8] text-xs">
                        {new Date(booking.bookingDate).toLocaleDateString('en-IN')}
                        <br />
                        <span className="text-[#929B95]">
                          {booking.startTime} – {booking.endTime}
                        </span>
                      </TableCell>
                      <TableCell className="text-[#F4F1E8]">
                        {Number(booking.durationHours || 1)}h
                      </TableCell>
                      <TableCell>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusColor(
                            booking.status
                          )}`}
                        >
                          {booking.status === 'PENDING_PAYMENT' ? 'Pending Approval' : booking.status}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium ${getPaymentStatusColor(
                            booking.paymentStatus
                          )}`}
                        >
                          {booking.paymentStatus}
                        </span>
                      </TableCell>
                      <TableCell className="text-[#B6F36B] font-semibold">
                        ₹{Number(booking.totalAmount || 0).toLocaleString('en-IN')}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          {booking.status === 'PENDING_PAYMENT' && (
                            <Button
                              size="sm"
                              onClick={() => handleStatusChange(booking.id, 'CONFIRMED')}
                              className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold h-7 px-2.5 text-xs shadow-sm"
                              title="Approve booking and mark table confirmed"
                            >
                              <Check className="w-3.5 h-3.5 mr-1" />
                              Approve
                            </Button>
                          )}
                          {booking.phone && (
                            <a
                              href={`https://wa.me/91${String(booking.phone).replace(/\D/g, '')}?text=${encodeURIComponent(
                                `Hello ${booking.customerName}, regarding your table booking #${booking.bookingRef?.slice(-8)?.toUpperCase() || booking.id.slice(-8)} at The Cartel Club:`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-1 rounded bg-green-500/10 text-green-400 hover:bg-green-500/20 text-xs font-medium border border-green-500/30"
                              title="Chat on WhatsApp"
                            >
                              WhatsApp
                            </a>
                          )}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-[#929B95] hover:text-[#F4F1E8] h-7 w-7 p-0"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="bg-[#111615] border-white/20">
                              <DropdownMenuItem
                                onClick={() => setSelectedBooking(booking)}
                                className="text-[#F4F1E8] hover:bg-white/10"
                              >
                                <Eye className="w-4 h-4 mr-2" />
                                View Details
                              </DropdownMenuItem>
                              {booking.status === 'PENDING_PAYMENT' && (
                                <DropdownMenuItem
                                  onClick={() =>
                                    handleStatusChange(booking.id, 'CONFIRMED')
                                  }
                                  className="text-green-400 hover:bg-green-500/10"
                                >
                                  <Check className="w-4 h-4 mr-2" />
                                  Approve &amp; Confirm
                                </DropdownMenuItem>
                              )}
                              {booking.status === 'CONFIRMED' && (
                                <DropdownMenuItem
                                  onClick={() =>
                                    handleStatusChange(booking.id, 'CHECKED_IN')
                                  }
                                  className="text-[#B6F36B] hover:bg-white/10"
                                >
                                  <Check className="w-4 h-4 mr-2" />
                                  Mark Checked In
                                </DropdownMenuItem>
                              )}
                              {booking.status !== 'CANCELLED' &&
                                booking.status !== 'COMPLETED' && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      handleStatusChange(booking.id, 'CANCELLED')
                                    }
                                    className="text-red-400 hover:bg-red-500/10"
                                  >
                                    <X className="w-4 h-4 mr-2" />
                                    Cancel Booking
                                  </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Booking Details Dialog */}
      <Dialog
        open={!!selectedBooking}
        onOpenChange={() => setSelectedBooking(null)}
      >
        <DialogContent className="bg-[#111615] border-white/20 text-[#F4F1E8]">
          <DialogHeader>
            <DialogTitle>Booking Details</DialogTitle>
          </DialogHeader>
          {selectedBooking && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-[#929B95]">Booking Reference</p>
                  <p className="font-mono font-medium">
                    {selectedBooking.bookingRef}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#929B95]">Customer Name</p>
                  <p className="font-medium">{selectedBooking.customerName}</p>
                </div>
                <div>
                  <p className="text-xs text-[#929B95]">Phone</p>
                  <p className="font-medium">{selectedBooking.phone}</p>
                </div>
                <div>
                  <p className="text-xs text-[#929B95]">Email</p>
                  <p className="font-medium">{selectedBooking.email || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-[#929B95]">Table</p>
                  <p className="font-medium">
                    {selectedBooking.table?.name} ({selectedBooking.table?.type})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#929B95]">Date &amp; Time</p>
                  <p className="font-medium">
                    {new Date(selectedBooking.bookingDate).toLocaleDateString('en-IN')}{' '}
                    ({selectedBooking.startTime} – {selectedBooking.endTime})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#929B95]">Duration</p>
                  <p className="font-medium">
                    {Number(selectedBooking.durationHours || 1)} Hours
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#929B95]">Total Amount</p>
                  <p className="font-bold text-[#B6F36B]">
                    ₹{Number(selectedBooking.totalAmount || 0)}
                  </p>
                </div>
                {selectedBooking.partnerStartedBy && (
                  <div>
                    <p className="text-xs text-[#929B95]">Partner Starting</p>
                    <p className="font-medium text-amber-300">
                      👤 {selectedBooking.partnerStartedBy}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Advance / Phone Booking Dialog */}
      <Dialog
        open={advanceModalOpen}
        onOpenChange={(open) => {
          if (!open) closeAdvanceModal()
          else setAdvanceModalOpen(true)
        }}
      >
        <DialogContent className="bg-[#111615] border-white/20 text-[#F4F1E8] max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold font-space-grotesk text-[#F4F1E8]">
              <PhoneCall className="w-5 h-5 text-[#B6F36B]" />
              New Advance / Phone Booking
            </DialogTitle>
            <p className="text-xs text-[#929B95]">
              Reserve any table in advance for phone callers or offline bookings. Instantly locks the slot and prevents duplicate bookings.
            </p>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {/* Row 1: Date & Table */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[#929B95] flex items-center gap-1.5 mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Booking Date
                </label>
                <Input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={advanceDate}
                  onChange={(e) => setAdvanceDate(e.target.value)}
                  className="bg-[#080A0A] border-white/15 text-[#F4F1E8]"
                />
                <div className="flex gap-1.5 mt-1.5">
                  {['Today', 'Tomorrow', 'Day After'].map((label, idx) => {
                    const d = new Date()
                    d.setDate(d.getDate() + idx)
                    const iso = d.toISOString().slice(0, 10)
                    const isActive = advanceDate === iso
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setAdvanceDate(iso)}
                        className={`px-2 py-0.5 rounded text-[10px] transition-colors ${
                          isActive
                            ? 'bg-[#B6F36B] text-black font-semibold'
                            : 'bg-white/5 text-[#929B95] hover:bg-white/10'
                        }`}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-[#929B95] flex items-center gap-1.5 mb-1.5">
                  <Table2 className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Table to Reserve
                </label>
                <select
                  value={targetAdvanceTableId || ''}
                  onChange={(e) => setAdvanceTableId(e.target.value)}
                  className="w-full h-9 rounded-md bg-[#080A0A] border border-white/15 px-3 text-sm text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-[#B6F36B]"
                >
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — ₹{t.hourlyRate}/hr
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-[#929B95] mt-1.5">
                  Locks this table so online bookings cannot take the same slot
                </p>
              </div>
            </div>

            {/* Live Table Schedule on Selected Date */}
            <div className="p-3 rounded-lg bg-[#080A0A] border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Schedule on {new Date(advanceDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} for {selectedAdvanceTable?.name}:
                </span>
                {loadingSchedule ? (
                  <span className="text-[10px] text-[#929B95] animate-pulse">Checking schedule...</span>
                ) : (
                  <span className="text-[10px] text-[#929B95]">
                    {currentTableScheduleBookings.length} booking{currentTableScheduleBookings.length === 1 ? '' : 's'} today
                  </span>
                )}
              </div>

              {currentTableScheduleBookings.length === 0 ? (
                <div className="p-2 rounded bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>All time slots are open on this table for this day.</span>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {currentTableScheduleBookings.map((b) => (
                    <div
                      key={b.id}
                      className="p-2 rounded bg-red-500/10 border border-red-500/25 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-red-400">{b.startTime} – {b.endTime}</span>
                        <span className="text-[#F4F1E8] font-medium">👤 {b.customerName}</span>
                        {b.phone && <span className="text-[#929B95] font-mono text-[11px]">({b.phone})</span>}
                      </div>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-500/20 text-red-300">
                        Booked
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Row 2: Time Slot & Duration */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Start Time &amp; Duration
                </span>
                <span className="text-xs text-[#B6F36B] font-medium">
                  {advanceDuration} hr{Number(advanceDuration) > 1 ? 's' : ''} slot
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Start Time</label>
                  <Input
                    type="time"
                    value={advanceStartTime}
                    onChange={(e) => setAdvanceStartTime(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">Select Duration</label>
                  <div className="flex flex-wrap gap-1.5">
                    {[0.5, 1, 1.5, 2, 2.5, 3, 4].map((h) => {
                      const isActive = Math.abs(Number(advanceDuration) - h) < 0.05
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setAdvanceDuration(String(h))}
                          className={`px-2.5 py-1.5 rounded text-xs transition-colors ${
                            isActive
                              ? 'bg-[#B6F36B] text-black font-semibold'
                              : 'bg-white/5 text-[#929B95] hover:bg-white/10 hover:text-[#F4F1E8]'
                          }`}
                        >
                          {h === 0.5 ? '30 min' : `${h}h`}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Slot Conflict Banner if overlapping */}
            {selectedAdvanceConflict && (
              <div className="p-3.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-300 space-y-1.5 animate-pulse">
                <div className="font-bold text-red-400 flex items-center gap-1.5 text-sm">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  Table Slot Conflict Detected!
                </div>
                <p className="text-xs text-[#F4F1E8]">
                  <strong className="text-white">{selectedAdvanceTable?.name}</strong> is ALREADY booked on{' '}
                  <strong>{new Date(advanceDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</strong> from{' '}
                  <span className="text-amber-300 font-mono font-bold">{selectedAdvanceConflict.startTime} to {selectedAdvanceConflict.endTime}</span>.
                </p>
                <div className="flex items-center gap-2 pt-1 text-[11px]">
                  <span className="text-[#929B95]">Reserved Person:</span>
                  <span className="text-white font-semibold">👤 {selectedAdvanceConflict.customerName}</span>
                  {selectedAdvanceConflict.phone && (
                    <span className="font-mono text-[#B6F36B]">📞 {selectedAdvanceConflict.phone}</span>
                  )}
                </div>
              </div>
            )}

            {/* Partner Starting (Handled By Employee / Partner) */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-2">
              <label className="text-xs font-semibold text-[#F4F1E8] flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Partner Starting
                </span>
                <span className="text-[10px] text-[#929B95] font-normal">Active employees &amp; partners</span>
              </label>
              <select
                value={advancePartnerStarting}
                onChange={(e) => setAdvancePartnerStarting(e.target.value)}
                className="w-full h-9 rounded-md bg-[#111615] border border-white/15 px-3 text-xs text-[#F4F1E8] focus:outline-none focus:ring-1 focus:ring-[#B6F36B]"
              >
                <option value="">-- Select Partner Starting (Staff / Partner) --</option>
                {employees.map((emp) => (
                  <option key={emp.id || emp.name} value={emp.name}>
                    {emp.name} ({emp.role || 'Staff'})
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-[#929B95]">
                Select which partner or staff member is taking this advance phone booking
              </p>
            </div>

            {/* Row 3: Caller Customer Info */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Caller Details (Customer Info)
                </span>
                <span className="text-[10px] text-[#929B95]">Auto-links loyalty profile</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">
                    Caller Name <span className="text-red-400">*</span>
                  </label>
                  <Input
                    placeholder="e.g. Vikram Singh"
                    value={advanceCustomerName}
                    onChange={(e) => setAdvanceCustomerName(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">
                    Phone Number <span className="text-red-400">*</span>
                  </label>
                  <Input
                    placeholder="e.g. 9876543210"
                    value={advanceCustomerPhone}
                    onChange={(e) => setAdvanceCustomerPhone(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                </div>
              </div>

              {savedClients.length > 0 && (
                <div>
                  <span className="text-[10px] text-[#929B95] block mb-1">
                    Regular caller? Click to auto-fill:
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                    {savedClients.slice(0, 8).map((client) => (
                      <button
                        key={client.id}
                        type="button"
                        onClick={() => handleSelectSavedClient(client)}
                        className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                          advanceCustomerName === client.name
                            ? 'bg-[#B6F36B] text-black font-semibold'
                            : 'bg-white/5 text-[#929B95] hover:bg-white/10 hover:text-[#F4F1E8]'
                        }`}
                      >
                        {client.name} {client.phone ? `(${client.phone.slice(-4)})` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Row 4: Total & Advance Payment */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Total Price &amp; Advance Payment
                </span>
                <span className="text-xs font-bold text-[#B6F36B]">
                  Estimated: ₹{advanceCalculatedTotal}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">
                    Booking Total Price (₹)
                  </label>
                  <Input
                    type="number"
                    placeholder={`Calculated: ₹${advanceCalculatedTotal}`}
                    value={advanceCustomPrice}
                    onChange={(e) => setAdvanceCustomPrice(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                  <p className="text-[10px] text-[#929B95] mt-1">
                    Leave blank to use standard rate (₹{advanceHourlyRate}/hr)
                  </p>
                </div>

                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">
                    Advance Payment Received (₹)
                  </label>
                  <Input
                    type="number"
                    value={advanceAmount}
                    onChange={(e) => setAdvanceAmount(e.target.value)}
                    className="bg-[#111615] border-white/15 text-[#F4F1E8] text-sm"
                  />
                  <div className="flex gap-1.5 mt-1.5">
                    {[
                      { label: '₹0 (Pay at club)', val: '0' },
                      { label: '₹100', val: '100' },
                      { label: '₹200', val: '200' },
                      { label: `Full (₹${advanceFinalTotal})`, val: String(advanceFinalTotal) },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setAdvanceAmount(opt.val)}
                        className={`px-2 py-0.5 rounded text-[10px] transition-colors ${
                          advanceAmount === opt.val
                            ? 'bg-[#B6F36B] text-black font-semibold'
                            : 'bg-white/5 text-[#929B95] hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {Number(advanceAmount) > 0 && (
                <div>
                  <label className="text-[11px] text-[#929B95] block mb-1">
                    Advance Payment Mode
                  </label>
                  <select
                    value={advancePaymentMethod}
                    onChange={(e) => setAdvancePaymentMethod(e.target.value)}
                    className="w-full h-8 rounded-md bg-[#111615] border border-white/15 px-3 text-xs text-[#F4F1E8]"
                  >
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="CASH">CASH</option>
                    <option value="CARD">Credit / Debit Card</option>
                  </select>
                </div>
              )}
            </div>

            {/* Row 5: Notes */}
            <div>
              <label className="text-xs font-medium text-[#929B95] block mb-1">
                Call / Special Request Notes
              </label>
              <Input
                placeholder="e.g. Phone booking via Aman — VIP cues requested, will arrive 5 mins early"
                value={advanceNotes}
                onChange={(e) => setAdvanceNotes(e.target.value)}
                className="bg-[#080A0A] border-white/15 text-[#F4F1E8] text-sm"
              />
            </div>

            {/* Bottom Summary & Actions */}
            <div className="p-3 rounded-lg bg-[#080A0A] border border-[#B6F36B]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs text-[#929B95] block">Reservation Summary</span>
                <span className="text-base font-bold font-space-grotesk text-[#B6F36B]">
                  {selectedAdvanceTable?.name} &bull; {advanceDuration}h on {new Date(advanceDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} at {advanceStartTime}
                </span>
                <span className="text-xs text-[#929B95] block">
                  Total: ₹{advanceFinalTotal} {Number(advanceAmount) > 0 ? `(Advance: ₹${advanceAmount})` : '(Pay on arrival)'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeAdvanceModal}
                  className="border-white/15 text-[#929B95] hover:bg-white/10"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveAdvanceBooking}
                  disabled={advanceSubmitting || Boolean(selectedAdvanceConflict)}
                  className={`font-semibold shadow-lg ${
                    selectedAdvanceConflict
                      ? 'bg-red-500/25 text-red-300 border border-red-500/40 cursor-not-allowed hover:bg-red-500/25'
                      : 'bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black shadow-[#B6F36B]/20'
                  }`}
                >
                  {advanceSubmitting ? (
                    'Confirming...'
                  ) : selectedAdvanceConflict ? (
                    <>
                      <AlertTriangle className="w-4 h-4 mr-1.5 text-red-400" />
                      Slot Already Booked
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-1.5" />
                      Confirm &amp; Reserve Slot
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
