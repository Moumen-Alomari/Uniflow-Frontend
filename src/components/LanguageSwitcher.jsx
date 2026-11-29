
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  IconGlobe,
  IconChevronDown,
  IconCheck
} from './Icons';

const OPTIONS = [
  { code: 'ar', label: 'العربية' },
  { code: 'en', label: 'English' }
];

export default function LanguageSwitcher({
  variant = 'default'
}) {
  const { lang, setLang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event) => {
      if (!ref.current?.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener(
      'mousedown',
      handleOutsideClick
    );
    document.addEventListener(
      'keydown',
      handleKeyDown
    );

    return () => {
      document.removeEventListener(
        'mousedown',
        handleOutsideClick
      );
      document.removeEventListener(
        'keydown',
        handleKeyDown
      );
    };
  }, [open]);

  const isFlat = variant === 'flat';

  return (
    <div
      ref={ref}
      className={[
        'lang-switcher',
        variant === 'pill' ? 'lang-switcher--pill' : '',
        isFlat ? 'lang-switcher--flat' : ''
      ].filter(Boolean).join(' ')}
    >
      <button
        type="button"
        className={[
          'lang-trigger',
          isFlat ? 'sidebar-link lang-trigger--sidebar' : ''
        ].filter(Boolean).join(' ')}
        onClick={() => setOpen((previous) => !previous)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <IconGlobe size={18} />

        <span className="lang-trigger-text">
          {t('language')}
        </span>

        <span
          className={`lang-chevron ${
            open ? 'lang-chevron--open' : ''
          }`}
        >
          <IconChevronDown size={14} />
        </span>
      </button>

      {open && (
        <div
          className="lang-menu"
          role="listbox"
          aria-label={t('selectLanguage')}
        >
          <div className="lang-menu-header">
            {t('selectLanguage')}
          </div>

          {OPTIONS.map((option) => (
            <button
              key={option.code}
              type="button"
              role="option"
              aria-selected={lang === option.code}
              className={`lang-option ${
                lang === option.code
                  ? 'lang-option--active'
                  : ''
              }`}
              onClick={() => {
                setLang(option.code);
                setOpen(false);
              }}
            >
              <span>{option.label}</span>

              {lang === option.code && (
                <IconCheck size={16} />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
