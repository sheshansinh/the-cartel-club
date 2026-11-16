"use client"

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Save, Building, Clock, CreditCard, Bell, Shield, Calendar, Sparkles, Check, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

export default function AdminSettings() {
  const [loading, setLoading] = useState(false)
  const [savingSection, setSavingSection] = useState(null)

  const [businessSettings, setBusinessSettings] = useState({
    businessName: 'The Cartel Club',
    tagline: 'Pool & Snooker Lounge',
    address: '123 Main Street, Ahmedabad',
    phone: '+91 98765 43210',
    email: 'hello@thecartelclub.com',
    openingTime: '12:00',
    closingTime: '23:00',
    advanceAmount: 100,
    fullPaymentOnly: true,
    bookingHoldMins: 15,
    maxBookingDays: 30,
    poolTableRate: 200,
    snookerTableRate: 300,
    whatsappNumber: '+91 98765 43210',
    googleMapsUrl: '',
    instagramUrl: '',
  })

  const [paymentSettings, setPaymentSettings] = useState({
    razorpayKeyId: '',
    razorpayKeySecret: '',
    currency: 'INR',
  })

  const [notificationSettings, setNotificationSettings] = useState({
    emailNotifications: true,
    smsNotifications: false,
    bookingConfirmations: true,
    paymentAlerts: true,
  })

  // Load existing business settings from database
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true)
        const res = await fetch('/api/admin/settings')
        if (res.ok) {
          const json = await res.json()
          if (json.settings) {
            setBusinessSettings((prev) => ({
              ...prev,
              businessName: json.settings.businessName || prev.businessName,
              address: json.settings.address || prev.address,
              phone: json.settings.phone || prev.phone,
              email: json.settings.email || prev.email,
              openingTime: json.settings.openingTime || prev.openingTime,
              closingTime: json.settings.closingTime || prev.closingTime,
              advanceAmount: json.settings.advanceAmount !== undefined ? Number(json.settings.advanceAmount) : prev.advanceAmount,
              fullPaymentOnly: json.settings.fullPaymentOnly ?? prev.fullPaymentOnly,
              bookingHoldMins: json.settings.bookingHoldMins ?? prev.bookingHoldMins,
              maxBookingDays: json.settings.maxBookingDays ?? prev.maxBookingDays,
              whatsappNumber: json.settings.whatsappNumber || prev.whatsappNumber,
              googleMapsUrl: json.settings.googleMapsUrl || prev.googleMapsUrl,
              instagramUrl: json.settings.instagramUrl || prev.instagramUrl,
            }))
          }
        }
      } catch (err) {
        console.error('Failed to load settings:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchSettings()
  }, [])

  // Helper to compute visual preview of generated time slots
  const previewSlots = (() => {
    const opening = businessSettings.openingTime || '12:00'
    const closing = businessSettings.closingTime || '23:00'
    const [oh, om] = String(opening).split(':').map(Number)
    const [ch, cm] = String(closing).split(':').map(Number)
    let startMinutes = (oh || 0) * 60 + (om || 0)
    let endMinutes = (ch || 0) * 60 + (cm || 0)
    if (endMinutes <= startMinutes) {
      endMinutes += 1440 // Overnight past midnight
    }
    const slots = []
    for (let m = startMinutes; m < endMinutes; m += 60) {
      const totalHour = Math.floor(m / 60) % 24
      const min = m % 60
      const period = totalHour >= 12 ? 'PM' : 'AM'
      const displayHour = totalHour % 12 === 0 ? 12 : totalHour % 12
      const displayMin = min === 0 ? ':00' : `:${String(min).padStart(2, '0')}`
      slots.push(`${displayHour}${displayMin} ${period}`)
    }
    return slots
  })()

  const handleSave = async (section) => {
    try {
      setSavingSection(section)
      const payload = {
        businessName: businessSettings.businessName,
        phone: businessSettings.phone,
        email: businessSettings.email,
        address: businessSettings.address,
        timezone: 'Asia/Kolkata',
        openingTime: businessSettings.openingTime,
        closingTime: businessSettings.closingTime,
        advanceAmount: Number(businessSettings.advanceAmount || 100),
        fullPaymentOnly: Boolean(businessSettings.fullPaymentOnly),
        bookingHoldMins: Number(businessSettings.bookingHoldMins || 15),
        maxBookingDays: Number(businessSettings.maxBookingDays || 30),
      }

      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save settings')

      if (section === 'slots') {
        toast.success(`Time slots updated! ${previewSlots.length} active booking slots generated.`)
      } else {
        toast.success(`${section.charAt(0).toUpperCase() + section.slice(1)} settings saved successfully!`)
      }
    } catch (err) {
      toast.error(err.message || 'Failed to update settings')
    } finally {
      setSavingSection(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold font-space-grotesk text-[#F4F1E8]">Settings</h1>
        <p className="text-[#929B95] mt-1">Configure your business settings, operating hours, and booking time slots</p>
      </div>

      <Tabs defaultValue="slots" className="space-y-6">
        <TabsList className="bg-[#111615] border border-white/10 flex-wrap h-auto p-1">
          <TabsTrigger value="slots" className="data-[state=active]:bg-[#B6F36B] data-[state=active]:text-[#080A0A]">
            <Clock className="w-4 h-4 mr-2" />
            Time Slots &amp; Operating Hours
          </TabsTrigger>
          <TabsTrigger value="business" className="data-[state=active]:bg-[#B6F36B] data-[state=active]:text-[#080A0A]">
            <Building className="w-4 h-4 mr-2" />
            Business Details
          </TabsTrigger>
          <TabsTrigger value="pricing" className="data-[state=active]:bg-[#B6F36B] data-[state=active]:text-[#080A0A]">
            <Sparkles className="w-4 h-4 mr-2" />
            Pricing &amp; Rates
          </TabsTrigger>
          <TabsTrigger value="payment" className="data-[state=active]:bg-[#B6F36B] data-[state=active]:text-[#080A0A]">
            <CreditCard className="w-4 h-4 mr-2" />
            Payment Gateway
          </TabsTrigger>
          <TabsTrigger value="notifications" className="data-[state=active]:bg-[#B6F36B] data-[state=active]:text-[#080A0A]">
            <Bell className="w-4 h-4 mr-2" />
            Notifications
          </TabsTrigger>
        </TabsList>

        {/* ── TIME SLOTS & OPERATING HOURS (Main feature requested by admin) ── */}
        <TabsContent value="slots">
          <Card className="bg-[#111615] border-white/10">
            <CardHeader>
              <CardTitle className="text-[#F4F1E8] flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[#B6F36B]" />
                  Booking Time Slot Manager
                </span>
                <span className="text-xs font-normal text-[#929B95]">
                  Controls slots available in the customer booking popup
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-[#080A0A] border border-white/10 rounded-lg p-4 space-y-4">
                <h3 className="text-sm font-semibold text-[#F4F1E8] flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-400" />
                  Club Operating Hours
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-[#929B95] block mb-1.5">
                      Club Opening Time (HH:MM)
                    </label>
                    <Input
                      type="time"
                      value={businessSettings.openingTime}
                      onChange={(e) =>
                        setBusinessSettings({ ...businessSettings, openingTime: e.target.value })
                      }
                      className="bg-[#111615] border-white/20 text-[#F4F1E8] text-base"
                    />
                    <p className="text-[11px] text-[#929B95] mt-1">
                      First available booking slot of the day (e.g. 12:00 for 12:00 PM)
                    </p>
                  </div>
                  <div>
                    <label className="text-xs text-[#929B95] block mb-1.5">
                      Club Closing Time (HH:MM)
                    </label>
                    <Input
                      type="time"
                      value={businessSettings.closingTime}
                      onChange={(e) =>
                        setBusinessSettings({ ...businessSettings, closingTime: e.target.value })
                      }
                      className="bg-[#111615] border-white/20 text-[#F4F1E8] text-base"
                    />
                    <p className="text-[11px] text-[#929B95] mt-1">
                      Last booking end time (e.g. 23:00 for 11:00 PM or 01:00 for 1:00 AM)
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="text-xs text-[#929B95] block mb-1.5">
                      Temporary Slot Hold Duration (Minutes)
                    </label>
                    <Input
                      type="number"
                      min="5"
                      max="60"
                      value={businessSettings.bookingHoldMins}
                      onChange={(e) =>
                        setBusinessSettings({ ...businessSettings, bookingHoldMins: parseInt(e.target.value) || 15 })
                      }
                      className="bg-[#111615] border-white/20 text-[#F4F1E8]"
                    />
                    <p className="text-[11px] text-[#929B95] mt-1">
                      Slots are temporarily locked for this long while a player is paying
                    </p>
                  </div>
                  <div>
                    <label className="text-xs text-[#929B95] block mb-1.5">
                      Max Days in Advance
                    </label>
                    <Input
                      type="number"
                      min="1"
                      max="365"
                      value={businessSettings.maxBookingDays}
                      onChange={(e) =>
                        setBusinessSettings({ ...businessSettings, maxBookingDays: parseInt(e.target.value) || 30 })
                      }
                      className="bg-[#111615] border-white/20 text-[#F4F1E8]"
                    />
                    <p className="text-[11px] text-[#929B95] mt-1">
                      How far into the future players can book a slot (default: 30 days)
                    </p>
                  </div>
                </div>
              </div>

              {/* Live Preview of Generated Time Slots */}
              <div className="p-4 rounded-lg bg-[#080A0A] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#F4F1E8] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#B6F36B]" />
                    Live Generated Customer Booking Slots ({previewSlots.length} Slots)
                  </span>
                  <span className="text-xs text-[#929B95]">
                    {businessSettings.openingTime} &rarr; {businessSettings.closingTime}
                  </span>
                </div>
                <p className="text-xs text-[#929B95]">
                  These are the exact slots that customers see and click in the booking popup:
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {previewSlots.map((slot) => (
                    <span
                      key={slot}
                      className="px-3 py-1.5 rounded-lg bg-[#111615] text-[#F4F1E8] text-xs font-medium border border-white/10 flex items-center gap-1.5 shadow-sm"
                    >
                      <Clock className="w-3 h-3 text-[#B6F36B]" />
                      {slot}
                    </span>
                  ))}
                </div>
              </div>

              <Button
                onClick={() => handleSave('slots')}
                disabled={savingSection === 'slots'}
                className="bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-semibold"
              >
                {savingSection === 'slots' ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving Changes...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Time Slot &amp; Operating Hours
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Business Settings */}
        <TabsContent value="business">
          <Card className="bg-[#111615] border-white/10">
            <CardHeader>
              <CardTitle className="text-[#F4F1E8]">Business Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm text-[#929B95]">Business Name</label>
                <Input
                  value={businessSettings.businessName}
                  onChange={(e) => setBusinessSettings({ ...businessSettings, businessName: e.target.value })}
                  className="mt-1 bg-[#080A0A] border-white/20 text-[#F4F1E8]"
                />
              </div>
              <div>
                <label className="text-sm text-[#929B95]">Tagline</label>
                <Input
                  value={businessSettings.tagline}
                  onChange={(e) => setBusinessSettings({ ...businessSettings, tagline: e.target.value })}
                  className="mt-1 bg-[#080A0A] border-white/20 text-[#F4F1E8]"
                />
              </div>
              <div>
                <label className="text-sm text-[#929B95]">Address</label>
                <Input
                  value={businessSettings.address}
                  onChange={(e) => setBusinessSettings({ ...businessSettings, address: e.target.value })}
                  className="mt-1 bg-[#080A0A] border-white/20 text-[#F4F1E8]"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-[#929B95]">Phone</label>
                  <Input
                    value={businessSettings.phone}
                    onChange={(e) => setBusinessSettings({ ...businessSettings, phone: e.target.value })}
                    className="mt-1 bg-[#080A0A] border-white/20 text-[#F4F1E8]"
                  />
                </div>
                <div>
                  <label className="text-sm text-[#929B95]">Email</label>
                  <Input
                    value={businessSettings.email}
                    onChange={(e) => setBusinessSettings({ ...businessSettings, email: e.target.value })}
                    className="mt-1 bg-[#080A0A] border-white/20 text-[#F4F1E8]"
                  />
                </div>
              </div>

              <Button
                onClick={() => handleSave('business')}
                disabled={savingSection === 'business'}
                className="bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-semibold"
              >
                {savingSection === 'business' ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving Changes...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Business Details
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Pricing Settings */}
        <TabsContent value="pricing">
          <Card className="bg-[#111615] border-white/10">
            <CardHeader>
              <CardTitle className="text-[#F4F1E8]">Pricing &amp; Advance Booking Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm text-[#929B95]">Advance Payment Amount (₹)</label>
                <Input
                  type="number"
                  value={businessSettings.advanceAmount}
                  onChange={(e) => setBusinessSettings({ ...businessSettings, advanceAmount: parseInt(e.target.value) || 0 })}
                  className="mt-1 bg-[#080A0A] border-white/20 text-[#F4F1E8]"
                />
                <p className="text-xs text-[#929B95] mt-1">Minimum amount required to confirm a table slot hold</p>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-[#080A0A] border border-white/10">
                <div>
                  <p className="text-sm text-[#F4F1E8] font-medium">Require Full Payment for Online Bookings</p>
                  <p className="text-xs text-[#929B95]">If disabled, customer pays advance amount and remaining at club counter</p>
                </div>
                <button
                  type="button"
                  onClick={() => setBusinessSettings({ ...businessSettings, fullPaymentOnly: !businessSettings.fullPaymentOnly })}
                  className={`w-12 h-6 rounded-full transition-colors ${businessSettings.fullPaymentOnly ? 'bg-[#B6F36B]' : 'bg-gray-600'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full transition-transform ${businessSettings.fullPaymentOnly ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </div>

              <Button
                onClick={() => handleSave('pricing')}
                disabled={savingSection === 'pricing'}
                className="bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-semibold"
              >
                {savingSection === 'pricing' ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving Changes...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Pricing Settings
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payment Settings */}
        <TabsContent value="payment">
          <Card className="bg-[#111615] border-white/10">
            <CardHeader>
              <CardTitle className="text-[#F4F1E8]">Payment Gateway Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm text-[#929B95]">Razorpay Key ID</label>
                <Input
                  value={paymentSettings.razorpayKeyId}
                  onChange={(e) => setPaymentSettings({ ...paymentSettings, razorpayKeyId: e.target.value })}
                  className="mt-1 bg-[#080A0A] border-white/20 text-[#F4F1E8]"
                  placeholder="rzp_live_..."
                />
              </div>
              <div>
                <label className="text-sm text-[#929B95]">Razorpay Key Secret</label>
                <Input
                  type="password"
                  value={paymentSettings.razorpayKeySecret}
                  onChange={(e) => setPaymentSettings({ ...paymentSettings, razorpayKeySecret: e.target.value })}
                  className="mt-1 bg-[#080A0A] border-white/20 text-[#F4F1E8]"
                  placeholder="••••••••••••••••"
                />
              </div>
              <div>
                <label className="text-sm text-[#929B95]">Currency</label>
                <Input
                  value={paymentSettings.currency}
                  onChange={(e) => setPaymentSettings({ ...paymentSettings, currency: e.target.value })}
                  className="mt-1 bg-[#080A0A] border-white/20 text-[#F4F1E8]"
                  disabled
                />
              </div>
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4">
                <p className="text-sm text-yellow-400">
                  <Shield className="w-4 h-4 inline mr-2" />
                  Warning: These credentials are sensitive. Never share them publicly.
                </p>
              </div>
              <Button
                onClick={() => toast.success('Payment credentials saved!')}
                className="bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-semibold"
              >
                <Save className="w-4 h-4 mr-2" />
                Save Changes
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notification Settings */}
        <TabsContent value="notifications">
          <Card className="bg-[#111615] border-white/10">
            <CardHeader>
              <CardTitle className="text-[#F4F1E8]">Notification Preferences</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[#F4F1E8] font-medium">Email Notifications</p>
                  <p className="text-sm text-[#929B95]">Receive notifications via email</p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotificationSettings({ ...notificationSettings, emailNotifications: !notificationSettings.emailNotifications })}
                  className={`w-12 h-6 rounded-full transition-colors ${notificationSettings.emailNotifications ? 'bg-[#B6F36B]' : 'bg-gray-600'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full transition-transform ${notificationSettings.emailNotifications ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[#F4F1E8] font-medium">SMS Notifications</p>
                  <p className="text-sm text-[#929B95]">Receive notifications via SMS</p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotificationSettings({ ...notificationSettings, smsNotifications: !notificationSettings.smsNotifications })}
                  className={`w-12 h-6 rounded-full transition-colors ${notificationSettings.smsNotifications ? 'bg-[#B6F36B]' : 'bg-gray-600'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full transition-transform ${notificationSettings.smsNotifications ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[#F4F1E8] font-medium">Booking Confirmations</p>
                  <p className="text-sm text-[#929B95]">Send confirmation when booking is confirmed</p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotificationSettings({ ...notificationSettings, bookingConfirmations: !notificationSettings.bookingConfirmations })}
                  className={`w-12 h-6 rounded-full transition-colors ${notificationSettings.bookingConfirmations ? 'bg-[#B6F36B]' : 'bg-gray-600'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full transition-transform ${notificationSettings.bookingConfirmations ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[#F4F1E8] font-medium">Payment Alerts</p>
                  <p className="text-sm text-[#929B95]">Get notified for successful payments</p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotificationSettings({ ...notificationSettings, paymentAlerts: !notificationSettings.paymentAlerts })}
                  className={`w-12 h-6 rounded-full transition-colors ${notificationSettings.paymentAlerts ? 'bg-[#B6F36B]' : 'bg-gray-600'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full transition-transform ${notificationSettings.paymentAlerts ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </div>

              <Button
                onClick={() => toast.success('Notification settings saved!')}
                className="bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-semibold"
              >
                <Save className="w-4 h-4 mr-2" />
                Save Changes
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
