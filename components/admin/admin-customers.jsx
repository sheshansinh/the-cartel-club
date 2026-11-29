"use client"

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { Search, Mail, Phone, RefreshCw, Award, Eye, CheckCircle2, Clock, ShoppingCart, Calendar, Trophy } from 'lucide-react'
import { toast } from 'sonner'

export default function AdminCustomers() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage] = useState(12)

  // Customer Detail & Milestones Modal
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailData, setDetailData] = useState(null)

  const handleViewCustomer = async (customerId) => {
    try {
      setDetailOpen(true)
      setDetailLoading(true)
      setDetailData(null)
      const res = await fetch(`/api/admin/customers?id=${customerId}`, { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to load customer details')
      const json = await res.json()
      setDetailData(json)
    } catch (err) {
      toast.error(err.message || 'Failed to load customer details')
      setDetailOpen(false)
    } finally {
      setDetailLoading(false)
    }
  }

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/admin/customers')
      if (!res.ok) throw new Error('Failed to load customers')
      const data = await res.json()
      setCustomers(data.customers || [])
    } catch (err) {
      console.error('Error loading customers:', err)
      toast.error('Failed to load customers')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchCustomers()
  }, [fetchCustomers])

  const filteredCustomers = customers.filter(
    (customer) =>
      String(customer.name || '')
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      String(customer.email || '')
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      String(customer.phone || '').includes(searchTerm)
  )

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / itemsPerPage))
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const currentCustomers = filteredCustomers.slice(startIndex, endIndex)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-space-grotesk text-[#F4F1E8]">
            Customers Directory
          </h1>
          <p className="text-[#929B95] mt-1">
            Live customer profiles, playing hours, loyalty tiers, and lifetime spend
          </p>
        </div>
        <Button
          variant="outline"
          onClick={fetchCustomers}
          className="border-white/15 text-[#F4F1E8] hover:bg-white/10"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Card className="bg-[#111615] border-white/10">
        <CardContent className="p-6">
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#929B95]" />
            <Input
              placeholder="Search by name, email, or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-[#080A0A] border-white/20 text-[#F4F1E8] placeholder:text-[#929B95]"
            />
          </div>

          {loading ? (
            <div className="text-center py-8 text-[#929B95]">Loading...</div>
          ) : currentCustomers.length === 0 ? (
            <div className="text-center py-8 text-[#929B95]">
              No customer profiles found yet. Customers are created automatically on sign-in, booking, or walk-in session.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-white/10">
                  <TableHead className="text-[#929B95]">Customer</TableHead>
                  <TableHead className="text-[#929B95]">Contact</TableHead>
                  <TableHead className="text-[#929B95]">Total Hours (All-Time)</TableHead>
                  <TableHead className="text-[#929B95]">Loyalty Cycle &amp; Bonus</TableHead>
                  <TableHead className="text-[#929B95]">Total Visits</TableHead>
                  <TableHead className="text-[#929B95]">Total Spent</TableHead>
                  <TableHead className="text-[#929B95]">Last Activity</TableHead>
                  <TableHead className="text-[#929B95]">Joined</TableHead>
                  <TableHead className="text-[#929B95] text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentCustomers.map((customer) => (
                  <TableRow
                    key={customer.id}
                    onClick={() => handleViewCustomer(customer.id)}
                    className="border-white/10 hover:bg-white/[0.03] cursor-pointer transition"
                  >
                    <TableCell className="text-[#F4F1E8] font-medium">
                      <div>{customer.name}</div>
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-[#D6B36A] mt-0.5">
                        <Award className="w-3 h-3" />
                        {customer.membershipTier}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-[#929B95]">
                          <Mail className="w-3 h-3" />
                          {customer.email}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[#929B95]">
                          <Phone className="w-3 h-3" />
                          {customer.phone}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-sm font-bold text-[#F4F1E8]">
                        {customer.totalPlayingHours}h Total
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs text-[#F4F1E8] font-medium">
                        Cycle: <span className="text-[#B6F36B] font-bold">{customer.milestoneCycleHours ?? customer.totalPlayingHours}h</span>
                      </div>
                      <div className="text-[11px] text-[#929B95] mt-0.5">
                        {Number(customer.rewardBalance || 0) > 0 ? (
                          <span className="text-[#B6F36B] font-semibold">
                            🎁 {customer.rewardBalance}h Free Bonus Ready
                          </span>
                        ) : (
                          <span>0h bonus active</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-[#F4F1E8]">
                      {customer.totalBookings}
                    </TableCell>
                    <TableCell className="text-[#B6F36B] font-semibold">
                      ₹{Number(customer.totalSpent || 0).toLocaleString('en-IN')}
                    </TableCell>
                    <TableCell className="text-[#929B95] text-xs">
                      {customer.lastBooking}
                    </TableCell>
                    <TableCell className="text-[#929B95] text-xs">
                      {customer.joinedAt}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleViewCustomer(customer.id)
                        }}
                        className="border-[#B6F36B]/30 bg-[#B6F36B]/10 hover:bg-[#B6F36B]/20 text-[#B6F36B] text-xs h-7 px-2.5 inline-flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Customer Detail, Milestones & Synced History Modal */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="bg-[#111615] border-white/10 text-[#F4F1E8] max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold font-space-grotesk text-[#F4F1E8] flex items-center justify-between pr-6">
              <span>{detailData?.customer?.name || 'Customer Profile'}</span>
              {detailData?.customer?.membershipTier && (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#D6B36A]/20 text-[#D6B36A] font-mono">
                  {detailData.customer.membershipTier} TIER
                </span>
              )}
            </DialogTitle>
          </DialogHeader>

          {detailLoading || !detailData ? (
            <div className="py-12 text-center text-sm text-[#929B95]">
              Loading synced customer history &amp; milestones...
            </div>
          ) : (
            <div className="space-y-5 pt-2 text-xs">
              {/* Contact & Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-[#080A0A] border border-white/10">
                  <span className="text-[10px] text-[#929B95] block">Phone</span>
                  <span className="font-mono font-bold text-[#F4F1E8]">{detailData.customer.phone}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#080A0A] border border-white/10">
                  <span className="text-[10px] text-[#929B95] block">Email</span>
                  <span className="font-medium text-[#F4F1E8] truncate block">{detailData.customer.email}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#080A0A] border border-white/10">
                  <span className="text-[10px] text-[#929B95] block">All-Time Hours</span>
                  <span className="font-mono font-bold text-[#B6F36B] text-sm">{detailData.customer.totalPlayingHours}h</span>
                </div>
                <div className="p-3 rounded-xl bg-[#080A0A] border border-white/10">
                  <span className="text-[10px] text-[#929B95] block">Lifetime Spend</span>
                  <span className="font-bold text-[#D6B36A] text-sm">
                    ₹{Number(detailData.customer.totalSpent || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Milestones */}
              <div className="p-4 rounded-xl bg-[#080A0A] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#F4F1E8] flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-[#D6B36A]" />
                    Loyalty Milestones (Cycle: {detailData.customer.milestoneCycleHours}h)
                  </span>
                  <span className="text-[#B6F36B] font-semibold">
                    Bonus Ready: {detailData.customer.rewardBalance}h
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(detailData.milestones || []).map((m) => (
                    <div key={m.id} className="p-3 rounded-lg bg-[#111615] border border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#F4F1E8]">{m.name}</span>
                        {m.completed ? (
                          <span className="text-[#B6F36B] flex items-center gap-1 font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked (+{m.bonusHours}h)
                          </span>
                        ) : (
                          <span className="text-[#929B95]">{m.remainingHours}h left</span>
                        )}
                      </div>
                      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#B6F36B] to-[#D6B36A]"
                          style={{ width: `${m.progressPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gaming Sessions (Online & Walk-In) */}
              <div className="space-y-2">
                <h3 className="font-bold text-[#F4F1E8] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#B6F36B]" />
                  Gaming Sessions — Online &amp; Walk-In ({detailData.sessions?.length || 0})
                </h3>
                {(!detailData.sessions || detailData.sessions.length === 0) ? (
                  <p className="text-[#929B95] p-3 rounded-lg bg-[#080A0A] border border-white/5">
                    No table sessions recorded yet.
                  </p>
                ) : (
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-white/10 bg-[#080A0A]">
                    <table className="w-full text-left text-[11px]">
                      <thead className="border-b border-white/10 text-[#929B95]">
                        <tr>
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Table</th>
                          <th className="py-2 px-3">Type</th>
                          <th className="py-2 px-3">Duration</th>
                          <th className="py-2 px-3">Partner</th>
                          <th className="py-2 px-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {detailData.sessions.map((s) => (
                          <tr key={s.id}>
                            <td className="py-2 px-3 text-[#F4F1E8]">
                              {new Date(s.startTime).toLocaleDateString('en-IN')}
                            </td>
                            <td className="py-2 px-3 text-[#F4F1E8]">{s.tableName}</td>
                            <td className="py-2 px-3">
                              <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono">
                                {s.sessionType}
                              </span>
                            </td>
                            <td className="py-2 px-3 font-mono text-[#B6F36B]">{s.actualDuration}h</td>
                            <td className="py-2 px-3 text-[#929B95]">{s.partnerStartedBy || '—'}</td>
                            <td className="py-2 px-3 text-right font-bold text-[#F4F1E8]">₹{s.finalAmount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* POS Purchases & Packages */}
              <div className="space-y-2">
                <h3 className="font-bold text-[#F4F1E8] flex items-center gap-1.5">
                  <ShoppingCart className="w-4 h-4 text-[#D6B36A]" />
                  Items, Drinks &amp; Packages Bought ({(detailData.purchases?.length || 0) + (detailData.packages?.length || 0)})
                </h3>
                {(!detailData.purchases?.length && !detailData.packages?.length) ? (
                  <p className="text-[#929B95] p-3 rounded-lg bg-[#080A0A] border border-white/5">
                    No counter items or packages purchased yet.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {(detailData.packages || []).map((pkg) => (
                      <div key={pkg.id} className="p-2.5 rounded-lg bg-[#080A0A] border border-[#D6B36A]/20 flex justify-between">
                        <span className="text-[#D6B36A] font-semibold">📦 {pkg.name} ({pkg.remainingHours}/{pkg.totalHours}h left)</span>
                        <span className="text-[#929B95] font-mono">{pkg.status}</span>
                      </div>
                    ))}
                    {(detailData.purchases || []).map((p) => (
                      <div key={p.id} className="p-2.5 rounded-lg bg-[#080A0A] border border-white/10 flex justify-between">
                        <span className="text-[#F4F1E8]">
                          {p.items.map((i) => `${i.quantity}x ${i.name}`).join(', ') || p.saleRef}
                        </span>
                        <span className="font-bold text-[#B6F36B]">₹{p.totalAmount}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Online Bookings */}
              {detailData.bookings?.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-bold text-[#F4F1E8] flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#B6F36B]" />
                    Online Bookings ({detailData.bookings.length})
                  </h3>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {detailData.bookings.map((b) => (
                      <div key={b.id} className="p-2.5 rounded-lg bg-[#080A0A] border border-white/10 flex justify-between">
                        <span className="text-[#F4F1E8]">
                          {b.tableName} • {new Date(b.bookingDate).toLocaleDateString('en-IN')} ({b.startTime}–{b.endTime})
                        </span>
                        <span className="font-mono text-[#B6F36B]">₹{b.totalAmount} ({b.status})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
