"use client"

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import {
  LayoutDashboard, CalendarDays, Calendar,
  Table2, Users, CreditCard, ShoppingCart,
  Package, Truck, BarChart3, FileText,
  Settings, LogOut, Gift,
  DollarSign, UserCog, Wrench, HeadphonesIcon,
  ClipboardList, Bell, Shield, ChevronRight,
  Sun, Moon, AlertTriangle, Check, History, TrendingUp,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

// ── Menu definition ──────────────────────────────────────────────────────────
// roles: which staff roles can see this item. Empty = all staff.
const menuSections = [
  {
    label: 'Operations',
    items: [
      { id: 'dashboard',  label: 'Dashboard',       icon: LayoutDashboard, href: '/admin/dashboard' },
      { id: 'bookings',   label: 'Bookings',         icon: CalendarDays,    href: '/admin/bookings' },
      { id: 'calendar',   label: 'Calendar',         icon: Calendar,        href: '/admin/calendar' },
      { id: 'tables',     label: 'Tables',           icon: Table2,          href: '/admin/tables' },
      { id: 'day-logs',   label: 'Day Logs',         icon: History,         href: '/admin/day-logs' },
      { id: 'turnover',   label: 'Turnover & History', icon: TrendingUp,     href: '/admin/turnover' },
    ],
  },
  {
    label: 'Customers',
    items: [
      { id: 'customers',  label: 'Customers',         icon: Users, href: '/admin/customers' },
      { id: 'loyalty',    label: 'Loyalty & Rewards', icon: Gift,  href: '/admin/loyalty' },
    ],
  },
  {
    label: 'Sales & Inventory',
    items: [
      { id: 'pos',        label: 'Point of Sale',    icon: ShoppingCart, href: '/admin/pos' },
      { id: 'inventory',  label: 'Products & Stock', icon: Package,      href: '/admin/inventory' },
      { id: 'suppliers',  label: 'Suppliers & POs',  icon: Truck,        href: '/admin/suppliers' },
      { id: 'payments',   label: 'Payments',         icon: CreditCard,   href: '/admin/payments' },
    ],
  },
  {
    label: 'Finance',
    items: [
      { id: 'expenses',   label: 'Expenses',          icon: DollarSign, href: '/admin/expenses',
        roles: ['SUPER_ADMIN','CO_FOUNDER','BUSINESS_OWNER','MANAGER','ACCOUNTANT'] },
      { id: 'finance',    label: 'Financial Reports', icon: BarChart3,  href: '/admin/finance',
        roles: ['SUPER_ADMIN','CO_FOUNDER','BUSINESS_OWNER','MANAGER','ACCOUNTANT'] },
      { id: 'analytics',  label: 'Analytics',         icon: FileText,      href: '/admin/analytics' },
      { id: 'reports',    label: 'Reports',           icon: ClipboardList, href: '/admin/reports' },
    ],
  },
  {
    label: 'Management',
    items: [
      { id: 'employees',  label: 'Employees',           icon: UserCog, href: '/admin/employees',
        roles: ['SUPER_ADMIN','CO_FOUNDER','BUSINESS_OWNER','MANAGER'] },
      { id: 'assets',     label: 'Assets & Warranties', icon: Wrench,  href: '/admin/assets',
        roles: ['SUPER_ADMIN','CO_FOUNDER','BUSINESS_OWNER','MANAGER'] },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'notifications', label: 'Notifications', icon: Bell,     href: '/admin/notifications' },
      { id: 'settings',      label: 'Settings',      icon: Settings, href: '/admin/settings',
        roles: ['SUPER_ADMIN','CO_FOUNDER','BUSINESS_OWNER'] },
      { id: 'audit',         label: 'Audit Logs',    icon: Shield,   href: '/admin/audit',
        roles: ['SUPER_ADMIN','CO_FOUNDER','BUSINESS_OWNER'] },
    ],
  },
]

