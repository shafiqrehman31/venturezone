import { useState } from 'react';
import { Calendar, Menu, MessageCircle, Phone, X } from 'lucide-react';
import {
  CONSULTANCY_HOURS,
  CONSULTANCY_PHONE_DISPLAY,
  buildConsultancyWaHref,
  type ConsultancyNavItem,
} from '../data/consultancy';

interface SiteHeaderProps {
  currentSlug: string;
  navItems: ConsultancyNavItem[];
  onNavigate: (slug: string) => void;
  onOpenBooking: (topic?: string) => void;
  logoDataUrl?: string;
  siteName?: string;
  phoneDisplay?: string;
  whatsappNumber?: string;
}

export function SiteHeader({
  currentSlug,
  navItems,
  onNavigate,
  onOpenBooking,
  logoDataUrl,
  siteName,
  phoneDisplay,
  whatsappNumber,
}: SiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const rawSite = siteName?.trim();
  const brandName =
    !rawSite || rawSite === 'Meridian Setup' ? 'Venture Zone' : rawSite;

  const cleanPhoneLabel =
    phoneDisplay && phoneDisplay !== 'WhatsApp Desk'
      ? phoneDisplay.trim()
      : CONSULTANCY_PHONE_DISPLAY;
  const telHref = `tel:${cleanPhoneLabel.replace(/[^+\d]/g, '') || '+971527329994'}`;
  const waHref = buildConsultancyWaHref(whatsappNumber);

  function handleNavClick(slug: string) {
    onNavigate(slug);
    setMobileMenuOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl shadow-[0_2px_18px_-10px_rgba(10,10,10,0.08)]">
      {/* Top Dark Utility Bar */}
      <div className="bg-[#0A0A0A] text-white">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-3 px-4 py-1.5 sm:px-6 lg:px-8">
          <div className="hidden items-center gap-2 text-[11px] font-medium text-slate-200 md:flex">
            <span>Dubai Consultancy Desk</span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span>{CONSULTANCY_HOURS}</span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <a href={telHref} className="font-semibold text-white hover:text-[#00b294]">
              {cleanPhoneLabel}
            </a>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <a
              href={telHref}
              aria-label={`Call ${cleanPhoneLabel}`}
              className="group inline-flex min-h-[28px] items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#ff0031]"
            >
              <Phone className="h-3 w-3 shrink-0 text-[#ff0031] group-hover:text-white" />
              <span>Speak to an Advisor</span>
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[28px] items-center gap-1.5 rounded-full bg-[#00b294] px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#00967C]"
            >
              <MessageCircle className="h-3 w-3 shrink-0" />
              <span>Instant Desk</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Navigation Row */}
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:h-[72px] lg:px-8">
        {/* Left: Logo */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          aria-label="Venture Zone Home"
          className="flex shrink-0 items-center whitespace-nowrap"
        >
          <div className="flex h-12 items-center overflow-hidden lg:h-14">
            <img
              src={logoDataUrl || '/assets/aistudio/Venture-Zone-Logo_0a72a1ee.png'}
              alt={brandName}
              className={
                logoDataUrl?.startsWith('data:')
                  ? 'max-h-10 w-auto max-w-[150px] object-contain lg:max-h-11'
                  : 'h-[104px] w-auto max-w-[116px] object-contain contrast-[1.06] saturate-[1.15] sm:h-[118px] sm:max-w-[134px] xl:h-[110px] xl:max-w-[114px] 2xl:max-w-[138px] [image-rendering:-webkit-optimize-contrast]'
              }
            />
          </div>
        </button>

        {/* Center: 8 Consultancy Links (fits cleanly inside 1280px and 1440px) */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-0.5 xl:flex 2xl:gap-1.5"
        >
          {navItems.map((item) => {
            const active = currentSlug === item.slug;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.slug)}
                className={`relative shrink-0 whitespace-nowrap rounded-lg px-2 py-2 text-[12px] font-semibold transition-colors 2xl:px-2.5 2xl:text-[13px] ${
                  active
                    ? 'bg-[#ff0031]/[0.07] text-[#ff0031]'
                    : 'text-[#111827]/80 hover:bg-slate-100 hover:text-[#111827]'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span className="absolute inset-x-2 -bottom-0.5 h-0.5 rounded-full bg-[#ff0031]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Primary CTA + Mobile Toggle */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => onOpenBooking()}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#00b294] px-3 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#00967C] sm:min-h-[40px] sm:gap-2 sm:px-3.5 sm:text-[13px] xl:px-3.5 xl:text-[12.5px] 2xl:px-4 2xl:text-[13px]"
          >
            <Calendar className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span className="sm:hidden">Book Call</span>
            <span className="hidden sm:inline">Book a Free Consultation</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#111827] xl:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile / Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-200/80 bg-white px-4 py-3 xl:hidden">
          <nav aria-label="Mobile Navigation" className="flex flex-col space-y-1">
            {navItems.map((item) => {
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
