const assetModules = import.meta.glob('../assets/images/*.jpg', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

const TEAM_KEYS = [
  '../assets/images/team_managing_director_1796034202945.jpg',
  '../assets/images/team_legal_head_1796034202420.jpg',
  '../assets/images/omar_male_advisor_1796035365760.jpg',
];

const REVIEW_KEYS = [
  '../assets/images/reviewer_portrait_one_1796034204883.jpg',
  '../assets/images/reviewer_portrait_two_1796034221933.jpg',
  '../assets/images/reviewer_portrait_three_1796034223216.jpg',
  '../assets/images/reviewer_portrait_four_1796034223496.jpg',
  '../assets/images/reviewer_portrait_five_1796034224705.jpg',
];

const PATH_TO_MODULE_KEY: Record<string, string> = {
  '/assets/portraits/team-1.jpg': TEAM_KEYS[0],
  '/assets/portraits/team-2.jpg': TEAM_KEYS[1],
  '/assets/portraits/team-3.jpg': TEAM_KEYS[2],
  '/assets/portraits/review-1.jpg': REVIEW_KEYS[0],
  '/assets/portraits/review-2.jpg': REVIEW_KEYS[1],
  '/assets/portraits/review-3.jpg': REVIEW_KEYS[2],
  '/assets/portraits/review-4.jpg': REVIEW_KEYS[3],
  '/assets/portraits/review-5.jpg': REVIEW_KEYS[4],
  team_1: TEAM_KEYS[0],
  team_2: TEAM_KEYS[1],
  team_3: TEAM_KEYS[2],
  rev_1: REVIEW_KEYS[0],
  rev_2: REVIEW_KEYS[1],
  rev_3: REVIEW_KEYS[2],
  rev_4: REVIEW_KEYS[3],
  rev_5: REVIEW_KEYS[4],
};

export function buildMonogramAvatar(name = 'VZ', accentHex = '#00b294'): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : (parts[0]?.slice(0, 2) || 'VZ').toUpperCase();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#111827"/><stop offset="100%" stop-color="#1e293b"/></linearGradient></defs><rect width="240" height="240" fill="url(#g)"/><circle cx="195" cy="45" r="56" fill="${accentHex}" opacity="0.22"/><text x="120" y="134" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="76" font-weight="700" fill="#ffffff" letter-spacing="2">${initials}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function findBundledAsset(key?: string): string | undefined {
  if (!key) return undefined;
  if (assetModules[key]) return assetModules[key];
  const mappedKey = PATH_TO_MODULE_KEY[key];
  if (mappedKey && assetModules[mappedKey]) return assetModules[mappedKey];
  const fileName = key.split('/').pop();
  if (fileName) {
    const mappedByFile = PATH_TO_MODULE_KEY[`/assets/portraits/${fileName}`];
    if (mappedByFile && assetModules[mappedByFile]) return assetModules[mappedByFile];
  }
  return undefined;
}

export function resolveReviewPortrait(
  photoUrl?: string,
  id?: string,
  index = 0,
  name = 'Founder'
): string {
  const cleaned = photoUrl?.trim();
  const bundledFromUrl = findBundledAsset(cleaned);
  if (bundledFromUrl) return bundledFromUrl;

  if (
    cleaned &&
    (cleaned.startsWith('data:') || cleaned.startsWith('http://') || cleaned.startsWith('https://'))
  ) {
    return cleaned;
  }

  const bundledFromId = findBundledAsset(id) || assetModules[REVIEW_KEYS[index % REVIEW_KEYS.length]];
  if (bundledFromId) return bundledFromId;

  if (cleaned) return cleaned;
  return buildMonogramAvatar(name, '#ff0031');
}

export function resolveTeamPortrait(
  photoUrl?: string,
  id?: string,
  index = 0,
  name = 'Advisor'
): string {
  const cleaned = photoUrl?.trim();
  const bundledFromUrl = findBundledAsset(cleaned);
  if (bundledFromUrl) return bundledFromUrl;

  if (
    cleaned &&
    (cleaned.startsWith('data:') || cleaned.startsWith('http://') || cleaned.startsWith('https://'))
  ) {
    return cleaned;
  }

  const bundledFromId = findBundledAsset(id) || assetModules[TEAM_KEYS[index % TEAM_KEYS.length]];
  if (bundledFromId) return bundledFromId;

  if (cleaned) return cleaned;
  return buildMonogramAvatar(name, '#00b294');
}
