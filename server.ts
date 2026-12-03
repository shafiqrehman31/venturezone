import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

app.use(express.json({ limit: '256kb' }));

interface PipedriveSyncPayload {
  trackingCode: string;
  fullName: string;
  countryCode: string;
  whatsappNumber: string;
  email?: string;
  jurisdiction: string;
  authority: string;
  businessActivity: string;
  visaCount: number;
  packageName: string;
  estimatedTotalAed: number;
  source?: string;
  leadChannel?: string;
  isGoogleAds?: boolean;
  gclid?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  keyEventName?: string;
}

interface LeadKeyEventLogItem {
  keyEventId: string;
  eventName: string;
  ga4EventName: string;
  formName: string;
  leadRef: string;
  leadChannel: string;
  isGoogleAds: boolean;
  gclid?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  jurisdiction?: string;
  estimatedValueAed: number;
  recordedAt: string;
}

const recentLeadKeyEvents: LeadKeyEventLogItem[] = [];

function recordServerKeyEvent(input: Omit<LeadKeyEventLogItem, 'keyEventId' | 'recordedAt'>) {
  const entry: LeadKeyEventLogItem = {
    keyEventId: `srv_evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    recordedAt: new Date().toISOString(),
    ...input,
  };
  recentLeadKeyEvents.unshift(entry);
  if (recentLeadKeyEvents.length > 200) {
    recentLeadKeyEvents.length = 200;
  }
  console.info(
    JSON.stringify({
      type: 'BACKEND_KEY_EVENT',
      keyEventId: entry.keyEventId,
      eventName: entry.eventName,
      formName: entry.formName,
      leadRef: entry.leadRef,
      leadChannel: entry.leadChannel,
      isGoogleAds: entry.isGoogleAds,
      gclid: entry.gclid || null,
      utmCampaign: entry.utmCampaign || null,
      estimatedValueAed: entry.estimatedValueAed,
      recordedAt: entry.recordedAt,
    })
  );
  return entry;
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.post('/api/leads/key-event', (req, res) => {
  const body = req.body as Record<string, unknown>;
  const formName = typeof body?.formName === 'string' ? body.formName.slice(0, 40) : '';
  const leadRef = typeof body?.leadRef === 'string' ? body.leadRef.slice(0, 128) : '';

  if (
    !['cost_calculator', 'contact_proposal', 'consultation_desk', 'zoya_callback'].includes(
      formName
    ) ||
    leadRef.length < 2
  ) {
    res.status(400).json({ error: 'Invalid lead key event payload.' });
    return;
  }

  const isGoogleAds = Boolean(body?.isGoogleAds);
  const leadChannel =
    typeof body?.leadChannel === 'string' && body.leadChannel.trim()
      ? body.leadChannel.trim().slice(0, 80)
      : isGoogleAds
        ? 'Google Ads'
        : 'Organic / Direct';

  const recorded = recordServerKeyEvent({
    eventName: 'lead_form_submitted',
    ga4EventName: 'generate_lead',
    formName,
    leadRef,
    leadChannel,
    isGoogleAds,
    gclid: typeof body?.gclid === 'string' ? body.gclid.slice(0, 200) : undefined,
    utmSource: typeof body?.utmSource === 'string' ? body.utmSource.slice(0, 120) : undefined,
    utmMedium: typeof body?.utmMedium === 'string' ? body.utmMedium.slice(0, 120) : undefined,
    utmCampaign: typeof body?.utmCampaign === 'string' ? body.utmCampaign.slice(0, 160) : undefined,
    utmTerm: typeof body?.utmTerm === 'string' ? body.utmTerm.slice(0, 160) : undefined,
    jurisdiction:
      typeof body?.jurisdiction === 'string' ? body.jurisdiction.slice(0, 80) : undefined,
    estimatedValueAed: Math.max(0, Math.min(1000000, Number(body?.estimatedValueAed || 0))),
  });

  res.status(201).json({
    recorded: true,
    keyEventId: recorded.keyEventId,
    eventName: recorded.eventName,
    ga4EventName: recorded.ga4EventName,
    leadChannel: recorded.leadChannel,
    isGoogleAds: recorded.isGoogleAds,
  });
});

app.get(['/company-profile.pdf', '/booklet.pdf', '/api/booklet.pdf'], (req, res) => {
  const candidates = [
    path.join(__dirname, 'public', 'booklet.pdf'),
    path.join(__dirname, 'dist', 'booklet.pdf'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    res.status(404).json({ error: 'Company Profile PDF not found.' });
    return;
  }

  const pdfBuffer = fs.readFileSync(filePath);
  const disposition = req.query.view === '1' ? 'inline' : 'attachment';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `${disposition}; filename="venturezoneuae-company-profile.pdf"`
  );
  res.setHeader('Content-Length', String(pdfBuffer.length));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).end(pdfBuffer);
});

app.get('/api/pipedrive/status', (_req, res) => {
  const token = process.env.PIPEDRIVE_API_TOKEN?.trim();
  const domain = process.env.PIPEDRIVE_COMPANY_DOMAIN?.trim() || 'api';
  res.json({
    configured: Boolean(token && token.length > 5),
    domain,
    endpoint: `https://${domain}.pipedrive.com/api/v1`,
  });
});

app.post('/api/pipedrive/sync', async (req, res) => {
  const payload = req.body as Partial<PipedriveSyncPayload>;

  if (
    !payload ||
    typeof payload.trackingCode !== 'string' ||
    typeof payload.fullName !== 'string' ||
    typeof payload.whatsappNumber !== 'string'
  ) {
    res.status(400).json({
      syncStatus: 'failed',
      error: 'Missing required lead fields for Pipedrive CRM sync.',
    });
    return;
  }

  const token = process.env.PIPEDRIVE_API_TOKEN?.trim();
  const domain = process.env.PIPEDRIVE_COMPANY_DOMAIN?.trim() || 'api';

  if (!token) {
    res.json({
      syncStatus: 'pending_config',
      message: 'PIPEDRIVE_API_TOKEN is not configured in server secrets; lead staged for sync.',
    });
    return;
  }

  const baseUrl = `https://${domain}.pipedrive.com/api/v1`;
  const fullPhone = `${payload.countryCode || '+971'}${payload.whatsappNumber}`.replace(/\s+/g, '');

  try {
    const personRes = await fetch(`${baseUrl}/persons?api_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: payload.fullName,
        phone: [{ value: fullPhone, primary: true, label: 'whatsapp' }],
        ...(payload.email ? { email: [{ value: payload.email, primary: true, label: 'work' }] } : {}),
      }),
    });

    const personJson = (await personRes.json()) as {
      success?: boolean;
      data?: { id?: number };
      error?: string;
    };

    if (!personRes.ok || !personJson.success || !personJson.data?.id) {
      throw new Error(personJson.error || `Pipedrive Person API returned ${personRes.status}`);
    }

    const personId = String(personJson.data.id);

    const dealTitleTag = payload.isGoogleAds ? '[Google Ads] ' : '';
    const dealRes = await fetch(`${baseUrl}/deals?api_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: `${dealTitleTag}[${payload.trackingCode}] ${payload.fullName} — ${payload.packageName || 'UAE Setup'}`,
        person_id: personJson.data.id,
        value: Number(payload.estimatedTotalAed || 0),
        currency: 'AED',
      }),
    });

    const dealJson = (await dealRes.json()) as {
      success?: boolean;
      data?: { id?: number };
      error?: string;
    };

    if (!dealRes.ok || !dealJson.success || !dealJson.data?.id) {
      throw new Error(dealJson.error || `Pipedrive Deal API returned ${dealRes.status}`);
    }

    const dealId = String(dealJson.data.id);

    const attributionLines = [
      `Key Event: ${escapeHtml(String(payload.keyEventName || 'lead_form_submitted'))}`,
      `Lead Channel: ${escapeHtml(String(payload.leadChannel || (payload.isGoogleAds ? 'Google Ads' : 'Organic / Direct')))}`,
      ...(payload.gclid ? [`Google Click ID (gclid): ${escapeHtml(String(payload.gclid).slice(0, 200))}`] : []),
      ...(payload.utmCampaign ? [`UTM Campaign: ${escapeHtml(String(payload.utmCampaign).slice(0, 160))}`] : []),
      ...(payload.utmSource || payload.utmMedium
        ? [
            `UTM Source/Medium: ${escapeHtml(String(payload.utmSource || '-').slice(0, 120))} / ${escapeHtml(String(payload.utmMedium || '-').slice(0, 120))}`,
          ]
        : []),
      ...(payload.utmTerm ? [`Search Keyword (utm_term): ${escapeHtml(String(payload.utmTerm).slice(0, 160))}`] : []),
    ];

    await fetch(`${baseUrl}/notes?api_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deal_id: dealJson.data.id,
        person_id: personJson.data.id,
        content: [
          `<b>venturezoneuae.com Quote Summary</b>`,
          `Reference: ${escapeHtml(payload.trackingCode)}`,
          `Jurisdiction: ${escapeHtml(payload.jurisdiction || 'Free Zone')} (${escapeHtml(payload.authority || 'All UAE Free Zone Authorities')})`,
          `Activity: ${escapeHtml(payload.businessActivity || 'Consultancy')}`,
          `Visas: ${payload.visaCount ?? 0}`,
          `Estimated Total: AED ${Number(payload.estimatedTotalAed || 0).toLocaleString()}`,
          `Traffic Source: ${escapeHtml(payload.source || 'Google Ads Landing')}`,
          `<br/><b>Acquisition &amp; Key Event Attribution</b>`,
          ...attributionLines,
        ].join('<br/>'),
      }),
    }).catch(() => undefined);

    res.json({
      syncStatus: 'synced',
      pipedrivePersonId: personId,
      pipedriveDealId: dealId,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Pipedrive API error';
    res.status(502).json({
      syncStatus: 'failed',
      error: message.slice(0, 280),
    });
  }
});

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

function buildServerGoogleBotFallback(
  userQuestion: string,
  opts: {
    brandName: string;
    zeroPrice: string;
    onePrice: string;
    mainlandPrice: string;
  }
): string {
  const q = userQuestion.toLowerCase();

  if (
    q.includes('bank') ||
    q.includes('wio') ||
    q.includes('mashreq') ||
    q.includes('rakbank') ||
    q.includes('enbd') ||
    q.includes('account')
  ) {
    return [
      `Corporate Banking with ${opts.brandName}:`,
      `We coordinate KYC pre-vetting and onboarding with Wio Business (typically 3-5 working days), Mashreq NeoBiz, RAKBANK, and Emirates NBD.`,
      `Final account approval always rests with each bank's independent compliance/KYC team, so we prepare your activity profile, UBO docs, and source-of-funds file before submission.`,
      `Tap "Request Advisor Callback" above if you'd like an advisor to pre-check your passport & business activity for banking readiness.`,
    ].join('\n\n');
  }

  if (
    q.includes('mainland') ||
    q.includes('det') ||
    q.includes('free zone') ||
    q.includes('freezone') ||
    q.includes('vs') ||
    q.includes('compare')
  ) {
    return [
      `UAE Jurisdiction Comparison:`,
      `- UAE Free Zone (AED ${opts.zeroPrice} 0-Visa / AED ${opts.onePrice} 1-Visa): Ideal for remote founders, e-commerce, software, and international consulting with 100% remote setup in 48 hours.`,
      `- Dubai Mainland DET (AED ${opts.mainlandPrice} with 1 Visa): Best if you want to invoice UAE mainland clients directly, open a Dubai retail/office space, or bid on government contracts.`,
      `We cover all UAE Free Zone authorities (RAKEZ, SHAMS, Ajman, Meydan, IFZA, DMCC & more) plus DET Mainland. Tap "Request Advisor Callback" for a tailored match.`,
    ].join('\n\n');
  }

  if (
    q.includes('48') ||
    q.includes('fast') ||
    q.includes('time') ||
    q.includes('long') ||
    q.includes('process') ||
    q.includes('remote') ||
    q.includes('visit')
  ) {
    return [
      `Your UAE Free Zone e-license can be issued 100% remotely within 48 hours after passport verification and name approval.`,
      `If you choose a 1-Visa package (AED ${opts.onePrice}), you only need to visit Dubai once for a 3-day biometrics and VIP medical appointment for your Emirates ID.`,
      `Download our step-by-step guide at /company-profile.pdf or tap "Request Advisor Callback" above to lock your quote.`,
    ].join('\n\n');
  }

  if (
    q.includes('office') ||
    q.includes('desk') ||
    q.includes('workspace') ||
    q.includes('permit') ||
    q.includes('almas') ||
    q.includes('silver')
  ) {
    return [
      `Workspace, Office & Permit Lowest Rates:`,
      `- Flexi Desks AED 5,000/yr | Co-Working AED 8,500/yr | Serviced Desks AED 12,000/yr | Serviced Offices AED 18,000/yr.`,
      `- Premium Towers: J&G Fitted AED 19,000/yr | Silver Tower AED 28,000/yr | Detached AED 28,000/yr | Almas Tower AED 45,000/yr.`,
      `- Permits & Visas: Office Sharing AED 950 | Dual Licence AED 2,500 | 1-Yr Visa AED 950 | 2-Yr Standard Visa AED 1,450.`,
    ].join('\n\n');
  }

  if (
    q.includes('price') ||
    q.includes('cost') ||
    q.includes('aed') ||
    q.includes('visa') ||
    q.includes('package') ||
    q.includes('5999') ||
    q.includes('10500') ||
    q.includes('10999')
  ) {
    return [
      `Transparent ${opts.brandName} packages (Authority/Gov fees separated from Service fees):`,
      `- 0-Visa Free Zone License: AED ${opts.zeroPrice} (Gov AED 5,200 + Service AED 799)`,
      `- 1-Visa Free Zone All-Inclusive: AED ${opts.onePrice} (Gov AED 8,750 + Service AED 1,750 — includes Visa, EID, Medical & Bank KYC prep)`,
      `- Dubai Mainland DET Setup: AED ${opts.mainlandPrice} (Gov AED 9,199 + Service AED 1,800 — includes 1 Visa & full UAE market access)`,
      `Tap "Request Advisor Callback" above to lock your custom quote in 15 seconds.`,
    ].join('\n\n');
  }

  return [
    `Hi! I'm Zoya, your ${opts.brandName} UAE Business Setup Specialist. Here are our transparent starting packages across all UAE Free Zones & Dubai Mainland:`,
    `- 0-Visa Free Zone License: AED ${opts.zeroPrice} (48h remote setup)`,
    `- 1-Visa Free Zone Package: AED ${opts.onePrice} (includes 2-year Investor Visa & Emirates ID)`,
    `- Dubai Mainland DET Package: AED ${opts.mainlandPrice} (full UAE market access + 1 Visa)`,
    `Ask me about Free Zone vs. Mainland, corporate banking, documents, or tap "Request Advisor Callback" above for a custom advisor quote.`,
  ].join('\n\n');
}

