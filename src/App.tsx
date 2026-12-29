import React, {useEffect, useState} from 'react';
import {
  BookOpen,
  FileText,
  LayoutDashboard,
  Mic,
  Search,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import type {
  ActiveTab,
  ChatMessage,
  LanguageMode,
  PdfRecord,
  SavedResource,
  SkillProgress,
  UserProfile,
} from './types/app';
import {
  clearEncryptedItem,
  loadEncryptedItem,
  saveEncryptedItem,
  wipeAllUserData,
} from './utils/storage';
import {useOnlineStatus} from './utils/usePWAInstall';
import {t} from './utils/i18n';
import {PWAInstallButton} from './components/PWAInstallButton';
import {VoiceChatView} from './components/VoiceChatView';
import {LearnTutorView} from './components/LearnTutorView';
import {FindResourcesView} from './components/FindResourcesView';
import {PdfAssistantView} from './components/PdfAssistantView';
import {DashboardHubView} from './components/DashboardHubView';

const TODAY_ISO = () => new Date().toISOString().slice(0, 10);

const DEFAULT_PROFILE: UserProfile = {
  consentGiven: false,
  displayName: '',
  languageMode: 'te',
  strictLanguageOverride: false,
  lowDataMode: false,
  dailyGoalMinutes: 20,
  todayMinutesDone: 0,
  todayDate: TODAY_ISO(),
  interests: [],
  currentSkillId: 'tailoring-embroidery',
  locationText: '',
  tutorialSeen: false,
};

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<ActiveTab>('voice');
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [consentPromptDismissed, setConsentPromptDismissed] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, SkillProgress>>({});
  const [savedResources, setSavedResources] = useState<SavedResource[]>([]);
  const [savedPdfs, setSavedPdfs] = useState<PdfRecord[]>([]);

  // Load encrypted on-device records if previously saved with user consent
  useEffect(() => {
    let alive = true;
    async function hydrate() {
      const storedProfile = await loadEncryptedItem<UserProfile | null>('profile', null);
      if (alive && storedProfile && storedProfile.consentGiven) {
        const today = TODAY_ISO();
        setProfile({
          ...DEFAULT_PROFILE,
          ...storedProfile,
          todayMinutesDone: storedProfile.todayDate === today ? storedProfile.todayMinutesDone : 0,
          todayDate: today,
        });
        const [storedMsgs, storedProg, storedRes, storedPdfs] = await Promise.all([
          loadEncryptedItem<ChatMessage[]>('chats', []),
          loadEncryptedItem<Record<string, SkillProgress>>('progress', {}),
          loadEncryptedItem<SavedResource[]>('resources', []),
          loadEncryptedItem<PdfRecord[]>('pdfs', []),
        ]);
        if (alive) {
          setMessages(storedMsgs);
          setProgressMap(storedProg);
          setSavedResources(storedRes);
          setSavedPdfs(storedPdfs);
        }
      }
      if (alive) setHydrated(true);
    }
    void hydrate();
    return () => {
      alive = false;
    };
  }, []);

  // Persist encrypted state ONLY when user explicitly consented to on-device storage
  useEffect(() => {
    if (!hydrated || !profile.consentGiven) return;
    void saveEncryptedItem('profile', profile);
  }, [hydrated, profile]);

  useEffect(() => {
    if (!hydrated || !profile.consentGiven) return;
    void saveEncryptedItem('chats', messages.slice(-60));
  }, [hydrated, profile.consentGiven, messages]);

  useEffect(() => {
    if (!hydrated || !profile.consentGiven) return;
    void saveEncryptedItem('progress', progressMap);
  }, [hydrated, profile.consentGiven, progressMap]);

  useEffect(() => {
    if (!hydrated || !profile.consentGiven) return;
    void saveEncryptedItem('resources', savedResources);
  }, [hydrated, profile.consentGiven, savedResources]);

  useEffect(() => {
    if (!hydrated || !profile.consentGiven) return;
    void saveEncryptedItem('pdfs', savedPdfs);
  }, [hydrated, profile.consentGiven, savedPdfs]);

  const lang = profile.languageMode;

  const handleUpdateProfile = (patch: Partial<UserProfile>) => {
    setProfile((prev) => {
      const next = {...prev, ...patch};
      if (patch.consentGiven === false) {
        wipeAllUserData();
      }
      return next;
    });
  };

  const handleSetLanguage = (mode: LanguageMode, strict: boolean) => {
    handleUpdateProfile({languageMode: mode, strictLanguageOverride: strict});
  };

  const handleAddMessage = (msg: ChatMessage) => {
    setMessages((prev) => [...prev.slice(-59), msg]);
  };

  const handleOpenSkill = (skillId: string) => {
    setSelectedSkillId(skillId);
    handleUpdateProfile({currentSkillId: skillId});
    setActiveTab('learn');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleCompleteLesson = (
    skillId: string,
    lessonId: string,
    minutes: number,
    note?: string,
  ) => {
    setProgressMap((prev) => {
      const existing = prev[skillId] ?? {
        skillId,
        completedLessonIds: [],
        currentLessonIndex: 0,
        updatedAt: new Date().toISOString(),
      };
      const nextSet = new Set(existing.completedLessonIds);
      const isNew = !nextSet.has(lessonId);
      nextSet.add(lessonId);

      if (isNew) {
        setProfile((p) => ({
          ...p,
          currentSkillId: skillId,
          todayDate: TODAY_ISO(),
          todayMinutesDone:
            (p.todayDate === TODAY_ISO() ? p.todayMinutesDone : 0) + minutes,
        }));
      }

      return {
        ...prev,
        [skillId]: {
          ...existing,
          completedLessonIds: Array.from(nextSet),
          currentLessonIndex: Array.from(nextSet).length,
          lastAssignmentNote: note ?? existing.lastAssignmentNote,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  };

  const handleSaveResource = (resource: SavedResource) => {
    setSavedResources((prev) => {
      if (prev.some((r) => r.url === resource.url)) {
        return prev.filter((r) => r.url !== resource.url);
      }
      return [resource, ...prev];
    });
  };

  const handleClearChat = () => {
    setMessages([]);
    clearEncryptedItem('chats');
  };

  const handleWipeAllData = () => {
    wipeAllUserData();
    setMessages([]);
    setProgressMap({});
    setSavedResources([]);
    setSavedPdfs([]);
    setProfile({...DEFAULT_PROFILE, languageMode: lang});
    setConsentPromptDismissed(false);
  };

  const completedLessonsCount = Object.values(progressMap).reduce(
    (sum, p) => sum + p.completedLessonIds.length,
    0,
  );

  const navItems: Array<{
    id: ActiveTab;
    labelTe: string;
    labelEn: string;
    icon: React.FC<{className?: string}>;
  }> = [
    {id: 'voice', labelTe: 'మాట', labelEn: 'Voice', icon: Mic},
    {id: 'learn', labelTe: 'నేర్చుకో', labelEn: 'Skills', icon: BookOpen},
    {id: 'find', labelTe: 'వెతుకు', labelEn: 'Find', icon: Search},
    {id: 'pdf', labelTe: 'PDF', labelEn: 'PDF', icon: FileText},
    {id: 'hub', labelTe: 'నా హబ్', labelEn: 'My Hub', icon: LayoutDashboard},
  ];

  return (
    <div className="min-h-dvh bg-[#FAFAF8] text-[#17191C] flex flex-col">
      {/* Top Bar (3-zone contract on desktop, ultra-compact 52px on mobile) */}
      <header className="sticky top-0 z-30 border-b border-[#E6E3DC] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[52px] md:h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('voice');
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
            className="text-lg font-bold tracking-tight text-[#0B6B68] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6B68]"
          >
            SHE RISE AI
          </button>

          {/* Zone 2: 5 concise single-line desktop nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#525866]"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    window.scrollTo({top: 0, behavior: 'smooth'});
                  }}
                  className={`py-2 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'border-[#0B6B68] text-[#0B6B68] font-semibold'
                      : 'border-transparent hover:text-[#17191C]'
                  }`}
                >
                  {lang === 'te' ? item.labelTe : item.labelEn}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (Install App / Low-Data fallback indicator) */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton languageMode={lang} compact />
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-5 sm:px-6 md:pb-12 md:pt-7 lg:px-8">
        {!isOnline && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#B45309]/30 bg-[#FEF3C7] px-4 py-2.5 text-sm font-medium text-[#78350F]">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {t(
                lang,
                'ఆఫ్‌లైన్ మోడ్ — సేవ్ చేసిన పాఠాలు అందుబాటులో ఉన్నాయి.',
                'Offline mode — cached lessons available.',
                'Offline mode — using cached lessons and saved data.',
              )}
            </span>
          </div>
        )}

        {/* Non-blocking consent prompt before saving personal progress on this device */}
        {hydrated && !profile.consentGiven && !consentPromptDismissed && (
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#0B6B68]/25 bg-[#EBF5F4] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0B6B68]" aria-hidden="true" />
              <div className="text-sm text-[#084D4B]">
                <p className="font-semibold">
                  {t(
                    lang,
                    'మీ పురోగతిని ఈ ఫోన్‌లో సురక్షితంగా సేవ్ చేయమంటారా?',
                    'Save learning progress safely on this phone?',
                    'May we save your learning progress encrypted on this device?',
                  )}
                </p>
                <p className="mt-0.5 text-xs text-[#085451]">
                  {t(
                    lang,
                    'ఎప్పుడైనా నా హబ్‌లో చూసి, ఒకే క్లిక్‌తో తొలగించవచ్చు.',
                    'Mee data encrypted ga untundi. Eppudaina delete cheyochu.',
                    'Only stored locally on this phone with AES-256 encryption. You can view or erase it anytime.',
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleUpdateProfile({consentGiven: true})}
                className="min-h-[40px] rounded-xl bg-[#0B6B68] px-4 text-xs font-semibold text-white hover:bg-[#085451] whitespace-nowrap"
              >
                {t(lang, 'అనుమతి ఇస్తున్నాను', 'Allow Save', 'Allow & Save')}
              </button>
              <button
                type="button"
                onClick={() => setConsentPromptDismissed(true)}
                className="min-h-[40px] rounded-xl border border-[#0B6B68]/25 bg-white px-3.5 text-xs font-medium text-[#084D4B] hover:bg-[#FAFAF8] whitespace-nowrap"
              >
                {t(lang, 'ఇప్పుడు వద్దు', 'Not now', 'Not now')}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'voice' && (
          <VoiceChatView
            languageMode={lang}
            profile={profile}
            messages={messages}
            completedLessonsCount={completedLessonsCount}
            isOnline={isOnline}
            onAddMessage={handleAddMessage}
            onOpenSkill={handleOpenSkill}
            onMarkTutorialSeen={() => handleUpdateProfile({tutorialSeen: true})}
            onSetLanguage={handleSetLanguage}
          />
        )}

        {activeTab === 'learn' && (
          <LearnTutorView
            languageMode={lang}
            lowDataMode={profile.lowDataMode}
            progressMap={progressMap}
            selectedSkillId={selectedSkillId}
            isOnline={isOnline}
            onSelectSkill={setSelectedSkillId}
            onCompleteLesson={handleCompleteLesson}
          />
        )}

        {activeTab === 'find' && (
          <FindResourcesView
            languageMode={lang}
            savedLocation={profile.locationText}
            savedResources={savedResources}
            isOnline={isOnline}
            onSaveResource={handleSaveResource}
            onUpdateLocation={(loc) => handleUpdateProfile({locationText: loc})}
          />
        )}

        {activeTab === 'pdf' && (
          <PdfAssistantView
            languageMode={lang}
            lowDataMode={profile.lowDataMode}
            isOnline={isOnline}
            savedPdfs={savedPdfs}
            onSavePdfRecord={(rec) => setSavedPdfs((prev) => [rec, ...prev.slice(0, 9)])}
            onDeletePdfRecord={(id) => setSavedPdfs((prev) => prev.filter((p) => p.id !== id))}
          />
        )}

        {activeTab === 'hub' && (
          <DashboardHubView
            languageMode={lang}
            profile={profile}
            progressMap={progressMap}
            savedResources={savedResources}
            savedPdfs={savedPdfs}
            chatCount={messages.length}
            isOnline={isOnline}
            onUpdateProfile={handleUpdateProfile}
            onOpenSkill={handleOpenSkill}
            onRemoveResource={(id) =>
              setSavedResources((prev) => prev.filter((r) => r.id !== id))
            }
            onClearChat={handleClearChat}
            onWipeAllData={handleWipeAllData}
          />
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-[#E6E3DC] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 text-xs text-[#525866] lg:px-8">
          <span>SHE RISE AI — Your Voice, Your Skills, Your Future</span>
          <span className="tabular-nums">
            Helplines: 1930 Cyber Fraud · 181 Women Helpline · 112 Emergency
          </span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Thumb Navigation (60px + safe area, <= 15% viewport height with header) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#E6E3DC] bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-[#0B6B68]' : 'text-[#525866]'
              }`}
            >
              <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
              <span className={`text-[11px] leading-tight whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
                {lang === 'te' ? item.labelTe : item.labelEn}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
