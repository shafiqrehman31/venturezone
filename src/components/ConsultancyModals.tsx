import { useEffect, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  ArrowRight,
  CheckCircle2,
  FileDown,
  Landmark,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CONSULTATION_TOPICS,
  type AdvisoryGuideArticle,
} from '../data/consultancy';
import { COUNTRY_CODES, detectDefaultCountryCode } from '../data/defaults';
import { downloadProposalBooklet } from '../lib/downloadBooklet';
import { db } from '../lib/firebase';
import { safeReadJson } from '../lib/safeJson';
import {
  appendLeadKeyEventToBatch,
  buildFirestoreAttributionFields,
  buildOrderSourceLabel,
  getLeadAttribution,
  notifyBackendKeyEvent,
  pushFormSubmissionToDataLayer,
} from '../lib/tracking';
import type { ContactJurisdiction } from '../types/domain';

function generateTrackingCode(): string {
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `MRD-${digits}-${random}`;
}

async function submitConsultancyLead(params: {
  formLabel: string;
  fullName: string;
  email: string;
  countryCode?: string;
  whatsappNumber?: string;
  topic: string;
  message?: string;
  preferredSlot?: string;
  jurisdiction?: ContactJurisdiction;
}): Promise<{ ok: boolean; trackingCode: string; note?: string }> {
  const trackingCode = generateTrackingCode();
  const inquiryId = `inq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const orderId = `ord_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const attribution = getLeadAttribution();
  const sourceLabel = buildOrderSourceLabel(params.formLabel, attribution);
  const attributionFields = buildFirestoreAttributionFields(attribution);
  const countryCode = params.countryCode || '+971';
  const cleanedPhone = (params.whatsappNumber || '').replace(/[^\d]/g, '') || '0000000';
  const jurisdiction: ContactJurisdiction = params.jurisdiction || 'Need Advice';
  const orderJurisdiction =
    jurisdiction === 'Dubai Mainland (DET)' ? 'Mainland' : 'Free Zone';
  const noteParts = [
    params.preferredSlot ? `Preferred slot (GST): ${params.preferredSlot}` : '',
    params.message?.trim() || '',
  ].filter(Boolean);
  const combinedNotes = noteParts.join(' | ');

  let emailStatus: 'sent' | 'template_ready' | 'failed' = 'template_ready';
  let emailSubject = `Venture Zone Consultation — ${params.topic}`.slice(0, 200);
  let emailNote = '';
  let crmNote = '';

  try {
    const emailResp = await fetch('/api/leads/send-confirmation-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        formName: 'consultation_desk',
        inquiryId,
        leadRef: trackingCode,
        trackingCode,
        fullName: params.fullName.slice(0, 120),
        email: params.email.slice(0, 200),
        countryCode,
        whatsappNumber: cleanedPhone,
        jurisdiction,
        authority:
          orderJurisdiction === 'Mainland'
            ? 'Dubai Mainland (DET)'
            : 'Advisory Consultation',
        businessActivity: params.topic.slice(0, 110),
        serviceInterest: params.topic.slice(0, 120),
        visaCount: 0,
        packageName: params.topic.slice(0, 96),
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
      crmStatus?: string;
      crmNote?: string;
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
      if (parsedEmail.data.crmNote) crmNote = parsedEmail.data.crmNote;
    } else if (!parsedEmail.ok) {
      emailStatus = 'failed';
      emailNote = parsedEmail.errorMessage || 'Email notification request failed.';
    }
  } catch (err) {
    emailStatus = 'failed';
    emailNote = 'Unable to reach /api/leads/send-confirmation-email on the server.';
    console.warn('Consultancy email/CRM dispatch error:', err);
    void notifyBackendKeyEvent({
      formName: 'consultation_desk',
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
      fullName: params.fullName.slice(0, 120),
      email: params.email.slice(0, 200),
      countryCode,
      whatsappNumber: cleanedPhone,
      jurisdiction,
      serviceInterest: params.topic.slice(0, 120),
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
      jurisdiction: orderJurisdiction,
      authority: orderJurisdiction === 'Mainland' ? 'Dubai Mainland (DET)' : 'Advisory Consultation',
      packageName: params.topic.slice(0, 96),
      visaCount: 0,
      estimatedTotalAed: 0,
      status: 'New Lead',
      currentStep: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'orders', orderId), {
      trackingCode,
      fullName: params.fullName.slice(0, 120),
      countryCode,
      whatsappNumber: cleanedPhone,
      email: params.email.slice(0, 200),
      jurisdiction: orderJurisdiction,
      authority: orderJurisdiction === 'Mainland' ? 'Dubai Mainland (DET)' : 'Advisory Consultation',
      businessActivity: params.topic.slice(0, 110),
      visaCount: 0,
      packageId: 'consultation',
      packageName: params.topic.slice(0, 96),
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
      formName: 'consultation_desk',
      leadRef: trackingCode,
      estimatedValueAed: 0,
      jurisdiction,
      attribution,
    });

    await batch.commit();
    pushFormSubmissionToDataLayer({
      formName: 'consultation_desk',
      formLabel: params.formLabel,
      leadRef: trackingCode,
      valueAed: 0,
      jurisdiction,
      packageName: params.topic,
      attribution,
    });

    return { ok: true, trackingCode, note: crmNote || emailNote || undefined };
  } catch (err) {
    console.warn('Consultancy Firestore save error:', err);
    return {
      ok: true,
      trackingCode,
      note: 'Your request has been noted. You can also reach our advisors directly on WhatsApp.',
    };
  }
}

