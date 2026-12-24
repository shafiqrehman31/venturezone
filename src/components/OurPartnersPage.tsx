import {
  Building2,
  ExternalLink,
  Globe,
  Landmark,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import type { CmsLandingConfig } from '../types/domain';
import dubaiSkylineHero from '../assets/images/dubai_skyline_night_hero_1798112962199.jpg';

export interface PartnerProfile {
  id: string;
  name: string;
  tagline: string;
  country: string;
  city: string;
  phoneDisplay: string;
  phoneHref?: string;
  email: string;
  websiteDisplay: string;
  websiteUrl: string;
  summary: string;
}

export const DEFAULT_PARTNER_EMAIL = 'info@simply-biz.com';

const PARTNER_SERVICES = [
  {
    number: '01.',
    title: 'Company Formation',
    description:
      'UAE Free Zone and Dubai Mainland LLC licensing with transparent government-vs-service fee splits and 48-hour digital e-license issuance.',
    icon: Building2,
  },
  {
    number: '02.',
    title: 'Dubai Market Presence',
    description:
      'Operating from Downtown Dubai to support international founders with investor visas, Emirates ID biometrics, and local PRO coordination.',
    icon: MapPin,
  },
  {
    number: '03.',
    title: 'Corporate Banking Support',
    description:
      'Compliance pre-vetting and onboarding coordination with Wio Business, Mashreq NeoBiz, and RAKBANK for newly formed UAE entities.',
    icon: Landmark,
  },
];

function UaeFlagIcon() {
  return (
    <svg
      className="h-3.5 w-5 shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(24,24,24,0.14)]"
      viewBox="0 0 24 16"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="24" height="5.34" fill="#00732F" />
      <rect x="0" y="5.34" width="24" height="5.33" fill="#FFFFFF" />
      <rect x="0" y="10.67" width="24" height="5.33" fill="#000000" />
      <rect x="0" y="0" width="6.5" height="16" fill="#FF0000" />
    </svg>
  );
}

function formatUaePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('971') && digits.length === 12) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }
  return raw.replace(/^\+/, '').trim();
}

interface OurPartnersPageProps {
  cms: Omit<CmsLandingConfig, 'updatedAt'>;
  onBackToSite: () => void;
}

