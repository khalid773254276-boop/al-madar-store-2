import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../../hooks/usePWAInstall';
import { useStore } from '../../context/StoreContext';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { dict, locale } = useStore();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 border border-[#B7A48A]/50 px-3.5 py-2 text-xs uppercase tracking-[0.14em] text-[#F4F0E8] hover:border-[#F4F0E8] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[#B7A48A]" strokeWidth={1.5} />
        <span>{dict.footer.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 border border-[#B7A48A]/50 px-3.5 py-2 text-xs uppercase tracking-[0.14em] text-[#F4F0E8] hover:border-[#F4F0E8] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#B7A48A]" strokeWidth={1.5} />
          <span>{dict.footer.installApp}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#191919]/60 p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm bg-[#F4F0E8] border border-[#E8E4DE] p-6 text-[#191919]"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-serif text-xl text-[#191919]">
                {locale === 'ar' ? 'تثبيت تطبيق المدار على iOS' : 'Install AL-MADAR on iPhone'}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#77736D]">
                {locale === 'ar'
                  ? '١. اضغط على زر المشاركة في شريط سفاري. ٢. اختر "إضافة إلى الشاشة الرئيسية".'
                  : '1. Tap the Share icon in your Safari toolbar. 2. Scroll and select Add to Home Screen.'}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full bg-[#191919] py-3 text-xs uppercase tracking-[0.16em] text-[#F4F0E8]"
              >
                {dict.common.close}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { locale } = useStore();
  if (isOnline) return null;
  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 start-4 z-50 border border-[#B7A48A] bg-[#191919] px-3.5 py-2 text-xs text-[#F4F0E8]"
    >
      {locale === 'ar'
        ? 'وضع عدم الاتصال — يتم عرض البيانات المحفوظة'
        : 'Offline Mode — Browsing cached flagship data'}
    </div>
  );
};
