import { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Mail,
  Paperclip,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { safeReadJson } from '../lib/safeJson';
import type {
  ContactEmailStatus,
  ContactInquiry,
  ContactInquiryStatus,
} from '../types/domain';

interface AdminContactTabProps {
  inquiries: ContactInquiry[];
}

const INQUIRY_STATUS_OPTIONS: ContactInquiryStatus[] = [
  'New',
  'Proposal Sent',
  'Contacted',
  'Closed',
];

function buildEmailBodyText(inq: ContactInquiry): string {
  const fullPhone = `${inq.countryCode} ${inq.whatsappNumber}`.trim();
  return [
    `Dear ${inq.fullName},`,
    ``,
    `Thank you for contacting Simply Biz. Your UAE business setup inquiry regarding ${inq.serviceInterest} (${inq.jurisdiction}) has been confirmed and assigned to a dedicated Business Setup Advisor in Business Bay, Dubai.`,
    ``,
    `Submission Summary:`,
    `- Full Name: ${inq.fullName}`,
    `- Email: ${inq.email}`,
    `- WhatsApp: ${fullPhone}`,
    `- Jurisdiction: ${inq.jurisdiction}`,
    `- Service / Package: ${inq.serviceInterest}`,
    ...(inq.message ? [`- Notes: ${inq.message}`] : []),
    ``,
    `What We Do at Simply Biz:`,
    `01. Company Formation — Business activity, legal structure, trade name and registration.`,
    `02. Free Zone & Mainland Licensing — Choosing the right jurisdiction and applying for your licence.`,
    `03. Investor Residence Visas & Corporate Banking — Visa application, medical test, Emirates ID steps, and bank account application preparation.`,
    ``,
    `Attached to this email is our official Simply Biz Company Profile PDF (Simply-Biz-Company-Profile.pdf).`,
    ``,
    `Contact Simply Biz:`,
    `Telephone / WhatsApp: +971 52 732 9994 (https://wa.me/971527329994)`,
    `Email: info@simply-biz.com`,
    `Website: https://www.simply-biz.com`,
    `Address: Regal Tower, 14th Floor, 1501, Al Mustaqbal Street, Business Bay, Dubai`,
  ].join('\n');
}

export function AdminContactTab({ inquiries }: AdminContactTabProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedInquiry, setSelectedInquiry] = useState<ContactInquiry | null>(null);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
  const [downloadingEmlId, setDownloadingEmlId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  const filtered = inquiries.filter((inq) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      inq.fullName.toLowerCase().includes(q) ||
      inq.email.toLowerCase().includes(q) ||
      inq.whatsappNumber.includes(q) ||
      inq.serviceInterest.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || inq.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  async function handleStatusChange(inq: ContactInquiry, nextStatus: ContactInquiryStatus) {
    try {
      await updateDoc(doc(db, 'contactInquiries', inq.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contactInquiries/${inq.id}`);
    }
  }

  async function handleSendProposalEmail(inq: ContactInquiry) {
    setSendingEmailId(inq.id);
    setFeedbackBanner(null);
    try {
      const res = await fetch('/api/contact/send-proposal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: inq.fullName,
          email: inq.email,
          countryCode: inq.countryCode,
          whatsappNumber: inq.whatsappNumber,
          jurisdiction: inq.jurisdiction,
          serviceInterest: inq.serviceInterest,
          message: inq.message || '',
        }),
      });
      const parsed = await safeReadJson<{
        emailStatus?: ContactEmailStatus;
        emailNote?: string;
        template?: { subject: string };
      }>(res);
      const json = parsed.data;

      const nextEmailStatus: ContactEmailStatus = json?.emailStatus || 'template_ready';
      const nextNote = json?.emailNote || parsed.errorMessage || 'Proposal template prepared.';
      const nextSubject =
        json?.template?.subject ||
        inq.emailSubject ||
        `Welcome to Simply Biz — Your UAE Business Setup Confirmation (${inq.jurisdiction})`;

      await updateDoc(doc(db, 'contactInquiries', inq.id), {
        emailStatus: nextEmailStatus,
        emailSubject: nextSubject.slice(0, 200),
        emailNote: nextNote.slice(0, 300),
        ...(nextEmailStatus === 'sent' ? { status: 'Proposal Sent' } : {}),
        updatedAt: serverTimestamp(),
      });

      if (selectedInquiry?.id === inq.id) {
        setSelectedInquiry({
          ...inq,
          emailStatus: nextEmailStatus,
          emailNote: nextNote,
          emailSubject: nextSubject,
          status: nextEmailStatus === 'sent' ? 'Proposal Sent' : inq.status,
        });
      }

      setFeedbackBanner({
        type: nextEmailStatus === 'sent' ? 'success' : nextEmailStatus === 'failed' ? 'error' : 'info',
        text:
          nextEmailStatus === 'template_ready'
            ? 'Simply Biz SMTP/Resend secrets are not configured yet—use "Download .EML + Attached PDF" below to send from info@simply-biz.com.'
            : nextNote,
      });
    } catch {
      setFeedbackBanner({
        type: 'error',
        text: 'Unable to dispatch email right now. Use "Download .EML + Attached PDF" instead.',
      });
    } finally {
      setSendingEmailId(null);
    }
  }

  async function handleDownloadEml(inq: ContactInquiry) {
    setDownloadingEmlId(inq.id);
    try {
      const res = await fetch('/api/contact/proposal-eml', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: inq.fullName,
          email: inq.email,
          countryCode: inq.countryCode,
          whatsappNumber: inq.whatsappNumber,
          jurisdiction: inq.jurisdiction,
          serviceInterest: inq.serviceInterest,
          message: inq.message || '',
        }),
      });
      if (!res.ok) throw new Error('Unable to generate EML draft');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `proposal-${inq.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.eml`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    } finally {
      setDownloadingEmlId(null);
    }
  }

  async function handleCopyEmailBody(inq: ContactInquiry) {
    const text = buildEmailBodyText(inq);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(inq.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteDoc(doc(db, 'contactInquiries', id));
      setConfirmDeleteId(null);
      if (selectedInquiry?.id === id) setSelectedInquiry(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `contactInquiries/${id}`);
    }
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-base font-bold text-[#111827]">
            Contact Us Submissions &amp; Proposal Email Templates
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Every website inquiry saves here with a Simply Biz email template and attached{' '}
            <span className="font-mono font-semibold text-[#00106b]">
              Simply-Biz-Company-Profile.pdf
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name or email..."
              className="min-h-[40px] rounded-lg border border-slate-300 bg-[#FAFAFB] pl-9 pr-3 text-xs focus:border-[#ff0031] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter contact inquiries by status"
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#111827]"
          >
            <option value="ALL">All Statuses ({inquiries.length})</option>
            {INQUIRY_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#FAFAFB] text-slate-500">
                <th className="px-4 py-3 font-semibold">Applicant</th>
                <th className="px-4 py-3 font-semibold">Jurisdiction &amp; Interest</th>
                <th className="px-4 py-3 font-semibold">Message</th>
                <th className="px-4 py-3 font-semibold">Email Proposal</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No Contact Us inquiries match your filter yet. Submissions from the Contact Us
                    page appear here in real time.
                  </td>
                </tr>
              ) : (
                filtered.map((inq) => (
                  <tr key={inq.id} className="hover:bg-[#FAFAFB]">
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-bold text-[#111827]">{inq.fullName}</div>
                      <div className="font-mono text-[11px] text-[#008A72]">{inq.email}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {inq.countryCode} {inq.whatsappNumber}
                      </div>
                      {inq.isGoogleAds || inq.gclid ? (
                        <span
                          title={inq.gclid ? `GCLID: ${inq.gclid}` : 'Google Ads'}
                          className="mt-1 inline-block rounded bg-[#ff0031]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#ff0031]"
                        >
                          Google Ads{inq.utmCampaign ? ` · ${inq.utmCampaign}` : ''}
                        </span>
                      ) : inq.leadChannel ? (
                        <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {inq.leadChannel}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-[#111827]">{inq.jurisdiction}</div>
                      <div className="mt-0.5 max-w-[210px] text-[11px] text-slate-600">
                        {inq.serviceInterest}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="max-w-[220px] whitespace-pre-line text-[11px] text-slate-600">
                        {inq.message || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      {inq.emailStatus === 'sent' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#00b294]/15 px-2 py-1 font-semibold text-[#008A72]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Sent w/ PDF</span>
                        </span>
                      ) : inq.emailStatus === 'failed' ? (
                        <span className="inline-flex rounded-md bg-red-100 px-2 py-1 font-semibold text-red-700">
                          Send Failed
                        </span>
                      ) : (
                        <span className="inline-flex rounded-md bg-amber-100 px-2 py-1 font-semibold text-amber-800">
                          Template Ready
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <select
                        value={inq.status}
                        aria-label={`Update status for ${inq.fullName}`}
                        onChange={(e) =>
                          handleStatusChange(inq, e.target.value as ContactInquiryStatus)
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111827]"
                      >
                        {INQUIRY_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3.5 text-right align-top">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setFeedbackBanner(null);
                            setSelectedInquiry(inq);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#111827] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#ff0031]"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span>Email Template</span>
                        </button>

                        {confirmDeleteId === inq.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(inq.id)}
                            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(inq.id)}
                            aria-label={`Delete inquiry from ${inq.fullName}`}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Email Template + Attached Proposal Modal */}
      {selectedInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b-4 border-[#f85508] bg-[#00106b] px-6 py-4 text-white">
              <div>
                <h3 className="font-display text-base font-bold">
                  Simply Biz Email Template With Attached Company Profile
                </h3>
                <p className="text-xs text-slate-200">
                  Addressed directly to {selectedInquiry.fullName} ({selectedInquiry.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInquiry(null)}
                aria-label="Close email template modal"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 text-white hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
              {feedbackBanner && (
                <div
                  className={`rounded-xl border px-4 py-3 font-medium ${
                    feedbackBanner.type === 'success'
                      ? 'border-[#00b294]/40 bg-[#00b294]/10 text-[#008A72]'
                      : feedbackBanner.type === 'error'
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  {feedbackBanner.text}
                </div>
              )}

              {/* Email Headers */}
              <div className="space-y-2 rounded-xl border border-[#D6DDF5] bg-[#F4F6FA] p-4">
                <div>
                  <span className="font-semibold text-slate-500">From:</span>{' '}
                  <span className="font-mono text-[#00106b]">
                    Simply Biz &lt;info@simply-biz.com&gt;
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">To:</span>{' '}
                  <span className="font-mono font-bold text-[#00106b]">
                    {selectedInquiry.fullName} &lt;{selectedInquiry.email}&gt;
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Subject:</span>{' '}
                  <span className="font-bold text-[#00106b]">
                    {selectedInquiry.emailSubject ||
                      `Welcome to Simply Biz — Your UAE Business Setup Confirmation (${selectedInquiry.jurisdiction})`}
                  </span>
                </div>
                <div className="pt-1">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#f85508]/35 bg-[#FFF4EE] px-3 py-1.5 text-[11px] font-bold text-[#f85508]">
                    <Paperclip className="h-3.5 w-3.5" />
                    <span>Attachment: Simply-Biz-Company-Profile.pdf (Attached)</span>
                  </span>
                </div>
              </div>

              {/* Safe JSX Branded Simply Biz Email Preview */}
              <div className="overflow-hidden rounded-xl border border-[#D6DDF5] bg-white">
                <div className="flex items-center justify-between border-b-4 border-[#f85508] bg-[#00106b] px-5 py-4 text-white">
                  <img
                    src="/assets/aistudio/Simply-Biz-Logo-white_ed8e5b57.png"
                    alt="Simply Biz"
                    className="h-10 w-auto object-contain"
                  />
                  <div className="text-right">
                    <span className="inline-block rounded bg-[#f85508] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      Inquiry Confirmed
                    </span>
                    <div className="mt-1 text-[11px] font-semibold text-slate-200">
                      UAE Business Setup &amp; Corporate Services
                    </div>
                  </div>
                </div>
                <div className="space-y-3.5 p-5 text-slate-700">
                  <p className="text-sm font-extrabold text-[#00106b]">
                    Dear {selectedInquiry.fullName},
                  </p>
                  <p className="leading-relaxed">
                    Thank you for choosing <strong className="text-[#00106b]">Simply Biz</strong>.
                    We help entrepreneurs, investors, and businesses set up in Dubai and across the
                    UAE—guiding you from choosing a business structure through to your licence, visa,
                    and corporate bank account application.
                  </p>

                  <div className="rounded-lg border border-[#D6DDF5] border-l-4 border-l-[#f85508] bg-[#F8FAFC] p-3.5 text-[#0F172A]">
                    <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#00106b]">
                      Your Submitted Request
                    </div>
                    <div>Email: {selectedInquiry.email}</div>
                    <div>
                      WhatsApp: {selectedInquiry.countryCode} {selectedInquiry.whatsappNumber}
                    </div>
                    <div>Jurisdiction: {selectedInquiry.jurisdiction}</div>
                    <div className="font-semibold text-[#00106b]">
                      Service: {selectedInquiry.serviceInterest}
                    </div>
                    {selectedInquiry.message && <div>Notes: {selectedInquiry.message}</div>}
                  </div>

                  <div className="rounded-lg border border-[#FDD6C4] bg-[#FFF4EE] px-3.5 py-2.5 text-[#7C2D12]">
                    <strong className="text-[#00106b]">Attached Company Profile:</strong>{' '}
                    <span className="font-mono font-bold text-[#f85508]">
                      Simply-Biz-Company-Profile.pdf
                    </span>{' '}
                    — Company Formation, Free Zone &amp; Mainland Licensing, Investor Visas &amp;
                    Corporate Banking Advisory.
                  </div>

                  <div className="space-y-2 rounded-lg border border-[#D6DDF5] bg-white p-3.5">
                    <div className="border-b-2 border-[#f85508] pb-1.5 text-[11px] font-extrabold text-[#00106b]">
                      What Happens Next with Simply Biz
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#00106b] text-[10px] font-bold text-white">
                        01
                      </span>
                      <span>
                        <strong className="text-[#00106b]">Clear Guidance &amp; Structure Fit</strong>{' '}
                        — One dedicated advisor contacts you on WhatsApp (+971 52 732 9994).
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#00106b] text-[10px] font-bold text-white">
                        02
                      </span>
                      <span>
                        <strong className="text-[#00106b]">Trade Licence &amp; Registration</strong>{' '}
                        — Trade name reservation, structure setup, and regular updates.
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#f85508] text-[10px] font-bold text-white">
                        03
                      </span>
                      <span>
                        <strong className="text-[#00106b]">Investor Visas &amp; Corporate Banking</strong>{' '}
                        — Visa steps, Emirates ID, and bank account preparation.
                      </span>
                    </div>
                  </div>
                </div>
                <div className="border-t border-[#D6DDF5] bg-[#F4F6FA] px-5 py-3 text-[11px] text-slate-600">
                  <div className="font-extrabold text-[#00106b]">
                    Simply Biz — UAE Business Setup &amp; Corporate Services
                  </div>
                  <div>
                    WhatsApp: +971 52 732 9994 · Email: info@simply-biz.com · Web: www.simply-biz.com
                  </div>
                  <div>Regal Tower, 14th Floor, 1501, Al Mustaqbal Street, Business Bay, Dubai</div>
                </div>
                <div className="bg-[#f85508] px-5 py-2.5 text-white">
                  <div className="text-xs font-extrabold">Let&rsquo;s Set Up Your Business in the UAE</div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-[#FAFAFB] px-6 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={sendingEmailId === selectedInquiry.id}
                  onClick={() => handleSendProposalEmail(selectedInquiry)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#f85508] px-4 text-xs font-bold text-white hover:bg-[#D94804] disabled:opacity-60"
                >
                  {sendingEmailId === selectedInquiry.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Send Proposal Email</span>
                </button>

                <button
                  type="button"
                  disabled={downloadingEmlId === selectedInquiry.id}
                  onClick={() => handleDownloadEml(selectedInquiry)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#00106b] px-4 text-xs font-bold text-white hover:bg-[#001999] disabled:opacity-60"
                >
                  {downloadingEmlId === selectedInquiry.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>Download .EML + Attached PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyEmailBody(selectedInquiry)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#00106b] hover:border-[#f85508]"
                >
                  {copiedId === selectedInquiry.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#008A72]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Text</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedInquiry(null)}
                className="text-xs font-semibold text-slate-600 hover:text-[#111827]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
