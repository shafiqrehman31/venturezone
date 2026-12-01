import { doc, serverTimestamp, setDoc, type WriteBatch } from 'firebase/firestore';
import type { LeadFormName, ThankYouSubmissionData } from '../types/domain';
import { db } from './firebase';

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown> | unknown[]>;
    gtag?: (...args: unknown[]) => void;
  }
}

export const KEY_EVENT_NAME = 'lead_form_submitted' as const;
export const GA4_KEY_EVENT_NAME = 'generate_lead' as const;

const STORAGE_KEY = 'vz_ad_attribution_v1';
const ATTRIBUTION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface LeadAttribution {
  isGoogleAds: boolean;
  leadChannel: string;
  gclid?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  landingPath?: string;
  capturedAt: number;
}

interface StoredAttributionPayload {
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  gadSource?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  landingPath?: string;
  capturedAt: number;
}

function cleanParam(val: string | null, maxLen: number): string | undefined {
  const trimmed = (val || '').trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function readStoredAttribution(): StoredAttributionPayload | null {
  if (typeof window === 'undefined') return null;

  for (const storage of [window.sessionStorage, window.localStorage]) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as StoredAttributionPayload;
      if (
        parsed &&
        typeof parsed.capturedAt === 'number' &&
        Date.now() - parsed.capturedAt <= ATTRIBUTION_TTL_MS
      ) {
        return parsed;
      }
    } catch {
      // Ignore storage access/JSON errors
    }
  }
  return null;
}