function ModalShell({
  open,
  onClose,
  eyebrow,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#111827]"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="pr-10 text-xs font-semibold uppercase tracking-wider text-[#ff0031]">
          {eyebrow}
        </p>
        <h2 className="mt-1.5 pr-10 font-display text-2xl font-extrabold tracking-tight text-[#111827]">
          {title}
        </h2>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

export function BookConsultationModal({
  open,
  initialTopic,
  onClose,
}: {
  open: boolean;
  initialTopic?: string;
  onClose: () => void;
}) {
  const [topic, setTopic] = useState(initialTopic || CONSULTATION_TOPICS[0]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState(() => detectDefaultCountryCode());
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTopic(initialTopic || CONSULTATION_TOPICS[0]);
      setSubmittedRef(null);
      setErrorMsg('');
    }
  }, [open, initialTopic]);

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
    try {
      const res = await submitConsultancyLead({
        formLabel: 'Free Consultation Modal',
        fullName: fullName.trim(),
        email: email.trim(),
        countryCode,
        whatsappNumber,
        topic,
      });
      setSubmittedRef(res.trackingCode);
      setFullName('');
      setEmail('');
      setWhatsappNumber('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Free 30-Minute Session (GST)"
      title="Book a Free Consultation"
    >
      {submittedRef ? (
        <div className="space-y-4 py-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#00b294]/10 text-[#008A72]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h3 className="font-display text-lg font-bold text-[#111827]">
            Consultation Request Received
          </h3>
          <p className="text-sm leading-relaxed text-slate-600">
            Thank you! Reference <strong className="text-[#111827]">{submittedRef}</strong> has been
            received. An advisor will confirm via WhatsApp and email within one business day.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#00b294] px-5 text-sm font-bold text-white transition-colors hover:bg-[#00967C]"
          >
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name *</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                required
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-[#111827] outline-none transition-colors focus:border-[#00b294] focus:bg-white"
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
                placeholder="you@company.com"
                required
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-[#111827] outline-none transition-colors focus:border-[#00b294] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              WhatsApp Number *
            </label>
            <div className="flex gap-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                aria-label="Country code"
                className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 text-xs font-semibold text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="52 732 9994"
                required
                className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-[#111827] outline-none transition-colors focus:border-[#00b294] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Topic</label>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
            >
              {CONSULTATION_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-[#ff0031]/10 px-3 py-2 text-xs font-semibold text-[#B50000]">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#ff0031] px-5 text-sm font-bold text-white transition-colors hover:bg-[#D90029] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Confirming...</span>
              </>
            ) : (
              <>
                <span>Confirm Free Consultation</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}
    </ModalShell>
  );
}

export function FreeGuideModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    if (open) {
      setDownloaded(false);
      setErrorMsg('');
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      await submitConsultancyLead({
        formLabel: 'Free PDF Guide Download',
        fullName: fullName.trim(),
        email: email.trim(),
        topic: 'Free Zone vs Mainland Guide PDF',
      });
      await downloadProposalBooklet();
      setDownloaded(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Free Comparison Guide"
      title="Download the Free Guide"
    >
      {downloaded ? (
        <div className="space-y-4 py-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#00b294]/10 text-[#008A72]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Your download has started. We have also noted your email if you would like a written
            follow-up comparison from our advisory desk.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#00b294] px-5 text-sm font-bold text-white hover:bg-[#00967C]"
          >
            Close
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-600">
            Get our plain-language Free Zone vs Mainland in the UAE guide directly.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              required
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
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
              placeholder="you@company.com"
              required
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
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
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#ff0031] px-5 text-sm font-bold text-white transition-colors hover:bg-[#D90029] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            <span>{submitting ? 'Preparing PDF...' : 'Send & Download the Guide'}</span>
          </button>
        </form>
      )}
    </ModalShell>
  );
}

export function TaxReadinessModal({
  open,
  onClose,
  onBook,
}: {
  open: boolean;
  onClose: () => void;
  onBook: (topic: string) => void;
}) {
  const [base, setBase] = useState<'UAE Mainland' | 'UAE Free Zone' | 'Still planning'>(
    'UAE Mainland'
  );
  const [profit, setProfit] = useState<'Below AED 375,000' | 'Above AED 375,000'>(
    'Below AED 375,000'
  );
  const [customers, setCustomers] = useState<
    'Mostly international / B2B' | 'Mostly inside the UAE'
  >('Mostly international / B2B');
  const [bookkeeping, setBookkeeping] = useState<'Yes' | 'Not yet'>('Yes');
  const [vat, setVat] = useState<'Not sure yet' | 'Yes, likely' | 'No, below threshold'>(
    'Not sure yet'
  );
  const [showSummary, setShowSummary] = useState(false);

  useEffect(() => {
    if (open) setShowSummary(false);
  }, [open]);

  const ctNote =
    base === 'UAE Free Zone' && customers === 'Mostly international / B2B'
      ? 'Free Zone entities serving mostly international or B2B clients may qualify for 0% corporate tax on qualifying income if substance rules are met; non-qualifying income is taxed at 9%.'
      : profit === 'Above AED 375,000'
      ? 'Expected profit above AED 375,000 generally attracts 9% UAE corporate tax on the amount exceeding the threshold.'
      : 'Taxable profit up to AED 375,000 generally falls within the 0% corporate tax band, though registration and annual filing still apply.';

  const vatNote =
    vat === 'Yes, likely'
      ? 'With turnover likely reaching statutory thresholds, plan VAT-compliant invoicing and pricing adjustments ahead of crossing the limit.'
      : vat === 'Not sure yet'
      ? 'Monitor rolling 12-month taxable supplies closely so you know when voluntary or mandatory VAT registration applies.'
      : 'Even below VAT thresholds, disciplined invoice records make future compliance seamless as revenue grows.';

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="5 Quick Questions"
      title="Free Corporate Tax Readiness Check"
      maxWidth="max-w-xl"
    >
      {showSummary ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#00b294]/30 bg-[#00b294]/5 p-4 text-sm leading-relaxed text-slate-700">
            <p className="font-bold text-[#111827]">Corporate Tax Overview</p>
            <p className="mt-1">{ctNote}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
            <p className="font-bold text-[#111827]">VAT & Record-Keeping</p>
            <p className="mt-1">{vatNote}</p>
            {bookkeeping === 'Not yet' && (
              <p className="mt-2 font-medium text-[#B50000]">
                Recommended first step: Set up monthly bookkeeping before your first annual filing
                period.
              </p>
            )}
          </div>
          <p className="text-xs text-slate-500">
            General guidance only; corporate tax rates and thresholds are subject to UAE Federal Tax
            Authority guidelines.
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                onClose();
                onBook('Tax advisory');
              }}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#ff0031] px-5 text-sm font-bold text-white hover:bg-[#D90029]"
            >
              <span>Book a Free Consultation</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowSummary(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-[#111827] hover:bg-slate-50"
            >
              Edit Answers
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <QuestionGroup
            label="1. Where is your business primarily based?"
            options={['UAE Mainland', 'UAE Free Zone', 'Still planning']}
            value={base}
            onChange={(v) => setBase(v as typeof base)}
          />
          <QuestionGroup
            label="2. Expected annual taxable profit?"
            options={['Below AED 375,000', 'Above AED 375,000']}
            value={profit}
            onChange={(v) => setProfit(v as typeof profit)}
          />
          <QuestionGroup
            label="3. Where are most of your customers located?"
            options={['Mostly international / B2B', 'Mostly inside the UAE']}
            value={customers}
            onChange={(v) => setCustomers(v as typeof customers)}
          />
          <QuestionGroup
            label="4. Do you currently maintain monthly bookkeeping records?"
            options={['Yes', 'Not yet']}
            value={bookkeeping}
            onChange={(v) => setBookkeeping(v as typeof bookkeeping)}
          />
          <QuestionGroup
            label="5. Is your expected annual revenue approaching the VAT threshold?"
            options={['Not sure yet', 'Yes, likely', 'No, below threshold']}
            value={vat}
            onChange={(v) => setVat(v as typeof vat)}
          />

          <button
            type="button"
            onClick={() => setShowSummary(true)}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#ff0031] px-5 text-sm font-bold text-white transition-colors hover:bg-[#D90029]"
          >
            <span>See My Readiness Summary</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </ModalShell>
  );
}

function QuestionGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-[#111827]">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = value === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#ff0031] bg-[#ff0031]/5 text-[#111827]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function BankingReadinessModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [activity, setActivity] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (open) {
      setDone(false);
      setErrorMsg('');
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (fullName.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter your name and a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      await submitConsultancyLead({
        formLabel: 'Banking Readiness Review',
        fullName: fullName.trim(),
        email: email.trim(),
        whatsappNumber,
        topic: 'Banking guidance',
        message: activity.trim() ? `Activity: ${activity.trim()}` : 'Banking readiness review',
      });
      setDone(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      eyebrow="Banking Advisory"
      title="Free Banking Readiness Review"
    >
      {done ? (
        <div className="space-y-4 py-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#00b294]/10 text-[#008A72]">
            <Landmark className="h-6 w-6" />
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Thank you. Our banking advisor will review your profile and share the document
            checklist banks typically expect for your activity.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#00b294] px-5 text-sm font-bold text-white hover:bg-[#00967C]"
          >
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-600">
            Share your activity and contact details for guidance on preparing bank documents.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              required
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">WhatsApp</label>
              <input
                type="tel"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+971 52 732 9994"
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Business Activity & Expected Client Regions
            </label>
            <textarea
              rows={3}
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
              placeholder="e.g., Digital consulting serving UK and GCC clients"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-[#111827] outline-none focus:border-[#00b294] focus:bg-white"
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
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#00b294] px-5 text-sm font-bold text-white transition-colors hover:bg-[#00967C] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            <span>{submitting ? 'Submitting...' : 'Review My Bank Documents'}</span>
          </button>
        </form>
      )}
    </ModalShell>
  );
}

export function GuideArticleModal({
  guide,
  onClose,
  onBook,
}: {
  guide: AdvisoryGuideArticle | null;
  onClose: () => void;
  onBook: (topic: string) => void;
}) {
  if (!guide) return null;

  return (
    <ModalShell
      open={Boolean(guide)}
      onClose={onClose}
      eyebrow={`${guide.category} · ${guide.readTime}`}
      title={guide.title}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5 text-sm leading-relaxed text-slate-600">
        <p className="text-[15px] text-slate-700">{guide.intro}</p>

        {guide.sections.map((sec) => (
          <div key={sec.heading}>
            <h3 className="font-display text-base font-bold text-[#111827]">{sec.heading}</h3>
            <p className="mt-1.5">{sec.body}</p>
          </div>
        ))}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h4 className="font-display text-sm font-bold text-[#111827]">Key Takeaways</h4>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
            {guide.takeaways.map((t) => (
              <li key={t} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00b294]" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center">
          <p className="text-xs font-medium text-slate-500">
            Independent guidance tailored to your business model.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onBook('Company formation advice');
            }}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-[#ff0031] px-5 text-xs font-bold text-white hover:bg-[#D90029]"
          >
            <span>Book a Free Consultation</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