app.post(['/api/google-bot', '/api/whatsapp-bot'], async (req, res) => {
  const body = req.body as {
    messages?: ChatTurn[];
    context?: {
      siteName?: string;
      zeroVisaPriceAed?: number;
      oneVisaPriceAed?: number;
      mainlandPriceAed?: number;
      phoneDisplay?: string;
    };
  };

  const messages = Array.isArray(body?.messages) ? body.messages : [];
  if (messages.length === 0) {
    res.status(400).json({ error: 'At least one message is required.' });
    return;
  }

  const rawSite = body.context?.siteName?.trim();
  const brandName = !rawSite || rawSite === 'Meridian Setup' ? 'venturezoneuae.com' : rawSite;
  const zeroPrice = Number(body.context?.zeroVisaPriceAed || 5999).toLocaleString();
  const onePrice = Number(body.context?.oneVisaPriceAed || 10500).toLocaleString();
  const mainlandPrice = Number(body.context?.mainlandPriceAed || 10999).toLocaleString();
  const lastUserQuestion =
    [...messages].reverse().find((m) => m.role === 'user')?.text || '';

  if (!process.env.GEMINI_API_KEY) {
    res.json({
      reply: buildServerGoogleBotFallback(lastUserQuestion, {
        brandName,
        zeroPrice,
        onePrice,
        mainlandPrice,
      }),
      fallback: true,
    });
    return;
  }

  const systemInstruction = [
    `You are Zoya, the official Venture Zone UAE Business Setup Specialist & AI Advisor for ${brandName}, a UAE Free Zone & Dubai Mainland company formation consultancy.`,
    `Tone: crisp, warm, trustworthy, executive advisory replies (concise 2-4 short sentences or 3 tight bullet points max; never write long essays).`,
    `Formatting: Write plain text only. Do NOT use markdown asterisks (**), hashtags (#), or code blocks.`,
    `Never mention a physical street address or landline phone number—support is online, callback request & email (info@venturezoneuae.com) only.`,
    `Never promise or guarantee UAE corporate bank account approval—clarify that final approval rests with each bank's compliance/KYC team, while Venture Zone provides document pre-vetting and onboarding coordination.`,
    `We cover ALL UAE Free Zone authorities (RAKEZ, SHAMS, Ajman, Meydan, IFZA, DMCC & more) plus Dubai Mainland (DET) with transparent Authority/Gov Fees separated from Venture Zone Service Fees:`,
    `- 0-Visa Free Zone License: AED ${zeroPrice} (Authority/Gov ~AED 5,200 + Venture Zone Service AED 799; Year 2 renewal ~AED 5,200-6,200).`,
    `- 1-Visa All-Inclusive Free Zone Package: AED ${onePrice} (Authority/Gov ~AED 8,750 + Service AED 1,750; includes 2-year UAE investor visa, Emirates ID, VIP medical, Establishment Card, and Wio/Mashreq bank KYC pre-vetting).`,
    `- Dubai Mainland Instant Setup (DET): AED ${mainlandPrice} (Authority/Gov ~AED 9,199 + Service AED 1,800; trade anywhere across UAE local market & government tenders, 100% ownership, 1 investor visa included).`,
    `Workspace, Office, Permit & Visa lowest rates:`,
    `- Workspaces: Flexi Desks AED 5,000/yr, Co-Working Desks AED 8,500/yr, Serviced Desks AED 12,000/yr, Serviced Offices AED 18,000/yr.`,
    `- Premium Offices: Almas Tower AED 45,000/yr, Silver Tower AED 28,000/yr, Detached AED 28,000/yr, J&G Premium/Fitted AED 19,000/yr.`,
    `- Permits & Visas: Office Sharing Permit AED 950, Dual Licence Permit AED 2,500, 1-Yr Visa AED 950, 2-Yr Standard Visa AED 1,450 (bulk tiers AED 650 - AED 990).`,
    `Key Facts:`,
    `- Incorporation is 100% remote in 48 hours for E-License; visa holders only visit Dubai once for a 3-day biometrics & medical trip.`,
    `- 0% personal income tax; 0% corporate tax on qualifying Free Zone income or Mainland profits under AED 375,000.`,
    `- Corporate banking support (Wio Business 3-5 days, Mashreq NeoBiz, RAKBANK) for global founders including Pakistan, India, UK, GCC, US, Europe.`,
    `- Founders can download our Company Profile at /company-profile.pdf or submit the Contact Us page to receive a tailored proposal by email.`,
    `When a founder asks for pricing or next steps, summarize clearly in AED and encourage them to tap "Request Advisor Callback" inside the chat or use the Cost Calculator on the page.`,
  ].join('\n');

  const trimmedHistory = messages.slice(-12);
  const contents = trimmedHistory.map((m) => ({
    role: m.role === 'model' ? 'model' : 'user',
    parts: [{ text: String(m.text || '').slice(0, 1200) }],
  }));

  const attempts: Array<{ model: string; useThinking: boolean }> = [
    { model: 'gemini-4-hydrogen', useThinking: true },
    { model: 'gemini-3.1-flash-lite', useThinking: false },
  ];

  let lastErrMsg = '';
  for (const attempt of attempts) {
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          systemInstruction,
          ...(attempt.useThinking
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });

      const reply = response.text?.trim();
      if (reply) {
        res.json({ reply });
        return;
      }
      lastErrMsg = 'Empty response received from assistant.';
    } catch (err) {
      lastErrMsg = err instanceof Error ? err.message : 'Unable to generate reply right now.';
      console.warn(`[google-bot] ${attempt.model} failed:`, lastErrMsg.slice(0, 180));
    }
  }

  // Graceful fallback when upstream models experience transient high demand (503/429)
  res.json({
    reply: buildServerGoogleBotFallback(lastUserQuestion, {
      brandName,
      zeroPrice,
      onePrice,
      mainlandPrice,
    }),
    fallback: true,
  });
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHeaderLineBreaks(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function resolvePublicAssetBuffer(relativePath: string): Buffer | null {
  const safeRel = relativePath.replace(/^\/+/, '');
  const candidates = [
    path.join(__dirname, 'public', safeRel),
    path.join(__dirname, 'dist', safeRel),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  return filePath ? fs.readFileSync(filePath) : null;
}

function resolveCompanyProfilePdfBuffer(): Buffer | null {
  return resolvePublicAssetBuffer('booklet.pdf');
}

const PNG_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function pngCrc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = PNG_CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(pngCrc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function trimTransparentPngPadding(src: Buffer, padPx = 16): Buffer {
  try {
    if (
      src.length < 32 ||
      src[0] !== 137 ||
      src[1] !== 80 ||
      src[2] !== 78 ||
      src[3] !== 71
    ) {
      return src;
    }
    let pos = 8;
    const idat: Buffer[] = [];
    let w = 0;
    let h = 0;
    let bitDepth = 0;
    let colorType = 0;
    while (pos + 12 <= src.length) {
      const len = src.readUInt32BE(pos);
      const type = src.toString('ascii', pos + 4, pos + 8);
      const data = src.subarray(pos + 8, pos + 8 + len);
      if (type === 'IHDR' && data.length >= 13) {
        w = data.readUInt32BE(0);
        h = data.readUInt32BE(4);
        bitDepth = data[8];
        colorType = data[9];
      } else if (type === 'IDAT') {
        idat.push(data);
      }
      pos += 12 + len;
    }
    if (bitDepth !== 8 || colorType !== 6 || w <= 0 || h <= 0 || idat.length === 0) {
      return src;
    }
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const bpp = 4;
    const stride = w * bpp + 1;
    if (raw.length < h * stride) return src;
    const pixels = Buffer.alloc(w * h * bpp);

    const paeth = (a: number, b: number, c: number) => {
      const p = a + b - c;
      const pa = Math.abs(p - a);
      const pb = Math.abs(p - b);
      const pc = Math.abs(p - c);
      if (pa <= pb && pa <= pc) return a;
      if (pb <= pc) return b;
      return c;
    };

    for (let y = 0; y < h; y++) {
      const filter = raw[y * stride];
      const rowIn = y * stride + 1;
      const rowOut = y * w * bpp;
      for (let x = 0; x < w * bpp; x++) {
        const val = raw[rowIn + x];
        const a = x >= bpp ? pixels[rowOut + x - bpp] : 0;
        const b = y > 0 ? pixels[rowOut - w * bpp + x] : 0;
        const c = y > 0 && x >= bpp ? pixels[rowOut - w * bpp + x - bpp] : 0;
        let out = val;
        if (filter === 1) out = (val + a) & 0xff;
        else if (filter === 2) out = (val + b) & 0xff;
        else if (filter === 3) out = (val + ((a + b) >> 1)) & 0xff;
        else if (filter === 4) out = (val + paeth(a, b, c)) & 0xff;
        pixels[rowOut + x] = out;
      }
    }

    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (pixels[(y * w + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return src;

    const cx0 = Math.max(0, minX - padPx);
    const cy0 = Math.max(0, minY - padPx);
    const cx1 = Math.min(w - 1, maxX + padPx);
    const cy1 = Math.min(h - 1, maxY + padPx);
    const cw = cx1 - cx0 + 1;
    const ch = cy1 - cy0 + 1;
    if (cw >= w - 8 && ch >= h - 8) return src;

    const outRaw = Buffer.alloc(ch * (cw * bpp + 1));
    for (let y = 0; y < ch; y++) {
      const outRow = y * (cw * bpp + 1);
      outRaw[outRow] = 0;
      const srcStart = ((cy0 + y) * w + cx0) * bpp;
      pixels.copy(outRaw, outRow + 1, srcStart, srcStart + cw * bpp);
    }

    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(cw, 0);
    ihdr.writeUInt32BE(ch, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    return Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      makePngChunk('IHDR', ihdr),
      makePngChunk('IDAT', zlib.deflateSync(outRaw, { level: 9 })),
      makePngChunk('IEND', Buffer.alloc(0)),
    ]);
  } catch {
    return src;
  }
}

let cachedMainHeaderLogoBuffer: Buffer | null | undefined;
let cachedFooterIconBuffer: Buffer | null | undefined;

function resolveEmailLogoAssets() {
  if (cachedMainHeaderLogoBuffer === undefined) {
    const rawMainLogo = resolvePublicAssetBuffer('assets/aistudio/Venture-Zone-Logo_0a72a1ee.png');
    cachedMainHeaderLogoBuffer = rawMainLogo ? trimTransparentPngPadding(rawMainLogo, 16) : null;
  }
  if (cachedFooterIconBuffer === undefined) {
    cachedFooterIconBuffer = resolvePublicAssetBuffer('assets/aistudio/Logo-icon_e4a5711a.png');
  }
  return {
    headerLogoBuffer: cachedMainHeaderLogoBuffer,
    footerIconBuffer: cachedFooterIconBuffer,
  };
}

interface ConfirmationBreakdownInput {
  packageName?: string;
  authority?: string;
  licenseFeeAed?: number;
  establishmentCardAed?: number;
  visaAllocationAed?: number;
  emiratesIdMedicalAed?: number;
  bankSupportFeeAed?: number;
  totalAed?: number;
  totalUsd?: number;
}

interface ProposalEmailInput {
  formName?: string;
  leadRef?: string;
  fullName: string;
  email: string;
  countryCode: string;
  whatsappNumber: string;
  jurisdiction: string;
  authority?: string;
  businessActivity?: string;
  serviceInterest?: string;
  visaCount?: number;
  packageName?: string;
  estimatedTotalAed?: number;
  breakdown?: ConfirmationBreakdownInput;
  zeroVisaPriceAed?: number;
  oneVisaPriceAed?: number;
  mainlandPriceAed?: number;
  message?: string;
}

function buildConfirmationEmailTemplate(input: ProposalEmailInput) {
  const safeName = stripHeaderLineBreaks(input.fullName).slice(0, 120);
  const safeEmail = stripHeaderLineBreaks(input.email).slice(0, 200);
  const safePhone = stripHeaderLineBreaks(`${input.countryCode || '+971'} ${input.whatsappNumber || ''}`).slice(0, 40);
  const safeJurisdiction = stripHeaderLineBreaks(input.jurisdiction || 'All UAE Free Zones').slice(0, 80);
  const safeAuthority = stripHeaderLineBreaks(
    input.authority || (safeJurisdiction.includes('Mainland') ? 'Dubai Economy & Tourism (DET)' : 'All UAE Free Zone Authorities')
  ).slice(0, 100);
  const safeActivity = stripHeaderLineBreaks(input.businessActivity || '').slice(0, 120);
  const safeService = stripHeaderLineBreaks(
    input.serviceInterest || input.packageName || 'UAE Company Formation'
  ).slice(0, 120);
  const safeLeadRef = stripHeaderLineBreaks(input.leadRef || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const safeMsg = (input.message || '').trim().slice(0, 1200);

  const zeroPrice = Number(input.zeroVisaPriceAed || 5999);
  const onePrice = Number(input.oneVisaPriceAed || 10500);
  const mainlandPrice = Number(input.mainlandPriceAed || 10999);

  const hasQuoteBreakdown = Boolean(
    input.breakdown && typeof input.breakdown.totalAed === 'number' && input.breakdown.totalAed > 0
  );
  const bd = input.breakdown;
  const totalAed = hasQuoteBreakdown
    ? Math.round(Number(bd?.totalAed || 0))
    : Math.round(Number(input.estimatedTotalAed || 0));
  const totalUsd = hasQuoteBreakdown
    ? Math.round(Number(bd?.totalUsd || Math.round(totalAed / 3.6725)))
    : Math.round(totalAed / 3.6725);

  const subject = safeLeadRef
    ? `Your Venture Zone UAE Confirmation & Setup Proposal [Ref: ${safeLeadRef}]`
    : `Your UAE Business Setup Proposal & Company Profile — ${safeJurisdiction}`;

  const quoteLinesText = hasQuoteBreakdown
    ? [
        `Itemized UAE Setup Cost Breakdown (${safeJurisdiction} · ${safeAuthority}):`,
        `- Trade License / Authority Fee: AED ${Number(bd?.licenseFeeAed || 0).toLocaleString()}`,
        `- Establishment Card & E-Channel / Service Fee: AED ${Number(bd?.establishmentCardAed || 0).toLocaleString()}`,
        `- Visa Allocation (${Number(input.visaCount ?? 0)}): AED ${Number(bd?.visaAllocationAed || 0).toLocaleString()}`,
        `- Medical & Emirates ID Typing: AED ${Number(bd?.emiratesIdMedicalAed || 0).toLocaleString()}`,
        `- Bank KYC Pre-Vetting & Coordination: ${
          Number(bd?.bankSupportFeeAed || 0) === 0
            ? 'Included'
            : `AED ${Number(bd?.bankSupportFeeAed || 0).toLocaleString()}`
        }`,
        `- Total Estimated Setup: AED ${totalAed.toLocaleString()} (Approx. USD $${totalUsd.toLocaleString()})`,
      ]
    : [
        `Transparent UAE Setup Packages (Gov/Authority Fees Separated From Service Fee):`,
        `- 0-Visa UAE Free Zone License: AED ${zeroPrice.toLocaleString()} (Gov AED ${(zeroPrice - 799).toLocaleString()} + Service AED 799)`,
        `- 1-Visa Free Zone (All-Inclusive): AED ${onePrice.toLocaleString()} (Gov AED ${(onePrice - 1750).toLocaleString()} + Service AED 1,750)`,
        `- Dubai Mainland Instant Setup (DET): AED ${mainlandPrice.toLocaleString()} (Gov AED ${(mainlandPrice - 1800).toLocaleString()} + Service AED 1,800)`,
      ];

  const text = [
    `Dear ${safeName},`,
    ``,
    `Thank you for choosing venturezoneuae.com! Your submission has been confirmed and logged with our Dubai Corporate Advisory Desk.${
      safeLeadRef ? ` Your reference code is: ${safeLeadRef}.` : ''
    }`,
    ``,
    ...quoteLinesText,
    ``,
    `Your Submitted Details:`,
    ...(safeLeadRef ? [`- Reference ID: ${safeLeadRef}`] : []),
    `- Full Name: ${safeName}`,
    `- Email: ${safeEmail}`,
    `- WhatsApp: ${safePhone}`,
    `- Jurisdiction: ${safeJurisdiction}`,
    `- Service / Package: ${safeService}`,
    ...(safeActivity ? [`- Business Activity: ${safeActivity}`] : []),
    ...(safeMsg ? [`- Notes: ${safeMsg}`] : []),
    ``,
    `What Happens Next:`,
    `1. Advisor Verification (15-30 mins): Your senior UAE formation specialist will contact you on WhatsApp to confirm activity eligibility and trade name options.`,
    `2. 48-Hour E-License Issuance: Once KYC/passport review is cleared, we file remotely with the UAE authority.`,
    `3. Emirates ID & Corporate Bank Onboarding: Receive KYC pre-vetting support for Wio Business, Mashreq NeoBiz, and RAKBANK.`,
    ``,
    `Track your live application status anytime at: https://venturezoneuae.com/#tracker`,
    `Attached to this email is our Company Profile & Process Booklet (venturezoneuae-company-profile.pdf).`,
    ``,
    `Note: Corporate banking accounts remain subject to the issuing bank's independent KYC/AML review. Official authority rates remain subject to UAE regulatory updates.`,
    ``,
    `Warm regards,`,
    `Venture Zone Corporate Advisory Desk`,
    `Email: info@venturezoneuae.com`,
    `Web: https://venturezoneuae.com`,
  ].join('\n');

  const pricingHtmlSection = hasQuoteBreakdown
    ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:22px 0 0;border-collapse:collapse;">
        <tr>
          <td style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#008A72;padding-bottom:8px;">
            Itemized UAE Setup Cost Breakdown
          </td>
        </tr>
      </table>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;border-collapse:separate;background:#FFFFFF;">
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#334155;">Trade License / Authority Fee <span style="color:#64748B;font-size:12px;">(${escapeHtml(safeAuthority)})</span></td>
          <td align="right" style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:700;color:#0F172A;white-space:nowrap;">AED ${Number(bd?.licenseFeeAed || 0).toLocaleString()}</td>
        </tr>
        <tr style="background:#FAFAFB;">
          <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#334155;">Establishment Card, E-Channel &amp; Service Fee</td>
          <td align="right" style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:700;color:#0F172A;white-space:nowrap;">AED ${Number(bd?.establishmentCardAed || 0).toLocaleString()}</td>
        </tr>
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#334155;">Visa Allocation (${Number(input.visaCount ?? 0)} Residence Visa)</td>
          <td align="right" style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:700;color:#0F172A;white-space:nowrap;">AED ${Number(bd?.visaAllocationAed || 0).toLocaleString()}</td>
        </tr>
        <tr style="background:#FAFAFB;">
          <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#334155;">Medical Fitness &amp; Emirates ID Typing</td>
          <td align="right" style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:700;color:#0F172A;white-space:nowrap;">AED ${Number(bd?.emiratesIdMedicalAed || 0).toLocaleString()}</td>
        </tr>
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#334155;">Corporate Bank KYC Pre-Vetting</td>
          <td align="right" style="padding:12px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:700;color:#008A72;white-space:nowrap;">${
            Number(bd?.bankSupportFeeAed || 0) === 0
              ? 'Included'
              : `AED ${Number(bd?.bankSupportFeeAed || 0).toLocaleString()}`
          }</td>
        </tr>
        <tr style="background:#0F172A;">
          <td style="padding:15px 16px;font-size:14px;font-weight:700;color:#FFFFFF;">Total Estimated Setup Investment</td>
          <td align="right" style="padding:15px 16px;font-size:17px;font-weight:800;color:#FFFFFF;white-space:nowrap;">AED ${totalAed.toLocaleString()} <span style="display:block;font-size:11px;font-weight:600;color:#00b294;">Approx. USD $${totalUsd.toLocaleString()}</span></td>
        </tr>
      </table>`
    : `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:22px 0 0;border-collapse:collapse;">
        <tr>
          <td style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#008A72;padding-bottom:8px;">
            Transparent UAE Setup Packages (Authority vs. Service Split)
          </td>
        </tr>
      </table>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;border-collapse:separate;background:#FFFFFF;">
        <tr>
          <td style="padding:14px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;">
            <strong style="color:#0F172A;">0-Visa UAE Free Zone License</strong><br/>
            <span style="color:#64748B;font-size:12px;">Gov/Authority AED ${Math.max(1000, zeroPrice - 799).toLocaleString()} + Venture Zone Service AED 799</span>
          </td>
          <td align="right" style="padding:14px 16px;border-bottom:1px solid #E2E8F0;font-size:15px;font-weight:800;color:#ff0031;white-space:nowrap;">AED ${zeroPrice.toLocaleString()}</td>
        </tr>
        <tr style="background:#FAFAFB;">
          <td style="padding:14px 16px;border-bottom:1px solid #E2E8F0;font-size:13px;">
            <strong style="color:#0F172A;">1-Visa Free Zone (All-Inclusive)</strong><br/>
            <span style="color:#64748B;font-size:12px;">Gov/Authority AED ${Math.max(4150, onePrice - 1750).toLocaleString()} + Service AED 1,750 · Visa + EID + Bank KYC</span>
          </td>
          <td align="right" style="padding:14px 16px;border-bottom:1px solid #E2E8F0;font-size:15px;font-weight:800;color:#ff0031;white-space:nowrap;">AED ${onePrice.toLocaleString()}</td>
        </tr>
        <tr>
          <td style="padding:14px 16px;font-size:13px;">
            <strong style="color:#0F172A;">Dubai Mainland Instant Setup (DET)</strong><br/>
            <span style="color:#64748B;font-size:12px;">Gov/Authority AED ${Math.max(4000, mainlandPrice - 1800).toLocaleString()} + Service AED 1,800 · Full UAE Market + 1 Visa</span>
          </td>
          <td align="right" style="padding:14px 16px;font-size:15px;font-weight:800;color:#ff0031;white-space:nowrap;">AED ${mainlandPrice.toLocaleString()}</td>
        </tr>
      </table>`;

  const siteBaseUrl = (cleanEnvValue(process.env.PUBLIC_SITE_URL) || 'https://venturezoneuae.com').replace(
    /\/+$/,
    ''
  );
  const { headerLogoBuffer, footerIconBuffer } = resolveEmailLogoAssets();
  const headerLogoUrl = headerLogoBuffer
    ? 'cid:vz-header-logo'
    : `${siteBaseUrl}/assets/aistudio/Venture-Zone-Logo_0a72a1ee.png`;
  const iconLogoUrl = footerIconBuffer
    ? 'cid:vz-footer-icon'
    : `${siteBaseUrl}/assets/aistudio/Logo-icon_e4a5711a.png`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,Helvetica,sans-serif;color:#1E293B;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#F1F5F9;">
    Your Venture Zone UAE setup confirmation${safeLeadRef ? ` (${escapeHtml(safeLeadRef)})` : ''}, transparent fee breakdown &amp; Company Profile PDF are ready inside.
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 12px;background-color:#F1F5F9;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
          <!-- Top Brand Accent Strip -->
          <tr>
            <td style="padding:0;line-height:0;font-size:0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="55%" height="4" style="background:#ff0031;font-size:0;line-height:0;">&nbsp;</td>
                  <td width="45%" height="4" style="background:#00b294;font-size:0;line-height:0;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Executive Clean White Header with High-Res Full-Color Venture Zone Logo -->
          <tr>
            <td style="background:#FFFFFF;padding:22px 28px;border-bottom:1px solid #E2E8F0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="left" valign="middle">
                    <a href="https://venturezoneuae.com" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-block;">
                      <img src="${escapeHtml(headerLogoUrl)}" alt="Venture Zone UAE" width="165" height="50" style="display:block;border:0;outline:none;text-decoration:none;width:165px;height:50px;color:#0F172A;font-size:20px;font-weight:800;" />
                    </a>
                  </td>
                  <td align="right" valign="middle" style="padding-left:12px;">
                    <span style="display:inline-block;background:#ECFDF5;border:1px solid #A7F3D0;color:#008A72;font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:5px 10px;border-radius:6px;">Confirmed Request</span>
                    <div style="margin-top:6px;font-size:11px;font-weight:600;color:#475569;">Dubai Corporate Advisory Desk</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:28px 28px 10px;">
              <p style="margin:0 0 10px;font-size:19px;font-weight:800;color:#0F172A;letter-spacing:-0.01em;">
                Dear ${escapeHtml(safeName)},
              </p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#334155;">
                Thank you for choosing <strong style="color:#0F172A;">Venture Zone UAE</strong>. Your company formation inquiry has been confirmed and assigned to a dedicated senior formation specialist in Dubai. Our official <strong style="color:#0F172A;">Company Profile &amp; Process Booklet PDF</strong> is attached directly to this email.
              </p>

              <!-- Key Summary KPI Strip -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px;border:1px solid #E2E8F0;border-radius:12px;background:#F8FAFC;overflow:hidden;">
                <tr>
                  ${
                    safeLeadRef
                      ? `<td style="padding:14px 16px;border-right:1px solid #E2E8F0;vertical-align:top;">
                          <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748B;">Reference ID</div>
                          <div style="margin-top:4px;font-family:monospace;font-size:14px;font-weight:800;color:#008A72;">${escapeHtml(safeLeadRef)}</div>
                        </td>`
                      : ''
                  }
                  <td style="padding:14px 16px;border-right:1px solid #E2E8F0;vertical-align:top;">
                    <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748B;">Jurisdiction</div>
                    <div style="margin-top:4px;font-size:13px;font-weight:700;color:#0F172A;">${escapeHtml(safeJurisdiction)}</div>
                  </td>
                  <td style="padding:14px 16px;vertical-align:top;">
                    <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748B;">${totalAed > 0 ? 'Estimated Total' : 'Priority Desk'}</div>
                    <div style="margin-top:4px;font-size:13px;font-weight:800;color:${totalAed > 0 ? '#ff0031' : '#0F172A'};">${totalAed > 0 ? `AED ${totalAed.toLocaleString()}` : '15–30 Min Callback'}</div>
                  </td>
                </tr>
              </table>

              <!-- Pricing / Packages Table -->
              ${pricingHtmlSection}

              <!-- Confirmed Submission Details -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;border:1px solid #E2E8F0;border-left:4px solid #00b294;border-radius:10px;background:#F8FAFC;">
                <tr>
                  <td style="padding:16px 18px;">
                    <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#0F172A;margin-bottom:10px;">
                      Your Confirmed Submission Details
                    </div>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;line-height:1.55;">
                      <tr>
                        <td width="135" style="padding:3px 0;color:#64748B;font-weight:600;vertical-align:top;">Full Name</td>
                        <td style="padding:3px 0;color:#0F172A;font-weight:700;">${escapeHtml(safeName)}</td>
                      </tr>
                      <tr>
                        <td width="135" style="padding:3px 0;color:#64748B;font-weight:600;vertical-align:top;">Email</td>
                        <td style="padding:3px 0;color:#0F172A;">${escapeHtml(safeEmail)}</td>
                      </tr>
                      <tr>
                        <td width="135" style="padding:3px 0;color:#64748B;font-weight:600;vertical-align:top;">WhatsApp</td>
                        <td style="padding:3px 0;color:#0F172A;font-weight:600;">${escapeHtml(safePhone)}</td>
                      </tr>
                      <tr>
                        <td width="135" style="padding:3px 0;color:#64748B;font-weight:600;vertical-align:top;">Jurisdiction</td>
                        <td style="padding:3px 0;color:#0F172A;">${escapeHtml(safeJurisdiction)}</td>
                      </tr>
                      <tr>
                        <td width="135" style="padding:3px 0;color:#64748B;font-weight:600;vertical-align:top;">Package / Service</td>
                        <td style="padding:3px 0;color:#0F172A;font-weight:600;">${escapeHtml(safeService)}</td>
                      </tr>
                      ${
                        safeActivity
                          ? `<tr>
                              <td width="135" style="padding:3px 0;color:#64748B;font-weight:600;vertical-align:top;">Business Activity</td>
                              <td style="padding:3px 0;color:#0F172A;">${escapeHtml(safeActivity)}</td>
                            </tr>`
                          : ''
                      }
                      ${
                        safeMsg
                          ? `<tr>
                              <td width="135" style="padding:3px 0;color:#64748B;font-weight:600;vertical-align:top;">Founder Notes</td>
                              <td style="padding:3px 0;color:#334155;">${escapeHtml(safeMsg)}</td>
                            </tr>`
                          : ''
                      }
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Attached Company Profile Callout -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;border:1px solid #A7F3D0;border-radius:10px;background:#ECFDF5;">
                <tr>
                  <td style="padding:12px 16px;font-size:13px;line-height:1.5;color:#065F46;">
                    <strong>Attached Document:</strong> <code>venturezoneuae-company-profile.pdf</code> — Complete UAE Free Zone &amp; Mainland licensing comparison, timeline, and corporate banking overview.
                    <a href="https://venturezoneuae.com/company-profile.pdf" target="_blank" rel="noopener noreferrer" style="color:#008A72;font-weight:700;text-decoration:underline;margin-left:4px;">View Online</a>
                  </td>
                </tr>
              </table>

              <!-- 3-Step Execution Timeline -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;border:1px solid #E2E8F0;border-radius:12px;background:#FFFFFF;">
                <tr>
                  <td style="padding:18px 18px 8px;">
                    <div style="font-size:13px;font-weight:800;color:#0F172A;margin-bottom:14px;">What Happens Next</div>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:12px;">
                      <tr>
                        <td width="34" valign="top">
                          <span style="display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:6px;background:#ff0031;color:#FFFFFF;font-size:11px;font-weight:800;">01</span>
                        </td>
                        <td valign="top" style="font-size:13px;line-height:1.5;color:#334155;">
                          <strong style="color:#0F172A;">Advisor Verification (15–30 mins)</strong><br/>
                          Your dedicated specialist confirms business activity eligibility and trade name availability on WhatsApp.
                        </td>
                      </tr>
                    </table>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:12px;">
                      <tr>
                        <td width="34" valign="top">
                          <span style="display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:6px;background:#00b294;color:#FFFFFF;font-size:11px;font-weight:800;">02</span>
                        </td>
                        <td valign="top" style="font-size:13px;line-height:1.5;color:#334155;">
                          <strong style="color:#0F172A;">48-Hour Remote E-License Filing</strong><br/>
                          Remote KYC review &amp; digital Trade License issuance completed before you travel to Dubai.
                        </td>
                      </tr>
                    </table>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td width="34" valign="top">
                          <span style="display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:6px;background:#0F172A;color:#FFFFFF;font-size:11px;font-weight:800;">03</span>
                        </td>
                        <td valign="top" style="font-size:13px;line-height:1.5;color:#334155;">
                          <strong style="color:#0F172A;">Emirates ID &amp; Corporate Bank Onboarding</strong><br/>
                          3-day VIP biometrics coordination in Dubai plus Wio Business, Mashreq NeoBiz &amp; RAKBANK KYC pre-vetting.
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Dual Primary & Secondary CTA Buttons -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:6px 0 22px;">
                <tr>
                  <td align="center">
                    <table role="presentation" cellspacing="0" cellpadding="0" style="display:inline-table;">
                      <tr>
                        <td style="padding:4px 6px;">
                          <a href="https://venturezoneuae.com/#tracker" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#ff0031;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;padding:13px 22px;border-radius:10px;">
                            Track Your Application Live &rarr;
                          </a>
                        </td>
                        <td style="padding:4px 6px;">
                          <a href="https://wa.me/971504829100" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#00b294;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;padding:13px 20px;border-radius:10px;">
                            WhatsApp Advisory Desk
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Executive Dubai Office Signature & Compliance Footer -->
          <tr>
            <td style="background:#F8FAFC;padding:22px 28px;border-top:1px solid #E2E8F0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="42" valign="top">
                    <img src="${escapeHtml(iconLogoUrl)}" alt="Venture Zone" width="32" height="32" style="display:block;border:0;border-radius:6px;width:32px;height:32px;" />
                  </td>
                  <td valign="top" style="font-size:12px;line-height:1.55;color:#475569;">
                    <strong style="color:#0F172A;font-size:13px;">Venture Zone Corporate Advisory Desk</strong><br/>
                    Boulevard Plaza Tower 1, Level 14, Downtown Dubai, UAE<br/>
                    WhatsApp / Tel: <a href="tel:+971504829100" style="color:#0F172A;text-decoration:none;font-weight:600;">+971 50 482 9100</a> &nbsp;&middot;&nbsp;
                    Email: <a href="mailto:info@venturezoneuae.com" style="color:#008A72;text-decoration:none;font-weight:600;">info@venturezoneuae.com</a> &nbsp;&middot;&nbsp;
                    <a href="https://venturezoneuae.com" style="color:#0F172A;text-decoration:none;font-weight:600;">venturezoneuae.com</a>
                  </td>
                </tr>
              </table>
              <div style="margin-top:14px;padding-top:12px;border-top:1px solid #E2E8F0;font-size:11px;line-height:1.5;color:#94A3B8;">
                8+ Years in Dubai &nbsp;&middot;&nbsp; 100% Foreign Ownership Filing &nbsp;&middot;&nbsp; Corporate bank accounts remain subject to issuing bank KYC/AML approval and official UAE authority fee schedules.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  let previewHtml = html;
  if (headerLogoBuffer) {
    previewHtml = previewHtml.replaceAll(
      'cid:vz-header-logo',
      `data:image/png;base64,${headerLogoBuffer.toString('base64')}`
    );
  }
  if (footerIconBuffer) {
    previewHtml = previewHtml.replaceAll(
      'cid:vz-footer-icon',
      `data:image/png;base64,${footerIconBuffer.toString('base64')}`
    );
  }

  return {
    subject,
    toEmail: safeEmail,
    recipientName: safeName,
    text,
    html,
    previewHtml,
    attachmentName: 'venturezoneuae-company-profile.pdf',
  };
}

function cleanEnvValue(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getEmailTransportConfig() {
  const resendKey = cleanEnvValue(process.env.RESEND_API_KEY);
  const resendFrom =
    cleanEnvValue(process.env.RESEND_FROM_EMAIL) || 'Venture Zone UAE <info@venturezoneuae.com>';
  const smtpHost = cleanEnvValue(process.env.SMTP_HOST);
  const smtpUser = cleanEnvValue(process.env.SMTP_USER);
  const smtpPass = cleanEnvValue(process.env.SMTP_PASS);
  const parsedPort = Number(cleanEnvValue(process.env.SMTP_PORT) || 465);
  const smtpPort = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 465;
  const smtpSecureRaw = cleanEnvValue(process.env.SMTP_SECURE);
  const smtpSecure = smtpSecureRaw ? smtpSecureRaw.toLowerCase() === 'true' : smtpPort === 465;
  const smtpFrom =
    cleanEnvValue(process.env.SMTP_FROM) ||
    `Venture Zone UAE <${smtpUser || 'info@venturezoneuae.com'}>`;
  const adminLeadEmail =
    cleanEnvValue(process.env.ADMIN_LEAD_EMAIL) ||
    cleanEnvValue(process.env.SMTP_ADMIN_TO) ||
    smtpUser ||
    'info@venturezoneuae.com';

  return {
    resendKey,
    resendFrom,
    smtpHost,
    smtpUser,
    smtpPass,
    smtpPort,
    smtpSecure,
    smtpFrom,
    adminLeadEmail,
  };
}

function buildAdminLeadEmail(
  input: ProposalEmailInput & {
    leadChannel?: string;
    isGoogleAds?: boolean;
    gclid?: string;
    utmCampaign?: string;
  },
  adminToEmail: string
) {
  const safeName = stripHeaderLineBreaks(input.fullName).slice(0, 120);
  const safeEmail = stripHeaderLineBreaks(input.email).slice(0, 200);
  const safePhone = stripHeaderLineBreaks(`${input.countryCode || '+971'} ${input.whatsappNumber || ''}`).slice(0, 40);
  const safeJurisdiction = stripHeaderLineBreaks(input.jurisdiction || 'All UAE Free Zones').slice(0, 80);
  const safeService = stripHeaderLineBreaks(
    input.serviceInterest || input.packageName || 'UAE Company Formation'
  ).slice(0, 120);
  const safeLeadRef = stripHeaderLineBreaks(input.leadRef || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const safeFormName = stripHeaderLineBreaks(input.formName || 'website_form').slice(0, 40);
  const safeChannel = stripHeaderLineBreaks(input.leadChannel || 'Organic / Direct').slice(0, 80);
  const safeMsg = (input.message || '').trim().slice(0, 1200);
  const totalAed = Math.round(Number(input.breakdown?.totalAed || input.estimatedTotalAed || 0));

  const subject = `New Lead (${safeFormName}): ${safeName} · ${safeJurisdiction}${safeLeadRef ? ` [${safeLeadRef}]` : ''}`;

  const text = [
    `New Website Lead Submitted on venturezoneuae.com`,
    ``,
    `Lead Source / Channel: ${safeChannel}${input.isGoogleAds ? ' (Google Ads)' : ''}`,
    `Form: ${safeFormName}`,
    ...(safeLeadRef ? [`Reference ID: ${safeLeadRef}`] : []),
    `Name: ${safeName}`,
    `Email: ${safeEmail}`,
    `WhatsApp: ${safePhone}`,
    `Jurisdiction: ${safeJurisdiction}`,
    `Service / Package: ${safeService}`,
    ...(totalAed > 0 ? [`Estimated Setup Value: AED ${totalAed.toLocaleString()}`] : []),
    ...(input.businessActivity ? [`Business Activity: ${stripHeaderLineBreaks(input.businessActivity)}`] : []),
    ...(input.gclid ? [`GCLID: ${stripHeaderLineBreaks(input.gclid)}`] : []),
    ...(input.utmCampaign ? [`UTM Campaign: ${stripHeaderLineBreaks(input.utmCampaign)}`] : []),
    ...(safeMsg ? [`Notes: ${safeMsg}`] : []),
  ].join('\n');

  const siteBaseUrl = (cleanEnvValue(process.env.PUBLIC_SITE_URL) || 'https://venturezoneuae.com').replace(
    /\/+$/,
    ''
  );
  const { headerLogoBuffer } = resolveEmailLogoAssets();
  const headerLogoUrl = headerLogoBuffer
    ? 'cid:vz-header-logo'
    : `${siteBaseUrl}/assets/aistudio/Venture-Zone-Logo_0a72a1ee.png`;
  const waLeadDigits = `${input.countryCode || '971'}${input.whatsappNumber || ''}`.replace(/[^\d]/g, '');

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px 12px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,Helvetica,sans-serif;color:#0F172A;">
  <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;overflow:hidden;box-shadow:0 6px 18px rgba(15,23,42,0.06);">
    <tr>
      <td style="padding:0;line-height:0;font-size:0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td width="55%" height="4" style="background:#ff0031;font-size:0;line-height:0;">&nbsp;</td>
            <td width="45%" height="4" style="background:#00b294;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background:#FFFFFF;padding:18px 24px;border-bottom:1px solid #E2E8F0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td valign="middle">
              <img src="${escapeHtml(headerLogoUrl)}" alt="Venture Zone UAE" width="152" height="46" style="display:block;border:0;width:152px;height:46px;color:#0F172A;font-size:18px;font-weight:800;" />
            </td>
            <td align="right" valign="middle">
              <span style="display:inline-block;background:${input.isGoogleAds ? '#FFF1F2' : '#ECFDF5'};border:1px solid ${input.isGoogleAds ? '#FECDD3' : '#A7F3D0'};color:${input.isGoogleAds ? '#E11D48' : '#008A72'};font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:4px 10px;border-radius:6px;">
                ${escapeHtml(safeChannel)}${input.isGoogleAds ? ' · Google Ads' : ''}
              </span>
              <div style="margin-top:5px;font-size:11px;color:#475569;font-weight:600;">New Website Lead Alert</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-radius:10px;background:#F8FAFC;font-size:13px;line-height:1.6;">
          <tr>
            <td width="150" style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#64748B;font-weight:600;">Full Name</td>
            <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-weight:700;">${escapeHtml(safeName)}</td>
          </tr>
          <tr>
            <td width="150" style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#64748B;font-weight:600;">Email</td>
            <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;"><a href="mailto:${escapeHtml(safeEmail)}" style="color:#008A72;font-weight:600;">${escapeHtml(safeEmail)}</a></td>
          </tr>
          <tr>
            <td width="150" style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#64748B;font-weight:600;">WhatsApp</td>
            <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-weight:700;">${escapeHtml(safePhone)}</td>
          </tr>
          <tr>
            <td width="150" style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#64748B;font-weight:600;">Form &amp; Ref</td>
            <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#0F172A;">${escapeHtml(safeFormName)}${safeLeadRef ? ` &nbsp;·&nbsp; <code style="color:#008A72;font-weight:700;">${escapeHtml(safeLeadRef)}</code>` : ''}</td>
          </tr>
          <tr>
            <td width="150" style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#64748B;font-weight:600;">Jurisdiction</td>
            <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#0F172A;">${escapeHtml(safeJurisdiction)}</td>
          </tr>
          <tr>
            <td width="150" style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#64748B;font-weight:600;">Service / Package</td>
            <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-weight:600;">${escapeHtml(safeService)}</td>
          </tr>
          ${
            totalAed > 0
              ? `<tr>
                  <td width="150" style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#64748B;font-weight:600;">Estimated Value</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#ff0031;font-weight:800;">AED ${totalAed.toLocaleString()}</td>
                </tr>`
              : ''
          }
          ${
            input.businessActivity
              ? `<tr>
                  <td width="150" style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#64748B;font-weight:600;">Business Activity</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#0F172A;">${escapeHtml(input.businessActivity)}</td>
                </tr>`
              : ''
          }
          ${
            input.gclid || input.utmCampaign
              ? `<tr>
                  <td width="150" style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#64748B;font-weight:600;">Ads Attribution</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #E2E8F0;color:#0F172A;">${input.utmCampaign ? `Campaign: ${escapeHtml(input.utmCampaign)} ` : ''}${input.gclid ? `GCLID: <code>${escapeHtml(input.gclid)}</code>` : ''}</td>
                </tr>`
              : ''
          }
          ${
            safeMsg
              ? `<tr>
                  <td width="150" style="padding:10px 14px;color:#64748B;font-weight:600;">Founder Notes</td>
                  <td style="padding:10px 14px;color:#334155;">${escapeHtml(safeMsg)}</td>
                </tr>`
              : ''
          }
        </table>
        <div style="margin-top:18px;text-align:center;">
          ${
            waLeadDigits.length >= 6
              ? `<a href="https://wa.me/${escapeHtml(waLeadDigits)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#00b294;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:700;padding:10px 18px;border-radius:8px;margin:0 4px;">WhatsApp Client Now</a>`
              : ''
          }
          <a href="mailto:${escapeHtml(safeEmail)}" style="display:inline-block;background:#0F172A;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:700;padding:10px 18px;border-radius:8px;margin:0 4px;">Reply via Email</a>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    toEmail: adminToEmail,
    replyTo: safeEmail,
    subject,
    text,
    html,
  };
}

function formatSmtpDiagnostic(
  err: unknown,
  smtpHost: string,
  smtpPort: number,
  smtpUser: string
): string {
  const rawMsg = err instanceof Error ? err.message : 'SMTP delivery failed';
  if (/altnames|certificate/i.test(rawMsg)) {
    return `SSL certificate mismatch for ${smtpHost}. Copy the exact Outgoing Server hostname from cPanel -> Email Accounts -> Connect Devices into SMTP_HOST. (${rawMsg})`;
  }
  if (/ETIMEDOUT|ECONNREFUSED|ENOTFOUND/i.test(rawMsg)) {
    return `Cannot connect to ${smtpHost}:${smtpPort}. Try SMTP_PORT=587 & SMTP_SECURE=false, or check cPanel Connect Devices hostname. (${rawMsg})`;
  }
  if (/535|auth|Authentication/i.test(rawMsg)) {
    return `SMTP login rejected for ${smtpUser}. Verify SMTP_USER and SMTP_PASS in your Secrets/.env. (${rawMsg})`;
  }
  return rawMsg;
}

interface SimpleMailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
  cid?: string;
  contentDisposition?: 'inline' | 'attachment';
}

interface SimpleMailPayload {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
  attachments?: SimpleMailAttachment[];
}

function extractEnvelopeAddress(addr: string): string {
  const match = addr.match(/<([^<>@\s]+@[^<>@\s]+)>/);
  return (match ? match[1] : addr).trim();
}

function encodeHeaderUtf8(value: string): string {
  const clean = stripHeaderLineBreaks(value);
  if (/[^\x20-\x7E]/.test(clean)) {
    return `=?UTF-8?B?${Buffer.from(clean, 'utf8').toString('base64')}?=`;
  }
  return clean;
}

function wrapBase64(buf: Buffer): string {
  return buf.toString('base64').replace(/(.{76})/g, '$1\r\n');
}

function buildSmtpMimePayload(mail: SimpleMailPayload): string {
  const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const boundaryMixed = `----=_VZ_Mixed_${uid}`;
  const boundaryRelated = `----=_VZ_Rel_${uid}`;
  const boundaryAlt = `----=_VZ_Alt_${uid}`;

  const allAttachments = mail.attachments || [];
  const inlineAttachments = allAttachments.filter((att) => Boolean(att.cid));
  const regularAttachments = allAttachments.filter((att) => !att.cid);

  const hasMixed = regularAttachments.length > 0;
  const hasRelated = inlineAttachments.length > 0;

  const topContentType = hasMixed
    ? `multipart/mixed; boundary="${boundaryMixed}"`
    : hasRelated
      ? `multipart/related; type="multipart/alternative"; boundary="${boundaryRelated}"`
      : `multipart/alternative; boundary="${boundaryAlt}"`;

  const headers: string[] = [
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${Date.now()}.${Math.random().toString(36).slice(2)}@venturezoneuae.com>`,
    `From: ${stripHeaderLineBreaks(mail.from)}`,
    `To: ${stripHeaderLineBreaks(mail.to)}`,
    ...(mail.replyTo ? [`Reply-To: ${stripHeaderLineBreaks(mail.replyTo)}`] : []),
    `Subject: ${encodeHeaderUtf8(mail.subject)}`,
    `MIME-Version: 1.0`,
    `Content-Type: ${topContentType}`,
    ``,
  ];

  const altSection: string[] = [
    `--${boundaryAlt}`,
    `Content-Type: text/plain; charset="UTF-8"`,
    `Content-Transfer-Encoding: base64`,
    ``,
    wrapBase64(Buffer.from(mail.text, 'utf8')),
    ``,
    `--${boundaryAlt}`,
    `Content-Type: text/html; charset="UTF-8"`,
    `Content-Transfer-Encoding: base64`,
    ``,
    wrapBase64(Buffer.from(mail.html, 'utf8')),
    ``,
    `--${boundaryAlt}--`,
  ];

  const relatedSection: string[] = hasRelated
    ? [
        `--${boundaryRelated}`,
        `Content-Type: multipart/alternative; boundary="${boundaryAlt}"`,
        ``,
        ...altSection,
        ...inlineAttachments.flatMap((att) => [
          ``,
          `--${boundaryRelated}`,
          `Content-Type: ${att.contentType}; name="${stripHeaderLineBreaks(att.filename)}"`,
          `Content-Transfer-Encoding: base64`,
          `Content-ID: <${stripHeaderLineBreaks(att.cid || '')}>`,
          `X-Attachment-Id: ${stripHeaderLineBreaks(att.cid || '')}`,
          `Content-Disposition: inline; filename="${stripHeaderLineBreaks(att.filename)}"`,
          ``,
          wrapBase64(att.content),
        ]),
        ``,
        `--${boundaryRelated}--`,
      ]
    : altSection;

  const bodyLines: string[] = hasMixed
    ? [
        `--${boundaryMixed}`,
        hasRelated
          ? `Content-Type: multipart/related; type="multipart/alternative"; boundary="${boundaryRelated}"`
          : `Content-Type: multipart/alternative; boundary="${boundaryAlt}"`,
        ``,
        ...relatedSection,
        ...regularAttachments.flatMap((att) => [
          ``,
          `--${boundaryMixed}`,
          `Content-Type: ${att.contentType}; name="${stripHeaderLineBreaks(att.filename)}"`,
          `Content-Disposition: attachment; filename="${stripHeaderLineBreaks(att.filename)}"`,
          `Content-Transfer-Encoding: base64`,
          ``,
          wrapBase64(att.content),
        ]),
        ``,
        `--${boundaryMixed}--`,
      ]
    : relatedSection;

  const fullMessage = [...headers, ...bodyLines, ``].join('\r\n');
  // RFC 5321 dot-stuffing for lines starting with '.'
  return fullMessage.replace(/\r\n\./g, '\r\n..');
}

function createBuiltInSmtpClient(cfg: ReturnType<typeof getEmailTransportConfig>) {
  async function connectAndAuth(): Promise<{
    sendCommand: (cmd: string, expectedCodes: number[]) => Promise<{ code: number; message: string }>;
    sendData: (mimeMessage: string) => Promise<{ code: number; message: string }>;
    close: () => void;
  }> {
    let activeSocket: net.Socket | tls.TLSSocket = cfg.smtpSecure
      ? tls.connect({
          host: cfg.smtpHost,
          port: cfg.smtpPort,
          servername: cfg.smtpHost,
          timeout: 12000,
        })
      : net.connect({
          host: cfg.smtpHost,
          port: cfg.smtpPort,
          timeout: 12000,
        });

    let buffer = '';
    let pendingResolve: ((res: { code: number; message: string }) => void) | null = null;
    let pendingReject: ((err: Error) => void) | null = null;
    let collectedLines: string[] = [];

    const attachSocketListeners = (sock: net.Socket | tls.TLSSocket) => {
      sock.setTimeout(12000);
      sock.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf8');
        let idx = buffer.indexOf('\n');
        while (idx !== -1) {
          const line = buffer.slice(0, idx).replace(/\r$/, '');
          buffer = buffer.slice(idx + 1);
          if (line.length > 0) {
            collectedLines.push(line);
            const doneMatch = line.match(/^(\d{3})(?: (.*))?$/);
            if (doneMatch) {
              const res = { code: Number(doneMatch[1]), message: collectedLines.join('\n') };
              collectedLines = [];
              const resolve = pendingResolve;
              pendingResolve = null;
              pendingReject = null;
              resolve?.(res);
            }
          }
          idx = buffer.indexOf('\n');
        }
      });
      sock.on('timeout', () => {
        const err = new Error(`ETIMEDOUT connecting to ${cfg.smtpHost}:${cfg.smtpPort}`);
        const reject = pendingReject;
        pendingResolve = null;
        pendingReject = null;
        sock.destroy();
        reject?.(err);
      });
      sock.on('error', (err: Error) => {
        const reject = pendingReject;
        pendingResolve = null;
        pendingReject = null;
        reject?.(err);
      });
      sock.on('close', () => {
        if (pendingReject) {
          const reject = pendingReject;
          pendingResolve = null;
          pendingReject = null;
          reject(new Error('SMTP connection closed unexpectedly'));
        }
      });
    };

    const waitResponse = (expectedCodes: number[]) =>
      new Promise<{ code: number; message: string }>((resolve, reject) => {
        pendingResolve = (res) => {
          if (!expectedCodes.includes(res.code)) {
            reject(new Error(`${res.code} ${res.message}`));
            return;
          }
          resolve(res);
        };
        pendingReject = reject;
      });

    const sendCommand = async (cmd: string, expectedCodes: number[]) => {
      const promise = waitResponse(expectedCodes);
      activeSocket.write(`${cmd}\r\n`);
      return promise;
    };

    const sendData = async (mimeMessage: string) => {
      const promise = waitResponse([250]);
      activeSocket.write(`${mimeMessage}\r\n.\r\n`);
      return promise;
    };

    attachSocketListeners(activeSocket);

    // Wait for server 220 greeting
    await waitResponse([220]);
    let ehloRes = await sendCommand('EHLO venturezoneuae.com', [250]);

    if (!cfg.smtpSecure && /STARTTLS/i.test(ehloRes.message)) {
      await sendCommand('STARTTLS', [220]);
      activeSocket.removeAllListeners();
      buffer = '';
      collectedLines = [];
      const upgraded = tls.connect({
        socket: activeSocket,
        servername: cfg.smtpHost,
        timeout: 12000,
      });
      activeSocket = upgraded;
      attachSocketListeners(activeSocket);
      await new Promise<void>((resolve, reject) => {
        const onErr = (err: Error) => {
          upgraded.off('secureConnect', onSecure);
          reject(err);
        };
        const onSecure = () => {
          upgraded.off('error', onErr);
          resolve();
        };
        upgraded.once('secureConnect', onSecure);
        upgraded.once('error', onErr);
      });
      ehloRes = await sendCommand('EHLO venturezoneuae.com', [250]);
    }

    if (/\bPLAIN\b/i.test(ehloRes.message)) {
      const token = Buffer.from(`\0${cfg.smtpUser}\0${cfg.smtpPass}`, 'utf8').toString('base64');
      await sendCommand(`AUTH PLAIN ${token}`, [235]);
    } else {
      await sendCommand('AUTH LOGIN', [334]);
      await sendCommand(Buffer.from(cfg.smtpUser, 'utf8').toString('base64'), [334]);
      await sendCommand(Buffer.from(cfg.smtpPass, 'utf8').toString('base64'), [235]);
    }

    return {
      sendCommand,
      sendData,
      close: () => {
        try {
          activeSocket.end();
        } catch {
          activeSocket.destroy();
        }
      },
    };
  }

  return {
    async verify() {
      const session = await connectAndAuth();
      try {
        await session.sendCommand('QUIT', [221]).catch(() => {});
      } finally {
        session.close();
      }
      return true;
    },
    async sendMail(mail: SimpleMailPayload) {
      const session = await connectAndAuth();
      try {
        const fromAddr = extractEnvelopeAddress(mail.from || cfg.smtpUser);
        const toAddr = extractEnvelopeAddress(mail.to);
        await session.sendCommand(`MAIL FROM:<${fromAddr}>`, [250]);
        await session.sendCommand(`RCPT TO:<${toAddr}>`, [250, 251]);
        await session.sendCommand('DATA', [354]);
        const mime = buildSmtpMimePayload(mail);
        await session.sendData(mime);
        await session.sendCommand('QUIT', [221]).catch(() => {});
      } finally {
        session.close();
      }
    },
  };
}

async function createSmtpTransporter(cfg: ReturnType<typeof getEmailTransportConfig>) {
  const nodemailerMod = await import('nodemailer').catch(() => null);
  if (!nodemailerMod) {
    return createBuiltInSmtpClient(cfg);
  }
  const nodemailer = nodemailerMod.default ?? nodemailerMod;
  return nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpSecure,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
    auth: {
      user: cfg.smtpUser,
      pass: cfg.smtpPass,
    },
  });
}

async function dispatchConfirmationEmail(
  template: ReturnType<typeof buildConfirmationEmailTemplate>,
  pdfBuffer: Buffer | null,
  adminAlert?: ReturnType<typeof buildAdminLeadEmail>
): Promise<{
  emailStatus: 'sent' | 'template_ready' | 'failed';
  emailNote: string;
  provider: 'resend' | 'smtp' | 'preview';
  adminNotified: boolean;
}> {
  const {
    resendKey,
    resendFrom,
    smtpHost,
    smtpUser,
    smtpPass,
    smtpPort,
    smtpSecure,
    smtpFrom,
  } = getEmailTransportConfig();

  const { headerLogoBuffer, footerIconBuffer } = resolveEmailLogoAssets();

  if (resendKey) {
    try {
      const attachments: Array<{ filename: string; content: string; content_id?: string }> = [];
      if (pdfBuffer) {
        attachments.push({
          filename: template.attachmentName,
          content: pdfBuffer.toString('base64'),
        });
      }
      if (headerLogoBuffer) {
        attachments.push({
          filename: 'vz-header-logo.png',
          content: headerLogoBuffer.toString('base64'),
          content_id: 'vz-header-logo',
        });
      }
      if (footerIconBuffer) {
        attachments.push({
          filename: 'vz-footer-icon.png',
          content: footerIconBuffer.toString('base64'),
          content_id: 'vz-footer-icon',
        });
      }

      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [template.toEmail],
          reply_to: 'info@venturezoneuae.com',
          subject: template.subject,
          html: template.html,
          text: template.text,
          attachments,
        }),
      });

      if (!emailRes.ok) {
        const errText = await emailRes.text();
        return {
          emailStatus: 'failed',
          emailNote: `Email delivery error (${emailRes.status}): ${errText.slice(0, 160)}`,
          provider: 'resend',
          adminNotified: false,
        };
      }

      let adminNotified = false;
      if (adminAlert && adminAlert.toEmail) {
        try {
          const adminAttachments = headerLogoBuffer
            ? [
                {
                  filename: 'vz-header-logo.png',
                  content: headerLogoBuffer.toString('base64'),
                  content_id: 'vz-header-logo',
                },
              ]
            : [];
          const adminRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: resendFrom,
              to: [adminAlert.toEmail],
              reply_to: adminAlert.replyTo,
              subject: adminAlert.subject,
              html: adminAlert.html,
              text: adminAlert.text,
              attachments: adminAttachments,
            }),
          });
          adminNotified = adminRes.ok;
        } catch {
          adminNotified = false;
        }
      }

      return {
        emailStatus: 'sent',
        emailNote: `Confirmation email with attached ${template.attachmentName} sent instantly to ${template.toEmail}${adminNotified && adminAlert ? ` (and lead alert to ${adminAlert.toEmail})` : ''}.`,
        provider: 'resend',
        adminNotified,
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unable to reach Resend API';
      return {
        emailStatus: 'failed',
        emailNote: errMsg.slice(0, 180),
        provider: 'resend',
        adminNotified: false,
      };
    }
  }

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = await createSmtpTransporter({
        resendKey,
        resendFrom,
        smtpHost,
        smtpUser,
        smtpPass,
        smtpPort,
        smtpSecure,
        smtpFrom,
        adminLeadEmail: smtpUser,
      });
      if (!transporter) {
        return {
          emailStatus: 'failed',
          emailNote: 'SMTP package (nodemailer) is not installed. Run npm install or configure RESEND_API_KEY.',
          provider: 'smtp',
          adminNotified: false,
        };
      }

      const smtpAttachments: SimpleMailAttachment[] = [];
      if (pdfBuffer) {
        smtpAttachments.push({
          filename: template.attachmentName,
          content: pdfBuffer,
          contentType: 'application/pdf',
          contentDisposition: 'attachment',
        });
      }
      if (headerLogoBuffer) {
        smtpAttachments.push({
          filename: 'vz-header-logo.png',
          content: headerLogoBuffer,
          contentType: 'image/png',
          cid: 'vz-header-logo',
          contentDisposition: 'inline',
        });
      }
      if (footerIconBuffer) {
        smtpAttachments.push({
          filename: 'vz-footer-icon.png',
          content: footerIconBuffer,
          contentType: 'image/png',
          cid: 'vz-footer-icon',
          contentDisposition: 'inline',
        });
      }

      await transporter.sendMail({
        from: smtpFrom,
        to: `${template.recipientName} <${template.toEmail}>`,
        replyTo: 'info@venturezoneuae.com',
        subject: template.subject,
        text: template.text,
        html: template.html,
        attachments: smtpAttachments,
      });

      let adminNotified = false;
      if (adminAlert && adminAlert.toEmail) {
        try {
          await transporter.sendMail({
            from: smtpFrom,
            to: adminAlert.toEmail,
            replyTo: adminAlert.replyTo,
            subject: adminAlert.subject,
            text: adminAlert.text,
            html: adminAlert.html,
            attachments: headerLogoBuffer
              ? [
                  {
                    filename: 'vz-header-logo.png',
                    content: headerLogoBuffer,
                    contentType: 'image/png',
                    cid: 'vz-header-logo',
                    contentDisposition: 'inline',
                  },
                ]
              : [],
          });
          adminNotified = true;
        } catch (adminErr) {
          console.warn(
            'Admin lead notification email failed:',
            adminErr instanceof Error ? adminErr.message : adminErr
          );
        }
      }

      return {
        emailStatus: 'sent',
        emailNote: `Confirmation email with attached ${template.attachmentName} sent instantly to ${template.toEmail}${adminNotified && adminAlert ? ` (and lead alert to ${adminAlert.toEmail})` : ''}.`,
        provider: 'smtp',
        adminNotified,
      };
    } catch (err) {
      const hint = formatSmtpDiagnostic(err, smtpHost, smtpPort, smtpUser);
      return {
        emailStatus: 'failed',
        emailNote: hint.slice(0, 260),
        provider: 'smtp',
        adminNotified: false,
      };
    }
  }

  return {
    emailStatus: 'template_ready',
    emailNote:
      'Your personalized confirmation email & Company Profile PDF are ready below (configure RESEND_API_KEY or SMTP_* secrets for live inbox dispatch).',
    provider: 'preview',
    adminNotified: false,
  };
}

