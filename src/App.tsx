/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {type FormEvent, useCallback, useEffect, useRef, useState} from 'react';
import {toPng} from 'html-to-image';
import {AnimatePresence, MotionConfig, motion} from 'motion/react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Moon,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
  X,
} from 'lucide-react';

type CardTheme = 'blue' | 'purple' | 'dark' | 'minimal';
type PreviewMode = 'draft' | 'verified';

interface VerifiedProfile {
  id: string;
  name: string;
  bio: string;
  image_url: string;
  theme?: CardTheme;
  bio_length: number;
  created_at: string;
}

interface ProfileApiResponse {
  status: 'success';
  message: string;
  profile: VerifiedProfile;
}

interface ProfileApiError {
  status?: 'error';
  error?: string;
  field?: 'name' | 'bio' | 'image_url' | 'theme' | 'body';
}

interface ToastItem {
  id: string;
  type: 'success' | 'error';
  message: string;
}

const MAX_BIO_LENGTH = 300;
const THEME_STORAGE_KEY = 'profilex-ui-mode';
const HERO_COVER_SRC = '/src/assets/images/profilex_card_cover_1797266788656.jpg';
const SAMPLE_NITHYA_PATH = '/src/assets/images/sample_avatar_nithya_1797266788652.jpg';
const SAMPLE_MEERA_PATH = '/src/assets/images/sample_avatar_arjun_1797266787994.jpg';

const DEFAULT_AVATAR_DATA_URL =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E0E7FF"/><stop offset="100%" stop-color="#EDE9FE"/></linearGradient><linearGradient id="fg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#2563EB"/><stop offset="100%" stop-color="#7C3AED"/></linearGradient></defs><rect width="240" height="240" rx="28" fill="url(#bg)"/><circle cx="120" cy="92" r="38" fill="url(#fg)" opacity="0.88"/><path d="M52 204c0-35.346 30.445-64 68-64s68 28.654 68 64" fill="url(#fg)" opacity="0.88"/></svg>',
  );

const CARD_THEMES: Array<{
  id: CardTheme;
  label: string;
  cardClass: string;
  bannerClass: string;
  avatarFrameClass: string;
  metaClass: string;
  bioClass: string;
  footerClass: string;
}> = [
  {
    id: 'blue',
    label: 'Blue',
    cardClass: 'bg-white text-slate-900 border border-blue-600/20',
    bannerClass: 'bg-gradient-to-r from-blue-700 via-blue-600 to-sky-500',
    avatarFrameClass: 'bg-white',
    metaClass: 'text-blue-700',
    bioClass: 'text-slate-700',
    footerClass: 'border-blue-600/10 text-slate-500',
  },
  {
    id: 'purple',
    label: 'Purple',
    cardClass: 'bg-white text-slate-900 border border-violet-600/20',
    bannerClass: 'bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-500',
    avatarFrameClass: 'bg-white',
    metaClass: 'text-violet-700',
    bioClass: 'text-slate-700',
    footerClass: 'border-violet-600/10 text-slate-500',
  },
  {
    id: 'dark',
    label: 'Dark',
    cardClass: 'bg-slate-900 text-slate-50 border border-slate-700/80',
    bannerClass: 'bg-gradient-to-r from-slate-800 via-indigo-950 to-indigo-700',
    avatarFrameClass: 'bg-slate-900',
    metaClass: 'text-blue-300',
    bioClass: 'text-slate-300',
    footerClass: 'border-slate-700/70 text-slate-400',
  },
  {
    id: 'minimal',
    label: 'Minimal',
    cardClass: 'bg-white text-slate-900 border border-slate-300',
    bannerClass: 'bg-gradient-to-b from-slate-100 to-slate-200',
    avatarFrameClass: 'bg-white',
    metaClass: 'text-slate-600',
    bioClass: 'text-slate-700',
    footerClass: 'border-slate-200 text-slate-500',
  },
];

function buildHttpsSampleUrl(relativePath: string): string {
  if (window.location.protocol === 'https:') {
    return `${window.location.origin}${relativePath}`;
  }
  return `https://example.com${relativePath}`;
}

