import { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Building2,
  Check,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Link2,
  Loader2,
  Navigation,
  Phone,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { DEFAULT_FOUNDER_REVIEWS, DEFAULT_TEAM_MEMBERS } from '../data/defaults';
import { auth, db } from '../lib/firebase';
import {
  buildMonogramAvatar,
  resolveReviewPortrait,
  resolveTeamPortrait,
} from '../lib/portraitAssets';
import type {
  BlogPost,
  CmsLandingConfig,
  FounderReviewItem,
  NavMenuItem,
  TeamMemberItem,
} from '../types/domain';

interface AdminCmsTabProps {
  cms: Omit<CmsLandingConfig, 'updatedAt'>;
  navMenuItems: NavMenuItem[];
  blogPosts: BlogPost[];
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

function normalizeOptionalUrl(value?: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function truncateUtf8(value: string, maxBytes: number): string {
  const encoder = new TextEncoder();
  if (encoder.encode(value).length <= maxBytes) return value;
  let result = '';
  let usedBytes = 0;
  for (const ch of value) {
    const chBytes = encoder.encode(ch).length;
    if (usedBytes + chBytes > maxBytes) break;
    result += ch;
    usedBytes += chBytes;
  }
  return result;
}

function formatFirestoreWriteError(err: unknown, path: string): string {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const email = auth.currentUser?.email || 'not signed in';
  const verified = Boolean(auth.currentUser?.emailVerified);

  console.error('Firestore Error:', {
    error: rawMessage,
    code,
    path,
    email,
    emailVerified: verified,
  });

  if (code === 'permission-denied' || rawMessage.toLowerCase().includes('permission')) {
    return `Permission denied while saving (signed in as ${email}, verified: ${verified}). Please sign out and sign back in, or confirm Firestore rules are deployed. Details: ${rawMessage}`;
  }
  if (
    code === 'invalid-argument' ||
    rawMessage.toLowerCase().includes('exceeds the maximum allowed size') ||
    rawMessage.toLowerCase().includes('too large')
  ) {
    return 'Total site settings size exceeded database limits. Try uploading fewer or smaller images and publish again.';
  }
  if (code === 'unavailable' || rawMessage.toLowerCase().includes('offline')) {
    return 'Network connection unavailable. Check your internet connection and click Publish again.';
  }
  return `Unable to publish settings: ${rawMessage}`;
}

async function diagnoseCmsPermissionError(
  err: unknown,
  payloadBytes: number,
  maxPhotoBytes: number,
  payload?: Record<string, unknown>
): Promise<string> {
  const baseMessage = formatFirestoreWriteError(err, 'cmsLanding/main');
  const rawMessage = err instanceof Error ? err.message : String(err);
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (code !== 'permission-denied' && !rawMessage.toLowerCase().includes('permission')) {
    return baseMessage;
  }

  let tokenEmail = 'none';
  let tokenVerified = 'false';
  let ordersRead = 'untested';
  let adminDocStatus = 'untested';
  let cmsTouch = 'untested';

  try {
    if (auth.currentUser) {
      const tokenResult = await auth.currentUser.getIdTokenResult(true);
      tokenEmail = String(tokenResult.claims.email || auth.currentUser.email || 'none');
      tokenVerified = String(tokenResult.claims.email_verified ?? auth.currentUser.emailVerified);
    }
  } catch {
    tokenEmail = auth.currentUser?.email || 'token-err';
  }

  try {
    await getDocs(query(collection(db, 'orders'), limit(1)));
    ordersRead = 'ok';
  } catch (probeErr) {
    ordersRead = probeErr instanceof Error ? probeErr.message : 'denied';
  }

  try {
    if (auth.currentUser) {
      const adm = await getDoc(doc(db, 'admins', auth.currentUser.uid));
      adminDocStatus = adm.exists() ? 'exists' : 'missing';
    }
  } catch (probeErr) {
    adminDocStatus = probeErr instanceof Error ? probeErr.message : 'denied';
  }

  try {
    const existingCms = await getDoc(doc(db, 'cmsLanding', 'main'));
    if (!existingCms.exists()) {
      cmsTouch = 'doc-missing';
    } else {
      await updateDoc(doc(db, 'cmsLanding', 'main'), { updatedAt: serverTimestamp() });
      cmsTouch = 'ok';
    }
  } catch (probeErr) {
    cmsTouch = probeErr instanceof Error ? probeErr.message : 'denied';
  }

  const keyInfo = payload
    ? `keys=${Object.keys(payload).length} logo=${String(payload.logoDataUrl || '').length} fLogo=${String(payload.footerLogoDataUrl || '').length} fav=${String(payload.faviconDataUrl || '').length}`
    : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'unknown';
  const diagnosticSummary = `[diag host=${host} project=${firebaseConfig.projectId} db=${firebaseConfig.firestoreDatabaseId} tokenEmail=${tokenEmail} tokenVerified=${tokenVerified} ordersRead=${ordersRead} adminDoc=${adminDocStatus} cmsTouch=${cmsTouch} bytes=${payloadBytes} maxPhoto=${maxPhotoBytes} ${keyInfo}]`;
  console.error('CMS Publish Diagnostic:', diagnosticSummary, payload);
  return `${baseMessage} ${diagnosticSummary}`;
}

async function processUploadedAsset(
  file: File,
  maxWidth: number,
  maxHeight: number,
  maxChars: number,
  preserveAlpha = true
): Promise<string> {
  if (file.type === 'image/svg+xml') {
    const svgText = await file.text();
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
    if (encoded.length > maxChars) {
      throw new Error('SVG file is too large. Please upload a compact SVG under 60KB.');
    }
    return encoded;
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        reject(new Error('Unsupported or corrupted image file. Please try PNG, JPG, or WebP.'));
      img.onload = () => {
        const baseScale = Math.min(1, maxWidth / Math.max(1, img.width), maxHeight / Math.max(1, img.height));
        const scaleFactors = [1, 0.85, 0.72, 0.58];

        for (const factor of scaleFactors) {
          const targetW = Math.max(16, Math.round(img.width * baseScale * factor));
          const targetH = Math.max(16, Math.round(img.height * baseScale * factor));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Browser image processor unavailable.'));
            return;
          }

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          if (!preserveAlpha) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, targetW, targetH);
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);

          const attempts: Array<{ mime: string; quality?: number }> = preserveAlpha
            ? [
                { mime: 'image/png' },
                { mime: 'image/webp', quality: 0.94 },
                { mime: 'image/webp', quality: 0.86 },
                { mime: 'image/webp', quality: 0.76 },
                { mime: 'image/jpeg', quality: 0.88 },
              ]
            : [
                { mime: 'image/webp', quality: 0.92 },
                { mime: 'image/jpeg', quality: 0.90 },
                { mime: 'image/webp', quality: 0.85 },
                { mime: 'image/jpeg', quality: 0.82 },
                { mime: 'image/webp', quality: 0.76 },
                { mime: 'image/jpeg', quality: 0.74 },
              ];

          for (const attempt of attempts) {
            const candidate =
              attempt.quality !== undefined
                ? canvas.toDataURL(attempt.mime, attempt.quality)
                : canvas.toDataURL(attempt.mime);
            if (candidate && candidate.length <= maxChars) {
              resolve(candidate);
              return;
            }
          }
        }

        reject(
          new Error(
            'Image is still too large after compression. Please choose a smaller PNG, JPG, or WebP image.'
          )
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AdminCmsTab({ cms, navMenuItems, blogPosts }: AdminCmsTabProps) {
  const [form, setForm] = useState(cms);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const dirtyRef = useRef(false);

  const [savingLanding, setSavingLanding] = useState(false);
  const [landingSavedToast, setLandingSavedToast] = useState(false);
  const [assetError, setAssetError] = useState('');
  const [uploadSuccessNote, setUploadSuccessNote] = useState('');

  // Header Navbar Menu Editor State
  const [showNavModal, setShowNavModal] = useState(false);
  const [editingNavItem, setEditingNavItem] = useState<NavMenuItem | null>(null);
  const [navLabel, setNavLabel] = useState('');
  const [navSlug, setNavSlug] = useState('');
  const [navOrder, setNavOrder] = useState(6);
  const [navVisible, setNavVisible] = useState(true);
  const [navPageTitle, setNavPageTitle] = useState('');
  const [navPageSubtitle, setNavPageSubtitle] = useState('');
  const [navPageBody, setNavPageBody] = useState('');
  const [navCtaLabel, setNavCtaLabel] = useState('');
  const [savingNav, setSavingNav] = useState(false);

  // Blog editor state
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [showPostForm, setShowPostForm] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postCategory, setPostCategory] = useState('Banking & Compliance');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postReadTime, setPostReadTime] = useState(4);
  const [postAuthor, setPostAuthor] = useState('Tariq Al Mansoori');
  const [postStatus, setPostStatus] = useState<'draft' | 'published'>('published');
  const [savingPost, setSavingPost] = useState(false);

  useEffect(() => {
    if (!dirtyRef.current) {
      setForm(cms);
    }
  }, [cms]);

  function updateForm(
    updater:
      | Omit<CmsLandingConfig, 'updatedAt'>
      | ((prev: Omit<CmsLandingConfig, 'updatedAt'>) => Omit<CmsLandingConfig, 'updatedAt'>)
  ) {
    dirtyRef.current = true;
    setHasUnsavedChanges(true);
    setLandingSavedToast(false);
    setForm(updater);
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setAssetError('');
    setUploadSuccessNote('');
    try {
      const dataUrl = await processUploadedAsset(file, 640, 200, 135000, true);
      updateForm((prev) => ({ ...prev, logoDataUrl: dataUrl }));
      setUploadSuccessNote('Header logo loaded. Click "Publish All Site Settings" to make it live.');
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : 'Unable to upload logo.');
    }
  }

  async function handleFooterLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setAssetError('');
    setUploadSuccessNote('');
    try {
      const dataUrl = await processUploadedAsset(file, 640, 200, 135000, true);
      updateForm((prev) => ({ ...prev, footerLogoDataUrl: dataUrl }));
      setUploadSuccessNote('Footer logo loaded. Click "Publish All Site Settings" to make it live.');
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : 'Unable to upload footer logo.');
    }
  }

  async function handleFaviconUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setAssetError('');
    setUploadSuccessNote('');
    try {
      const dataUrl = await processUploadedAsset(file, 128, 128, 65000, true);
      updateForm((prev) => ({ ...prev, faviconDataUrl: dataUrl }));
      setUploadSuccessNote('Favicon loaded. Click "Publish All Site Settings" to make it live.');
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : 'Unable to upload favicon.');
    }
  }

  async function handleReviewPhotoUpload(index: number, e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setAssetError('');
    setUploadSuccessNote('');
    try {
      const dataUrl = await processUploadedAsset(file, 320, 320, 55000, false);
      updateForm((prev) => {
        const next = [...(prev.founderReviews || DEFAULT_FOUNDER_REVIEWS)];
        next[index] = { ...next[index], photoUrl: dataUrl };
        return { ...prev, founderReviews: next };
      });
      setUploadSuccessNote(
        `Reviewer photo #${index + 1} ready. Click "Publish All Site Settings" to save.`
      );
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : 'Unable to upload reviewer photo.');
    }
  }

  async function handleTeamPhotoUpload(index: number, e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setAssetError('');
    setUploadSuccessNote('');
    try {
      const dataUrl = await processUploadedAsset(file, 720, 720, 72000, false);
      updateForm((prev) => {
        const next = [...(prev.teamMembers || DEFAULT_TEAM_MEMBERS)];
        next[index] = { ...next[index], photoUrl: dataUrl };
        return { ...prev, teamMembers: next };
      });
      setUploadSuccessNote(
        `Team photo #${index + 1} ready. Click "Publish All Site Settings" to save.`
      );
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : 'Unable to upload team member photo.');
    }
  }

  async function handleSaveLanding(e: React.FormEvent) {
    e.preventDefault();
    setSavingLanding(true);
    setLandingSavedToast(false);
    setAssetError('');
    setUploadSuccessNote('');

    const cleanHeadline = truncateUtf8((form.heroHeadline || '').trim(), 160);
    const cleanSubheadline = truncateUtf8((form.heroSubheadline || '').trim(), 320);
    const cleanWhatsapp = truncateUtf8((form.whatsappNumber || '').trim(), 32);
    const cleanPhoneDisplay = truncateUtf8(
      (form.phoneDisplay && form.phoneDisplay !== 'WhatsApp Desk'
        ? form.phoneDisplay
        : '+971 52 732 9994'
      ).trim(),
      32
    );
    const cleanSiteName = truncateUtf8((form.siteName || 'venturezoneuae.com').trim(), 100);

    if (cleanHeadline.length < 5) {
      setAssetError('Hero H1 Headline must be at least 5 characters.');
      setSavingLanding(false);
      return;
    }
    if (cleanSubheadline.length < 5) {
      setAssetError('Hero Subheadline must be at least 5 characters.');
      setSavingLanding(false);
      return;
    }
    if (cleanWhatsapp.length < 6) {
      setAssetError('WhatsApp Advisory Number must be at least 6 digits.');
      setSavingLanding(false);
      return;
    }
    if (cleanPhoneDisplay.length < 4) {
      setAssetError('Header Click-to-Call Phone must be at least 4 characters.');
      setSavingLanding(false);
      return;
    }
    if (cleanSiteName.length < 2) {
      setAssetError('Website / Brand Name must be at least 2 characters.');
      setSavingLanding(false);
      return;
    }

    const zeroVisaPrice = Number(form.zeroVisaPriceAed);
    const oneVisaPrice = Number(form.oneVisaPriceAed);
    const mainlandPrice = Number(form.mainlandPriceAed);
    if (
      !Number.isFinite(zeroVisaPrice) ||
      zeroVisaPrice < 1000 ||
      zeroVisaPrice > 500000 ||
      !Number.isFinite(oneVisaPrice) ||
      oneVisaPrice < 1000 ||
      oneVisaPrice > 500000 ||
      !Number.isFinite(mainlandPrice) ||
      mainlandPrice < 1000 ||
      mainlandPrice > 500000
    ) {
      setAssetError('Package base prices (Zero-Visa, 1-Visa, Mainland) must be between AED 1,000 and 500,000.');
      setSavingLanding(false);
      return;
    }

    const sanitizedReviews: FounderReviewItem[] = (form.founderReviews || [])
      .slice(0, 8)
      .map((rev, idx) => {
        const cleanQuote = truncateUtf8((rev.quote || '').trim(), 500);
        return {
          id: truncateUtf8((rev.id || `rev_${idx + 1}`).trim(), 64) || `rev_${idx + 1}`,
          name: truncateUtf8((rev.name || '').trim(), 100) || `Founder ${idx + 1}`,
          companyRole:
            truncateUtf8((rev.companyRole || '').trim(), 120) || 'UAE Business Owner',
          rating: Math.max(1, Math.min(5, Math.round(Number(rev.rating) || 5))),
          quote: cleanQuote.length >= 3 ? cleanQuote : 'Verified UAE setup client.',
          photoUrl: truncateUtf8(
            (rev.photoUrl || '/assets/portraits/review-1.jpg').trim(),
            76000
          ),
          dateLabel: truncateUtf8((rev.dateLabel || '').trim(), 60),
        };
      });

    const sanitizedTeam: TeamMemberItem[] = (form.teamMembers || [])
      .slice(0, 8)
      .map((member, idx) => ({
        id: truncateUtf8((member.id || `team_${idx + 1}`).trim(), 64) || `team_${idx + 1}`,
        name: truncateUtf8((member.name || '').trim(), 100) || `Advisor ${idx + 1}`,
        role:
          truncateUtf8((member.role || '').trim(), 120) || 'UAE Business Setup Advisor',
        bio: truncateUtf8((member.bio || '').trim(), 400),
        photoUrl: truncateUtf8(
          (member.photoUrl || '/assets/portraits/team-1.jpg').trim(),
          76000
        ),
      }));

    const payload = {
      heroHeadline: cleanHeadline,
      heroSubheadline: cleanSubheadline,
      whatsappNumber: cleanWhatsapp,
      phoneDisplay: cleanPhoneDisplay,
      googleRatingScore: truncateUtf8((form.googleRatingScore || '4.9/5').trim(), 16) || '4.9/5',
      googleReviewCount:
        truncateUtf8((form.googleReviewCount || '300+ Founders').trim(), 32) || '300+ Founders',
      googleProfileUrl: truncateUtf8(normalizeOptionalUrl(form.googleProfileUrl), 400),
      showGoogleReviews: form.showGoogleReviews ?? true,
      founderReviews: sanitizedReviews,
      showCompanyCredentials: form.showCompanyCredentials ?? true,
      companyYearsInBusiness: truncateUtf8((form.companyYearsInBusiness || '').trim(), 80),
      companyOfficeAddress: truncateUtf8((form.companyOfficeAddress || '').trim(), 240),
      companyTradeLicense: truncateUtf8((form.companyTradeLicense || '').trim(), 100),
      companyStory: truncateUtf8((form.companyStory || '').trim(), 600),
      teamMembers: sanitizedTeam,
      zeroVisaPriceAed: zeroVisaPrice,
      oneVisaPriceAed: oneVisaPrice,
      mainlandPriceAed: mainlandPrice,
      promoNotice: truncateUtf8((form.promoNotice || '').trim(), 180),
      siteName: cleanSiteName,
      logoDataUrl: truncateUtf8(form.logoDataUrl || '', 180000),
      footerLogoDataUrl: truncateUtf8(form.footerLogoDataUrl || '', 180000),
      faviconDataUrl: truncateUtf8(form.faviconDataUrl || '', 90000),
      socialLinkedin: truncateUtf8(normalizeOptionalUrl(form.socialLinkedin), 300),
      socialInstagram: truncateUtf8(normalizeOptionalUrl(form.socialInstagram), 300),
      socialX: truncateUtf8(normalizeOptionalUrl(form.socialX), 300),
      socialYoutube: truncateUtf8(normalizeOptionalUrl(form.socialYoutube), 300),
      socialFacebook: truncateUtf8(normalizeOptionalUrl(form.socialFacebook), 300),
    };

    const estimatedBytes = new Blob([JSON.stringify(payload)]).size;
    if (estimatedBytes > 980000) {
      setAssetError(
        'Combined uploaded images exceed the 1MB document limit. Remove or compress one or two images and try again.'
      );
      setSavingLanding(false);
      return;
    }

    try {
      if (auth.currentUser) {
        await auth.currentUser.getIdToken(true);
      }
      await setDoc(doc(db, 'cmsLanding', 'main'), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      dirtyRef.current = false;
      setHasUnsavedChanges(false);
      setForm(payload);
      setLandingSavedToast(true);
      setTimeout(() => setLandingSavedToast(false), 3500);
    } catch (err) {
      const maxPhotoBytes = Math.max(
        0,
        ...sanitizedReviews.map((r) => r.photoUrl.length),
        ...sanitizedTeam.map((t) => t.photoUrl.length)
      );
      const diagnosticMessage = await diagnoseCmsPermissionError(
        err,
        estimatedBytes,
        maxPhotoBytes,
        payload
      );
      setAssetError(diagnosticMessage);
    } finally {
      setSavingLanding(false);
    }
  }

  // Header Navbar Menu CRUD
  function openNewNavItem() {
    setEditingNavItem(null);
    setNavLabel('');
    setNavSlug('');
    setNavOrder(navMenuItems.length + 1);
    setNavVisible(true);
    setNavPageTitle('');
    setNavPageSubtitle('');
    setNavPageBody('');
    setNavCtaLabel('Calculate My Setup Cost');
    setShowNavModal(true);
  }

  function openEditNavItem(item: NavMenuItem) {
    setEditingNavItem(item);
    setNavLabel(item.label);
    setNavSlug(item.slug);
    setNavOrder(item.order);
    setNavVisible(item.visible);
    setNavPageTitle(item.pageTitle);
    setNavPageSubtitle(item.pageSubtitle || '');
    setNavPageBody(item.pageBody || '');
    setNavCtaLabel(item.ctaLabel || '');
    setShowNavModal(true);
  }

  async function handleSaveNavItem(e: React.FormEvent) {
    e.preventDefault();
    setSavingNav(true);
    const cleanLabel = navLabel.trim().slice(0, 40);
    const cleanSlug =
      editingNavItem?.isBuiltIn
        ? editingNavItem.slug
        : slugify(navSlug || cleanLabel) || `page-${Date.now()}`;
    const docId = editingNavItem ? editingNavItem.id : `nav_${cleanSlug}_${Date.now()}`;

    try {
      if (editingNavItem) {
        await updateDoc(doc(db, 'navMenuItems', editingNavItem.id), {
          label: cleanLabel,
          slug: cleanSlug,
          order: Number(navOrder),
          visible: navVisible,
          pageTitle: navPageTitle.trim().slice(0, 160),
          pageSubtitle: navPageSubtitle.trim().slice(0, 400),
          pageBody: navPageBody.trim().slice(0, 12000),
          ctaLabel: navCtaLabel.trim().slice(0, 60),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'navMenuItems', docId), {
          id: docId,
          label: cleanLabel,
          slug: cleanSlug,
          order: Number(navOrder),
          visible: navVisible,
          isBuiltIn: false,
          pageTitle: navPageTitle.trim().slice(0, 160),
          pageSubtitle: navPageSubtitle.trim().slice(0, 400),
          pageBody: navPageBody.trim().slice(0, 12000),
          ctaLabel: navCtaLabel.trim().slice(0, 60),
          updatedAt: serverTimestamp(),
        });
      }
      setShowNavModal(false);
    } catch (err) {
      setAssetError(formatFirestoreWriteError(err, `navMenuItems/${docId}`));
    } finally {
      setSavingNav(false);
    }
  }

  async function handleToggleNavVisibility(item: NavMenuItem) {
    try {
      await updateDoc(doc(db, 'navMenuItems', item.id), {
        visible: !item.visible,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setAssetError(formatFirestoreWriteError(err, `navMenuItems/${item.id}`));
    }
  }

  async function handleDeleteNavItem(item: NavMenuItem) {
    if (item.isBuiltIn) return;
    try {
      await deleteDoc(doc(db, 'navMenuItems', item.id));
    } catch (err) {
      setAssetError(formatFirestoreWriteError(err, `navMenuItems/${item.id}`));
    }
  }

  // Blog CRUD
  function openNewPost() {
    setEditingPostId(null);
    setPostTitle('');
    setPostCategory('Banking & Compliance');
    setPostExcerpt('');
    setPostContent('');
    setPostReadTime(4);
    setPostAuthor('Tariq Al Mansoori');
    setPostStatus('published');
    setShowPostForm(true);
  }

  function openEditPost(post: BlogPost) {
    setEditingPostId(post.id);
    setPostTitle(post.title);
    setPostCategory(post.category);
    setPostExcerpt(post.excerpt);
    setPostContent(post.content);
    setPostReadTime(post.readTimeMinutes);
    setPostAuthor(post.authorName);
    setPostStatus(post.status);
    setShowPostForm(true);
  }

  async function handleSavePost(e: React.FormEvent) {
    e.preventDefault();
    setSavingPost(true);
    const slug = slugify(postTitle) || `guide-${Date.now()}`;

    try {
      if (editingPostId) {
        await updateDoc(doc(db, 'blogPosts', editingPostId), {
          title: postTitle.trim().slice(0, 180),
          slug,
          category: postCategory.trim().slice(0, 60),
          excerpt: postExcerpt.trim().slice(0, 400),
          content: postContent.trim().slice(0, 15000),
          readTimeMinutes: Number(postReadTime),
          authorName: postAuthor.trim().slice(0, 80),
          status: postStatus,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'blogPosts'), {
          title: postTitle.trim().slice(0, 180),
          slug,
          category: postCategory.trim().slice(0, 60),
          excerpt: postExcerpt.trim().slice(0, 400),
          content: postContent.trim().slice(0, 15000),
          readTimeMinutes: Number(postReadTime),
          authorName: postAuthor.trim().slice(0, 80),
          status: postStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setShowPostForm(false);
    } catch (err) {
      setAssetError(formatFirestoreWriteError(err, 'blogPosts'));
    } finally {
      setSavingPost(false);
    }
  }

  async function handleDeletePost(postId: string) {
    try {
      await deleteDoc(doc(db, 'blogPosts', postId));
    } catch (err) {
      setAssetError(formatFirestoreWriteError(err, `blogPosts/${postId}`));
    }
  }

  return (
    <div className="space-y-6">
      {/* Row 1: Branding, Socials, and Landing Copy */}
      <form
        noValidate
        onSubmit={handleSaveLanding}
        className="space-y-6 rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#111827]">
              Brand Logo, Favicon, Social Media &amp; Landing Page CMS
            </h3>
            <p className="text-xs text-slate-500">
              Upload your company logo &amp; favicon, configure footer social links, and update live
              pricing &amp; copy.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {hasUnsavedChanges && !landingSavedToast && (
              <span className="text-xs font-semibold text-amber-700">
                Unsaved changes — click Publish
              </span>
            )}
            {landingSavedToast && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#008A72]">
                <Check className="h-4 w-4" />
                <span>Saved &amp; Live</span>
              </span>
            )}
            <button
              type="submit"
              disabled={savingLanding}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#ff0031] px-5 text-xs font-bold text-white hover:bg-[#D90029] disabled:opacity-60"
            >
              {savingLanding && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{savingLanding ? 'Publishing...' : 'Publish All Site Settings'}</span>
            </button>
          </div>
        </div>

        {assetError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            {assetError}
          </div>
        )}
        {uploadSuccessNote && !assetError && (
          <div className="rounded-lg border border-[#00b294]/30 bg-[#00b294]/10 px-4 py-2.5 text-xs font-medium text-[#00705C]">
            {uploadSuccessNote}
          </div>
        )}

        {/* Website / Brand Name + Private Admin URL Notice */}
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-[#FAFAFB] p-4 md:grid-cols-12">
          <div className="md:col-span-7">
            <label className="mb-1 block text-xs font-bold text-[#111827]">
              Website / Brand Name (Synced to Header, Footer &amp; All Legal Pages)
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={form.siteName || 'venturezoneuae.com'}
              onChange={(e) => updateForm({ ...form, siteName: e.target.value })}
              placeholder="e.g. venturezoneuae.com"
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-[#111827]"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Updating this automatically updates your website name across Privacy Policy, Terms of
              Service, Refund Policy, and Legal Disclaimer pages.
            </p>
          </div>
          <div className="flex flex-col justify-center rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 md:col-span-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Private Admin Portal URL
            </span>
            <span className="mt-1 font-mono text-xs font-semibold text-[#ff0031]">
              {window.location.origin}/#admin
            </span>
            <span className="mt-0.5 text-[11px] text-slate-500">
              Hidden from the public footer. Bookmark this URL for direct admin login.
            </span>
          </div>
        </div>

        {/* Branding Upload Section: Header Logo + Footer Logo + Favicon */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Header Logo Upload */}
          <div className="rounded-xl border border-slate-200 bg-[#FAFAFB] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#111827]">Header Logo (Light)</span>
              {form.logoDataUrl && form.logoDataUrl !== '/assets/aistudio/Venture-Zone-Logo_0a72a1ee.png' && (
                <button
                  type="button"
                  onClick={() =>
                    updateForm({ ...form, logoDataUrl: '/assets/aistudio/Venture-Zone-Logo_0a72a1ee.png' })
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#ff0031]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Light navbar logo (PNG, SVG, JPG, or WebP).
            </p>
            <div className="mt-3 flex items-center gap-3">
              <div className="flex h-12 w-32 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white px-2">
                <img
                  src={form.logoDataUrl || '/assets/aistudio/Venture-Zone-Logo_0a72a1ee.png'}
                  alt="Header logo preview"
                  className={
                    form.logoDataUrl?.startsWith('data:')
                      ? 'max-h-10 w-auto max-w-full object-contain'
                      : 'h-24 w-auto max-w-full object-contain contrast-[1.06] saturate-[1.15]'
                  }
                />
              </div>
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#111827] hover:border-[#00b294] hover:text-[#008A72]">
                <ImagePlus className="h-4 w-4 text-[#00b294]" />
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {/* Footer Logo Upload (Dark Background) */}
          <div className="rounded-xl border border-slate-200 bg-[#FAFAFB] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#111827]">Footer Logo (Dark)</span>
              {form.footerLogoDataUrl &&
                form.footerLogoDataUrl !== '/assets/aistudio/Venture-Zone-Logos-white_949ee09f.png' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateForm({
                        ...form,
                        footerLogoDataUrl: '/assets/aistudio/Venture-Zone-Logos-white_949ee09f.png',
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#ff0031]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                )}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              White/light transparent logo for dark footer.
            </p>
            <div className="mt-3 flex items-center gap-3">
              <div className="flex h-12 w-32 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-800 bg-[#0B0F17] px-2.5">
                <img
                  src={
                    form.footerLogoDataUrl ||
                    '/assets/aistudio/Venture-Zone-Logos-white_949ee09f.png'
                  }
                  alt="Footer logo preview"
                  className="h-9 w-auto max-w-full object-contain"
                />
              </div>
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#111827] hover:border-[#00b294] hover:text-[#008A72]">
                <ImagePlus className="h-4 w-4 text-[#00b294]" />
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleFooterLogoUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {/* Favicon Upload */}
          <div className="rounded-xl border border-slate-200 bg-[#FAFAFB] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#111827]">Browser Favicon</span>
              {form.faviconDataUrl && form.faviconDataUrl !== '/assets/aistudio/Logo-icon_e4a5711a.png' && (
                <button
                  type="button"
                  onClick={() =>
                    updateForm({ ...form, faviconDataUrl: '/assets/aistudio/Logo-icon_e4a5711a.png' })
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#ff0031]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Square icon (64×64px) for browser tab.
            </p>
            <div className="mt-3 flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                <img
                  src={form.faviconDataUrl || '/assets/aistudio/Logo-icon_e4a5711a.png'}
                  alt="Favicon preview"
                  className="h-8 w-8 object-contain"
                />
              </div>
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#111827] hover:border-[#00b294] hover:text-[#008A72]">
                <ImagePlus className="h-4 w-4 text-[#00b294]" />
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
                  onChange={handleFaviconUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Social Media Links (Displayed in Footer) */}
        <div className="rounded-xl border border-slate-200 bg-[#FAFAFB] p-4">
          <div className="mb-3 flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[#ff0031]" />
            <h4 className="text-xs font-bold text-[#111827]">
              Footer Social Media Links (Leave blank to hide platform)
            </h4>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                LinkedIn URL
              </label>
              <input
                type="url"
                value={form.socialLinkedin || ''}
                onChange={(e) => updateForm({ ...form, socialLinkedin: e.target.value })}
                placeholder="https://linkedin.com/company/..."
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Instagram URL
              </label>
              <input
                type="url"
                value={form.socialInstagram || ''}
                onChange={(e) => updateForm({ ...form, socialInstagram: e.target.value })}
                placeholder="https://instagram.com/..."
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                X (Twitter) URL
              </label>
              <input
                type="url"
                value={form.socialX || ''}
                onChange={(e) => updateForm({ ...form, socialX: e.target.value })}
                placeholder="https://x.com/..."
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                YouTube URL
              </label>
              <input
                type="url"
                value={form.socialYoutube || ''}
                onChange={(e) => updateForm({ ...form, socialYoutube: e.target.value })}
                placeholder="https://youtube.com/@..."
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Facebook URL
              </label>
              <input
                type="url"
                value={form.socialFacebook || ''}
                onChange={(e) => updateForm({ ...form, socialFacebook: e.target.value })}
                placeholder="https://facebook.com/..."
                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Hero Copy, Contact & Package Base Prices */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Hero H1 Headline
              </label>
              <input
                type="text"
                required
                minLength={5}
                maxLength={160}
                value={form.heroHeadline}
                onChange={(e) => updateForm({ ...form, heroHeadline: e.target.value })}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Hero Subheadline
              </label>
              <textarea
                rows={2}
                required
                minLength={5}
                maxLength={320}
                value={form.heroSubheadline}
                onChange={(e) => updateForm({ ...form, heroSubheadline: e.target.value })}
                className="w-full rounded-lg border border-slate-300 p-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Conversion Promo Notice
              </label>
              <input
                type="text"
                maxLength={180}
                value={form.promoNotice || ''}
                onChange={(e) => updateForm({ ...form, promoNotice: e.target.value })}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Phone className="h-3.5 w-3.5 text-[#ff0031]" />
                  <span>Header Click-to-Call Phone</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={32}
                  value={form.phoneDisplay === 'WhatsApp Desk' ? '+971 52 732 9994' : form.phoneDisplay}
                  onChange={(e) => updateForm({ ...form, phoneDisplay: e.target.value })}
                  placeholder="+971 52 732 9994"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  WhatsApp Advisory Number (Digits Only)
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  maxLength={32}
                  value={form.whatsappNumber}
                  onChange={(e) => updateForm({ ...form, whatsappNumber: e.target.value })}
                  placeholder="971527329994"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Zero-Visa (AED)
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  value={form.zeroVisaPriceAed}
                  onChange={(e) =>
                    updateForm({ ...form, zeroVisaPriceAed: Number(e.target.value) })
                  }
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  1-Visa (AED)
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  value={form.oneVisaPriceAed}
                  onChange={(e) =>
                    updateForm({ ...form, oneVisaPriceAed: Number(e.target.value) })
                  }
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mainland (AED)
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  value={form.mainlandPriceAed}
                  onChange={(e) =>
                    updateForm({ ...form, mainlandPriceAed: Number(e.target.value) })
                  }
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Google Business Profile & Founder Reviews CMS */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-[#FAFAFB] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 fill-[#ff0031] text-[#ff0031]" />
                <h4 className="font-display text-sm font-bold text-[#111827]">
                  Google Business Profile &amp; Founder Testimonials
                </h4>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Link your verified Google Business Profile URL and customize founder reviews. Toggle
                off if you want to hide the rating claim &amp; reviews section.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#111827]">
              <input
                type="checkbox"
                checked={form.showGoogleReviews !== false}
                onChange={(e) => updateForm({ ...form, showGoogleReviews: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 accent-[#00b294]"
              />
              <span>Show Rating &amp; Reviews on Site</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-6">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Google Business Profile Link (Optional — Links Rating Badge to Google)
              </label>
              <input
                type="url"
                maxLength={400}
                value={form.googleProfileUrl || ''}
                onChange={(e) => updateForm({ ...form, googleProfileUrl: e.target.value })}
                placeholder="https://g.page/r/your-google-business-profile"
                className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"
              />
            </div>
            <div className="md:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Rating Score
              </label>
              <input
                type="text"
                required
                minLength={1}
                maxLength={16}
                value={form.googleRatingScore}
                onChange={(e) => updateForm({ ...form, googleRatingScore: e.target.value })}
                placeholder="4.9/5"
                className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs"
              />
            </div>
            <div className="md:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Review Count Label
              </label>
              <input
                type="text"
                required
                minLength={1}
                maxLength={32}
                value={form.googleReviewCount}
                onChange={(e) => updateForm({ ...form, googleReviewCount: e.target.value })}
                placeholder="300+ Founders"
                className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs font-bold text-[#111827]">
              Named Founder Testimonials ({(form.founderReviews || []).length}/8)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateForm({ ...form, founderReviews: DEFAULT_FOUNDER_REVIEWS })}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-600 hover:text-[#111827]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset Defaults</span>
              </button>
              <button
                type="button"
                disabled={(form.founderReviews || []).length >= 8}
                onClick={() =>
                  updateForm((prev) => ({
                    ...prev,
                    founderReviews: [
                      ...(prev.founderReviews || []),
                      {
                        id: `rev_${Date.now()}`,
                        name: 'New Client',
                        companyRole: 'Founder, Dubai Company',
                        rating: 5,
                        quote: 'Fast transparent setup with clear fee breakdown.',
                        photoUrl: '/assets/portraits/review-1.jpg',
                        dateLabel: 'Verified Client',
                      },
                    ],
                  }))
                }
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#111827] px-3 text-[11px] font-bold text-white hover:bg-[#ff0031] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Review</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {(form.founderReviews || []).map((rev, idx) => (
              <div
                key={rev.id || idx}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={resolveReviewPortrait(rev.photoUrl, rev.id, idx, rev.name)}
                      alt={rev.name}
                      onError={(e) => {
                        const avatar = buildMonogramAvatar(rev.name, '#ff0031');
                        if (e.currentTarget.src !== avatar) e.currentTarget.src = avatar;
                      }}
                      className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover object-top"
                    />
                    <label className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-[#FAFAFB] px-2.5 text-[11px] font-semibold text-[#111827] hover:border-[#00b294]">
                      <ImagePlus className="h-3.5 w-3.5 text-[#00b294]" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleReviewPhotoUpload(idx, e)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove review ${rev.name}`}
                    onClick={() =>
                      updateForm((prev) => ({
                        ...prev,
                        founderReviews: (prev.founderReviews || []).filter((_, i) => i !== idx),
                      }))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:border-[#ff0031] hover:text-[#ff0031]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    minLength={1}
                    maxLength={100}
                    value={rev.name}
                    onChange={(e) => {
                      const next = [...(form.founderReviews || [])];
                      next[idx] = { ...next[idx], name: e.target.value };
                      updateForm({ ...form, founderReviews: next });
                    }}
                    placeholder="Reviewer Name"
                    className="min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    required
                    minLength={1}
                    maxLength={120}
                    value={rev.companyRole}
                    onChange={(e) => {
                      const next = [...(form.founderReviews || [])];
                      next[idx] = { ...next[idx], companyRole: e.target.value };
                      updateForm({ ...form, founderReviews: next });
                    }}
                    placeholder="Role & Company"
                    className="min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    maxLength={60}
                    value={rev.dateLabel || ''}
                    onChange={(e) => {
                      const next = [...(form.founderReviews || [])];
                      next[idx] = { ...next[idx], dateLabel: e.target.value };
                      updateForm({ ...form, founderReviews: next });
                    }}
                    placeholder="Setup Type (e.g. 1-Visa)"
                    className="min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-xs sm:col-span-2"
                  />
                  <select
                    value={rev.rating}
                    onChange={(e) => {
                      const next = [...(form.founderReviews || [])];
                      next[idx] = { ...next[idx], rating: Number(e.target.value) };
                      updateForm({ ...form, founderReviews: next });
                    }}
                    className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Stars
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  rows={2}
                  required
                  minLength={3}
                  maxLength={500}
                  value={rev.quote}
                  onChange={(e) => {
                    const next = [...(form.founderReviews || [])];
                    next[idx] = { ...next[idx], quote: e.target.value };
                    updateForm({ ...form, founderReviews: next });
                  }}
                  placeholder="Client testimonial quote..."
                  className="w-full rounded-lg border border-slate-300 p-2 text-xs leading-relaxed"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Who's Behind the Company & Team Credentials CMS */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-[#FAFAFB] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#008A72]" />
                <h4 className="font-display text-sm font-bold text-[#111827]">
                  Who&apos;s Behind the Company (Years, Address, License &amp; Team)
                </h4>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Update your real company years in business, Dubai office address, optional trade
                license number, and leadership team photos.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#111827]">
              <input
                type="checkbox"
                checked={form.showCompanyCredentials !== false}
                onChange={(e) => updateForm({ ...form, showCompanyCredentials: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 accent-[#00b294]"
              />
              <span>Show Company &amp; Team Section</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Years in Business
              </label>
              <input
                type="text"
                maxLength={80}
                value={form.companyYearsInBusiness || ''}
                onChange={(e) => updateForm({ ...form, companyYearsInBusiness: e.target.value })}
                placeholder="e.g. 8+ Years in Dubai"
                className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Dubai Office Address
              </label>
              <input
                type="text"
                maxLength={240}
                value={form.companyOfficeAddress || ''}
                onChange={(e) => updateForm({ ...form, companyOfficeAddress: e.target.value })}
                placeholder="Boulevard Plaza Tower 1, Downtown Dubai"
                className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Trade License Number (Optional — leave blank to hide)
              </label>
              <input
                type="text"
                maxLength={100}
                value={form.companyTradeLicense || ''}
                onChange={(e) => updateForm({ ...form, companyTradeLicense: e.target.value })}
                placeholder="Optional DET / Free Zone License #"
                className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Company Background Summary
            </label>
            <textarea
              rows={2}
              maxLength={600}
              value={form.companyStory || ''}
              onChange={(e) => updateForm({ ...form, companyStory: e.target.value })}
              placeholder="Short leadership & compliance story shown above the team cards..."
              className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#111827]">
              <Users className="h-3.5 w-3.5 text-[#008A72]" />
              <span>Leadership &amp; Advisor Team ({(form.teamMembers || []).length}/8)</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateForm({ ...form, teamMembers: DEFAULT_TEAM_MEMBERS })}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-600 hover:text-[#111827]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset Defaults</span>
              </button>
              <button
                type="button"
                disabled={(form.teamMembers || []).length >= 8}
                onClick={() =>
                  updateForm((prev) => ({
                    ...prev,
                    teamMembers: [
                      ...(prev.teamMembers || []),
                      {
                        id: `team_${Date.now()}`,
                        name: 'Advisor Name',
                        role: 'Business Setup Specialist',
                        bio: 'Advises founders on UAE licensing, residency visas, and corporate banking.',
                        photoUrl: '/assets/portraits/team-1.jpg',
                      },
                    ],
                  }))
                }
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#00b294] px-3 text-[11px] font-bold text-white hover:bg-[#00967C] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Team Member</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {(form.teamMembers || []).map((member, idx) => (
              <div
                key={member.id || idx}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={resolveTeamPortrait(member.photoUrl, member.id, idx, member.name)}
                      alt={member.name}
                      onError={(e) => {
                        const avatar = buildMonogramAvatar(member.name, '#00b294');
                        if (e.currentTarget.src !== avatar) e.currentTarget.src = avatar;
                      }}
                      className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 object-cover object-top"
                    />
                    <label className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-[#FAFAFB] px-2.5 text-[11px] font-semibold text-[#111827] hover:border-[#00b294]">
                      <ImagePlus className="h-3.5 w-3.5 text-[#00b294]" />
                      <span>Photo</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleTeamPhotoUpload(idx, e)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove team member ${member.name}`}
                    onClick={() =>
                      updateForm((prev) => ({
                        ...prev,
                        teamMembers: (prev.teamMembers || []).filter((_, i) => i !== idx),
                      }))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:border-[#ff0031] hover:text-[#ff0031]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  required
                  minLength={1}
                  maxLength={100}
                  value={member.name}
                  onChange={(e) => {
                    const next = [...(form.teamMembers || [])];
                    next[idx] = { ...next[idx], name: e.target.value };
                    updateForm({ ...form, teamMembers: next });
                  }}
                  placeholder="Full Name"
                  className="min-h-[36px] w-full rounded-lg border border-slate-300 px-2.5 text-xs font-semibold"
                />
                <input
                  type="text"
                  required
                  minLength={1}
                  maxLength={120}
                  value={member.role}
                  onChange={(e) => {
                    const next = [...(form.teamMembers || [])];
                    next[idx] = { ...next[idx], role: e.target.value };
                    updateForm({ ...form, teamMembers: next });
                  }}
                  placeholder="Title / Role"
                  className="min-h-[36px] w-full rounded-lg border border-slate-300 px-2.5 text-xs"
                />
                <textarea
                  rows={2}
                  maxLength={400}
                  value={member.bio}
                  onChange={(e) => {
                    const next = [...(form.teamMembers || [])];
                    next[idx] = { ...next[idx], bio: e.target.value };
                    updateForm({ ...form, teamMembers: next });
                  }}
                  placeholder="Short advisor bio..."
                  className="w-full rounded-lg border border-slate-300 p-2 text-xs leading-relaxed"
                />
              </div>
            ))}
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-3">
            {assetError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                {assetError}
              </div>
            )}
            {uploadSuccessNote && !assetError && (
              <div className="rounded-lg border border-[#00b294]/30 bg-[#00b294]/10 px-4 py-2.5 text-xs font-medium text-[#00705C]">
                {uploadSuccessNote}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-end gap-3">
              {hasUnsavedChanges && !landingSavedToast && (
                <span className="text-xs font-semibold text-amber-700">
                  Unsaved changes — click Publish to update live site
                </span>
              )}
              {landingSavedToast && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#008A72]">
                  <Check className="h-4 w-4" />
                  <span>Saved &amp; Live</span>
                </span>
              )}
              <button
                type="submit"
                disabled={savingLanding}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#ff0031] px-5 text-xs font-bold text-white hover:bg-[#D90029] disabled:opacity-60"
              >
                {savingLanding && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{savingLanding ? 'Publishing...' : 'Publish All Site Settings'}</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Row 2: Header Navbar Menu Items & Blog Guides */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Header Navbar Menu & Page Content Manager */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 xl:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Navigation className="h-4 w-4 text-[#ff0031]" />
                <h3 className="font-display text-base font-bold text-[#111827]">
                  Header Navbar Menu &amp; Page Contents
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Add new header links or update labels, visibility, and page contents for Home, Free
                Zones, Mainland, Banking, and Guides.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewNavItem}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-[#111827] px-3.5 text-xs font-bold text-white hover:bg-[#ff0031]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Menu Item</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {navMenuItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-[#FAFAFB] p-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-slate-400">#{item.order}</span>
                    <span className="font-display font-bold text-[#111827]">{item.label}</span>
                    <span className="font-mono text-[11px] text-slate-500">/{item.slug}</span>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-slate-600">{item.pageTitle}</div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Toggle visibility for ${item.label}`}
                    onClick={() => handleToggleNavVisibility(item)}
                    className={`flex h-8 w-8 items-center justify-center rounded border bg-white ${
                      item.visible
                        ? 'border-slate-200 text-[#008A72]'
                        : 'border-slate-200 text-slate-400'
                    }`}
                  >
                    {item.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit ${item.label} menu and content`}
                    onClick={() => openEditNavItem(item)}
                    className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:text-[#111827]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  {!item.isBuiltIn && (
                    <button
                      type="button"
                      aria-label={`Delete ${item.label}`}
                      onClick={() => handleDeleteNavItem(item)}
                      className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:text-[#ff0031]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Blog / Founder Guides Manager */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 xl:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-[#111827]">
                Founder Guides &amp; Blog CMS ({blogPosts.length})
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Published guides display directly in the landing page &amp; Guides library.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewPost}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-[#00b294] px-3.5 text-xs font-bold text-white hover:bg-[#00967C]"
            >
              <Plus className="h-4 w-4" />
              <span>New Guide</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {blogPosts.map((post) => (
              <div
                key={post.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-[#FAFAFB] p-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span>{post.category}</span>
                    <span>·</span>
                    <span
                      className={`font-semibold ${
                        post.status === 'published' ? 'text-[#008A72]' : 'text-[#D97706]'
                      }`}
                    >
                      {post.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                    <span>·</span>
                    <span className="font-mono">{post.readTimeMinutes} min</span>
                  </div>
                  <h4 className="mt-1 truncate font-display text-sm font-bold text-[#111827]">
                    {post.title}
                  </h4>
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">{post.excerpt}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Edit ${post.title}`}
                    onClick={() => openEditPost(post)}
                    className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:text-[#111827]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${post.title}`}
                    onClick={() => handleDeletePost(post.id)}
                    className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:text-[#ff0031]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Header Navbar Menu Item Editor Modal */}
      {showNavModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 p-4">
          <form
            onSubmit={handleSaveNavItem}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h4 className="font-display text-lg font-bold text-[#111827]">
              {editingNavItem
                ? `Edit Menu Item: ${editingNavItem.label}`
                : 'Add New Header Navbar Menu Item'}
            </h4>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Navbar Label
                </label>
                <input
                  type="text"
                  required
                  minLength={1}
                  maxLength={40}
                  value={navLabel}
                  onChange={(e) => setNavLabel(e.target.value)}
                  placeholder="e.g. UAE Tax"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  URL Slug
                </label>
                <input
                  type="text"
                  disabled={Boolean(editingNavItem?.isBuiltIn)}
                  value={navSlug || slugify(navLabel)}
                  onChange={(e) => setNavSlug(slugify(e.target.value))}
                  placeholder="uae-tax"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-xs disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Sort Order
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={navOrder}
                  onChange={(e) => setNavOrder(Number(e.target.value))}
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Page Heading (H1)
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={160}
                value={navPageTitle}
                onChange={(e) => setNavPageTitle(e.target.value)}
                placeholder="Page hero heading displayed on this section"
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Page Intro / Subtitle
              </label>
              <textarea
                rows={2}
                maxLength={400}
                value={navPageSubtitle}
                onChange={(e) => setNavPageSubtitle(e.target.value)}
                placeholder="Concise introduction shown under the page heading..."
                className="w-full rounded-lg border border-slate-300 p-3 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Page Body Content
              </label>
              <textarea
                rows={5}
                maxLength={12000}
                value={navPageBody}
                onChange={(e) => setNavPageBody(e.target.value)}
                placeholder="Detailed section overview, bullet points, or regulatory details..."
                className="w-full rounded-lg border border-slate-300 p-3 text-xs leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Primary CTA Label
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={navCtaLabel}
                  onChange={(e) => setNavCtaLabel(e.target.value)}
                  placeholder="Calculate My Setup Cost"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-xs"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#111827]">
                  <input
                    type="checkbox"
                    checked={navVisible}
                    onChange={(e) => setNavVisible(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#ff0031]"
                  />
                  <span>Show item in header navbar</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNavModal(false)}
                className="min-h-[40px] rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingNav}
                className="min-h-[40px] rounded-lg bg-[#ff0031] px-4 text-xs font-bold text-white hover:bg-[#D90029]"
              >
                {savingNav ? 'Saving...' : 'Save Menu & Content'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Blog Editor Modal */}
      {showPostForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 p-4">
          <form
            onSubmit={handleSavePost}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h4 className="font-display text-lg font-bold text-[#111827]">
              {editingPostId ? 'Edit Regulatory Guide' : 'Publish New Regulatory Guide'}
            </h4>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Title</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={180}
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
                <input
                  type="text"
                  required
                  value={postCategory}
                  onChange={(e) => setPostCategory(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Author</label>
                <input
                  type="text"
                  required
                  value={postAuthor}
                  onChange={(e) => setPostAuthor(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={postStatus}
                  onChange={(e) => setPostStatus(e.target.value as 'draft' | 'published')}
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Excerpt (10–400 chars)
              </label>
              <textarea
                rows={2}
                required
                minLength={10}
                maxLength={400}
                value={postExcerpt}
                onChange={(e) => setPostExcerpt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Briefing Content
              </label>
              <textarea
                rows={6}
                required
                minLength={20}
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-3 text-xs leading-relaxed"
              />
            </div>
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-700">Read Time (min):</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={postReadTime}
                  onChange={(e) => setPostReadTime(Number(e.target.value))}
                  className="h-9 w-16 rounded border border-slate-300 px-2 font-mono text-xs"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowPostForm(false)}
                  className="min-h-[40px] rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPost}
                  className="min-h-[40px] rounded-lg bg-[#ff0031] px-4 text-xs font-bold text-white hover:bg-[#D90029]"
                >
                  {savingPost ? 'Saving...' : 'Save Article'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
