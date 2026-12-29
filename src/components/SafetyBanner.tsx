import React from 'react';
import {Phone, ShieldAlert} from 'lucide-react';
import type {LanguageMode, SafetyAlertType} from '../types/app';
import {t} from '../utils/i18n';

interface SafetyBannerProps {
  type: SafetyAlertType;
  languageMode: LanguageMode;
}

export const SafetyBanner: React.FC<SafetyBannerProps> = ({type, languageMode}) => {
  if (type === 'none') return null;

  const isEmergency = type === 'danger' || type === 'violence';
  const isOtp = type === 'otp';

  const title =
    type === 'danger'
      ? t(languageMode, 'తక్షణ భద్రతా హెచ్చరిక', 'Immediate Danger Alert', 'Immediate Safety Alert')
      : type === 'violence'
        ? t(languageMode, 'మీరు ఒంటరిగా లేరు — సహాయం అందుబాటులో ఉంది', 'Meeru okkare kadu — help available', 'You are not alone — free help is available')
        : isOtp
          ? t(languageMode, 'OTP / PIN / ఆధార్ ఎప్పుడూ షేర్ చేయకండి!', 'OTP / PIN / Aadhaar eppudu share cheyakandi!', 'Never share OTP, PIN, password, or Aadhaar!')
          : t(languageMode, 'మోసాల పట్ల జాగ్రత్త!', 'Scam warning — jagratha!', 'Warning: Be careful of scams and fake fees');

  const body =
    type === 'danger'
      ? t(
          languageMode,
          'తక్షణ ప్రమాదం ఉన్నట్లయితే ఇప్పుడే 112 కి కాల్ చేయండి. మహిళా సహాయం కోసం 181 కి కాల్ చేయండి.',
          'Immediate danger unte ippude 112 ki call cheyandi. Women helpline: 181.',
          'If you are in immediate physical danger, call 112 right now. For women’s safety support, call 181.',
        )
      : type === 'violence'
        ? t(
            languageMode,
            'హింస లేదా వేధింపుల కోసం 24 గంటల ఉచిత మహిళా హెల్ప్‌లైన్ 181 కి కాల్ చేయండి. తక్షణ ప్రమాదానికి 112.',
            'Violence leda harassment kosam 24x7 free helpline 181 ki call cheyandi. Emergency ki 112.',
            'For violence or abuse, call the free 24/7 Women Helpline 181. For immediate danger, call 112.',
          )
        : isOtp
          ? t(
              languageMode,
              'బ్యాంక్, ప్రభుత్వం లేదా ఉద్యోగ సంస్థలు ఫోన్‌లో ఎప్పుడూ OTP, UPI PIN, పాస్‌వర్డ్ లేదా బ్యాంకు వివరాలు అడగవు. మోసం జరిగితే 1930 కి కాల్ చేయండి.',
              'Bank leda govt eppudu phone lo OTP, UPI PIN, password, Aadhaar adagadu. Scam ayithe 1930 ki call cheyandi.',
              'Banks, government offices, and genuine employers never ask for your OTP, UPI PIN, password, or bank details. Report fraud to 1930.',
            )
          : t(
              languageMode,
              'ఉద్యోగం, లోన్ లేదా ప్రభుత్వ పథకం కోసం ముందుగా డబ్బులు కట్టమని ఎవరైనా అడిగితే అది మోసం కావచ్చు. సైబర్ మోసానికి 1930 కి కాల్ చేయండి.',
              'Job leda scheme kosam advance dabbu adigithe adi fake kavochu. Fraud ayithe 1930 ki call cheyandi.',
              'Do not pay advance fees for jobs, loans, or free government schemes. Report online fraud immediately at 1930.',
            );

  const phoneNumber = type === 'danger' ? '112' : type === 'violence' ? '181' : '1930';

  return (
    <div
      role="alert"
      className={`rounded-2xl border p-4 ${
        isEmergency
          ? 'border-[#B91C1C]/30 bg-[#FEE2E2] text-[#7F1D1D]'
          : 'border-[#B45309]/30 bg-[#FEF3C7] text-[#78350F]'
      }`}
    >
      <div className="flex items-start gap-3">
        <ShieldAlert
          className={`mt-0.5 h-5 w-5 shrink-0 ${
            isEmergency ? 'text-[#B91C1C]' : 'text-[#B45309]'
          }`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{title}</p>
          <p className="mt-1 text-sm leading-relaxed">{body}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={`tel:${phoneNumber}`}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors ${
                isEmergency
                  ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                  : 'bg-[#B45309] hover:bg-[#92400E]'
              }`}
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {t(languageMode, `కాల్ ${phoneNumber}`, `Call ${phoneNumber}`, `Call ${phoneNumber}`)}
              </span>
            </a>
            {type === 'violence' && (
              <a
                href="tel:112"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#7F1D1D]/25 bg-white px-4 py-2 text-sm font-semibold text-[#7F1D1D] hover:bg-[#FEF2F2]"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span className="font-mono tabular-nums">112</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
