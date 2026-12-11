import type { ContactJurisdiction, JurisdictionType } from '../types/domain';

export const DEFAULT_CUSTOM_CRM_WEBHOOK_URL =
  'https://leadscrm-one.vercel.app/api/webhooks/leads';

export interface CustomCrmLeadInput {
  formName?: string;
  leadRef?: string;
  trackingCode?: string;
  fullName: string;
  email?: string;
  countryCode?: string;
  whatsappNumber?: string;
  jurisdiction?: string;
  authority?: string;
  businessActivity?: string;
  serviceInterest?: string;
  visaCount?: number;
  packageName?: string;
  estimatedTotalAed?: number;
  message?: string;
  source?: string;
  leadChannel?: string;
  isGoogleAds?: boolean;
  gclid?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  landingUrl?: string;
  referrer?: string;
  fallbackOrigin?: string;
}

export interface CustomCrmWebhookPayload {
  trackingCode?: string;
  leadRef?: string;
  formName: string;
  companyName: string;
  contactName: string;
  fullName: string;
  email: string;
  phone: string;
  countryCode: string;
  whatsappNumber: string;
  jurisdiction: string;
  authority: string;
  businessActivity: string;
  visaCount: number;
  packageName: string;
  serviceType: string;
  dealValueAed: number;
  estimatedTotalAed: number;
  notes: string;
  source: string;
  sourceType: 'google_ads' | 'organic';
  leadChannel: string;
  isGoogleAds: boolean;
  gclid: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_term: string;
  landingUrl: string;
  referrer: string;
}

export interface ContactProposalSummary {
  orderJurisdiction: JurisdictionType;
  authority: string;
  packageId: string;
  packageName: string;
  visaCount: number;
  estimatedTotalAed: number;
  businessActivity: string;
}

export function deriveContactProposalSummary(params: {
  serviceInterest: string;
  jurisdiction: ContactJurisdiction;
  message?: string;
  cmsPrices: {
    zeroVisaPriceAed: number;
    oneVisaPriceAed: number;
    mainlandPriceAed: number;
  };
}): ContactProposalSummary {
  const interest = (params.serviceInterest || '').trim();
  const isMainlandService = /mainland|det|10,999/i.test(interest);
  const isOneVisaService = /1-visa|10,500/i.test(interest);
  const isZeroVisaService = /0-visa|5,999/i.test(interest);

  const orderJurisdiction: JurisdictionType =
    params.jurisdiction === 'Dubai Mainland (DET)' || isMainlandService
      ? 'Mainland'
      : 'Free Zone';

  const authority =
    orderJurisdiction === 'Mainland'
      ? 'Dubai Economy & Tourism (DET)'
      : 'All UAE Free Zone Authorities';

  let packageId = 'custom-inquiry';
  let packageName = interest.slice(0, 100) || 'UAE Company Formation';
  let visaCount = 1;
  let estimatedTotalAed = params.cmsPrices.oneVisaPriceAed;

  if (isMainlandService || params.jurisdiction === 'Dubai Mainland (DET)') {
    packageId = 'mainland-llc';
    packageName = 'Mainland LLC';
    visaCount = 1;
    estimatedTotalAed = params.cmsPrices.mainlandPriceAed;
  } else if (isOneVisaService) {
    packageId = 'one-visa';
    packageName = '1-Visa All-Inclusive';
    visaCount = 1;
    estimatedTotalAed = params.cmsPrices.oneVisaPriceAed;
  } else if (isZeroVisaService) {
    packageId = 'zero-visa';
    packageName = '0-Visa Free Zone';
    visaCount = 0;
    estimatedTotalAed = params.cmsPrices.zeroVisaPriceAed;
  }

  const trimmedMsg = (params.message || '').trim();
  const businessActivity = (
    trimmedMsg.length >= 2 ? trimmedMsg : interest || 'UAE Business Setup Inquiry'
  ).slice(0, 120);

  return {
    orderJurisdiction,
    authority,
    packageId,
    packageName,
    visaCount,
    estimatedTotalAed,
    businessActivity,
  };
}

