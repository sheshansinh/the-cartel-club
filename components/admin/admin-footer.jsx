"use client"

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import {
  Plus,
  Trash2,
  Save,
  RotateCcw,
  Phone,
  Clock,
  Link2,
  Share2,
  Type,
  ExternalLink,
} from 'lucide-react'

const PLATFORM_OPTIONS = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'twitter', label: 'X / Twitter' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'globe', label: 'Website / Other' },
]

const EMPTY_FOOTER = {
  brandName: 'THE CARTEL CLUB',
  tagline: '',
  quickLinks: [],
  phone: '',
  email: '',
  address: '',
  openingHours: [],
  copyrightText: '',
  socialLinks: [],
}

export default function AdminFooter() {
  const [footer, setFooter] = useState(EMPTY_FOOTER)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const loadFooter = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/admin/footer', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load footer settings')
      setFooter({ ...EMPTY_FOOTER, ...(data.footer || {}) })
    } catch (error) {
      toast.error(error.message || 'Failed to load footer settings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFooter()
  }, [])

  const handleSave = async () => {
    try {
      setSaving(true)
      const res = await fetch('/api/admin/footer', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'UPDATE', footer }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save footer settings')
      setFooter({ ...EMPTY_FOOTER, ...(data.footer || {}) })
      toast.success('Footer updated! Changes are now live on the website.')
    } catch (error) {
      toast.error(error.message || 'Failed to save footer settings')
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async () => {
    if (!confirm('Reset all footer fields, links, and social icons to default values?')) return
    try {
      setSaving(true)
      const res = await fetch('/api/admin/footer', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'RESET_DEFAULTS' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to reset footer settings')
      setFooter({ ...EMPTY_FOOTER, ...(data.footer || {}) })
      toast.success('Footer reset to defaults.')
    } catch (error) {
      toast.error(error.message || 'Failed to reset footer settings')
    } finally {
      setSaving(false)
    }
  }

  const addQuickLink = () => {
    setFooter((prev) => ({
      ...prev,
      quickLinks: [...(prev.quickLinks || []), { label: '', href: '/' }],
    }))
  }

  const updateQuickLink = (index, field, value) => {
    setFooter((prev) => ({
      ...prev,
      quickLinks: prev.quickLinks.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      ),
    }))
  }

  const removeQuickLink = (index) => {
    setFooter((prev) => ({
      ...prev,
      quickLinks: prev.quickLinks.filter((_, idx) => idx !== index),
    }))
  }

  const addOpeningHour = () => {
    setFooter((prev) => ({
      ...prev,
      openingHours: [...(prev.openingHours || []), ''],
    }))
  }

  const updateOpeningHour = (index, value) => {
    setFooter((prev) => ({
      ...prev,
      openingHours: prev.openingHours.map((item, idx) => (idx === index ? value : item)),
    }))
  }

  const removeOpeningHour = (index) => {
    setFooter((prev) => ({
      ...prev,
      openingHours: prev.openingHours.filter((_, idx) => idx !== index),
    }))
  }

  const addSocialLink = () => {
    setFooter((prev) => ({
      ...prev,
      socialLinks: [
        ...(prev.socialLinks || []),
        { platform: 'linkedin', label: 'LinkedIn', url: 'https://' },
      ],
    }))
  }

  const updateSocialLink = (index, field, value) => {
    setFooter((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.map((item, idx) => {
        if (idx !== index) return item
        const updated = { ...item, [field]: value }
        if (field === 'platform') {
          const matched = PLATFORM_OPTIONS.find((opt) => opt.value === value)
          if (matched && (!item.label || PLATFORM_OPTIONS.some((o) => o.label === item.label))) {
            updated.label = matched.label
          }
        }
        return updated
      }),
    }))
  }

  const removeSocialLink = (index) => {
    setFooter((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.filter((_, idx) => idx !== index),
    }))
  }

  if (loading) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Loading footer settings...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Footer Management</h2>
          <p className="text-sm text-muted-foreground">
            Edit website footer contact details, opening hours, quick links, copyright text, and social media links.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <a href="/" target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4 mr-2" />
              View Website
            </a>
          </Button>
          <Button variant="outline" onClick={handleReset} disabled={saving}>
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset Defaults
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Brand & Copyright */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Type className="h-4 w-4 text-primary" />
              Brand & Copyright
            </CardTitle>
            <CardDescription>
              Control the club name, footer description, and bottom copyright notice.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="footer-brand" className="text-sm font-medium leading-none block">
                Brand Name
              </label>
              <Input
                id="footer-brand"
                value={footer.brandName}
                onChange={(e) => setFooter({ ...footer, brandName: e.target.value })}
                placeholder="THE CARTEL CLUB"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="footer-tagline" className="text-sm font-medium leading-none block">
                Tagline / Description
              </label>
              <textarea
                id="footer-tagline"
                rows={3}
                value={footer.tagline}
                onChange={(e) => setFooter({ ...footer, tagline: e.target.value })}
                placeholder="A luxury snooker & pool destination..."
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="footer-copyright" className="text-sm font-medium leading-none block">
                Copyright Text
              </label>
              <Input
                id="footer-copyright"
                value={footer.copyrightText}
                onChange={(e) => setFooter({ ...footer, copyrightText: e.target.value })}
                placeholder="© 2026 The Cartel Club. All rights reserved."
              />
            </div>
          </CardContent>
        </Card>

        {/* Contact Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Phone className="h-4 w-4 text-primary" />
              Contact Details
            </CardTitle>
            <CardDescription>
              Phone, email, and street address shown in the footer Contact column.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="footer-phone" className="text-sm font-medium leading-none block">
                Phone Number
              </label>
              <Input
                id="footer-phone"
                value={footer.phone}
                onChange={(e) => setFooter({ ...footer, phone: e.target.value })}
                placeholder="+91 98765 43210"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="footer-email" className="text-sm font-medium leading-none block">
                Email Address
              </label>
              <Input
                id="footer-email"
                type="email"
                value={footer.email}
                onChange={(e) => setFooter({ ...footer, email: e.target.value })}
                placeholder="hello@thecartelclub.com"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="footer-address" className="text-sm font-medium leading-none block">
                Street Address
              </label>
              <textarea
                id="footer-address"
                rows={2}
                value={footer.address}
                onChange={(e) => setFooter({ ...footer, address: e.target.value })}
                placeholder="123 Premium Street, City Center"
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </CardContent>
        </Card>

        {/* Opening Hours */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4 text-primary" />
                Opening Hours
              </CardTitle>
              <CardDescription>
                Add, edit, or remove opening hour lines displayed in the footer.
              </CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={addOpeningHour}>
              <Plus className="h-4 w-4 mr-1" />
              Add Line
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {(footer.openingHours || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No opening hour lines added yet.</p>
            ) : (
              footer.openingHours.map((line, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    value={line}
                    onChange={(e) => updateOpeningHour(index, e.target.value)}
                    placeholder="e.g. Mon - Thu: 12 PM - 11 PM"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => removeOpeningHour(index)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Quick Links */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Link2 className="h-4 w-4 text-primary" />
                Quick Links
              </CardTitle>
              <CardDescription>
                Manage navigation links in the footer. Use #book-modal to open the booking modal.
              </CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={addQuickLink}>
              <Plus className="h-4 w-4 mr-1" />
              Add Link
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {(footer.quickLinks || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No quick links added yet.</p>
            ) : (
              footer.quickLinks.map((link, index) => (
                <div key={index} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-center">
                  <Input
                    value={link.label}
                    onChange={(e) => updateQuickLink(index, 'label', e.target.value)}
                    placeholder="Link Label (e.g. About Us)"
                  />
                  <Input
                    value={link.href}
                    onChange={(e) => updateQuickLink(index, 'href', e.target.value)}
                    placeholder="URL / Path (e.g. /about)"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => removeQuickLink(index)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Social Links */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Share2 className="h-4 w-4 text-primary" />
              Social Media & Extra Links
            </CardTitle>
            <CardDescription>
              Add Instagram, Facebook, LinkedIn, YouTube, X/Twitter, WhatsApp, or any custom link to the footer bottom bar.
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={addSocialLink}>
            <Plus className="h-4 w-4 mr-1" />
            Add Social Link
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {(footer.socialLinks || []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No social links configured.</p>
          ) : (
            footer.socialLinks.map((social, index) => (
              <div
                key={index}
                className="grid grid-cols-1 md:grid-cols-[180px_1fr_2fr_auto] gap-2 items-center p-3 rounded-lg border bg-muted/20"
              >
                <select
                  value={social.platform || 'globe'}
                  onChange={(e) => updateSocialLink(index, 'platform', e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {PLATFORM_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <Input
                  value={social.label}
                  onChange={(e) => updateSocialLink(index, 'label', e.target.value)}
                  placeholder="Label (e.g. LinkedIn)"
                />
                <Input
                  value={social.url}
                  onChange={(e) => updateSocialLink(index, 'url', e.target.value)}
                  placeholder="https://linkedin.com/company/..."
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => removeSocialLink(index)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
