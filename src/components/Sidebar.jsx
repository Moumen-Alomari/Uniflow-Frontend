import { useCallback, useState } from "react";
import { NavLink } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import LanguageSwitcher from "./LanguageSwitcher";
import Modal from "./Modal";
import { IconDashboard, IconUser, IconLogout } from "./Icons";

const LINKS = [
  { to: "/dashboard", key: "dashboard", Icon: IconDashboard },
  { to: "/profile", key: "profile", Icon: IconUser },
];

export default function Sidebar({ open, onClose }) {
  const { t } = useLanguage();
  const { logout } = useAuth();
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const closeLogoutConfirm = useCallback(() => {
    setLogoutConfirmOpen(false);
  }, []);

  const confirmLogout = () => {
    closeLogoutConfirm();
    onClose?.();
    logout().catch((error) => console.error("Logout failed:", error));
  };

  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={`sidebar ${open ? "sidebar--open" : ""}`}>
        <div className="sidebar-brand">
          <div className="sidebar-brand-logo">T</div>
          <span className="sidebar-brand-name">{t("appName")}</span>
        </div>

        <nav className="sidebar-nav">
          {LINKS.map(({ to, key, Icon }) => {
            void Icon;
            return (
              <NavLink
                key={to}
                to={to}
                onClick={onClose}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "sidebar-link--active" : ""}`
                }
              >
                <Icon size={18} />
                <span>{t(key)}</span>
              </NavLink>
            );
          })}

          <LanguageSwitcher variant="flat" />

          <button
            type="button"
            className="sidebar-logout"
            onClick={() => setLogoutConfirmOpen(true)}
          >
            <IconLogout size={18} />
            <span>{t("logout")}</span>
          </button>
        </nav>
      </aside>

      <Modal
        open={logoutConfirmOpen}
        onClose={closeLogoutConfirm}
        title={t("confirmLogoutTitle")}
      >
        <p className="confirm-text">{t("confirmLogoutMessage")}</p>
        <div className="form-actions form-actions--center">
          <button
            type="button"
            className="btn btn--danger"
            onClick={confirmLogout}
          >
            {t("confirmLogoutAction")}
          </button>
          <button
            type="button"
            className="btn btn--soft"
            onClick={closeLogoutConfirm}
          >
            {t("cancel")}
          </button>
        </div>
      </Modal>
    </>
  );
}
