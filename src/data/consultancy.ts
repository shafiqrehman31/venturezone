export interface ConsultancyNavItem {
  id: string;
  label: string;
  slug: string;
}

export const CONSULTANCY_NAV_ITEMS: ConsultancyNavItem[] = [
  { id: 'home', label: 'Home', slug: 'home' },
  {
    id: 'free-zone-vs-mainland',
    label: 'Free Zone vs Mainland',
    slug: 'free-zone-vs-mainland',
  },
  {
    id: 'business-consultancy-services',
    label: 'Consultancy Services',
    slug: 'business-consultancy-services',
  },
  { id: 'tax-advisory', label: 'Tax Advisory', slug: 'tax-advisory' },
  { id: 'banking-guidance', label: 'Banking Guidance', slug: 'banking-guidance' },
  { id: 'guides', label: 'Guides', slug: 'guides' },
  { id: 'about', label: 'About', slug: 'about' },
  { id: 'contact', label: 'Contact', slug: 'contact' },
];

export const CONSULTANCY_EMAIL = 'hello@venturezoneuae.com';
export const CONSULTANCY_PHONE_DISPLAY = '+971 52 732 9994';
export const CONSULTANCY_WA_NUMBER = '971527329994';
export const CONSULTANCY_HOURS = 'Mon–Sat, 9 AM – 8 PM GST';
export const CONSULTANCY_LOCATION = 'Dubai, United Arab Emirates';
export const CONSULTANCY_LEGAL_LINE = 'Feelix Consulting Ltd, trading as VentureZone UAE';
export const CONSULTANCY_LICENSE = 'License No. 2201174.01';
export const CONSULTANCY_WA_MESSAGE =
  'Hello Venture Zone, I would like to book a business consultation.';

export function buildConsultancyWaHref(waDigits?: string, customMsg?: string): string {
  const digits = (waDigits || CONSULTANCY_WA_NUMBER).replace(/\D/g, '') || CONSULTANCY_WA_NUMBER;
  return `https://wa.me/${digits}?text=${encodeURIComponent(customMsg || CONSULTANCY_WA_MESSAGE)}`;
}

export const CONSULTATION_TIME_SLOTS = [
  'Tomorrow · 10:00 AM',
  'Tomorrow · 2:00 PM',
  'In 2 Days · 11:30 AM',
  'In 2 Days · 4:00 PM',
];

export const CONTACT_TIME_SLOTS = [
  'Tomorrow 10:00 AM',
  'Tomorrow 2:00 PM',
  'In 2 Days 11:30 AM',
  'In 2 Days 4:00 PM',
];

export const CONSULTATION_TOPICS = [
  'Company formation advice',
  'Free Zone vs Mainland',
  'Business planning',
  'Tax advisory',
  'Banking guidance',
  'Other',
];

export const HERO_FOCUS_OPTIONS = [
  {
    id: 'company-formation',
    title: 'Company Formation Advice',
    subtitle: 'Licence & cost guidance',
    topicValue: 'Company formation advice',
  },
  {
    id: 'free-zone-mainland',
    title: 'Free Zone vs Mainland',
    subtitle: 'Structure comparison',
    topicValue: 'Free Zone vs Mainland',
  },
  {
    id: 'business-planning',
    title: 'Business planning',
    subtitle: 'Feasibility & market entry',
    topicValue: 'Business planning',
  },
  {
    id: 'tax-advisory',
    title: 'Tax advisory',
    subtitle: 'Corporate tax & VAT',
    topicValue: 'Tax advisory',
  },
  {
    id: 'banking-guidance',
    title: 'Banking guidance',
    subtitle: 'Document preparation',
    topicValue: 'Banking guidance',
  },
];

