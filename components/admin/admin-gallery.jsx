"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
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
  Image as ImageIcon,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Upload,
  Eye,
  EyeOff,
  ExternalLink,
  CheckCircle2,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'

const CATEGORIES = ['Pool', 'Snooker', 'Interior', 'Events']

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * Compresses an uploaded image File in-browser using Canvas (max 1600px, WebP/JPEG @ 0.80 quality).
 */
async function compressImageFile(file, maxDimension = 1600, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read image file'))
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
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)

        let dataUrl = canvas.toDataURL('image/webp', quality)
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality)
        }

        const base64Length = dataUrl.split(',')[1]?.length || 0
        const compressedBytes = Math.round((base64Length * 3) / 4)

        resolve({
          dataUrl,
          originalBytes: file.size,
          compressedBytes,
          width,
          height,
        })
      }
      img.src = e.target.result
    }
    reader.readAsDataURL(file)
  })
}

export default function AdminGallery() {
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(true)
  const [filterCategory, setFilterCategory] = useState('All')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingImage, setEditingImage] = useState(null)
  const [saving, setSaving] = useState(false)
  const [compressing, setCompressing] = useState(false)
  const [compressionStats, setCompressionStats] = useState(null)
  const fileInputRef = useRef(null)

  const [form, setForm] = useState({
    title: '',
    category: 'Pool',
    sortOrder: '0',
    isActive: true,
    imageUrl: '',
    imageDataUrl: '',
  })

  const fetchImages = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      const res = await fetch('/api/admin/gallery', { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to load gallery images')
      const data = await res.json()
      setImages(data.images || [])
    } catch (err) {
      console.error(err)
      if (!silent) toast.error('Failed to load gallery images')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchImages()
  }, [fetchImages])

  const openAddDialog = () => {
    setEditingImage(null)
    setCompressionStats(null)
    setForm({
      title: '',
      category: 'Pool',
      sortOrder: String(images.length),
      isActive: true,
      imageUrl: '',
      imageDataUrl: '',
    })
    setDialogOpen(true)
  }

  const openEditDialog = (img) => {
    setEditingImage(img)
    setCompressionStats(null)
    setForm({
      title: img.title || '',
      category: img.category || 'Pool',
      sortOrder: String(img.sortOrder ?? 0),
      isActive: Boolean(img.isActive),
      imageUrl: img.imageUrl || '',
      imageDataUrl: '',
    })
    setDialogOpen(true)
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      setCompressing(true)
      const result = await compressImageFile(file)
      setCompressionStats(result)
      setForm((prev) => ({
        ...prev,
        imageDataUrl: result.dataUrl,
        title: prev.title || file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' '),
      }))
      const savedPct = result.originalBytes > 0
        ? Math.max(0, Math.round(((result.originalBytes - result.compressedBytes) / result.originalBytes) * 100))
        : 0
      toast.success(
        `Compressed ${formatBytes(result.originalBytes)} → ${formatBytes(result.compressedBytes)} (${savedPct}% smaller)`
      )
    } catch (err) {
      toast.error(err.message || 'Failed to compress image')
    } finally {
      setCompressing(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) {
      toast.error('Please enter an image title')
      return
    }
    if (!form.imageDataUrl && !form.imageUrl.trim()) {
      toast.error('Please upload an image or enter an image URL')
      return
    }
    try {
      setSaving(true)
      const res = await fetch('/api/admin/gallery', {
        method: editingImage ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingImage ? { id: editingImage.id } : {}),
          title: form.title.trim(),
          category: form.category,
          sortOrder: Number(form.sortOrder || 0),
          isActive: form.isActive,
          imageDataUrl: form.imageDataUrl || undefined,
          imageUrl: form.imageUrl.trim() || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save image')

      toast.success(editingImage ? 'Gallery image updated!' : 'Gallery image added!')
      setDialogOpen(false)
      await fetchImages(true)
    } catch (err) {
      toast.error(err.message || 'Failed to save image')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (img) => {
    try {
      const res = await fetch('/api/admin/gallery', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: img.id, isActive: !img.isActive }),
      })
      if (!res.ok) throw new Error('Failed to update visibility')
      toast.success(img.isActive ? 'Image hidden from /gallery' : 'Image visible on /gallery')
      await fetchImages(true)
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleDelete = async (img) => {
    if (!window.confirm(`Delete "${img.title}" from the gallery?`)) return
    try {
      const res = await fetch(`/api/admin/gallery?id=${img.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete image')
      toast.success('Gallery image deleted')
      await fetchImages(true)
    } catch (err) {
      toast.error(err.message)
    }
  }

  const visibleImages =
    filterCategory === 'All'
      ? images
      : images.filter((i) => i.category === filterCategory)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-space-grotesk text-[#F4F1E8] flex items-center gap-2.5">
            <ImageIcon className="w-7 h-7 text-[#B6F36B]" />
            Gallery Management
          </h1>
          <p className="text-[#929B95] mt-1 text-sm">
            Add, edit, or delete photos shown on{' '}
            <a
              href="/gallery"
              target="_blank"
              rel="noreferrer"
              className="text-[#B6F36B] hover:underline inline-flex items-center gap-1"
            >
              /gallery <ExternalLink className="w-3 h-3" />
            </a>{' '}
            — uploaded images are automatically compressed.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => fetchImages()}
            className="border-white/15 bg-[#111615] text-[#F4F1E8] hover:bg-white/5"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            onClick={openAddDialog}
            className="bg-[#B6F36B] text-[#080A0A] hover:bg-[#B6F36B]/90 font-semibold"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Image
          </Button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {['All', ...CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCategory(cat)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
              filterCategory === cat
                ? 'bg-[#B6F36B] text-[#080A0A]'
                : 'bg-[#111615] text-[#929B95] border border-white/10 hover:text-[#F4F1E8]'
            }`}
          >
            {cat} (
            {cat === 'All'
              ? images.length
              : images.filter((i) => i.category === cat).length}
            )
          </button>
        ))}
      </div>

      {/* Gallery Cards Grid */}
      {loading ? (
        <div className="py-16 text-center text-[#929B95] text-sm">
          Loading gallery images...
        </div>
      ) : visibleImages.length === 0 ? (
        <Card className="bg-[#111615] border-white/10">
          <CardContent className="py-16 text-center space-y-3">
            <ImageIcon className="w-10 h-10 text-[#929B95] mx-auto" />
            <p className="text-sm text-[#929B95]">
              No images in this category yet. Click &quot;Add Image&quot; to upload compressed photos!
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {visibleImages.map((img) => (
            <Card
              key={img.id}
              className={`bg-[#111615] border-white/10 overflow-hidden flex flex-col ${
                !img.isActive ? 'opacity-60' : ''
              }`}
            >
              <div className="relative aspect-video bg-[#080A0A] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.imageUrl}
                  alt={img.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2 left-2 flex items-center gap-1.5">
                  <Badge className="bg-black/70 text-[#F4F1E8] border border-white/15 text-[10px]">
                    {img.category}
                  </Badge>
                  <Badge
                    className={
                      img.isActive
                        ? 'bg-[#B6F36B]/90 text-black text-[10px] font-bold'
                        : 'bg-amber-500/80 text-black text-[10px] font-bold'
                    }
                  >
                    {img.isActive ? 'Visible' : 'Hidden'}
                  </Badge>
                </div>
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 text-[10px] font-mono text-[#929B95]">
                  #{img.sortOrder}
                </span>
              </div>

              <CardContent className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-sm text-[#F4F1E8] truncate">
                    {img.title}
                  </h3>
                  <p className="text-[11px] text-[#929B95] truncate mt-0.5">
                    {img.imageUrl}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditDialog(img)}
                    className="flex-1 h-8 border-white/15 bg-[#080A0A] text-[#F4F1E8] hover:border-[#B6F36B] hover:text-[#B6F36B] text-xs"
                  >
                    <Pencil className="w-3.5 h-3.5 mr-1" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggleActive(img)}
                    className="h-8 w-8 p-0 text-[#929B95] hover:text-[#F4F1E8]"
                    title={img.isActive ? 'Hide from /gallery' : 'Show on /gallery'}
                  >
                    {img.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(img)}
                    className="h-8 w-8 p-0 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                    title="Delete image"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Image Modal with Auto Compression */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-[#111615] border-white/15 text-[#F4F1E8] max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold font-space-grotesk flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-[#B6F36B]" />
              {editingImage ? 'Edit Gallery Image' : 'Add Gallery Image'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 pt-2 text-xs">
            {/* Upload & Auto-Compress Box */}
            <div className="p-4 rounded-xl bg-[#080A0A] border border-dashed border-[#B6F36B]/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#F4F1E8] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#B6F36B]" />
                  Upload Photo (Auto-Compressed)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={compressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold text-xs h-8"
                >
                  <Upload className="w-3.5 h-3.5 mr-1.5" />
                  {compressing ? 'Compressing...' : 'Choose Image'}
                </Button>
              </div>

              {compressionStats && (
                <div className="p-2.5 rounded-lg bg-[#B6F36B]/10 border border-[#B6F36B]/30 text-[#B6F36B] flex items-center gap-2 text-[11px]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Compressed: <strong>{formatBytes(compressionStats.originalBytes)}</strong> →{' '}
                    <strong>{formatBytes(compressionStats.compressedBytes)}</strong> ({compressionStats.width}×{compressionStats.height})
                  </span>
                </div>
              )}

              {(form.imageDataUrl || form.imageUrl) && (
                <div className="rounded-lg overflow-hidden border border-white/10 aspect-video bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={form.imageDataUrl || form.imageUrl}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="text-[11px] text-[#929B95] block mb-1">
                Image Title *
              </label>
              <Input
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Championship Pool Table 1"
                className="bg-[#080A0A] border-white/15 text-sm text-[#F4F1E8]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[#929B95] block mb-1">
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  className="w-full h-9 rounded-md bg-[#080A0A] border border-white/15 px-3 text-xs text-[#F4F1E8]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-[#929B95] block mb-1">
                  Sort Order
                </label>
                <Input
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                  className="bg-[#080A0A] border-white/15 text-sm font-mono text-[#F4F1E8] h-9"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] text-[#929B95] block mb-1">
                Or Image URL (Optional if uploaded above)
              </label>
              <Input
                value={form.imageUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
                placeholder="/api/media/... or https://..."
                className="bg-[#080A0A] border-white/15 text-xs text-[#F4F1E8]"
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-xs text-[#F4F1E8]">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="rounded border-[#B6F36B] bg-[#080A0A] text-[#B6F36B]"
              />
              Visible on public /gallery page
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                className="border-white/15 text-[#929B95]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving || compressing}
                className="bg-[#B6F36B] hover:bg-[#B6F36B]/90 text-black font-semibold"
              >
                {saving ? 'Saving...' : editingImage ? 'Save Changes' : 'Add to Gallery'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
