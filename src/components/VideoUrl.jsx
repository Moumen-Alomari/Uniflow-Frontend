import { useState } from "react";
import { useLanguage } from "../context/LanguageContext";

function extractYouTubeId(url) {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id || null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com"
    ) {
      if (parsed.pathname === "/watch") {
        return parsed.searchParams.get("v") || null;
      }
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") {
        return parts[1] || null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function extractVimeoId(url) {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const parts = parsed.pathname.split("/").filter(Boolean);
      const id = parts[parts.length - 1];
      if (id && /^\d+\$/.test(id)) return id;
    }
  } catch {
    return null;
  }
  return null;
}

export function parseVideoUrl(rawUrl) {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return { ok: false, reason: "empty" };

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "invalid" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, reason: "invalid" };
  }

  const ytId = extractYouTubeId(trimmed);
  if (ytId) {
    return {
      ok: true,
      provider: "youtube",
      embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(ytId)}`,
      url: trimmed,
    };
  }

  const vimeoId = extractVimeoId(trimmed);
  if (vimeoId) {
    return {
      ok: true,
      provider: "vimeo",
      embedUrl: `https://player.vimeo.com/video/${encodeURIComponent(vimeoId)}`,
      url: trimmed,
    };
  }

  return {
    ok: true,
    provider: "link",
    embedUrl: null,
    url: trimmed,
  };
}

export function createVideoItem(url, title = "") {
  const parsed = parseVideoUrl(url);
  if (!parsed.ok) return null;
  const cleanTitle = (title || "").trim() || parsed.url;
  return {
    id: `video_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTitle,
    name: cleanTitle,
    url: parsed.url,
  };
}

export function VideoUrlForm({
  onAdd,
  value,
  onChange,
  showAddButton = true,
}) {
  const { t } = useLanguage();
  const [internalUrl, setInternalUrl] = useState("");
  const [error, setError] = useState("");

  const isControlled = typeof onChange === "function";
  const url = isControlled ? (value?.url ?? "") : internalUrl;

  const updateDraft = (nextUrl) => {
    if (isControlled) {
      onChange({ url: nextUrl });
    } else {
      setInternalUrl(nextUrl);
    }
    if (error) setError("");
  };

  const add = () => {
    const parsed = parseVideoUrl(url);
    if (!parsed.ok) {
      setError(
        t(parsed.reason === "empty" ? "videoUrlRequired" : "videoUrlInvalid"),
      );
      return;
    }
    onAdd?.(createVideoItem(url));
    updateDraft("");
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
          onChange={(event) => updateDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (showAddButton) add();
            }
          }}
        />
      </label>
      {error && <p className="error-text">{error}</p>}
      {showAddButton && (
        <div>
          <button type="button" className="btn btn--soft btn--sm" onClick={add}>
            + {t("addVideoUrl")}
          </button>
        </div>
      )}
    </div>
  );
}

export function VideoPlayer({ item }) {
  const { t } = useLanguage();
  const url = typeof item === "string" ? item : item?.url;
  const parsed = parseVideoUrl(url);

  if (!parsed.ok) {
    return <span className="asset-file-name">{url}</span>;
  }

  if (parsed.embedUrl) {
    return (
      <div className="video-embed-wrapper">
        <iframe
          className="video-embed-frame"
          src={parsed.embedUrl}
          title={item?.title || item?.name || t("videoPlayer")}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <a
      className="asset-file-link"
      href={parsed.url}
      target="_blank"
      rel="noreferrer"
    >
      {item?.title || item?.name || parsed.url}
    </a>
  );
}