export function buildCustomCrmPayload(input: CustomCrmLeadInput): CustomCrmWebhookPayload {
  const fullName = String(input.fullName || '').trim().slice(0, 120);
  const email = String(input.email || '').trim().slice(0, 200);
  const countryCode = String(input.countryCode || '+971').trim().slice(0, 8);
  const whatsappNumber = String(input.whatsappNumber || '').trim().slice(0, 32);
  const phone = `${countryCode}${whatsappNumber}`.replace(/\s+/g, '');
  const jurisdiction = String(input.jurisdiction || 'All UAE Free Zones').trim().slice(0, 80);
  const authority = String(
    input.authority ||
      (jurisdiction.toLowerCase().includes('mainland')
        ? 'Dubai Economy & Tourism (DET)'
        : 'All UAE Free Zone Authorities')
  )
    .trim()
    .slice(0, 100);
  const businessActivity = String(input.businessActivity || '').trim().slice(0, 120);
  const packageName = String(
    input.packageName || input.serviceInterest || 'UAE Company Formation'
  )
    .trim()
    .slice(0, 120);
  const serviceType = String(
    input.serviceInterest || input.packageName || 'UAE Company Formation'
  )
    .trim()
    .slice(0, 120);
  const visaCount =
    typeof input.visaCount === 'number' && Number.isFinite(input.visaCount)
      ? Math.max(0, Math.min(50, Math.round(input.visaCount)))
      : 0;
  const dealValueAed =
    typeof input.estimatedTotalAed === 'number' && Number.isFinite(input.estimatedTotalAed)
      ? Math.max(0, Math.min(1000000, Math.round(input.estimatedTotalAed)))
      : 0;

  const isGoogleAds = Boolean(input.isGoogleAds || input.gclid);
  const formName = String(input.formName || 'website_form').trim().slice(0, 40);
  const leadChannel = String(
    input.leadChannel || (isGoogleAds ? 'Google Ads' : 'Organic / Direct')
  )
    .trim()
    .slice(0, 80);
  const trackingCode = input.trackingCode?.trim()
    ? input.trackingCode.trim().slice(0, 64)
    : undefined;
  const leadRef = (input.leadRef || trackingCode || '').trim().slice(0, 64) || undefined;

  const companyName =
    businessActivity && !/consultation|inquiry/i.test(businessActivity)
      ? businessActivity
      : fullName;

  const noteParts = [
    `Form: ${formName}`,
    ...(leadRef ? [`Ref: ${leadRef}`] : []),
    `Jurisdiction: ${jurisdiction} (${authority})`,
    ...(businessActivity ? [`Activity: ${businessActivity}`] : []),
    `Visas: ${visaCount}`,
    ...(dealValueAed > 0 ? [`Est. Value: AED ${dealValueAed.toLocaleString()}`] : []),
    ...(input.message?.trim() ? [`Notes: ${input.message.trim().slice(0, 800)}`] : []),
  ];

  const landingUrl = String(
    input.landingUrl || input.fallbackOrigin || 'https://venturezoneuae.com/'
  )
    .trim()
    .slice(0, 500);
  const referrer = String(input.referrer || 'Direct').trim().slice(0, 500);

  return {
    ...(trackingCode ? { trackingCode } : {}),
    ...(leadRef ? { leadRef } : {}),
    formName,
    companyName,
    contactName: fullName,
    fullName,
    email,
    phone,
    countryCode,
    whatsappNumber,
    jurisdiction,
    authority,
    businessActivity,
    visaCount,
    packageName,
    serviceType,
    dealValueAed,
    estimatedTotalAed: dealValueAed,
    notes: noteParts.join(' · '),
    source: String(input.source || formName).trim().slice(0, 80),
    sourceType: isGoogleAds ? 'google_ads' : 'organic',
    leadChannel,
    isGoogleAds,
    gclid: String(input.gclid || '').trim().slice(0, 200),
    utm_source: String(input.utmSource || (isGoogleAds ? 'google' : '')).trim().slice(0, 120),
    utm_medium: String(input.utmMedium || (isGoogleAds ? 'cpc' : '')).trim().slice(0, 120),
    utm_campaign: String(input.utmCampaign || '').trim().slice(0, 160),
    utm_term: String(input.utmTerm || '').trim().slice(0, 160),
    landingUrl,
    referrer,
  };
}

export function buildCrmDedupeKey(input: {
  trackingCode?: string;
  leadRef?: string;
  email?: string;
  whatsappNumber?: string;
}): string {
  const ref = (input.trackingCode || input.leadRef || '').trim().toLowerCase();
  if (ref) return `ref:${ref}`;
  const email = (input.email || '').trim().toLowerCase();
  const phone = (input.whatsappNumber || '').replace(/[^\d]/g, '');
  if (!email && !phone) return '';
  return `contact:${email}|${phone}`;
}

export function createLeadDeduper(ttlMs = 30_000) {
  const seen = new Map<string, number>();

  return {
    shouldSkipAndMark(
      input: {
        trackingCode?: string;
        leadRef?: string;
        email?: string;
        whatsappNumber?: string;
      },
      now = Date.now()
    ): boolean {
      for (const [k, ts] of seen.entries()) {
        if (now - ts >= ttlMs) {
          seen.delete(k);
        }
      }
      const key = buildCrmDedupeKey(input);
      if (!key) return false;
      const prev = seen.get(key);
      if (typeof prev === 'number' && now - prev < ttlMs) {
        return true;
      }
      seen.set(key, now);
      return false;
    },
  };
}