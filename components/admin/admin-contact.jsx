"use client"

import { useState, useEffect, useCallback, useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Phone,
  Mail,
  MapPin,
  Instagram,
  Clock,
  Save,
  RefreshCw,
  ExternalLink,
  MessageSquare,
  Pencil,
  Trash2,
  CheckCircle2,
  Search,
  Eye,
} from 'lucide-react'
import { toast } from 'sonner'

const MSG_STATUS_STYLES = {
  NEW: 'bg-[#B6F36B]/20 text-[#B6F36B] border-[#B6F36B]/30',
  READ: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  RESOLVED: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
}

export default function AdminContact() {
  const [loading, setLoading] = useState(true)
  const [savingInfo, setSavingInfo] = useState(false)
  const [contactInfo, setContactInfo] = useState({
    address: '',
    phone: '',
    email: '',
    instagram: '',
    instagramUrl: '',
    openingHours: '',
    googleMapsEmbedUrl: '',
    googleMapsLink: '',
  })
  const [messages, setMessages] = useState([])
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')

  // Edit Message Modal
  const [editingMsg, setEditingMsg] = useState(null)
  const [msgForm, setMsgForm] = useState({
    id: '',
    name: '',
    phone: '',
    email: '',
    message: '',
    status: 'NEW',
  })
  const [savingMsg, setSavingMsg] = useState(false)

  const fetchData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      const res = await fetch('/api/admin/contact', { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to load contact data')
      const data = await res.json()
      if (data.contactInfo) setContactInfo(data.contactInfo)
      setMessages(data.messages || [])
    } catch (err) {
      console.error(err)
      if (!silent) toast.error('Failed to load contact management data')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleSaveContactInfo = async (e) => {
    if (e) e.preventDefault()
    try {
      setSavingInfo(true)
      const res = await fetch('/api/admin/contact', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_CONTACT_INFO',
          contactInfo,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save contact settings')
      if (data.contactInfo) setContactInfo(data.contactInfo)
      toast.success('Contact page details & Google Map saved!')
    } catch (err) {
      toast.error(err.message || 'Failed to save contact settings')
    } finally {
      setSavingInfo(false)
    }
  }

  const openEditMsg = (msg) => {
    setEditingMsg(msg)
    setMsgForm({
      id: msg.id,
      name: msg.name || '',
      phone: msg.phone || '',
      email: msg.email || '',
      message: msg.message || '',
      status: msg.status || 'NEW',
    })
  }

  const handleSaveMessage = async (e) => {
    if (e) e.preventDefault()
    if (!msgForm.id) return
    try {
      setSavingMsg(true)
      const res = await fetch('/api/admin/contact', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msgForm),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update message')
      toast.success('Contact message updated!')
      setEditingMsg(null)
      await fetchData(true)
    } catch (err) {
      toast.error(err.message || 'Failed to update message')
    } finally {
      setSavingMsg(false)
    }
  }

  const handleQuickStatus = async (msg, nextStatus) => {
    try {
      const res = await fetch('/api/admin/contact', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: msg.id, status: nextStatus }),
      })
      if (!res.ok) throw new Error('Failed to update status')
      toast.success(`Marked as ${nextStatus}`)
      await fetchData(true)
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleDeleteMessage = async (msg) => {
    if (!window.confirm(`Delete message from "${msg.name}"?`)) return
    try {
      const res = await fetch(`/api/admin/contact?id=${msg.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete message')
      toast.success('Message deleted')
      await fetchData(true)
    } catch (err) {
      toast.error(err.message)
    }
  }

  const filteredMessages = useMemo(() => {
    return messages.filter((m) => {
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false
      const q = search.trim().toLowerCase()
      if (!q) return true
      return (
        m.name?.toLowerCase().includes(q) ||
        m.phone?.toLowerCase().includes(q) ||
        m.email?.toLowerCase().includes(q) ||
        m.message?.toLowerCase().includes(q)
      )
    })
  }, [messages, statusFilter, search])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-space-grotesk text-[#F4F1E8] flex items-center gap-2.5">
            <Phone className="w-7 h-7 text-[#B6F36B]" />
            Contact Page &amp; Messages
          </h1>
          <p className="text-[#929B95] mt-1 text-sm">
            Manage phone, email, Instagram, address, opening hours, Google Maps on{' '}
            <a
              href="/contact"
              target="_blank"
              rel="noreferrer"
              className="text-[#B6F36B] hover:underline inline-flex items-center gap-1"
            >
              /contact <ExternalLink className="w-3 h-3" />
            </a>{' '}
            and view/edit/delete customer inquiries.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => fetchData()}
          className="border-white/15 bg-[#111615] text-[#F4F1E8] hover:bg-white/5 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Section 1: Contact Page Info & Google Maps Editor */}
      <Card className="bg-[#111615] border-[#B6F36B]/25">
        <CardContent className="p-6">
          <form onSubmit={handleSaveContactInfo} className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-lg font-bold font-space-grotesk text-[#F4F1E8]">
                  Contact Details, Opening Hours &amp; Google Maps
                </h2>
                <p className="text-xs text-[#929B95]">
                  Changes saved here update the public /contact page immediately.
                </p>
              </div>
              <Button
                type="submit"
                disabled={savingInfo}
                className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-[#080A0A] font-semibold text-xs h-9 px-4 shrink-0"
              >
                <Save className="w-4 h-4 mr-1.5" />
                {savingInfo ? 'Saving...' : 'Save Contact Settings'}
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="text-xs text-[#929B95] mb-1.5 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Phone Number
                </label>
                <Input
                  value={contactInfo.phone}
                  onChange={(e) => setContactInfo((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+91 98765 43210"
                  className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
                />
              </div>

              <div>
                <label className="text-xs text-[#929B95] mb-1.5 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Email Address
                </label>
                <Input
                  type="email"
                  value={contactInfo.email}
                  onChange={(e) => setContactInfo((p) => ({ ...p, email: e.target.value }))}
                  placeholder="hello@thecartelclub.com"
                  className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
                />
              </div>

              <div>
                <label className="text-xs text-[#929B95] mb-1.5 flex items-center gap-1.5">
                  <Instagram className="w-3.5 h-3.5 text-[#D6B36A]" />
                  Instagram ID / Handle
                </label>
                <Input
                  value={contactInfo.instagram}
                  onChange={(e) => setContactInfo((p) => ({ ...p, instagram: e.target.value }))}
                  placeholder="@thecartelclub"
                  className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
                />
              </div>

              <div>
                <label className="text-xs text-[#929B95] mb-1.5 flex items-center gap-1.5">
                  <Instagram className="w-3.5 h-3.5 text-[#D6B36A]" />
                  Instagram Profile URL
                </label>
                <Input
                  value={contactInfo.instagramUrl}
                  onChange={(e) => setContactInfo((p) => ({ ...p, instagramUrl: e.target.value }))}
                  placeholder="https://instagram.com/thecartelclub"
                  className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-[#929B95] mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Club Address
                </label>
                <textarea
                  rows={3}
                  value={contactInfo.address}
                  onChange={(e) => setContactInfo((p) => ({ ...p, address: e.target.value }))}
                  placeholder="123 Premium Street&#10;City Center"
                  className="w-full rounded-md bg-[#080A0A] border border-white/15 px-3 py-2 text-sm text-[#F4F1E8] focus:outline-none focus:border-[#B6F36B]"
                />
              </div>

              <div>
                <label className="text-xs text-[#929B95] mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#B6F36B]" />
                  Opening Hours (one line per entry)
                </label>
                <textarea
                  rows={3}
                  value={contactInfo.openingHours}
                  onChange={(e) => setContactInfo((p) => ({ ...p, openingHours: e.target.value }))}
                  placeholder="Mon - Thu: 12 PM - 11 PM&#10;Fri - Sat: 12 PM - 1 AM&#10;Sunday: 2 PM - 10 PM"
                  className="w-full rounded-md bg-[#080A0A] border border-white/15 px-3 py-2 text-sm text-[#F4F1E8] focus:outline-none focus:border-[#B6F36B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
              <div>
                <label className="text-xs text-[#929B95] mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#D6B36A]" />
                  Google Maps Embed URL (or paste &lt;iframe&gt; code)
                </label>
                <Input
                  value={contactInfo.googleMapsEmbedUrl}
                  onChange={(e) =>
                    setContactInfo((p) => ({ ...p, googleMapsEmbedUrl: e.target.value }))
                  }
                  placeholder="https://www.google.com/maps/embed?pb=..."
                  className="bg-[#080A0A] border-white/15 text-xs font-mono text-[#F4F1E8]"
                />
              </div>

              <div>
                <label className="text-xs text-[#929B95] mb-1.5 flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-[#D6B36A]" />
                  Google Maps Direct Link (Directions Button)
                </label>
                <Input
                  value={contactInfo.googleMapsLink}
                  onChange={(e) =>
                    setContactInfo((p) => ({ ...p, googleMapsLink: e.target.value }))
                  }
                  placeholder="https://maps.google.com/?q=..."
                  className="bg-[#080A0A] border-white/15 text-xs font-mono text-[#F4F1E8]"
                />
              </div>
            </div>

            {contactInfo.googleMapsEmbedUrl && (
              <div className="rounded-xl overflow-hidden border border-white/10 h-56 bg-[#080A0A]">
                <iframe
                  src={contactInfo.googleMapsEmbedUrl}
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title="Google Maps Preview"
                />
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Section 2: Incoming Contact Messages */}
      <Card className="bg-[#111615] border-white/10">
        <CardContent className="p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold font-space-grotesk text-[#F4F1E8] flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#B6F36B]" />
                Customer Contact Messages ({messages.length})
              </h2>
              <p className="text-xs text-[#929B95]">
                Inquiries submitted from the /contact form appear here — read, edit, mark resolved, or delete.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-56">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#929B95]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search messages..."
                  className="pl-8 h-8 bg-[#080A0A] border-white/15 text-xs text-[#F4F1E8]"
                />
              </div>
              <div className="flex items-center rounded-lg bg-[#080A0A] p-0.5 border border-white/10">
                {['ALL', 'NEW', 'READ', 'RESOLVED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 text-[11px] rounded-md font-semibold transition ${
                      statusFilter === st
                        ? 'bg-[#B6F36B] text-black'
                        : 'text-[#929B95] hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-[#929B95]">Loading messages...</div>
          ) : filteredMessages.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#929B95]">
              No contact messages found.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMessages.map((m) => (
                <div
                  key={m.id}
                  className="p-4 rounded-xl bg-[#080A0A] border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#F4F1E8]">{m.name}</span>
                      <Badge className={`text-[10px] font-mono ${MSG_STATUS_STYLES[m.status] || ''}`}>
                        {m.status}
                      </Badge>
                      <span className="text-[11px] text-[#929B95]">
                        {new Date(m.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#929B95]">
                      <a href={`tel:${m.phone}`} className="text-[#B6F36B] hover:underline flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {m.phone}
                      </a>
                      {m.email && (
                        <a href={`mailto:${m.email}`} className="hover:text-[#F4F1E8] flex items-center gap-1">
                          <Mail className="w-3 h-3" /> {m.email}
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-[#F4F1E8]/90 whitespace-pre-wrap pt-1">
                      {m.message}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {m.status === 'NEW' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleQuickStatus(m, 'READ')}
                        className="h-8 border-blue-500/30 text-blue-300 hover:bg-blue-500/10 text-xs"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Mark Read
                      </Button>
                    )}
                    {m.status !== 'RESOLVED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleQuickStatus(m, 'RESOLVED')}
                        className="h-8 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 text-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                        Resolve
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditMsg(m)}
                      className="h-8 border-[#B6F36B]/30 bg-[#B6F36B]/10 text-[#B6F36B] hover:bg-[#B6F36B]/20 text-xs"
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteMessage(m)}
                      className="h-8 w-8 p-0 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                      title="Delete message"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Contact Message Modal */}
      <Dialog open={!!editingMsg} onOpenChange={(open) => !open && setEditingMsg(null)}>
        <DialogContent className="bg-[#111615] border-white/15 text-[#F4F1E8] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold font-space-grotesk flex items-center gap-2">
              <Pencil className="w-4 h-4 text-[#B6F36B]" />
              Edit Contact Message
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveMessage} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="text-[11px] text-[#929B95] block mb-1">Name</label>
              <Input
                value={msgForm.name}
                onChange={(e) => setMsgForm((p) => ({ ...p, name: e.target.value }))}
                className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[#929B95] block mb-1">Phone</label>
                <Input
                  value={msgForm.phone}
                  onChange={(e) => setMsgForm((p) => ({ ...p, phone: e.target.value }))}
                  className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#929B95] block mb-1">Status</label>
                <select
                  value={msgForm.status}
                  onChange={(e) => setMsgForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full h-9 rounded-md bg-[#080A0A] border border-white/15 px-2.5 text-xs text-[#F4F1E8]"
                >
                  <option value="NEW">NEW</option>
                  <option value="READ">READ</option>
                  <option value="RESOLVED">RESOLVED</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-[11px] text-[#929B95] block mb-1">Email</label>
              <Input
                type="email"
                value={msgForm.email}
                onChange={(e) => setMsgForm((p) => ({ ...p, email: e.target.value }))}
                className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#929B95] block mb-1">Message</label>
              <textarea
                rows={4}
                value={msgForm.message}
                onChange={(e) => setMsgForm((p) => ({ ...p, message: e.target.value }))}
                className="w-full rounded-md bg-[#080A0A] border border-white/15 px-3 py-2 text-xs text-[#F4F1E8]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingMsg(null)}
                className="border-white/15 text-[#929B95]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingMsg}
                className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold"
              >
                {savingMsg ? 'Saving...' : 'Save Message'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