export function OurPartnersPage({ cms }: OurPartnersPageProps) {
  const rawPhone =
    cms.phoneDisplay && cms.phoneDisplay !== 'WhatsApp Desk'
      ? cms.phoneDisplay.trim()
      : '971 52 732 9994';
  const phoneDisplay = formatUaePhone(rawPhone);
  const phoneDigits = rawPhone.replace(/\D/g, '') || '971527329994';
  const logoSrc = cms.logoDataUrl || '/assets/aistudio/Venture-Zone-Logo_0a72a1ee.png';
  const isCustomLogo = logoSrc.startsWith('data:');

  const partner: PartnerProfile = {
    id: 'venturezoneuae',
    name: 'VentureZone UAE',
    tagline: 'UAE Business Setup & Corporate Services',
    country: 'UAE',
    city: 'Dubai',
    phoneDisplay,
    phoneHref: `tel:+${phoneDigits}`,
    email: DEFAULT_PARTNER_EMAIL,
    websiteDisplay: 'www.venturezoneuae.com',
    websiteUrl: 'https://venturezoneuae.com',
    summary:
      'Corporate formation, investor visa processing, and UAE business banking advisory for international founders launching in Dubai Free Zones and Mainland.',
  };

  return (
    <div className="wsb-theme flex min-h-screen flex-col bg-[#F5F5F5] text-[#181818] selection:bg-[#B50000] selection:text-white">
      <main className="flex-1">
        {/* Full-Bleed Dubai Night Skyline Hero Band styled after wesetupbusiness.com */}
        <section
          className="relative overflow-hidden bg-[#0A0A0A] pb-32 pt-20 text-white sm:pb-40 sm:pt-28"
          style={{
            backgroundImage:
              'radial-gradient(ellipse at 50% 65%, rgba(120, 62, 18, 0.28), rgba(10, 10, 10, 0.96) 72%)',
          }}
        >
          <img
            src={dubaiSkylineHero}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-70"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/80 via-[#0E0A08]/50 to-black/85"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0A0A0A]/80 to-transparent"
          />

          <div className="relative mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
            <p className="text-xs font-medium uppercase tracking-[0.26em] text-neutral-200 sm:text-[13px]">
              We Setup Business
            </p>
            <h1 className="mx-auto mt-4 max-w-3xl text-balance text-[clamp(2.5rem,5vw,4.25rem)] font-bold leading-[1.06] tracking-[-0.02em] text-white">
              Our Partners
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base font-normal leading-relaxed text-neutral-200 sm:text-lg">
              Trusted partners who help entrepreneurs set up and grow their business in the UAE.
            </p>
          </div>
        </section>

        {/* Featured Partner Spotlight Card (clean hairline elevation on neutral canvas) */}
        <section
          id="partner-profile"
          className="relative z-10 scroll-mt-24 mx-auto -mt-20 max-w-6xl px-4 pb-20 sm:px-6 sm:pb-24 lg:px-8"
        >
          <article className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#D6D6D6] bg-white shadow-[0_24px_60px_-24px_rgba(0,0,0,0.22)] lg:grid-cols-12">
            {/* Left Identity Panel */}
            <div className="flex flex-col justify-between border-b border-[#E5E5E5] bg-[#FAFAFA] p-8 sm:p-10 lg:col-span-5 lg:border-b-0 lg:border-r">
              <div className="flex items-center gap-2 text-xs font-medium text-[#4A4A4A]">
                <UaeFlagIcon />
                <span className="font-semibold text-[#181818]">{partner.country}</span>
                <span aria-hidden="true" className="text-neutral-400">
                  ·
                </span>
                <span>City: {partner.city}</span>
              </div>

              <div className="my-10 flex flex-col items-center justify-center text-center lg:my-12">
                <div className="flex h-36 w-full max-w-[260px] items-center justify-center overflow-hidden">
                  <img
                    src={logoSrc}
                    alt={`${partner.name} logo`}
                    referrerPolicy="no-referrer"
                    className={
                      isCustomLogo
                        ? 'max-h-24 w-auto max-w-[240px] object-contain [image-rendering:-webkit-optimize-contrast]'
                        : 'h-48 w-auto max-w-[260px] object-contain contrast-[1.06] saturate-[1.12] [image-rendering:-webkit-optimize-contrast]'
                    }
                  />
                </div>
              </div>

              <div className="border-t border-[#E5E5E5] pt-5">
                <h2 className="text-2xl font-bold tracking-[-0.01em] text-[#181818]">
                  {partner.name}
                </h2>
                <p className="mt-1 text-xs font-semibold tracking-wide text-[#B50000]">
                  {partner.tagline}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[#4A4A4A]">{partner.summary}</p>
              </div>
            </div>

            {/* Right Partner Contact Directory */}
            <div className="flex flex-col justify-center p-8 sm:p-10 lg:col-span-7 lg:p-12">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B50000]">
                  Partner Contact Directory
                </p>
                <h3 className="mt-2 text-xl font-bold tracking-[-0.01em] text-[#181818] sm:text-2xl">
                  Connect Directly With {partner.name}
                </h3>

                <dl className="mt-8 divide-y divide-[#E5E5E5] border-y border-[#E5E5E5]">
                  {/* Phone & Email Row */}
                  <div className="grid grid-cols-1 gap-6 py-6 sm:grid-cols-2">
                    <div>
                      <dt className="flex items-center gap-2 text-xs font-semibold text-[#595959]">
                        <Phone className="h-3.5 w-3.5 text-[#B50000]" aria-hidden="true" />
                        <span>Phone Number</span>
                      </dt>
                      <dd className="mt-1.5 tabular-nums text-sm font-medium text-[#181818] sm:text-[15px]">
                        {partner.phoneHref ? (
                          <a
                            href={partner.phoneHref}
                            className="transition-colors hover:text-[#B50000] hover:underline"
                          >
                            {partner.phoneDisplay}
                          </a>
                        ) : (
                          <span>{partner.phoneDisplay}</span>
                        )}
                      </dd>
                    </div>

                    <div>
                      <dt className="flex items-center gap-2 text-xs font-semibold text-[#595959]">
                        <Mail className="h-3.5 w-3.5 text-[#B50000]" aria-hidden="true" />
                        <span>Email Address</span>
                      </dt>
                      <dd className="mt-1.5 text-sm font-medium text-[#181818] sm:text-[15px]">
                        <a
                          href={`mailto:${partner.email}`}
                          className="whitespace-nowrap transition-colors hover:text-[#B50000] hover:underline"
                        >
                          {partner.email}
                        </a>
                      </dd>
                    </div>
                  </div>

                  {/* Website Row */}
                  <div className="py-6">
                    <dt className="flex items-center gap-2 text-xs font-semibold text-[#595959]">
                      <Globe className="h-3.5 w-3.5 text-[#B50000]" aria-hidden="true" />
                      <span>Website</span>
                    </dt>
                    <dd className="mt-1.5 text-sm font-medium sm:text-[15px]">
                      <a
                        href={partner.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[#181818] transition-colors hover:text-[#B50000] hover:underline"
                      >
                        <span>{partner.websiteDisplay}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                      </a>
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Action Buttons matching wesetupbusiness.com geometry */}
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <a
                  href={partner.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-[#B50000] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#8F0000] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B50000]"
                >
                  <span>Visit Website</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>

                <a
                  href={`mailto:${partner.email}`}
                  className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-[#181818] bg-white px-6 text-sm font-semibold text-[#181818] transition-colors hover:bg-[#181818] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#181818]"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>Send Email</span>
                </a>
              </div>
            </div>
          </article>
        </section>

        {/* Core Services Band above footer styled after wesetupbusiness.com */}
        <section
          aria-labelledby="partner-services-heading"
          className="border-t border-[#E5E5E5] bg-white"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B50000]">
                Advisory Scope
              </p>
              <h2
                id="partner-services-heading"
                className="mt-2.5 text-balance text-2xl font-bold tracking-[-0.015em] text-[#181818] sm:text-3xl"
              >
                End-to-End UAE Business Setup Support
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-8">
              {PARTNER_SERVICES.map(({ number, title, description, icon: Icon }) => (
                <article
                  key={number}
                  className="group flex flex-col rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-8 transition-all duration-200 hover:border-[#B50000]/45 hover:bg-white hover:shadow-[0_18px_40px_-24px_rgba(0,0,0,0.16)]"
                >
                  <div className="flex items-center justify-between gap-4">
                    <span className="tabular-nums text-3xl font-bold tracking-[-0.02em] text-[#B50000]">
                      {number}
                    </span>
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F0] text-[#B50000] transition-colors duration-200 group-hover:bg-[#B50000] group-hover:text-white"
                      aria-hidden="true"
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>

                  <div className="mt-6 border-t border-[#E5E5E5] pt-6">
                    <h3 className="text-[19px] font-bold tracking-[-0.01em] text-[#181818]">
                      {title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#4A4A4A]">{description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Disclaimer Footer */}
      <footer className="border-t border-white/10 bg-[#121212] text-neutral-300">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="mx-auto max-w-3xl text-center text-xs leading-relaxed text-neutral-300 sm:text-sm">
            We Setup Business and its partners are independent business consultancies and are not
            affiliated with any UAE government authority. Licenses and visas are issued only by the
            relevant UAE authorities.
          </p>
        </div>
      </footer>
    </div>
  );
}
