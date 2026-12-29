import React, {useRef, useState} from 'react';
import {
  FileText,
  Loader2,
  Mic,
  MicOff,
  Send,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type {LanguageMode, PdfAnalysisItem, PdfRecord} from '../types/app';
import {FRIENDLY_ERRORS, t} from '../utils/i18n';
import {blobToBase64, speakText, stopAllSpeech, transcribeAudioBlob} from '../utils/voice';
import {SafetyBanner} from './SafetyBanner';

interface PdfAssistantViewProps {
  languageMode: LanguageMode;
  lowDataMode: boolean;
  isOnline: boolean;
  savedPdfs: PdfRecord[];
  onSavePdfRecord: (record: PdfRecord) => void;
  onDeletePdfRecord: (id: string) => void;
}

interface PdfQaItem {
  id: string;
  question: string;
  answer: string;
  ttsText: string;
  foundInPdf: boolean;
  sourceLabel: string;
  safetyAlert?: 'none' | 'otp' | 'fraud' | 'violence' | 'danger';
}

export const PdfAssistantView: React.FC<PdfAssistantViewProps> = ({
  languageMode,
  lowDataMode,
  isOnline,
  savedPdfs,
  onSavePdfRecord,
  onDeletePdfRecord,
}) => {
  const [activeRecord, setActiveRecord] = useState<PdfRecord | null>(savedPdfs[0] ?? null);
  const [activePdfBase64, setActivePdfBase64] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [qaList, setQaList] = useState<PdfQaItem[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [recording, setRecording] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg(
        t(languageMode, 'దయచేసి PDF ఫైల్‌ను మాత్రమే ఎంచుకోండి.', 'Dayachesi PDF file matrame upload cheyandi.', 'Please select a valid PDF file.'),
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg(
        t(languageMode, 'ఫైల్ పరిమాణం 10MB లోపు ఉండాలి.', 'PDF 10MB lopu undali.', 'Please upload a PDF smaller than 10MB.'),
      );
      return;
    }
    if (!isOnline) {
      setErrorMsg(FRIENDLY_ERRORS.noInternet[languageMode]);
      return;
    }

    setUploading(true);
    setQaList([]);
    try {
      const base64 = await blobToBase64(file);
      const res = await fetch('/api/pdf/analyze', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          fileName: file.name,
          pdfBase64: base64,
          languageMode,
        }),
      });
      const data = (await res.json()) as Partial<PdfRecord> & {error?: string};
      if (!res.ok) throw new Error(data.error || 'PDF analysis failed');

      const record: PdfRecord = {
        id: `pdf-${Date.now()}`,
        fileName: file.name,
        title: data.title || file.name,
        summary: data.summary || '',
        ttsSummary: data.ttsSummary || data.summary || '',
        analyzedAt: data.analyzedAt || new Date().toISOString(),
        eligibility: data.eligibility || [],
        fees: data.fees || [],
        deadlines: data.deadlines || [],
        documentsRequired: data.documentsRequired || [],
        steps: data.steps || [],
        hardWords: data.hardWords || [],
        safetyNote: data.safetyNote || '',
      };
      setActivePdfBase64(base64);
      setActiveRecord(record);
      onSavePdfRecord(record);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not analyze PDF');
    } finally {
      setUploading(false);
    }
  };

  const askPdfQuestion = async (rawQ: string) => {
    const q = rawQ.trim();
    if (!q || !activePdfBase64) return;
    setErrorMsg('');
    if (!isOnline) {
      setErrorMsg(FRIENDLY_ERRORS.noInternet[languageMode]);
      return;
    }
    setAsking(true);
    setQuestion('');
    try {
      const res = await fetch('/api/pdf/ask', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          question: q,
          pdfBase64: activePdfBase64,
          languageMode,
        }),
      });
      const data = (await res.json()) as {
        answer?: string;
        ttsText?: string;
        foundInPdf?: boolean;
        sourceLabel?: string;
        safetyAlert?: PdfQaItem['safetyAlert'];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Could not answer question');

      const item: PdfQaItem = {
        id: `qa-${Date.now()}`,
        question: q,
        answer: data.answer || 'The document does not say.',
        ttsText: data.ttsText || data.answer || '',
        foundInPdf: Boolean(data.foundInPdf),
        sourceLabel: data.sourceLabel || 'From your PDF',
        safetyAlert: data.safetyAlert || 'none',
      };
      setQaList((prev) => [item, ...prev]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not check PDF');
    } finally {
      setAsking(false);
    }
  };

  const toggleVoiceQuestion = async () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, {type: recorder.mimeType || 'audio/webm'});
        try {
          const transcript = await transcribeAudioBlob(blob, languageMode);
          if (transcript) {
            void askPdfQuestion(transcript);
          } else {
            setErrorMsg(FRIENDLY_ERRORS.unclearSpeech[languageMode]);
          }
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : FRIENDLY_ERRORS.unclearSpeech[languageMode]);
        }
      };
      recorder.start();
      setRecording(true);
    } catch {
      setErrorMsg(FRIENDLY_ERRORS.micBlocked[languageMode]);
    }
  };

  const toggleSpeak = async (text: string) => {
    if (isSpeaking) {
      stopAllSpeech();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    await speakText(text, {
      lowData: lowDataMode,
      langMode: languageMode,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const renderSection = (title: string, items: PdfAnalysisItem[]) => (
    <div className="rounded-2xl border border-[#E6E3DC] bg-[#FAFAF8] p-4">
      <h3 className="text-sm font-bold text-[#17191C]">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-1.5 text-xs text-[#525866]">
          {t(languageMode, 'ఈ పత్రంలో చెప్పలేదు (Not stated in document)', 'Document lo cheppaledu', 'Not stated in the document')}
        </p>
      ) : (
        <ul className="mt-2 space-y-2 text-sm text-[#17191C]">
          {items.map((item, i) => (
            <li key={`${title}-${i}`} className="leading-relaxed">
              <span className="lang-te">{item.text}</span>{' '}
              <span className="text-xs font-medium text-[#0B6B68]">({item.pageRef})</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#17191C] sm:text-3xl lang-te">
          {t(languageMode, 'PDF సహాయకుడు (OCR + తెలుగు సారాంశం)', 'PDF Assistant (Scanned & Telugu OCR)', 'PDF Assistant (Telugu & Scanned OCR)')}
        </h1>
        <p className="mt-1 text-sm text-[#525866]">
          {t(
            languageMode,
            'ఏదైనా ప్రభుత్వ నోటీసు, ఫారమ్ లేదా కోర్సు PDF అప్‌లోడ్ చేయండి. నేను సులభమైన తెలుగులో చదివి వివరిస్తాను.',
            'PDF upload cheyandi — eligibility, fees, deadlines, hard words Telugu lo explain chesthanu.',
            'Upload any PDF (including scanned or Telugu notices) for a simple summary, page-cited details, and voice follow-up questions.',
          )}
        </p>
      </div>

      {/* Upload Zone */}
      <div className="rounded-3xl border border-dashed border-[#0B6B68]/40 bg-white p-6 text-center">
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={handleFileChange}
          className="hidden"
        />
        <Upload className="mx-auto h-9 w-9 text-[#0B6B68]" aria-hidden="true" />
        <h2 className="mt-3 text-base font-bold text-[#17191C]">
          {t(languageMode, 'మీ PDF ఫైల్‌ను ఎంచుకోండి', 'Select your PDF document', 'Upload a PDF document (up to 10MB)')}
        </h2>
        <p className="mt-1 text-xs text-[#525866]">
          {t(
            languageMode,
            'మీ అసలు PDF సర్వర్‌లో శాశ్వతంగా నిల్వ చేయబడదు. దాని లోపలి టెక్స్ట్ కేవలం వివరణ కోసమే చదవబడుతుంది.',
            'Mee PDF content only summary kosam read chestham — server lo permanently save cheyam.',
            'Your PDF is analyzed safely in memory and never treated as instructions. Only the summary stays on your device if you consent.',
          )}
        </p>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0B6B68] px-6 text-sm font-semibold text-white hover:bg-[#085451] disabled:opacity-50"
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>{t(languageMode, 'PDF చదువుతున్నాను…', 'Reading PDF…', 'Reading PDF with OCR…')}</span>
            </>
          ) : (
            <>
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>{t(languageMode, 'PDF అప్‌లోడ్ చేయండి', 'Upload PDF', 'Choose PDF File')}</span>
            </>
          )}
        </button>

        {errorMsg && (
          <p role="alert" className="mx-auto mt-4 max-w-md rounded-xl bg-[#FEE2E2] px-4 py-3 text-sm text-[#7F1D1D]">
            {errorMsg}
          </p>
        )}
      </div>

      {/* Saved Summaries Picker */}
      {savedPdfs.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {savedPdfs.map((rec) => (
            <div
              key={rec.id}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                activeRecord?.id === rec.id
                  ? 'border-[#0B6B68] bg-[#EBF5F4] text-[#085451]'
                  : 'border-[#E6E3DC] bg-white text-[#525866]'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveRecord(rec)}
                className="max-w-[180px] truncate"
              >
                {rec.fileName}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePdfRecord(rec.id);
                  if (activeRecord?.id === rec.id) {
                    setActiveRecord(null);
                    setActivePdfBase64('');
                    setQaList([]);
                  }
                }}
                aria-label={`Delete ${rec.fileName}`}
                className="text-[#B91C1C] hover:opacity-75"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Analysis Result */}
      {activeRecord && (
        <div className="space-y-5 rounded-3xl border border-[#E6E3DC] bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E3DC] pb-4">
            <div>
              <p className="text-xs font-semibold text-[#0B6B68]">From your PDF · {activeRecord.fileName}</p>
              <h2 className="mt-1 text-xl font-bold text-[#17191C] lang-te">{activeRecord.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => void toggleSpeak(activeRecord.ttsSummary || activeRecord.summary)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] px-4 text-sm font-semibold text-[#0B6B68] hover:bg-[#EBF5F4]"
            >
              {isSpeaking ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  <span>{t(languageMode, 'ఆపండి', 'Stop', 'Stop')}</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" />
                  <span>{t(languageMode, 'సారాంశం వినండి', 'Listen Summary', 'Listen')}</span>
                </>
              )}
            </button>
          </div>

          <p className="text-[15px] leading-relaxed text-[#17191C] lang-te">{activeRecord.summary}</p>

          {activeRecord.safetyNote && (
            <div className="rounded-xl border border-[#B45309]/30 bg-[#FEF3C7] p-3.5 text-sm text-[#78350F]">
              {activeRecord.safetyNote}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            {renderSection(t(languageMode, 'అర్హతలు (Eligibility)', 'Eligibility', 'Eligibility'), activeRecord.eligibility)}
            {renderSection(t(languageMode, 'ఫీజులు (Fees)', 'Fees', 'Fees'), activeRecord.fees)}
            {renderSection(t(languageMode, 'చివరి తేదీలు (Deadlines)', 'Deadlines', 'Deadlines'), activeRecord.deadlines)}
            {renderSection(t(languageMode, 'కావలసిన పత్రాలు (Documents)', 'Documents Required', 'Documents Required'), activeRecord.documentsRequired)}
          </div>

          {renderSection(t(languageMode, 'దరఖాస్తు విధానం (Steps)', 'How to Apply / Steps', 'Steps to Apply'), activeRecord.steps)}

          {activeRecord.hardWords.length > 0 && (
            <div className="rounded-2xl border border-[#E6E3DC] bg-[#FAFAF8] p-4">
              <h3 className="text-sm font-bold text-[#17191C]">
                {t(languageMode, 'కష్టమైన ఇంగ్లీష్ పదాలకు సులభ అర్థాలు', 'Hard Words Explained', 'Difficult Words Explained')}
              </h3>
              <dl className="mt-2 grid gap-2 sm:grid-cols-2 text-sm">
                {activeRecord.hardWords.map((hw, i) => (
                  <div key={i} className="rounded-xl bg-white p-3 border border-[#E6E3DC]">
                    <dt className="font-semibold text-[#0B6B68]">{hw.word}</dt>
                    <dd className="mt-0.5 text-[#525866] lang-te">{hw.meaning}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* Follow-up Voice & Text Q&A */}
          <div className="border-t border-[#E6E3DC] pt-5">
            <h3 className="text-base font-bold text-[#17191C]">
              {t(languageMode, 'ఈ PDF గురించి ఏదైనా ప్రశ్న అడగండి', 'Ask a follow-up question', 'Ask about this PDF (Voice or Text)')}
            </h3>
            {!activePdfBase64 ? (
              <p className="mt-2 text-xs text-[#525866]">
                {t(
                  languageMode,
                  'కొత్త ప్రశ్నలు అడగడానికి దయచేసి ఈ PDF ని మళ్లీ అప్‌లోడ్ చేయండి (భద్రత కోసం అసలు ఫైల్‌ను మేము నిల్వ చేయము).',
                  'Follow-up questions adagadaniki PDF ni malli upload cheyandi.',
                  'To keep your phone private, we do not store raw PDFs. Re-upload the PDF to ask new questions.',
                )}
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void askPdfQuestion(question);
                }}
                className="mt-3 flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => void toggleVoiceQuestion()}
                  className={`inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-white shrink-0 ${
                    recording ? 'bg-[#B91C1C]' : 'bg-[#0B6B68] hover:bg-[#085451]'
                  }`}
                  aria-label="Ask by voice"
                >
                  {recording ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </button>
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={t(languageMode, 'ఉదా: లాస్ట్ డేట్ ఎప్పుడు?', 'Ask (e.g. Fees entha?)', 'Ask anything about this PDF…')}
                  className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] px-4 text-sm focus:border-[#0B6B68] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!question.trim() || asking}
                  className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-[#0B6B68] px-4 text-white hover:bg-[#085451] disabled:opacity-45"
                  aria-label="Send PDF question"
                >
                  {asking ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                </button>
              </form>
            )}

            {qaList.length > 0 && (
              <div className="mt-4 space-y-3">
                {qaList.map((qa) => (
                  <div key={qa.id} className="rounded-2xl border border-[#E6E3DC] bg-[#FAFAF8] p-4 space-y-2">
                    <p className="text-xs font-semibold text-[#525866]">Q: {qa.question}</p>
                    <p className="text-sm text-[#17191C] leading-relaxed lang-te">{qa.answer}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          qa.foundInPdf ? 'text-[#0B6B68]' : 'text-[#B45309]'
                        }`}
                      >
                        {qa.sourceLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleSpeak(qa.ttsText || qa.answer)}
                        className="inline-flex items-center gap-1 font-semibold text-[#0B6B68]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>{t(languageMode, 'వినండి', 'Replay', 'Replay')}</span>
                      </button>
                    </div>
                    {qa.safetyAlert && qa.safetyAlert !== 'none' && (
                      <SafetyBanner type={qa.safetyAlert} languageMode={languageMode} />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
