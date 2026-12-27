import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import {
  ArrowRight,
  Award,
  Building2,
  Check,
  ChevronDown,
  FileDown,
  FileText,
  Landmark,
  MessageCircle,
  Scale,
  ShieldCheck,
  Star,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {
  CONSULTANCY_FAQS,
  CONSULTANCY_NAV_ITEMS,
  CONSULTANCY_REVIEWS,
  CONSULTATION_PROCESS_STEPS,
  HERO_FOCUS_OPTIONS,
  HOME_SERVICES,
  WHY_CHOOSE_ITEMS,
  buildConsultancyWaHref,
  type AdvisoryGuideArticle,
} from '../data/consultancy';
import { DEFAULT_CMS_LANDING } from '../data/defaults';
import { db } from '../lib/firebase';
import type { CmsLandingConfig, NavMenuItem } from '../types/domain';
import {
  BankingReadinessModal,
  BookConsultationModal,
  FreeGuideModal,
  GuideArticleModal,
  TaxReadinessModal,
} from './ConsultancyModals';
import {
  AboutPage,
  BankingGuidancePage,
  ConsultancyContactPage,
  ConsultancyServicesPage,
  FreeZoneVsMainlandPage,
  GuidesLibraryPage,
  TaxAdvisoryPage,
} from './ConsultancyPages';
import { LegalPageView, isLegalSlug } from './LegalPages';
import { OurPartnersPage } from './OurPartnersPage';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import { CustomMenuPage } from './SiteSubpages';

const BUILT_IN_AND_LEGACY_SLUGS = new Set([
  'home',
  'free-zone-vs-mainland',
  'free-zones',
  'mainland',
  'business-consultancy-services',
  'consultancy-services',
  'tax-advisory',
  'banking-guidance',
  'banking',
  'guides',
  'about',
  'contact',
  'our-partners',
  'partners',
  'thank-you',
]);

const PAGE_TITLES: Record<string, string> = {
  home: 'Venture Zone — Independent Business Consultancy in Dubai',
  'free-zone-vs-mainland': 'Free Zone vs Mainland in Dubai — Venture Zone',
  'free-zones': 'Free Zone vs Mainland in Dubai — Venture Zone',
  mainland: 'Free Zone vs Mainland in Dubai — Venture Zone',
  'business-consultancy-services': 'Business Consultancy Services in Dubai — Venture Zone',
  'consultancy-services': 'Business Consultancy Services in Dubai — Venture Zone',
  'tax-advisory': 'Corporate Tax & VAT Advisory UAE — Venture Zone',
  'banking-guidance': 'UAE Business Banking Guidance — Venture Zone',
  banking: 'UAE Business Banking Guidance — Venture Zone',
  guides: 'UAE Business Guides — Venture Zone',
  about: 'About Venture Zone — Independent Business Consultants in Dubai',
  contact: 'Book Your Free Consultation — Venture Zone',
  'our-partners': 'Our Partners — VentureZone UAE | We Setup Business',
  partners: 'Our Partners — VentureZone UAE | We Setup Business',
};

function resolveInitialSlug(): string {
  const cleaned = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  return cleaned || 'home';
}

function getHeroOptionIcon(id: string) {
  switch (id) {
    case 'company-formation':
      return Building2;
    case 'free-zone-mainland':
      return Scale;
    case 'business-planning':
      return TrendingUp;
    case 'tax-advisory':
      return FileText;
    case 'banking-guidance':
      return Landmark;
    default:
      return Building2;
  }
}

function getHomeServiceIcon(id: string) {
  switch (id) {
    case 'fz-ml':
      return Scale;
    case 'planning':
      return TrendingUp;
    case 'tax':
      return FileText;
    case 'banking':
      return Landmark;
    default:
      return Scale;
  }
}

function getWhyChooseIcon(id: string) {
  switch (id) {
    case 'independent':
      return ShieldCheck;
    case 'written':
      return FileText;
    case 'experienced':
      return Award;
    case 'single-contact':
      return UserCheck;
    default:
      return ShieldCheck;
  }
}

export function LandingPage() {
  const [currentSlug, setCurrentSlug] = useState<string>(resolveInitialSlug);
  const [cms, setCms] = useState<Omit<CmsLandingConfig, 'updatedAt'>>(DEFAULT_CMS_LANDING);
  const [customDbNavItems, setCustomDbNavItems] = useState<NavMenuItem[]>([]);

  // Hero Quick Consultation Selector state
  const [selectedFocusId, setSelectedFocusId] = useState<string>(HERO_FOCUS_OPTIONS[0].id);
  const selectedFocus =
    HERO_FOCUS_OPTIONS.find((opt) => opt.id === selectedFocusId) || HERO_FOCUS_OPTIONS[0];

  // FAQ accordion state
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Modals state
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingTopic, setBookingTopic] = useState<string | undefined>(undefined);
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [taxToolOpen, setTaxToolOpen] = useState(false);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [activeGuide, setActiveGuide] = useState<AdvisoryGuideArticle | null>(null);

  useEffect(() => {
    function syncRouteFromLocation() {
      setCurrentSlug(resolveInitialSlug());
    }
    window.addEventListener('popstate', syncRouteFromLocation);
    return () => window.removeEventListener('popstate', syncRouteFromLocation);
  }, []);

  // Real-time CMS Landing sync (preserves logo, contact phone, WhatsApp, and social links)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'cmsLanding', 'main'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as CmsLandingConfig;
        const isLegacySeed = !data.siteName || data.siteName === 'Meridian Setup';
        const rawWaDigits = (data.whatsappNumber || '').replace(/[^\d]/g, '');
        const isLegacyWhatsapp =
          !rawWaDigits || rawWaDigits === '971504829100' || rawWaDigits === '504829100';
        const isLegacyPhone =
          !data.phoneDisplay ||
          data.phoneDisplay === 'WhatsApp Desk' ||
          data.phoneDisplay.replace(/[^\d]/g, '') === '971504829100';
        setCms((prev) => ({
          ...prev,
          ...data,
          whatsappNumber: isLegacyWhatsapp
            ? DEFAULT_CMS_LANDING.whatsappNumber
            : data.whatsappNumber,
          phoneDisplay: isLegacyPhone ? DEFAULT_CMS_LANDING.phoneDisplay : data.phoneDisplay,
          siteName: isLegacySeed ? DEFAULT_CMS_LANDING.siteName : data.siteName,
          logoDataUrl: data.logoDataUrl || DEFAULT_CMS_LANDING.logoDataUrl,
          footerLogoDataUrl: data.footerLogoDataUrl || DEFAULT_CMS_LANDING.footerLogoDataUrl,
          faviconDataUrl: data.faviconDataUrl || DEFAULT_CMS_LANDING.faviconDataUrl,
        }));
      },
      () => {
        // Silent fallback to defaults
      }
    );
    return () => unsub();
  }, []);

  // Preserve any custom Admin-created pages that don't collide with built-in/legacy slugs
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'navMenuItems'), where('order', '>=', 0)),
      (snap) => {
        if (snap.empty) return;
        const extras = snap.docs
          .map((d) => d.data() as NavMenuItem)
          .filter((item) => item.visible && !BUILT_IN_AND_LEGACY_SLUGS.has(item.slug.toLowerCase()))
          .sort((a, b) => a.order - b.order);
        setCustomDbNavItems(extras);
      },
      () => {
        // Silent fallback
      }
    );
    return () => unsub();
  }, []);

  // Sync document title
  useEffect(() => {
    document.title =
      PAGE_TITLES[currentSlug] || 'Venture Zone — Independent Business Consultancy in Dubai';
  }, [currentSlug]);

  // Sync favicon
  useEffect(() => {
    let link = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
    const targetIcon = cms.faviconDataUrl || DEFAULT_CMS_LANDING.faviconDataUrl;
    if (targetIcon) {
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = targetIcon;
    }
  }, [cms.faviconDataUrl]);

  function navigatePage(nextSlug: string) {
    const clean = nextSlug.replace(/^\/+|\/+$/g, '').toLowerCase() || 'home';
    const search = window.location.search || '';
    const nextPath = clean === 'home' ? `/${search}` : `/${clean}${search}`;
    window.history.pushState({}, '', nextPath);
    setCurrentSlug(clean);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openBookingModal(topic?: string) {
    setBookingTopic(topic);
    setBookingOpen(true);
  }

  // Unlisted /our-partners and /partners routes (keep approved We Setup Business theme untouched)
  if (currentSlug === 'our-partners' || currentSlug === 'partners') {
    return <OurPartnersPage cms={cms} onBackToSite={() => navigatePage('home')} />;
  }

  const waHref = buildConsultancyWaHref(cms.whatsappNumber);
  const activeLegalSlug = isLegalSlug(currentSlug) ? currentSlug : null;
  const matchedCustomPage = customDbNavItems.find(
    (item) => item.slug.toLowerCase() === currentSlug
  );

  // Merge the 8 Vercel nav items plus any custom admin-added pages
  const headerNavItems = [
    ...CONSULTANCY_NAV_ITEMS,
    ...customDbNavItems.map((item) => ({
      id: item.id,
      label: item.label,
      slug: item.slug,
    })),
  ];

  // Normalize active slug for nav highlight when hitting legacy aliases
  const activeNavSlug =
    currentSlug === 'free-zones' || currentSlug === 'mainland'
      ? 'free-zone-vs-mainland'
      : currentSlug === 'consultancy-services'
      ? 'business-consultancy-services'
      : currentSlug === 'banking'
      ? 'banking-guidance'
      : currentSlug;

  const isFreeZoneVsMainland =
    currentSlug === 'free-zone-vs-mainland' ||
    currentSlug === 'free-zones' ||
    currentSlug === 'mainland';
  const isConsultancyServices =
    currentSlug === 'business-consultancy-services' ||
    currentSlug === 'consultancy-services';
  const isTaxAdvisory = currentSlug === 'tax-advisory';
  const isBankingGuidance =
    currentSlug === 'banking-guidance' || currentSlug === 'banking';
  const isGuides = currentSlug === 'guides';
  const isAbout = currentSlug === 'about';
  const isContact = currentSlug === 'contact';
  const isKnownSubpage =
    Boolean(activeLegalSlug) ||
    Boolean(matchedCustomPage) ||
    isFreeZoneVsMainland ||
    isConsultancyServices ||
    isTaxAdvisory ||
    isBankingGuidance ||
    isGuides ||
    isAbout ||
    isContact;

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-[#1E293B]">
      <SiteHeader
        currentSlug={isKnownSubpage ? activeNavSlug : 'home'}
        navItems={headerNavItems}
        onNavigate={navigatePage}
        onOpenBooking={openBookingModal}
        logoDataUrl={cms.logoDataUrl}
        siteName={cms.siteName}
        phoneDisplay={cms.phoneDisplay}
        whatsappNumber={cms.whatsappNumber}
      />

      <main>
        {activeLegalSlug && (
          <LegalPageView
            slug={activeLegalSlug}
            cms={cms}
            onNavigate={navigatePage}
            onStartQuote={() => openBookingModal()}
          />
        )}

        {!activeLegalSlug && isFreeZoneVsMainland && (
          <FreeZoneVsMainlandPage
            cms={cms}
            onOpenBooking={openBookingModal}
            onOpenGuideModal={() => setGuideModalOpen(true)}
          />
        )}

        {!activeLegalSlug && isConsultancyServices && (
          <ConsultancyServicesPage
            cms={cms}
            onOpenBooking={openBookingModal}
            onOpenGuideModal={() => setGuideModalOpen(true)}
          />
        )}

        {!activeLegalSlug && isTaxAdvisory && (
          <TaxAdvisoryPage
            onOpenBooking={openBookingModal}
            onOpenTaxTool={() => setTaxToolOpen(true)}
          />
        )}

        {!activeLegalSlug && isBankingGuidance && (
          <BankingGuidancePage
            onOpenBooking={openBookingModal}
            onOpenBankModal={() => setBankModalOpen(true)}
          />
        )}

        {!activeLegalSlug && isGuides && (
          <GuidesLibraryPage
            onReadGuide={(guide) => setActiveGuide(guide)}
            onOpenGuideModal={() => setGuideModalOpen(true)}
          />
        )}

        {!activeLegalSlug && isAbout && (
          <AboutPage onOpenBooking={openBookingModal} />
        )}

        {!activeLegalSlug && isContact && <ConsultancyContactPage cms={cms} />}

        {!activeLegalSlug && matchedCustomPage && (
          <CustomMenuPage
            menuItem={matchedCustomPage}
            onStartQuote={() => openBookingModal()}
          />
        )}

        {!isKnownSubpage && (
          <>
            {/* HERO SECTION: Subtle architectural grid + 2 balanced white cards */}
            <section className="relative overflow-hidden border-b border-slate-200/70 bg-[#FAFAFB]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,0,49,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,0,49,0.035)_1px,transparent_1px)] bg-[size:44px_44px]"
              />
              <div className="relative mx-auto max-w-[1260px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
                <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-7">
                  {/* Left Hero Card */}
                  <div className="flex flex-col justify-between rounded-[26px] border border-slate-200/80 bg-white p-6 shadow-[0_18px_45px_-20px_rgba(10,10,10,0.08)] sm:p-9 lg:col-span-6">
                    <div>
                      <p className="text-xs font-bold text-[#ff0031]">
                        Independent Business Consultancy · Free 30-Minute Consultation
                      </p>
                      <h1 className="mt-3 font-display text-[30px] font-extrabold leading-[1.12] tracking-tight text-[#111827] sm:text-[38px] lg:text-[40px]">
                        Business Consultancy in Dubai for Founders Who Want the Right Start
                      </h1>
                      <p className="mt-4 text-[15px] leading-relaxed text-slate-600">
                        Venture Zone is an independent team of business consultants in the UAE. We
                        help you choose the right structure, plan your business and prepare for tax
                        and banking, so every decision is made with clear advice.
                      </p>

                      <ul className="mt-5 space-y-2.5 text-[13.5px] font-semibold text-[#111827]">
                        {[
                          'Independent advice tailored to your business model',
                          'Clear written recommendation after every consultation',
                          'Corporate tax, VAT & banking document guidance',
                        ].map((item) => (
                          <li key={item} className="flex items-center gap-2.5">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#00b294]/12 text-[#00967C]">
                              <Check className="h-3 w-3" strokeWidth={3} />
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-7">
                      <div className="flex flex-wrap items-center gap-2.5 xl:flex-nowrap">
                        <button
                          type="button"
                          onClick={() => openBookingModal()}
                          className="inline-flex min-h-[46px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-[#ff0031] px-5 text-[13.5px] font-bold text-white shadow-sm transition-colors hover:bg-[#D90029]"
                        >
                          Book a Free Consultation
                        </button>
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#00b294] px-4 text-[13.5px] font-bold text-white shadow-sm transition-colors hover:bg-[#00967C] xl:px-5"
                        >
                          <MessageCircle className="h-4 w-4 shrink-0" />
                          <span>Talk to an Advisor on WhatsApp</span>
                        </a>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-bold text-[#F59E0B]">
                          <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                          4.9/5
                        </span>
                        <span className="font-bold text-[#111827]">from 300+ Google reviews</span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span>300+ founders advised</span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span>8+ years in Dubai</span>
                      </div>
                    </div>
                  </div>

                  {/* Right Hero Card: Quick Consultation Selector */}
                  <div className="flex flex-col justify-between rounded-[26px] border border-slate-200/80 bg-white p-6 shadow-[0_18px_45px_-20px_rgba(10,10,10,0.08)] sm:p-9 lg:col-span-6">
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <h2 className="font-display text-xl font-extrabold tracking-tight text-[#111827]">
                          Quick Consultation Selector
                        </h2>
                        <span className="shrink-0 text-xs font-bold text-[#00b294]">
                          Free 30-Min Call
                        </span>
                      </div>

                      {/* Red-to-Teal Progress Bar */}
                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#ff0031] to-[#00b294]" />
                      </div>

                      <p className="mt-4 text-xs font-medium text-slate-600">
                        Choose the advisory topic you would like to discuss with a consultant:
                      </p>

                      {/* 5 Selectable Advisory Cards (1st full-width + 2x2) */}
                      <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {HERO_FOCUS_OPTIONS.map((opt, idx) => {
                          const active = selectedFocusId === opt.id;
                          const Icon = getHeroOptionIcon(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setSelectedFocusId(opt.id)}
                              className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                                idx === 0 ? 'sm:col-span-2' : ''
                              } ${
                                active
                                  ? 'border-[#ff0031] bg-[#ff0031]/[0.04] shadow-[0_6px_20px_-10px_rgba(255,0,49,0.28)]'
                                  : 'border-slate-200/90 bg-white hover:border-slate-300'
                              }`}
                            >
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                  active
                                    ? 'bg-[#ff0031] text-white'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                <Icon className="h-4 w-4" />
                              </span>
                              <span className="min-w-0">
                                <span className="block text-[13px] font-bold leading-snug text-[#111827]">
                                  {opt.title}
                                </span>
                                <span className="block text-[11.5px] leading-snug text-slate-500">
                                  {opt.subtitle}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-7 space-y-3">
                      <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs">
                        <span className="font-medium text-slate-500">Selected focus:</span>
                        <span className="font-bold text-[#111827]">{selectedFocus.title}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openBookingModal(selectedFocus.topicValue)}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#ff0031] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#D90029]"
                      >
                        <span>Book a Free Consultation</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* WHAT WE HELP WITH */}
            <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
              <div className="text-center">
                <p className="text-xs font-bold text-[#ff0031]">What We Help With</p>
                <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
                  Business Consulting Services in Dubai
                </h2>
              </div>

              <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {HOME_SERVICES.map((service) => {
                  const Icon = getHomeServiceIcon(service.id);
                  return (
                    <article
                      key={service.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
                    >
                      <div>
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff0031]/[0.07] text-[#ff0031]">
                          <Icon className="h-4 w-4" />
                        </span>
                        <h3 className="mt-5 font-display text-base font-bold leading-snug text-[#111827]">
                          {service.title}
                        </h3>
                        <p className="mt-2.5 text-[13px] leading-relaxed text-slate-600">
                          {service.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigatePage(service.slug)}
                        className="mt-6 inline-flex items-center justify-between gap-2 text-left text-[13px] font-bold text-[#ff0031] transition-colors hover:text-[#D90029]"
                      >
                        <span>{service.ctaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* WHY VENTURE ZONE */}
            <section className="border-y border-slate-200/70 bg-white">
              <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
                <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <p className="text-xs font-bold text-[#ff0031]">Why Venture Zone</p>
                    <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
                      Why Founders Choose Our Business Consultants
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      Independent, practical advice with no sales packages—focused on structure
                      clarity, tax readiness, and banking preparation.
                    </p>
                    <button
                      type="button"
                      onClick={() => openBookingModal()}
                      className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#ff0031] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#D90029]"
                    >
                      Book a Free Consultation
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                    {WHY_CHOOSE_ITEMS.map((item) => {
                      const Icon = getWhyChooseIcon(item.id);
                      return (
                        <article
                          key={item.id}
                          className="rounded-2xl border border-slate-200/80 bg-[#FAFAFB] p-6"
                        >
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#ff0031]/[0.07] text-[#ff0031]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <h3 className="mt-4 font-display text-sm font-bold text-[#111827]">
                            {item.title}
                          </h3>
                          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                            {item.description}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* SIMPLE PROCESS */}
            <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
              <div className="text-center">
                <p className="text-xs font-bold text-[#ff0031]">Simple Process</p>
                <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
                  How Our Consultation Works
                </h2>
              </div>

              <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {CONSULTATION_PROCESS_STEPS.map((step) => (
                  <article
                    key={step.number}
                    className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm"
                  >
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#ff0031] text-xs font-bold tabular-nums text-white">
                      {step.number}
                    </span>
                    <h3 className="mt-4 font-display text-[15px] font-bold text-[#111827]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
                      {step.description}
                    </p>
                  </article>
                ))}
              </div>

              <div className="mt-9 text-center">
                <button
                  type="button"
                  onClick={() => openBookingModal()}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#ff0031] px-7 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#D90029]"
                >
                  Book a Free Consultation
                </button>
              </div>
            </section>

            {/* CLIENT FEEDBACK */}
            <section className="border-y border-slate-200/70 bg-white">
              <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <p className="text-xs font-bold text-[#ff0031]">Client Feedback</p>
                    <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
                      What Founders Say About Our Consultancy
                    </h2>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-[#FAFAFB] px-4 py-2.5">
                    <div className="flex items-center gap-0.5 text-[#F59E0B]">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-[#F59E0B]" />
                      ))}
                    </div>
                    <div className="text-xs leading-tight">
                      <p className="font-bold text-[#111827]">4.9 / 5 Google Rating</p>
                      <p className="text-slate-500">300+ verified reviews</p>
                    </div>
                  </div>
                </div>

                <div className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  {CONSULTANCY_REVIEWS.map((review) => (
                    <article
                      key={review.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-[#FAFAFB] p-5"
                    >
                      <div>
                        <div className="flex items-center gap-0.5 text-[#F59E0B]">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} className="h-3 w-3 fill-[#F59E0B]" />
                          ))}
                        </div>
                        <p className="mt-3 text-[13px] leading-relaxed text-slate-700">
                          {review.quote}
                        </p>
                      </div>
                      <div className="mt-5 border-t border-slate-200/70 pt-3">
                        <p className="text-[13px] font-bold text-[#111827]">{review.name}</p>
                        <p className="text-[11px] text-slate-500">{review.role}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            {/* FREE PDF GUIDE */}
            <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 lg:px-8 lg:pt-20">
              <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-slate-200/80 bg-white p-7 shadow-sm md:flex-row md:items-center md:p-9">
                <div>
                  <p className="text-xs font-bold text-[#ff0031]">Free PDF Guide</p>
                  <h2 className="mt-1.5 font-display text-xl font-extrabold tracking-tight text-[#111827] sm:text-2xl">
                    Free Guide: Free Zone vs Mainland in the UAE
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    A plain-language comparison of ownership, market access, office needs and tax
                    for each structure.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideModalOpen(true)}
                  className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl bg-[#ff0031] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#D90029]"
                >
                  <FileDown className="h-4 w-4" />
                  <span>Download the Free Guide</span>
                </button>
              </div>
            </section>

            {/* FAQ */}
            <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
              <h2 className="text-center font-display text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
                Frequently Asked Questions
              </h2>

              <div className="mt-8 space-y-3">
                {CONSULTANCY_FAQS.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={faq.question}
                      className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left text-sm font-bold text-[#111827] transition-colors hover:bg-slate-50/70"
                      >
                        <span>{faq.question}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-[#ff0031] transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="border-t border-slate-100 px-6 py-4 text-sm leading-relaxed text-slate-600">
                          {faq.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* FINAL CTA BAND */}
            <section className="border-t border-slate-200/70 bg-white">
              <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 lg:px-8">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
                  Talk to a Business Consultant in Dubai Today
                </h2>
                <p className="mt-2.5 text-sm text-slate-600">
                  Book a free 30-minute consultation and get clear advice for your next step.
                </p>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => openBookingModal()}
                    className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#ff0031] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#D90029]"
                  >
                    Book a Free Consultation
                  </button>
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#00b294] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#00967C]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp Us</span>
                  </a>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <SiteFooter
        cms={cms}
        onNavigate={navigatePage}
        onOpenBooking={openBookingModal}
      />

      {/* Floating WhatsApp Button (matches Vercel bottom-right button) */}
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Talk to an Advisor on WhatsApp"
        className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#00b294] text-white shadow-[0_12px_28px_-6px_rgba(0,178,148,0.55)] transition-transform hover:scale-105 hover:bg-[#00967C]"
      >
        <MessageCircle className="h-6 w-6" />
      </a>

      {/* Modals */}
      <BookConsultationModal
        open={bookingOpen}
        initialTopic={bookingTopic}
        onClose={() => setBookingOpen(false)}
      />
      <FreeGuideModal
        open={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
      />
      <TaxReadinessModal
        open={taxToolOpen}
        onClose={() => setTaxToolOpen(false)}
        onBook={(topic) => openBookingModal(topic)}
      />
      <BankingReadinessModal
        open={bankModalOpen}
        onClose={() => setBankModalOpen(false)}
      />
      <GuideArticleModal
        guide={activeGuide}
        onClose={() => setActiveGuide(null)}
        onBook={(topic) => openBookingModal(topic)}
      />
    </div>
  );
}
