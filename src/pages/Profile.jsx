import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import usePageTitle from "../hooks/usePageTitle";
import Avatar from "../components/Avatar";
import { saveMedia, deleteMedia } from "../utils/mediaStorage";
import { changePassword, updateProfile } from "../services/authService"; // ✅ استيراد الدالة
import { IconEye, IconEyeOff } from "../components/Icons";

export default function Profile() {
  const { user, updateUser } = useAuth();
  const { t } = useLanguage();
  usePageTitle(t("profile"));

  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    image: user?.image || "", // للعرض فقط
  });
  
  // ✅ حالة جديدة لحفظ ملف الصورة الفعلي
  const [imageFile, setImageFile] = useState(null); 
  const [isSaving, setIsSaving] = useState(false);
  const [cv, setCv] = useState(user?.cv || null);
  const [cvBusy, setCvBusy] = useState(false);
  const [cvError, setCvError] = useState("");

  const [passwordForm, setPasswordForm] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);

  const setPasswordField = (field) => (event) => {
    setPasswordForm((current) => ({ ...current, [field]: event.target.value }));
    setPasswordError("");
    setPasswordSuccess("");
  };

  const submitPasswordChange = async (event) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!passwordForm.current || !passwordForm.next || !passwordForm.confirm) {
      setPasswordError(t("requiredField"));
      return;
    }
    if (passwordForm.next.length < 8) {
      setPasswordError(t("passwordTooShort"));
      return;
    }
    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordError(t("passwordsDoNotMatch"));
      return;
    }
    if (passwordForm.next === passwordForm.current) {
      setPasswordError(t("passwordSameAsCurrent"));
      return;
    }

    setPasswordBusy(true);
    try {
      await changePassword({
        currentPassword: passwordForm.current,
        newPassword: passwordForm.next,
      });
      setPasswordForm({ current: "", next: "", confirm: "" });
      setPasswordSuccess(t("passwordChangedSuccess"));
    } catch (error) {
      setPasswordError(error.message || t("passwordChangeError"));
    } finally {
      setPasswordBusy(false);
    }
  };

  const setField = (name) => (e) =>
    setForm((f) => ({ ...f, [name]: e.target.value }));

  const handleImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // ✅ حفظ الملف الفعلي للسيرفر
    setImageFile(file); 
    
    // عرض الصورة مؤقتاً في الواجهة
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, image: reader.result }));
    reader.readAsDataURL(file);
  };

  const handleCv = async (e) => {
    // ... (اترك هذا الجزء كما هو، فهو يعمل بشكل منفصل)
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setCvError(t("cvPdfOnly"));
      return;
    }
    setCvBusy(true);
    setCvError("");
    try {
      const saved = await saveMedia(file);
      setCv(saved);
      updateUser({ cv: saved });
      if (user?.cv?.storageKey)
        await deleteMedia(user.cv.storageKey).catch(() => {});
    } catch (error) {
      console.error(error);
      setCvError(t("cvUploadError"));
    } finally {
      setCvBusy(false);
    }
  };

  const removeCv = async () => {
    if (cv?.storageKey) await deleteMedia(cv.storageKey).catch(console.error);
    setCv(null);
    updateUser({ cv: null });
  };

  // ✅ ربط زر الحفظ بالسيرفر
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const updatedData = await updateProfile(form, imageFile);
      updateUser({ ...user, ...updatedData }); // تحديث الواجهة
      setImageFile(null); // تفريغ الملف بعد الحفظ
      window.alert(t("profileUpdated"));
    } catch (error) {
      console.error(error);
      window.alert(error.message || "حدث خطأ أثناء التحديث");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="page page--narrow">
      <div className="page-header">
        <h1 className="page-title">{t("profile")}</h1>
      </div>
      <form className="panel form" onSubmit={handleSubmit}>
        <div className="profile-avatar-block">
          <Avatar image={form.image} name={form.name} size="lg" />
          <label className="btn btn--soft" htmlFor="avatarUpload">
            {t("profilePicture")}
            <input
              id="avatarUpload"
              type="file"
              accept="image/*"
              className="file-input"
              onChange={handleImage}
            />
          </label>
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="fullName">
            {t("fullName")}
          </label>
          <input
            id="fullName"
            className="form-input"
            value={form.name}
            onChange={setField("name")}
          />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="phoneInput">
            {t("phone")}
          </label>
          <input
            id="phoneInput"
            type="tel"
            className="form-input"
            value={form.phone}
            onChange={setField("phone")}
          />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="emailInput">
            {t("email")}
          </label>
          <input
            id="emailInput"
            type="email"
            className="form-input"
            value={form.email}
            onChange={setField("email")}
          />
        </div>
        
        {/* ... قسم الـ CV ... */}
        <div className="form-field">
          <label className="form-label" htmlFor="doctorCv">
            {t("doctorCv")}
          </label>
          <label
            className={`profile-cv-picker${cv ? " profile-cv-picker--selected" : ""}${cvBusy ? " profile-cv-picker--disabled" : ""}`}
            htmlFor="doctorCv"
          >
            <span className="profile-cv-picker-icon" aria-hidden="true">
              📄
            </span>
            <span className="profile-cv-picker-name">
              {cv?.name || t("noCvSelected")}
            </span>
            <span className="profile-cv-picker-action">
              {cv ? t("changeCv") : t("chooseCv")}
            </span>
            <input
              id="doctorCv"
              type="file"
              accept="application/pdf,.pdf"
              className="file-input"
              onChange={handleCv}
              disabled={cvBusy}
            />
          </label>
          {cvBusy && <p className="form-hint">{t("uploading")}</p>}
          {cv && (
            <div className="profile-cv-delete">
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={removeCv}
              >
                {t("deleteFile")}
              </button>
            </div>
          )}
          {cvError && (
            <p className="form-error" role="alert">
              {cvError}
            </p>
          )}
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn--primary" disabled={isSaving}>
            {isSaving ? t("saving") : t("saveChanges")}
          </button>
        </div>
      </form>

      {/* ... قسم كلمة المرور ... */}
      <form
        className="panel form profile-password-panel"
        onSubmit={submitPasswordChange}
        noValidate
      >
        {/* ... الكود كما هو ... */}
        <div className="profile-password-heading">
          <h2 className="panel-title">{t("changePassword")}</h2>
        </div>

        {[
          ["current", "currentPassword", "current-password"],
          ["next", "newPassword", "new-password"],
          ["confirm", "confirmNewPassword", "new-password"],
        ].map(([field, label, autoComplete]) => (
          <div className="form-field" key={field}>
            <label className="form-label" htmlFor={`profile-password-${field}`}>
              {t(label)}
            </label>
            <div className="input-group">
              <input
                id={`profile-password-${field}`}
                type={showPasswords ? "text" : "password"}
                className="form-input form-input--password"
                value={passwordForm[field]}
                onChange={setPasswordField(field)}
                autoComplete={autoComplete}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPasswords((visible) => !visible)}
                aria-label={showPasswords ? t("hidePassword") : t("showPassword")}
              >
                {showPasswords ? <IconEyeOff size={18} /> : <IconEye size={18} />}
              </button>
            </div>
          </div>
        ))}

        {passwordError && (
          <p className="error-text" role="alert">
            {passwordError}
          </p>
        )}
        {passwordSuccess && (
          <p className="alert alert--success" role="status">
            {passwordSuccess}
          </p>
        )}

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn--primary profile-password-submit"
            disabled={passwordBusy}
          >
            {passwordBusy ? t("saving") : t("changePassword")}
          </button>
        </div>
      </form>
    </div>
  );
}