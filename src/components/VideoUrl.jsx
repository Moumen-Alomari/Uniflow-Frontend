import { useState } from "react";
import { useLanguage } from "../context/LanguageContext";

// A video is now stored as a link instead of an uploaded file:
//   { id, type: "url", url, name, description }
// Older videos that were uploaded as files (they have a `storageKey`) still work.

const YOUTUBE_ID = /^[\w-]{11}$/;
const VIMEO_ID = /^\d+$/;

// Turns a pasted link into something we can play.
// Returns { ok: false } for anything that is not a normal http(s) link.
export function parseVideoUrl(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return { ok: false, reason: "empty" };

  let url;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, reason: "invalid" };
  }

  const host = url.hostname.replace(/^www\.|^m\./, "").toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);

  // YouTube: watch?v=ID, youtu.be/ID, /embed/ID, /shorts/ID, /live/ID
  let youtubeId = "";
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parts[0] === "watch") youtubeId = url.searchParams.get("v") || "";
    else if (["embed", "shorts", "live", "v"].includes(parts[0]))
      youtubeId = parts[1] || "";
  } else if (host === "youtu.be") {
    youtubeId = parts[0] || "";
  }
  if (youtubeId) {
    if (!YOUTUBE_ID.test(youtubeId)) return { ok: false, reason: "invalid" };
    return {
      ok: true,
      kind: "youtube",
      url: value,
      embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}`,
    };
  }

  // Vimeo: vimeo.com/ID or vimeo.com/ID/HASH (unlisted videos)
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const idIndex = parts[0] === "video" ? 1 : 0;
    const vimeoId = parts[idIndex] || "";
    if (!VIMEO_ID.test(vimeoId)) return { ok: false, reason: "invalid" };
    const hash = parts[idIndex + 1] || url.searchParams.get("h") || "";
    const suffix = /^[\w]+$/.test(hash) ? `?h=${hash}` : "";
    return {
      ok: true,
      kind: "vimeo",
      url: value,
      embedUrl: `https://player.vimeo.com/video/${vimeoId}${suffix}`,
    };
  }

  // Any other http(s) link is treated as a direct video file (mp4, webm, ...).
  return { ok: true, kind: "direct", url: value };
}

// Builds the object that is saved on the chapter.
export function createVideoItem(url, description = "") {
  const parsed = parseVideoUrl(url);
  if (!parsed.ok) return null;
  return {
    id: `video_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    type: "url",
    url: parsed.url,
    name: parsed.url,
    description: String(description ?? "").trim(),
  };
}

// Plays a video that was added by link.
export function VideoPlayer({ item, className = "" }) {
  const { t } = useLanguage();
  const parsed = parseVideoUrl(item?.url);
  if (!parsed.ok) return null;

  if (parsed.kind === "direct") {
    return (
      <div className={`video-url-player ${className}`}>
        <video
          className="asset-video-preview"
          src={parsed.url}
          controls
          preload="metadata"
        >
          {t("openVideoLink")}
        </video>
        <a
          className="asset-file-link"
          href={parsed.url}
          target="_blank"
          rel="noreferrer"
        >
          {t("openVideoLink")}
        </a>
      </div>
    );
  }

  return (
    <div className={`video-url-player ${className}`}>
      <div className="video-embed">
        <iframe
          src={parsed.embedUrl}
          title={item.description || item.name || "Video"}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      <a
        className="asset-file-link"
        href={parsed.url}
        target="_blank"
        rel="noreferrer"
      >
        {t("openVideoLink")}
      </a>
    </div>
  );
}

// Read-only description under a video (nothing is shown when it is empty).
export function VideoDescription({ item }) {
  if (!item?.description) return null;
  return <p className="video-description">{item.description}</p>;
}

// The two fields shown to the teacher: video link + optional description.
// It is not a <form> on purpose, because it is used inside other forms.
export function VideoUrlForm({ onAdd }) {
  const { t } = useLanguage();
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  const add = () => {
    const parsed = parseVideoUrl(url);
    if (!parsed.ok) {
      setError(
        t(parsed.reason === "empty" ? "videoUrlRequired" : "videoUrlInvalid"),
      );
      return;
    }
    onAdd(createVideoItem(url, description));
    setUrl("");
    setDescription("");
    setError("");
  };

  return (
    <div className="video-url-form">
      <label className="video-url-field">
        <span className="form-label">{t("videoUrl")}</span>
        <input
          type="url"
          inputMode="url"
          dir="ltr"
          className="form-input"
          placeholder="https://www.youtube.com/watch?v=..."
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
      </label>
      <label className="video-url-field">
        <span className="form-label">{t("videoDescription")}</span>
        <textarea
          className="form-input form-textarea"
          rows={2}
          placeholder={t("videoDescriptionPlaceholder")}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      {error && <p className="error-text">{error}</p>}
      <div>
        <button type="button" className="btn btn--soft btn--sm" onClick={add}>
          + {t("addVideoUrl")}
        </button>
      </div>
    </div>
  );
}