async function setImageSrcAndWait(
  imgEl: HTMLImageElement,
  nextSrc: string,
): Promise<void> {
  if (imgEl.getAttribute('src') === nextSrc && imgEl.complete) {
    return;
  }
  await new Promise<void>((resolve) => {
    const done = () => {
      imgEl.removeEventListener('load', done);
      imgEl.removeEventListener('error', done);
      resolve();
    };
    imgEl.addEventListener('load', done, {once: true});
    imgEl.addEventListener('error', done, {once: true});
    imgEl.src = nextSrc;
    setTimeout(done, 1500);
  });
  if (typeof imgEl.decode === 'function') {
    await imgEl.decode().catch(() => undefined);
  }
}

async function copyTextSafely(text: string): Promise<void> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(text);
    return;
  }
  const temp = document.createElement('textarea');
  temp.value = text;
  temp.setAttribute('readonly', '');
  temp.style.position = 'fixed';
  temp.style.opacity = '0';
  document.body.appendChild(temp);
  temp.select();
  document.execCommand('copy');
  temp.remove();
}

async function resolveCorsSafeAvatarDataUrl(
  src: string,
): Promise<{dataUrl: string; usedFallback: boolean}> {
  if (!src || src.startsWith('data:')) {
    return {dataUrl: src || DEFAULT_AVATAR_DATA_URL, usedFallback: false};
  }
  try {
    const resp = await fetch(src, {mode: 'cors'});
    if (!resp.ok) throw new Error('Fetch failed');
    const blob = await resp.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || DEFAULT_AVATAR_DATA_URL));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return {dataUrl, usedFallback: false};
  } catch {
    return {dataUrl: DEFAULT_AVATAR_DATA_URL, usedFallback: true};
  }
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [nameInput, setNameInput] = useState('');
  const [bioInput, setBioInput] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [cardTheme, setCardTheme] = useState<CardTheme>('blue');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [shareState, setShareState] = useState<'idle' | 'sharing' | 'done'>('idle');
  const [copiedJson, setCopiedJson] = useState(false);

  const [banner, setBanner] = useState<{type: 'success' | 'error'; message: string} | null>(null);
  const [fieldError, setFieldError] = useState<{field: string; message: string} | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [serverPayload, setServerPayload] = useState<ProfileApiResponse | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('draft');
  const [formModifiedSinceSubmit, setFormModifiedSinceSubmit] = useState(false);

  const [verifiedImageFailed, setVerifiedImageFailed] = useState(false);
  const [draftImageFailed, setDraftImageFailed] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const imageUrlRef = useRef<HTMLInputElement>(null);
  const exportCardRef = useRef<HTMLDivElement>(null);
  const avatarImgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage restrictions
    }
  }, [darkMode]);

  const pushToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), {id, type, message}]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const focusField = (field?: string) => {
    if (field === 'name') nameRef.current?.focus();
    if (field === 'bio') bioRef.current?.focus();
    if (field === 'image_url') imageUrlRef.current?.focus();
  };

  const handleFieldChange = (field: 'name' | 'bio' | 'image_url', value: string) => {
    if (field === 'name') setNameInput(value);
    if (field === 'bio') setBioInput(value);
    if (field === 'image_url') {
      setImageUrlInput(value);
      setDraftImageFailed(false);
    }
    if (serverPayload) {
      setFormModifiedSinceSubmit(true);
    }
  };

  const applyPreset = (preset: 'nithya' | 'meera') => {
    setBanner(null);
    setFieldError(null);
    setDraftImageFailed(false);
    if (preset === 'nithya') {
      setNameInput('Nithyasri');
      setBioInput(
        'Engineering Student building full-stack web applications with Flask, REST APIs, and accessible interface systems.',
      );
      setImageUrlInput(buildHttpsSampleUrl(SAMPLE_NITHYA_PATH));
    } else {
      setNameInput('Meera Nair');
      setBioInput(
        'Product Designer crafting clean design systems, spatial typography, and resilient user interfaces.',
      );
      setImageUrlInput(buildHttpsSampleUrl(SAMPLE_MEERA_PATH));
    }
    if (serverPayload) {
      setFormModifiedSinceSubmit(true);
    }
  };

  const handleClear = () => {
    setNameInput('');
    setBioInput('');
    setImageUrlInput('');
    setBanner(null);
    setFieldError(null);
    setServerPayload(null);
    setPreviewMode('draft');
    setFormModifiedSinceSubmit(false);
    setVerifiedImageFailed(false);
    setDraftImageFailed(false);
    setCopiedJson(false);
    pushToast('success', 'Studio cleared.');
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBanner(null);
    setFieldError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch('/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          name: nameInput,
          bio: bioInput,
          image_url: imageUrlInput,
          theme: cardTheme,
        }),
      });

      let data: ProfileApiResponse | ProfileApiError;
      try {
        data = await response.json();
      } catch {
        const msg = 'Received an invalid response from the backend server.';
        setBanner({type: 'error', message: msg});
        pushToast('error', msg);
        return;
      }

      if (!response.ok) {
        const errData = data as ProfileApiError;
        const message =
          typeof errData?.error === 'string' && errData.error
            ? errData.error
            : 'Validation failed. Please review your entries.';
        if (errData?.field) {
          setFieldError({field: errData.field, message});
          focusField(errData.field);
        }
        setBanner({type: 'error', message});
        pushToast('error', message);
        return;
      }

      const okData = data as ProfileApiResponse;
      if (
        okData?.status !== 'success' ||
        !okData.profile ||
        typeof okData.profile.name !== 'string' ||
        typeof okData.profile.bio !== 'string' ||
        typeof okData.profile.image_url !== 'string'
      ) {
        const msg = 'Server response is missing required profile fields.';
        setBanner({type: 'error', message: msg});
        pushToast('error', msg);
        return;
      }

      setVerifiedImageFailed(false);
      setServerPayload(okData);
      setPreviewMode('verified');
      setFormModifiedSinceSubmit(false);
      const successMsg =
        okData.message || 'Profile card generated successfully from backend response.';
      setBanner({type: 'success', message: successMsg});
      pushToast('success', successMsg);
    } catch {
      const msg =
        'Unable to connect to the backend server. Please verify the API service is running.';
      setBanner({type: 'error', message: msg});
      pushToast('error', 'Backend connection failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderCardToPngDataUrl = async (node: HTMLElement): Promise<string> => {
    try {
      return await toPng(node, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: 'transparent',
      });
    } catch {
      return await toPng(node, {
        pixelRatio: 2,
        cacheBust: true,
        skipFonts: true,
        backgroundColor: 'transparent',
      });
    }
  };

  const handleDownloadPng = async () => {
    if (!serverPayload || previewMode !== 'verified' || !exportCardRef.current) return;
    setIsExportingPng(true);

    const imgEl = avatarImgRef.current;
    const originalSrc = imgEl?.getAttribute('src') ?? '';
    let swapped = false;
    let usedFallback = false;

    try {
      if (imgEl && originalSrc && !originalSrc.startsWith('data:')) {
        const resolved = await resolveCorsSafeAvatarDataUrl(originalSrc);
        usedFallback = resolved.usedFallback;
        await setImageSrcAndWait(imgEl, resolved.dataUrl);
        swapped = true;
      }

      const pngDataUrl = await renderCardToPngDataUrl(exportCardRef.current);

      const slug =
        serverPayload.profile.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'card';

      const link = document.createElement('a');
      link.download = `profilex-${slug}.png`;
      link.href = pngDataUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();

      pushToast(
        'success',
        usedFallback
          ? 'PNG exported (remote image blocked CORS, used default avatar).'
          : 'Profile card downloaded as PNG.',
      );
    } catch {
      pushToast('error', 'Could not export PNG. Please try again.');
    } finally {
      if (imgEl && swapped && !verifiedImageFailed) {
        imgEl.src = originalSrc;
      }
      setIsExportingPng(false);
    }
  };

  const handleShareProfile = async () => {
    if (!serverPayload) return;
    const {name, bio} = serverPayload.profile;
    const shareText = `${name}\n${bio}\n\nCreated with PROFILEX`;

    setShareState('sharing');
    try {
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: `${name} — PROFILEX`,
            text: shareText,
            url: window.location.href,
          });
          setShareState('done');
          pushToast('success', 'Profile shared successfully.');
          setTimeout(() => setShareState('idle'), 1600);
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            setShareState('idle');
            return;
          }
        }
      }

      await copyTextSafely(shareText);
      setShareState('done');
      pushToast('success', 'Profile summary copied to clipboard.');
      setTimeout(() => setShareState('idle'), 1600);
    } catch {
      setShareState('idle');
      pushToast('error', 'Unable to share or copy profile.');
    }
  };

  const handleCopyJson = async () => {
    if (!serverPayload) return;
    try {
      await copyTextSafely(JSON.stringify(serverPayload, null, 2));
      setCopiedJson(true);
      pushToast('success', 'Backend JSON response copied to clipboard.');
      setTimeout(() => setCopiedJson(false), 1600);
    } catch {
      pushToast('error', 'Clipboard permission was denied by the browser.');
    }
  };

  const activeThemeConfig =
    CARD_THEMES.find((item) => item.id === cardTheme) ?? CARD_THEMES[0];

  const generatedProfile = serverPayload?.profile ?? null;
  const hasDraftInput = Boolean(
    nameInput.trim() || bioInput.trim() || imageUrlInput.trim(),
  );
  const showingVerified = Boolean(generatedProfile && previewMode === 'verified');
  const showEmptyState = !showingVerified && !hasDraftInput;

  const formattedCreatedAt = generatedProfile?.created_at
    ? new Date(generatedProfile.created_at).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  const draftTrimmedUrl = imageUrlInput.trim();
  const displayAvatarUrl = showingVerified
    ? generatedProfile &&
      generatedProfile.image_url.startsWith('https://') &&
      !verifiedImageFailed
      ? generatedProfile.image_url
      : null
    : draftTrimmedUrl.startsWith('https://') && !draftImageFailed
      ? draftTrimmedUrl
      : null;

  const currentImageFailed = showingVerified ? verifiedImageFailed : draftImageFailed;

  const displayName = showingVerified
    ? generatedProfile!.name
    : nameInput.trim() || 'Your Name';

  const displayBio = showingVerified
    ? generatedProfile!.bio
    : bioInput.trim() || 'Your bio preview will appear here as you type.';

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen profilex-ambient-bg text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-slate-950/80 backdrop-blur-lg border-b border-indigo-500/15 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            PROFILEX
          </a>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
            aria-label="Primary navigation"
          >
            <a
              href="#studio"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
            >
              Studio
            </a>
            <a
              href="#architecture"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#validation"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
            >
              Validation
            </a>
            <a
              href="#api-spec"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
            >
              API Spec
            </a>
          </nav>

          <div className="shrink-0">
            <a
              href="#studio"
              onClick={() => setTimeout(() => nameRef.current?.focus(), 120)}
              className="inline-flex items-center justify-center px-4 py-2 text-sm font-display font-semibold text-white rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              Create Card
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="pt-10 pb-8 md:pt-16 md:pb-12">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7">
              <p className="font-display text-sm font-semibold text-blue-600 dark:text-blue-400 mb-3">
                User Profile Card Generator
              </p>
              <h1
                className="font-display font-bold text-slate-900 dark:text-slate-50 tracking-tight leading-[1.08] mb-5"
                style={{fontSize: 'clamp(2.125rem, 4vw, 3.5rem)', textWrap: 'balance'}}
              >
                Your Identity, Beautifully Presented.
              </h1>
              <p className="text-base md:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mb-7 leading-relaxed">
                Compose your name, bio, and HTTPS portrait with live draft previews and four signature card themes. Every final card is verified by the backend REST API before PNG export or sharing.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#studio"
                  onClick={() => setTimeout(() => nameRef.current?.focus(), 120)}
                  className="inline-flex items-center justify-center px-5 py-3 min-h-[44px] text-sm font-display font-semibold text-white rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 shadow-md shadow-blue-600/20 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                >
                  Open Profile Studio
                </a>
                <button
                  type="button"
                  onClick={() => setDarkMode((prev) => !prev)}
                  aria-pressed={darkMode}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-display font-semibold text-slate-800 dark:text-slate-100 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-indigo-500/20 dark:border-slate-700 hover:border-blue-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {darkMode ? (
                    <>
                      <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                      <span>Light Mode</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                      <span>Dark Mode</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-indigo-500/15 dark:border-slate-800 glass-surface aspect-[16/10]">
                <img
                  src={HERO_COVER_SRC}
                  alt="Minimalist frosted glass layers refracting cobalt blue and royal purple light"
                  className="w-full h-full object-cover block"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Studio: Form + Live Draft & Verified Server Card */}
        <section id="studio" className="py-8 md:py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-display text-sm font-semibold text-violet-600 dark:text-violet-400 mb-1">
                  01. Interactive Studio
                </p>
                <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  Create &amp; Preview Your Profile Card
                </h2>
              </div>
              <div className="flex md:hidden items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <a href="#architecture" className="font-semibold text-blue-600 dark:text-blue-400">
                  Architecture
                </a>
                <span aria-hidden="true">&middot;</span>
                <a href="#api-spec" className="font-semibold text-blue-600 dark:text-blue-400">
                  API Spec
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-7 items-stretch">
              {/* Left Column: Form */}
              <div className="glass-surface rounded-2xl p-5 sm:p-7 flex flex-col">
                <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-900/5 dark:border-slate-800">
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
                    Profile Details
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>Presets:</span>
                    <button
                      type="button"
                      onClick={() => applyPreset('nithya')}
                      className="font-semibold text-blue-600 dark:text-blue-400 hover:text-violet-600 dark:hover:text-violet-400 transition-colors cursor-pointer"
                    >
                      Nithyasri
                    </button>
                    <span aria-hidden="true">&middot;</span>
                    <button
                      type="button"
                      onClick={() => applyPreset('meera')}
                      className="font-semibold text-blue-600 dark:text-blue-400 hover:text-violet-600 dark:hover:text-violet-400 transition-colors cursor-pointer"
                    >
                      Meera
                    </button>
                  </div>
                </div>

                {banner && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`mb-5 px-4 py-3 rounded-xl text-sm font-medium border ${
                      banner.type === 'error'
                        ? 'bg-red-50/90 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/50'
                        : 'bg-blue-50/90 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800/50'
                    }`}
                  >
                    {banner.message}
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col justify-between">
                  <div className="space-y-5">
                    <div>
                      <label
                        htmlFor="full-name"
                        className="block font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1.5"
                      >
                        Full Name
                      </label>
                      <input
                        ref={nameRef}
                        id="full-name"
                        name="name"
                        type="text"
                        value={nameInput}
                        onChange={(e) => handleFieldChange('name', e.target.value)}
                        placeholder="e.g., Nithyasri"
                        autoComplete="name"
                        aria-invalid={fieldError?.field === 'name'}
                        className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/95 dark:bg-slate-950/80 border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors ${
                          fieldError?.field === 'name'
                            ? 'border-red-500'
                            : 'border-slate-900/15 dark:border-slate-700'
                        }`}
                      />
                      {fieldError?.field === 'name' && (
                        <p role="alert" className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                          {fieldError.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="bio"
                          className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
                        >
                          Bio
                        </label>
                        <span
                          className={`font-mono tabular-nums text-xs ${
                            bioInput.length > MAX_BIO_LENGTH
                              ? 'text-red-700 dark:text-red-400 font-semibold'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {bioInput.length} / {MAX_BIO_LENGTH}
                        </span>
                      </div>
                      <textarea
                        ref={bioRef}
                        id="bio"
                        name="bio"
                        rows={4}
                        value={bioInput}
                        onChange={(e) => handleFieldChange('bio', e.target.value)}
                        placeholder="e.g., Engineering Student exploring full-stack systems and accessible interface design."
                        aria-invalid={fieldError?.field === 'bio'}
                        className={`w-full px-3.5 py-2.5 rounded-xl bg-white/95 dark:bg-slate-950/80 border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors resize-y min-h-[108px] ${
                          fieldError?.field === 'bio'
                            ? 'border-red-500'
                            : 'border-slate-900/15 dark:border-slate-700'
                        }`}
                      />
                      {fieldError?.field === 'bio' && (
                        <p role="alert" className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                          {fieldError.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="image-url"
                        className="block font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1.5"
                      >
                        Profile Image URL (HTTPS)
                      </label>
                      <input
                        ref={imageUrlRef}
                        id="image-url"
                        name="image_url"
                        type="url"
                        value={imageUrlInput}
                        onChange={(e) => handleFieldChange('image_url', e.target.value)}
                        placeholder="https://example.com/profile.jpg"
                        autoComplete="url"
                        aria-invalid={fieldError?.field === 'image_url'}
                        className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/95 dark:bg-slate-950/80 border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors ${
                          fieldError?.field === 'image_url'
                            ? 'border-red-500'
                            : 'border-slate-900/15 dark:border-slate-700'
                        }`}
                      />
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                        Must begin with https://. Unreachable image URLs fall back to a default profile placeholder.
                      </p>
                      {fieldError?.field === 'image_url' && (
                        <p role="alert" className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                          {fieldError.message}
                        </p>
                      )}
                    </div>

                    {/* 4 Card Themes Selector */}
                    <div>
                      <span
                        id="card-theme-label"
                        className="block font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1.5"
                      >
                        Card Theme
                      </span>
                      <div
                        role="group"
                        aria-labelledby="card-theme-label"
                        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-900/5 dark:border-slate-700/70"
                      >
                        {CARD_THEMES.map((themeOption) => {
                          const isSelected = cardTheme === themeOption.id;
                          return (
                            <button
                              key={themeOption.id}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => setCardTheme(themeOption.id)}
                              className={`px-3 py-2 min-h-[40px] rounded-lg font-display text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                                isSelected
                                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                              }`}
                            >
                              {themeOption.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-6 pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-display font-semibold text-white rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 shadow-md shadow-blue-600/20 hover:opacity-95 disabled:opacity-65 disabled:cursor-not-allowed transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>Generating...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" aria-hidden="true" />
                          <span>Generate Profile</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleClear}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-display font-semibold text-slate-800 dark:text-slate-100 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-indigo-500/20 dark:border-slate-700 hover:border-blue-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>Clear Form</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Right Column: Live Draft & Verified Server Card Output */}
              <div className="glass-surface rounded-2xl p-5 sm:p-7 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-900/5 dark:border-slate-800">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {showingVerified ? 'Generated Card Output' : 'Live Draft Preview'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {showingVerified
                        ? formModifiedSinceSubmit
                          ? 'Constructed from server JSON · Re-submit to apply form edits'
                          : 'Constructed exclusively from verified backend JSON response'
                        : 'Updates as you type · Submit to verify with backend API'}
                    </p>
                  </div>

                  {generatedProfile && (
                    <div
                      role="group"
                      aria-label="Preview source"
                      className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-900/5 dark:border-slate-700/70 shrink-0"
                    >
                      <button
                        type="button"
                        aria-pressed={previewMode === 'verified'}
                        onClick={() => setPreviewMode('verified')}
                        className={`px-3 py-1.5 min-h-[36px] rounded-lg font-display text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          previewMode === 'verified'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        Verified
                      </button>
                      <button
                        type="button"
                        aria-pressed={previewMode === 'draft'}
                        onClick={() => setPreviewMode('draft')}
                        className={`px-3 py-1.5 min-h-[36px] rounded-lg font-display text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          previewMode === 'draft'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        Draft
                      </button>
                    </div>
                  )}
                </div>

                {showEmptyState ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4">
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-100 to-violet-100 dark:from-blue-950 dark:to-violet-950 border border-indigo-500/15 dark:border-indigo-400/20 flex items-center justify-center mb-4">
                      <UserRound className="w-9 h-9 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                    </div>
                    <p className="font-display font-semibold text-slate-900 dark:text-slate-50 text-base mb-1.5">
                      Start Typing or Submit to Preview
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
                      Type in the form for an instant draft preview, then select Generate Profile to construct your verified card from{' '}
                      <code className="font-mono text-xs text-blue-700 dark:text-blue-400">POST /profile</code>.
                    </p>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col justify-center gap-4 py-1" aria-live="polite">
                    <div ref={exportCardRef} className="p-1">
                      <article
                        key={showingVerified ? generatedProfile!.id : 'live-draft'}
                        className={`w-full rounded-2xl overflow-hidden card-elevated transition-colors duration-200 ${
                          activeThemeConfig.cardClass
                        } ${showingVerified ? 'animate-card-reveal' : ''}`}
                      >
                        <div className={`h-24 ${activeThemeConfig.bannerClass}`} />

                        <div className="px-6 sm:px-7 pb-7">
                          <div
                            className={`w-24 h-24 -mt-12 rounded-2xl p-1 shadow-md ${activeThemeConfig.avatarFrameClass}`}
                          >
                            {displayAvatarUrl ? (
                              <img
                                ref={avatarImgRef}
                                src={displayAvatarUrl}
                                alt={`${displayName} profile portrait`}
                                className="w-full h-full rounded-xl object-cover block bg-indigo-50"
                                referrerPolicy="no-referrer"
                                onError={() => {
                                  if (showingVerified) {
                                    setVerifiedImageFailed(true);
                                  } else {
                                    setDraftImageFailed(true);
                                  }
                                }}
                              />
                            ) : (
                              <div
                                className="w-full h-full rounded-xl bg-gradient-to-br from-blue-100 to-violet-100 flex items-center justify-center"
                                role="img"
                                aria-label="Default profile avatar placeholder"
                              >
                                <UserRound className="w-10 h-10 text-blue-600" aria-hidden="true" />
                              </div>
                            )}
                          </div>

                          {currentImageFailed && (
                            <p className="mt-2.5 text-xs opacity-75">
                              Image could not be loaded — showing default profile placeholder.
                            </p>
                          )}

                          <div className="mt-4">
                            <h4 className="font-display text-xl font-bold tracking-tight break-words">
                              {displayName}
                            </h4>
                            <p className="mt-1 text-xs flex flex-wrap items-center gap-1.5 opacity-90">
                              {showingVerified ? (
                                <>
                                  <span className={`inline-flex items-center gap-1 font-semibold ${activeThemeConfig.metaClass}`}>
                                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                    Verified Profile
                                  </span>
                                  <span aria-hidden="true">&middot;</span>
                                  <span className="tabular-nums">{generatedProfile!.bio_length} chars</span>
                                  <span aria-hidden="true">&middot;</span>
                                  <span>{formattedCreatedAt}</span>
                                </>
                              ) : (
                                <>
                                  <span className={`font-semibold ${activeThemeConfig.metaClass}`}>
                                    Draft Preview
                                  </span>
                                  <span aria-hidden="true">&middot;</span>
                                  <span className="tabular-nums">
                                    {bioInput.length} / {MAX_BIO_LENGTH} chars
                                  </span>
                                </>
                              )}
                            </p>
                          </div>

                          <p
                            className={`mt-4 text-[15px] leading-relaxed whitespace-pre-wrap break-words ${activeThemeConfig.bioClass}`}
                          >
                            {displayBio}
                          </p>

                          <div
                            className={`mt-5 pt-3.5 border-t font-mono text-xs truncate ${activeThemeConfig.footerClass}`}
                          >
                            {showingVerified
                              ? `ID ${generatedProfile!.id}`
                              : 'Pending backend verification'}
                          </div>
                        </div>
                      </article>
                    </div>

                    {/* Action Bar (Unlocked only after Verified Backend Response) */}
                    {showingVerified && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <button
                          type="button"
                          disabled={isExportingPng}
                          onClick={handleDownloadPng}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-display font-semibold text-white rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 shadow-sm hover:opacity-95 disabled:opacity-65 disabled:cursor-not-allowed transition-opacity cursor-pointer whitespace-nowrap"
                        >
                          {isExportingPng ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                              <span>Exporting PNG...</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-4 h-4" aria-hidden="true" />
                              <span>Download PNG</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={shareState === 'sharing'}
                          onClick={handleShareProfile}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-display font-semibold text-slate-800 dark:text-slate-100 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-indigo-500/20 dark:border-slate-700 hover:border-blue-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {shareState === 'done' ? (
                            <>
                              <Check className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                              <span>Shared</span>
                            </>
                          ) : (
                            <>
                              <Share2 className="w-4 h-4" aria-hidden="true" />
                              <span>{shareState === 'sharing' ? 'Sharing...' : 'Share Profile'}</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleCopyJson}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-display font-semibold text-slate-800 dark:text-slate-100 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-indigo-500/20 dark:border-slate-700 hover:border-blue-500 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {copiedJson ? (
                            <>
                              <Check className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                              <span>Copied JSON</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4" aria-hidden="true" />
                              <span>Copy JSON</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Architecture & Safeguards */}
        <section id="architecture" className="py-10 md:py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="mb-6">
              <p className="font-display text-sm font-semibold text-violet-600 dark:text-violet-400 mb-1">
                02. Architecture &amp; Safeguards
              </p>
              <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Engineered for Real Validation &amp; Safe Rendering
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="glass-surface rounded-2xl p-6">
                <p className="font-display text-xs font-semibold text-blue-600 dark:text-blue-400 mb-2">
                  01. Server-First Validation
                </p>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50 mb-2">
                  Strict API Enforcement
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Every field is parsed and validated on the server for presence, non-whitespace characters, a 300-character bio ceiling, and strict https:// URL syntax before returning HTTP 200.
                </p>
              </div>

              <div id="validation" className="glass-surface rounded-2xl p-6">
                <p className="font-display text-xs font-semibold text-blue-600 dark:text-blue-400 mb-2">
                  02. Safe DOM Construction
                </p>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50 mb-2">
                  Literal Plain-Text Rendering
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  User-entered strings are rendered strictly as text nodes without HTML injection. Inputs such as{' '}
                  <code className="font-mono text-xs text-slate-800 dark:text-slate-200">&lt;b&gt;hello&lt;/b&gt;</code>{' '}
                  appear safely as literal plain text.
                </p>
              </div>

              <div className="glass-surface rounded-2xl p-6">
                <p className="font-display text-xs font-semibold text-blue-600 dark:text-blue-400 mb-2">
                  03. Export &amp; Share Ready
                </p>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50 mb-2">
                  PNG Export &amp; Web Share
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Verified cards export cleanly at 2x resolution in four curated themes and share natively via the Web Share API with automatic clipboard fallback.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Backend API Contract */}
        <section id="api-spec" className="pt-4 pb-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="glass-surface rounded-2xl p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5">
                <p className="font-display text-sm font-semibold text-violet-600 dark:text-violet-400 mb-1.5">
                  03. Backend Contract
                </p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mb-3">
                  POST /profile
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Accepts a JSON payload containing <code className="font-mono text-xs text-slate-800 dark:text-slate-200">name</code>,{' '}
                  <code className="font-mono text-xs text-slate-800 dark:text-slate-200">bio</code>,{' '}
                  <code className="font-mono text-xs text-slate-800 dark:text-slate-200">image_url</code>, and optional{' '}
                  <code className="font-mono text-xs text-slate-800 dark:text-slate-200">theme</code>. Returns HTTP 200 with a verified profile object or HTTP 400 with field-level error details.
                </p>
              </div>
              <div className="lg:col-span-7">
                <pre className="rounded-xl bg-slate-900 text-slate-100 border border-slate-800 p-5 font-mono text-xs md:text-sm leading-relaxed overflow-x-auto">
                  <code>{`POST /profile
Content-Type: application/json

{
  "name": "Nithyasri",
  "bio": "Engineering Student",
  "image_url": "https://example.com/profile.jpg",
  "theme": "blue"
}`}</code>
                </pre>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-indigo-500/15 dark:border-slate-800 bg-white/70 dark:bg-slate-950/75 py-7">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-display font-bold text-slate-900 dark:text-slate-50">PROFILEX</span>
            <span className="text-slate-400" aria-hidden="true">&middot;</span>
            <span className="text-slate-500 dark:text-slate-400">Your Identity, Beautifully Presented.</span>
          </div>
          <div className="flex items-center gap-6 text-sm text-slate-600 dark:text-slate-300">
            <a href="#studio" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              Studio
            </a>
            <a href="#architecture" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              Architecture
            </a>
            <a href="#api-spec" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              API Spec
            </a>
          </div>
        </div>
      </footer>

      {/* Toast Notification Region */}
      <div
        className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:w-96 z-50 flex flex-col gap-2.5 pointer-events-none"
        aria-live="polite"
        aria-atomic="true"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{opacity: 0, y: 12, scale: 0.98}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: 8, scale: 0.98}}
              transition={{duration: 0.2}}
              role="status"
              className={`pointer-events-auto flex items-start justify-between gap-3 px-4 py-3 rounded-xl text-sm font-medium border backdrop-blur-md shadow-lg ${
                toast.type === 'error'
                  ? 'bg-red-50/95 dark:bg-red-950/90 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800/60'
                  : 'bg-white/95 dark:bg-slate-900/95 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800/60'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="p-0.5 rounded-md opacity-70 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
    </MotionConfig>
  );
}
