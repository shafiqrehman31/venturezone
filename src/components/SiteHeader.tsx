import { useState } from 'react';
import { Mail, Menu, MessageCircle, Phone, X } from 'lucide-react';
import type { NavMenuItem } from '../types/domain';

interface SiteHeaderProps {
  currentSlug: string;
  navItems: NavMenuItem[];
  onNavigate: (slug: string) => void;
  logoDataUrl?: string;
  siteName?: string;
  phoneDisplay?: string;
  whatsappNumber?: string;
}

export function SiteHeader({
  currentSlug,
  navItems,
  onNavigate,
  logoDataUrl,
  siteName,
  phoneDisplay,
  whatsappNumber,
}: SiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const rawSite = siteName?.trim();
  const brandName = !rawSite || rawSite === 'Meridian Setup' ? 'venturezoneuae.com' : rawSite;
  const visibleItems = navItems
    .filter((item) => item.visible)
    .sort((a, b) => a.order - b.order);

  const cleanPhoneLabel =
    phoneDisplay && phoneDisplay !== 'WhatsApp Desk' ? phoneDisplay.trim() : '+971 52 732 9994';
  const telHref = `tel:${cleanPhoneLabel.replace(/[^+\d]/g, '') || '+971527329994'}`;
  const cleanWaDigits = (whatsappNumber || '971527329994').replace(/\D/g, '') || '971527329994';
  const waHref = `https://wa.me/${cleanWaDigits}?text=${encodeURIComponent(
    'Hello Venture Zone UAE, I would like information on Dubai company formation.'
  )}`;

  function handleNavClick(slug: string) {
    onNavigate(slug);
    setMobileMenuOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl shadow-[0_4px_24px_-10px_rgba(17,24,39,0.08)]">
      {/* Top Sticky Contact Utility Bar (Right-Aligned Above Contact Us) */}
      <div className="border-b border-slate-800/80 bg-[#111827] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-1.5 sm:px-6 lg:px-8">
          <span className="hidden text-[11px] font-medium text-slate-300 md:inline">
            Dubai Formation Desk · Mon–Sat 9 AM – 8 PM GST
          </span>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2 sm:gap-2.5">
            <a
              href={telHref}
              aria-label={`Call ${cleanPhoneLabel}`}
              className="group inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#ff0031] sm:text-xs"
            >
              <Phone className="h-3.5 w-3.5 shrink-0 text-[#ff0031] group-hover:text-white" />
              <span>Speak to an Advisor</span>
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[#00b294] px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#00967C] sm:text-xs"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>WhatsApp Instant Desk</span>
            </a>
          </div>
        </div>
      </div>

      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 md:h-[74px] lg:px-8">
        {/* Zone 1: Brand / Uploaded Logo */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 font-display text-lg font-extrabold tracking-tight text-[#111827]"
        >
          <div className="flex h-12 items-center overflow-hidden md:h-14">
            <img
              src={logoDataUrl || '/assets/aistudio/Venture-Zone-Logo_0a72a1ee.png'}
              alt={brandName}
              className={
                logoDataUrl?.startsWith('data:')
                  ? 'max-h-11 w-auto max-w-[180px] object-contain md:max-h-14 md:max-w-[240px] [image-rendering:-webkit-optimize-contrast]'
                  : 'h-[112px] sm:h-[124px] md:h-[146px] lg:h-[160px] w-auto max-w-[132px] sm:max-w-[148px] md:max-w-[176px] lg:max-w-[196px] object-contain contrast-[1.06] saturate-[1.18] [image-rendering:-webkit-optimize-contrast]'
              }
            />
          </div>
        </button>

        {/* Zone 2: Dynamic Single-Line Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-6 text-sm font-semibold text-slate-600 md:flex"
        >
          {visibleItems.map((item) => {
            const active = currentSlug === item.slug;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.slug)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#ff0031] ${
                  active ? 'text-[#111827]' : 'text-slate-600'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#ff0031]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Menu Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('contact')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 text-xs font-bold text-white shadow-sm transition-colors whitespace-nowrap shrink-0 ${
              currentSlug === 'contact'
                ? 'bg-[#ff0031] hover:bg-[#D90029]'
                : 'bg-[#00b294] hover:bg-[#00967C]'
            }`}
          >
            <Mail className="h-4 w-4" />
            <span>Contact Us</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/80 text-[#111827] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col space-y-1">
            {visibleItems.map((item) => {
              const active = currentSlug === item.slug;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.slug)}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-left text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#ff0031] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
