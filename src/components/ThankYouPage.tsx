import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileDown,
  Loader2,
  Mail,
  MessageCircle,
  Paperclip,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { CmsLandingConfig, ThankYouSubmissionData } from '../types/domain';

interface ThankYouPageProps {
  cms: Omit<CmsLandingConfig, 'updatedAt'>;
  data: ThankYouSubmissionData | null;
  onReturnHome: () => void;
  onTrackApplication: (trackingCode?: string) => void;
}

export function ThankYouPage({
  cms,
  data,
  onReturnHome,
  onTrackApplication,
}: ThankYouPageProps) {
  const [copiedRef, setCopiedRef] = useState(false);
  const [downloadingEml, setDownloadingEml] = useState(false);
  const [emailViewMode, setEmailViewMode] = useState<'visual' | 'text'>('visual');

  const rawSite = cms.siteName?.trim();
  const brandName = !rawSite || rawSite === 'Meridian Setup' ? 'venturezoneuae.com' : rawSite;
  const cleanWaDigits = cms.whatsappNumber.replace(/[^\d]/g, '');

  const fallbackEmailBody = data
    ? [
        `Dear ${data.fullName},`,
        ``,
        `Thank you for submitting your UAE setup request with ${brandName} (Ref: ${data.leadRef}).`,
        `Jurisdiction: ${data.jurisdiction}`,
        `Package / Service: ${data.packageName || data.serviceInterest || 'UAE Company Formation'}`,
        ...(data.estimatedTotalAed > 0
          ? [`Estimated Setup: AED ${data.estimatedTotalAed.toLocaleString()}`]
          : []),
        ``,
        `A senior UAE corporate advisor will reach out to you on WhatsApp (${data.countryCode} ${data.whatsappNumber}) shortly.`,
      ].join('\n')
    : '';

  const emailSubject =
    data?.emailTemplate?.subject ||
    (data?.leadRef
      ? `Your Venture Zone UAE Confirmation & Setup Proposal [Ref: ${data.leadRef}]`
      : 'Your Venture Zone UAE Setup Confirmation');
  const emailBodyText = data?.emailTemplate?.bodyText || fallbackEmailBody;
  const rawEmailBodyHtml = data?.emailTemplate?.bodyHtml;
  const fallbackMainLogo =
    cms.logoDataUrl && cms.logoDataUrl.startsWith('data:image/')
      ? cms.logoDataUrl
      : 'https://venturezoneuae.com/assets/aistudio/Venture-Zone-Logo_0a72a1ee.png';
  const emailBodyHtml = rawEmailBodyHtml
    ? rawEmailBodyHtml.replaceAll(
        'https://venturezoneuae.com/assets/aistudio/Venture-Zone-Logo-email.png',
        fallbackMainLogo
      )
    : undefined;
  const attachmentName =
    data?.emailTemplate?.attachmentName || 'venturezoneuae-company-profile.pdf';

  const whatsappText = encodeURIComponent(
    data
      ? `Hi ${brandName}, my submission is confirmed (Ref: ${data.leadRef}) — ${data.jurisdiction}${
          data.packageName ? `, ${data.packageName}` : ''
        }${
          data.estimatedTotalAed > 0
            ? `, AED ${data.estimatedTotalAed.toLocaleString()}`
            : ''
        }. Please share next steps.`
      : `Hi ${brandName}, I just submitted my UAE setup inquiry and would like to speak with an advisor.`
  );

  async function handleCopyRef() {
    if (!data?.leadRef) return;
    try {
      await navigator.clipboard.writeText(data.leadRef);
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleDownloadEml() {
    if (!data || downloadingEml) return;
    setDownloadingEml(true);
    try {
      const res = await fetch('/api/contact/proposal-eml', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadRef: data.leadRef,
          fullName: data.fullName,
          email: data.email,
          countryCode: data.countryCode,
          whatsappNumber: data.whatsappNumber,
          jurisdiction: data.jurisdiction,
          authority: data.authority,
          businessActivity: data.businessActivity,
          serviceInterest: data.serviceInterest || data.packageName,
          visaCount: data.visaCount,
          packageName: data.packageName,
          estimatedTotalAed: data.estimatedTotalAed,
          breakdown: data.breakdown,
          message: data.message,
        }),
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `venturezoneuae-confirmation-${data.leadRef}.eml`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingEml(false);
    }
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="spatial-glass rounded-3xl p-8 text-center sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#00b294]/15 text-[#008A72]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-wider text-[#008A72]">
            Submission Confirmed
          </p>
          <h1
            className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            Thank You for Contacting {brandName}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Your UAE company formation request has been logged with our advisory desk. Our
            specialist will reach out shortly via WhatsApp and email with your tailored setup
            breakdown.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href={`https://wa.me/${cleanWaDigits}?text=${whatsappText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#00b294] px-5 text-xs font-bold text-white transition-colors hover:bg-[#00967C]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Chat on WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => onTrackApplication()}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-xs font-bold text-[#111827] hover:border-[#00b294]"
            >
              <Search className="h-4 w-4 text-[#ff0031]" />
              <span>Track Application</span>
            </button>
            <button
              type="button"
              onClick={onReturnHome}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#111827] px-5 text-xs font-bold text-white transition-colors hover:bg-[#ff0031]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Return to Homepage</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {/* Top Confirmation Hero Banner */}
      <div className="spatial-glass rounded-3xl border border-[#00b294]/30 p-6 sm:p-9">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#00b294]/15 px-3 py-1 text-xs font-bold text-[#008A72]">
              <CheckCircle2 className="h-4 w-4" />
              <span>{data.formTitle} · Confirmed</span>
            </div>
            <h1
              className="mt-3 font-display text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Thank You, {data.fullName}!
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
              Your UAE company formation submission is confirmed. A confirmation email with our{' '}
              <strong>Company Profile &amp; Fee Breakdown PDF</strong> has been dispatched to{' '}
              <span className="font-mono font-semibold text-[#111827]">{data.email}</span>.
            </p>
          </div>

          <div className="shrink-0 rounded-2xl border border-slate-200 bg-[#111827] p-5 text-white shadow-lg lg:min-w-[280px]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Your Reference Code
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span className="font-mono text-xl font-bold tracking-wide text-[#00b294]">
                {data.leadRef}
              </span>
              <button
                type="button"
                onClick={handleCopyRef}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/20"
              >
                {copiedRef ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#00b294]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <div className="mt-2.5 text-[11px] text-slate-300">
              {data.pipedriveNote || 'Assigned to Dubai Corporate Advisory Desk'}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left 7 Cols: Email Template Confirmation + Setup Summary */}
        <div className="space-y-6 lg:col-span-7">
          {/* Email Confirmation & Instant Template Card */}
          <div className="spatial-glass overflow-hidden rounded-3xl">
            <div className="border-b border-slate-200/80 bg-white/90 px-6 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff0031]/10 text-[#ff0031]">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-[#111827]">
                      Instant Email Confirmation
                    </h2>
                    <p className="text-xs text-slate-500">
                      To: <span className="font-mono font-semibold text-[#111827]">{data.email}</span>
                    </p>
                  </div>
                </div>

                <span
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    data.emailStatus === 'sent'
                      ? 'bg-[#00b294]/15 text-[#008A72]'
                      : data.emailStatus === 'failed'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {data.emailStatus === 'sent'
                    ? 'Sent to Inbox Instantly'
                    : data.emailStatus === 'failed'
                      ? 'Email Delivery Issue'
                      : 'Confirmation Template Ready'}
                </span>
              </div>

              <p
                className={`mt-3 text-xs ${
                  data.emailStatus === 'failed' ? 'font-medium text-red-700' : 'text-slate-600'
                }`}
              >
                {data.emailNote}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-500">Subject:</span>
                <span className="font-semibold text-[#111827]">{emailSubject}</span>
              </div>

              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#FAFAFB] px-2.5 py-1 text-[11px] font-semibold text-[#ff0031]">
                <Paperclip className="h-3.5 w-3.5" />
                <span>Attached: {attachmentName}</span>
              </div>
            </div>

            <div className="bg-[#FAFAFB]/80 p-6">
              {emailBodyHtml && (
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Email Preview
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setEmailViewMode('visual')}
                      className={`rounded-md px-2.5 py-1 transition-colors ${
                        emailViewMode === 'visual'
                          ? 'bg-[#111827] text-white'
                          : 'text-slate-600 hover:text-[#111827]'
                      }`}
                    >
                      Branded Email
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmailViewMode('text')}
                      className={`rounded-md px-2.5 py-1 transition-colors ${
                        emailViewMode === 'text'
                          ? 'bg-[#111827] text-white'
                          : 'text-slate-600 hover:text-[#111827]'
                      }`}
                    >
                      Plain Text
                    </button>
                  </div>
                </div>
              )}

              {emailBodyHtml && emailViewMode === 'visual' ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F1F5F9]">
                  <iframe
                    title="Branded Confirmation Email Preview"
                    srcDoc={emailBodyHtml}
                    sandbox=""
                    className="h-[460px] w-full border-0 bg-[#F1F5F9]"
                  />
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">
                    {emailBodyText}
                  </pre>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <a
                  href="/company-profile.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#111827] px-4 text-xs font-bold text-white transition-colors hover:bg-[#ff0031]"
                >
                  <FileDown className="h-4 w-4" />
                  <span>Download Company Profile (PDF)</span>
                </a>
                <button
                  type="button"
                  disabled={downloadingEml}
                  onClick={handleDownloadEml}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-[#111827] transition-colors hover:border-[#00b294] disabled:opacity-60"
                >
                  {downloadingEml ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Mail className="h-4 w-4 text-[#008A72]" />
                  )}
                  <span>{downloadingEml ? 'Preparing .EML...' : 'Save Email Copy (.eml)'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Setup Breakdown / Request Details */}
          {data.breakdown ? (
            <div className="spatial-glass rounded-3xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#111827]">
                    Your Itemized UAE Setup Breakdown
                  </h2>
                  <p className="text-xs text-slate-500">
                    {data.jurisdiction} · {data.breakdown.authority} · {data.visaCount ?? 0} Visa(s)
                  </p>
                </div>
                <span className="font-mono text-lg font-extrabold text-[#ff0031]">
                  AED {data.breakdown.totalAed.toLocaleString()}
                </span>
              </div>

              <div className="mt-4 divide-y divide-slate-100 text-sm">
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Trade License / Authority Fee</span>
                  <span className="font-mono font-semibold text-[#111827]">
                    AED {data.breakdown.licenseFeeAed.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">
                    {data.jurisdiction === 'Free Zone' && (data.visaCount ?? 0) === 0
                      ? 'Venture Zone Service & Filing Fee'
                      : 'Establishment Card & E-Channel'}
                  </span>
                  <span className="font-mono font-semibold text-[#111827]">
                    AED {data.breakdown.establishmentCardAed.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Visa Allocation ({data.visaCount ?? 0})</span>
                  <span className="font-mono font-semibold text-[#111827]">
                    AED {data.breakdown.visaAllocationAed.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Medical &amp; Emirates ID Typing</span>
                  <span className="font-mono font-semibold text-[#111827]">
                    AED {data.breakdown.emiratesIdMedicalAed.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-600">Bank KYC Pre-Vetting &amp; Coordination</span>
                  <span className="font-mono font-semibold text-[#008A72]">
                    {data.breakdown.bankSupportFeeAed === 0
                      ? 'Included'
                      : `AED ${data.breakdown.bankSupportFeeAed.toLocaleString()}`}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-3 font-bold">
                  <span className="text-[#111827]">Total Estimated Setup</span>
                  <span className="font-mono text-base text-[#ff0031]">
                    AED {data.breakdown.totalAed.toLocaleString()} (~USD $
                    {data.breakdown.totalUsd.toLocaleString()})
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="spatial-glass rounded-3xl p-6">
              <h2 className="font-display text-lg font-bold text-[#111827]">
                Confirmed Submission Summary
              </h2>
              <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5">
                  <dt className="text-xs text-slate-500">Jurisdiction</dt>
                  <dd className="mt-0.5 font-semibold text-[#111827]">{data.jurisdiction}</dd>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5">
                  <dt className="text-xs text-slate-500">WhatsApp</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#111827]">
                    {data.countryCode} {data.whatsappNumber}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5 sm:col-span-2">
                  <dt className="text-xs text-slate-500">Package / Service Interest</dt>
                  <dd className="mt-0.5 font-semibold text-[#111827]">
                    {data.serviceInterest || data.packageName || 'UAE Company Formation'}
                  </dd>
                </div>
                {data.estimatedTotalAed > 0 && (
                  <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5 sm:col-span-2">
                    <dt className="text-xs text-slate-500">Estimated Package Rate</dt>
                    <dd className="mt-0.5 font-mono text-base font-bold text-[#ff0031]">
                      AED {data.estimatedTotalAed.toLocaleString()}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>

        {/* Right 5 Cols: What Happens Next + Direct Actions */}
        <div className="space-y-6 lg:col-span-5">
          <div className="spatial-glass rounded-3xl p-6 sm:p-7">
            <h2 className="font-display text-lg font-bold text-[#111827]">What Happens Next</h2>
            <p className="mt-1 text-xs text-slate-500">
              Your formation workflow from confirmation to UAE banking.
            </p>

            <div className="mt-5 space-y-4">
              {[
                {
                  step: '01',
                  title: 'Advisor Verification (15–30 mins)',
                  desc: `Your formation specialist reviews ${data.jurisdiction} activity options and reaches out on ${data.countryCode} ${data.whatsappNumber}.`,
                },
                {
                  step: '02',
                  title: '48-Hour Digital License Filing',
                  desc: 'Submit your passport copy online. We complete trade name reservation, MOA filings, and digital E-License issuance remotely.',
                },
                {
                  step: '03',
                  title: 'Emirates ID & Corporate Banking',
                  desc: 'Complete 3-day Dubai biometrics (for visa packages) and submit your pre-vetted KYC file to Wio, Mashreq, or RAKBANK.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white/80 p-4"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#111827] font-mono text-xs font-bold text-white">
                    {item.step}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#111827]">{item.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 space-y-2.5 border-t border-slate-200/80 pt-5">
              <a
                href={`https://wa.me/${cleanWaDigits}?text=${whatsappText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#00b294] px-4 text-xs font-bold text-white transition-colors hover:bg-[#00967C]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Fast-Track via WhatsApp Advisor</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>

              {data.trackingCode && (
                <button
                  type="button"
                  onClick={() => onTrackApplication(data.trackingCode)}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-[#111827] transition-colors hover:border-[#00b294]"
                >
                  <Search className="h-4 w-4 text-[#ff0031]" />
                  <span>Track Live Status ({data.trackingCode})</span>
                </button>
              )}

              <button
                type="button"
                onClick={onReturnHome}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-transparent bg-slate-100 px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Return to Homepage</span>
              </button>
            </div>

            <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200/80 bg-[#FAFAFB] p-3.5 text-[11px] leading-relaxed text-slate-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#008A72]" />
              <span>
                <strong className="text-[#111827]">Working Hours:</strong> Mon–Sat · 09:00–19:00 GST
                (Dubai). Instant email confirmations are dispatched 24/7.
              </span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              <span>Confirmed at {new Date(data.submittedAt).toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