export const HOME_SERVICES = [
  {
    id: 'fz-ml',
    title: 'Free Zone vs Mainland Advice',
    description:
      'Compare structures by activity, cost range and market access before you decide.',
    ctaLabel: 'Compare Free Zone vs Mainland',
    slug: 'free-zone-vs-mainland',
  },
  {
    id: 'planning',
    title: 'Business Planning & Market Entry',
    description: 'Business plans, feasibility reviews and market entry advice for the UAE.',
    ctaLabel: 'View Consultancy Services',
    slug: 'business-consultancy-services',
  },
  {
    id: 'tax',
    title: 'Tax Advisory',
    description:
      'Corporate tax and VAT advice so you understand your obligations from day one.',
    ctaLabel: 'Explore Tax Advisory',
    slug: 'tax-advisory',
  },
  {
    id: 'banking',
    title: 'Banking Guidance',
    description: 'Know which bank suits your business and what documents to prepare.',
    ctaLabel: 'See Banking Guidance',
    slug: 'banking-guidance',
  },
];

export const WHY_CHOOSE_ITEMS = [
  {
    id: 'independent',
    title: 'Independent advice',
    description: 'We recommend what fits your business, not a package.',
  },
  {
    id: 'written',
    title: 'Written recommendations',
    description: 'Clear, written recommendations after every consultation.',
  },
  {
    id: 'experienced',
    title: 'Experienced advisors',
    description: '8+ years advising founders and SMEs in Dubai.',
  },
  {
    id: 'single-contact',
    title: 'One point of contact',
    description: 'Dedicated guidance from first call to follow-up.',
  },
];

export const CONSULTATION_PROCESS_STEPS = [
  {
    number: '01',
    title: 'Book your slot',
    description: 'Book a free consultation at a time that suits you.',
  },
  {
    number: '02',
    title: 'Share your goals',
    description: 'Tell us about your business and goals.',
  },
  {
    number: '03',
    title: 'Written recommendation',
    description:
      'Receive a written recommendation on structure, costs to plan for and next steps.',
  },
  {
    number: '04',
    title: 'Ongoing clarity',
    description: 'Get follow-up advice on tax and banking when you need it.',
  },
];

export const CONSULTANCY_REVIEWS = [
  {
    id: 'crev_1',
    quote:
      '"Their clarity during the Free Zone vs Mainland comparison saved us months of second-guessing."',
    name: 'Daniel Mercer',
    role: 'Founder, Northbridge Digital',
  },
  {
    id: 'crev_2',
    quote:
      '"Honest, independent advice with no pressure. The written summary helped our board plan."',
    name: 'Ayesha Tariq',
    role: 'Director, Crescent Advisory',
  },
  {
    id: 'crev_3',
    quote:
      '"The corporate tax readiness session gave us total peace of mind and clear record-keeping steps."',
    name: 'Rohan Deshmukh',
    role: 'Managing Partner, FinEdge Labs',
  },
  {
    id: 'crev_4',
    quote:
      '"Practical guidance on preparing our business plan and banking documentation before approaching banks."',
    name: 'Faisal Al-Harbi',
    role: 'CEO, Horizon Supply Co.',
  },
  {
    id: 'crev_5',
    quote:
      '"Very responsive advisors who explained VAT thresholds and client-region notes in plain English."',
    name: 'Clara Lindholm',
    role: 'Co-Founder, Nordik Commerce',
  },
];

export const CONSULTANCY_FAQS = [
  {
    question: 'What does a business consultant in Dubai do?',
    answer:
      'We advise on structure, planning, tax and banking so you make informed decisions before committing to any path.',
  },
  {
    question: 'Is the first consultation free?',
    answer:
      'Yes, the first 30 minutes are free and include a clear written summary of recommended next steps.',
  },
  {
    question: 'Do you issue official business licenses or government documents?',
    answer:
      'No. Official licenses and government documents are issued solely by UAE authorities. We provide independent consultancy and advice.',
  },
  {
    question: 'Can you help me choose a bank?',
    answer:
      'Yes, we explain the banking options suited to your business model and the documents banks typically ask for. Final decisions rest solely with each bank.',
  },
];

