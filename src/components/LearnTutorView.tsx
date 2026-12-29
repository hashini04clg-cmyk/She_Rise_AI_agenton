import React, {useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Loader2,
  Scissors,
  Laptop,
  Utensils,
  Wallet,
  Smartphone,
  MessageCircle,
  Sparkles,
  Palette,
  Sprout,
  Megaphone,
  ShoppingBag,
  Briefcase,
  Volume2,
  Square,
} from 'lucide-react';
import type {LanguageMode, SkillCourse, SkillProgress} from '../types/app';
import {SKILL_COURSES} from '../data/skills';
import {t} from '../utils/i18n';
import {speakText, stopAllSpeech} from '../utils/voice';

interface LearnTutorViewProps {
  languageMode: LanguageMode;
  lowDataMode: boolean;
  progressMap: Record<string, SkillProgress>;
  selectedSkillId: string | null;
  isOnline: boolean;
  onSelectSkill: (id: string | null) => void;
  onCompleteLesson: (skillId: string, lessonId: string, minutes: number, note?: string) => void;
}

interface LiveTutorOutput {
  explanation: string;
  example: string;
  checkQuestion: string;
  feedback: string;
  assignment: string;
  ttsText: string;
}

function getCourseIcon(id: string) {
  switch (id) {
    case 'tailoring-embroidery':
      return Scissors;
    case 'computer-basics':
      return Laptop;
    case 'cooking-food':
      return Utensils;
    case 'financial-literacy':
      return Wallet;
    case 'digital-literacy':
      return Smartphone;
    case 'spoken-english':
      return MessageCircle;
    case 'communication':
      return MessageCircle;
    case 'beauty-wellness':
      return Sparkles;
    case 'handicrafts':
      return Palette;
    case 'agriculture':
      return Sprout;
    case 'digital-marketing':
      return Megaphone;
    case 'online-business':
      return ShoppingBag;
    default:
      return Briefcase;
  }
}

