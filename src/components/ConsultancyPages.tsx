import { useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FileDown,
  Landmark,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import {
  ADVISORY_GUIDES,
  ADVISORY_TEAM,
  BANK_DOCUMENTS_LIST,
  BANK_PROFILES,
  CONSULTANCY_EMAIL,
  CONSULTANCY_HOURS,
  CONSULTANCY_LEGAL_LINE,
  CONSULTANCY_LICENSE,
  CONSULTANCY_LOCATION,
  CONSULTANCY_PHONE_DISPLAY,
  CONSULTATION_TOPICS,
  FREE_ZONE_VS_MAINLAND_ROWS,
  NINE_CONSULTANCY_SERVICES,
  buildConsultancyWaHref,
  type AdvisoryGuideArticle,
} from '../data/consultancy';
import { db } from '../lib/firebase';
import { resolveTeamPortrait } from '../lib/portraitAssets';
import { safeReadJson } from '../lib/safeJson';
import {
  appendLeadKeyEventToBatch,
  buildFirestoreAttributionFields,
  buildOrderSourceLabel,
  getLeadAttribution,
  notifyBackendKeyEvent,
  pushFormSubmissionToDataLayer,
} from '../lib/tracking';
import type { CmsLandingConfig, ContactJurisdiction } from '../types/domain';

interface SubpageCommonProps {
  cms: Omit<CmsLandingConfig, 'updatedAt'>;
  onOpenBooking: (topic?: string) => void;
  onOpenGuideModal: () => void;
}

export function FreeZoneVsMainlandPage({ onOpenBooking, onOpenGuideModal }: SubpageCommonProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#ff0031]">
          Structure Advisory
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl lg:text-5xl">
          Free Zone vs Mainland in Dubai: Which Suits Your Business?
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          The difference between free zone and mainland comes down to where you want to trade, the
          office you need and how you plan to grow. Here is a clear comparison, followed by free
          advice for your situation.
        </p>
      </div>

      {/* Structure Comparison Matrix */}
      <section className="mt-10 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-4">
          <h2 className="font-display text-lg font-bold text-[#111827]">
            Structure Comparison Matrix
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-xs font-bold uppercase tracking-wider text-slate-500">
                <th className="px-6 py-4">Criteria</th>
                <th className="px-6 py-4 text-[#111827]">Dubai Mainland</th>
                <th className="px-6 py-4 text-[#111827]">Free Zone</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {FREE_ZONE_VS_MAINLAND_ROWS.map((row) => (
                <tr key={row.criteria} className="align-top">
                  <td className="px-6 py-4 font-semibold text-[#111827]">{row.criteria}</td>
                  <td className="px-6 py-4 text-slate-600">{row.mainland}</td>
                  <td className="px-6 py-4 text-slate-600">{row.freeZone}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 bg-slate-50/50 px-6 py-3 text-xs text-slate-500">
          Corporate tax rates and thresholds are subject to UAE Federal Tax Authority guidelines.
        </div>
      </section>

      {/* Questions + How to Choose */}
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#111827]">
            Mainland vs Free Zone: Questions to Ask Yourself
          </h2>
          <ul className="mt-5 space-y-3 text-sm text-slate-700">
            {[
              'Will most of your customers be inside the UAE or abroad?',
              'Do you need a physical office or storefront?',
              'Which business activities do you plan?',
              'How many people will you hire in the first two years?',
            ].map((q) => (
              <li key={q} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00b294]" />
                <span>{q}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#111827]">
            How to Choose the Best Free Zone in the UAE
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            The best free zone depends on your activity, budget range and growth plans, not on a
            single ranking. We compare options against your actual needs during the consultation:
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {['Meydan', 'IFZA', 'RAKEZ', 'SHAMS', 'DMCC'].map((zone) => (
              <span
                key={zone}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#111827]"
              >
                {zone}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* CTA Banner */}
      <div className="mt-10 flex flex-col items-start justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm md:flex-row md:items-center">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Not sure which is right for you?
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Speak with an independent consultant or download our plain-language comparison guide.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onOpenBooking('Free Zone vs Mainland')}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#ff0031] px-5 text-sm font-bold text-white transition-colors hover:bg-[#D90029]"
          >
            <span>Book a Free Consultation</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenGuideModal}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-[#111827] transition-colors hover:bg-slate-50"
          >
            <FileDown className="h-4 w-4 text-[#ff0031]" />
            <span>Download the Free Guide</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConsultancyServicesPage({ cms, onOpenBooking }: SubpageCommonProps) {
  const waHref = buildConsultancyWaHref(cms.whatsappNumber);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#ff0031]">
          Advisory Services
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl lg:text-5xl">
          Business Consultancy Services in Dubai
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          From company formation advice to your first year of trading, our management consultancy in
          Dubai gives you practical, independent advice at each step: the right structure, the right
          licence type and a clear view of the costs to plan for.
        </p>
        <button
          type="button"
          onClick={() => onOpenBooking('Company formation advice')}
          className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#ff0031] px-6 text-sm font-bold text-white transition-colors hover:bg-[#D90029]"
        >
          <span>Book a Free Consultation</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold text-[#111827]">
          Our Business Consulting Services
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {NINE_CONSULTANCY_SERVICES.map((svc) => (
            <article
              key={svc.number}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors hover:border-[#ff0031]/30"
            >
              <div>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff0031]/10 text-xs font-extrabold tabular-nums text-[#ff0031]">
                  {svc.number}
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-[#111827]">{svc.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{svc.description}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenBooking(svc.topic)}
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#ff0031] transition-colors hover:text-[#D90029]"
              >
                <span>Book a Free Consultation</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#111827]">
            Why Work With Management Consultants Like Ours
          </h2>
          <ul className="mt-5 space-y-3 text-sm text-slate-700">
            {[
              'Local knowledge of how UAE structures, licences, tax and banking fit together',
              'Independent advice with no package to sell',
              'Written recommendations you can act on immediately',
              'A clear view of your costs before you commit',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00b294]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#111827]">Who We Work With</h2>
          <ul className="mt-5 space-y-3 text-sm text-slate-700">
            {[
              'First-time founders entering the UAE market',
              'SMEs expanding regional operations into Dubai',
              'Independent consultants and remote founders',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#ff0031]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h2 className="font-display text-2xl font-bold text-[#111827]">
          Not Sure Where to Start?
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
          Book a free 30-minute consultation and get company formation advice for your business.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onOpenBooking('Company formation advice')}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#ff0031] px-6 text-sm font-bold text-white hover:bg-[#D90029]"
          >
            <span>Book a Free Consultation</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#00b294] px-6 text-sm font-bold text-white hover:bg-[#00967C]"
          >
            <MessageCircle className="h-4 w-4" />
            <span>WhatsApp Us</span>
          </a>
        </div>
      </div>
    </div>
  );
}

export function TaxAdvisoryPage({
  onOpenBooking,
  onOpenTaxTool,
}: {
  onOpenBooking: (topic?: string) => void;
  onOpenTaxTool: () => void;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#ff0031]">
          Tax Consultancy UAE
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl lg:text-5xl">
          Corporate Tax and VAT Consultants in the UAE
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          UAE corporate tax rules and VAT thresholds affect every new business. Our tax consultancy
          explains what applies to you and how to plan with clarity.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#111827]">Corporate Tax Advisory</h2>
          <ul className="mt-5 space-y-3 text-sm text-slate-700">
            {[
              'Whether your business falls under 0% or 9%',
              'Qualifying income rules for free zone businesses',
              'Record-keeping and reporting deadlines to plan for',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00b294]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#111827]">VAT Advisory</h2>
          <ul className="mt-5 space-y-3 text-sm text-slate-700">
            {[
              'Whether your turnover reaches statutory VAT thresholds',
              'How VAT affects your pricing and invoices',
              'Preparing cleanly for ongoing filing workflows',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00b294]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="mt-5 text-xs text-slate-500">
        Corporate tax rates and thresholds are subject to UAE Federal Tax Authority guidelines.
      </p>

      <div className="mt-10 flex flex-col items-start justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm md:flex-row md:items-center">
        <div className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[#ff0031]">
            Interactive Advisory Tool
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-bold text-[#111827]">
            Free Corporate Tax Readiness Check
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Answer five quick questions to see a plain-language summary of what applies to your
            business.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onOpenTaxTool}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#ff0031] px-5 text-sm font-bold text-white hover:bg-[#D90029]"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Check My Tax Readiness</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenBooking('Tax advisory')}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-[#111827] hover:bg-slate-50"
          >
            <span>Book a Free Consultation</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function BankingGuidancePage({
  onOpenBooking,
  onOpenBankModal,
}: {
  onOpenBooking: (topic?: string) => void;
  onOpenBankModal: () => void;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#ff0031]">
          Banking Advisory
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl lg:text-5xl">
          Choosing the Best Business Bank Account in the UAE
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          The best bank for business in the UAE depends on your activity, turnover and where your
          clients are. We help you compare options and prepare your documents.
        </p>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-[#111827]">
          Digital vs Traditional Banks (General Information)
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          {BANK_PROFILES.map((bank) => (
            <article
              key={bank.name}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff0031]/10 text-[#ff0031]">
                    <Landmark className="h-5 w-5" />
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#111827]">{bank.name}</h3>
                </div>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {bank.type}
                </span>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-600">{bank.summary}</p>
              <p className="mt-2.5 text-xs font-medium text-slate-500">{bank.timeline}</p>
            </article>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-500">
          Onboarding timelines and minimum balance requirements vary by bank; verify current terms
          directly with each bank.
        </p>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <h2 className="font-display text-xl font-bold text-[#111827]">
          Documents Banks Usually Ask For
        </h2>
        <ul className="mt-5 grid grid-cols-1 gap-3 text-sm text-slate-700 md:grid-cols-2">
          {BANK_DOCUMENTS_LIST.map((docItem) => (
            <li key={docItem} className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00b294]" />
              <span>{docItem}</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
          <strong className="text-[#111827]">Important Notice:</strong> Account approval is decided
          solely by the bank after its own compliance checks. Venture Zone provides independent
          guidance and document preparation advice only.
        </p>
      </section>

      <div className="mt-10 flex flex-col items-start justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm md:flex-row md:items-center">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111827]">
            Free Banking Readiness Review
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Share your business activity and our advisors will outline what banks typically expect
            from your profile.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onOpenBankModal}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#00b294] px-5 text-sm font-bold text-white hover:bg-[#00967C]"
          >
            <span>Review My Bank Documents</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenBooking('Banking guidance')}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#ff0031] px-5 text-sm font-bold text-white hover:bg-[#D90029]"
          >
            <span>Book a Free Consultation</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function GuidesLibraryPage({
  onReadGuide,
  onOpenGuideModal,
}: {
  onReadGuide: (guide: AdvisoryGuideArticle) => void;
  onOpenGuideModal: () => void;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#ff0031]">
          Advisory Library
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl lg:text-5xl">
          UAE Business Guides from Our Consultants
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Clear, independent articles to help founders understand structures, tax readiness, and
          banking preparation in the UAE.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {ADVISORY_GUIDES.map((guide) => (
          <article
            key={guide.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors hover:border-[#00b294]/40"
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <span className="text-[#ff0031]">{guide.category}</span>
                <span aria-hidden="true">·</span>
                <span>{guide.readTime}</span>
              </div>
              <h2 className="mt-3 font-display text-lg font-bold leading-snug text-[#111827]">
                {guide.title}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{guide.excerpt}</p>
            </div>
            <button
              type="button"
              onClick={() => onReadGuide(guide)}
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[#008A72] transition-colors hover:text-[#111827]"
            >
              <span>Read Guide</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </article>
        ))}
      </div>

      <div className="mt-12 flex flex-col items-start justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm md:flex-row md:items-center">
        <div>
          <h2 className="font-display text-xl font-bold text-[#111827]">
            Free Zone vs Mainland Comparison Guide (PDF)
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Download our complete summary comparing ownership, local market access, office needs,
            and corporate tax.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenGuideModal}
          className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl bg-[#ff0031] px-6 text-sm font-bold text-white hover:bg-[#D90029]"
        >
          <FileDown className="h-4 w-4" />
          <span>Download the Free Guide</span>
        </button>
      </div>
    </div>
  );
}

export function AboutPage({ onOpenBooking }: { onOpenBooking: (topic?: string) => void }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#ff0031]">About Us</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl lg:text-5xl">
          About Venture Zone: Independent Business Consultants in Dubai
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Venture Zone was founded to give international entrepreneurs and SMEs clear, unbiased
          advice before making major decisions in the UAE. As an independent consultancy, we focus
          purely on strategy, structure planning, tax readiness, and banking guidance—with no
          packages to push.
        </p>
      </div>

      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-[#008A72]">
          Advisory Approach
        </p>
        <h2 className="mt-1.5 font-display text-2xl font-bold text-[#111827]">
          Unbiased Strategy Before Any Commitment
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">
          We review your activities, ownership goals, and cross-border cash flows before
          recommending a Free Zone or Mainland path. Every founder receives clear written notes
          covering tax readiness and bank documentation expectations.
        </p>
        <button
          type="button"
          onClick={() => onOpenBooking('Company formation advice')}
          className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#ff0031] px-6 text-sm font-bold text-white hover:bg-[#D90029]"
        >
          <span>Book a Free Consultation</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      <section className="mt-12">
        <p className="text-xs font-bold uppercase tracking-wider text-[#ff0031]">Leadership</p>
        <h2 className="mt-1 font-display text-2xl font-bold text-[#111827]">Our Advisory Team</h2>
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          {ADVISORY_TEAM.map((member, index) => (
            <article
              key={member.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <img
                  src={resolveTeamPortrait(member.photoUrl, member.id, index, member.name)}
                  alt={member.name}
                  className="h-full w-full object-cover object-top"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="p-6">
                <h3 className="font-display text-lg font-bold text-[#111827]">{member.name}</h3>
                <p className="mt-0.5 text-xs font-semibold text-[#ff0031]">{member.role}</p>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{member.bio}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-[#008A72]">
          Legal Entity & Location
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold text-[#111827]">
          Transparent Operations in Dubai
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Location</p>
            <p className="mt-1.5 text-sm font-semibold text-[#111827]">{CONSULTANCY_LOCATION}</p>
            <p className="mt-1 text-sm text-slate-600">{CONSULTANCY_HOURS}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Legal Entity Details
            </p>
            <p className="mt-1.5 text-sm font-semibold text-[#111827]">{CONSULTANCY_LEGAL_LINE}</p>
            <p className="mt-1 text-sm text-slate-600">{CONSULTANCY_LICENSE}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

export function ConsultancyContactPage({ cms }: { cms: Omit<CmsLandingConfig, 'updatedAt'> }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [topic, setTopic] = useState(CONSULTATION_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const waHref = buildConsultancyWaHref(cms.whatsappNumber);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (whatsappNumber.replace(/\D/g, '').length < 6) {
      setErrorMsg('Please enter a valid WhatsApp number.');
      return;
    }
    setSubmitting(true);
    const trackingCode = `MRD-${Math.floor(1000 + Math.random() * 9000)}-${Math.random()
      .toString(36)
      .substring(2, 6)
      .toUpperCase()}`;
    const inquiryId = `inq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const orderId = `ord_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const attribution = getLeadAttribution();
    const sourceLabel = buildOrderSourceLabel('Consultancy Contact Form', attribution);
    const attributionFields = buildFirestoreAttributionFields(attribution);
    const cleanedPhone = whatsappNumber.replace(/\D/g, '');
    const combinedNotes = message.trim();
    const jurisdiction: ContactJurisdiction = 'Need Advice';

    let emailStatus: 'sent' | 'template_ready' | 'failed' = 'template_ready';
    let emailSubject = `Venture Zone Consultation — ${topic}`.slice(0, 200);
    let emailNote = '';

    try {
      const emailResp = await fetch('/api/leads/send-confirmation-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formName: 'contact_proposal',
          inquiryId,
          leadRef: trackingCode,
          trackingCode,
          fullName: fullName.trim().slice(0, 120),
          email: email.trim().slice(0, 200),
          countryCode: '+971',
          whatsappNumber: cleanedPhone,
          jurisdiction,
          authority: 'Advisory Consultation',
          businessActivity: topic.slice(0, 110),
          serviceInterest: topic.slice(0, 120),
          visaCount: 0,
          packageName: topic.slice(0, 96),
          estimatedTotalAed: 0,
          message: combinedNotes,
          source: sourceLabel,
          leadChannel: attribution.leadChannel,
          isGoogleAds: attribution.isGoogleAds,
          gclid: attribution.gclid,
          utmSource: attribution.utmSource,
          utmMedium: attribution.utmMedium,
          utmCampaign: attribution.utmCampaign,
          utmTerm: attribution.utmTerm,
          landingUrl: typeof window !== 'undefined' ? window.location.href : undefined,
          referrer: typeof document !== 'undefined' ? document.referrer || 'Direct' : 'Direct',
        }),
      });
      const parsedEmail = await safeReadJson<{
        emailStatus?: 'sent' | 'template_ready' | 'failed';
        emailNote?: string;
        template?: { subject?: string };
      }>(emailResp);

      if (parsedEmail.isHtml) {
        emailStatus = 'failed';
        emailNote =
          'Email API returned HTML instead of JSON. Ensure the Node.js server (npm start) is running.';
      } else if (parsedEmail.data) {
        if (parsedEmail.data.emailStatus) emailStatus = parsedEmail.data.emailStatus;
        if (parsedEmail.data.emailNote) emailNote = parsedEmail.data.emailNote;
        if (parsedEmail.data.template?.subject) {
          emailSubject = parsedEmail.data.template.subject.slice(0, 200);
        }
      } else if (!parsedEmail.ok) {
        emailStatus = 'failed';
        emailNote = parsedEmail.errorMessage || 'Email notification request failed.';
      }
    } catch (err) {
      emailStatus = 'failed';
      emailNote = 'Unable to reach /api/leads/send-confirmation-email on the server.';
      console.warn('Contact page email/CRM dispatch error:', err);
      void notifyBackendKeyEvent({
        formName: 'contact_proposal',
        leadRef: trackingCode,
        estimatedValueAed: 0,
        jurisdiction,
        attribution,
      });
    }

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'contactInquiries', inquiryId), {
        id: inquiryId,
        fullName: fullName.trim().slice(0, 120),
        email: email.trim().slice(0, 200),
        countryCode: '+971',
        whatsappNumber: cleanedPhone,
        jurisdiction,
        serviceInterest: topic.slice(0, 120),
        message: combinedNotes.slice(0, 2000),
        status: emailStatus === 'sent' ? 'Proposal Sent' : 'New',
        emailStatus,
        emailSubject,
        emailNote: emailNote.slice(0, 300),
        ...attributionFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'orderStatus', trackingCode), {
        trackingCode,
        jurisdiction: 'Free Zone',
        authority: 'Advisory Consultation',
        packageName: topic.slice(0, 96),
        visaCount: 0,
        estimatedTotalAed: 0,
        status: 'New Lead',
        currentStep: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'orders', orderId), {
        trackingCode,
        fullName: fullName.trim().slice(0, 120),
        countryCode: '+971',
        whatsappNumber: cleanedPhone,
        email: email.trim().slice(0, 200),
        jurisdiction: 'Free Zone',
        authority: 'Advisory Consultation',
        businessActivity: topic.slice(0, 110),
        visaCount: 0,
        packageId: 'consultation',
        packageName: topic.slice(0, 96),
        estimatedTotalAed: 0,
        status: 'New Lead',
        currentStep: 1,
        source: sourceLabel,
        ...attributionFields,
        pipedriveSyncStatus: 'pending',
        notes: combinedNotes.slice(0, 950),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      appendLeadKeyEventToBatch(batch, {
        formName: 'contact_proposal',
        leadRef: trackingCode,
        estimatedValueAed: 0,
        jurisdiction,
        attribution,
      });
      await batch.commit();
      pushFormSubmissionToDataLayer({
        formName: 'contact_proposal',
        formLabel: 'Consultancy Contact Form',
        leadRef: trackingCode,
        valueAed: 0,
        jurisdiction,
        packageName: topic,
        attribution,
      });

      setSubmittedRef(trackingCode);
      setFullName('');
      setEmail('');
      setWhatsappNumber('');
      setMessage('');
    } catch (err) {
      console.warn('Contact page Firestore save error:', err);
      setSubmittedRef(trackingCode);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#ff0031]">Get In Touch</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl lg:text-5xl">
          Book Your Free Business Consultation
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Tell us about your plans and an advisor will contact you within one business day.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm lg:col-span-7">
          <h2 className="font-display text-xl font-bold text-[#111827]">
            Send Your Details
          </h2>

          {submittedRef ? (
            <div className="mt-6 space-y-4 rounded-xl border border-[#00b294]/30 bg-[#00b294]/5 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#008A72]" />
              <h3 className="font-display text-lg font-bold text-[#111827]">
                Consultation Request Submitted
              </h3>
              <p className="text-sm text-slate-600">
                Reference <strong className="text-[#111827]">{submittedRef}</strong> has been
                received. An advisor will reach out within one business day.
              </p>
              <button
                type="button"
                onClick={() => setSubmittedRef(null)}
                className="inline-flex min-h-[40px] items-center rounded-xl bg-[#00b294] px-5 text-xs font-bold text-white hover:bg-[#00967C]"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    placeholder="Your full name"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="you@company.com"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    required
                    placeholder="+971 52 732 9994"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Topic</label>
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
                  >
                    {CONSULTATION_TOPICS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Message</label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share a brief overview of your business goals or questions"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl bg-[#ff0031]/10 px-3 py-2 text-xs font-semibold text-[#B50000]">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#ff0031] px-6 text-sm font-bold text-white transition-colors hover:bg-[#D90029] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <span>Book a Free Consultation</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        <aside className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm lg:col-span-5">
          <h2 className="font-display text-xl font-bold text-[#111827]">Direct Contact</h2>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#00b294] px-5 text-sm font-bold text-white transition-colors hover:bg-[#00967C]"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Talk to an Advisor on WhatsApp</span>
          </a>

          <dl className="mt-6 divide-y divide-slate-200/80 border-y border-slate-200/80 text-sm">
            <div className="flex items-start gap-3 py-4">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#ff0031]" />
              <div>
                <dt className="text-xs font-semibold text-slate-500">Phone</dt>
                <dd className="mt-0.5 font-semibold text-[#111827]">
                  <a href="tel:+971527329994" className="hover:text-[#ff0031]">
                    {CONSULTANCY_PHONE_DISPLAY}
                  </a>
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3 py-4">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#ff0031]" />
              <div>
                <dt className="text-xs font-semibold text-slate-500">Email</dt>
                <dd className="mt-0.5 font-semibold text-[#111827]">
                  <a href={`mailto:${CONSULTANCY_EMAIL}`} className="hover:text-[#ff0031]">
                    {CONSULTANCY_EMAIL}
                  </a>
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3 py-4">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#ff0031]" />
              <div>
                <dt className="text-xs font-semibold text-slate-500">Location</dt>
                <dd className="mt-0.5 font-semibold text-[#111827]">{CONSULTANCY_LOCATION}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3 py-4">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#ff0031]" />
              <div>
                <dt className="text-xs font-semibold text-slate-500">Opening Hours</dt>
                <dd className="mt-0.5 font-semibold text-[#111827]">{CONSULTANCY_HOURS}</dd>
              </div>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