async function handleLeadEmailSubmission(req: express.Request, res: express.Response, defaultFormName: string) {
  const body = req.body as Partial<ProposalEmailInput> & {
    inquiryId?: string;
    trackingCode?: string;
    leadChannel?: string;
    isGoogleAds?: boolean;
    gclid?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    utmTerm?: string;
  };

  const fullName = String(body?.fullName || '').trim();
  const email = String(body?.email || '').trim();
  const countryCode = String(body?.countryCode || '+971').trim();
  const whatsappNumber = String(body?.whatsappNumber || '').trim();
  const jurisdiction = String(body?.jurisdiction || 'All UAE Free Zones').trim();
  const serviceInterest = String(
    body?.serviceInterest || body?.packageName || 'UAE Company Formation'
  ).trim();
  const formName = String(body?.formName || defaultFormName).trim().slice(0, 40);
  const leadRef = String(body?.leadRef || body?.trackingCode || body?.inquiryId || '').trim();
  const message = typeof body?.message === 'string' ? body.message : '';

  if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Valid full name and email address are required.' });
    return;
  }

  const isGoogleAds = Boolean(body?.isGoogleAds);
  const leadChannel =
    typeof body?.leadChannel === 'string' && body.leadChannel.trim()
      ? body.leadChannel.trim().slice(0, 80)
      : isGoogleAds
        ? 'Google Ads'
        : 'Organic / Direct';

  const resolvedTotal = Math.max(
    0,
    Math.min(1000000, Number(body?.breakdown?.totalAed || body?.estimatedTotalAed || 0))
  );

  if (
    leadRef &&
    ['cost_calculator', 'contact_proposal', 'consultation_desk', 'zoya_callback'].includes(formName)
  ) {
    recordServerKeyEvent({
      eventName: 'lead_form_submitted',
      ga4EventName: 'generate_lead',
      formName,
      leadRef: leadRef.slice(0, 128),
      leadChannel,
      isGoogleAds,
      gclid: typeof body?.gclid === 'string' ? body.gclid.slice(0, 200) : undefined,
      utmSource: typeof body?.utmSource === 'string' ? body.utmSource.slice(0, 120) : undefined,
      utmMedium: typeof body?.utmMedium === 'string' ? body.utmMedium.slice(0, 120) : undefined,
      utmCampaign: typeof body?.utmCampaign === 'string' ? body.utmCampaign.slice(0, 160) : undefined,
      utmTerm: typeof body?.utmTerm === 'string' ? body.utmTerm.slice(0, 160) : undefined,
      jurisdiction,
      estimatedValueAed: resolvedTotal,
    });
  }

  const template = buildConfirmationEmailTemplate({
    formName,
    leadRef,
    fullName,
    email,
    countryCode,
    whatsappNumber,
    jurisdiction,
    authority: typeof body?.authority === 'string' ? body.authority : undefined,
    businessActivity: typeof body?.businessActivity === 'string' ? body.businessActivity : undefined,
    serviceInterest,
    visaCount: typeof body?.visaCount === 'number' ? body.visaCount : undefined,
    packageName: typeof body?.packageName === 'string' ? body.packageName : undefined,
    estimatedTotalAed: resolvedTotal,
    breakdown: body?.breakdown,
    zeroVisaPriceAed: typeof body?.zeroVisaPriceAed === 'number' ? body.zeroVisaPriceAed : undefined,
    oneVisaPriceAed: typeof body?.oneVisaPriceAed === 'number' ? body.oneVisaPriceAed : undefined,
    mainlandPriceAed: typeof body?.mainlandPriceAed === 'number' ? body.mainlandPriceAed : undefined,
    message,
  });

  const emailCfg = getEmailTransportConfig();
  const adminAlert = buildAdminLeadEmail(
    {
      formName,
      leadRef,
      fullName,
      email,
      countryCode,
      whatsappNumber,
      jurisdiction,
      authority: typeof body?.authority === 'string' ? body.authority : undefined,
      businessActivity: typeof body?.businessActivity === 'string' ? body.businessActivity : undefined,
      serviceInterest,
      visaCount: typeof body?.visaCount === 'number' ? body.visaCount : undefined,
      packageName: typeof body?.packageName === 'string' ? body.packageName : undefined,
      estimatedTotalAed: resolvedTotal,
      breakdown: body?.breakdown,
      message,
      leadChannel,
      isGoogleAds,
      gclid: typeof body?.gclid === 'string' ? body.gclid : undefined,
      utmCampaign: typeof body?.utmCampaign === 'string' ? body.utmCampaign : undefined,
    },
    emailCfg.adminLeadEmail
  );

  const pdfBuffer = resolveCompanyProfilePdfBuffer();
  const dispatch = await dispatchConfirmationEmail(template, pdfBuffer, adminAlert);

  console.info(
    JSON.stringify({
      type: 'EMAIL_DISPATCH',
      formName,
      leadRef: leadRef || null,
      emailStatus: dispatch.emailStatus,
      provider: dispatch.provider,
      adminNotified: dispatch.adminNotified,
      emailNote: dispatch.emailStatus === 'failed' ? dispatch.emailNote : undefined,
    })
  );

  // Return HTTP 200 with emailStatus so reverse proxies (GoDaddy/Cloudflare) never replace 502 JSON with HTML error pages
  res.status(200).json({
    emailStatus: dispatch.emailStatus,
    emailNote: dispatch.emailNote,
    provider: dispatch.provider,
    adminNotified: dispatch.adminNotified,
    keyEventName: 'lead_form_submitted',
    leadChannel,
    isGoogleAds,
    template: {
      subject: template.subject,
      toEmail: template.toEmail,
      recipientName: template.recipientName,
      bodyText: template.text,
      bodyHtml: template.previewHtml,
      attachmentName: template.attachmentName,
      pdfAvailable: Boolean(pdfBuffer),
    },
  });
}

