import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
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

  const rawSite = cms.siteName?.trim();
  const brandName = !rawSite || rawSite === 'Meridian Setup' ? 'venturezoneuae.com' : rawSite;
  const cleanWaDigits = cms.whatsappNumber.replace(/[^\d]/g, '');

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
            specialist will reach out shortly via WhatsApp and email.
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
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {/* Top Confirmation Hero Banner */}
      <div className="spatial-glass rounded-3xl border border-[#00b294]/30 p-6 sm:p-8">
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
              Your UAE company formation submission is confirmed. Our advisory desk has logged your
              request for{' '}
              <span className="font-mono font-semibold text-[#111827]">{data.email}</span>.
            </p>
          </div>

          <div className="shrink-0 rounded-2xl border border-slate-200 bg-[#111827] p-5 text-white shadow-lg lg:min-w-[270px]">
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
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 5 Cols: Compact Summary + Actions */}
        <div className="lg:col-span-5">
          <div className="spatial-glass flex h-full flex-col justify-between rounded-3xl p-6 sm:p-7">
            <div>
              <h2 className="font-display text-lg font-bold text-[#111827]">
                Submission Summary
              </h2>
              <dl className="mt-4 grid grid-cols-1 gap-3 text-sm">
                <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5">
                  <dt className="text-xs text-slate-500">Jurisdiction</dt>
                  <dd className="mt-0.5 font-semibold text-[#111827]">{data.jurisdiction}</dd>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5">
                  <dt className="text-xs text-slate-500">Package / Service</dt>
                  <dd className="mt-0.5 font-semibold text-[#111827]">
                    {data.packageName || data.serviceInterest || 'UAE Company Formation'}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5">
                  <dt className="text-xs text-slate-500">WhatsApp</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#111827]">
                    {data.countryCode} {data.whatsappNumber}
                  </dd>
                </div>
                {data.estimatedTotalAed > 0 && (
                  <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5">
                    <dt className="text-xs text-slate-500">Estimated Package Rate</dt>
                    <dd className="mt-0.5 font-mono text-base font-bold text-[#ff0031]">
                      AED {data.estimatedTotalAed.toLocaleString()}
                    </dd>
                  </div>
                )}
              </dl>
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
          </div>
        </div>

        {/* Right 7 Cols: What Happens Next */}
        <div className="lg:col-span-7">
          <div className="spatial-glass flex h-full flex-col justify-between rounded-3xl p-6 sm:p-7">
            <div>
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
            </div>

            <div className="mt-6 space-y-2 border-t border-slate-200/80 pt-5">
              <div className="flex items-start gap-2 rounded-xl border border-slate-200/80 bg-[#FAFAFB] p-3.5 text-[11px] leading-relaxed text-slate-500">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#008A72]" />
                <span>
                  <strong className="text-[#111827]">Working Hours:</strong> Mon–Sat · 09:00–19:00 GST
                  (Dubai). Our team responds promptly across WhatsApp and email.
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                <span>Confirmed at {new Date(data.submittedAt).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