function writeStoredAttribution(payload: StoredAttributionPayload) {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(payload);
  try {
    window.sessionStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
}

export function captureInitialAttribution(): LeadAttribution {
  if (typeof window === 'undefined') {
    return {
      isGoogleAds: false,
      leadChannel: 'Organic / Direct',
      capturedAt: Date.now(),
    };
  }

  const params = new URLSearchParams(window.location.search);
  const gclid = cleanParam(params.get('gclid'), 200);
  const gbraid = cleanParam(params.get('gbraid'), 200);
  const wbraid = cleanParam(params.get('wbraid'), 200);
  const gadSource = cleanParam(params.get('gad_source'), 64);
  const utmSource = cleanParam(params.get('utm_source'), 120);
  const utmMedium = cleanParam(params.get('utm_medium'), 120);
  const utmCampaign = cleanParam(params.get('utm_campaign'), 160);
  const utmTerm = cleanParam(params.get('utm_term'), 160);

  const hasIncomingTracking = Boolean(
    gclid || gbraid || wbraid || gadSource || utmSource || utmMedium || utmCampaign || utmTerm
  );

  const existing = readStoredAttribution();
  if (hasIncomingTracking) {
    const resolvedClickId = gclid || gbraid || wbraid || existing?.gclid;
    const nextStored: StoredAttributionPayload = {
      ...(resolvedClickId ? { gclid: resolvedClickId.slice(0, 200) } : {}),
      ...(gbraid ? { gbraid } : {}),
      ...(wbraid ? { wbraid } : {}),
      ...(gadSource ? { gadSource } : {}),
      ...(utmSource ? { utmSource } : existing?.utmSource ? { utmSource: existing.utmSource } : {}),
      ...(utmMedium ? { utmMedium } : existing?.utmMedium ? { utmMedium: existing.utmMedium } : {}),
      ...(utmCampaign
        ? { utmCampaign }
        : existing?.utmCampaign
          ? { utmCampaign: existing.utmCampaign }
          : {}),
      ...(utmTerm ? { utmTerm } : existing?.utmTerm ? { utmTerm: existing.utmTerm } : {}),
      landingPath: `${window.location.pathname}${window.location.hash}`.slice(0, 200) || '/',
      capturedAt: Date.now(),
    };
    writeStoredAttribution(nextStored);
    return deriveAttribution(nextStored);
  }

  if (existing) {
    return deriveAttribution(existing);
  }

  const initial: StoredAttributionPayload = {
    landingPath: `${window.location.pathname}${window.location.hash}`.slice(0, 200) || '/',
    capturedAt: Date.now(),
  };
  writeStoredAttribution(initial);
  return deriveAttribution(initial);
}

function deriveAttribution(raw: StoredAttributionPayload): LeadAttribution {
  const srcLower = (raw.utmSource || '').toLowerCase();
  const medLower = (raw.utmMedium || '').toLowerCase();

  const isPaidMedium = [
    'cpc',
    'ppc',
    'paid',
    'paid_search',
    'paidsearch',
    'search',
    'ads',
    'adwords',
  ].includes(medLower);

  const isGoogleAds = Boolean(
    raw.gclid ||
      raw.gbraid ||
      raw.wbraid ||
      raw.gadSource ||
      srcLower === 'google_ads' ||
      srcLower === 'googleads' ||
      srcLower === 'adwords' ||
      (srcLower === 'google' && (isPaidMedium || Boolean(raw.utmCampaign)))
  );

  let leadChannel = 'Organic / Direct';
  if (isGoogleAds) {
    leadChannel = 'Google Ads';
  } else if (raw.utmSource) {
    leadChannel = raw.utmMedium
      ? `${raw.utmSource} / ${raw.utmMedium}`.slice(0, 80)
      : raw.utmSource.slice(0, 80);
  } else if (typeof document !== 'undefined' && document.referrer) {
    try {
      const refHost = new URL(document.referrer).hostname;
      if (refHost && !refHost.includes(window.location.hostname)) {
        leadChannel = `Referral (${refHost})`.slice(0, 80);
      }
    } catch {
      // Ignore malformed referrer URL
    }
  }

  return {
    isGoogleAds,
    leadChannel,
    ...(raw.gclid ? { gclid: raw.gclid.slice(0, 200) } : {}),
    ...(raw.utmSource ? { utmSource: raw.utmSource.slice(0, 120) } : {}),
    ...(raw.utmMedium ? { utmMedium: raw.utmMedium.slice(0, 120) } : {}),
    ...(raw.utmCampaign ? { utmCampaign: raw.utmCampaign.slice(0, 160) } : {}),
    ...(raw.utmTerm ? { utmTerm: raw.utmTerm.slice(0, 160) } : {}),
    ...(raw.landingPath ? { landingPath: raw.landingPath.slice(0, 200) } : {}),
    capturedAt: raw.capturedAt,
  };
}

export function getLeadAttribution(): LeadAttribution {
  return captureInitialAttribution();
}

export function buildFirestoreAttributionFields(attribution: LeadAttribution) {
  return {
    leadChannel: attribution.leadChannel.slice(0, 80),
    isGoogleAds: attribution.isGoogleAds,
    keyEventName: KEY_EVENT_NAME,
    ...(attribution.gclid ? { gclid: attribution.gclid.slice(0, 200) } : {}),
    ...(attribution.utmSource ? { utmSource: attribution.utmSource.slice(0, 120) } : {}),
    ...(attribution.utmMedium ? { utmMedium: attribution.utmMedium.slice(0, 120) } : {}),
    ...(attribution.utmCampaign ? { utmCampaign: attribution.utmCampaign.slice(0, 160) } : {}),
    ...(attribution.utmTerm ? { utmTerm: attribution.utmTerm.slice(0, 160) } : {}),
  };
}

export function buildOrderSourceLabel(defaultSource: string, attribution: LeadAttribution): string {
  if (attribution.isGoogleAds) {
    const camp = attribution.utmCampaign ? ` (${attribution.utmCampaign})` : '';
    return `Google Ads${camp}`.slice(0, 64);
  }
  return defaultSource.slice(0, 64);
}

export function buildLeadKeyEventPayload(params: {
  eventId: string;
  formName: LeadFormName;
  leadRef: string;
  jurisdiction?: string;
  estimatedValueAed: number;
  attribution: LeadAttribution;
}) {
  const safeValue = Math.max(0, Math.min(1000000, Math.round(params.estimatedValueAed || 0)));
  return {
    id: params.eventId.slice(0, 128),
    eventName: KEY_EVENT_NAME,
    ga4EventName: GA4_KEY_EVENT_NAME,
    formName: params.formName,
    leadRef: params.leadRef.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128),
    leadChannel: params.attribution.leadChannel.slice(0, 80),
    isGoogleAds: params.attribution.isGoogleAds,
    ...(params.attribution.gclid ? { gclid: params.attribution.gclid.slice(0, 200) } : {}),
    ...(params.attribution.utmSource
      ? { utmSource: params.attribution.utmSource.slice(0, 120) }
      : {}),
    ...(params.attribution.utmMedium
      ? { utmMedium: params.attribution.utmMedium.slice(0, 120) }
      : {}),
    ...(params.attribution.utmCampaign
      ? { utmCampaign: params.attribution.utmCampaign.slice(0, 160) }
      : {}),
    ...(params.attribution.utmTerm ? { utmTerm: params.attribution.utmTerm.slice(0, 160) } : {}),
    ...(params.attribution.landingPath
      ? { landingPath: params.attribution.landingPath.slice(0, 200) }
      : {}),
    ...(params.jurisdiction ? { jurisdiction: params.jurisdiction.slice(0, 80) } : {}),
    estimatedValueAed: safeValue,
    createdAt: serverTimestamp(),
  };
}

export function appendLeadKeyEventToBatch(
  batch: WriteBatch,
  params: {
    formName: LeadFormName;
    leadRef: string;
    jurisdiction?: string;
    estimatedValueAed: number;
    attribution: LeadAttribution;
  }
): string {
  const eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const payload = buildLeadKeyEventPayload({
    eventId,
    ...params,
  });
  batch.set(doc(db, 'leadEvents', eventId), payload);
  return eventId;
}

