import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { IconMenu } from './Icons';
import Avatar from './Avatar';

export default function Header({ onMenuClick }) {
  const { user } = useAuth();
  const { t } = useLanguage();

  return (
    <header className="topbar">
      <button type="button" className="icon-btn topbar-menu" onClick={onMenuClick} aria-label={t('menu')}>
        <IconMenu size={22} />
      </button>

      <div className="topbar-greeting">
        <Avatar user={user} size="sm" />
        <div className="topbar-text">
          <span className="topbar-welcome">{t('welcome')}</span>
          <span className="topbar-username">{user?.name || 'Teacher'}</span>
        </div>
      </div>
    </header>
  );
}