import { MessageCircle } from 'lucide-react';
import {
  CONSULTANCY_EMAIL,
  CONSULTANCY_HOURS,
  CONSULTANCY_LEGAL_LINE,
  CONSULTANCY_LICENSE,
  CONSULTANCY_LOCATION,
  CONSULTANCY_PHONE_DISPLAY,
  buildConsultancyWaHref,
} from '../data/consultancy';
import type { CmsLandingConfig } from '../types/domain';

interface SiteFooterProps {
  cms: Omit<CmsLandingConfig, 'updatedAt'>;
  onNavigate: (slug: string) => void;
  onOpenBooking: (topic?: string) => void;
}

export function SiteFooter({ cms, onNavigate, onOpenBooking }: SiteFooterProps) {
  const rawSite = cms.siteName?.trim();
  const brandName =
    !rawSite || rawSite === 'Meridian Setup' ? 'Venture Zone' : rawSite;
  const waHref = buildConsultancyWaHref(cms.whatsappNumber);
  const cleanPhone =
    cms.phoneDisplay && cms.phoneDisplay !== 'WhatsApp Desk'
      ? cms.phoneDisplay.trim()
      : CONSULTANCY_PHONE_DISPLAY;
  const telHref = `tel:${cleanPhone.replace(/[^+\d]/g, '') || '+971527329994'}`;

  const socialLinks = [
    {
      name: 'LinkedIn',
      url: cms.socialLinkedin?.trim() || 'https://www.linkedin.com',
      icon: (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
        </svg>
      ),
    },
    {
      name: 'Instagram',
      url: cms.socialInstagram?.trim() || 'https://www.instagram.com',
      icon: (
        <svg
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <rect x="2" y="2" width="20" height="20" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
    {
      name: 'X',
      url: cms.socialX?.trim() || 'https://x.com',
      icon: (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
  ];

  return (
    <footer className="bg-[#0A0A0A] text-slate-300">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Logo, Legal Entity, Address, Contact, Social */}
          <div className="lg:col-span-5">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              aria-label="Venture Zone Home"
              className="flex items-center"
            >
              <img
                src={
                  cms.footerLogoDataUrl ||
                  '/assets/aistudio/Venture-Zone-Logos-white_949ee09f.png'
                }
                alt={brandName}
                className="h-11 w-auto object-contain [image-rendering:-webkit-optimize-contrast]"
              />
            </button>

            <div className="mt-4 space-y-1 text-xs leading-relaxed text-slate-400 sm:text-[13px]">
              <p className="text-slate-300">{CONSULTANCY_LEGAL_LINE}</p>
              <p>{CONSULTANCY_LICENSE}</p>
              <p>
                {CONSULTANCY_LOCATION} · {CONSULTANCY_HOURS}
              </p>
              <p className="flex flex-wrap items-center gap-x-2">
                <a href={`mailto:${CONSULTANCY_EMAIL}`} className="transition-colors hover:text-white">
                  {CONSULTANCY_EMAIL}
                </a>
                <span aria-hidden="true">·</span>
                <a href={telHref} className="transition-colors hover:text-white">
                  {cleanPhone}
                </a>
              </p>
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.name}
                  title={social.name}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-[#00b294]/50 hover:bg-white/10 hover:text-white"
                >
                  {social.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Column 2: Consultancy */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-sm font-bold text-white">Consultancy</h3>
            <ul className="mt-4 space-y-2.5 text-[13px] text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('free-zone-vs-mainland')}
                  className="text-left transition-colors hover:text-white"
                >
                  Free Zone vs Mainland
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('business-consultancy-services')}
                  className="text-left transition-colors hover:text-white"
                >
                  Consultancy Services
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('tax-advisory')}
                  className="text-left transition-colors hover:text-white"
                >
                  Tax Advisory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('banking-guidance')}
                  className="text-left transition-colors hover:text-white"
                >
                  Banking Guidance
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Resources */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-sm font-bold text-white">Resources</h3>
            <ul className="mt-4 space-y-2.5 text-[13px] text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-left transition-colors hover:text-white"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('guides')}
                  className="text-left transition-colors hover:text-white"
                >
                  Guides
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="text-left transition-colors hover:text-white"
                >
                  About
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="text-left transition-colors hover:text-white"
                >
                  Contact
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Get Started */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-sm font-bold text-white">Get Started</h3>
            <div className="mt-4 flex flex-col items-start gap-2.5">
              <button
                type="button"
                onClick={() => onOpenBooking()}
                className="inline-flex min-h-[40px] w-full max-w-[230px] items-center justify-center rounded-xl bg-[#ff0031] px-4 text-xs font-bold text-white transition-colors hover:bg-[#D90029]"
              >
                Book a Free Consultation
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] w-full max-w-[230px] items-center justify-center gap-1.5 rounded-xl bg-[#00b294] px-4 text-xs font-bold text-white transition-colors hover:bg-[#00967C]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>WhatsApp Us</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Disclaimer & Copyright Bar */}
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-[11px] leading-relaxed text-slate-400 sm:flex-row sm:items-center sm:text-xs">
          <p className="max-w-2xl">
            Venture Zone is a private business consultancy. We are not a government office and do
            not issue licenses, visas or official documents.
          </p>
          <p className="shrink-0 text-slate-500">
            © 2026 {CONSULTANCY_LEGAL_LINE}.
          </p>
        </div>
      </div>
    </footer>
  );
}
