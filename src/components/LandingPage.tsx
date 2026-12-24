import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  ExternalLink,
  FileCheck2,
  MapPin,
  Search,
  Star,
  X,
} from 'lucide-react';
import difcArchImg from '../assets/images/difc_spatial_arch_1794581930099.jpg';
import bankingSuiteImg from '../assets/images/dubai_banking_suite_1794581931541.jpg';
import {
  DEFAULT_BLOG_POSTS,
  DEFAULT_CMS_LANDING,
  DEFAULT_FOUNDER_REVIEWS,
  DEFAULT_INVENTORY_SEED,
  DEFAULT_NAV_MENU_ITEMS,
  DEFAULT_TEAM_MEMBERS,
  FAQ_ITEMS,
  OPTIONAL_ADDONS,
  ORDER_STEPS,
  PRICING_FEE_SPLIT_TABLE,
} from '../data/defaults';
import { db } from '../lib/firebase';
import {
  buildMonogramAvatar,
  resolveReviewPortrait,
  resolveTeamPortrait,
} from '../lib/portraitAssets';
import {
  getLeadAttribution,
  loadLastThankYouSubmission,
  pushThankYouPageViewToDataLayer,
  saveLastThankYouSubmission,
} from '../lib/tracking';
import type {
  BlogPost,
  CmsLandingConfig,
  InventoryItem,
  JurisdictionType,
  NavMenuItem,
  OrderStatusPublic,
  ThankYouSubmissionData,
} from '../types/domain';
import { CostCalculatorCard } from './CostCalculatorCard';
import { ContactPage } from './ContactPage';
import { HeroDubaiBackdropSvg } from './HeroDubaiBackdropSvg';
import { LegalPageView, isLegalSlug } from './LegalPages';
import { PartnerLogos } from './PartnerLogos';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import {
  BankingPage,
  CustomMenuPage,
  FreeZonesPage,
  GuidesContactPage,
  MainlandPage,
} from './SiteSubpages';
import { GoogleChatbot } from './GoogleChatbot';
import { OurPartnersPage } from './OurPartnersPage';
import { ThankYouPage } from './ThankYouPage';

const SITELINK_ANCHOR_MAP: Record<string, string> = {
  packages: 'packages',
  pricing: 'packages',
  'our-process': 'our-process',
  process: 'our-process',
  reviews: 'reviews',
  testimonials: 'reviews',
  tracker: 'tracker',
  'cost-calculator': 'cost-calculator',
};

function resolveInitialSlug(): string {
  const cleaned = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (cleaned && SITELINK_ANCHOR_MAP[cleaned]) {
    return 'home';
  }
  return cleaned || 'home';
}

function resolveInitialAnchor(): string | null {
  const cleanedPath = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (cleanedPath && SITELINK_ANCHOR_MAP[cleanedPath]) {
    return SITELINK_ANCHOR_MAP[cleanedPath];
  }
  const cleanedHash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (cleanedHash && SITELINK_ANCHOR_MAP[cleanedHash]) {
    return SITELINK_ANCHOR_MAP[cleanedHash];
  }
  return null;
}