export async function createStandaloneLeadKeyEvent(params: {
  formName: LeadFormName;
  leadRef: string;
  jurisdiction?: string;
  estimatedValueAed: number;
  attribution: LeadAttribution;
}): Promise<string> {
  const eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const payload = buildLeadKeyEventPayload({
    eventId,
    ...params,
  });
  await setDoc(doc(db, 'leadEvents', eventId), payload);
  return eventId;
}

export interface DataLayerLeadParams {
  formName: LeadFormName;
  formLabel: string;
  leadRef: string;
  jurisdiction?: string;
  packageName?: string;
  valueAed?: number;
  attribution: LeadAttribution;
}

export function pushFormSubmissionToDataLayer(params: DataLayerLeadParams) {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];

  const value = Math.max(0, Math.round(params.valueAed || 0));
  const commonPayload = {
    form_submitted: true,
    form_name: params.formName,
    form_label: params.formLabel,
    lead_id: params.leadRef,
    key_event_name: KEY_EVENT_NAME,
    lead_channel: params.attribution.leadChannel,
    is_google_ads: params.attribution.isGoogleAds,
    traffic_source: params.attribution.isGoogleAds ? 'google_ads' : params.attribution.leadChannel,
    gclid: params.attribution.gclid || '',
    utm_source: params.attribution.utmSource || '',
    utm_medium: params.attribution.utmMedium || '',
    utm_campaign: params.attribution.utmCampaign || '',
    utm_term: params.attribution.utmTerm || '',
    jurisdiction: params.jurisdiction || '',
    package_name: params.packageName || '',
    value,
    currency: 'AED',
    page_path: window.location.pathname,
    submitted_at: new Date().toISOString(),
  };

  // Primary GTM Data Layer Custom Event when user submits any form
  window.dataLayer.push({
    event: KEY_EVENT_NAME,
    ...commonPayload,
  });

  // Also emit standard GA4 Key Event (generate_lead) for Google Ads / GA4 auto-recognition
  window.dataLayer.push({
    event: GA4_KEY_EVENT_NAME,
    ...commonPayload,
  });

  if (typeof window.gtag === 'function') {
    window.gtag('event', GA4_KEY_EVENT_NAME, {
      form_name: params.formName,
      lead_id: params.leadRef,
      lead_channel: params.attribution.leadChannel,
      is_google_ads: params.attribution.isGoogleAds,
      campaign: params.attribution.utmCampaign || undefined,
      value,
      currency: 'AED',
    });
  }
}

export function notifyBackendKeyEvent(params: {
  formName: LeadFormName;
  leadRef: string;
  jurisdiction?: string;
  packageName?: string;
  estimatedValueAed: number;
  attribution: LeadAttribution;
}) {
  fetch('/api/leads/key-event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({
      eventName: KEY_EVENT_NAME,
      ga4EventName: GA4_KEY_EVENT_NAME,
      formName: params.formName,
      leadRef: params.leadRef,
      jurisdiction: params.jurisdiction,
      packageName: params.packageName,
      estimatedValueAed: params.estimatedValueAed,
      leadChannel: params.attribution.leadChannel,
      isGoogleAds: params.attribution.isGoogleAds,
      gclid: params.attribution.gclid,
      utmSource: params.attribution.utmSource,
      utmMedium: params.attribution.utmMedium,
      utmCampaign: params.attribution.utmCampaign,
      utmTerm: params.attribution.utmTerm,
      landingPath: params.attribution.landingPath,
    }),
  }).catch(() => undefined);
}

const THANK_YOU_STORAGE_KEY = 'vz_last_thank_you_v1';

export function saveLastThankYouSubmission(payload: ThankYouSubmissionData) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(THANK_YOU_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

export function loadLastThankYouSubmission(): ThankYouSubmissionData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(THANK_YOU_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ThankYouSubmissionData;
    if (parsed && typeof parsed.leadRef === 'string' && typeof parsed.fullName === 'string') {
      return parsed;
    }
  } catch {
    // Ignore malformed JSON
  }
  return null;
}

export function pushThankYouPageViewToDataLayer(params: {
  formName: LeadFormName;
  leadRef: string;
  valueAed: number;
  attribution: LeadAttribution;
}) {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  const value = Math.max(0, Math.round(params.valueAed || 0));

  window.dataLayer.push({
    event: 'thank_you_page_view',
    page_path: '/thank-you',
    page_title: 'Thank You — Lead Confirmed | venturezoneuae.com',
    form_name: params.formName,
    lead_id: params.leadRef,
    lead_channel: params.attribution.leadChannel,
    is_google_ads: params.attribution.isGoogleAds,
    gclid: params.attribution.gclid || '',
    utm_source: params.attribution.utmSource || '',
    utm_medium: params.attribution.utmMedium || '',
    utm_campaign: params.attribution.utmCampaign || '',
    value,
    currency: 'AED',
  });
}

