export const DEFAULT_ADMIN_LEAD_EMAIL = 'info@simply-biz.com';

export const REQUIRED_LEAD_NOTIFICATION_RECIPIENTS = [
  'anasicm@gmail.com',
  'shafiq.rehman31@gmail.com',
  'cuebixinfo@gmail.com',
] as const;

const SIMPLE_EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function cleanSingleAddress(raw: string): string | null {
  const noLineBreaks = raw.replace(/[\r\n]+/g, ' ').trim();
  if (!noLineBreaks) return null;
  const angleMatch = noLineBreaks.match(/<([^<>@\s]+@[^<>@\s]+)>/);
  const candidate = (angleMatch ? angleMatch[1] : noLineBreaks).trim();
  if (!SIMPLE_EMAIL_RE.test(candidate)) return null;
  return candidate;
}

export function parseEmailAddressList(raw?: string | readonly string[]): string[] {
  const parts = Array.isArray(raw)
    ? raw.flatMap((entry) => String(entry || '').split(/[,;]/))
    : String(raw || '').split(/[,;]/);

  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of parts) {
    const cleaned = cleanSingleAddress(part);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }

  return result;
}

export function resolveAdminLeadRecipients(
  adminLeadEmailEnv?: string,
  smtpAdminToEnv?: string
): {
  primaryAdminEmail: string;
  notificationRecipients: string[];
} {
  const envRecipients = parseEmailAddressList(adminLeadEmailEnv);
  const fallbackEnvRecipients =
    envRecipients.length > 0 ? envRecipients : parseEmailAddressList(smtpAdminToEnv);
  const baseRecipients =
    fallbackEnvRecipients.length > 0
      ? fallbackEnvRecipients
      : [DEFAULT_ADMIN_LEAD_EMAIL];

  const merged = parseEmailAddressList([
    ...baseRecipients,
    ...REQUIRED_LEAD_NOTIFICATION_RECIPIENTS,
  ]);

  return {
    primaryAdminEmail: baseRecipients[0],
    notificationRecipients: merged,
  };
}
