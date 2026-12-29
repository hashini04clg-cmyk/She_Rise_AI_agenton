import type {LanguageMode} from '../types/app';

export function t(
  mode: LanguageMode,
  te: string,
  tenglish: string,
  en: string,
): string {
  if (mode === 'te') return te;
  if (mode === 'tenglish') return tenglish;
  return en;
}

export const QUICK_VOICE_PROMPTS: Record<LanguageMode, string[]> = {
  te: [
    'నాకు టైలరింగ్ కోర్సులు కావాలి',
    'కంప్యూటర్ బేసిక్స్ నేర్పించండి',
    'మహిళల ప్రభుత్వ పథకాలు చెప్పండి',
    'UPI మరియు OTP భద్రత ఎలా?',
  ],
  tenglish: [
    'Naaku computer basics nerpinchandi',
    'Naaku tailoring course kavali, free options cheppandi',
    'Government schemes for women Telugu lo cheppandi',
    'OTP share cheyocha? Safety rules cheppandi',
  ],
  en: [
    'I want to learn tailoring from home',
    'Teach me computer basics step by step',
    'Show free government schemes for women',
    'How do I stay safe from OTP & UPI scams?',
  ],
};

export const FRIENDLY_ERRORS = {
  noInternet: {
    te: 'ఇంటర్నెట్ కనెక్షన్ లేదు. మీరు ఆఫ్‌లైన్‌లో సేవ్ చేసిన పాఠాలను చదువుకోవచ్చు.',
    tenglish: 'Internet connection ledu. Offline lo saved lessons chadavochu.',
    en: 'No internet connection right now. You can still open saved offline lessons.',
  },
  micBlocked: {
    te: 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. దయచేసి బ్రౌజర్ సెట్టింగ్స్‌లో మైక్ అనుమతి ఇవ్వండి లేదా కింద టైప్ చేయండి.',
    tenglish: 'Mic permission block ayindi. Browser settings lo allow cheyandi leda kindha type cheyandi.',
    en: 'Microphone permission is blocked. Please allow mic access in browser settings or type below.',
  },
  unclearSpeech: {
    te: 'మీ మాట స్పష్టంగా వినిపించలేదు. దయచేసి మైక్ బటన్ నొక్కి నిదానంగా మళ్లీ చెప్పండి.',
    tenglish: 'Mee maata clear ga vinipinchaledu. Dayachesi malli slow ga cheppandi.',
    en: 'Could not hear clearly. Please tap the mic and try speaking slowly.',
  },
};