export function LandingPage() {
  const [currentSlug, setCurrentSlug] = useState<string>(resolveInitialSlug);
  const [pendingAnchor, setPendingAnchor] = useState<string | null>(resolveInitialAnchor);
  const [thankYouData, setThankYouData] = useState<ThankYouSubmissionData | null>(() =>
    loadLastThankYouSubmission()
  );
  const [cms, setCms] = useState<Omit<CmsLandingConfig, 'updatedAt'>>(DEFAULT_CMS_LANDING);
  const [navItems, setNavItems] = useState<NavMenuItem[]>(DEFAULT_NAV_MENU_ITEMS);
  const [inventory, setInventory] = useState<Omit<InventoryItem, 'updatedAt'>[]>(DEFAULT_INVENTORY_SEED);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>(
    DEFAULT_BLOG_POSTS.map((p, idx) => ({ ...p, id: `default_${idx}` }))
  );

  const [preset, setPreset] = useState<{
    jurisdiction: JurisdictionType;
    visaCount: number;
    tick: number;
  } | null>(null);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activePost, setActivePost] = useState<BlogPost | null>(null);

  // Live Application Progress Tracker state
  const [trackingInput, setTrackingInput] = useState('');
  const [activeTrackingCode, setActiveTrackingCode] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<OrderStatusPublic | null>(null);
  const [trackingLookupError, setTrackingLookupError] = useState('');

  // Redirect Google Ads sitelink paths (/packages, /our-process, /reviews) cleanly to homepage anchors
  // while preserving ?gclid=... and ?utm_* query parameters.
  useEffect(() => {
    function syncRouteFromLocation() {
      const cleanedPath = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
      const mappedPathAnchor = cleanedPath ? SITELINK_ANCHOR_MAP[cleanedPath] : undefined;
      if (mappedPathAnchor) {
        const search = window.location.search || '';
        window.history.replaceState({}, '', `/${search}#${mappedPathAnchor}`);
        setCurrentSlug('home');
        setPendingAnchor(mappedPathAnchor);
        return;
      }

      const nextSlug = resolveInitialSlug();
      const nextAnchor = resolveInitialAnchor();
      setCurrentSlug(nextSlug);
      if (nextAnchor) {
        setPendingAnchor(nextAnchor);
      }
    }

    syncRouteFromLocation();
    window.addEventListener('popstate', syncRouteFromLocation);
    window.addEventListener('hashchange', syncRouteFromLocation);
    return () => {
      window.removeEventListener('popstate', syncRouteFromLocation);
      window.removeEventListener('hashchange', syncRouteFromLocation);
    };
  }, []);

  useEffect(() => {
    if (!pendingAnchor) return;
    const isHome = currentSlug === 'home';
    if (!isHome) return;

    const timer = window.setTimeout(() => {
      const targetEl = document.getElementById(pendingAnchor);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setPendingAnchor(null);
      }
    }, 90);
    return () => window.clearTimeout(timer);
  }, [pendingAnchor, currentSlug, cms.showGoogleReviews]);

  function navigatePage(nextSlug: string) {
    const clean = nextSlug.replace(/^\/+|\/+$/g, '') || 'home';
    const sitelinkAnchor = SITELINK_ANCHOR_MAP[clean.toLowerCase()];
    if (sitelinkAnchor) {
      navigateToSection(sitelinkAnchor);
      return;
    }
    const search = window.location.search || '';
    const nextPath = clean === 'home' ? `/${search}` : `/${clean}${search}`;
    window.history.pushState({}, '', nextPath);
    setPendingAnchor(null);
    setCurrentSlug(clean);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function navigateToSection(anchorId: string) {
    const normalized = SITELINK_ANCHOR_MAP[anchorId.toLowerCase()] || anchorId.replace(/^#/, '');
    const search = window.location.search || '';
    const targetUrl = `/${search}#${normalized}`;

    if (currentSlug !== 'home') {
      window.history.pushState({}, '', targetUrl);
      setCurrentSlug('home');
      setPendingAnchor(normalized);
      return;
    }

    window.history.replaceState({}, '', targetUrl);
    const el = document.getElementById(normalized);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setPendingAnchor(null);
    } else {
      setPendingAnchor(normalized);
    }
  }

  function handleLeadSubmitted(data: ThankYouSubmissionData) {
    saveLastThankYouSubmission(data);
    setThankYouData(data);
    if (data.trackingCode) {
      setTrackingInput(data.trackingCode);
      setActiveTrackingCode(data.trackingCode);
    }
    const search = window.location.search || '';
    window.history.pushState({}, '', `/thank-you${search}`);
    setPendingAnchor(null);
    setCurrentSlug('thank-you');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const attribution = getLeadAttribution();
    pushThankYouPageViewToDataLayer({
      formName: data.formName,
      leadRef: data.leadRef,
      valueAed: data.estimatedTotalAed,
      attribution,
    });
  }

  // Real-time CMS Landing sync
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'cmsLanding', 'main'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as CmsLandingConfig;
          const isLegacySeed = !data.siteName || data.siteName === 'Meridian Setup';
          const legacyZero = [12500, 11500, 5000].includes(data.zeroVisaPriceAed);
          const legacyOne = [18900, 17900, 10900].includes(data.oneVisaPriceAed);
          const legacyMainland = [24500, 23500, 12900].includes(data.mainlandPriceAed);
          const legacyPromo =
            !data.promoNotice ||
            data.promoNotice.startsWith('Q4 Allocation Open') ||
            data.promoNotice.startsWith('Special Offer · AED 1,000 Off') ||
            data.promoNotice.startsWith('Lowest Price Guarantee');

          const rawWaDigits = (data.whatsappNumber || '').replace(/[^\d]/g, '');
          const isLegacyWhatsapp =
            !rawWaDigits || rawWaDigits === '971504829100' || rawWaDigits === '504829100';
          const isLegacyPhone =
            !data.phoneDisplay ||
            data.phoneDisplay === 'WhatsApp Desk' ||
            data.phoneDisplay.replace(/[^\d]/g, '') === '971504829100';
          setCms({
            heroHeadline: data.heroHeadline || DEFAULT_CMS_LANDING.heroHeadline,
            heroSubheadline: data.heroSubheadline || DEFAULT_CMS_LANDING.heroSubheadline,
            whatsappNumber: isLegacyWhatsapp
              ? DEFAULT_CMS_LANDING.whatsappNumber
              : data.whatsappNumber,
            phoneDisplay: isLegacyPhone ? DEFAULT_CMS_LANDING.phoneDisplay : data.phoneDisplay,
            googleRatingScore: data.googleRatingScore || DEFAULT_CMS_LANDING.googleRatingScore,
            googleReviewCount: data.googleReviewCount || DEFAULT_CMS_LANDING.googleReviewCount,
            googleProfileUrl: data.googleProfileUrl || '',
            showGoogleReviews: data.showGoogleReviews ?? true,
            founderReviews: Array.isArray(data.founderReviews)
              ? data.founderReviews
              : DEFAULT_FOUNDER_REVIEWS,
            showCompanyCredentials: data.showCompanyCredentials ?? true,
            companyYearsInBusiness:
              data.companyYearsInBusiness ?? DEFAULT_CMS_LANDING.companyYearsInBusiness,
            companyOfficeAddress:
              data.companyOfficeAddress ?? DEFAULT_CMS_LANDING.companyOfficeAddress,
            companyTradeLicense:
              data.companyTradeLicense ?? DEFAULT_CMS_LANDING.companyTradeLicense,
            companyStory: data.companyStory ?? DEFAULT_CMS_LANDING.companyStory,
            teamMembers: Array.isArray(data.teamMembers)
              ? data.teamMembers
              : DEFAULT_TEAM_MEMBERS,
            zeroVisaPriceAed: legacyZero
              ? DEFAULT_CMS_LANDING.zeroVisaPriceAed
              : data.zeroVisaPriceAed || DEFAULT_CMS_LANDING.zeroVisaPriceAed,
            oneVisaPriceAed: legacyOne
              ? DEFAULT_CMS_LANDING.oneVisaPriceAed
              : data.oneVisaPriceAed || DEFAULT_CMS_LANDING.oneVisaPriceAed,
            mainlandPriceAed: legacyMainland
              ? DEFAULT_CMS_LANDING.mainlandPriceAed
              : data.mainlandPriceAed || DEFAULT_CMS_LANDING.mainlandPriceAed,
            promoNotice: legacyPromo
              ? DEFAULT_CMS_LANDING.promoNotice
              : data.promoNotice ?? DEFAULT_CMS_LANDING.promoNotice,
            siteName: isLegacySeed ? DEFAULT_CMS_LANDING.siteName : data.siteName,
            logoDataUrl: data.logoDataUrl || DEFAULT_CMS_LANDING.logoDataUrl,
            footerLogoDataUrl: data.footerLogoDataUrl || DEFAULT_CMS_LANDING.footerLogoDataUrl,
            faviconDataUrl: data.faviconDataUrl || DEFAULT_CMS_LANDING.faviconDataUrl,
            socialLinkedin: data.socialLinkedin ?? DEFAULT_CMS_LANDING.socialLinkedin,
            socialInstagram: data.socialInstagram ?? DEFAULT_CMS_LANDING.socialInstagram,
            socialX: data.socialX ?? DEFAULT_CMS_LANDING.socialX,
            socialYoutube: data.socialYoutube ?? DEFAULT_CMS_LANDING.socialYoutube,
            socialFacebook: data.socialFacebook ?? DEFAULT_CMS_LANDING.socialFacebook,
          });
        }
      },
      () => {
        // Silent fallback to defaults if doc does not exist yet
      }
    );
    return () => unsub();
  }, []);

  // Sync dynamic website name to document title
  useEffect(() => {
    const raw = cms.siteName?.trim();
    const brandName = !raw || raw === 'Meridian Setup' ? 'venturezoneuae.com' : raw;
    if (currentSlug === 'our-partners' || currentSlug === 'partners') {
      document.title = `Our Partners — VentureZone UAE | We Setup Business`;
      return;
    }
    document.title = `${brandName} — Launch Your Dubai Company in 48 Hours`;
  }, [cms.siteName, currentSlug]);

  // Sync uploaded or default favicon to document head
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

  // Real-time Header Navbar Menu & Page Contents sync
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'navMenuItems'), where('order', '>=', 0)),
      (snap) => {
        if (!snap.empty) {
          const loaded = snap.docs
            .map((d) => d.data() as NavMenuItem)
            .sort((a, b) => a.order - b.order);
          setNavItems(loaded);
        }
      },
      () => {
        // Keep defaults
      }
    );
    return () => unsub();
  }, []);

  // Real-time Inventory sync for package availability counts
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'inventory'), where('maxCapacity', '>=', 1)),
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs.map((d) => d.data() as InventoryItem);
          setInventory(items);
        }
      },
      () => {
        // Keep defaults
      }
    );
    return () => unsub();
  }, []);

  // Real-time Published Blog Posts sync
  useEffect(() => {
    const q = query(collection(db, 'blogPosts'), where('status', '==', 'published'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!snap.empty) {
          const loaded = snap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<BlogPost, 'id'>),
            }))
            .sort((a, b) => {
              const ta = a.createdAt?.toMillis?.() || 0;
              const tb = b.createdAt?.toMillis?.() || 0;
              return tb - ta;
            });
          setBlogPosts(loaded);
        }
      },
      () => {
        // Fallback to default guides
      }
    );
    return () => unsub();
  }, []);

  // Real-time Order Status Tracker listener by exact trackingCode (zero PII)
  useEffect(() => {
    if (!activeTrackingCode) return;
    setTrackingLookupError('');
    const unsub = onSnapshot(
      doc(db, 'orderStatus', activeTrackingCode),
      (snap) => {
        if (snap.exists()) {
          setTrackedOrder(snap.data() as OrderStatusPublic);
          setTrackingLookupError('');
        } else {
          setTrackedOrder(null);
          setTrackingLookupError(
            `No active formation found for code "${activeTrackingCode}". Verify your MRD reference code.`
          );
        }
      },
      () => {
        setTrackedOrder(null);
        setTrackingLookupError('Unable to verify that reference code right now.');
      }
    );
    return () => unsub();
  }, [activeTrackingCode]);

  function selectPackageAndScroll(jurisdiction: JurisdictionType, visaCount: number) {
    setPreset({ jurisdiction, visaCount, tick: Date.now() });
    if (currentSlug !== 'home') {
      window.history.pushState({}, '', '/');
      setCurrentSlug('home');
      setTimeout(() => {
        document.getElementById('cost-calculator')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    } else {
      document.getElementById('cost-calculator')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function handleTrackSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = trackingInput.trim().toUpperCase();
    if (!/^[A-Z0-9-]+$/.test(cleaned) || cleaned.length < 6) {
      setTrackingLookupError('Enter a valid reference code (e.g. MRD-4812-ABCD).');
      return;
    }
    setActiveTrackingCode(cleaned);
  }

  function getStockForPackage(packageKey: string): number | null {
    const match = inventory.find((item) => item.packageKey === packageKey);
    return match ? match.stockLevel : null;
  }

  const pricingPackages = [
    {
      key: 'zero-visa',
      title: '0-Visa Free Zone License',
      subtitle: 'For remote consultants, SaaS & e-commerce founders',
      price: cms.zeroVisaPriceAed,
      authorityFee: Math.max(1000, cms.zeroVisaPriceAed - 799),
      serviceFee: 799,
      jurisdiction: 'Free Zone' as JurisdictionType,
      visaCount: 0,
      popular: false,
      features: [
        '100% Foreign Ownership (All UAE Free Zones)',
        'Digital Trade License in 48 Hours',
        '3 Business Activities Included',
        'Zero Office Lease Required (Flexi-Desk)',
        'Corporate Bank Readiness Guidance',
      ],
    },
    {
      key: 'one-visa',
      title: '1-Visa Free Zone (All-Inclusive)',
      subtitle: 'For founders relocating or applying for UAE business banking',
      price: cms.oneVisaPriceAed,
      authorityFee: Math.max(4150, cms.oneVisaPriceAed - 1750),
      serviceFee: 1750,
      jurisdiction: 'Free Zone' as JurisdictionType,
      visaCount: 1,
      popular: true,
      features: [
        'Everything in 0-Visa Free Zone License',
        '2-Year UAE Investor Residence Visa',
        'Establishment Card & E-Channel Included',
        'Emirates ID & Medical Typing Coordination',
        'Wio / Mashreq Bank KYC Pre-Vetting',
      ],
    },
    {
      key: 'mainland-llc',
      title: 'Dubai Mainland Instant Setup',
      subtitle: 'For local UAE trading, retail & government contracts',
      price: cms.mainlandPriceAed,
      authorityFee: Math.max(4000, cms.mainlandPriceAed - 1800),
      serviceFee: 1800,
      jurisdiction: 'Mainland' as JurisdictionType,
      visaCount: 1,
      popular: false,
      features: [
        'Dubai Economy & Tourism (DET) Instant LLC',
        'Trade Anywhere Across UAE Local Market',
        '1 Investor Visa Quota & Establishment Card',
        'Flexi-Desk / Virtual Ejari Options Available',
        'Dedicated PRO & Bank Onboarding Support',
      ],
    },
  ];

  const findMenuItem = (slug: string) => navItems.find((item) => item.slug === slug);
  const homeMenuItem = findMenuItem('home');
  const activeLegalSlug = isLegalSlug(currentSlug) ? currentSlug : null;
  const customMenuItem =
    !activeLegalSlug &&
    currentSlug !== 'home' &&
    currentSlug !== 'thank-you' &&
    currentSlug !== 'free-zones' &&
    currentSlug !== 'mainland' &&
    currentSlug !== 'banking' &&
    currentSlug !== 'guides' &&
    currentSlug !== 'contact'
      ? findMenuItem(currentSlug)
      : undefined;

  const isHomeRoute =
    currentSlug === 'home' ||
    (!activeLegalSlug &&
      !customMenuItem &&
      currentSlug !== 'thank-you' &&
      currentSlug !== 'free-zones' &&
      currentSlug !== 'mainland' &&
      currentSlug !== 'banking' &&
      currentSlug !== 'guides' &&
      currentSlug !== 'contact');

  const resolvedHeroHeadline =
    homeMenuItem?.pageTitle &&
    homeMenuItem.pageTitle !== DEFAULT_NAV_MENU_ITEMS[0].pageTitle &&
    cms.heroHeadline === DEFAULT_CMS_LANDING.heroHeadline
      ? homeMenuItem.pageTitle
      : cms.heroHeadline;

  const resolvedHeroSubheadline =
    homeMenuItem?.pageSubtitle &&
    homeMenuItem.pageSubtitle !== DEFAULT_NAV_MENU_ITEMS[0].pageSubtitle &&
    cms.heroSubheadline === DEFAULT_CMS_LANDING.heroSubheadline
      ? homeMenuItem.pageSubtitle
      : cms.heroSubheadline;

  const isPartnersRoute = currentSlug === 'our-partners' || currentSlug === 'partners';

  if (isPartnersRoute) {
    return <OurPartnersPage cms={cms} onBackToSite={() => navigatePage('home')} />;
  }

  return (
    <div className="min-h-screen bg-[#FAFAFB] pb-20 text-[#1E293B] md:pb-0">
      {/* Spatial UI Header Navbar */}
      <SiteHeader
        currentSlug={isHomeRoute ? 'home' : currentSlug}
        navItems={navItems}
        onNavigate={navigatePage}
        logoDataUrl={cms.logoDataUrl}
        siteName={cms.siteName}
        phoneDisplay={cms.phoneDisplay}
        whatsappNumber={cms.whatsappNumber}
      />

      {activeLegalSlug && (
        <main>
          <LegalPageView
            slug={activeLegalSlug}
            cms={cms}
            onNavigate={navigatePage}
            onStartQuote={selectPackageAndScroll}
          />
        </main>
      )}

      {currentSlug === 'thank-you' && (
        <main>
          <ThankYouPage
            cms={cms}
            data={thankYouData}
            onReturnHome={() => navigatePage('home')}
            onTrackApplication={(code) => {
              if (code) {
                setTrackingInput(code);
                setActiveTrackingCode(code);
              }
              navigateToSection('tracker');
            }}
          />
        </main>
      )}

      {currentSlug === 'contact' && (
        <main>
          <ContactPage
            cms={cms}
            onStartQuote={selectPackageAndScroll}
            onLeadSubmitted={handleLeadSubmitted}
          />
        </main>
      )}

      {currentSlug === 'free-zones' && (
        <main>
          <FreeZonesPage
            cms={cms}
            menuItem={findMenuItem('free-zones')}
            onStartQuote={selectPackageAndScroll}
          />
        </main>
      )}

      {currentSlug === 'mainland' && (
        <main>
          <MainlandPage
            cms={cms}
            menuItem={findMenuItem('mainland')}
            onStartQuote={selectPackageAndScroll}
          />
        </main>
      )}

      {currentSlug === 'banking' && (
        <main>
          <BankingPage
            cms={cms}
            menuItem={findMenuItem('banking')}
            onStartQuote={selectPackageAndScroll}
          />
        </main>
      )}

      {currentSlug === 'guides' && (
        <main>
          <GuidesContactPage
            menuItem={findMenuItem('guides')}
            blogPosts={blogPosts}
            onOpenArticle={(post) => setActivePost(post)}
            onQuoteCreated={(code) => {
              setTrackingInput(code);
              setActiveTrackingCode(code);
            }}
            onLeadSubmitted={handleLeadSubmitted}
          />
        </main>
      )}

      {customMenuItem && (
        <main>
          <CustomMenuPage
            menuItem={customMenuItem}
            onStartQuote={selectPackageAndScroll}
          />
        </main>
      )}

      {isHomeRoute && (
        <main id="top">
          {/* Spatial Hero with Transparent Architectural Dubai Skyline SVG Background */}
          <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#FFF9FA] to-[#FAFAFB]">
            <HeroDubaiBackdropSvg />

            <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
              <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
                {/* Left Column: Spatial Glass Value Proposition */}
                <div className="flex flex-col justify-center lg:col-span-6">
                  <div className="spatial-glass-soft rounded-3xl p-6 sm:p-8">
                    {cms.promoNotice && (
                      <p className="mb-3 text-xs font-bold tracking-wide text-[#ff0031]">
                        {cms.promoNotice}
                      </p>
                    )}

                    <h1
                      className="font-display text-4xl font-extrabold tracking-tight text-[#111827] sm:text-5xl"
                      style={{ textWrap: 'balance', lineHeight: 1.07 }}
                    >
                      {resolvedHeroHeadline}
                    </h1>

                    <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-700 sm:text-lg">
                      {resolvedHeroSubheadline}
                    </p>
                    {homeMenuItem?.pageBody && (
                      <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-600">
                        {homeMenuItem.pageBody}
                      </p>
                    )}

                    {/* 3 Short Checkmark Bullets */}
                    <ul className="mt-6 space-y-3">
                      {[
                        '100% Foreign Ownership — No Local Sponsor Required',
                        'Corporate Bank Account Support (Wio, Mashreq, RAKBANK)',
                        '0% Personal Income Tax & Fixed Renewal Pricing',
                      ].map((bullet) => (
                        <li key={bullet} className="flex items-start gap-3">
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#00b294]/15 text-[#008A72]">
                            <Check className="h-4 w-4 stroke-[2.5]" />
                          </span>
                          <span className="text-sm font-semibold text-[#111827] sm:text-base">
                            {bullet}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {/* Quick Homepage Anchor Links (Google Ads Sitelinks) */}
                    <nav
                      aria-label="Quick section links"
                      className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200/80 pt-4 text-xs font-bold text-[#111827]"
                    >
                      <a
                        href="/#packages"
                        onClick={(e) => {
                          e.preventDefault();
                          navigateToSection('packages');
                        }}
                        className="inline-flex items-center gap-1 text-[#111827] underline-offset-4 transition-colors hover:text-[#ff0031] hover:underline"
                      >
                        <span>Packages</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#ff0031]" />
                      </a>
                      <a
                        href="/#our-process"
                        onClick={(e) => {
                          e.preventDefault();
                          navigateToSection('our-process');
                        }}
                        className="inline-flex items-center gap-1 text-[#111827] underline-offset-4 transition-colors hover:text-[#ff0031] hover:underline"
                      >
                        <span>Our Process</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#008A72]" />
                      </a>
                      <a
                        href="/#reviews"
                        onClick={(e) => {
                          e.preventDefault();
                          navigateToSection('reviews');
                        }}
                        className="inline-flex items-center gap-1 text-[#111827] underline-offset-4 transition-colors hover:text-[#ff0031] hover:underline"
                      >
                        <span>Reviews</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#ff0031]" />
                      </a>
                    </nav>

                    {/* Linked Google / Client Rating Trust Indicator */}
                    {cms.showGoogleReviews !== false && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-1 text-[#ff0031]" aria-label="5 stars">
                            {[0, 1, 2, 3, 4].map((i) => (
                              <Star key={i} className="h-4 w-4 fill-current" />
                            ))}
                          </div>
                          {cms.googleProfileUrl?.trim() ? (
                            <a
                              href={cms.googleProfileUrl.trim()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-sm text-slate-700 underline-offset-4 hover:text-[#ff0031] hover:underline"
                            >
                              <span className="font-mono font-bold tabular-nums text-[#111827]">
                                {cms.googleRatingScore}
                              </span>{' '}
                              <span>
                                Google Rating ·{' '}
                                <span className="font-semibold text-[#111827]">
                                  {cms.googleReviewCount}
                                </span>
                              </span>
                              <ExternalLink className="h-3.5 w-3.5 text-[#008A72]" />
                            </a>
                          ) : (
                            <a
                              href="/#reviews"
                              onClick={(e) => {
                                e.preventDefault();
                                navigateToSection('reviews');
                              }}
                              className="inline-flex items-center gap-1.5 text-sm text-slate-700 underline-offset-4 hover:text-[#ff0031] hover:underline"
                            >
                              <span className="font-mono font-bold tabular-nums text-[#111827]">
                                {cms.googleRatingScore}
                              </span>{' '}
                              <span>
                                Client Rating ·{' '}
                                <span className="font-semibold text-[#111827]">
                                  {cms.googleReviewCount}
                                </span>
                              </span>
                            </a>
                          )}
                        </div>
                        <a
                          href="/#reviews"
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToSection('reviews');
                          }}
                          className="text-xs font-bold text-[#008A72] hover:text-[#111827]"
                        >
                          Read Founder Reviews →
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Interactive Spatial Cost Calculator Card */}
                <div className="lg:col-span-6">
                  <CostCalculatorCard
                    cms={cms}
                    selectedPreset={preset}
                    onQuoteCreated={(code) => {
                      setTrackingInput(code);
                      setActiveTrackingCode(code);
                    }}
                    onLeadSubmitted={handleLeadSubmitted}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Section 1: Trust & Authority Strip */}
          <PartnerLogos />

          {/* Section 2: Transparent Spatial Pricing Cards & Gov vs Service Breakdown Table */}
          <section id="packages" className="scroll-mt-28 mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
            <span id="pricing" className="block scroll-mt-28" aria-hidden="true" />
            <div className="mx-auto max-w-2xl text-center">
              <h2
                className="font-display text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Transparent UAE Formation Packages
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Direct UAE Authority / Government fees separated from Venture Zone&apos;s fixed service fee — starting from{' '}
                <span className="font-mono font-bold tabular-nums text-[#111827]">
                  AED {cms.zeroVisaPriceAed.toLocaleString()}
                </span>
                .
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {pricingPackages.map((pkg) => {
                const slotsLeft = getStockForPackage(pkg.key);
                return (
                  <div
                    key={pkg.key}
                    className={`flex flex-col justify-between rounded-2xl p-6 sm:p-7 transition-transform duration-150 hover:-translate-y-0.5 ${
                      pkg.popular
                        ? 'spatial-glass ring-2 ring-[#ff0031]'
                        : 'spatial-glass-soft'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-500">
                          {pkg.jurisdiction}
                        </span>
                        {pkg.popular && (
                          <span className="rounded-lg bg-[#ff0031] px-2.5 py-0.5 text-xs font-semibold text-white">
                            Most Popular
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 font-display text-xl font-bold text-[#111827]">
                        {pkg.title}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">{pkg.subtitle}</p>

                      <div className="mt-5 border-b border-slate-200/80 pb-5">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-3xl font-bold tabular-nums text-[#111827]">
                            AED {pkg.price.toLocaleString()}
                          </span>
                          <span className="text-xs text-slate-500">total setup</span>
                        </div>
                        <p className="mt-1.5 font-mono text-xs tabular-nums text-slate-600">
                          Gov/Authority ~AED {pkg.authorityFee.toLocaleString()} + Service Fee AED{' '}
                          {pkg.serviceFee.toLocaleString()}
                        </p>
                      </div>

                      {slotsLeft !== null && (
                        <p className="mt-3 font-mono text-xs font-medium tabular-nums text-slate-500">
                          Current monthly allocation: {slotsLeft} slots remaining
                        </p>
                      )}

                      <ul className="mt-5 space-y-2.5">
                        {pkg.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5 text-sm text-[#1E293B]">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00b294]" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => selectPackageAndScroll(pkg.jurisdiction, pkg.visaCount)}
                      className={`mt-7 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors ${
                        pkg.popular
                          ? 'bg-[#ff0031] text-white hover:bg-[#D90029]'
                          : 'border border-[#111827] bg-white/85 text-[#111827] hover:border-[#00b294] hover:bg-[#00b294] hover:text-white'
                      }`}
                    >
                      <span>Calculate {pkg.title}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Authority Fee vs. Venture Zone Service Fee Comparison Table */}
            <div className="spatial-glass mt-10 overflow-hidden rounded-2xl p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 pb-5 md:flex-row md:items-end">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#111827]">
                    Authority Fee vs. Venture Zone Service Fee Breakdown
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Compare pass-through UAE government rates, our fixed service fee, and realistic Year 2 renewal estimates.
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#008A72]">
                  All figures in AED · No hidden markups
                </span>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-3 pr-4">Package &amp; Ideal Use Case</th>
                      <th className="px-4 py-3 text-right">Authority / Gov Fee</th>
                      <th className="px-4 py-3 text-right">Venture Zone Fee</th>
                      <th className="px-4 py-3 text-right">Total Setup</th>
                      <th className="pl-4 py-3">Year 2 Renewal Estimate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70">
                    {PRICING_FEE_SPLIT_TABLE.map((row) => {
                      const dynamicTotal =
                        row.id === 'zero-visa'
                          ? cms.zeroVisaPriceAed
                          : row.id === 'one-visa'
                            ? cms.oneVisaPriceAed
                            : cms.mainlandPriceAed;
                      const dynamicAuth = Math.max(1000, dynamicTotal - row.serviceFeeAed);
                      return (
                        <tr key={row.id} className="hover:bg-white/60">
                          <td className="py-4 pr-4 align-top">
                            <div className="font-display font-bold text-[#111827]">
                              {row.packageName}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-600">{row.idealUseCase}</div>
                            <div className="mt-1 text-xs font-medium text-[#008A72]">
                              {row.highlights}
                            </div>
                          </td>
                          <td className="px-4 py-4 text-right align-top font-mono font-semibold tabular-nums text-slate-700">
                            AED {dynamicAuth.toLocaleString()}
                          </td>
                          <td className="px-4 py-4 text-right align-top font-mono font-semibold tabular-nums text-[#008A72]">
                            AED {row.serviceFeeAed.toLocaleString()}
                          </td>
                          <td className="px-4 py-4 text-right align-top font-mono text-base font-bold tabular-nums text-[#ff0031]">
                            AED {dynamicTotal.toLocaleString()}
                          </td>
                          <td className="pl-4 py-4 align-top font-mono text-xs font-semibold tabular-nums text-slate-700">
                            {row.year2RenewalRange}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Optional Add-Ons & Year 2 Expectation */}
              <div className="mt-7 border-t border-slate-200/80 pt-6">
                <h4 className="font-display text-sm font-bold text-[#111827]">
                  Optional Add-Ons &amp; Statutory Registrations
                </h4>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {OPTIONAL_ADDONS.map((addon) => (
                    <div
                      key={addon.name}
                      className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-[#111827]">{addon.name}</span>
                      </div>
                      <div className="mt-1 font-mono text-xs font-bold tabular-nums text-[#ff0031]">
                        {addon.cost}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{addon.note}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Realistic Disclaimers */}
              <div className="mt-6 rounded-xl border border-slate-200 bg-[#FAFAFB] p-4 text-xs leading-relaxed text-slate-600">
                <p>
                  <strong className="text-[#111827]">Banking &amp; Compliance Notice:</strong> UAE
                  corporate bank account opening and approval remain at the sole discretion of the
                  issuing bank (e.g., Wio Business, Mashreq NeoBiz, RAKBANK) subject to independent
                  KYC/AML screening. Venture Zone provides document pre-vetting, compliance file
                  structuring, and onboarding coordination—not guaranteed bank approval.
                </p>
                <p className="mt-2">
                  <strong className="text-[#111827]">Authority Fee &amp; Renewal Notice:</strong>{' '}
                  Listed government fees reflect current standard schedules across partner UAE Free
                  Zones and DET Mainland and remain subject to official authority updates, third-party
                  regulatory approvals, and 5% UAE VAT where applicable. Year 2 renewal fees vary by
                  selected Free Zone, workspace type, and active visa count.
                </p>
              </div>
            </div>
          </section>

          {/* Section 3: Architectural Jurisdiction & Banking Spotlight */}
          <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
              <div className="spatial-glass flex flex-col justify-between overflow-hidden rounded-3xl p-6 sm:p-7">
                <div className="relative h-56 overflow-hidden rounded-2xl bg-slate-100">
                  <img
                    src={difcArchImg}
                    alt="Dubai modern commercial architecture limestone arches"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="mt-5">
                  <div className="text-xs font-semibold text-[#ff0031]">
                    Jurisdiction Advisory
                  </div>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#111827]">
                    Free Zone vs. Dubai Mainland LLC
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Compare all UAE Free Zone authorities and Dubai Economy Mainland licenses to match your
                    client invoicing, visa quota, and tax structure.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => navigatePage('free-zones')}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#111827] px-4 text-xs font-bold text-white transition-colors hover:bg-[#ff0031]"
                    >
                      <span>Compare Free Zones</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigatePage('mainland')}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white/80 px-4 text-xs font-bold text-[#111827] hover:border-[#00b294] hover:bg-white"
                    >
                      <span>Mainland LLC Guide</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="spatial-glass flex flex-col justify-between overflow-hidden rounded-3xl p-6 sm:p-7">
                <div className="relative h-56 overflow-hidden rounded-2xl bg-slate-100">
                  <img
                    src={bankingSuiteImg}
                    alt="Dubai corporate banking advisory executive suite"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="mt-5">
                  <div className="text-xs font-semibold text-[#008A72]">
                    Corporate Banking &amp; Visas
                  </div>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#111827]">
                    Pre-Vetted Wio, Mashreq &amp; Investor Visa Desk
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Open multi-currency UAE business bank accounts in 3–5 business days with our
                    compliance pre-screening and 3-day Emirates ID concierge.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => navigatePage('banking')}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#00b294] px-4 text-xs font-bold text-white transition-colors hover:bg-[#00967C]"
                    >
                      <span>Explore Banking &amp; Visas</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigatePage('guides')}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white/80 px-4 text-xs font-bold text-[#111827] hover:border-[#ff0031] hover:bg-white"
                    >
                      <span>Book Consultation</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Section 4: Our Simple & Easy Process (4 Steps) + Live Order Progress Tracker */}
          <section id="our-process" className="scroll-mt-28 border-y border-slate-200/80 bg-white/60 py-14 backdrop-blur-md lg:py-16">
            <span id="process" className="block scroll-mt-28" aria-hidden="true" />
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
              <div className="mx-auto max-w-2xl text-center">
                <h2
                  className="font-display text-3xl font-extrabold tracking-tight text-[#111827]"
                  style={{ textWrap: 'balance' }}
                >
                  Our Simple &amp; Easy Process
                </h2>
                <p className="mt-3 text-base text-slate-600">
                  Four straightforward steps managed by your dedicated UAE PRO &amp; compliance desk.
                </p>
              </div>

              {/* Horizontal 4-Step Process */}
              <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    num: '01',
                    title: '01. Consultation & Activity Fit',
                    desc: 'Select the right Free Zone or Dubai Mainland structure and licensed activities for your business.',
                  },
                  {
                    num: '02',
                    title: '02. KYC & Authority Filing',
                    desc: 'Submit your passport copy online while we reserve your trade name and complete MOA filings.',
                  },
                  {
                    num: '03',
                    title: '03. 48-Hour E-License Issue',
                    desc: 'Receive your digital Trade License and Certificate of Incorporation remotely without flying in.',
                  },
                  {
                    num: '04',
                    title: '04. Visa, EID & Bank Support',
                    desc: 'Complete 3-day Dubai biometrics and submit a pre-vetted KYC pack for UAE business banking.',
                  },
                ].map((stepItem, idx) => (
                  <div
                    key={stepItem.num}
                    className="spatial-glass rounded-2xl p-6"
                  >
                    <div
                      className={`font-mono text-sm font-bold tabular-nums ${
                        idx % 2 === 1 ? 'text-[#008A72]' : 'text-[#ff0031]'
                      }`}
                    >
                      Step {stepItem.num}
                    </div>
                    <h3 className="mt-2 font-display text-lg font-bold text-[#111827]">
                      {stepItem.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{stepItem.desc}</p>
                  </div>
                ))}
              </div>

              {/* Live Application Progress Tracker */}
              <div id="tracker" className="scroll-mt-28 spatial-glass mt-10 rounded-2xl p-6 sm:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#111827]">
                      Live Formation Progress Tracker
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Already generated a quote? Enter your MRD reference code to track completed registration steps.
                    </p>
                  </div>

                  <form onSubmit={handleTrackSubmit} className="flex w-full gap-2 md:w-auto">
                    <input
                      type="text"
                      value={trackingInput}
                      onChange={(e) => setTrackingInput(e.target.value)}
                      placeholder="MRD-4812-ABCD"
                      aria-label="Formation tracking code"
                      className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm uppercase text-[#1E293B] placeholder:text-slate-400 focus:border-[#ff0031] focus:outline-none md:w-56"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl bg-[#ff0031] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#D90029]"
                    >
                      <Search className="h-4 w-4" />
                      <span>Track</span>
                    </button>
                  </form>
                </div>

                {trackingLookupError && (
                  <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
                    {trackingLookupError}
                  </p>
                )}

                {trackedOrder && (
                  <div className="mt-6 border-t border-slate-200/80 pt-6">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 text-sm">
                      <div>
                        <span className="font-mono font-bold text-[#111827]">
                          {trackedOrder.trackingCode}
                        </span>
                        <span className="mx-2 text-slate-300">·</span>
                        <span className="font-semibold text-[#1E293B]">
                          {trackedOrder.packageName} ({trackedOrder.jurisdiction})
                        </span>
                      </div>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#008A72]">
                        {trackedOrder.currentStep} of {ORDER_STEPS.length} Steps Completed ·{' '}
                        {trackedOrder.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      {ORDER_STEPS.map((st) => {
                        const done = st.step <= trackedOrder.currentStep;
                        const current = st.step === trackedOrder.currentStep;
                        return (
                          <div
                            key={st.step}
                            className={`rounded-xl border p-3 ${
                              done
                                ? 'border-[#00b294]/40 bg-[#00b294]/[0.08]'
                                : 'border-slate-200 bg-white/75'
                            } ${current ? 'ring-2 ring-[#00b294]/40' : ''}`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs font-bold tabular-nums text-slate-500">
                                0{st.step}
                              </span>
                              {done && <Check className="h-4 w-4 text-[#00b294]" />}
                            </div>
                            <div className="mt-1.5 text-xs font-bold text-[#111827]">{st.label}</div>
                            <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
                              {st.summary}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Section 4B: Verified Founder Testimonials & Linked Google Profile */}
          {cms.showGoogleReviews !== false && (
            <section
              id="reviews"
              className="scroll-mt-28 mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16"
            >
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div className="max-w-2xl">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#ff0031]">
                    Founder Reviews
                  </span>
                  <h2
                    className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#111827]"
                    style={{ textWrap: 'balance' }}
                  >
                    Trusted by Global Founders Launching in Dubai
                  </h2>
                  <p className="mt-2 text-base text-slate-600">
                    Real feedback from e-commerce, SaaS, consultancy, and trading founders who
                    incorporated with transparent AED fee splits.
                  </p>
                </div>

                {cms.googleProfileUrl?.trim() && (
                  <a
                    href={cms.googleProfileUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-[#111827] shadow-sm transition-colors hover:border-[#00b294] hover:text-[#008A72]"
                  >
                    <span>Verify on Google Business Profile</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {/* Summary Rating Card */}
                <div className="spatial-glass flex flex-col justify-between rounded-2xl border border-[#00b294]/30 bg-gradient-to-br from-white to-[#00b294]/[0.05] p-6">
                  <div>
                    <div className="flex items-center gap-1 text-[#ff0031]">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <Star key={i} className="h-5 w-5 fill-current" />
                      ))}
                    </div>
                    <div className="mt-4 font-mono text-4xl font-extrabold tabular-nums text-[#111827]">
                      {cms.googleRatingScore}
                    </div>
                    <div className="mt-1 text-sm font-bold text-[#008A72]">
                      {cms.googleReviewCount}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      Every quote clearly separates official UAE authority charges from Venture Zone
                      professional fees—backed by dedicated PRO advisors from trade name to banking.
                    </p>
                  </div>

                  {cms.googleProfileUrl?.trim() ? (
                    <a
                      href={cms.googleProfileUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-6 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#111827] px-4 text-xs font-bold text-white transition-colors hover:bg-[#ff0031]"
                    >
                      <span>Open Google Reviews Profile</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selectPackageAndScroll('Free Zone', 1)}
                      className="mt-6 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#111827] px-4 text-xs font-bold text-white transition-colors hover:bg-[#ff0031]"
                    >
                      <span>Calculate Your Setup Quote</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Named Founder Review Cards */}
                {(cms.founderReviews && cms.founderReviews.length > 0
                  ? cms.founderReviews
                  : DEFAULT_FOUNDER_REVIEWS
                ).map((review, idx) => (
                  <article
                    key={review.id || idx}
                    className="spatial-glass-soft flex flex-col justify-between rounded-2xl p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-0.5 text-[#ff0031]">
                          {Array.from({ length: Math.max(1, Math.min(5, review.rating || 5)) }).map(
                            (_, sIdx) => (
                              <Star key={sIdx} className="h-4 w-4 fill-current" />
                            )
                          )}
                        </div>
                        {review.dateLabel && (
                          <span className="text-[11px] font-semibold text-[#008A72]">
                            {review.dateLabel}
                          </span>
                        )}
                      </div>

                      <p className="mt-4 text-sm leading-relaxed text-slate-700">
                        &ldquo;{review.quote}&rdquo;
                      </p>
                    </div>

                    <div className="mt-5 flex items-center gap-3 border-t border-slate-200/80 pt-4">
                      <img
                        src={resolveReviewPortrait(review.photoUrl, review.id, idx, review.name)}
                        alt={review.name}
                        onError={(e) => {
                          const avatar = buildMonogramAvatar(review.name, '#ff0031');
                          if (e.currentTarget.src !== avatar) {
                            e.currentTarget.src = avatar;
                          }
                        }}
                        className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover object-top"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-display text-sm font-bold text-[#111827]">
                          {review.name}
                        </div>
                        <div className="truncate text-xs text-slate-500">{review.companyRole}</div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Section 4C: Who's Behind the Company (Years, Dubai Office, Optional Trade License & Team) */}
          {cms.showCompanyCredentials !== false && (
            <section
              id="about-team"
              className="border-y border-slate-200/80 bg-white/75 py-14 backdrop-blur-md lg:py-16"
            >
              <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
                  <div className="lg:col-span-5">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#008A72]">
                      Who&apos;s Behind Venture Zone UAE
                    </span>
                    <h2
                      className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#111827]"
                      style={{ textWrap: 'balance' }}
                    >
                      Dubai Formation Specialists You Can Verify
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                      {cms.companyStory || DEFAULT_CMS_LANDING.companyStory}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                    <div className="spatial-glass-soft rounded-2xl p-5">
                      <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-[#ff0031]">
                        <Award className="h-4 w-4" />
                        <span>Experience</span>
                      </div>
                      <div className="mt-2 font-display text-lg font-extrabold text-[#111827]">
                        {cms.companyYearsInBusiness || DEFAULT_CMS_LANDING.companyYearsInBusiness}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Dedicated UAE Free Zone &amp; DET Mainland licensing, visa PRO, and banking
                        desk.
                      </p>
                    </div>

                    <div className="spatial-glass-soft rounded-2xl p-5">
                      <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-[#008A72]">
                        <MapPin className="h-4 w-4" />
                        <span>Dubai Office</span>
                      </div>
                      <div className="mt-2 font-display text-sm font-bold leading-snug text-[#111827]">
                        {cms.companyOfficeAddress || DEFAULT_CMS_LANDING.companyOfficeAddress}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        In-person consultations &amp; document handovers by appointment.
                      </p>
                    </div>

                    {cms.companyTradeLicense?.trim() && (
                      <div className="spatial-glass-soft rounded-2xl p-5 sm:col-span-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#111827]">
                            <FileCheck2 className="h-4 w-4 text-[#008A72]" />
                            <span>Registered Trade License</span>
                          </div>
                          <span className="font-mono text-xs font-bold text-[#111827]">
                            {cms.companyTradeLicense.trim()}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Leadership & Advisor Team Cards */}
                {(cms.teamMembers && cms.teamMembers.length > 0
                  ? cms.teamMembers
                  : DEFAULT_TEAM_MEMBERS
                ).length > 0 && (
                  <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
                    {(cms.teamMembers && cms.teamMembers.length > 0
                      ? cms.teamMembers
                      : DEFAULT_TEAM_MEMBERS
                    ).map((member, idx) => (
                      <article
                        key={member.id || idx}
                        className="spatial-glass overflow-hidden rounded-2xl p-5"
                      >
                        <div className="h-56 overflow-hidden rounded-xl bg-slate-100">
                          <img
                            src={resolveTeamPortrait(member.photoUrl, member.id, idx, member.name)}
                            alt={`${member.name} — ${member.role}`}
                            onError={(e) => {
                              const avatar = buildMonogramAvatar(member.name, '#00b294');
                              if (e.currentTarget.src !== avatar) {
                                e.currentTarget.src = avatar;
                              }
                            }}
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                        <div className="mt-4">
                          <h3 className="font-display text-lg font-bold text-[#111827]">
                            {member.name}
                          </h3>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-[#008A72]">
                            <Building2 className="h-3.5 w-3.5 shrink-0" />
                            <span>{member.role}</span>
                          </div>
                          {member.bio && (
                            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                              {member.bio}
                            </p>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Section 5: FAQ Accordion & Founder Guides */}
          <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              {/* FAQ Accordion */}
              <div className="lg:col-span-7">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
                  Common Questions From Global Founders
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Clear answers on banking, remote registration, and renewal transparency.
                </p>

                <div className="spatial-glass mt-6 divide-y divide-slate-200/80 rounded-2xl">
                  {FAQ_ITEMS.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div key={item.question}>
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="flex min-h-[56px] w-full items-center justify-between gap-4 px-5 py-4 text-left"
                        >
                          <span className="font-display text-sm font-bold text-[#111827] sm:text-base">
                            {item.question}
                          </span>
                          <ChevronDown
                            className={`h-5 w-5 shrink-0 text-[#ff0031] transition-transform duration-150 ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-5 pb-5 text-sm leading-relaxed text-slate-600">
                            {item.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Published Founder Guides (CMS-backed) */}
              <div className="lg:col-span-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-extrabold tracking-tight text-[#111827]">
                    UAE Regulatory Guides
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigatePage('guides')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ff0031] hover:text-[#D90029]"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>View All</span>
                  </button>
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  Briefings updated by our Dubai compliance team.
                </p>

                <div className="mt-6 space-y-4">
                  {blogPosts.slice(0, 3).map((post) => (
                    <article
                      key={post.id}
                      className="spatial-glass-soft rounded-2xl p-5 transition-colors hover:border-[#00b294]/50"
                    >
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-[#008A72]">{post.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{post.readTimeMinutes} min read</span>
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-bold text-[#111827]">
                        {post.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{post.excerpt}</p>
                      <button
                        type="button"
                        onClick={() => setActivePost(post)}
                        className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#ff0031] hover:text-[#D90029]"
                      >
                        <span>Read briefing</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Professional Spatial UI Footer */}
      <SiteFooter
        cms={cms}
        navItems={navItems}
        onNavigate={navigatePage}
        onNavigateSection={navigateToSection}
      />

      {/* Sticky Mobile Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 px-3 py-2 backdrop-blur-xl shadow-[0_-4px_16px_rgba(17,24,39,0.08)] md:hidden">
        <button
          type="button"
          onClick={() => selectPackageAndScroll('Free Zone', 1)}
          className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#ff0031] px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#D90029]"
        >
          Get Instant Quote
        </button>
      </div>

      {/* Floating Google AI Business Assistant */}
      <GoogleChatbot
        cms={cms}
        onQuoteCreated={(code) => {
          setTrackingInput(code);
          setActiveTrackingCode(code);
        }}
        onOpenContact={() => navigatePage('contact')}
        onLeadSubmitted={handleLeadSubmitted}
      />

      {/* Article Reader Modal */}
      {activePost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-modal-title"
        >
          <div className="spatial-glass max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white/95 p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-[#008A72]">{activePost.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>By {activePost.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{activePost.readTimeMinutes} min read</span>
                </div>
                <h3
                  id="guide-modal-title"
                  className="mt-2 font-display text-2xl font-bold text-[#111827]"
                >
                  {activePost.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePost(null)}
                aria-label="Close guide"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-[#111827]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {activePost.content}
            </div>

            <div className="mt-7 flex items-center justify-end gap-3 border-t border-slate-200/80 pt-4">
              <button
                type="button"
                onClick={() => setActivePost(null)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePost(null);
                  selectPackageAndScroll('Free Zone', 1);
                }}
                className="min-h-[44px] rounded-xl bg-[#ff0031] px-4 text-xs font-bold text-white hover:bg-[#D90029]"
              >
                Calculate My Setup Cost
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