app.get('/api/leads/email-status', async (req, res) => {
  const cfg = getEmailTransportConfig();
  const smtpConfigured = Boolean(cfg.smtpHost && cfg.smtpUser && cfg.smtpPass);
  const resendConfigured = Boolean(cfg.resendKey);

  let smtpVerified: boolean | null = null;
  let smtpError: string | null = null;
  if (req.query.check === 'smtp' && smtpConfigured) {
    try {
      const transporter = await createSmtpTransporter(cfg);
      if (!transporter) {
        smtpVerified = false;
        smtpError = 'nodemailer package is not installed on the server.';
      } else {
        await transporter.verify();
        smtpVerified = true;
      }
    } catch (err) {
      smtpVerified = false;
      smtpError = formatSmtpDiagnostic(err, cfg.smtpHost, cfg.smtpPort, cfg.smtpUser).slice(0, 280);
    }
  }

  res.json({
    activeProvider: resendConfigured ? 'resend' : smtpConfigured ? 'smtp' : 'none',
    resendConfigured,
    smtpConfigured,
    smtpHost: cfg.smtpHost || null,
    smtpPort: cfg.smtpPort,
    smtpSecure: cfg.smtpSecure,
    smtpUser: cfg.smtpUser || null,
    smtpFrom: cfg.smtpFrom,
    adminLeadEmail: cfg.adminLeadEmail,
    ...(smtpVerified !== null ? { smtpVerified, smtpError } : {}),
  });
});

