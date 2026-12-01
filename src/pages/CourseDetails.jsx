import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import usePageTitle from "../hooks/usePageTitle";
import {
  getCourses,
  loadCourses,
  loadCourseChapters,
  saveCourses,
} from "../utils/storage";
import { apiRequest, isApiConfigured, getAuthToken } from "../services/api";
import Modal from "../components/Modal";
import { saveMedia, getMedia, deleteMedia } from "../utils/mediaStorage";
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
import {
  IconArrowLeft,
  IconUsers,
  IconStar,
  IconVideo,
  IconFile,
  IconUpload,
} from "../components/Icons";

function AssetPanel({
  title,
  items = [],
  Icon,
  accept,
  isVideo = false,
  uploadLabel,
  uploadingLabel,
  onAdd,
  onAddVideo,
  onDelete,
  deleteLabel,
  hideEdit = false,
  editable: controlledEditable,
  editLabel,
  tEditLabel,
}) {
  void Icon;
  const [urls, setUrls] = useState({});
  const [localEditing, setLocalEditing] = useState(false);
  const editable =
    controlledEditable === undefined ? localEditing : controlledEditable;
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  const urlMode = isVideo && typeof onAddVideo === "function";

  useEffect(() => {
    let cancelled = false;
    const createdUrls = [];

    async function loadUrls() {
      const nextUrls = {};
      for (const item of items) {
        if (!item || typeof item === "string" || !item.storageKey) continue;
        try {
          const stored = await getMedia(item.storageKey);
          if (stored?.blob) {
            const url = URL.createObjectURL(stored.blob);
            createdUrls.push(url);
            nextUrls[item.id] = url;
          }
        } catch (error) {
          console.error("Could not load uploaded media:", error);
        }
      }
      if (!cancelled) setUrls(nextUrls);
      else createdUrls.forEach((url) => URL.revokeObjectURL(url));
    }

    loadUrls();
    return () => {
      cancelled = true;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [items]);

  const handleFilesSelected = async (event) => {
    const input = event.currentTarget;
    const selectedFiles = Array.from(input.files || []);
    input.value = "";
    if (!selectedFiles.length) return;
    setIsUploading(true);
    try {
      await onAdd(selectedFiles);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <section className="panel asset-panel">
      <div className="panel-header asset-panel-header">
        <h2 className="panel-title">{title}</h2>
        <div className="asset-upload-control">
          {!hideEdit && (
            <button
              type="button"
              className="btn btn--soft btn--sm"
              onClick={() => setLocalEditing((value) => !value)}
            >
              {editable ? tEditLabel : editLabel}
            </button>
          )}
          {editable && !urlMode && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept={accept}
                multiple
                className="file-input"
                onChange={handleFilesSelected}
                aria-label={uploadLabel}
              />
              <button
                type="button"
                className="btn btn--soft btn--sm asset-upload-button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                <IconUpload size={15} />{" "}
                {isUploading ? uploadingLabel : uploadLabel}
              </button>
            </>
          )}
        </div>
      </div>

      {editable && urlMode && (
        <VideoUrlForm onAdd={(item) => item && onAddVideo(item)} />
      )}

      {items.length ? (
        <ul className="file-list">
          {items.map((item, index) => {
            const isLegacy = typeof item === "string";
            const name = isLegacy ? item : item?.name || "Unnamed file";
            const key = isLegacy
              ? `${item}-${index}`
              : item?.id || `${name}-${index}`;
            const url = !isLegacy && item ? urls[item.id] : null;
            return (
              <li key={key} className="asset-item asset-item--managed">
                <Icon size={18} />
                {isVideo && !isLegacy && item?.url ? (
                  <div className="asset-media-content">
                    <VideoPlayer item={item} />
                    <VideoDescription item={item} />
                  </div>
                ) : isVideo && url ? (
                  <div className="asset-media-content">
                    <span className="asset-file-name">{name}</span>
                    <video
                      className="asset-video-preview"
                      src={url}
                      controls
                      preload="metadata"
                    >
                      Your browser does not support video playback.
                    </video>
                  </div>
                ) : url ? (
                  <a
                    className="asset-file-link"
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {name}
                  </a>
                ) : (
                  <span className="asset-file-name">{name}</span>
                )}
                {editable && (
                  <button
                    type="button"
                    className="asset-delete-button"
                    onClick={() => onDelete(item)}
                    aria-label={`${deleteLabel}: ${name}`}
                    title={`${deleteLabel}: ${name}`}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 6h18" />
                      <path d="M8 6V4h8v2" />
                      <path d="m19 6-1 14H6L5 6" />
                      <path d="M10 11v5M14 11v5" />
                    </svg>
                    <span>{deleteLabel}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

export default function CourseDetails() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();

  const [course, setCourse] = useState(
    () => getCourses().find((c) => String(c.id) === String(id)) || null,
  );
  const [draft, setDraft] = useState(course?.description || "");
  const [courseImageDraft, setCourseImageDraft] = useState(
    course?.image_url || course?.image || "",
  );
  const [isCourseEditing, setIsCourseEditing] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [editingChapterId, setEditingChapterId] = useState(null);
  const [selectedChapterId, setSelectedChapterId] = useState(null);
  const [chapterNameDraft, setChapterNameDraft] = useState("");
  const [chapterDescriptionDraft, setChapterDescriptionDraft] = useState("");
  const [addChapterOpen, setAddChapterOpen] = useState(false);
  const [newChapterName, setNewChapterName] = useState("");
  const [newChapterDescription, setNewChapterDescription] = useState("");
  const [newChapterVideos, setNewChapterVideos] = useState([]);
  const [newChapterFiles, setNewChapterFiles] = useState([]);
  const [newChapterFileUrls, setNewChapterFileUrls] = useState({});
  const [newChapterAiQuiz, setNewChapterAiQuiz] = useState(EMPTY_AI_QUIZ);
  const [aiQuizDraft, setAiQuizDraft] = useState(EMPTY_AI_QUIZ);

  const resolveCourseId = useCallback(
    () => String(course?.id ?? id ?? "").trim(),
    [course?.id, id],
  );

  useEffect(() => {
    let cancelled = false;
    const createdUrls = [];
    async function loadNewChapterFileUrls() {
      const nextUrls = {};
      for (const item of newChapterFiles) {
        if (!item?.storageKey) continue;
        try {
          const stored = await getMedia(item.storageKey);
          if (stored?.blob) {
            const url = URL.createObjectURL(stored.blob);
            createdUrls.push(url);
            nextUrls[item.id] = url;
          }
        } catch (error) {
          console.error("Could not load chapter file link:", error);
        }
      }
      if (!cancelled) setNewChapterFileUrls(nextUrls);
      else createdUrls.forEach((url) => URL.revokeObjectURL(url));
    }
    loadNewChapterFileUrls();
    return () => {
      cancelled = true;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [newChapterFiles]);

  useEffect(() => {
    let active = true;
    loadCourses()
      .then((items) => {
        if (!active) return;
        const found =
          items.find((item) => String(item.id) === String(id)) || null;
        setCourse(found);
        if (found && !isCourseEditing) {
          setDraft(found.description || "");
          setCourseImageDraft(found.image_url || found.image || "");
        }
      })
      .catch((error) => {
        if (active) setMediaError(error.message);
      });
    return () => {
      active = false;
    };
  }, [id, isCourseEditing]);

  useEffect(() => {
    const resolvedCourseId = resolveCourseId();
    if (!resolvedCourseId || !isApiConfigured || !getAuthToken()) return;

    let active = true;
    loadCourseChapters(resolvedCourseId)
      .then((chaptersList) => {
        if (!active || !chaptersList.length) return;
        setCourse((prev) => {
          if (!prev) return prev;
          const updated = { ...prev, chapters: chaptersList };
          const allCourses = getCourses().map((item) =>
            String(item.id) === String(resolvedCourseId) ? updated : item,
          );
          localStorage.setItem("teacher_courses", JSON.stringify(allCourses));
          return updated;
        });
      })
      .catch((err) => {
        console.warn("Chapters load warning:", err?.message || err);
      });

    return () => {
      active = false;
    };
  }, [resolveCourseId]);

  usePageTitle(course ? course.name : t("courseDetails"));

  const goBack = useCallback(() => navigate("/dashboard"), [navigate]);

  const updateCourse = (updater) => {
    const activeCourseId = resolveCourseId();
    if (!course || !activeCourseId) return;
    const updated = updater({ ...course, id: course.id ?? activeCourseId });
    const allCourses = getCourses();
    const courseIndex = allCourses.findIndex(
      (item) => String(item.id) === String(activeCourseId),
    );
    if (courseIndex >= 0) {
      allCourses[courseIndex] = updated;
      saveCourses(allCourses);
    }
    setCourse(updated);
  };

  const editChapter = (chapter) => {
    setIsCourseEditing(false);
    setEditingChapterId(chapter.id);
    setChapterNameDraft(chapter.name || "");
    setChapterDescriptionDraft(chapter.description || "");
    setAiQuizDraft(toDraft(chapter.aiQuiz));
  };

  const saveChapterDetails = () => {
    if (!resolveCourseId()) {
      setMediaError("معرف المادة غير متوفر.");
      return;
    }
    if (!chapterNameDraft.trim()) {
      window.alert(t("chapterNameRequired"));
      return;
    }
    const quizError = validateAiQuiz(aiQuizDraft);
    if (quizError) {
      window.alert(t(quizError));
      return;
    }
    updateCourse((current) => ({
      ...current,
      chapters: (current.chapters || []).map((chapter) =>
        chapter.id === editingChapterId
          ? {
              ...chapter,
              name: chapterNameDraft.trim(),
              title: chapterNameDraft.trim(),
              description: chapterDescriptionDraft.trim(),
              aiQuiz: normalizeAiQuiz(aiQuizDraft),
            }
          : chapter,
      ),
    }));
    setEditingChapterId(null);
    window.alert(t("courseChangesSaved"));
  };

  const addChapter = () => {
    if (!resolveCourseId()) {
      setMediaError("معرف المادة غير متوفر لإضافة فصل.");
      return;
    }
    setNewChapterName("");
    setNewChapterDescription("");
    setNewChapterVideos([]);
    setNewChapterFiles([]);
    setNewChapterFileUrls({});
    setNewChapterAiQuiz(EMPTY_AI_QUIZ);
    setMediaError("");
    setAddChapterOpen(true);
  };

  const uploadNewChapterAssets = async (event, kind) => {
    const input = event.currentTarget;
    const selected = Array.from(input.files || []);
    input.value = "";
    if (!selected.length) return;
    try {
      const saved = await Promise.all(selected.map(saveMedia));
      if (kind === "videos") setNewChapterVideos((old) => [...old, ...saved]);
      else setNewChapterFiles((old) => [...old, ...saved]);
    } catch (error) {
      console.error(error);
      setMediaError(t("mediaSaveError"));
    }
  };

  const saveNewChapter = () => {
    const activeCourseId = resolveCourseId();
    if (!activeCourseId) {
      setMediaError("معرف المادة غير متوفر لحفظ الفصل.");
      return;
    }
    if (!newChapterName.trim()) {
      window.alert(t("chapterNameRequired"));
      return;
    }
    const quizError = validateAiQuiz(newChapterAiQuiz);
    if (quizError) {
      window.alert(t(quizError));
      return;
    }
    const newChapter = {
      id: `chapter_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      courseId: activeCourseId,
      name: newChapterName.trim(),
      title: newChapterName.trim(),
      description: newChapterDescription.trim(),
      createdAt: new Date().toISOString(),
      videos: newChapterVideos,
      files: newChapterFiles,
      aiQuiz: normalizeAiQuiz(newChapterAiQuiz),
    };
    updateCourse((current) => ({
      ...current,
      chapters: [...(current.chapters || []), newChapter],
    }));
    setAddChapterOpen(false);
    window.alert(t("chapterAddedSuccess"));
  };

  const addAssetsToChapter = async (chapterId, kind, files) => {
    if (!resolveCourseId() || !chapterId) {
      setMediaError("معرف المادة أو الفصل غير متوفر.");
      return;
    }
    setMediaError("");
    try {
      const savedItems = await Promise.all(
        files.map((file) => saveMedia(file)),
      );
      updateCourse((current) => ({
        ...current,
        chapters: (current.chapters || []).map((chapter) =>
          chapter.id === chapterId
            ? { ...chapter, [kind]: [...(chapter[kind] || []), ...savedItems] }
            : chapter,
        ),
      }));
    } catch (error) {
      console.error(error);
      setMediaError(t("mediaSaveError"));
    }
  };

  const addVideoToChapter = (chapterId, video) => {
    if (!video || !resolveCourseId() || !chapterId) return;
    updateCourse((current) => ({
      ...current,
      chapters: (current.chapters || []).map((chapter) =>
        chapter.id === chapterId
          ? { ...chapter, videos: [...(chapter.videos || []), video] }
          : chapter,
      ),
    }));
  };

  const removeChapterAsset = async (chapterId, kind, item) => {
    if (!resolveCourseId() || !chapterId) return;
    try {
      if (typeof item !== "string" && item?.storageKey)
        await deleteMedia(item.storageKey);
      updateCourse((current) => ({
        ...current,
        chapters: (current.chapters || []).map((chapter) =>
          chapter.id === chapterId
            ? {
                ...chapter,
                [kind]: (chapter[kind] || []).filter(
                  (entry) =>
                    entry !== item &&
                    !(
                      typeof entry !== "string" &&
                      typeof item !== "string" &&
                      entry.id === item.id
                    ),
                ),
              }
            : chapter,
        ),
      }));
    } catch (error) {
      console.error(error);
      setMediaError(t("mediaDeleteError"));
    }
  };

  if (!course) {
    return (
      <div className="page page--narrow">
        <div className="panel empty-panel">
          <p className="empty-text">{t("noCourses")}</p>
          <button type="button" onClick={goBack} className="link-btn">
            {t("backToCourses")}
          </button>
        </div>
      </div>
    );
  }

  const saveAllChanges = () => {
    const activeCourseId = resolveCourseId();
    if (!activeCourseId) return;
    const latestCourse =
      getCourses().find((item) => String(item.id) === String(activeCourseId)) ||
      course;
    const cleanImage = (courseImageDraft || "").trim();
    const updated = {
      ...latestCourse,
      id: activeCourseId,
      description: draft,
      image: cleanImage,
      image_url: cleanImage,
      videos: latestCourse.videos || [],
      files: latestCourse.files || [],
    };
    saveCourses(
      getCourses().map((item) =>
        String(item.id) === String(activeCourseId) ? updated : item,
      ),
    );
    setCourse(updated);
    setIsCourseEditing(false);
    window.alert(t("courseChangesSaved"));
  };

  return (
    <div className="page">
      <button type="button" onClick={goBack} className="back-link">
        <IconArrowLeft size={16} /> {t("backToCourses")}
      </button>

      <div className="panel">
        {(course.image_url || course.image) && (
          <div className="course-details-image-wrapper">
            <img
              src={course.image_url || course.image}
              alt={course.name}
              className="course-details-image"
            />
          </div>
        )}

        <div className="panel-header">
          <h1 className="page-title">{course.name}</h1>
          <div className="btn-row">
            {!isCourseEditing ? (
              <button
                type="button"
                className="btn btn--soft"
                onClick={() => {
                  setCourseImageDraft(course.image_url || course.image || "");
                  setDraft(course.description || "");
                  setEditingChapterId(null);
                  setIsCourseEditing(true);
                }}
              >
                {t("edit")}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={saveAllChanges}
                >
                  {t("saveChanges")}
                </button>
                <button
                  type="button"
                  className="btn btn--soft"
                  onClick={() => {
                    setCourseImageDraft(course.image_url || course.image || "");
                    setDraft(course.description || "");
                    setIsCourseEditing(false);
                  }}
                >
                  {t("cancel")}
                </button>
              </>
            )}
          </div>
        </div>

        {!isCourseEditing && (
          <p className="course-description-visible">
            {course.description || ""}
          </p>
        )}
        {isCourseEditing && (
          <div className="course-inline-editor">
            <div className="form-field">
              <span className="form-label">{t("coverImage")}</span>
              <ImageUrlField
                value={courseImageDraft}
                onChange={setCourseImageDraft}
                alt={course.name}
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="courseDescriptionEdit">
                {t("description")}
              </label>
              <textarea
                id="courseDescriptionEdit"
                className="form-input form-textarea"
                rows={4}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
            </div>
          </div>
        )}

        <div className="meta-grid">
          <div className="meta-box">
            <div className="meta-box-label">{t("studentsEnrolled")}</div>
            <div className="meta-box-value">
              <IconUsers size={16} /> {course.students || 0}
            </div>
          </div>
          <div className="meta-box">
            <div className="meta-box-label">{t("courseRating")}</div>
            <div className="meta-box-value">
              <IconStar size={16} filled /> {course.rating || 0}
            </div>
          </div>
        </div>
      </div>

      {mediaError && (
        <p className="error-text" role="alert">
          {mediaError}
        </p>
      )}
      <section className="chapters-section">
        {!selectedChapterId ? (
          <>
            <div className="panel-header chapter-actions-header">
              <h2 className="panel-title">{t("courseChapters")}</h2>
              <button
                type="button"
                className="btn btn--primary"
                onClick={addChapter}
              >
                + {t("addChapter")}
              </button>
            </div>
            {(course.chapters || []).length === 0 && (
              <p className="empty-text">{t("noChaptersYet")}</p>
            )}
            {(course.chapters || []).map((chapter, index) => (
              <button
                type="button"
                className="panel chapter-details-panel chapter-select-card"
                key={chapter.id}
                onClick={() => {
                  setSelectedChapterId(chapter.id);
                  setEditingChapterId(null);
                  setMediaError("");
                }}
              >
                <span className="chapter-select-number">{index + 1}.</span>
                <span className="chapter-select-copy">
                  <strong>{chapter.name}</strong>
                  <small>
                    {chapter.description || t("noChapterDescription")}
                  </small>
                  {chapter.createdAt && (
                    <span className="chapter-date">
                      {t("addedOn")}: {formatDate(chapter.createdAt, lang)}
                    </span>
                  )}
                </span>
                <span className="chapter-select-arrow">
                  {t("openChapter")} →
                </span>
              </button>
            ))}
          </>
        ) : (
          (() => {
            const activeChapter = (course.chapters || []).find(
              (chapter) => String(chapter.id) === String(selectedChapterId),
            );
            if (!activeChapter) return null;
            const isEditing = editingChapterId === activeChapter.id;
            const deleteActiveChapter = async () => {
              const activeCourseId = resolveCourseId();
              const chapterId = activeChapter?.id;
              if (!activeCourseId || !chapterId) return;
              if (!window.confirm(t("deleteChapterConfirm"))) return;

              const isLocalOnly = String(chapterId).startsWith("chapter_");
              setMediaError("");

              try {
                if (!isLocalOnly && isApiConfigured && getAuthToken()) {
                  await apiRequest(
                    `/chapters/${encodeURIComponent(chapterId)}`,
                    { method: "DELETE" },
                  );
                }

                const updatedChapters = (course.chapters || []).filter(
                  (chapter) => String(chapter.id) !== String(chapterId),
                );
                const updatedCourse = { ...course, chapters: updatedChapters };

                const allCourses = getCourses().map((item) =>
                  String(item.id) === String(activeCourseId)
                    ? updatedCourse
                    : item,
                );
                localStorage.setItem(
                  "teacher_courses",
                  JSON.stringify(allCourses),
                );

                setCourse(updatedCourse);
                setSelectedChapterId(null);
                setEditingChapterId(null);
              } catch (error) {
                console.error("Delete chapter failed:", error);
                setMediaError(
                  error.message || "فشل حذف الشابتر من السيرفر.",
                );
              }
            };
            return (
              <div className="chapter-open-view">
                <div className="panel-header chapter-open-toolbar">
                  <div className="btn-row">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          className="btn btn--primary"
                          onClick={saveChapterDetails}
                        >
                          {t("saveChanges")}
                        </button>
                        <button
                          type="button"
                          className="btn btn--soft"
                          onClick={() => {
                            setEditingChapterId(null);
                            setChapterNameDraft(activeChapter.name || "");
                            setChapterDescriptionDraft(
                              activeChapter.description || "",
                            );
                          }}
                        >
                          {t("cancel")}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--soft"
                        onClick={() => editChapter(activeChapter)}
                      >
                        {t("edit")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn--danger"
                      onClick={deleteActiveChapter}
                    >
                      {t("deleteChapter")}
                    </button>
                  </div>
                </div>
                <div className="panel chapter-content-panel">
                  {isEditing ? (
                    <div className="chapter-inline-editor">
                      <div className="form-field">
                        <label className="form-label">{t("chapterName")}</label>
                        <input
                          className="form-input"
                          value={chapterNameDraft}
                          onChange={(event) =>
                            setChapterNameDraft(event.target.value)
                          }
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label">
                          {t("chapterDescription")}
                        </label>
                        <textarea
                          className="form-input form-textarea"
                          rows={4}
                          value={chapterDescriptionDraft}
                          onChange={(event) =>
                            setChapterDescriptionDraft(event.target.value)
                          }
                        />
                      </div>
                      <AssetPanel
                        title={t("videos")}
                        items={activeChapter.videos || []}
                        Icon={IconVideo}
                        accept="video/*"
                        isVideo
                        uploadLabel={t("addVideo")}
                        uploadingLabel={t("uploading")}
                        deleteLabel={t("deleteFile")}
                        onAdd={(files) =>
                          addAssetsToChapter(activeChapter.id, "videos", files)
                        }
                        onAddVideo={(video) =>
                          addVideoToChapter(activeChapter.id, video)
                        }
                        onDelete={(item) =>
                          removeChapterAsset(activeChapter.id, "videos", item)
                        }
                        editable
                        hideEdit
                        editLabel={t("edit")}
                        tEditLabel={t("done")}
                      />
                      <AssetPanel
                        title={t("files")}
                        items={activeChapter.files || []}
                        Icon={IconFile}
                        accept="*/*"
                        uploadLabel={t("addFiles")}
                        uploadingLabel={t("uploading")}
                        deleteLabel={t("deleteFile")}
                        onAdd={(files) =>
                          addAssetsToChapter(activeChapter.id, "files", files)
                        }
                        onDelete={(item) =>
                          removeChapterAsset(activeChapter.id, "files", item)
                        }
                        editable
                        hideEdit
                        editLabel={t("edit")}
                        tEditLabel={t("done")}
                      />
                      <AiQuizFields
                        value={aiQuizDraft}
                        onChange={setAiQuizDraft}
                      />
                    </div>
                  ) : (
                    <>
                      <h2 className="page-title">{activeChapter.name}</h2>
                      {activeChapter.createdAt && (
                        <span className="chapter-date">
                          {t("addedOn")}:{" "}
                          {formatDate(activeChapter.createdAt, lang)}
                        </span>
                      )}
                      <div className="about-chapter-description">
                        <h3 className="form-label">
                          {t("chapterDescription")}
                        </h3>
                        <p>
                          {activeChapter.description ||
                            t("noChapterDescription")}
                        </p>
                      </div>
                      <AssetPanel
                        title={t("videos")}
                        items={activeChapter.videos || []}
                        Icon={IconVideo}
                        isVideo
                        hideEdit
                        editable={false}
                        uploadLabel={t("addVideo")}
                        uploadingLabel={t("uploading")}
                        deleteLabel={t("deleteFile")}
                        onAdd={() => {}}
                        onDelete={() => {}}
                      />
                      <AssetPanel
                        title={t("files")}
                        items={activeChapter.files || []}
                        Icon={IconFile}
                        hideEdit
                        editable={false}
                        uploadLabel={t("addFiles")}
                        uploadingLabel={t("uploading")}
                        deleteLabel={t("deleteFile")}
                        onAdd={() => {}}
                        onDelete={() => {}}
                      />
                      <AiQuizSummary quiz={activeChapter.aiQuiz} />
                    </>
                  )}
                </div>
                <button
                  type="button"
                  className="chapter-select-arrow chapter-close-link"
                  onClick={() => {
                    setSelectedChapterId(null);
                    setEditingChapterId(null);
                  }}
                  aria-label={t("closeChapter")}
                  title={t("closeChapter")}
                >
                  {t("closeChapter")} ←
                </button>
              </div>
            );
          })()
        )}
      </section>

      {!selectedChapterId && (course.videos || []).length > 0 && (
        <AssetPanel
          title={t("videos")}
          items={course.videos || []}
          Icon={IconVideo}
          accept="video/*"
          isVideo
          hideEdit
          editable={false}
          uploadLabel={t("addVideo")}
          uploadingLabel={t("uploading")}
          deleteLabel={t("deleteFile")}
          editLabel={t("edit")}
          tEditLabel={t("done")}
          onAdd={() => {}}
          onDelete={() => {}}
        />
      )}
      {!selectedChapterId && (course.files || []).length > 0 && (
        <AssetPanel
          title={t("files")}
          items={course.files || []}
          Icon={IconFile}
          accept="*/*"
          hideEdit
          editable={false}
          uploadLabel={t("addFiles")}
          uploadingLabel={t("uploading")}
          deleteLabel={t("deleteFile")}
          editLabel={t("edit")}
          tEditLabel={t("done")}
          onAdd={() => {}}
          onDelete={() => {}}
        />
      )}

      {addChapterOpen && (
        <Modal open={addChapterOpen} onClose={() => setAddChapterOpen(false)}>
          <div className="panel chapter-editor">
            <div className="panel-header">
              <h2 className="panel-title">{t("addChapter")}</h2>
              <button
                type="button"
                className="btn btn--soft btn--sm"
                onClick={() => setAddChapterOpen(false)}
              >
                {t("cancel")}
              </button>
            </div>
            <div className="form-field">
              <label className="form-label">{t("chapterName")}</label>
              <input
                className="form-input"
                value={newChapterName}
                onChange={(event) => setNewChapterName(event.target.value)}
              />
            </div>
            <div className="form-field">
              <label className="form-label">{t("chapterDescription")}</label>
              <textarea
                className="form-input form-textarea"
                rows={3}
                value={newChapterDescription}
                onChange={(event) =>
                  setNewChapterDescription(event.target.value)
                }
              />
            </div>
            <div className="form-field">
              <span className="form-label">{t("videos")}</span>
              <VideoUrlForm
                onAdd={(video) =>
                  video && setNewChapterVideos((old) => [...old, video])
                }
              />
              {newChapterVideos.map((item) => (
                <div className="chapter-asset" key={item.id}>
                  <div className="chapter-asset-main">
                    <span>{item.name}</span>
                    <VideoDescription item={item} />
                  </div>
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={async () => {
                      if (item.storageKey) await deleteMedia(item.storageKey);
                      setNewChapterVideos((old) =>
                        old.filter((entry) => entry.id !== item.id),
                      );
                    }}
                  >
                    {t("deleteFile")}
                  </button>
                </div>
              ))}
            </div>
            <div className="form-field">
              <span className="form-label">{t("files")}</span>
              <input
                type="file"
                accept="*/*"
                multiple
                className="form-input"
                onChange={(event) => uploadNewChapterAssets(event, "files")}
              />
              {newChapterFiles.map((item) => (
                <div className="chapter-asset" key={item.id}>
                  <div className="chapter-asset-main">
                    {newChapterFileUrls[item.id] ? (
                      <a
                        href={newChapterFileUrls[item.id]}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {item.name}
                      </a>
                    ) : (
                      <span>{item.name}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={async () => {
                      if (item.storageKey) await deleteMedia(item.storageKey);
                      setNewChapterFiles((old) =>
                        old.filter((entry) => entry.id !== item.id),
                      );
                    }}
                  >
                    {t("deleteFile")}
                  </button>
                </div>
              ))}
            </div>
            <AiQuizFields
              value={newChapterAiQuiz}
              onChange={setNewChapterAiQuiz}
            />
            <div className="btn-row">
              <button
                type="button"
                className="btn btn--primary"
                onClick={saveNewChapter}
              >
                {t("saveChanges")}
              </button>
              <button
                type="button"
                className="btn btn--soft"
                onClick={() => setAddChapterOpen(false)}
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}