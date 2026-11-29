"use client"

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Facebook,
  Globe,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Twitter,
  Youtube,
} from 'lucide-react'
import BookingModal from '@/components/booking-modal'

const FALLBACK_FOOTER = {
  brandName: 'THE CARTEL CLUB',
  tagline: 'The Cartel Club — Premium Pool & Snooker Lounge. Where Every Shot Tells a Story.',
  quickLinks: [
    { label: 'About Us', href: '/about' },
    { label: 'Gallery', href: '/gallery' },
    { label: 'Book Your Table', href: '#book-modal' },
    { label: 'Contact', href: '/contact' },
  ],
  phone: '+91 98765 43210',
  email: 'hello@thecartelclub.com',
  address: '123 Premium Street, City Center',
  openingHours: [
    'Mon - Thu: 12 PM - 11 PM',
    'Fri - Sat: 12 PM - 1 AM',
    'Sunday: 2 PM - 10 PM',
  ],
  copyrightText: `© ${new Date().getFullYear()} The Cartel Club. All rights reserved.`,
  socialLinks: [
    { platform: 'instagram', label: 'Instagram', url: '#' },
    { platform: 'facebook', label: 'Facebook', url: '#' },
  ],
}

function renderSocialIcon(platform) {
  switch ((platform || '').toLowerCase()) {
    case 'instagram':
      return <Instagram size={20} />
    case 'facebook':
      return <Facebook size={20} />
    case 'linkedin':
      return <Linkedin size={20} />
    case 'youtube':
      return <Youtube size={20} />
    case 'twitter':
      return <Twitter size={20} />
    case 'whatsapp':
      return <MessageCircle size={20} />
    default:
      return <Globe size={20} />
  }
}

export default function Footer() {
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false)
  const [footer, setFooter] = useState(FALLBACK_FOOTER)

  useEffect(() => {
    let active = true
    const loadFooter = async () => {
      try {
        const res = await fetch('/api/footer', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        if (active && data?.footer) {
          setFooter((prev) => ({ ...prev, ...data.footer }))
        }
      } catch {
        // Keep fallback footer if network fails
      }
    }
    loadFooter()
    return () => {
      active = false
    }
  }, [])

  return (
    <footer className="bg-[#111615] border-t border-white/10">
      <div className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          {/* Brand */}
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <img
                src="/images/logo.jpg"
                alt="The Cartel Club Logo"
                className="w-11 h-11 rounded-xl object-contain bg-black border border-white/15 p-0.5 shrink-0"
              />
              <h3 className="text-xl font-bold font-space-grotesk text-[#B6F36B] tracking-tight">
                {footer.brandName || 'THE CARTEL CLUB'}
              </h3>
            </Link>
            {footer.tagline && (
              <p className="text-sm text-[#929B95]">{footer.tagline}</p>
            )}
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-semibold mb-4 text-[#F4F1E8]">Quick Links</h4>
            <ul className="space-y-2 text-sm text-[#929B95]">
              {(footer.quickLinks || []).map((link, index) => (
                <li key={`${link.label}-${index}`}>
                  {link.href === '#book-modal' ? (
                    <button
                      type="button"
                      onClick={() => setIsBookingModalOpen(true)}
                      className="hover:text-[#B6F36B] transition-colors text-left"
                    >
                      {link.label}
                    </button>
                  ) : link.href?.startsWith('http') ? (
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#B6F36B] transition-colors"
                    >
                      {link.label}
                    </a>
                  ) : (
                    <Link
                      href={link.href || '/'}
                      className="hover:text-[#B6F36B] transition-colors"
                    >
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h4 className="font-semibold mb-4 text-[#F4F1E8]">Contact</h4>
            <ul className="space-y-3 text-sm text-[#929B95]">
              {footer.phone && (
                <li className="flex items-center gap-2">
                  <Phone size={16} className="shrink-0" />
                  <a
                    href={`tel:${footer.phone.replace(/\s+/g, '')}`}
                    className="hover:text-[#B6F36B] transition-colors"
                  >
                    {footer.phone}
                  </a>
                </li>
              )}
              {footer.email && (
                <li className="flex items-center gap-2">
                  <Mail size={16} className="shrink-0" />
                  <a
                    href={`mailto:${footer.email}`}
                    className="hover:text-[#B6F36B] transition-colors"
                  >
                    {footer.email}
                  </a>
                </li>
              )}
              {footer.address && (
                <li className="flex items-start gap-2">
                  <MapPin size={16} className="mt-0.5 shrink-0" />
                  <span>{footer.address}</span>
                </li>
              )}
            </ul>
          </div>

          {/* Opening Hours */}
          <div>
            <h4 className="font-semibold mb-4 text-[#F4F1E8]">Opening Hours</h4>
            <ul className="space-y-2 text-sm text-[#929B95]">
              {(footer.openingHours || []).map((line, index) => (
                <li key={index}>{line}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-sm text-[#929B95]">
            {footer.copyrightText || `© ${new Date().getFullYear()} The Cartel Club. All rights reserved.`}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            {(footer.socialLinks || []).map((social, index) => {
              const isExternal = social.url && social.url !== '#'
              return (
                <a
                  key={`${social.platform}-${index}`}
                  href={social.url || '#'}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  className="text-[#929B95] hover:text-[#B6F36B] transition-colors inline-flex items-center gap-1.5"
                  aria-label={social.label || social.platform || 'Social link'}
                  title={social.label || social.platform}
                >
                  {renderSocialIcon(social.platform)}
                </a>
              )
            })}
          </div>
        </div>
      </div>
      <BookingModal open={isBookingModalOpen} onOpenChange={setIsBookingModalOpen} />
    </footer>
  )
}
