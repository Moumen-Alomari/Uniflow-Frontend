import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { translations } from "../i18n";
import usePageTitle from "../hooks/usePageTitle";
import { IconLock, IconEye, IconEyeOff, IconUser } from "../components/Icons";

export default function Login() {
  const { user, login, authLoading } = useAuth();
  const navigate = useNavigate();
  const t = (key) => translations.en[key] ?? key;
  usePageTitle("Login");

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, []);

  const [form, setForm] = useState({
    university_id: "",
    password: "",
    remember: false,
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (user) navigate("/dashboard", { replace: true });
  }, [user, navigate]);

  const setField = (name) => (e) => {
    const value =
      e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((er) => ({ ...er, [name]: "" }));
  };

  const validate = () => {
    const next = {};
    if (!form.university_id.trim()) next.university_id = t("requiredField");
    if (!form.password) next.password = t("requiredField");
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setServerError("");
    setIsSubmitting(true);
    try {
      await login(form);
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setServerError(error.message || "Unable to sign in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-screen" lang="en" dir="ltr">
      <div className="auth-topbar">
        <div className="auth-brand">
          <div className="auth-brand-logo">T</div>
          <span className="auth-brand-name">{t("appName")}</span>
        </div>
      </div>

      <div className="auth-card">
        <h1 className="auth-title">{t("login")}</h1>

        <form className="form" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <label className="form-label" htmlFor="university_id">
              University ID
            </label>
            <div className="input-group">
              <span className="input-icon">
                <IconUser size={16} />
              </span>
              <input
                id="university_id"
                type="text"
                className={`form-input form-input--icon ${errors.university_id ? "form-input--error" : ""}`}
                value={form.university_id}
                onChange={setField("university_id")}
                placeholder="Enter your university ID"
                autoComplete="username"
              />
            </div>
            {errors.university_id && (
              <span className="error-text">{errors.university_id}</span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="password">
              {t("password")}
            </label>
            <div className="input-group">
              <span className="input-icon">
                <IconLock size={16} />
              </span>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                className={`form-input form-input--icon form-input--password ${errors.password ? "form-input--error" : ""}`}
                value={form.password}
                onChange={setField("password")}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={
                  showPassword ? t("hidePassword") : t("showPassword")
                }
              >
                {showPassword ? (
                  <IconEyeOff size={18} />
                ) : (
                  <IconEye size={18} />
                )}
              </button>
            </div>
            {errors.password && (
              <span className="error-text">{errors.password}</span>
            )}
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              className="checkbox"
              checked={form.remember}
              onChange={setField("remember")}
            />
            <span>{t("rememberMe")}</span>
          </label>

          {serverError && (
            <p className="error-text" role="alert">
              {serverError}
            </p>
          )}
          <button
            type="submit"
            className="btn btn--primary btn--block"
            disabled={authLoading || isSubmitting}
          >
            {authLoading || isSubmitting ? <><span className="loading-spinner" aria-hidden="true" />Signing in...</> : t("signIn")}
          </button>
        </form>
      </div>
    </div>
  );
}
