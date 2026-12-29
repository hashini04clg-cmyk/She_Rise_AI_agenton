import React, {useState} from 'react';
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  Phone,
  Shield,
  Trash2,
} from 'lucide-react';
import type {
  LanguageMode,
  PdfRecord,
  SavedResource,
  SkillProgress,
  UserProfile,
} from '../types/app';
import {HELPLINES, SKILL_COURSES} from '../data/skills';
import {t} from '../utils/i18n';

interface DashboardHubViewProps {
  languageMode: LanguageMode;
  profile: UserProfile;
  progressMap: Record<string, SkillProgress>;
  savedResources: SavedResource[];
  savedPdfs: PdfRecord[];
  chatCount: number;
  isOnline: boolean;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onOpenSkill: (id: string) => void;
  onRemoveResource: (id: string) => void;
  onClearChat: () => void;
  onWipeAllData: () => void;
}

interface ResumeResult {
  objective: string;
  highlights: string[];
  careerPaths: string[];
  interviewTips: string[];
  dailyGoalSuggestion: string;
}

export const DashboardHubView: React.FC<DashboardHubViewProps> = ({
  languageMode,
  profile,
  progressMap,
  savedResources,
  savedPdfs,
  chatCount,
  isOnline,
  onUpdateProfile,
  onOpenSkill,
  onRemoveResource,
  onClearChat,
  onWipeAllData,
}) => {
  const [showResume, setShowResume] = useState(false);
  const [resumeName, setResumeName] = useState(profile.displayName);
  const [resumeEdu, setResumeEdu] = useState('');
  const [resumeSkills, setResumeSkills] = useState('');
  const [resumeGoal, setResumeGoal] = useState('');
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeData, setResumeData] = useState<ResumeResult | null>(null);
  const [resumeError, setResumeError] = useState('');
  const [confirmWipe, setConfirmWipe] = useState(false);

  const completedTotal = Object.values(progressMap).reduce(
    (sum, p) => sum + p.completedLessonIds.length,
    0,
  );
  const totalLessons = SKILL_COURSES.reduce((sum, c) => sum + c.lessons.length, 0);
  const activeCourse =
    SKILL_COURSES.find((c) => c.id === profile.currentSkillId) ?? SKILL_COURSES[0];
  const goalPct = Math.min(
    100,
    Math.round((profile.todayMinutesDone / Math.max(1, profile.dailyGoalMinutes)) * 100),
  );

  const handleBuildResume = async (e: React.FormEvent) => {
    e.preventDefault();
    setResumeError('');
    if (!isOnline) {
      setResumeError(
        t(languageMode, 'ఇంటర్నెట్ అవసరం.', 'Internet kavali.', 'Internet connection is required.'),
      );
      return;
    }
    setResumeLoading(true);
    try {
      const res = await fetch('/api/career/resume', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name: resumeName,
          education: resumeEdu,
          skills: resumeSkills,
          goal: resumeGoal,
          languageMode,
        }),
      });
      const data = (await res.json()) as ResumeResult & {error?: string};
      if (!res.ok) throw new Error(data.error || 'Could not generate guidance');
      setResumeData(data);
    } catch (err) {
      setResumeError(err instanceof Error ? err.message : 'Error');
    } finally {
      setResumeLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#17191C] sm:text-3xl lang-te">
          {t(languageMode, 'నా పురోగతి & గోప్యతా నియంత్రణలు', 'My Learning Hub & Privacy', 'My Progress & Privacy Hub')}
        </h1>
        <p className="mt-1 text-sm text-[#525866]">
          {t(
            languageMode,
            'మీ నేర్చుకునే పురోగతి, రోజువారీ లక్ష్యం, సేవ్ చేసిన లింకులు మరియు భద్రతా సెట్టింగ్స్ అన్నీ ఇక్కడే ఉన్నాయి.',
            'Mee progress, daily goal, saved links, mariyu privacy settings ikkada unnayi.',
            'Track your daily goal, resume courses, open saved links, and control your encrypted on-device data.',
          )}
        </p>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E6E3DC] bg-white p-5">
          <p className="text-xs font-medium text-[#525866]">
            {t(languageMode, 'పూర్తయిన పాఠాలు', 'Completed Lessons', 'Completed Lessons')}
          </p>
          <p className="mt-2 text-3xl font-bold text-[#17191C] tabular-nums">
            {completedTotal}
            <span className="text-base font-normal text-[#525866]"> / {totalLessons}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6E3DC] bg-white p-5">
          <p className="text-xs font-medium text-[#525866]">
            {t(languageMode, 'ఈరోజు లక్ష్యం', 'Today’s Goal', 'Daily Learning Goal')}
          </p>
          <p className="mt-2 text-3xl font-bold text-[#0B6B68] tabular-nums">
            {profile.todayMinutesDone}
            <span className="text-base font-normal text-[#525866]"> / {profile.dailyGoalMinutes} min</span>
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#F3F2EE]">
            <div className="h-full rounded-full bg-[#0B6B68]" style={{width: `${goalPct}%`}} />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E3DC] bg-white p-5">
          <p className="text-xs font-medium text-[#525866]">
            {t(languageMode, 'సేవ్ చేసిన వనరులు', 'Saved Links & PDFs', 'Saved Resources')}
          </p>
          <p className="mt-2 text-3xl font-bold text-[#17191C] tabular-nums">
            {savedResources.length + savedPdfs.length}
          </p>
          <p className="mt-1 text-xs text-[#525866] tabular-nums">
            {savedResources.length} links · {savedPdfs.length} PDF summaries
          </p>
        </div>
      </div>

      {/* Continue Learning + Career Builder */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E6E3DC] bg-white p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-[#0B6B68]">
              {t(languageMode, 'ప్రస్తుత కోర్సు', 'Current Course', 'Continue Learning')}
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#17191C] lang-te">
              {languageMode === 'te'
                ? activeCourse.nameTe
                : languageMode === 'tenglish'
                  ? activeCourse.nameTenglish
                  : activeCourse.nameEn}
            </h2>
            <p className="mt-1.5 text-sm text-[#525866]">
              {languageMode === 'en' ? activeCourse.shortDescEn : activeCourse.shortDescTe}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenSkill(activeCourse.id)}
            className="mt-5 inline-flex min-h-[48px] w-fit items-center gap-2 rounded-xl bg-[#0B6B68] px-5 text-sm font-semibold text-white hover:bg-[#085451]"
          >
            <span>{t(languageMode, 'ఆపిన దగ్గర నుండి కొనసాగించు', 'Resume Course', 'Resume Learning')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-2xl border border-[#E6E3DC] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#0B6B68]">
                {t(languageMode, 'కెరీర్ మార్గదర్శి', 'Career Guidance', 'Career Guidance')}
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#17191C]">
                {t(languageMode, 'సాధారణ రెజ్యూమే బిల్డర్ & ఇంటర్వ్యూ చిట్కాలు', 'Simple Resume Builder', 'Simple Resume & Interview Tips')}
              </h2>
            </div>
            <Briefcase className="h-6 w-6 text-[#0B6B68] shrink-0" aria-hidden="true" />
          </div>
          {!showResume ? (
            <button
              type="button"
              onClick={() => setShowResume(true)}
              className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] px-5 text-sm font-semibold text-[#17191C] hover:bg-[#EBF5F4]"
            >
              <span>{t(languageMode, 'ఇప్పుడే తయారు చేయండి', 'Start Simple Resume', 'Build Starter Resume')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <form onSubmit={handleBuildResume} className="mt-4 space-y-2.5">
              <input
                type="text"
                required
                value={resumeName}
                onChange={(e) => setResumeName(e.target.value)}
                placeholder={t(languageMode, 'మీ పేరు', 'Your name', 'Your name')}
                className="min-h-[44px] w-full rounded-xl border border-[#E6E3DC] px-3.5 text-sm"
              />
              <input
                type="text"
                value={resumeEdu}
                onChange={(e) => setResumeEdu(e.target.value)}
                placeholder={t(languageMode, 'చదువు (ఉదా: 10వ తరగతి / ఇంటర్)', 'Education (optional)', 'Education (optional)')}
                className="min-h-[44px] w-full rounded-xl border border-[#E6E3DC] px-3.5 text-sm"
              />
              <input
                type="text"
                value={resumeSkills}
                onChange={(e) => setResumeSkills(e.target.value)}
                placeholder={t(languageMode, 'మీ నైపుణ్యాలు (ఉదా: టైలరింగ్, వంట, కంప్యూటర్)', 'Your skills', 'Your skills (e.g. tailoring, cooking)')}
                className="min-h-[44px] w-full rounded-xl border border-[#E6E3DC] px-3.5 text-sm"
              />
              <input
                type="text"
                required
                value={resumeGoal}
                onChange={(e) => setResumeGoal(e.target.value)}
                placeholder={t(languageMode, 'మీ లక్ష్యం (ఉదా: ఇంటి వద్ద వ్యాపారం / ఆఫీస్ పని)', 'Goal (e.g. small business / job)', 'Your goal')}
                className="min-h-[44px] w-full rounded-xl border border-[#E6E3DC] px-3.5 text-sm"
              />
              <button
                type="submit"
                disabled={resumeLoading}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0B6B68] px-5 text-sm font-semibold text-white hover:bg-[#085451] disabled:opacity-50"
              >
                {resumeLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t(languageMode, 'మార్గదర్శకత్వం పొందండి', 'Generate Plan', 'Create Resume Guide')}</span>
              </button>
              {resumeError && <p className="text-xs text-[#B91C1C]">{resumeError}</p>}
            </form>
          )}

          {resumeData && (
            <div className="mt-4 space-y-2 rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] p-4 text-sm">
              <p className="font-semibold text-[#0B6B68]">{resumeData.objective}</p>
              <ul className="list-disc pl-5 text-xs text-[#525866] space-y-1">
                {resumeData.interviewTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
              <p className="text-xs font-medium text-[#17191C]">
                Daily goal: {resumeData.dailyGoalSuggestion}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Saved Resources */}
      <section className="rounded-2xl border border-[#E6E3DC] bg-white p-5">
        <div className="flex items-center gap-2">
          <Bookmark className="h-5 w-5 text-[#0B6B68]" aria-hidden="true" />
          <h2 className="text-lg font-bold text-[#17191C]">
            {t(languageMode, 'సేవ్ చేసిన కోర్సులు & పథకాలు', 'Saved Resources', 'Saved Resources')}
          </h2>
        </div>
        {savedResources.length === 0 ? (
          <p className="mt-3 text-sm text-[#525866]">
            {t(
              languageMode,
              'ఇంకా ఏవీ సేవ్ చేయలేదు. "వెతుకు" విభాగం నుండి ముఖ్యమైన లింకులను సేవ్ చేసుకోండి.',
              'Inka em save cheyaledu. Find tab nundi useful links save chesukondi.',
              'No saved resources yet. Tap the bookmark icon on any verified link in Find.',
            )}
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[#E6E3DC]">
            {savedResources.map((res) => (
              <div key={res.id} className="flex items-center justify-between gap-3 py-3">
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1 group"
                >
                  <p className="truncate text-sm font-semibold text-[#0B6B68] group-hover:underline">
                    {res.title}
                  </p>
                  <p className="text-xs text-[#525866]">
                    {res.source} · Checked {res.lastChecked}
                  </p>
                </a>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#525866] hover:bg-[#F3F2EE]"
                    aria-label="Open saved link"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onRemoveResource(res.id)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2]"
                    aria-label="Remove saved link"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Privacy, Data Controls, Low-Data Mode & Shared Phone Lock */}
      <section className="rounded-2xl border border-[#E6E3DC] bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-[#0B6B68]" aria-hidden="true" />
          <h2 className="text-lg font-bold text-[#17191C]">
            {t(languageMode, 'గోప్యత, డేటా & లో-డేటా మోడ్', 'Privacy, Security & Low-Data Mode', 'Privacy, Data & Low-Data Mode')}
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex min-h-[64px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] p-4">
            <div>
              <p className="text-sm font-semibold text-[#17191C]">
                {t(languageMode, 'లో-డేటా మోడ్ (Low-Data Mode)', 'Low-Data Mode', 'Low-Data Mode')}
              </p>
              <p className="text-xs text-[#525866]">
                {t(languageMode, 'టెక్స్ట్ ముందుగా చూపుతుంది & ఫోన్ వాయిస్ వాడుతుంది.', 'Mobile data save chestundi.', 'Text first, local browser voice, saves mobile data.')}
              </p>
            </div>
            <input
              type="checkbox"
              checked={profile.lowDataMode}
              onChange={(e) => onUpdateProfile({lowDataMode: e.target.checked})}
              className="h-5 w-5 accent-[#0B6B68] shrink-0"
            />
          </label>

          <label className="flex min-h-[64px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] p-4">
            <div>
              <p className="text-sm font-semibold text-[#17191C]">
                {t(languageMode, 'ఈ ఫోన్‌లో నా పురోగతిని సేవ్ చేయండి', 'Save progress on this phone', 'Save progress on this device')}
              </p>
              <p className="text-xs text-[#525866]">
                {t(languageMode, 'AES-256 ఎన్క్రిప్ట్ చేసి ఈ పరికరంలో మాత్రమే ఉంచుతుంది.', 'Encrypted local storage.', 'Encrypted on-device storage only. Off = nothing saved.')}
              </p>
            </div>
            <input
              type="checkbox"
              checked={profile.consentGiven}
              onChange={(e) => onUpdateProfile({consentGiven: e.target.checked})}
              className="h-5 w-5 accent-[#0B6B68] shrink-0"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAFAF8] p-4 border border-[#E6E3DC] text-xs text-[#525866]">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-[#0B6B68]" />
            {t(
              languageMode,
              `మీ ఫోన్‌లో ఉన్న డేటా: ${chatCount} మెసేజ్‌లు, ${completedTotal} పాఠాలు, ${savedPdfs.length} PDF సారాంశాలు.`,
              `Stored: ${chatCount} chats, ${completedTotal} lessons, ${savedPdfs.length} PDFs.`,
              `Stored on device: ${chatCount} messages, ${completedTotal} completed lessons, ${savedPdfs.length} PDF summaries.`,
            )}
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6E3DC] bg-white px-4 text-sm font-medium text-[#17191C] hover:bg-[#F3F2EE]"
          >
            <Trash2 className="h-4 w-4 text-[#525866]" aria-hidden="true" />
            <span>{t(languageMode, 'చాట్ హిస్టరీ క్లియర్ చేయి', 'Clear Chat History', 'Clear Chat History')}</span>
          </button>

          {!confirmWipe ? (
            <button
              type="button"
              onClick={() => setConfirmWipe(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#B91C1C]/30 bg-[#FEE2E2] px-4 text-sm font-semibold text-[#7F1D1D] hover:bg-[#fecaca]"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>{t(languageMode, 'లాగ్ అవుట్ & డేటా డిలీట్', 'Log Out & Erase Data', 'Log Out & Erase All Data')}</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onWipeAllData();
                  setConfirmWipe(false);
                }}
                className="min-h-[44px] rounded-xl bg-[#B91C1C] px-4 text-sm font-semibold text-white hover:bg-[#991B1B]"
              >
                {t(languageMode, 'అవును, మొత్తం తొలగించు', 'Confirm Erase All', 'Yes, Erase Everything')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmWipe(false)}
                className="min-h-[44px] rounded-xl border border-[#E6E3DC] px-4 text-sm font-medium text-[#17191C]"
              >
                {t(languageMode, 'రద్దు', 'Cancel', 'Cancel')}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Emergency Helplines Footer Reference */}
      <section className="rounded-2xl border border-[#E6E3DC] bg-white p-5">
        <h2 className="text-base font-bold text-[#17191C]">
          {t(languageMode, 'ముఖ్యమైన ఉచిత సహాయ నంబర్లు (24/7)', 'Emergency & Safety Helplines', 'Free 24/7 Safety Helplines (India)')}
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {HELPLINES.map((h) => (
            <a
              key={h.number}
              href={`tel:${h.number}`}
              className="flex flex-col rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] p-4 transition-colors hover:border-[#0B6B68]/40"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-2xl font-bold text-[#B91C1C] tabular-nums">
                  {h.number}
                </span>
                <Phone className="h-4 w-4 text-[#B91C1C]" aria-hidden="true" />
              </div>
              <p className="mt-1 text-sm font-semibold text-[#17191C]">
                {languageMode === 'en' ? h.labelEn : h.labelTe}
              </p>
              <p className="mt-0.5 text-xs text-[#525866]">
                {languageMode === 'en' ? h.descEn : h.descTe}
              </p>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
};
