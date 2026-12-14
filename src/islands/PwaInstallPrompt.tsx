import { useEffect, useState } from 'preact/hooks';
import type { Lang } from '../lib/types';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface Props {
  lang: Lang;
  variant?: 'button' | 'compact';
}

const COPY: Record<Lang, {
  install: string;
  iosTitle: string;
  iosStepOne: string;
  iosStepTwo: string;
  close: string;
  error: string;
}> = {
  tr: {
    install: 'Uygulamayı yükle',
    iosTitle: 'Ana Ekrana Ekle',
    iosStepOne: 'Alttaki Paylaş simgesine dokun.',
    iosStepTwo: '“Ana Ekrana Ekle” seçeneğini seç.',
    close: 'Kapat',
    error: 'Kurulum başlatılamadı. Tarayıcı menüsünü kullanın.',
  },
  en: {
    install: 'Install the app',
    iosTitle: 'Add to Home Screen',
    iosStepOne: 'Tap the Share icon at the bottom.',
    iosStepTwo: 'Choose “Add to Home Screen”.',
    close: 'Close',
    error: 'Could not start installation. Use your browser menu.',
  },
  ru: {
    install: 'Установить приложение',
    iosTitle: 'На экран «Домой»',
    iosStepOne: 'Нажмите «Поделиться» внизу экрана.',
    iosStepTwo: 'Выберите «На экран Домой».',
    close: 'Закрыть',
    error: 'Не удалось начать установку. Откройте меню браузера.',
  },
  ar: {
    install: 'تثبيت التطبيق',
    iosTitle: 'إضافة إلى الشاشة الرئيسية',
    iosStepOne: 'اضغط على أيقونة المشاركة في الأسفل.',
    iosStepTwo: 'اختر «إضافة إلى الشاشة الرئيسية».',
    close: 'إغلاق',
    error: 'تعذر بدء التثبيت. استخدم قائمة المتصفح.',
  },
};

function isStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}

function isIosSafari(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform ?? navigator.platform;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export default function PwaInstallPrompt({ lang, variant = 'button' }: Props) {
  const [available, setAvailable] = useState(false);
  const [ios, setIos] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [error, setError] = useState('');
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const copy = COPY[lang];

  useEffect(() => {
    if (isStandalone()) return;

    const iosDevice = isIosSafari();
    setIos(iosDevice);
    if (iosDevice) setAvailable(true);

    const handleBeforeInstall = (event: Event) => {
      const promptEvent = event as BeforeInstallPromptEvent;
      if (typeof promptEvent.prompt !== 'function') return;
      event.preventDefault();
      setDeferredPrompt(promptEvent);
      setAvailable(true);
    };
    const handleInstalled = () => {
      setAvailable(false);
      setDeferredPrompt(null);
      setGuideOpen(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const startInstall = async () => {
    setError('');
    if (ios) {
      setGuideOpen(true);
      return;
    }
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const result = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (result.outcome === 'accepted') setAvailable(false);
    } catch {
      setError(copy.error);
    }
  };

  if (!available || isStandalone()) return null;

  return (
    <>
      <button
        type="button"
        aria-label={copy.install}
        onClick={startInstall}
        class={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3 text-xs font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/20 sp-transition ${
          variant === 'compact' ? 'min-w-11 shrink-0 px-2.5' : 'w-full'
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" class="h-4 w-4 shrink-0 text-[#38BDF8]">
          <path d="M10 2v10m0 0 3.5-3.5M10 12 6.5 8.5M4 13v3h12v-3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span class={variant === 'compact' ? 'hidden sm:inline' : ''}>{copy.install}</span>
      </button>
      {error && <p role="status" class="mt-1 text-xs text-amber-200">{error}</p>}

      {guideOpen && (
        <div
          class="fixed inset-0 z-[120] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setGuideOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-ios-guide-title"
            class="w-full max-w-sm rounded-t-2xl border border-white/10 bg-[#0D111A] p-5 pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-2xl sm:p-6"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
          >
            <div class="flex items-start justify-between gap-3">
              <h2 id="pwa-ios-guide-title" class="font-display text-lg font-bold text-[#F4F6FA]">{copy.iosTitle}</h2>
              <button
                type="button"
                aria-label={copy.close}
                onClick={() => setGuideOpen(false)}
                class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-white/15 text-slate-200"
              >×</button>
            </div>
            <ol class="mt-4 flex flex-col gap-3">
              <li class="flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-slate-200">
                <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#38BDF8]/15 text-[#38BDF8]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" class="h-5 w-5">
                    <path d="M12 16V4m0 0L8 8m4-4 4 4M5 13v6h14v-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </span>
                <span><b class="me-1 text-[#38BDF8]">1.</b>{copy.iosStepOne}</span>
              </li>
              <li class="flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-slate-200">
                <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#38BDF8]/15 text-[#38BDF8]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" class="h-5 w-5">
                    <path d="M5 4h14v16H5zM9 8h6M9 12h6m-6 4h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </span>
                <span><b class="me-1 text-[#38BDF8]">2.</b>{copy.iosStepTwo}</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              class="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#38BDF8] px-4 text-sm font-bold text-[#06080D]"
            >{copy.close}</button>
          </section>
        </div>
      )}
    </>
  );
}