export default function AdminSidebar({ activeTab, setActiveTab }) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const role = session?.user?.role ?? ''

  // Club Day Operations (Start Day / End Day)
  const [dayStatus, setDayStatus] = useState({
    isOpen: false,
    startedAt: null,
    endedAt: null,
    startedBy: null,
    endedBy: null,
  })
  const [dayStats, setDayStats] = useState({
    activeSessionsCount: 0,
    totalRevenue: 0,
    cashRevenue: 0,
    onlineRevenue: 0,
    totalBookingsCount: 0,
  })
  const [submittingDay, setSubmittingDay] = useState(false)
  const [endDayDialogOpen, setEndDayDialogOpen] = useState(false)
  const [closingNotes, setClosingNotes] = useState('')

  const fetchDayStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/day-status', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      if (data.clubDay) {
        setDayStatus({ ...data.clubDay, isOpen: !!data.isOpen })
      } else {
        setDayStatus((prev) => ({ ...prev, isOpen: false }))
      }
      if (data.stats) {
        setDayStats(data.stats)
      }
    } catch (e) {
      console.error('Error loading day status:', e)
    }
  }, [])

  useEffect(() => {
    fetchDayStatus()
    const interval = setInterval(fetchDayStatus, 45000)
    return () => clearInterval(interval)
  }, [fetchDayStatus])

  const handleStartDay = async () => {
    try {
      setSubmittingDay(true)
      const res = await fetch('/api/admin/day-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'START_DAY' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to start day')
      if (data.clubDay) setDayStatus(data.clubDay)
      toast.success('☀️ Club Day Started! Tables are open for play.')
      fetchDayStatus()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmittingDay(false)
    }
  }

  const handleEndDay = async () => {
    try {
      setSubmittingDay(true)
      const res = await fetch('/api/admin/day-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'END_DAY',
          closingCash: dayStats.cashRevenue,
          notes: closingNotes,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to end day')
      if (data.clubDay) setDayStatus(data.clubDay)
      setEndDayDialogOpen(false)
      setClosingNotes('')
      toast.success('🌙 Club Day Ended! Today’s operations are finalized.')
      fetchDayStatus()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSubmittingDay(false)
    }
  }

  const handleLogout = async () => {
    await signOut({ callbackUrl: '/admin/login' })
  }

  const canSee = (item) => {
    if (!item.roles) return true
    return item.roles.includes(role)
  }

  return (
    <aside className="w-64 h-screen sticky top-0 shrink-0 bg-[#111615] border-r border-white/10 flex flex-col overflow-hidden">
      {/* Brand */}
      <div className="px-5 py-4 border-b border-white/10 shrink-0">
        <Link href="/admin/dashboard" className="flex items-center gap-3">
          <img
            src="/images/logo.jpg"
            alt="The Cartel Club Logo"
            className="w-10 h-10 rounded-xl object-contain bg-black border border-white/15 p-0.5 shrink-0"
          />
          <div>
            <h1 className="text-lg font-bold font-space-grotesk text-[#B6F36B] tracking-wide leading-tight">
              CARTEL CLUB
            </h1>
            <p className="text-[11px] text-[#929B95]">Business Management</p>
          </div>
        </Link>
      </div>

      {/* Starting & Ending Day Control (Replacing Vijay Admin badge) */}
      <div className="px-3.5 py-3 mx-3 mt-3 rounded-xl bg-[#080A0A] border border-white/10 shrink-0 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {dayStatus.isOpen ? (
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#B6F36B] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#B6F36B]"></span>
              </span>
            ) : (
              <span className="h-2.5 w-2.5 rounded-full bg-red-400"></span>
            )}
            <span
              className={`text-xs font-bold font-mono tracking-wide ${
                dayStatus.isOpen ? 'text-[#B6F36B]' : 'text-red-400'
              }`}
            >
              {dayStatus.isOpen ? 'DAY ACTIVE (OPEN)' : 'DAY CLOSED'}
            </span>
          </div>
          <span className="text-[10px] text-[#929B95] font-mono">
            {dayStatus.isOpen && dayStatus.startedAt
              ? new Date(dayStatus.startedAt).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                })
              : dayStatus.endedAt
              ? new Date(dayStatus.endedAt).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                })
              : ''}
          </span>
        </div>

        {dayStatus.isOpen ? (
          <button
            type="button"
            onClick={() => {
              fetchDayStatus()
              setEndDayDialogOpen(true)
            }}
            disabled={submittingDay}
            className="w-full h-8 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm"
            title="Click to finalize and end today's operations"
          >
            <Moon className="w-3.5 h-3.5 text-red-400" />
            <span>End Day</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleStartDay}
            disabled={submittingDay}
            className="w-full h-8 rounded-lg bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md shadow-[#B6F36B]/20"
            title="Click to start a new business day"
          >
            <Sun className="w-3.5 h-3.5" />
            <span>{submittingDay ? 'Starting...' : 'Start Day'}</span>
          </button>
        )}
      </div>

      {/* Scrollable Nav */}
      <nav className="flex-1 min-h-0 overflow-y-scroll px-3 py-4 space-y-5 sidebar-scrollbar">
        {menuSections.map((section) => {
          const visibleItems = section.items.filter(canSee)
          if (!visibleItems.length) return null

          return (
            <div key={section.label}>
              <p className="text-[10px] font-semibold text-[#929B95]/60 uppercase tracking-widest px-3 mb-1.5">
                {section.label}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon
                  const isActive =
                    pathname === item.href || activeTab === item.id
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setActiveTab && setActiveTab(item.id)}
                      className={`
                        w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm
                        transition-all duration-150 group
                        ${isActive
                          ? 'bg-[#B6F36B]/15 text-[#B6F36B] font-medium'
                          : 'text-[#929B95] hover:bg-white/5 hover:text-[#F4F1E8]'}
                      `}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="flex-1 text-left">{item.label}</span>
                      {isActive && (
                        <ChevronRight className="w-3 h-3 opacity-60" />
                      )}
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-white/10 shrink-0 bg-[#111615]">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm
            text-red-400 hover:bg-red-500/10 transition-all duration-150"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign out</span>
        </button>
      </div>

      {/* End Day Confirmation Dialog */}
      <Dialog open={endDayDialogOpen} onOpenChange={setEndDayDialogOpen}>
        <DialogContent className="bg-[#111615] border-white/20 text-[#F4F1E8] max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold font-space-grotesk text-[#F4F1E8]">
              <Moon className="w-5 h-5 text-red-400" />
              Close Club for the Day
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-1">
            <p className="text-xs text-[#929B95]">
              You are about to close today’s operations. Review today’s floor and register status before confirming:
            </p>

            {/* Warning if tables active */}
            {dayStats.activeSessionsCount > 0 && (
              <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-300 flex items-start gap-2 animate-pulse">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-red-200 block">
                    {dayStats.activeSessionsCount} Table Session(s) Still Active!
                  </strong>
                  Please stop or wrap up active table timers before ending the day.
                </div>
              </div>
            )}

            {/* Today's Operational Summary */}
            <div className="p-3.5 rounded-lg bg-[#080A0A] border border-white/10 space-y-2 text-xs">
              <span className="text-[11px] font-semibold text-[#929B95] block uppercase tracking-wider">
                Today’s Floor Summary
              </span>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="p-2.5 rounded bg-white/5 border border-white/5">
                  <span className="text-[10px] text-[#929B95] block">Total Revenue</span>
                  <span className="text-sm font-bold text-[#B6F36B]">
                    ₹{dayStats.totalRevenue.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2.5 rounded bg-amber-500/10 border border-amber-500/25">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-amber-300 font-medium">Drawer Cash</span>
                    <span className="text-[9px] px-1 py-0.5 rounded bg-amber-500/20 text-amber-200 font-mono">Auto</span>
                  </div>
                  <span className="text-sm font-bold text-amber-300">
                    ₹{dayStats.cashRevenue.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2.5 rounded bg-white/5 border border-white/5">
                  <span className="text-[10px] text-[#929B95] block">Online / UPI</span>
                  <span className="text-sm font-bold text-cyan-300">
                    ₹{dayStats.onlineRevenue.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2.5 rounded bg-white/5 border border-white/5">
                  <span className="text-[10px] text-[#929B95] block">Total Bookings</span>
                  <span className="text-sm font-bold text-[#F4F1E8]">
                    {dayStats.totalBookingsCount}
                  </span>
                </div>
              </div>
            </div>

            {/* Auto-calculated drawer cash info strip */}
            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                Closing Drawer Cash (Auto):
              </span>
              <span className="font-mono font-bold text-[#B6F36B]">
                ₹{dayStats.cashRevenue.toLocaleString('en-IN')}
              </span>
            </div>

            {/* Closing Notes */}
            <div>
              <label className="text-[11px] text-[#929B95] block mb-1">
                End Day Notes (Optional)
              </label>
              <Input
                placeholder="e.g. All cues locked in rack, cash kept in locker"
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                className="bg-[#080A0A] border-white/15 text-[#F4F1E8] text-sm"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEndDayDialogOpen(false)}
                className="border-white/15 text-[#929B95] hover:bg-white/10"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleEndDay}
                disabled={submittingDay}
                className="bg-red-500 hover:bg-red-400 text-white font-semibold shadow-lg shadow-red-500/20"
              >
                {submittingDay ? (
                  'Closing...'
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 mr-1.5" />
                    Confirm &amp; End Day
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </aside>
  )
}
