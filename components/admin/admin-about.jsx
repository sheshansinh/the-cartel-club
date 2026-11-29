"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  BookOpen,
  Save,
  RefreshCw,
  ExternalLink,
  Plus,
  Trash2,
  Upload,
  Sparkles,
  RotateCcw,
  CheckCircle2,
} from 'lucide-react'
import { toast } from 'sonner'

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function compressImageFile(file, maxDimension = 1400, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read image'))
    reader.onload = (e) => {
      const img = new window.Image()
      img.onerror = () => reject(new Error('Invalid image file'))
      img.onload = () => {
        let { width, height } = img
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width)
            width = maxDimension
          } else {
            width = Math.round((width * maxDimension) / height)
            height = maxDimension
          }
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        canvas.getContext('2d').drawImage(img, 0, 0, width, height)
        let dataUrl = canvas.toDataURL('image/webp', quality)
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality)
        }
        const base64Length = dataUrl.split(',')[1]?.length || 0
        resolve({
          dataUrl,
          originalBytes: file.size,
          compressedBytes: Math.round((base64Length * 3) / 4),
        })
      }
      img.src = e.target.result
    }
    reader.readAsDataURL(file)
  })
}

export default function AdminAbout() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [compressing, setCompressing] = useState(false)
  const [compressionStats, setCompressionStats] = useState(null)
  const fileInputRef = useRef(null)

  const [about, setAbout] = useState({
    heroTitle: 'OUR STORY',
    heroSubtitle: '',
    storyImageUrl: '/images/logo.jpg',
    storyImageDataUrl: '',
    storyHeading: 'The Beginning',
    storyParagraph1: '',
    storyParagraph2: '',
    philosophyHeading: 'Our Philosophy',
    philosophySubtitle: '',
    pillars: [],
    ctaHeading: 'Experience It Yourself',
    ctaSubtitle: '',
    ctaButtonText: 'Book Your Table',
  })

  const fetchAbout = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      const res = await fetch('/api/admin/about', { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to load about settings')
      const data = await res.json()
      if (data.about) {
        setAbout({ ...data.about, storyImageDataUrl: '' })
      }
    } catch (err) {
      console.error(err)
      if (!silent) toast.error('Failed to load About Us settings')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAbout()
  }, [fetchAbout])

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      setCompressing(true)
      const res = await compressImageFile(file)
      setCompressionStats(res)
      setAbout((prev) => ({ ...prev, storyImageDataUrl: res.dataUrl }))
      toast.success(
        `Compressed ${formatBytes(res.originalBytes)} → ${formatBytes(res.compressedBytes)}`
      )
    } catch (err) {
      toast.error(err.message || 'Failed to compress image')
    } finally {
      setCompressing(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleSave = async (e) => {
    if (e) e.preventDefault()
    try {
      setSaving(true)
      const res = await fetch('/api/admin/about', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ about }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save About Us page')
      if (data.about) setAbout({ ...data.about, storyImageDataUrl: '' })
      setCompressionStats(null)
      toast.success('About Us page updated!')
    } catch (err) {
      toast.error(err.message || 'Failed to save About Us page')
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async () => {
    if (!window.confirm('Reset all About Us sections back to default content?')) return
    try {
      setSaving(true)
      const res = await fetch('/api/admin/about', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'RESET_DEFAULTS' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to reset')
      if (data.about) setAbout({ ...data.about, storyImageDataUrl: '' })
      toast.success('About Us reset to defaults')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const addPillar = () => {
    setAbout((prev) => ({
      ...prev,
      pillars: [...(prev.pillars || []), { title: '', desc: '' }],
    }))
  }

  const updatePillar = (index, field, val) => {
    setAbout((prev) => ({
      ...prev,
      pillars: prev.pillars.map((p, idx) =>
        idx === index ? { ...p, [field]: val } : p
      ),
    }))
  }

  const removePillar = (index) => {
    setAbout((prev) => ({
      ...prev,
      pillars: prev.pillars.filter((_, idx) => idx !== index),
    }))
  }

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-[#929B95]">
        Loading About Us manager...
      </div>
    )
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-space-grotesk text-[#F4F1E8] flex items-center gap-2.5">
            <BookOpen className="w-7 h-7 text-[#B6F36B]" />
            About Us Page Manager
          </h1>
          <p className="text-[#929B95] mt-1 text-sm">
            Edit every section, story photo, philosophy pillar, and CTA shown on{' '}
            <a
              href="/about"
              target="_blank"
              rel="noreferrer"
              className="text-[#B6F36B] hover:underline inline-flex items-center gap-1"
            >
              /about <ExternalLink className="w-3 h-3" />
            </a>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => fetchAbout()}
            className="border-white/15 bg-[#111615] text-[#F4F1E8] hover:bg-white/5"
          >
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Refresh
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            disabled={saving}
            className="border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
          >
            <RotateCcw className="w-4 h-4 mr-1.5" />
            Reset Defaults
          </Button>
          <Button
            type="submit"
            disabled={saving || compressing}
            className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-[#080A0A] font-semibold"
          >
            <Save className="w-4 h-4 mr-1.5" />
            {saving ? 'Saving...' : 'Save About Page'}
          </Button>
        </div>
      </div>

      {/* 1. Hero Section */}
      <Card className="bg-[#111615] border-white/10">
        <CardContent className="p-6 space-y-4">
          <h2 className="text-base font-bold font-space-grotesk text-[#B6F36B] uppercase tracking-wider">
            1. Hero Banner
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-[#929B95] block mb-1.5">Hero Title</label>
              <Input
                value={about.heroTitle}
                onChange={(e) => setAbout((p) => ({ ...p, heroTitle: e.target.value }))}
                className="bg-[#080A0A] border-white/15 text-sm font-bold text-[#F4F1E8]"
              />
            </div>
            <div>
              <label className="text-xs text-[#929B95] block mb-1.5">Hero Subtitle</label>
              <Input
                value={about.heroSubtitle}
                onChange={(e) => setAbout((p) => ({ ...p, heroSubtitle: e.target.value }))}
                className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Brand Story Section */}
      <Card className="bg-[#111615] border-white/10">
        <CardContent className="p-6 space-y-4">
          <h2 className="text-base font-bold font-space-grotesk text-[#B6F36B] uppercase tracking-wider">
            2. Brand Story &amp; Image
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-3">
              <div className="aspect-square rounded-xl bg-[#080A0A] border border-white/15 overflow-hidden flex items-center justify-center p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={about.storyImageDataUrl || about.storyImageUrl || '/images/logo.jpg'}
                  alt="Story preview"
                  className="w-full h-full object-contain"
                />
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                disabled={compressing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-[#B6F36B]/30 bg-[#B6F36B]/10 text-[#B6F36B] hover:bg-[#B6F36B]/20 text-xs"
              >
                <Upload className="w-3.5 h-3.5 mr-1.5" />
                {compressing ? 'Compressing...' : 'Upload & Compress Story Image'}
              </Button>
              {compressionStats && (
                <div className="p-2 rounded bg-[#B6F36B]/10 border border-[#B6F36B]/30 text-[11px] text-[#B6F36B] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {formatBytes(compressionStats.originalBytes)} → {formatBytes(compressionStats.compressedBytes)}
                  </span>
                </div>
              )}
              <Input
                value={about.storyImageUrl}
                onChange={(e) => setAbout((p) => ({ ...p, storyImageUrl: e.target.value }))}
                placeholder="/images/logo.jpg or image URL"
                className="bg-[#080A0A] border-white/15 text-xs text-[#F4F1E8]"
              />
            </div>

            <div className="lg:col-span-8 space-y-4">
              <div>
                <label className="text-xs text-[#929B95] block mb-1.5">Story Heading</label>
                <Input
                  value={about.storyHeading}
                  onChange={(e) => setAbout((p) => ({ ...p, storyHeading: e.target.value }))}
                  className="bg-[#080A0A] border-white/15 text-sm font-semibold text-[#F4F1E8]"
                />
              </div>
              <div>
                <label className="text-xs text-[#929B95] block mb-1.5">Paragraph 1</label>
                <textarea
                  rows={4}
                  value={about.storyParagraph1}
                  onChange={(e) => setAbout((p) => ({ ...p, storyParagraph1: e.target.value }))}
                  className="w-full rounded-md bg-[#080A0A] border border-white/15 px-3 py-2 text-sm text-[#F4F1E8]"
                />
              </div>
              <div>
                <label className="text-xs text-[#929B95] block mb-1.5">Paragraph 2</label>
                <textarea
                  rows={4}
                  value={about.storyParagraph2}
                  onChange={(e) => setAbout((p) => ({ ...p, storyParagraph2: e.target.value }))}
                  className="w-full rounded-md bg-[#080A0A] border border-white/15 px-3 py-2 text-sm text-[#F4F1E8]"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Philosophy & Value Pillars */}
      <Card className="bg-[#111615] border-white/10">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold font-space-grotesk text-[#B6F36B] uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              3. Philosophy &amp; Value Pillars ({about.pillars?.length || 0})
            </h2>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={addPillar}
              className="border-[#B6F36B]/30 text-[#B6F36B] hover:bg-[#B6F36B]/10 text-xs"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Add Pillar Card
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-[#929B95] block mb-1.5">Section Heading</label>
              <Input
                value={about.philosophyHeading}
                onChange={(e) => setAbout((p) => ({ ...p, philosophyHeading: e.target.value }))}
                className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
              />
            </div>
            <div>
              <label className="text-xs text-[#929B95] block mb-1.5">Section Subtitle</label>
              <Input
                value={about.philosophySubtitle}
                onChange={(e) => setAbout((p) => ({ ...p, philosophySubtitle: e.target.value }))}
                className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {(about.pillars || []).map((pillar, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-[#080A0A] border border-white/10 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-[#929B95]">Pillar #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => removePillar(idx)}
                    className="text-red-400 hover:text-red-300 p-1"
                    title="Delete pillar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <Input
                  value={pillar.title}
                  onChange={(e) => updatePillar(idx, 'title', e.target.value)}
                  placeholder="Title (e.g. Quality)"
                  className="bg-[#111615] border-white/15 text-sm font-semibold text-[#B6F36B]"
                />
                <textarea
                  rows={2}
                  value={pillar.desc}
                  onChange={(e) => updatePillar(idx, 'desc', e.target.value)}
                  placeholder="Description..."
                  className="w-full rounded-md bg-[#111615] border border-white/15 px-3 py-2 text-xs text-[#F4F1E8]"
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 4. Bottom Call-To-Action */}
      <Card className="bg-[#111615] border-white/10">
        <CardContent className="p-6 space-y-4">
          <h2 className="text-base font-bold font-space-grotesk text-[#B6F36B] uppercase tracking-wider">
            4. Bottom Call-To-Action (CTA)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-xs text-[#929B95] block mb-1.5">CTA Heading</label>
              <Input
                value={about.ctaHeading}
                onChange={(e) => setAbout((p) => ({ ...p, ctaHeading: e.target.value }))}
                className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
              />
            </div>
            <div>
              <label className="text-xs text-[#929B95] block mb-1.5">CTA Subtitle</label>
              <Input
                value={about.ctaSubtitle}
                onChange={(e) => setAbout((p) => ({ ...p, ctaSubtitle: e.target.value }))}
                className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
              />
            </div>
            <div>
              <label className="text-xs text-[#929B95] block mb-1.5">Button Text</label>
              <Input
                value={about.ctaButtonText}
                onChange={(e) => setAbout((p) => ({ ...p, ctaButtonText: e.target.value }))}
                className="bg-[#080A0A] border-white/15 text-sm text-[#B6F36B] font-semibold"
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
