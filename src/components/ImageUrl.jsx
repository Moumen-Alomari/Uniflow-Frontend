import { useState } from "react";
import { useLanguage } from "../context/LanguageContext";

// The course cover is now added as an image link (URL) instead of an uploaded file.
// Covers saved earlier (uploaded files / data URLs) keep working: they are just a string.

// Returns the cleaned link, or "" when it is not a normal http(s) link.
export function parseImageUrl(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value : "";
  } catch {
    return "";
  }
}

// Makes sure the browser can really load an image from the link.
function checkImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

// Not a <form> on purpose, because it is used inside other forms.
export default function ImageUrlField({ value, onChange, alt = "" }) {
  const { t } = useLanguage();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  const add = async () => {
    if (!url.trim()) {
      setError(t("imageUrlRequired"));
      return;
    }
    const clean = parseImageUrl(url);
    if (!clean) {
      setError(t("imageUrlInvalid"));
      return;
    }
    setChecking(true);
    const loads = await checkImage(clean);
    setChecking(false);
    if (!loads) {
      setError(t("imageUrlLoadError"));
      return;
    }
    onChange(clean);
    setUrl("");
    setError("");
  };

  if (value) {
    return (
      <div className="image-preview-container">
        <img
          src={value}
          alt={alt || "Course cover"}
          className="image-preview"
          referrerPolicy="no-referrer"
        />
        <button
          type="button"
          className="btn btn--soft btn--sm"
          onClick={() => onChange("")}
        >
          {t("changeImage")}
        </button>
      </div>
    );
  }

  return (
    <div className="image-url-form">
      <input
        type="url"
        inputMode="url"
        dir="ltr"
        className="form-input"
        placeholder="https://example.com/image.jpg"
        aria-label={t("imageUrl")}
        value={url}
        onChange={(event) => {
          setUrl(event.target.value);
          if (error) setError("");
        }}
        onKeyDown={(event) => {
          // Enter must not submit the surrounding form.
          if (event.key === "Enter") {
            event.preventDefault();
            add();
          }
        }}
      />
      <button
        type="button"
        className="btn btn--soft btn--sm"
        onClick={add}
        disabled={checking}
      >
        {checking ? t("checkingImage") : `+ ${t("addImageUrl")}`}
      </button>
      {error && <p className="error-text image-url-error">{error}</p>}
    </div>
  );
}
