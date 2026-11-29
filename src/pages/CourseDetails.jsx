import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import usePageTitle from "../hooks/usePageTitle";
import { getCourses, loadCourses, saveCourses } from "../utils/storage";
import Modal from "../components/Modal";
import { saveMedia, getMedia, deleteMedia } from "../utils/mediaStorage";
import { isApiConfigured, getAuthToken } from "../services/api";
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
          {editable && (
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
                {isVideo && url ? (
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
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [course, setCourse] = useState(
    () => getCourses().find((c) => c.id === id) || null,
  );
  const [draft, setDraft] = useState(course?.description || "");
  const [courseImageDraft, setCourseImageDraft] = useState(course?.image || "");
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
        if (active)
          setCourse(
            items.find((item) => String(item.id) === String(id)) || null,
          );
      })
      .catch((error) => {
        if (active) setMediaError(error.message);
      });
    return () => {
      active = false;
    };
  }, [id]);

  usePageTitle(course ? course.name : t("courseDetails"));

  const goBack = () => navigate("/dashboard");

  const updateCourse = (updater) => {
    if (!course) return;
    const updated = updater(course);
    const allCourses = getCourses();
    const courseIndex = allCourses.findIndex(
      (item) => String(item.id) === String(course.id),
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
  };

  const saveChapterDetails = () => {
    if (!chapterNameDraft.trim()) {
      window.alert(t("chapterNameRequired"));
      return;
    }
    updateCourse((current) => ({
      ...current,
      chapters: (current.chapters || []).map((chapter) =>
        chapter.id === editingChapterId
          ? {
              ...chapter,
              name: chapterNameDraft.trim(),
              description: chapterDescriptionDraft.trim(),
            }
          : chapter,
      ),
    }));
    setEditingChapterId(null);
    window.alert(t("courseChangesSaved"));
  };

  const addChapter = () => {
    setNewChapterName("");
    setNewChapterDescription("");
    setNewChapterVideos([]);
    setNewChapterFiles([]);
    setNewChapterFileUrls({});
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
    if (!newChapterName.trim()) {
      window.alert(t("chapterNameRequired"));
      return;
    }
    const newChapter = {
      id: `chapter_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: newChapterName.trim(),
      description: newChapterDescription.trim(),
      videos: newChapterVideos,
      files: newChapterFiles,
    };
    updateCourse((current) => ({
      ...current,
      chapters: [...(current.chapters || []), newChapter],
    }));
    setAddChapterOpen(false);
    window.alert(t("chapterAddedSuccess"));
  };

  const addAssetsToChapter = async (chapterId, kind, files) => {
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

  const removeChapterAsset = async (chapterId, kind, item) => {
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
    // Media additions and deletions are persisted as they happen. Save the latest
    // course record again here so the description and current media lists stay together.
    const latestCourse =
      getCourses().find((item) => item.id === course.id) || course;
    const updated = {
      ...latestCourse,
      description: draft,
      image: courseImageDraft,
      videos: latestCourse.videos || [],
      files: latestCourse.files || [],
    };
    saveCourses(
      getCourses().map((item) => (item.id === course.id ? updated : item)),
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
        {course.image && (
          <div className="course-details-image-wrapper">
            <img
              src={course.image}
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
                  setCourseImageDraft(course.image || "");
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
                    setCourseImageDraft(course.image || "");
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
              <label className="form-label" htmlFor="courseCoverEdit">
                {t("coverImage")}
              </label>
              {courseImageDraft ? (
                <div className="image-preview-container">
                  <img
                    src={courseImageDraft}
                    alt={course.name}
                    className="image-preview"
                  />
                  <label
                    className="btn btn--soft btn--sm"
                    htmlFor="courseCoverEdit"
                  >
                    {t("changeImage")}
                  </label>
                </div>
              ) : (
                <label className="file-drop" htmlFor="courseCoverEdit">
                  {t("coverHint")}
                </label>
              )}
              <input
                id="courseCoverEdit"
                type="file"
                accept="image/*"
                className="file-input"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  if (isApiConfigured && getAuthToken()) {
                    try {
                      const uploaded = await saveMedia(file);
                      if (!uploaded.url)
                        throw new Error(
                          "The media upload response must include a public or signed URL for cover images.",
                        );
                      setCourseImageDraft(uploaded.url);
                    } catch (error) {
                      setMediaError(error.message);
                    }
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => setCourseImageDraft(reader.result);
                  reader.readAsDataURL(file);
                }}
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
                }}
              >
                <span className="chapter-select-number">{index + 1}.</span>
                <span className="chapter-select-copy">
                  <strong>{chapter.name}</strong>
                  <small>
                    {chapter.description || t("noChapterDescription")}
                  </small>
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
              (chapter) => chapter.id === selectedChapterId,
            );
            if (!activeChapter) return null;
            const isEditing = editingChapterId === activeChapter.id;
            const deleteActiveChapter = () => {
              if (!window.confirm(t("deleteChapterConfirm"))) return;
              updateCourse((current) => ({
                ...current,
                chapters: (current.chapters || []).filter(
                  (chapter) => chapter.id !== activeChapter.id,
                ),
              }));
              setSelectedChapterId(null);
              setEditingChapterId(null);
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
                    </div>
                  ) : (
                    <>
                      <h2 className="page-title">{activeChapter.name}</h2>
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
        <div className="chapter-editor-backdrop">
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
              <label className="file-drop">
                <IconVideo size={24} />
                <span>{t("addVideo")}</span>
                <input
                  type="file"
                  accept="video/*"
                  multiple
                  className="file-input"
                  onChange={(event) => uploadNewChapterAssets(event, "videos")}
                />
              </label>
              {newChapterVideos.map((item) => (
                <div className="chapter-asset" key={item.id}>
                  <span>{item.name}</span>
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={async () => {
                      await deleteMedia(item.storageKey);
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
              <label className="file-drop">
                <IconFile size={24} />
                <span>{t("addFiles")}</span>
                <input
                  type="file"
                  multiple
                  className="file-input"
                  onChange={(event) => uploadNewChapterAssets(event, "files")}
                />
              </label>
              {newChapterFiles.map((item) => (
                <div className="chapter-asset" key={item.id}>
                  <a
                    className="asset-file-link"
                    href={newChapterFileUrls[item.id] || undefined}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {item.name}
                  </a>
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={async () => {
                      await deleteMedia(item.storageKey);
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
            {mediaError && <p className="error-text">{mediaError}</p>}
            <div className="form-actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={saveNewChapter}
              >
                {t("confirm")}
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
        </div>
      )}
    </div>
  );
}
