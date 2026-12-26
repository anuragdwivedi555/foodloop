import { Globe } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { LANGUAGE_META } from '../../i18n/translations';
import { LanguageCode } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage } = useLanguage();
  const { user } = useAuth();

  const handleChange = async (next: LanguageCode) => {
    setLanguage(next);
    if (user) {
      api.patch('/profile', { preferredLanguage: next }).catch(() => {});
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5 rounded-lg border border-cream-200 bg-white px-2.5 py-1.5 text-sm">
      <Globe className="w-3.5 h-3.5 text-forest-800 shrink-0" aria-hidden="true" />
      <label htmlFor="lang-select" className="sr-only">
        Select language
      </label>
      <select
        id="lang-select"
        value={language}
        onChange={(e) => handleChange(e.target.value as LanguageCode)}
        className="bg-transparent font-medium text-forest-900 focus:outline-none text-xs sm:text-sm pr-1"
      >
        {(Object.keys(LANGUAGE_META) as LanguageCode[]).map((code) => (
          <option key={code} value={code}>
            {compact ? LANGUAGE_META[code].native : `${LANGUAGE_META[code].native} (${LANGUAGE_META[code].label})`}
          </option>
        ))}
      </select>
    </div>
  );
}
