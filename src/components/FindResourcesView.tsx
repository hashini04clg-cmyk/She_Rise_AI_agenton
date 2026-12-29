import React, {useState} from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type {LanguageMode, SavedResource, SourceLink} from '../types/app';
import {VERIFIED_OFFICIAL_PORTALS} from '../data/skills';
import {FRIENDLY_ERRORS, t} from '../utils/i18n';

interface FindResourcesViewProps {
  languageMode: LanguageMode;
  savedLocation: string;
  savedResources: SavedResource[];
  isOnline: boolean;
  onSaveResource: (res: SavedResource) => void;
  onUpdateLocation: (loc: string) => void;
}

type SearchMode = 'courses' | 'schemes' | 'youtube' | 'local';

interface GroundedSearchResult {
  summary: string;
  sources: SourceLink[];
  lastChecked: string;
  query: string;
  locationLabel?: string;
}

export const FindResourcesView: React.FC<FindResourcesViewProps> = ({
  languageMode,
  savedLocation,
  savedResources,
  isOnline,
  onSaveResource,
  onUpdateLocation,
}) => {
  const [mode, setMode] = useState<SearchMode>('courses');
  const [query, setQuery] = useState('');
  const [locationText, setLocationText] = useState(savedLocation);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<GroundedSearchResult | null>(null);
  const [locating, setLocating] = useState(false);

  const isSaved = (url: string) => savedResources.some((r) => r.url === url);

  const handleVerifiedSearch = async (overrideQuery?: string, coords?: {lat: number; lng: number}) => {
    const q = (overrideQuery ?? query).trim();
    setErrorMsg('');
    if (!isOnline) {
      setErrorMsg(FRIENDLY_ERRORS.noInternet[languageMode]);
      return;
    }

    setLoading(true);
    try {
      if (mode === 'local') {
        if (!locationText.trim() && !coords) {
          setErrorMsg(
            t(
              languageMode,
              'దయచేసి గ్రామం / మండలం / జిల్లా టైప్ చేయండి లేదా లొకేషన్ అనుమతి బటన్ నొక్కండి.',
              'Village/Mandal/District type cheyandi leda Location button nokkandi.',
              'Please enter your village, mandal, or district, or allow location access.',
            ),
          );
          setLoading(false);
          return;
        }
        if (locationText.trim()) {
          onUpdateLocation(locationText.trim());
        }
        const res = await fetch('/api/search/local', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            query: q || 'women skill training centre SHG tailoring computer workshop',
            locationText: locationText.trim(),
            latitude: coords?.lat,
            longitude: coords?.lng,
            languageMode,
          }),
        });
        const data = (await res.json()) as GroundedSearchResult & {error?: string};
        if (!res.ok) throw new Error(data.error || 'Local search failed');
        setResult({...data, query: q || 'Local skill centres'});
      } else {
        if (!q) {
          setErrorMsg(
            t(languageMode, 'దయచేసి ఏమి వెతకాలో రాయండి.', 'Search term type cheyandi.', 'Please type what you want to search.'),
          );
          setLoading(false);
          return;
        }
        const res = await fetch('/api/search/verified', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({query: q, category: mode, languageMode}),
        });
        const data = (await res.json()) as GroundedSearchResult & {error?: string};
        if (!res.ok) throw new Error(data.error || 'Search failed');
        setResult(data);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Search error');
    } finally {
      setLoading(false);
    }
  };

  const requestLocationSearch = () => {
    setErrorMsg('');
    if (!navigator.geolocation) {
      setErrorMsg(
        t(
          languageMode,
          'ఈ ఫోన్‌లో లొకేషన్ అందుబాటులో లేదు. దయచేసి మీ జిల్లా పేరు టైప్ చేయండి.',
          'Location support ledu. Mee district name type cheyandi.',
          'Geolocation is not supported on this device. Please type your district instead.',
        ),
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        void handleVerifiedSearch(query || 'women skill training centre', {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setLocating(false);
        setErrorMsg(
          t(
            languageMode,
            'లొకేషన్ అనుమతి రాలేదు. గ్రామం, మండలం మరియు జిల్లా పేరు టైప్ చేసి వెతకండి.',
            'Location permission denied. Village, mandal, district type chesi search cheyandi.',
            'Location permission was not granted. Please type your village, mandal, and district below.',
          ),
        );
      },
      {timeout: 8000},
    );
  };

  const suggestions: Record<SearchMode, string[]> = {
    courses: ['Tailoring free course Skill India', 'Computer basics SWAYAM', 'Beautician training'],
    schemes: ['Women entrepreneurship loan myScheme', 'Girl scholarship NSP', 'SHG women support Andhra Pradesh Telangana'],
    youtube: ['Tailoring blouse cutting Telugu', 'Computer basics in Telugu', 'Spoken English Telugu'],
    local: ['Tailoring training centre', 'Women SHG DRDA office', 'PMKVY computer centre'],
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#17191C] sm:text-3xl lang-te">
          {t(languageMode, 'కోర్సులు, ప్రభుత్వ పథకాలు & స్థానిక అవకాశాలు', 'Verified Courses, Schemes & Local Help', 'Find Verified Courses, Schemes & Local Help')}
        </h1>
        <p className="mt-1 text-sm text-[#525866]">
          {t(
            languageMode,
            'అధికారిక ప్రభుత్వ పోర్టల్స్ నుండి మాత్రమే ధృవీకరించబడిన లింకులు చూపుతాము. నిర్ధారణ కాని వివరాలు "Not verified" గా ఉంటాయి.',
            'Official portals nundi verified links matrame chupistam. Fake jobs & advance fees ki dooram ga undandi.',
            'We prioritize official portals (Skill India, SWAYAM, myScheme, NCS, NSP) and show only verified source links.',
          )}
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-[#F3F2EE] p-1 no-scrollbar w-fit max-w-full">
        {(
          [
            {id: 'courses', label: t(languageMode, 'కోర్సులు', 'Courses', 'Online Courses')},
            {id: 'schemes', label: t(languageMode, 'ప్రభుత్వ పథకాలు', 'Schemes', 'Govt Schemes')},
            {id: 'youtube', label: t(languageMode, 'తెలుగు ట్యుటోరియల్స్', 'YouTube', 'Telugu Tutorials')},
            {id: 'local', label: t(languageMode, 'దగ్గరలో కేంద్రాలు', 'Near Me', 'Local Opportunities')},
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setMode(tab.id);
              setResult(null);
              setErrorMsg('');
            }}
            className={`min-h-[42px] rounded-lg px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === tab.id
                ? 'bg-white text-[#0B6B68] shadow-sm font-semibold'
                : 'text-[#525866] hover:text-[#17191C]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search Card */}
      <div className="rounded-3xl border border-[#E6E3DC] bg-white p-5 sm:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleVerifiedSearch();
          }}
          className="space-y-3"
        >
          {mode === 'local' && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder={t(
                  languageMode,
                  'గ్రామం, మండలం, జిల్లా (ఉదా: గుంటూరు / వరంగల్)',
                  'Village, Mandal, District (e.g. Guntur / Warangal)',
                  'Village, Mandal, District (e.g. Guntur, AP or Warangal, TS)',
                )}
                className="min-h-[48px] flex-1 rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] px-4 text-sm focus:border-[#0B6B68] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={requestLocationSearch}
                disabled={locating || loading}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#0B6B68]/30 bg-[#EBF5F4] px-4 text-sm font-semibold text-[#085451] hover:bg-[#d8ebe8] whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {locating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{t(languageMode, 'నా లొకేషన్ వాడండి', 'Use my location', 'Use my location')}</span>
              </button>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === 'local'
                  ? t(languageMode, 'ఏ శిక్షణ కేంద్రం కావాలి? (ఉదా: టైలరింగ్)', 'Training centre type (e.g. Tailoring)', 'What opportunity? (e.g. tailoring, SHG, workshop)')
                  : mode === 'schemes'
                    ? t(languageMode, 'పథకం పేరు లేదా అవసరం (ఉదా: స్కాలర్‌షిప్)', 'Scheme need (e.g. scholarship, SHG loan)', 'Search scheme (e.g. scholarship, women loan)')
                    : t(languageMode, 'కోర్సు లేదా నైపుణ్యం (ఉదా: కంప్యూటర్, టైలరింగ్)', 'Search course (e.g. tailoring, computer)', 'Search skill or course (e.g. tailoring, computer basics)')
              }
              className="min-h-[48px] flex-1 rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] px-4 text-sm focus:border-[#0B6B68] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0B6B68] px-6 text-sm font-semibold text-white hover:bg-[#085451] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{t(languageMode, 'వెతకండి', 'Search', 'Search')}</span>
            </button>
          </div>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions[mode].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setQuery(s);
                void handleVerifiedSearch(s);
              }}
              className="min-h-[36px] rounded-xl border border-[#E6E3DC] bg-[#FAFAF8] px-3 text-xs text-[#525866] hover:border-[#0B6B68]/40 hover:text-[#17191C]"
            >
              {s}
            </button>
          ))}
        </div>

        {errorMsg && (
          <p role="alert" className="mt-4 rounded-xl bg-[#FEE2E2] px-4 py-3 text-sm text-[#7F1D1D]">
            {errorMsg}
          </p>
        )}

        {result && (
          <div className="mt-6 space-y-4 border-t border-[#E6E3DC] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525866]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#0B6B68]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {t(languageMode, 'లైవ్ సెర్చ్ ఫలితాలు', 'Grounded Live Results', 'Grounded Live Results')}
              </span>
              <span className="tabular-nums">Last checked: {result.lastChecked}</span>
            </div>

            <div className="rounded-2xl bg-[#FAFAF8] p-4 text-sm leading-relaxed text-[#17191C] whitespace-pre-line lang-te border border-[#E6E3DC]">
              {result.summary || t(languageMode, 'ధృవీకరించిన సమాచారం దొరకలేదు.', 'Verified info dorakaledu.', 'No verified details were returned.')}
            </div>

            {result.sources.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#525866]">
                  {t(languageMode, 'ధృవీకరించబడిన మూల లింకులు (Direct Links)', 'Verified Source Links', 'Verified Source Links')}
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {result.sources.map((src) => {
                    const saved = isSaved(src.url);
                    return (
                      <div
                        key={src.url}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E3DC] bg-white p-3"
                      >
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-w-0 flex-1 group"
                        >
                          <p className="truncate text-sm font-semibold text-[#0B6B68] group-hover:underline">
                            {src.title}
                          </p>
                          <p className="truncate text-xs text-[#525866]">{src.domain || src.url}</p>
                        </a>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onSaveResource({
                                id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                title: src.title,
                                url: src.url,
                                source: src.domain || 'Web',
                                category: mode,
                                lastChecked: result.lastChecked,
                              })
                            }
                            aria-label={saved ? 'Saved' : 'Save resource'}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#0B6B68] hover:bg-[#EBF5F4]"
                          >
                            {saved ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
                          </button>
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open link"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#525866] hover:bg-[#F3F2EE]"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#525866]">
                {t(
                  languageMode,
                  'ధృవీకరించబడిన లింకులు ఏవీ దొరకలేదు. దయచేసి కింది అధికారిక పోర్టల్స్ చూడండి.',
                  'No verified links returned — kindha official portals check cheyandi.',
                  'No direct source links were returned. Please check the official government portals below.',
                )}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Curated Official Government Portals Directory */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#17191C]">
          {t(languageMode, 'అధికారిక ప్రభుత్వ పోర్టల్స్ (ఎప్పుడూ సురక్షితం)', 'Official Government Portals', 'Official Government Portals')}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {VERIFIED_OFFICIAL_PORTALS.map((portal) => {
            const saved = isSaved(portal.url);
            return (
              <div
                key={portal.id}
                className="flex flex-col rounded-2xl border border-[#E6E3DC] bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#17191C] leading-snug">{portal.title}</h3>
                  <button
                    type="button"
                    onClick={() => onSaveResource(portal)}
                    aria-label="Save portal"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#0B6B68] hover:bg-[#EBF5F4]"
                  >
                    {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 text-xs font-medium text-[#0B6B68]">{portal.source}</p>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-[#525866]">{portal.notes}</p>
                <div className="mt-3 flex items-center justify-between border-t border-[#E6E3DC] pt-3 text-xs">
                  <span className="text-[#525866] tabular-nums">Checked {portal.lastChecked}</span>
                  <a
                    href={portal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#0B6B68] hover:underline"
                  >
                    <span>{t(languageMode, 'తెరవండి', 'Open', 'Visit portal')}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
