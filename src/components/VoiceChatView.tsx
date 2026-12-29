import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowRight,
  ExternalLink,
  HelpCircle,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Volume2,
  WifiOff,
} from 'lucide-react';
import type {ChatMessage, LanguageMode, UserProfile} from '../types/app';
import {HERO_IMAGE_URL, SKILL_COURSES} from '../data/skills';
import {FRIENDLY_ERRORS, QUICK_VOICE_PROMPTS, t} from '../utils/i18n';
import {speakText, stopAllSpeech, transcribeAudioBlob} from '../utils/voice';
import {SafetyBanner} from './SafetyBanner';

type VoiceState = 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking';

interface VoiceChatViewProps {
  languageMode: LanguageMode;
  profile: UserProfile;
  messages: ChatMessage[];
  completedLessonsCount: number;
  isOnline: boolean;
  onAddMessage: (msg: ChatMessage) => void;
  onOpenSkill: (skillId: string) => void;
  onMarkTutorialSeen: () => void;
  onSetLanguage: (mode: LanguageMode, strict: boolean) => void;
}

export const VoiceChatView: React.FC<VoiceChatViewProps> = ({
  languageMode,
  profile,
  messages,
  completedLessonsCount,
  isOnline,
  onAddMessage,
  onOpenSkill,
  onMarkTutorialSeen,
  onSetLanguage,
}) => {
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [inputText, setInputText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [messages.length, voiceState]);

  useEffect(() => {
    return () => {
      stopAllSpeech();
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const stopRecordingTracks = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const playReplyAudio = async (msgId: string, ttsText: string) => {
    setSpeakingMessageId(msgId);
    setVoiceState('speaking');
    await speakText(ttsText, {
      lowData: profile.lowDataMode,
      langMode: languageMode,
      onStart: () => {
        setSpeakingMessageId(msgId);
        setVoiceState('speaking');
      },
      onEnd: () => {
        setSpeakingMessageId((cur) => (cur === msgId ? null : cur));
        setVoiceState((cur) => (cur === 'speaking' ? 'idle' : cur));
      },
      onError: () => {
        setSpeakingMessageId(null);
        setVoiceState('idle');
      },
    });
  };

  const sendMessage = async (rawText: string, autoSpeak = true) => {
    const clean = rawText.trim();
    if (!clean) return;
    setErrorMsg('');

    if (!isOnline) {
      setErrorMsg(FRIENDLY_ERRORS.noInternet[languageMode]);
      return;
    }

    stopAllSpeech();
    setSpeakingMessageId(null);
    const reqId = ++requestIdRef.current;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: new Date().toISOString(),
    };
    onAddMessage(userMsg);
    setInputText('');
    setVoiceState('thinking');

    try {
      const historyPayload = [...messages.slice(-8), userMsg].map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          message: clean,
          history: historyPayload,
          languageMode,
          strictLanguageOverride: profile.strictLanguageOverride,
          userContext: {
            interests: profile.interests,
            currentSkill: profile.currentSkillId,
            location: profile.locationText,
            completedCount: completedLessonsCount,
          },
        }),
      });

      if (reqId !== requestIdRef.current) return;

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        replyText?: string;
        ttsText?: string;
        detectedStyle?: string;
        safetyAlert?: ChatMessage['safetyAlert'];
        sources?: ChatMessage['sources'];
        suggestedFollowUps?: string[];
        recommendedSkills?: string[];
      };

      if (!res.ok) {
        throw new Error(data.error || 'Could not reach assistant');
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.replyText || '',
        ttsText: data.ttsText || data.replyText || '',
        detectedStyle: data.detectedStyle,
        safetyAlert: data.safetyAlert || 'none',
        sources: data.sources || [],
        suggestedFollowUps: data.suggestedFollowUps || [],
        recommendedSkills: data.recommendedSkills || [],
        timestamp: new Date().toISOString(),
      };
      onAddMessage(assistantMsg);

      if (autoSpeak && !profile.lowDataMode && assistantMsg.ttsText) {
        await playReplyAudio(assistantMsg.id, assistantMsg.ttsText);
      } else {
        setVoiceState('idle');
      }
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setVoiceState('idle');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t(
              languageMode,
              'సమాధానం పొందడంలో సమస్య వచ్చింది. దయచేసి మళ్లీ ప్రయత్నించండి.',
              'Reply ravatledu. Malli try cheyandi.',
              'Could not get a reply right now. Please try again.',
            ),
      );
    }
  };

  const startListening = async () => {
    setErrorMsg('');
    if (!isOnline) {
      setErrorMsg(FRIENDLY_ERRORS.noInternet[languageMode]);
      return;
    }

    // Barge-in interruption: stop speaking or cancel pending speech immediately
    if (voiceState === 'speaking' || speakingMessageId) {
      stopAllSpeech();
      setSpeakingMessageId(null);
      requestIdRef.current++;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg(
        t(
          languageMode,
          'ఈ బ్రౌజర్‌లో వాయిస్ రికార్డింగ్ అందుబాటులో లేదు. దయచేసి కింద టైప్ చేయండి.',
          'Ee browser lo mic recording support ledu. Kindha type cheyandi.',
          'Voice recording is not supported in this browser. Please type below.',
        ),
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      streamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, {mimeType})
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stopRecordingTracks();
        const blobType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, {type: blobType});
        audioChunksRef.current = [];

        if (blob.size < 600) {
          setVoiceState('idle');
          setErrorMsg(FRIENDLY_ERRORS.unclearSpeech[languageMode]);
          return;
        }

        setVoiceState('transcribing');
        try {
          const transcript = await transcribeAudioBlob(blob, languageMode);
          if (!transcript) {
            setVoiceState('idle');
            setErrorMsg(FRIENDLY_ERRORS.unclearSpeech[languageMode]);
            return;
          }
          await sendMessage(transcript, true);
        } catch (err) {
          setVoiceState('idle');
          setErrorMsg(
            err instanceof Error
              ? err.message
              : FRIENDLY_ERRORS.unclearSpeech[languageMode],
          );
        }
      };

      recorder.start();
      setVoiceState('listening');
    } catch {
      stopRecordingTracks();
      setVoiceState('idle');
      setErrorMsg(FRIENDLY_ERRORS.micBlocked[languageMode]);
    }
  };

  const stopListening = () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      stopRecordingTracks();
      setVoiceState('idle');
    }
  };

  const handleMicPress = () => {
    if (voiceState === 'listening') {
      stopListening();
    } else if (voiceState === 'speaking') {
      // Instant barge-in: stop speech and start listening right away!
      void startListening();
    } else if (voiceState === 'idle') {
      void startListening();
    } else if (voiceState === 'thinking' || voiceState === 'transcribing') {
      // Allow canceling
      requestIdRef.current++;
      stopAllSpeech();
      setVoiceState('idle');
    }
  };

  const playSpokenTutorial = async () => {
    onMarkTutorialSeen();
    const tutorialText =
      'నమస్కారం సోదరీ! షీ రైజ్ ఏఐ కి స్వాగతం. మధ్యలో ఉన్న పెద్ద మైక్ బటన్ నొక్కి తెలుగులో, టెంగ్లిష్‌లో లేదా ఇంగ్లీష్‌లో మీ ప్రశ్న అడగండి. మళ్లీ నొక్కితే నేను వినడం ఆపి మీకు సమాధానం చెబుతాను. నేను మాట్లాడుతున్నప్పుడు మధ్యలో ఆపాలన్నా అదే మైక్ బటన్ నొక్కవచ్చు.';
    await playReplyAudio('tutorial', tutorialText);
  };

  const statusLabel =
    voiceState === 'listening'
      ? t(languageMode, 'వింటున్నాను… ఆపడానికి నొక్కండి', 'Listening… tap to stop', 'Listening… tap to stop')
      : voiceState === 'transcribing'
        ? t(languageMode, 'మీ మాట రాసుకుంటున్నాను…', 'Writing your words…', 'Understanding your voice…')
        : voiceState === 'thinking'
          ? t(languageMode, 'ఆలోచిస్తున్నాను…', 'Thinking…', 'Thinking…')
          : voiceState === 'speaking'
            ? t(languageMode, 'మాట్లాడుతున్నాను… ఆపడానికి నొక్కండి', 'Speaking… tap to interrupt', 'Speaking… tap to interrupt')
            : t(languageMode, 'మాట్లాడటానికి మైక్ నొక్కండి', 'Tap mic to speak', 'Tap the microphone to speak');

  const quickPrompts = QUICK_VOICE_PROMPTS[languageMode];

  return (
    <div className="space-y-6">
      {/* Compact Editorial Hero Card (Desktop 2-col split, Mobile stacked) */}
      <section className="overflow-hidden rounded-3xl border border-[#E6E3DC] bg-white">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between p-5 sm:p-7 lg:col-span-7">
            <div>
              <p className="text-xs font-medium text-[#0B6B68]">
                {t(
                  languageMode,
                  'మీ గొంతు · మీ నైపుణ్యం · మీ భవిష్యత్తు',
                  'Your Voice · Your Skills · Your Future',
                  'Your Voice · Your Skills · Your Future',
                )}
              </p>
              <h1
                className="mt-2 text-2xl font-bold tracking-tight text-[#17191C] sm:text-3xl lg:text-4xl lang-te"
                style={{textWrap: 'balance'}}
              >
                {t(
                  languageMode,
                  'నమస్కారం! ఈరోజు నేను మీకు ఎలా సహాయం చేయాలి?',
                  'Namaskaram! Eeroju meeku em help kavali?',
                  'Welcome! What skill or opportunity can I help you with today?',
                )}
              </h1>
              <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#525866] sm:text-base">
                {t(
                  languageMode,
                  'తెలుగులో, టెంగ్లిష్‌లో లేదా ఇంగ్లీష్‌లో మాట్లాడండి. కోర్సులు, ప్రభుత్వ పథకాలు, PDF చదవడం మరియు ఉద్యోగ మార్గదర్శకత్వం అన్నీ సులభంగా పొందండి.',
                  'Telugu, Tenglish leda English lo maatladandi. Skills nerchukondi, verified schemes & PDF help pondandi.',
                  'Speak or type in Telugu, Tenglish, or English to learn skills step by step, verify government schemes, and read PDFs aloud.',
                )}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {/* Language Selector Segmented Control */}
              <div
                className="inline-flex rounded-xl bg-[#F3F2EE] p-1"
                role="group"
                aria-label="Language mode"
              >
                {(
                  [
                    {id: 'te' as LanguageMode, label: 'తెలుగు'},
                    {id: 'tenglish' as LanguageMode, label: 'Tenglish'},
                    {id: 'en' as LanguageMode, label: 'English'},
                  ]
                ).map((item) => {
                  const active = languageMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSetLanguage(item.id, true)}
                      className={`min-h-[40px] rounded-lg px-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-[#0B6B68] shadow-sm'
                          : 'text-[#525866] hover:text-[#17191C]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => void playSpokenTutorial()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6E3DC] bg-white px-4 py-2 text-sm font-medium text-[#17191C] hover:bg-[#F3F2EE] whitespace-nowrap shrink-0"
              >
                <HelpCircle className="h-4 w-4 text-[#0B6B68]" aria-hidden="true" />
                <span>
                  {t(languageMode, 'ఎలా వాడాలో వినండి', 'How to use (Audio)', 'Hear quick tutorial')}
                </span>
              </button>
            </div>
          </div>

          <div className="relative hidden min-h-[240px] bg-[#EBF5F4] lg:col-span-5 lg:block">
            <img
              src={HERO_IMAGE_URL}
              alt="Smiling rural South Indian woman listening to voice guidance on her smartphone"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 text-white">
              <p className="text-xs font-medium text-white/90">
                {t(
                  languageMode,
                  'మహిళల ఉచిత మార్గదర్శి · 1930 సైబర్ · 181 మహిళా సహాయం',
                  'Safety Helplines · 1930 Fraud · 181 Women · 112 Emergency',
                  'Safety Helplines · 1930 Cyber Fraud · 181 Women · 112 Emergency',
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Voice Dock + Conversation Stream */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Voice Control Anchor */}
        <div className="lg:col-span-5">
          <div className="flex flex-col items-center rounded-3xl border border-[#E6E3DC] bg-white p-6 text-center sm:p-8">
            {!isOnline && (
              <div className="mb-4 flex w-full items-center gap-2 rounded-xl border border-[#B45309]/30 bg-[#FEF3C7] px-3.5 py-2.5 text-left text-xs font-medium text-[#78350F]">
                <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{FRIENDLY_ERRORS.noInternet[languageMode]}</span>
              </div>
            )}

            {/* Single Large Central Microphone Button */}
            <div className="relative my-3 flex items-center justify-center">
              {(voiceState === 'listening' || voiceState === 'speaking') && (
                <span
                  aria-hidden="true"
                  className={`animate-voice-ring absolute h-28 w-28 rounded-full ${
                    voiceState === 'listening' ? 'bg-[#B91C1C]' : 'bg-[#0B6B68]'
                  }`}
                />
              )}
              <button
                type="button"
                onClick={handleMicPress}
                aria-label={statusLabel}
                className={`relative z-10 flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full text-white shadow-md transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B6B68] ${
                  voiceState === 'listening'
                    ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                    : voiceState === 'speaking'
                      ? 'bg-[#085451] hover:bg-[#06413F]'
                      : voiceState === 'thinking' || voiceState === 'transcribing'
                        ? 'bg-[#525866]'
                        : 'bg-[#0B6B68] hover:bg-[#085451]'
                }`}
              >
                {voiceState === 'thinking' || voiceState === 'transcribing' ? (
                  <Loader2 className="h-10 w-10 animate-spin" aria-hidden="true" />
                ) : voiceState === 'listening' ? (
                  <MicOff className="h-10 w-10" aria-hidden="true" />
                ) : voiceState === 'speaking' ? (
                  <Square className="h-9 w-9 fill-current" aria-hidden="true" />
                ) : (
                  <Mic className="h-10 w-10" aria-hidden="true" />
                )}
              </button>
            </div>

            <p className="mt-2 text-base font-semibold text-[#17191C] lang-te">
              {statusLabel}
            </p>
            <p className="mt-1 text-xs text-[#525866]">
              {profile.lowDataMode
                ? t(
                    languageMode,
                    'లో-డేటా మోడ్ ఆన్‌లో ఉంది — టెక్స్ట్ ముందుగా చూపబడుతుంది.',
                    'Low-data mode on — text first, phone voice used.',
                    'Low-data mode is on — text first to save mobile data.',
                  )
                : t(
                    languageMode,
                    'తెలుగు, Tenglish లేదా English — మీరు మాట్లాడే శైలిలోనే జవాబు వస్తుంది.',
                    'Auto-detects Telugu, Tenglish, and English replies.',
                    'Automatically matches your language style (Telugu, Tenglish, or English).',
                  )}
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 w-full rounded-xl border border-[#B91C1C]/25 bg-[#FEE2E2] px-4 py-3 text-left text-sm text-[#7F1D1D]"
              >
                {errorMsg}
              </div>
            )}

            {/* Quick Starter Voice Prompts */}
            <div className="mt-6 w-full text-left">
              <p className="mb-2 text-xs font-medium text-[#525866]">
                {t(languageMode, 'ఇలా అడిగి ప్రయత్నించండి', 'Try asking', 'Try asking')}
              </p>
              <div className="flex flex-col gap-2">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt, true)}
                    disabled={voiceState === 'thinking' || voiceState === 'transcribing'}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] px-3.5 py-2.5 text-left text-sm text-[#17191C] transition-colors hover:border-[#0B6B68]/40 hover:bg-[#EBF5F4] disabled:opacity-50"
                  >
                    <span className="line-clamp-1">{prompt}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#0B6B68]" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Conversation Thread + Text Chat Fallback */}
        <div className="flex flex-col rounded-3xl border border-[#E6E3DC] bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E6E3DC] px-5 py-3.5">
            <h2 className="text-base font-semibold text-[#17191C]">
              {t(languageMode, 'సంభాషణ', 'Conversation', 'Conversation')}
            </h2>
            {speakingMessageId && (
              <button
                type="button"
                onClick={() => {
                  stopAllSpeech();
                  setSpeakingMessageId(null);
                  setVoiceState('idle');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#FEE2E2] px-3 text-xs font-semibold text-[#B91C1C]"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                {t(languageMode, 'వాయిస్ ఆపు', 'Stop audio', 'Stop audio')}
              </button>
            )}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5 max-h-[520px] min-h-[300px]">
            {messages.length === 0 ? (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl bg-[#FAFAF8] p-6 text-center">
                <Volume2 className="h-8 w-8 text-[#0B6B68]" aria-hidden="true" />
                <p className="mt-3 text-base font-semibold text-[#17191C] lang-te">
                  {t(
                    languageMode,
                    'మైక్ నొక్కి మాట్లాడండి లేదా కింద టైప్ చేయండి',
                    'Mic nokki maatladandi leda kindha type cheyandi',
                    'Press the mic to speak or type a message below',
                  )}
                </p>
                <p className="mt-1 max-w-sm text-sm text-[#525866]">
                  {t(
                    languageMode,
                    'మీ పేరు, ఆధార్, OTP లేదా బ్యాంక్ వివరాలు అడగకుండానే సురక్షితంగా నేర్చుకోవచ్చు.',
                    'Mee OTP, Aadhaar, bank details eppudu adagam — poorthiga safe.',
                    'We never ask for passwords, OTPs, PINs, Aadhaar, or bank details.',
                  )}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isPlayingThis = speakingMessageId === msg.id;
                const recCourses = (msg.recommendedSkills || [])
                  .map((id) => SKILL_COURSES.find((c) => c.id === id))
                  .filter(Boolean);

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                        isUser
                          ? 'bg-[#0B6B68] text-white'
                          : 'border border-[#E6E3DC] bg-[#FAFAF8] text-[#17191C]'
                      }`}
                    >
                      <p className="whitespace-pre-line lang-te">{msg.text}</p>

                      {!isUser && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[#E6E3DC] pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (isPlayingThis) {
                                stopAllSpeech();
                                setSpeakingMessageId(null);
                                setVoiceState('idle');
                              } else {
                                void playReplyAudio(msg.id, msg.ttsText || msg.text);
                              }
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#0B6B68] hover:bg-[#EBF5F4]"
                          >
                            {isPlayingThis ? (
                              <>
                                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                                {t(languageMode, 'ఆపండి', 'Stop', 'Stop')}
                              </>
                            ) : (
                              <>
                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                {t(languageMode, 'మళ్లీ వినండి', 'Replay', 'Replay')}
                              </>
                            )}
                          </button>
                          {msg.detectedStyle && (
                            <span className="text-xs text-[#525866]">
                              ·{' '}
                              {msg.detectedStyle === 'te'
                                ? 'తెలుగు'
                                : msg.detectedStyle.startsWith('tenglish')
                                  ? 'Tenglish'
                                  : 'English'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {!isUser && msg.safetyAlert && msg.safetyAlert !== 'none' && (
                      <div className="mt-2 w-full max-w-[92%] sm:max-w-[85%]">
                        <SafetyBanner type={msg.safetyAlert} languageMode={languageMode} />
                      </div>
                    )}

                    {/* Verified Grounded Source Links */}
                    {!isUser && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2 flex w-full max-w-[92%] flex-wrap gap-2 sm:max-w-[85%]">
                        {msg.sources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E6E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#0B6B68] hover:bg-[#EBF5F4]"
                          >
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="max-w-[200px] truncate">{src.title}</span>
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Recommended Skill Direct Links */}
                    {!isUser && recCourses.length > 0 && (
                      <div className="mt-2 flex w-full max-w-[92%] flex-wrap gap-2 sm:max-w-[85%]">
                        {recCourses.map((course) =>
                          course ? (
                            <button
                              key={course.id}
                              type="button"
                              onClick={() => onOpenSkill(course.id)}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#EBF5F4] px-3.5 py-2 text-xs font-semibold text-[#085451] hover:bg-[#d7ebe9]"
                            >
                              <span>
                                {languageMode === 'te'
                                  ? course.nameTe
                                  : languageMode === 'tenglish'
                                    ? course.nameTenglish
                                    : course.nameEn}
                              </span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : null,
                        )}
                      </div>
                    )}

                    {/* Follow-up prompt suggestions */}
                    {!isUser && msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                      <div className="mt-2 flex w-full max-w-[92%] flex-wrap gap-2 sm:max-w-[85%]">
                        {msg.suggestedFollowUps.map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => void sendMessage(f, true)}
                            className="min-h-[36px] rounded-xl border border-[#E6E3DC] bg-white px-3 py-1.5 text-xs text-[#525866] hover:border-[#0B6B68]/40 hover:text-[#17191C]"
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Text Chat Input Fallback */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(inputText, false);
            }}
            className="flex items-center gap-2 border-t border-[#E6E3DC] p-3 sm:p-4"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={t(
                languageMode,
                'ఇక్కడ తెలుగు లేదా Tenglish లో టైప్ చేయండి…',
                'Type here (e.g. Naaku tailoring kavali)…',
                'Type your question here…',
              )}
              className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] px-4 text-sm text-[#17191C] placeholder:text-[#525866]/70 focus:border-[#0B6B68] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || voiceState === 'thinking' || voiceState === 'transcribing'}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-[#0B6B68] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#085451] disabled:opacity-45"
              aria-label="Send message"
            >
              <Send className="h-5 w-5" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
