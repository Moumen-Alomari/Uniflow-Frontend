import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import usePageTitle from "../hooks/usePageTitle";
import { getCourses, saveCourses } from "../utils/storage";
import { DEFAULT_COVER } from "../data/courses";
import { saveMedia, getMedia, deleteMedia } from "../utils/mediaStorage";
import { IconVideo, IconFile } from "../components/Icons";
import AiQuizFields, {
  AiQuizSummary,
  EMPTY_AI_QUIZ,
  normalizeAiQuiz,
  toDraft,
  validateAiQuiz,
} from "../components/AiQuizFields";
import { formatDate } from "../utils/format";
import ImageUrlField from "../components/ImageUrl";
import { VideoPlayer, VideoDescription, VideoUrlForm } from "../components/VideoUrl";

const id = () =>
  `chapter_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
function AssetPreview({ item, video, onDelete, t }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    // Videos added by link have no stored file.
    if (!item.storageKey) return undefined;
    let live = true,
      created = "";
    getMedia(item.storageKey)
      .then((x) => {
        if (live && x?.blob) {
          created = URL.createObjectURL(x.blob);
          setUrl(created);
        }
      })
      .catch(console.error);
    return () => {
      live = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [item.storageKey]);
  return (
    <li className="chapter-asset">
      <div className="chapter-asset-main">
        {video && item.url ? (
          <>
            <VideoPlayer item={item} />
            <VideoDescription item={item} />
          </>
        ) : video ? (
          <>
            <strong>{item.name}</strong>
            {url && (
              <video
                className="chapter-video-preview"
                src={url}
                controls
                preload="metadata"
              />
            )}
          </>
        ) : url ? (
          <a
            className="asset-file-link"
            href={url}
            target="_blank"
            rel="noreferrer"
          >
            {item.name}
          </a>
        ) : (
          <strong>{item.name}</strong>
        )}
      </div>
      <button
        type="button"
        className="btn btn--danger btn--sm"
        onClick={onDelete}
      >
        {t("deleteFile")}
      </button>
    </li>
  );
}
export default function AddCourse() {
  const { t, language, lang } = useLanguage(),
    navigate = useNavigate(),
    ar = language === "ar";
  usePageTitle(t("newCoursePage"));
  const tr = (en, arText) => (ar ? arText : en);
  const dateLang = lang || language;
  const [name, setName] = useState(""),
    [description, setDescription] = useState(""),
    [image, setImage] = useState(""),
    [chapters, setChapters] = useState([]);
  const [editor, setEditor] = useState(false),
    [editing, setEditing] = useState(null),
    [chName, setChName] = useState(""),
    [chDesc, setChDesc] = useState(""),
    [videos, setVideos] = useState([]),
    [files, setFiles] = useState([]),
    [aiQuizDraft, setAiQuizDraft] = useState(EMPTY_AI_QUIZ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const newChapter = () => {
    setEditing(null);
    setChName("");
    setChDesc("");
    setVideos([]);
    setFiles([]);
    setAiQuizDraft(EMPTY_AI_QUIZ);
    setError("");
    setEditor(true);
  };
  const editChapter = (c) => {
    setEditing(c.id);
    setChName(c.name);
    setChDesc(c.description || "");
    setVideos(c.videos || []);
    setFiles(c.files || []);
    setAiQuizDraft(toDraft(c.aiQuiz));
    setError("");
    setEditor(true);
  };
  const upload = async (e, kind) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = "";
    if (!selected.length) return;
    setBusy(true);
    try {
      const saved = await Promise.all(selected.map(saveMedia));
      kind === "videos"
        ? setVideos((old) => [...old, ...saved])
        : setFiles((old) => [...old, ...saved]);
    } catch (err) {
      console.error(err);
      setError(tr("Upload failed.", "فشل رفع الملفات."));
    } finally {
      setBusy(false);
    }
  };
  const addVideoUrl = (item) => {
    if (item) setVideos((old) => [...old, item]);
  };
  const remove = async (kind, item) => {
    if (item.storageKey) await deleteMedia(item.storageKey);
    kind === "videos"
      ? setVideos((old) => old.filter((x) => x.id !== item.id))
      : setFiles((old) => old.filter((x) => x.id !== item.id));
  };
  const saveChapter = (e) => {
    e.preventDefault();
    if (!chName.trim()) {
      setError(tr("Please enter a chapter name.", "يرجى إدخال اسم الشابتر."));
      return;
    }
    const quizError = validateAiQuiz(aiQuizDraft);
    if (quizError) {
      setError(t(quizError));
      return;
    }
    // Keep the original date when an existing chapter is edited.
    const existing = editing ? chapters.find((item) => item.id === editing) : null;
    const chapter = {
      id: editing || id(),
      name: chName.trim(),
      description: chDesc.trim(),
      createdAt: existing?.createdAt || new Date().toISOString(),
      videos,
      files,
      aiQuiz: normalizeAiQuiz(aiQuizDraft),
    };
    setChapters((old) =>
      editing ? old.map((item) => (item.id === editing ? chapter : item)) : [...old, chapter],
    );
    setEditor(false);
    setEditing(null);
    setError("");
  };
  const removeChapterAsset = async (chapter, kind, item) => {
    try {
      if (item?.storageKey) await deleteMedia(item.storageKey);
      setChapters((old) => old.map((current) =>
        current.id === chapter.id
          ? { ...current, [kind]: (current[kind] || []).filter((asset) => asset.id !== item.id) }
          : current,
      ));
    } catch (removeError) {
      console.error(removeError);
      setError(tr("Could not delete this item.", "تعذر حذف هذا العنصر."));
    }
  };

  const removeChapter = async (c) => {
    await Promise.all(
      [...c.videos, ...c.files].map((x) =>
        x.storageKey ? deleteMedia(x.storageKey).catch(() => {}) : null,
      ),
    );
    setChapters((old) => old.filter((x) => x.id !== c.id));
  };
  const submit = (e) => {
    e.preventDefault();
    const course = {
      id: `c_${Date.now()}`,
      name: name.trim(),
      description: description.trim(),
      image: image || DEFAULT_COVER,
      assignedAt: new Date().toISOString(),
      students: 0,
      rating: 0,
      videos: [],
      files: [],
      chapters,
    };
    saveCourses([course, ...getCourses()]);
    window.alert(t("courseAddedSuccessfully"));
    navigate("/dashboard");
  };
  return (
    <div className="page page--narrow">
      <div className="page-header">
        <h1 className="page-title">{t("newCoursePage")}</h1>
      </div>
      <form className="panel form" onSubmit={submit}>
        <div className="form-field">
          <span className="form-label">{t("coverImage")}</span>
          <ImageUrlField value={image} onChange={setImage} />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="courseName">
            {t("courseName")}
          </label>
          <input
            id="courseName"
            className="form-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="courseDesc">
            {t("courseDescription")}
          </label>
          <textarea
            id="courseDesc"
            className="form-input form-textarea"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </div>
        <section className="chapters-section">
          <div className="panel-header">
            <h2 className="panel-title">
              {tr("Course Chapters", "شابترات الكورس")}
            </h2>
            <button
              type="button"
              className="btn btn--soft"
              onClick={newChapter}
            >
              + {tr("Add Chapter", "إضافة شابتر")}
            </button>
          </div>
          {chapters.length === 0 ? (
            <p className="empty-text">
              {tr("No chapters added yet.", "لم تتم إضافة شابترات بعد.")}
            </p>
          ) : (
            <div className="chapter-list">
              {chapters.map((c, i) => (
                <article className="chapter-card" key={c.id}>
                  <div className="panel-header">
                    <div>
                      <h3 className="panel-title">
                        {i + 1}. {c.name}
                      </h3>
                      <p className="chapter-description">{c.description}</p>
                      {c.createdAt && (
                        <span className="chapter-date">
                          {t("addedOn")}: {formatDate(c.createdAt, dateLang)}
                        </span>
                      )}
                    </div>
                    <div className="btn-row">
                      <button
                        type="button"
                        className="btn btn--soft btn--sm"
                        onClick={() => editChapter(c)}
                      >
                        {tr("Edit", "تعديل")}
                      </button>
                      <button
                        type="button"
                        className="btn btn--danger btn--sm"
                        onClick={() => removeChapter(c)}
                      >
                        {tr("Delete", "حذف")}
                      </button>
                    </div>
                  </div>
                  <div className="chapter-assets-summary">
                    <strong>
                      <IconVideo size={16} /> {tr("Videos", "الفيديوهات")} (
                      {c.videos.length})
                    </strong>
                    <strong>
                      <IconFile size={16} /> {tr("Files", "الملفات")} (
                      {c.files.length})
                    </strong>
                  </div>
                  <AiQuizSummary quiz={c.aiQuiz} />
                  {(c.videos.length > 0 || c.files.length > 0) && (
                    <ul className="chapter-assets-list">
                      {c.videos.map((x) => (
                        <AssetPreview
                          key={x.id}
                          item={x}
                          video
                          t={t}
                          onDelete={() => removeChapterAsset(c, "videos", x)}
                        />
                      ))}
                      {c.files.map((x) => (
                        <AssetPreview
                          key={x.id}
                          item={x}
                          t={t}
                          onDelete={() => removeChapterAsset(c, "files", x)}
                        />
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
        {error && <p className="error-text">{error}</p>}
        <div className="form-actions">
          <button type="submit" className="btn btn--primary">
            {t("confirm")}
          </button>
          <button
            type="button"
            className="btn btn--soft"
            onClick={() => navigate("/dashboard")}
          >
            {t("cancel")}
          </button>
        </div>
      </form>
      {editor && (
        <div className="chapter-editor-backdrop">
          <form className="panel chapter-editor" onSubmit={saveChapter}>
            <div className="panel-header">
              <h2 className="panel-title">
                {editing
                  ? tr("Edit Chapter", "تعديل الشابتر")
                  : tr("Add Chapter", "إضافة شابتر")}
              </h2>
              <button
                type="button"
                className="btn btn--soft btn--sm"
                onClick={() => setEditor(false)}
              >
                {t("cancel")}
              </button>
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="chapterName">
                {tr("Chapter Name", "اسم الشابتر")}
              </label>
              <input
                id="chapterName"
                className="form-input"
                value={chName}
                onChange={(e) => setChName(e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="chapterDesc">
                {tr("Chapter Details", "تفاصيل الشابتر")}
              </label>
              <textarea
                id="chapterDesc"
                className="form-input form-textarea"
                rows={3}
                value={chDesc}
                onChange={(e) => setChDesc(e.target.value)}
              />
            </div>
            <div className="form-field">
              <span className="form-label">
                {tr("Add Videos (by link)", "إضافة فيديوهات (برابط)")}
              </span>
              <VideoUrlForm onAdd={addVideoUrl} />
              {videos.map((x) => (
                <AssetPreview
                  key={x.id}
                  item={x}
                  video
                  t={t}
                  onDelete={() => remove("videos", x)}
                />
              ))}
            </div>
            <div className="form-field">
              <span className="form-label">
                {tr("Add Files", "إضافة ملفات")}
              </span>
              <label className="file-drop" htmlFor="chapterFiles">
                <IconFile size={24} />
                <span>
                  {tr(
                    "Choose files (PDF, documents, etc.)",
                    "اختر الملفات (PDF ومستندات وغيرها)",
                  )}
                </span>
                <input
                  id="chapterFiles"
                  type="file"
                  multiple
                  className="file-input"
                  onChange={(e) => upload(e, "files")}
                />
              </label>
              {files.map((x) => (
                <AssetPreview
                  key={x.id}
                  item={x}
                  t={t}
                  onDelete={() => remove("files", x)}
                />
              ))}
            </div>
            <AiQuizFields value={aiQuizDraft} onChange={setAiQuizDraft} />
            {error && <p className="error-text">{error}</p>}
            <div className="form-actions">
              <button
                type="submit"
                className="btn btn--primary"
                disabled={busy || !chName.trim()}
              >
                {busy
                  ? tr("Uploading...", "جارٍ الرفع...")
                  : editing
                    ? t("saveChanges")
                    : t("confirm")}
              </button>
              <button
                type="button"
                className="btn btn--soft"
                onClick={() => setEditor(false)}
              >
                {t("cancel")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