export const LearnTutorView: React.FC<LearnTutorViewProps> = ({
  languageMode,
  lowDataMode,
  progressMap,
  selectedSkillId,
  isOnline,
  onSelectSkill,
  onCompleteLesson,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | SkillCourse['category']>('all');
  const [lessonIndex, setLessonIndex] = useState(0);
  const [aiTutor, setAiTutor] = useState<LiveTutorOutput | null>(null);
  const [loadingTutor, setLoadingTutor] = useState(false);
  const [learnerAnswer, setLearnerAnswer] = useState('');
  const [tutorError, setTutorError] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const activeCourse = selectedSkillId
    ? SKILL_COURSES.find((c) => c.id === selectedSkillId) ?? null
    : null;

  const openCourse = (course: SkillCourse) => {
    stopAllSpeech();
    setIsSpeaking(false);
    setAiTutor(null);
    setLearnerAnswer('');
    setTutorError('');
    const saved = progressMap[course.id];
    const startIdx = saved
      ? Math.min(saved.currentLessonIndex, course.lessons.length - 1)
      : 0;
    setLessonIndex(Math.max(0, startIdx));
    onSelectSkill(course.id);
  };

  const askAiTutor = async (course: SkillCourse, answer?: string) => {
    if (!isOnline) {
      setTutorError(
        t(
          languageMode,
          'ఇంటర్నెట్ లేదు. కింది ఆఫ్‌లైన్ పాఠం చదువుకోండి.',
          'Offline lo unnaru. Kindha saved lesson chadavandi.',
          'You are offline. Use the cached offline lesson below.',
        ),
      );
      return;
    }
    const lesson = course.lessons[lessonIndex];
    setLoadingTutor(true);
    setTutorError('');
    try {
      const res = await fetch('/api/tutor/lesson', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          skillName: course.nameEn,
          topicTitle: languageMode === 'te' ? lesson.titleTe : lesson.titleEn,
          learnerAnswer: answer || '',
          languageMode,
        }),
      });
      const data = (await res.json()) as LiveTutorOutput & {error?: string};
      if (!res.ok) throw new Error(data.error || 'Tutor unavailable');
      setAiTutor(data);
      if (answer) {
        onCompleteLesson(course.id, lesson.id, 10, answer);
      }
    } catch (err) {
      setTutorError(err instanceof Error ? err.message : 'Could not load tutor');
    } finally {
      setLoadingTutor(false);
    }
  };

  const playLessonVoice = async (text: string) => {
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

  if (activeCourse) {
    const lesson = activeCourse.lessons[lessonIndex];
    const progress = progressMap[activeCourse.id];
    const completedSet = new Set(progress?.completedLessonIds || []);
    const isCompleted = completedSet.has(lesson.id);

    const lessonTitle =
      languageMode === 'te'
        ? lesson.titleTe
        : languageMode === 'tenglish'
          ? lesson.titleTenglish
          : lesson.titleEn;
    const lessonSummary =
      languageMode === 'te'
        ? lesson.summaryTe
        : languageMode === 'tenglish'
          ? lesson.summaryTenglish
          : lesson.summaryEn;
    const lessonExample = languageMode === 'en' ? lesson.exampleEn : lesson.exampleTe;
    const lessonAssignment = languageMode === 'en' ? lesson.assignmentEn : lesson.assignmentTe;

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopAllSpeech();
              setIsSpeaking(false);
              onSelectSkill(null);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6E3DC] bg-white px-4 text-sm font-medium text-[#17191C] hover:bg-[#F3F2EE]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t(languageMode, 'అన్ని నైపుణ్యాలు', 'All Skills', 'All Skills')}</span>
          </button>

          <p className="text-xs font-medium text-[#525866] tabular-nums">
            {completedSet.size} / {activeCourse.lessons.length}{' '}
            {t(languageMode, 'పాఠాలు పూర్తయ్యాయి', 'lessons complete', 'lessons completed')}
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Lesson Step Sidebar */}
          <aside className="rounded-2xl border border-[#E6E3DC] bg-white p-4 lg:col-span-4">
            <h2 className="text-lg font-bold text-[#17191C] lang-te">
              {languageMode === 'te'
                ? activeCourse.nameTe
                : languageMode === 'tenglish'
                  ? activeCourse.nameTenglish
                  : activeCourse.nameEn}
            </h2>
            <p className="mt-1 text-xs text-[#525866]">
              {activeCourse.level} · ~{activeCourse.estimatedMinutesPerDay} min/day · Offline Ready
            </p>
            <div className="mt-4 divide-y divide-[#E6E3DC]">
              {activeCourse.lessons.map((item, idx) => {
                const done = completedSet.has(item.id);
                const active = idx === lessonIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      stopAllSpeech();
                      setIsSpeaking(false);
                      setLessonIndex(idx);
                      setAiTutor(null);
                      setLearnerAnswer('');
                    }}
                    className={`flex min-h-[54px] w-full items-start gap-3 py-3 text-left transition-colors ${
                      active ? 'text-[#0B6B68]' : 'text-[#17191C] hover:text-[#0B6B68]'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0B6B68]" aria-hidden="true" />
                    ) : (
                      <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[#525866]/50" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm ${active ? 'font-bold' : 'font-medium'}`}>
                        {idx + 1}.{' '}
                        {languageMode === 'te'
                          ? item.titleTe
                          : languageMode === 'tenglish'
                            ? item.titleTenglish
                            : item.titleEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Lesson + Interactive AI Tutor */}
          <div className="space-y-4 lg:col-span-8">
            <div className="rounded-3xl border border-[#E6E3DC] bg-white p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#0B6B68] tabular-nums">
                    {t(
                      languageMode,
                      `పాఠం ${lessonIndex + 1}`,
                      `Lesson ${lessonIndex + 1}`,
                      `Lesson ${lessonIndex + 1}`,
                    )}{' '}
                    · {t(languageMode, 'ఆఫ్‌లైన్ క్యాష్డ్', 'Cached offline', 'Saved for offline')}
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-[#17191C] sm:text-2xl lang-te">
                    {lessonTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void playLessonVoice(aiTutor?.ttsText || `${lessonTitle}. ${lesson.summaryTe}`)
                  }
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] px-4 text-sm font-semibold text-[#0B6B68] hover:bg-[#EBF5F4]"
                >
                  {isSpeaking ? (
                    <>
                      <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                      {t(languageMode, 'ఆపు', 'Stop', 'Stop')}
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                      {t(languageMode, 'పాఠం వినండి', 'Listen', 'Listen')}
                    </>
                  )}
                </button>
              </div>

              <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-[#17191C]">
                <p className="lang-te">{lessonSummary}</p>

                <div className="rounded-2xl bg-[#FAFAF8] p-4 border border-[#E6E3DC]">
                  <p className="text-xs font-semibold text-[#525866]">
                    {t(languageMode, 'రోజువారీ ఉదాహరణ', 'Practical Example', 'Practical Example')}
                  </p>
                  <p className="mt-1 lang-te">{lessonExample}</p>
                </div>

                <div className="rounded-2xl bg-[#EBF5F4] p-4">
                  <p className="text-xs font-semibold text-[#085451]">
                    {t(languageMode, 'ఈరోజు చిన్న హోమ్ వర్క్', 'Small Assignment', 'Today’s Small Assignment')}
                  </p>
                  <p className="mt-1 text-[#085451] lang-te">{lessonAssignment}</p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onCompleteLesson(activeCourse.id, lesson.id, 10)}
                  className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors ${
                    isCompleted
                      ? 'bg-[#EBF5F4] text-[#085451]'
                      : 'bg-[#0B6B68] text-white hover:bg-[#085451]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isCompleted
                      ? t(languageMode, 'పూర్తయింది!', 'Completed!', 'Completed!')
                      : t(languageMode, 'పాఠం పూర్తయిందని గుర్తించు', 'Mark Lesson Complete', 'Mark Lesson Complete')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void askAiTutor(activeCourse)}
                  disabled={loadingTutor}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#E6E3DC] bg-white px-5 text-sm font-semibold text-[#17191C] hover:bg-[#F3F2EE] disabled:opacity-50"
                >
                  {loadingTutor ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <BookOpen className="h-4 w-4 text-[#0B6B68]" aria-hidden="true" />
                  )}
                  <span>
                    {t(languageMode, 'టీచర్‌తో వివరంగా నేర్చుకోండి', 'Ask Step-by-Step Tutor', 'Open Live AI Tutor')}
                  </span>
                </button>

                {lessonIndex < activeCourse.lessons.length - 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setLessonIndex((i) => i + 1);
                      setAiTutor(null);
                      setLearnerAnswer('');
                    }}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#E6E3DC] bg-white px-4 text-sm font-medium text-[#17191C] hover:bg-[#F3F2EE]"
                  >
                    <span>{t(languageMode, 'తదుపరి పాఠం', 'Next', 'Next Lesson')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {tutorError && (
                <p className="mt-4 rounded-xl bg-[#FEF3C7] px-4 py-3 text-sm text-[#78350F]">
                  {tutorError}
                </p>
              )}

              {aiTutor && (
                <div className="mt-6 space-y-4 rounded-2xl border border-[#0B6B68]/20 bg-[#FAFAF8] p-5">
                  <h4 className="text-base font-bold text-[#0B6B68]">
                    {t(languageMode, 'SHE RISE టీచర్ వివరణ', 'SHE RISE Tutor', 'SHE RISE Tutor Guidance')}
                  </h4>
                  <p className="text-sm leading-relaxed text-[#17191C] lang-te">{aiTutor.explanation}</p>
                  {aiTutor.feedback && (
                    <p className="rounded-xl bg-[#EBF5F4] p-3 text-sm text-[#085451] lang-te">
                      {aiTutor.feedback}
                    </p>
                  )}
                  <div className="rounded-xl border border-[#E6E3DC] bg-white p-4">
                    <p className="text-xs font-semibold text-[#525866]">
                      {t(languageMode, 'చిన్న ప్రశ్న (మీ అర్థాన్ని పరీక్షించండి)', 'Check your understanding', 'Quick Check Question')}
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#17191C] lang-te">
                      {aiTutor.checkQuestion}
                    </p>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={learnerAnswer}
                        onChange={(e) => setLearnerAnswer(e.target.value)}
                        placeholder={t(languageMode, 'మీ సమాధానం రాయండి…', 'Mee answer rayandi…', 'Type your answer…')}
                        className="min-h-[44px] flex-1 rounded-xl border border-[#E6E3DC] px-3.5 text-sm focus:border-[#0B6B68] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!learnerAnswer.trim() || loadingTutor}
                        onClick={() => void askAiTutor(activeCourse, learnerAnswer)}
                        className="min-h-[44px] rounded-xl bg-[#0B6B68] px-5 text-sm font-semibold text-white hover:bg-[#085451] disabled:opacity-50"
                      >
                        {t(languageMode, 'చెక్ చేయండి', 'Check Answer', 'Submit')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const filtered =
    categoryFilter === 'all'
      ? SKILL_COURSES
      : SKILL_COURSES.filter((c) => c.category === categoryFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#17191C] sm:text-3xl lang-te">
            {t(languageMode, 'నైపుణ్యాలు నేర్చుకోండి', 'Skills & Step-by-Step Tutor', 'Learn Skills Step by Step')}
          </h1>
          <p className="mt-1 text-sm text-[#525866]">
            {t(
              languageMode,
              'మొదటి నుండి చిన్న పాఠాలు. మీరు ఆపిన దగ్గర నుండే మళ్లీ కొనసాగించండి.',
              '13 beginner tracks. Offline ready — ekada aagaro akkade resume cheyandi.',
              '13 beginner-friendly tracks cached for offline reading. Pick up where you stopped anytime.',
            )}
          </p>
        </div>

        {/* Interactive Category Filter */}
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-[#F3F2EE] p-1 no-scrollbar">
          {(
            [
              {id: 'all', label: t(languageMode, 'అన్నీ', 'All', 'All')},
              {id: 'livelihood', label: t(languageMode, 'జీవనోపాధి', 'Crafts & Work', 'Livelihood')},
              {id: 'digital', label: t(languageMode, 'డిజిటల్', 'Digital', 'Digital')},
              {id: 'business', label: t(languageMode, 'వ్యాపారం & ఆర్థికం', 'Business', 'Business')},
              {id: 'language', label: t(languageMode, 'భాష', 'English', 'Language')},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`min-h-[40px] rounded-lg px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === tab.id
                  ? 'bg-white text-[#0B6B68] shadow-sm font-semibold'
                  : 'text-[#525866] hover:text-[#17191C]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 13 Skills Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((course) => {
          const Icon = getCourseIcon(course.id);
          const prog = progressMap[course.id];
          const doneCount = prog?.completedLessonIds.length || 0;
          const pct = Math.round((doneCount / course.lessons.length) * 100);

          return (
            <button
              key={course.id}
              type="button"
              onClick={() => openCourse(course)}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#E6E3DC] bg-white text-left transition-colors hover:border-[#0B6B68]/50"
            >
              {course.imageUrl ? (
                <div className="relative h-40 w-full overflow-hidden bg-[#F3F2EE]">
                  <img
                    src={course.imageUrl}
                    alt={course.nameEn}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
              ) : (
                <div className="flex h-24 items-center justify-between bg-[#EBF5F4] px-5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#0B6B68]">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-medium text-[#085451]">
                    {course.level} · {course.estimatedMinutesPerDay} min/day
                  </span>
                </div>
              )}

              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-lg font-bold text-[#17191C] group-hover:text-[#0B6B68] lang-te">
                  {languageMode === 'te'
                    ? course.nameTe
                    : languageMode === 'tenglish'
                      ? course.nameTenglish
                      : course.nameEn}
                </h2>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#525866]">
                  {languageMode === 'en' ? course.shortDescEn : course.shortDescTe}
                </p>

                <div className="mt-4 pt-3 border-t border-[#E6E3DC]">
                  <div className="flex items-center justify-between text-xs text-[#525866] tabular-nums">
                    <span>
                      {doneCount}/{course.lessons.length}{' '}
                      {t(languageMode, 'పాఠాలు', 'lessons', 'lessons')}
                    </span>
                    <span className="font-semibold text-[#0B6B68]">
                      {doneCount > 0 && doneCount < course.lessons.length
                        ? t(languageMode, 'కొనసాగించండి', 'Resume', 'Resume')
                        : `${pct}%`}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F3F2EE]">
                    <div
                      className="h-full rounded-full bg-[#0B6B68] transition-all"
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