export const FREE_ZONE_VS_MAINLAND_ROWS = [
  {
    criteria: 'Foreign ownership',
    mainland: '100% for most commercial and service activities',
    freeZone: '100% for all activities',
  },
  {
    criteria: 'Trading in the UAE local market',
    mainland: 'Unrestricted, including government tenders',
    freeZone: 'Mainly B2B and international; local sales usually through a distributor',
  },
  {
    criteria: 'Office requirements',
    mainland: 'Physical office or flexible workspace options',
    freeZone: 'Flexi-desk options available',
  },
  {
    criteria: 'Corporate tax',
    mainland: '0% up to AED 375,000 profit; 9% above',
    freeZone: '0% on qualifying income; 9% on non-qualifying',
  },
];

export const NINE_CONSULTANCY_SERVICES = [
  {
    number: '01',
    title: 'Company Formation Advice',
    description:
      'A clear explanation of your formation options and what each involves, before you commit.',
    topic: 'Company formation advice',
  },
  {
    number: '02',
    title: 'Licence Selection Guidance',
    description: 'Advice on the licence type and business activities that fit your plans.',
    topic: 'Company formation advice',
  },
  {
    number: '03',
    title: 'Setup Cost Assessment',
    description:
      'An estimate of the costs to plan for in your first year, based on your structure.',
    topic: 'Company formation advice',
  },
  {
    number: '04',
    title: 'Jurisdiction Advisory',
    description: 'A written recommendation on Free Zone or Mainland and suitable activities.',
    topic: 'Free Zone vs Mainland',
  },
  {
    number: '05',
    title: 'Business Plan Review',
    description: 'Feedback on your business plan and financial assumptions.',
    topic: 'Business planning',
  },
  {
    number: '06',
    title: 'Feasibility Review',
    description: 'An assessment of demand, competition and costs to plan for.',
    topic: 'Business planning',
  },
  {
    number: '07',
    title: 'Market Entry Advice',
    description: 'Guidance on entering the UAE market and finding first customers.',
    topic: 'Business planning',
  },
  {
    number: '08',
    title: 'Tax Advisory Session',
    description: 'Corporate tax and VAT advice tailored to your business model.',
    topic: 'Tax advisory',
  },
  {
    number: '09',
    title: 'Banking Readiness Review',
    description: 'A thorough review of the documents banks typically request.',
    topic: 'Banking guidance',
  },
];

export const BANK_PROFILES = [
  {
    name: 'Wio Business',
    type: 'Digital' as const,
    summary:
      'Often suited for startups, freelancers, and digital-first SMEs seeking streamlined onboarding.',
    timeline: 'Typical review timeframe varies by compliance profile.',
  },
  {
    name: 'Mashreq NeoBiz',
    type: 'Digital' as const,
    summary:
      'Digital business banking platform designed for growing SMEs and service businesses.',
    timeline: 'Typical review timeframe varies by compliance profile.',
  },
  {
    name: 'RAKBANK',
    type: 'Traditional' as const,
    summary:
      'Established UAE bank offering relationship-managed accounts and broad commercial services.',
    timeline: 'Typical review timeframe is longer due to enhanced due diligence.',
  },
  {
    name: 'Emirates NBD',
    type: 'Traditional' as const,
    summary:
      'Major regional bank commonly used by trading firms and higher-turnover enterprises.',
    timeline: 'Typical review timeframe is longer due to enhanced due diligence.',
  },
];

export const BANK_DOCUMENTS_LIST = [
  'Valid passport',
  'Entity records and governance documents',
  'Proof of residential address',
  'Personal bank statements (recent 6 months)',
  'A short business plan outlining products, services, and expected client regions',
];

export interface AdvisoryGuideArticle {
  id: string;
  category: string;
  readTime: string;
  title: string;
  excerpt: string;
  intro: string;
  sections: { heading: string; body: string }[];
  takeaways: string[];
}

