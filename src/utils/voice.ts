import type {LanguageMode} from '../types/app';

let activeAudio: HTMLAudioElement | null = null;
let activeAbort: AbortController | null = null;

export function stopAllSpeech() {
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakText(
  text: string,
  options: {
    lowData?: boolean;
    langMode?: LanguageMode;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  } = {},
): Promise<void> {
  stopAllSpeech();
  const clean = text.replace(/[*#_`]/g, '').replace(/https?:\/\/\S+/g, '').trim();
  if (!clean) {
    options.onEnd?.();
    return;
  }

  // Fallback helper using browser speechSynthesis (zero data cost, great for offline/low-data)
  const speakBrowserFallback = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      options.onEnd?.();
      return;
    }
    try {
      const utter = new SpeechSynthesisUtterance(clean);
      const voices = window.speechSynthesis.getVoices();
      const teVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('te')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('hi-in')) ||
        voices.find((v) => v.lang.toLowerCase().includes('en-in'));
      if (teVoice) {
        utter.voice = teVoice;
        utter.lang = teVoice.lang;
      } else {
        utter.lang = options.langMode === 'en' ? 'en-IN' : 'te-IN';
      }
      utter.rate = 0.94;
      utter.pitch = 1.02;
      utter.onstart = () => options.onStart?.();
      utter.onend = () => options.onEnd?.();
      utter.onerror = () => options.onEnd?.();
      window.speechSynthesis.speak(utter);
    } catch {
      options.onError?.();
      options.onEnd?.();
    }
  };

  if (options.lowData || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    speakBrowserFallback();
    return;
  }

  const controller = new AbortController();
  activeAbort = controller;

  try {
    const res = await fetch('/api/voice/speak', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({text: clean, lowData: false}),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error('TTS request failed');
    }
    const data = (await res.json()) as {audioBase64?: string; mimeType?: string};
    if (controller.signal.aborted) return;

    if (!data.audioBase64) {
      speakBrowserFallback();
      return;
    }

    const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
    activeAudio = audio;
    audio.onplay = () => options.onStart?.();
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      options.onEnd?.();
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      speakBrowserFallback();
    };
    await audio.play();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      options.onEnd?.();
      return;
    }
    // Seamless fallback to local browser Telugu TTS
    speakBrowserFallback();
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(blob);
  });
}

export async function transcribeAudioBlob(
  blob: Blob,
  languageMode: LanguageMode,
): Promise<string> {
  const audioBase64 = await blobToBase64(blob);
  const res = await fetch('/api/voice/transcribe', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      audioBase64,
      mimeType: blob.type || 'audio/webm',
      languageMode,
    }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as {error?: string};
    throw new Error(err.error || 'Could not transcribe speech');
  }
  const data = (await res.json()) as {transcript?: string};
  return (data.transcript || '').trim();
}
