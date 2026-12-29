import React, {useState} from 'react';
import {Download, X} from 'lucide-react';
import type {LanguageMode} from '../types/app';
import {usePWAInstall} from '../utils/usePWAInstall';
import {t} from '../utils/i18n';

interface PWAInstallButtonProps {
  languageMode: LanguageMode;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  languageMode,
  compact = false,
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#0B6B68] font-medium text-white transition-colors hover:bg-[#085451] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6B68] whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-2 text-xs' : 'px-4 py-2 text-sm'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t(languageMode, 'యాప్ ఇన్‌స్టాల్', 'Install App', 'Install App')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E6E3DC] bg-white px-3 py-2 text-xs font-medium text-[#17191C] hover:bg-[#F3F2EE] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t(languageMode, 'యాప్ సేవ్', 'Add App', 'Install')}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-semibold text-[#17191C]">
                  {t(languageMode, 'హోమ్ స్క్రీన్‌లో సేవ్ చేయండి', 'Home screen lo save cheyandi', 'Add to Home Screen')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#525866] hover:bg-[#F3F2EE]"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-sm text-[#525866] leading-relaxed">
                <li>1. {t(languageMode, 'Safari లో Share బటన్ నొక్కండి.', 'Safari lo Share button nokkandi.', 'Tap the Share button in Safari.')}</li>
                <li>2. {t(languageMode, 'కిందకి స్క్రోల్ చేసి "Add to Home Screen" ఎంచుకోండి.', 'Scroll chesi "Add to Home Screen" tap cheyandi.', 'Scroll down and tap Add to Home Screen.')}</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-[#0B6B68] text-sm font-semibold text-white hover:bg-[#085451]"
              >
                {t(languageMode, 'సరే', 'Okay', 'Close')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
