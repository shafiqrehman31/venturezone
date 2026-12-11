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
      ? `Hi Simply Biz, my submission is confirmed (Ref: ${data.leadRef}) — ${data.jurisdiction}${
          data.packageName ? `, ${data.packageName}` : ''
        }${
          data.estimatedTotalAed > 0
            ? `, AED ${data.estimatedTotalAed.toLocaleString()}`
            : ''
        }. Please share next steps.`
      : 'Hi Simply Biz, I just submitted my UAE setup inquiry and would like to speak with an advisor.'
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
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="spatial-glass rounded-3xl border border-[#00b294]/30 p-6 sm:p-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-xl">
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
              <span className="font-mono font-semibold text-[#111827]">{data.email}</span> and
              will reach out shortly.
            </p>
            <div className="mt-4 rounded-xl border border-[#00b294]/30 bg-[#00b294]/[0.07] px-4 py-3 text-xs leading-relaxed text-slate-700">
              <div className="font-bold text-[#008A72]">
                {data.emailStatus === 'sent'
                  ? 'Welcome Email & Simply Biz Company Profile PDF Dispatched'
                  : 'Welcome Confirmation Logged (info@simply-biz.com)'}
              </div>
              <p className="mt-0.5">{data.emailNote}</p>
            </div>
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

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-6">
          <a
            href={`https://wa.me/${cleanWaDigits}?text=${whatsappText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#00b294] px-5 text-xs font-bold text-white transition-colors hover:bg-[#00967C]"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Fast-Track via WhatsApp Advisor</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </a>

          {data.trackingCode && (
            <button
              type="button"
              onClick={() => onTrackApplication(data.trackingCode)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-xs font-bold text-[#111827] transition-colors hover:border-[#00b294]"
            >
              <Search className="h-4 w-4 text-[#ff0031]" />
              <span>Track Live Status ({data.trackingCode})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReturnHome}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-transparent bg-slate-100 px-5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to Homepage</span>
          </button>
        </div>

        <div className="mt-6 flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#FAFAFB] px-4 py-3 text-[11px] text-slate-500 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#008A72]" />
            <span>
              <strong className="text-[#111827]">Working Hours:</strong> Mon–Sat · 09:00–19:00 GST
              (Dubai)
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            <span>Confirmed at {new Date(data.submittedAt).toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