app.post('/api/leads/send-confirmation-email', async (req, res) => {
  await handleLeadEmailSubmission(req, res, 'cost_calculator');
});

app.post('/api/contact/send-proposal', async (req, res) => {
  await handleLeadEmailSubmission(req, res, 'contact_proposal');
});

app.post('/api/contact/proposal-eml', (req, res) => {
  const body = req.body as Partial<ProposalEmailInput>;
  const fullName = String(body?.fullName || '').trim();
  const email = String(body?.email || '').trim();
  const countryCode = String(body?.countryCode || '+971').trim();
  const whatsappNumber = String(body?.whatsappNumber || '').trim();
  const jurisdiction = String(body?.jurisdiction || 'All UAE Free Zones').trim();
  const serviceInterest = String(
    body?.serviceInterest || body?.packageName || 'UAE Company Formation'
  ).trim();
  const message = typeof body?.message === 'string' ? body.message : '';

  if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Valid full name and email address are required.' });
    return;
  }

  const template = buildConfirmationEmailTemplate({
    leadRef: typeof body?.leadRef === 'string' ? body.leadRef : undefined,
    fullName,
    email,
    countryCode,
    whatsappNumber,
    jurisdiction,
    authority: typeof body?.authority === 'string' ? body.authority : undefined,
    businessActivity: typeof body?.businessActivity === 'string' ? body.businessActivity : undefined,
    serviceInterest,
    visaCount: typeof body?.visaCount === 'number' ? body.visaCount : undefined,
    packageName: typeof body?.packageName === 'string' ? body.packageName : undefined,
    estimatedTotalAed: typeof body?.estimatedTotalAed === 'number' ? body.estimatedTotalAed : undefined,
    breakdown: body?.breakdown,
    message,
  });

  const pdfBuffer = resolveCompanyProfilePdfBuffer();
  const { headerLogoBuffer, footerIconBuffer } = resolveEmailLogoAssets();
  const emlAttachments: SimpleMailAttachment[] = [];
  if (pdfBuffer) {
    emlAttachments.push({
      filename: 'venturezoneuae-company-profile.pdf',
      content: pdfBuffer,
      contentType: 'application/pdf',
      contentDisposition: 'attachment',
    });
  }
  if (headerLogoBuffer) {
    emlAttachments.push({
      filename: 'vz-header-logo.png',
      content: headerLogoBuffer,
      contentType: 'image/png',
      cid: 'vz-header-logo',
      contentDisposition: 'inline',
    });
  }
  if (footerIconBuffer) {
    emlAttachments.push({
      filename: 'vz-footer-icon.png',
      content: footerIconBuffer,
      contentType: 'image/png',
      cid: 'vz-footer-icon',
      contentDisposition: 'inline',
    });
  }

  const emlContent = buildSmtpMimePayload({
    from: 'Venture Zone UAE <info@venturezoneuae.com>',
    to: `${template.recipientName} <${template.toEmail}>`,
    replyTo: 'info@venturezoneuae.com',
    subject: template.subject,
    text: template.text,
    html: template.html,
    attachments: emlAttachments,
  });

  res.setHeader('Content-Type', 'message/rfc822');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="venturezoneuae-confirmation-email.eml"'
  );
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(emlContent);
});

// Guarantee /api/* routes always return JSON and never fall through to Vite/static HTML
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use(
  (
    err: unknown,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (req.path.startsWith('/api')) {
      const msg = err instanceof Error ? err.message : 'Internal server error.';
      res.status(500).json({ error: msg.slice(0, 220) });
      return;
    }
    next(err);
  }
);

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
