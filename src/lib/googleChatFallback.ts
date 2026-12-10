export interface GoogleChatContext {
  brandName?: string;
}

export function isChatbotPriceInquiry(text: string): boolean {
  const q = text.toLowerCase();
  const hasPriceWord =
    /\b(price|prices|pricing|cost|costs|fee|fees|rate|rates|quote|quotes|budget|charge|charges|cheap|cheapest|expensive|affordable|package|packages|aed|usd|5999|10500|10999|how\s+much)\b/i.test(
      q
    ) || /\$\s*\d/.test(q);
  const looksLikeSubmittedContact =
    /@/.test(q) && /\d{6,}/.test(q.replace(/[\s\-()+]/g, ''));
  return hasPriceWord && !looksLikeSubmittedContact;
}

export function buildAdvisorContactPrompt(): string {
  return [
    `We'd be delighted to prepare a tailored UAE business setup plan for you! Since options depend on your business activity, jurisdiction, and visa needs, please share a few quick details in the form below (or right here in chat):`,
    [
      `- Full Name`,
      `- Email Address`,
      `- Phone / WhatsApp Number`,
      `- What type of business you have`,
      `- Interested in Free Zone or Mainland`,
      `- How many visas required`,
    ].join('\n'),
    `Once submitted, one of our senior UAE advisors will contact you shortly with the best options for your business.`,
  ].join('\n\n');
}

export function buildGoogleBotFallbackReply(
  userQuestion: string,
  context: GoogleChatContext = {}
): string {
  const brandName = context.brandName?.trim() || 'venturezoneuae.com';
  const q = userQuestion.toLowerCase();

  if (
    isChatbotPriceInquiry(q) ||
    q.includes('renewal') ||
    q.includes('hidden') ||
    q.includes('visa') ||
    q.includes('office') ||
    q.includes('desk') ||
    q.includes('workspace') ||
    q.includes('permit') ||
    q.includes('almas') ||
    q.includes('silver')
  ) {
    return buildAdvisorContactPrompt();
  }

  if (
    q.includes('bank') ||
    q.includes('wio') ||
    q.includes('mashreq') ||
    q.includes('rakbank') ||
    q.includes('enbd') ||
    q.includes('account')
  ) {
    return [
      `Corporate Banking with ${brandName}:`,
      `We coordinate KYC pre-vetting and onboarding with Wio Business, Mashreq NeoBiz, RAKBANK, and Emirates NBD.`,
      `Final account approval always rests with each bank's independent compliance/KYC team, so we prepare your activity profile, UBO structure, and source-of-funds documents before submission.`,
      `Tap "Request Advisor Callback" above if you'd like an advisor to contact you for banking readiness.`,
    ].join('\n\n');
  }

  if (
    q.includes('tax') ||
    q.includes('vat') ||
    q.includes('corporate tax')
  ) {
    return [
      `UAE Tax & Compliance Overview:`,
      `- 0% personal income tax for founders and residents.`,
      `- Corporate tax and VAT registration follow UAE Federal Tax Authority regulations based on your business jurisdiction and turnover.`,
      `Tap "Request Advisor Callback" above and an advisor will contact you to review your setup structure.`,
    ].join('\n\n');
  }

  if (
    q.includes('document') ||
    q.includes('passport') ||
    q.includes('need') ||
    q.includes('require') ||
    q.includes('kyc')
  ) {
    return [
      `Documents Needed to Start (100% Digital):`,
      `- Clear color passport copy (valid 6+ months) for each shareholder.`,
      `- High-res passport-style photo (white background) and 3 proposed company trade names.`,
      `- Current residential address, email, and phone number.`,
      `That is all we need to issue your UAE e-license within 48 hours. Tap "Request Advisor Callback" above and our advisor will contact you.`,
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
      `- UAE Free Zone: Ideal for remote founders, e-commerce, software, and international consulting with 100% foreign ownership and remote setup in 48 hours.`,
      `- Dubai Mainland (DET): Best if you want to invoice UAE mainland clients directly, open a local physical office or retail space, or bid on government contracts.`,
      `We cover all UAE Free Zone authorities (RAKEZ, SHAMS, Ajman, Meydan, IFZA, DMCC & more) plus DET Mainland. Tap "Request Advisor Callback" above and our advisor will contact you with a tailored recommendation.`,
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
      `Our Simple 48-Hour Setup Process:`,
      `1. Activity & Authority Match: Pick your business activity and Free Zone or Mainland jurisdiction.`,
      `2. Digital KYC & Submission: Upload your passport copy—we handle all name reservation and authority filings.`,
      `3. E-License in 48 Hours: Receive your Trade License, COI & MOA digitally from anywhere in the world.`,
      `4. Visa & Banking (Optional): One 3-day Dubai visit for biometrics/Emirates ID + Wio/Mashreq bank coordination.`,
    ].join('\n\n');
  }

  return [
    `Hi! I'm Zoya, your ${brandName} UAE Business Setup Specialist. I can help you compare UAE Free Zone vs. Dubai Mainland, required documents, 48-hour licensing timelines, and corporate banking support.`,
    `If you would like tailored options or consultation, share your name, email, phone, business type, whether you're interested in Free Zone or Mainland, and how many visas you require—or tap "Request Advisor Callback" above and an advisor will contact you.`,
  ].join('\n\n');
}