export const ADVISORY_GUIDES: AdvisoryGuideArticle[] = [
  {
    id: 'questions-before-starting-dubai',
    category: 'Structure & Planning',
    readTime: '5 min read',
    title: 'Questions to Answer Before Starting a Business in Dubai',
    excerpt:
      'Clarify your target market, workspace requirements, and activity scope before committing to a structure.',
    intro:
      'Before deciding on any UAE structure, founders benefit from answering four foundational questions: where customers are located, whether a physical office is needed, which activities are planned, and expected headcount over the first two years.',
    sections: [
      {
        heading: '1. Where will your revenue originate?',
        body: 'Businesses serving UAE consumers directly, retail storefronts, or government tenders generally require broader local market access than B2B consultancies invoicing overseas clients. Mapping customer geography early prevents restructuring later.',
      },
      {
        heading: '2. What workspace does your model actually need?',
        body: 'Remote founders and lean advisory teams often start with flexible desk arrangements, whereas client-facing firms, clinics, or retail operations need physical premises suited to their activity scope and staffing roadmap.',
      },
      {
        heading: '3. How do tax and banking expectations align?',
        body: 'Your chosen jurisdiction and activity description directly influence how banks assess your risk profile and how corporate tax qualifying income rules apply. Planning all three together saves significant time in year one.',
      },
    ],
    takeaways: [
      'Define local vs international customer split before picking a jurisdiction.',
      'Estimate realistic two-year workspace and staffing requirements.',
      'Align business plan activities with expected banking transactions.',
    ],
  },
  {
    id: 'corporate-tax-uae-new-businesses',
    category: 'Tax Advisory',
    readTime: '6 min read',
    title: 'Corporate Tax in the UAE: What New Businesses Should Know',
    excerpt:
      'A plain-language overview of 0% vs 9% corporate tax rules, qualifying income considerations, and record-keeping.',
    intro:
      'UAE corporate tax rules distinguish between mainland profit thresholds and free zone qualifying income conditions. Understanding how these rules interact with your revenue streams from day one helps avoid surprises at year-end.',
    sections: [
      {
        heading: 'Mainland profit bands vs Free Zone qualifying income',
        body: 'For mainland businesses, taxable profit up to AED 375,000 generally falls within the 0% band, with profits above that threshold subject to 9%. Free zone entities may access 0% on qualifying income provided specific substance and transaction criteria are met; non-qualifying income is taxed at 9%.',
      },
      {
        heading: 'VAT readiness and pricing impact',
        body: 'Founders approaching statutory VAT turnover thresholds should plan invoice formatting, cash-flow timing, and pricing strategy well ahead of crossing the threshold—especially for B2C models where VAT affects end pricing.',
      },
      {
        heading: 'Build monthly bookkeeping habits early',
        body: 'Maintaining clean monthly bookkeeping, separate business records, and clear documentation for related-party transactions makes annual reviews straightforward and keeps advisors equipped to give accurate guidance.',
      },
    ],
    takeaways: [
      'Corporate tax rates and thresholds are subject to UAE Federal Tax Authority guidelines.',
      'Review qualifying vs non-qualifying income streams annually.',
      'Establish disciplined monthly bookkeeping from the first invoice.',
    ],
  },
  {
    id: 'choosing-best-business-bank-uae',
    category: 'Banking Guidance',
    readTime: '5 min read',
    title: 'Choosing the Best Business Bank Account in the UAE',
    excerpt:
      'Compare digital vs traditional banking profiles and prepare the standard documents banks typically review.',
    intro:
      'Digital business accounts and traditional UAE banks each serve different operating models, client geographies, and documentation profiles. Selecting the right fit starts with matching your transaction profile to a bank’s appetite.',
    sections: [
      {
        heading: 'Digital banks for agile service founders',
        body: 'Platforms such as Wio Business and Mashreq NeoBiz are frequently considered by freelancers, digital consultancies, and lean SMEs seeking modern mobile workflows and streamlined digital onboarding.',
      },
      {
        heading: 'Traditional banks for complex or high-volume trade',
        body: 'Established institutions such as RAKBANK and Emirates NBD often suit trading companies, multi-currency enterprises, and businesses that value dedicated relationship management and broader commercial credit facilities.',
      },
      {
        heading: 'Always verify current bank terms directly',
        body: 'Onboarding timelines and minimum balance requirements vary by bank; verify current terms directly with each bank. Final decisions rest solely with the bank after its internal compliance review.',
      },
    ],
    takeaways: [
      'Match bank type to your client geographies and monthly turnover.',
      'Prepare a crisp business summary and source-of-funds explanation.',
      'Account approval is decided solely by each bank’s compliance team.',
    ],
  },
  {
    id: 'free-zone-vs-mainland-decision-guide',
    category: 'Comparison',
    readTime: '4 min read',
    title: 'Free Zone vs Mainland: Practical Decision Guide',
    excerpt:
      'Understand local market access, office requirements, and tax considerations side by side.',
    intro:
      'Choosing between a Dubai Mainland structure and a Free Zone comes down to three practical dimensions: where your customers sit, how flexible your workspace needs to be, and how you expect your team and revenue to scale.',
    sections: [
      {
        heading: 'When Mainland tends to fit better',
        body: 'Mainland structures suit businesses selling directly into the UAE local market, bidding on government tenders, opening physical storefronts, or planning larger local teams across Dubai.',
      },
      {
        heading: 'When a Free Zone tends to fit better',
        body: 'Free zones often suit B2B consultancies, software firms, holding structures, and international trading models that primarily serve overseas clients or other free zone businesses and prefer flexible initial office commitments.',
      },
      {
        heading: 'Shortlisting specific zones',
        body: 'Options such as Meydan, IFZA, RAKEZ, SHAMS, and DMCC each emphasize different activity scopes, community environments, and cost profiles. An independent advisor helps compare them objectively against your actual business plan.',
      },
    ],
    takeaways: [
      'Prioritize customer location over headline promotional pricing.',
      'Compare office flexibility alongside your two-year hiring outlook.',
      'Request a written comparison across at least two realistic options.',
    ],
  },
  {
    id: 'preparing-documents-uae-bank-account',
    category: 'Banking Readiness',
    readTime: '4 min read',
    title: 'Preparing Your Documents for a UAE Business Bank Account',
    excerpt:
      'How to structure your business overview, source-of-funds notes, and client profile before applying.',
    intro:
      'Most banking delays happen not because a business model is unsuitable, but because submitted packs are incomplete, inconsistent, or lack clear context about expected counterparties.',
    sections: [
      {
        heading: 'Core documentation checklist',
        body: 'Banks typically request a valid passport, entity records, recent proof of residential address, six months of personal bank statements, and a concise business plan outlining products or services and expected transaction volumes.',
      },
      {
        heading: 'Clarity on client regions and source of funds',
        body: 'Include a straightforward summary of top expected client countries, supplier jurisdictions, typical invoice sizes, and verifiable source-of-funds background. Consistent details across your website, deck, and application speed up review.',
      },
    ],
    takeaways: [
      'Gather six months of clean personal bank statements in advance.',
      'Keep activity descriptions consistent across your website and summary.',
      'List expected client and supplier countries clearly with realistic volumes.',
    ],
  },
];

export const ADVISORY_TEAM = [
  {
    id: 'adv_1',
    name: 'Tariq Al Mansoori',
    role: 'Business Strategist',
    bio: 'Advises founders on UAE market entry, structure comparisons, and feasibility planning.',
    photoUrl: '/assets/portraits/team-1.jpg',
  },
  {
    id: 'adv_2',
    name: 'Nadia Farooq',
    role: 'Tax Advisor',
    bio: 'Guides SMEs on UAE corporate tax planning, qualifying income rules, and VAT readiness.',
    photoUrl: '/assets/portraits/team-2.jpg',
  },
  {
    id: 'adv_3',
    name: 'Omar Siddiqui',
    role: 'Banking Advisor',
    bio: 'Helps clients compare digital and traditional banks and prepare clean documentation packs.',
    photoUrl: '/assets/portraits/team-3.jpg',
  },
];
