import { useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  Loader2,
  Mail,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { COUNTRY_CODES, detectDefaultCountryCode } from '../data/defaults';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { buildGoogleBotFallbackReply, isChatbotPriceInquiry } from '../lib/googleChatFallback';
import { safeReadJson } from '../lib/safeJson';
import {
  appendLeadKeyEventToBatch,
  buildFirestoreAttributionFields,
  buildOrderSourceLabel,
  getLeadAttribution,
  notifyBackendKeyEvent,
  pushFormSubmissionToDataLayer,
} from '../lib/tracking';
import type {
  CmsLandingConfig,
  ContactEmailStatus,
  JurisdictionType,
  LeadEmailTemplateSummary,
  ThankYouSubmissionData,
} from '../types/domain';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  time: string;
}

interface GoogleChatbotProps {
  cms: Omit<CmsLandingConfig, 'updatedAt'>;
  onQuoteCreated?: (trackingCode: string) => void;
  onOpenContact?: () => void;
  onLeadSubmitted?: (data: ThankYouSubmissionData) => void;
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function GoogleSparkleMark({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M12 2c.4 4.2 3.8 7.6 8 8-4.2.4-7.6 3.8-8 8-.4-4.2-3.8-7.6-8-8 4.2-.4 7.6-3.8 8-8Z"
      />
      <path
        fill="#EA4335"
        d="M12 2c.2 2.1 1.1 4 2.4 5.6L12 10V2Z"
      />
      <path
        fill="#FBBC05"
        d="M4 10c2.1-.2 4-1.1 5.6-2.4L12 10H4Z"
      />
      <path
        fill="#34A853"
        d="M12 18c-.2-2.1-1.1-4-2.4-5.6L12 10v8Z"
      />
    </svg>
  );
}

const QUICK_PROMPTS = [
  'Free Zone vs Mainland?',
  'Request Custom Quote',
  'UAE Bank Account for Founders',
  'Documents & 48h Timeline',
];

export function GoogleChatbot({
  cms,
  onQuoteCreated,
  onOpenContact,
  onLeadSubmitted,
}: GoogleChatbotProps) {
  const rawSite = cms.siteName?.trim();
  const brandName = !rawSite || rawSite === 'Meridian Setup' ? 'venturezoneuae.com' : rawSite;

  const [isOpen, setIsOpen] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const WELCOME_TEXT =
    "Hi there! 👋 I'm Zoya, your Venture Zone UAE Business Setup Specialist. Whether you're comparing Dubai Mainland vs. Free Zone, exploring workspace and visa options, or asking about corporate banking—how can I help you today?";

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome_1',
      role: 'model',
      text: WELCOME_TEXT,
      time: nowTimeLabel(),
    },
  ]);

  // Quick in-chat Advisor Consultation Drawer
  const [showLeadCard, setShowLeadCard] = useState(false);
  const [leadName, setLeadName] = useState('');
  const [leadCountryCode, setLeadCountryCode] = useState(() => detectDefaultCountryCode());
  const [leadPhone, setLeadPhone] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadBusinessType, setLeadBusinessType] = useState('');
  const [leadJurisdiction, setLeadJurisdiction] = useState<JurisdictionType>('Free Zone');
  const [leadVisaCount, setLeadVisaCount] = useState<number>(1);
  const [savingLead, setSavingLead] = useState(false);
  const [leadError, setLeadError] = useState('');

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, showLeadCard, isOpen]);

  function openChat() {
    setIsOpen(true);
    setHasOpenedOnce(true);
  }

  function resetConversation() {
    setShowLeadCard(false);
    setLeadError('');
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        role: 'model',
        text: WELCOME_TEXT,
        time: nowTimeLabel(),
      },
    ]);
  }

  async function sendMessage(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      time: nowTimeLabel(),
    };

    const nextThread = [...messages, userMsg];
    setMessages(nextThread);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/google-bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextThread
            .filter((m) => !m.id.startsWith('welcome_'))
            .map((m) => ({ role: m.role, text: m.text })),
          context: {
            siteName: brandName,
          },
        }),
      });

      const shouldShowForm = isChatbotPriceInquiry(trimmed);
      const parsed = await safeReadJson<{
        reply?: string;
        showForm?: boolean;
        error?: string;
      }>(res);
      if (parsed.ok && parsed.data?.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `m_${Date.now()}`,
            role: 'model',
            text: parsed.data!.reply!,
            time: nowTimeLabel(),
          },
        ]);
        if (parsed.data.showForm || shouldShowForm) {
          setShowLeadCard(true);
        }
        return;
      }

      // Built-in knowledge engine guarantees instant answers even on static hosts
      const fallbackReply = buildGoogleBotFallbackReply(trimmed, {
        brandName,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `m_${Date.now()}`,
          role: 'model',
          text: fallbackReply,
          time: nowTimeLabel(),
        },
      ]);
      if (shouldShowForm) {
        setShowLeadCard(true);
      }
    } catch {
      const shouldShowForm = isChatbotPriceInquiry(trimmed);
      const fallbackReply = buildGoogleBotFallbackReply(trimmed, {
        brandName,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `m_${Date.now()}`,
          role: 'model',
          text: fallbackReply,
          time: nowTimeLabel(),
        },
      ]);
      if (shouldShowForm) {
        setShowLeadCard(true);
      }
    } finally {
      setSending(false);
    }
  }

  async function handleLeadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLeadError('');
    const trimmedName = leadName.trim();
    const trimmedEmail = leadEmail.trim();
    const trimmedBusinessType = leadBusinessType.trim();
    const cleanPhone = leadPhone.replace(/[^\d]/g, '');
    const safeVisaCount = Math.max(0, Math.min(50, Number(leadVisaCount) || 0));
    if (trimmedName.length < 2 || cleanPhone.length < 6 || cleanPhone.length > 15) {
      setLeadError('Enter your full name and a valid phone number (6-15 digits).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setLeadError('Enter a valid email address so our advisor can contact you.');
      return;
    }
    if (trimmedBusinessType.length < 2) {
      setLeadError('Please enter what type of business you have.');
      return;
    }

    setSavingLead(true);
    const trackingCode = `MRD-${Math.floor(1000 + Math.random() * 9000)}-${Math.random()
      .toString(36)
      .substring(2, 6)
      .toUpperCase()}`;
    const orderId = `ord_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const estimatedTotalAed = 0;
    const authority =
      leadJurisdiction === 'Mainland'
        ? 'Dubai Economy & Tourism (DET)'
        : 'All UAE Free Zone Authorities';
    const packageName =
      leadJurisdiction === 'Mainland'
        ? `Mainland Setup (${safeVisaCount} Visa${safeVisaCount === 1 ? '' : 's'})`
        : `Free Zone Setup (${safeVisaCount} Visa${safeVisaCount === 1 ? '' : 's'})`;
    const attribution = getLeadAttribution();
    const sourceLabel = buildOrderSourceLabel('Zoya AI Chatbot', attribution);
    const attributionFields = buildFirestoreAttributionFields(attribution);

    let pipedriveSyncStatus: 'pending' | 'synced' | 'pending_config' | 'failed' = 'pending';
    let pipedriveDealId: string | undefined;
    let pipedrivePersonId: string | undefined;

    try {
      const syncRes = await fetch('/api/pipedrive/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackingCode,
          fullName: trimmedName,
          countryCode: leadCountryCode,
          whatsappNumber: cleanPhone,
          email: trimmedEmail,
          jurisdiction: leadJurisdiction,
          authority,
          businessActivity: trimmedBusinessType.slice(0, 120),
          visaCount: safeVisaCount,
          packageName,
          estimatedTotalAed,
          source: sourceLabel,
          ...attributionFields,
        }),
      });
      const parsedSync = await safeReadJson<{
        syncStatus?: 'synced' | 'pending_config' | 'failed';
        pipedriveDealId?: string;
        pipedrivePersonId?: string;
      }>(syncRes);
      const json = parsedSync.data;
      if (json?.syncStatus) {
        pipedriveSyncStatus = json.syncStatus;
        pipedriveDealId = json.pipedriveDealId;
        pipedrivePersonId = json.pipedrivePersonId;
      }
    } catch {
      pipedriveSyncStatus = 'pending';
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), {
      trackingCode,
      fullName: trimmedName.slice(0, 120),
      countryCode: leadCountryCode.slice(0, 8),
      whatsappNumber: cleanPhone.slice(0, 32),
      email: trimmedEmail.slice(0, 200),
      jurisdiction: leadJurisdiction,
      authority,
      businessActivity: trimmedBusinessType.slice(0, 120),
      visaCount: safeVisaCount,
      packageId: leadJurisdiction === 'Mainland' ? 'mainland-llc' : 'free-zone-custom',
      packageName,
      estimatedTotalAed,
      status: 'New Lead',
      currentStep: 1,
      source: sourceLabel,
      ...attributionFields,
      pipedriveSyncStatus,
      ...(pipedriveDealId ? { pipedriveDealId } : {}),
      ...(pipedrivePersonId ? { pipedrivePersonId } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'orderStatus', trackingCode), {
      trackingCode,
      jurisdiction: leadJurisdiction,
      authority,
      packageName,
      visaCount: safeVisaCount,
      estimatedTotalAed,
      status: 'New Lead',
      currentStep: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    appendLeadKeyEventToBatch(batch, {
      formName: 'zoya_callback',
      leadRef: trackingCode,
      jurisdiction: leadJurisdiction,
      estimatedValueAed: estimatedTotalAed,
      attribution,
    });

    try {
      await batch.commit();

      let emailStatus: ContactEmailStatus = 'template_ready';
      let emailNote = 'Your request has been logged with our advisory desk (info@simply-biz.com).';
      let emailProvider: string | undefined;
      let emailTemplate: LeadEmailTemplateSummary | undefined;

      try {
        const emailRes = await fetch('/api/leads/send-confirmation-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            formName: 'zoya_callback',
            leadRef: trackingCode,
            trackingCode,
            fullName: trimmedName,
            email: trimmedEmail,
            countryCode: leadCountryCode,
            whatsappNumber: cleanPhone,
            jurisdiction: leadJurisdiction,
            authority,
            businessActivity: trimmedBusinessType.slice(0, 120),
            visaCount: safeVisaCount,
            packageName,
            estimatedTotalAed,
            ...attributionFields,
          }),
        });
        const parsedEmail = await safeReadJson<{
          emailStatus?: ContactEmailStatus;
          emailNote?: string;
          provider?: string;
          template?: LeadEmailTemplateSummary;
        }>(emailRes);
        if (parsedEmail.isHtml) {
          emailStatus = 'failed';
          emailNote =
            'Email API returned HTML instead of JSON. Ensure GoDaddy is running the Node.js server (npm start) rather than static files only.';
        } else {
          if (parsedEmail.data?.emailStatus) {
            emailStatus = parsedEmail.data.emailStatus;
          } else if (!parsedEmail.ok) {
            emailStatus = 'failed';
          }
          if (parsedEmail.data?.emailNote) {
            emailNote = parsedEmail.data.emailNote;
          } else if (parsedEmail.errorMessage) {
            emailNote = parsedEmail.errorMessage;
          }
          if (parsedEmail.data?.provider) {
            emailProvider = parsedEmail.data.provider;
          }
          if (parsedEmail.data?.template) {
            emailTemplate = parsedEmail.data.template;
          }
        }
      } catch {
        emailStatus = 'failed';
        emailNote = 'Unable to reach /api/leads/send-confirmation-email on the server.';
        notifyBackendKeyEvent({
          formName: 'zoya_callback',
          leadRef: trackingCode,
          jurisdiction: leadJurisdiction,
          packageName,
          estimatedValueAed: estimatedTotalAed,
          attribution,
        });
      }

      pushFormSubmissionToDataLayer({
        formName: 'zoya_callback',
        formLabel: 'Zoya AI Advisor Callback Form',
        leadRef: trackingCode,
        jurisdiction: leadJurisdiction,
        packageName,
        valueAed: estimatedTotalAed,
        attribution,
      });

      setShowLeadCard(false);
      setIsOpen(false);
      setLeadName('');
      setLeadPhone('');
      setLeadEmail('');
      setLeadBusinessType('');
      setLeadVisaCount(1);
      onQuoteCreated?.(trackingCode);
      setMessages((prev) => [
        ...prev,
        {
          id: `lead_ok_${Date.now()}`,
          role: 'model',
          text: `Thank you! Your request has been received (Reference: ${trackingCode}). One of our senior UAE advisors will contact you shortly via WhatsApp or email from info@simply-biz.com.`,
          time: nowTimeLabel(),
        },
      ]);
      onLeadSubmitted?.({
        formName: 'zoya_callback',
        formTitle: 'Zoya AI Advisor Callback Request',
        leadRef: trackingCode,
        trackingCode,
        fullName: trimmedName,
        email: trimmedEmail,
        countryCode: leadCountryCode,
        whatsappNumber: cleanPhone,
        jurisdiction: leadJurisdiction,
        authority,
        businessActivity: trimmedBusinessType.slice(0, 120),
        visaCount: safeVisaCount,
        packageName,
        estimatedTotalAed,
        emailStatus,
        emailNote,
        emailProvider,
        emailTemplate,
        submittedAt: new Date().toISOString(),
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
      } catch {
        setLeadError('Unable to save your request right now. Please try the Contact Us page.');
      }
    } finally {
      setSavingLead(false);
    }
  }

  return (
    <>
      {/* Floating Zoya Setup Advisor Trigger Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={openChat}
          aria-label="Open Zoya — Setup Advisor"
          className="fixed bottom-20 right-4 z-40 flex h-14 items-center gap-2.5 rounded-full border border-slate-200 bg-white px-4 text-[#111827] shadow-[0_14px_34px_-6px_rgba(66,133,244,0.35)] transition-transform duration-150 hover:scale-105 hover:border-[#4285F4] md:bottom-6 md:right-6"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F5F9]">
            <GoogleSparkleMark className="h-5 w-5" />
            {!hasOpenedOnce && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#4285F4] font-mono text-[10px] font-bold text-white">
                1
              </span>
            )}
          </span>
          <span className="hidden pr-1 text-left sm:block">
            <span className="block text-xs font-bold tracking-tight text-[#111827]">
              Zoya — Setup Advisor
            </span>
            <span className="block text-[10px] font-medium text-slate-500">
              VentureZone AI Advisor
            </span>
          </span>
        </button>
      )}

      {/* Zoya AI Chatbot Window */}
      {isOpen && (
        <section
          aria-label="Zoya — Setup Advisor"
          className="fixed bottom-20 right-3 left-3 z-50 flex max-h-[78vh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:left-auto sm:right-6 sm:w-[395px] md:bottom-6"
        >
          {/* Header */}
          <div className="border-b border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-[#F8FAFC]">
                  <GoogleSparkleMark className="h-5 w-5" />
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#34A853]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 truncate font-display text-sm font-bold text-[#111827]">
                    <span className="truncate">Zoya — Setup Advisor</span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Sparkles className="h-3 w-3 shrink-0 text-[#4285F4]" />
                    <span className="truncate">Zoya • VentureZone AI Advisor</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={resetConversation}
                  title="New chat"
                  aria-label="Start new Google AI chat"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#111827]"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title="Close chat"
                  aria-label="Close Google AI chatbot"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#111827]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            {/* Google 4-color accent bar */}
            <div className="mt-2.5 grid h-0.5 grid-cols-4 overflow-hidden rounded-full">
              <div className="bg-[#4285F4]" />
              <div className="bg-[#EA4335]" />
              <div className="bg-[#FBBC05]" />
              <div className="bg-[#34A853]" />
            </div>
          </div>

          {/* Advisor Action Strip */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFC] px-3.5 py-2 text-[11px]">
            <button
              type="button"
              onClick={() => setShowLeadCard((prev) => !prev)}
              className="inline-flex items-center gap-1.5 font-bold text-[#111827] hover:text-[#4285F4]"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#34A853]" />
              <span>{showLeadCard ? 'Hide Request Form' : 'Request Advisor Callback'}</span>
            </button>

            {onOpenContact ? (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenContact();
                }}
                className="inline-flex items-center gap-1 font-bold text-[#1D4ED8] hover:underline"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Contact Advisor</span>
              </button>
            ) : (
              <a
                href={`mailto:info@simply-biz.com?subject=${encodeURIComponent('UAE Company Setup Consultation Request')}`}
                className="inline-flex items-center gap-1 font-bold text-[#1D4ED8] hover:underline"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Email Advisor</span>
              </a>
            )}
          </div>

          {/* Chat Message Canvas */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-3.5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? 'rounded-br-sm bg-[#1D4ED8] text-white shadow-sm'
                        : 'rounded-bl-sm border border-slate-200/80 bg-white text-[#1E293B] shadow-sm'
                    }`}
                  >
                    {!isUser && (
                      <div className="mb-1 flex items-center gap-1 text-[10px] font-bold text-slate-500">
                        <GoogleSparkleMark className="h-3 w-3" />
                        <span>Zoya</span>
                      </div>
                    )}
                    <p className="whitespace-pre-line">{msg.text}</p>
                    <div
                      className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                        isUser ? 'text-blue-100' : 'text-slate-400'
                      }`}
                    >
                      <span className="font-mono">{msg.time}</span>
                    </div>
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs text-slate-600 shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4285F4]" />
                  <span>Zoya is typing...</span>
                </div>
              </div>
            )}

            {/* In-Chat Lead Capture Form */}
            {showLeadCard && (
              <form
                onSubmit={handleLeadSubmit}
                className="space-y-2.5 rounded-xl border border-blue-200 bg-white p-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-[#111827]">
                    Request Advisor Consultation
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowLeadCard(false)}
                    className="text-slate-400 hover:text-slate-600"
                    aria-label="Close request form"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Interested in Free Zone or Mainland
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['Free Zone', 'Mainland'] as JurisdictionType[]).map((j) => (
                      <button
                        key={j}
                        type="button"
                        onClick={() => setLeadJurisdiction(j)}
                        className={`min-h-[36px] rounded-lg border text-[11px] font-semibold ${
                          leadJurisdiction === j
                            ? 'border-[#111827] bg-[#111827] text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {j}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="text"
                  required
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="Your full name"
                  className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#4285F4] focus:outline-none"
                />

                <input
                  type="email"
                  required
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder="Your email address"
                  className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#4285F4] focus:outline-none"
                />

                <div className="flex gap-1.5">
                  <select
                    value={leadCountryCode}
                    onChange={(e) => setLeadCountryCode(e.target.value)}
                    aria-label="Phone country dial code"
                    className="min-h-[40px] w-24 shrink-0 rounded-lg border border-slate-300 bg-white px-1.5 font-mono text-[11px]"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    required
                    value={leadPhone}
                    onChange={(e) => setLeadPhone(e.target.value)}
                    placeholder="Phone / WhatsApp number"
                    className="min-h-[40px] w-full rounded-lg border border-slate-300 px-2.5 font-mono text-xs focus:border-[#4285F4] focus:outline-none"
                  />
                </div>

                <input
                  type="text"
                  required
                  value={leadBusinessType}
                  onChange={(e) => setLeadBusinessType(e.target.value)}
                  placeholder="What type of business you have (e.g., E-commerce, Consulting)"
                  className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#4285F4] focus:outline-none"
                />

                <div>
                  <label
                    htmlFor="chatbot-visa-count"
                    className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Visas required
                  </label>
                  <select
                    id="chatbot-visa-count"
                    value={leadVisaCount}
                    onChange={(e) => setLeadVisaCount(Number(e.target.value))}
                    className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#4285F4] focus:outline-none"
                  >
                    <option value={0}>0 Visas (License Only)</option>
                    <option value={1}>1 Visa</option>
                    <option value={2}>2 Visas</option>
                    <option value={3}>3 Visas</option>
                    <option value={4}>4 Visas</option>
                    <option value={5}>5 Visas</option>
                    <option value={6}>6+ Visas</option>
                  </select>
                </div>

                {leadError && <p className="text-[11px] text-red-600">{leadError}</p>}

                <button
                  type="submit"
                  disabled={savingLead}
                  className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] text-xs font-bold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-60"
                >
                  {savingLead ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  <span>{savingLead ? 'Submitting...' : 'Submit & Request Advisor'}</span>
                </button>
              </form>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Quick Suggestion Chips */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 bg-white px-3 py-2">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={sending}
                onClick={() => sendMessage(chip)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-semibold text-[#111827] transition-colors hover:border-[#4285F4] hover:bg-[#EFF6FF] disabled:opacity-50"
              >
                <MessageSquare className="h-3 w-3 text-[#4285F4]" />
                <span>{chip}</span>
              </button>
            ))}
          </div>

          {/* Message Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Zoya about UAE setup..."
              aria-label="Message Zoya — Setup Advisor"
              className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-xs text-[#1E293B] placeholder:text-slate-400 focus:border-[#4285F4] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
