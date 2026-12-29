export type LanguageMode = 'te' | 'tenglish' | 'en';

export type SafetyAlertType = 'none' | 'otp' | 'fraud' | 'violence' | 'danger';

export type ActiveTab = 'voice' | 'learn' | 'find' | 'pdf' | 'hub';

export interface SourceLink {
  url: string;
  title: string;
  domain?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  ttsText?: string;
  detectedStyle?: string;
  safetyAlert?: SafetyAlertType;
  sources?: SourceLink[];
  suggestedFollowUps?: string[];
  recommendedSkills?: string[];
  timestamp: string;
}

export interface SkillLesson {
  id: string;
  titleTe: string;
  titleTenglish: string;
  titleEn: string;
  summaryTe: string;
  summaryTenglish: string;
  summaryEn: string;
  exampleTe: string;
  exampleEn: string;
  assignmentTe: string;
  assignmentEn: string;
}

export interface SkillCourse {
  id: string;
  nameTe: string;
  nameTenglish: string;
  nameEn: string;
  category: 'digital' | 'livelihood' | 'business' | 'language';
  level: string;
  estimatedMinutesPerDay: number;
  imageUrl?: string;
  shortDescTe: string;
  shortDescEn: string;
  lessons: SkillLesson[];
}

export interface SkillProgress {
  skillId: string;
  completedLessonIds: string[];
  currentLessonIndex: number;
  lastAssignmentNote?: string;
  updatedAt: string;
}

export interface SavedResource {
  id: string;
  title: string;
  url: string;
  source: string;
  category: 'courses' | 'schemes' | 'youtube' | 'local';
  lastChecked: string;
  notes?: string;
}

export interface PdfAnalysisItem {
  text: string;
  pageRef: string;
}

export interface PdfRecord {
  id: string;
  fileName: string;
  title: string;
  summary: string;
  ttsSummary: string;
  analyzedAt: string;
  eligibility: PdfAnalysisItem[];
  fees: PdfAnalysisItem[];
  deadlines: PdfAnalysisItem[];
  documentsRequired: PdfAnalysisItem[];
  steps: PdfAnalysisItem[];
  hardWords: Array<{word: string; meaning: string}>;
  safetyNote: string;
}

export interface UserProfile {
  consentGiven: boolean;
  displayName: string;
  languageMode: LanguageMode;
  strictLanguageOverride: boolean;
  lowDataMode: boolean;
  dailyGoalMinutes: number;
  todayMinutesDone: number;
  todayDate: string;
  interests: string[];
  currentSkillId: string;
  locationText: string;
  tutorialSeen: boolean;
}
