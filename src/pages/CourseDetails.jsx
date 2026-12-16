import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import usePageTitle from "../hooks/usePageTitle";
import {
  getCourses,
  loadCourses,
  loadCourseChapters,
  saveCourses,
  isServerId,
  uploadVideoToChapter,
  uploadVideoFileToChapter,
  updateVideoOnServer,
  deleteVideoFromServer,
  uploadFileToChapter,
  updateFileOnServer,
  deleteFileFromServer,
  saveQuizToChapter,
  normalizeChapter,
} from "../utils/storage";
import { apiRequest, isApiConfigured, getAuthToken, unwrapData } from "../services/api";
import Modal from "../components/Modal";
import { getMedia, deleteMedia } from "../utils/mediaStorage";
import AiQuizFields, {
  AiQuizSummary,
  EMPTY_AI_QUIZ,
  normalizeAiQuiz,
  toDraft,
  validateAiQuiz,
} from "../components/AiQuizFields";
import { formatDate } from "../utils/format";
import ImageUrlField from "../components/ImageUrl";
import {
  VideoPlayer,
  VideoUrlForm,
  parseVideoUrl,
  createVideoItem,
} from "../components/VideoUrl";
import {
  IconArrowLeft,
  IconUsers,
  IconStar,
  IconVideo,
  IconFile,
  IconUpload,
} from "../components/Icons";

function getItemTitle(item, fallback = "بدون عنوان") {
  if (!item) return fallback;
  if (typeof item === "string") return item;
  return item.title || item.name || fallback;
}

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
  videoDraft,
  onVideoDraftChange,
  onDelete,
  onUpdateItem,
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
  const [showAddVideoForm, setShowAddVideoForm] = useState(false);
  const [pendingVideoTitle, setPendingVideoTitle] = useState("");
  const [pendingFileTitle, setPendingFileTitle] = useState("");
  const fileInputRef = useRef(null);

  const urlMode = isVideo && typeof onAddVideo === "function";
  const canAddMore = isVideo ? items.length === 0 : true;

  useEffect(() => {
    if (isVideo && items.length > 0) {
      setShowAddVideoForm(false);
    }
  }, [isVideo, items.length]);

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

    if (isVideo && items.length >= 1) {
      window.alert("يمكن إضافة فيديو واحد فقط. يرجى حذف الفيديو الحالي أولاً.");
      return;
    }

    if (!isVideo && !pendingFileTitle.trim()) {
      window.alert("يرجى إدخال عنوان الملف أولاً.");
      return;
    }

    const filesToUpload = isVideo ? [selectedFiles[0]] : selectedFiles;

    setIsUploading(true);
    try {
      await onAdd(filesToUpload, {
        title: isVideo
          ? pendingVideoTitle.trim() || filesToUpload[0].name
          : pendingFileTitle.trim(),
      });
      if (isVideo) {
        setPendingVideoTitle("");
        setShowAddVideoForm(false);
      } else {
        setPendingFileTitle("");
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddVideoUrl = (item) => {
    if (!item || !canAddMore) return;
    onAddVideo?.({
      ...item,
      title: pendingVideoTitle.trim() || item.title || "فيديو",
    });
    setPendingVideoTitle("");
    setShowAddVideoForm(false);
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
          {editable && canAddMore && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept={accept}
                multiple={!isVideo}
                className="file-input"
                onChange={handleFilesSelected}
                aria-label={uploadLabel}
              />
              {isVideo ? (
                <button
                  type="button"
                  className="btn btn--soft btn--sm asset-upload-button"
                  onClick={() => setShowAddVideoForm((prev) => !prev)}
                  disabled={isUploading}
                >
                  <IconUpload size={15} />{" "}
                  {isUploading ? uploadingLabel : uploadLabel}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--soft btn--sm asset-upload-button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                >
                  <IconUpload size={15} />{" "}
                  {isUploading ? uploadingLabel : uploadLabel}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {editable && !isVideo && (
        <div className="asset-add-meta" style={{ marginBottom: "12px" }}>
          <input
            type="text"
            className="form-input"
            placeholder="عنوان الملف الجديد (مطلوب قبل اختيار الملف)"
            value={pendingFileTitle}
            onChange={(e) => setPendingFileTitle(e.target.value)}
          />
        </div>
      )}

      {editable && isVideo && canAddMore && showAddVideoForm && (
        <div className="asset-add-meta" style={{ marginBottom: "12px", display: "grid", gap: "8px" }}>
          <input
            type="text"
            className="form-input"
            placeholder="عنوان الفيديو"
            value={pendingVideoTitle}
            onChange={(e) => setPendingVideoTitle(e.target.value)}
          />
          <div className="btn-row">
            <button
              type="button"
              className="btn btn--soft btn--sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              <IconUpload size={15} />{" "}
              {isUploading ? uploadingLabel : "اختيار ملف فيديو من الجهاز"}
            </button>
          </div>
          {urlMode && (
            <VideoUrlForm
              value={videoDraft}
              onChange={onVideoDraftChange}
              showAddButton={true}
              onAdd={handleAddVideoUrl}
            />
          )}
        </div>
      )}

      {items.length ? (
        <ul className="file-list">
          {items.map((item, index) => {
            const isLegacy = typeof item === "string";
            const name = getItemTitle(item, "Unnamed file");
            const key = isLegacy
              ? `${item}-${index}`
              : item?.id || `${name}-${index}`;
            const directHref =
              !isLegacy && typeof item === "object"
                ? item?.url || item?.file_url || item?.download_url || null
                : null;
            const url = (!isLegacy && item ? urls[item.id] : null) || directHref;

            return (
              <li key={key} className="asset-item asset-item--managed">
                <Icon size={18} />
                <div className="asset-media-content" style={{ flex: 1 }}>
                  {isVideo && !isLegacy && item?.url ? (
                    <VideoPlayer item={item} />
                  ) : isVideo && url ? (
                    <>
                      <span className="asset-file-name">{name}</span>
                      <video
                        className="asset-video-preview"
                        src={url}
                        controls
                        preload="metadata"
                      >
                        Your browser does not support video playback.
                      </video>
                    </>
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

                  {editable && !isLegacy && typeof onUpdateItem === "function" && (
                    <div style={{ marginTop: "8px" }}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder={isVideo ? "عنوان الفيديو" : "عنوان الملف"}
                        value={name}
                        onChange={(e) =>
                          onUpdateItem(item, {
                            title: e.target.value,
                            name: e.target.value,
                          })
                        }
                      />
                    </div>
                  )}
                </div>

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
  const [showNewVideoForm, setShowNewVideoForm] = useState(false);
  const [newVideoTitle, setNewVideoTitle] = useState("");
  const [newFileTitle, setNewFileTitle] = useState("");
  const [newChapterFileUrls, setNewChapterFileUrls] = useState({});
  const [newChapterAiQuiz, setNewChapterAiQuiz] = useState(EMPTY_AI_QUIZ);
  const [aiQuizDraft, setAiQuizDraft] = useState(EMPTY_AI_QUIZ);
  const [newVideoDraft, setNewVideoDraft] = useState({ url: "" });
  const [editVideoDraft, setEditVideoDraft] = useState({ url: "" });

  const resolveCourseId = useCallback(
    () => String(course?.id ?? id ?? "").trim(),
    [course?.id, id],
  );

  const persistCourseWithoutSync = useCallback((updatedCourse) => {
    const allCourses = getCourses().map((item) =>
      String(item.id) === String(updatedCourse.id) ? updatedCourse : item,
    );
    localStorage.setItem("teacher_courses", JSON.stringify(allCourses));
    setCourse(updatedCourse);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const createdUrls = [];
    async function loadNewChapterFileUrls() {
      const nextUrls = {};
      for (const item of newChapterFiles) {
        if (!item) continue;
        if (item.url && !item.storageKey) {
          nextUrls[item.id] = item.url;
          continue;
        }
        if (!item.storageKey) continue;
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
    setAiQuizDraft(toDraft(chapter.aiQuiz || chapter.quiz));
    setEditVideoDraft({ url: "" });
  };

  const updateChapterAssetMeta = (chapterId, kind, targetItem, patch) => {
    const updatedCourse = {
      ...course,
      chapters: (course.chapters || []).map((chapter) => {
        if (chapter.id !== chapterId) return chapter;
        return {
          ...chapter,
          [kind]: (chapter[kind] || []).map((entry) => {
            if (typeof entry === "string") return entry;
            if (entry === targetItem || entry.id === targetItem.id) {
              return { ...entry, ...patch };
            }
            return entry;
          }),
        };
      }),
    };
    persistCourseWithoutSync(updatedCourse);
  };

  const addVideoUrlToEditingChapter = async (videoItem) => {
    const activeChapter = (course.chapters || []).find(
      (ch) => String(ch.id) === String(editingChapterId),
    );
    if (!activeChapter) return;
    if ((activeChapter.videos || []).length >= 1) {
      setMediaError("يمكن إضافة فيديو واحد فقط لهذا الفصل.");
      return;
    }

    setMediaError("");
    let finalVideo = videoItem;
    if (isServerId(activeChapter.id) && isApiConfigured && getAuthToken()) {
      try {
        const uploadedVideo = await uploadVideoToChapter(
          activeChapter.id,
          videoItem,
          1,
        );
        finalVideo = {
          ...uploadedVideo,
          title: videoItem.title || uploadedVideo.title,
        };
      } catch (err) {
        console.error("Video upload failed:", err);
        setMediaError(err.message || "فشل إضافة رابط الفيديو على السيرفر.");
        return;
      }
    }

    const updatedCourse = {
      ...course,
      chapters: (course.chapters || []).map((chapter) =>
        chapter.id === activeChapter.id
          ? { ...chapter, videos: [finalVideo] }
          : chapter,
      ),
    };
    persistCourseWithoutSync(updatedCourse);
    setEditVideoDraft({ url: "" });
  };

  const saveChapterDetails = async () => {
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

    const activeChapter = (course.chapters || []).find(
      (ch) => String(ch.id) === String(editingChapterId),
    );

    let updatedVideos = [...(activeChapter?.videos || [])];
    if (editVideoDraft.url.trim()) {
      if (updatedVideos.length >= 1) {
        setMediaError("يمكن إضافة فيديو واحد فقط. احذف الفيديو الحالي أولاً.");
        return;
      }
      const parsed = parseVideoUrl(editVideoDraft.url);
      if (!parsed.ok) {
        setMediaError(t("videoUrlInvalid"));
        return;
      }
      const createdVideoDraft = createVideoItem(editVideoDraft.url);
      if (createdVideoDraft) {
        if (
          activeChapter &&
          isServerId(activeChapter.id) &&
          isApiConfigured &&
          getAuthToken()
        ) {
          try {
            const uploadedVideo = await uploadVideoToChapter(
              activeChapter.id,
              createdVideoDraft,
              1,
            );
            updatedVideos = [uploadedVideo];
          } catch (err) {
            console.error("Video upload failed:", err);
            setMediaError(err.message || "فشل إضافة رابط الفيديو على السيرفر.");
            return;
          }
        } else {
          updatedVideos = [createdVideoDraft];
        }
      }
    }

    if (
      updatedVideos.length > 0 &&
      isServerId(updatedVideos[0]?.id) &&
      isApiConfigured &&
      getAuthToken()
    ) {
      try {
        const currentVid = updatedVideos[0];
        const savedVideo = await updateVideoOnServer(currentVid.id, {
          title: currentVid.title || currentVid.name || "",
          sortOrder: currentVid.sort_order ?? currentVid.sortOrder ?? 1,
        });
        updatedVideos = [{ ...currentVid, ...savedVideo }];
      } catch (err) {
        console.error("Video update failed:", err);
        setMediaError(err.message || "فشل تحديث بيانات الفيديو على السيرفر.");
        return;
      }
    }

    let updatedFiles = [...(activeChapter?.files || [])];
    if (isApiConfigured && getAuthToken()) {
      try {
        const nextFiles = [];
        for (const item of updatedFiles) {
          if (typeof item !== "string" && isServerId(item?.id)) {
            const savedFile = await updateFileOnServer(item.id, {
              title: item.title || item.name || "",
              type: item.type,
            });
            nextFiles.push({ ...item, ...savedFile });
          } else {
            nextFiles.push(item);
          }
        }
        updatedFiles = nextFiles;
      } catch (err) {
        console.error("File update failed:", err);
        setMediaError(err.message || "فشل تحديث بيانات الملفات على السيرفر.");
        return;
      }
    }

    const normalizedQuiz = normalizeAiQuiz(aiQuizDraft);
    let savedQuiz = normalizedQuiz;

    setMediaError("");
    if (
      normalizedQuiz &&
      activeChapter &&
      isServerId(activeChapter.id) &&
      isApiConfigured &&
      getAuthToken()
    ) {
      try {
        const existingQuizId = activeChapter.quiz?.id || activeChapter.aiQuiz?.id;
        savedQuiz = await saveQuizToChapter(
          activeChapter.id,
          {
            ...aiQuizDraft,
            title: `${chapterNameDraft.trim()} - Quiz`,
          },
          chapterNameDraft.trim(),
          existingQuizId,
        );
      } catch (err) {
        console.error("Quiz save failed:", err);
        setMediaError(err.message || "فشل حفظ بيانات الكويز على السيرفر.");
        return;
      }
    }

    const updatedChapters = (course.chapters || []).map((chapter) =>
      chapter.id === editingChapterId
        ? normalizeChapter(
            {
              ...chapter,
              name: chapterNameDraft.trim(),
              title: chapterNameDraft.trim(),
              description: chapterDescriptionDraft.trim(),
              videos: updatedVideos,
              files: updatedFiles,
              quiz: savedQuiz,
              aiQuiz: savedQuiz,
            },
            resolveCourseId(),
          )
        : chapter,
    );

    const updatedCourse = { ...course, chapters: updatedChapters };
    persistCourseWithoutSync(updatedCourse);

    if (isServerId(editingChapterId) && isApiConfigured && getAuthToken()) {
      void apiRequest(`/chapters/${encodeURIComponent(editingChapterId)}`, {
        method: "PUT",
        body: JSON.stringify({
          title: chapterNameDraft.trim(),
          description: chapterDescriptionDraft.trim(),
          sort_order: activeChapter?.sortOrder ?? activeChapter?.sort_order ?? 1,
        }),
      }).catch((err) => console.error("Chapter update sync failed:", err));
    }

    setEditVideoDraft({ url: "" });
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
    setShowNewVideoForm(false);
    setNewVideoTitle("");
    setNewFileTitle("");
    setNewChapterFileUrls({});
    setNewChapterAiQuiz(EMPTY_AI_QUIZ);
    setNewVideoDraft({ url: "" });
    setMediaError("");
    setAddChapterOpen(true);
  };

  const uploadNewChapterAssets = async (event, kind, assetTitle) => {
    const input = event.currentTarget;
    const selected = Array.from(input.files || []);
    input.value = "";
    if (!selected.length) return;

    if (kind === "videos" && newChapterVideos.length >= 1) {
      window.alert("يمكن إضافة فيديو واحد فقط لكل فصل. احذف الفيديو الحالي أولاً.");
      return;
    }

    if (kind === "files" && !assetTitle?.trim()) {
      window.alert("يرجى إدخال عنوان الملف أولاً.");
      return;
    }

    setMediaError("");
    const filesToUse = kind === "videos" ? [selected[0]] : selected;

    try {
      const prepared = filesToUse.map((file, idx) => {
        const itemId = `local_media_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
        const blobUrl = URL.createObjectURL(file);
        return {
          id: itemId,
          title: assetTitle?.trim() || file.name,
          name: file.name,
          url: blobUrl,
          rawFile: file,
        };
      });

      if (kind === "files") {
        setNewChapterFileUrls((prev) => {
          const next = { ...prev };
          prepared.forEach((item) => {
            next[item.id] = item.url;
          });
          return next;
        });
      }

      if (kind === "videos") {
        setNewChapterVideos(prepared);
        setShowNewVideoForm(false);
        setNewVideoTitle("");
      } else {
        setNewChapterFiles((old) => [...old, ...prepared]);
        setNewFileTitle("");
      }
    } catch (error) {
      console.error(error);
      setMediaError(t("mediaSaveError"));
    }
  };

  const ensureServerCourseId = async (currentCourseId) => {
    if (isServerId(currentCourseId)) return currentCourseId;
    if (!isApiConfigured || !getAuthToken()) return currentCourseId;

    const createRes = await apiRequest("/courses", {
      method: "POST",
      body: JSON.stringify({
        title: (course?.title || course?.name || "مادة جديدة").trim(),
        description: (course?.description || "").trim(),
        ...(course?.image_url || course?.image
          ? { image_url: (course.image_url || course.image).trim() }
          : {}),
      }),
    });
    const unwrapped = unwrapData(createRes);
    const createdCourse = unwrapped?.course || unwrapped;
    return createdCourse?.id ? String(createdCourse.id) : currentCourseId;
  };

  const saveNewChapter = async () => {
    let activeCourseId = resolveCourseId();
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

    const pendingVideos = newChapterVideos.slice(0, 1);

    setMediaError("");
    const normalizedQuiz = normalizeAiQuiz(newChapterAiQuiz);
    const localChapterId = `chapter_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    let createdChapterId = localChapterId;
    let createdChapterData = null;

    if (isApiConfigured && getAuthToken()) {
      try {
        activeCourseId = await ensureServerCourseId(activeCourseId);
        if (isServerId(activeCourseId)) {
          const res = await apiRequest(
            `/courses/${encodeURIComponent(activeCourseId)}/chapters`,
            {
              method: "POST",
              body: JSON.stringify({
                title: newChapterName.trim(),
                description: newChapterDescription.trim(),
                sort_order: (course.chapters || []).length + 1,
              }),
            },
          );
          const unwrapped = unwrapData(res);
          createdChapterData = unwrapped?.chapter || unwrapped;
          if (createdChapterData?.id) {
            createdChapterId = String(createdChapterData.id);
          }
        }
      } catch (err) {
        console.error("Create chapter API error:", err);
        setMediaError(err.message || "فشل إنشاء الشابتر في السيرفر.");
        return;
      }
    }

    const syncedVideos = [];
    for (let i = 0; i < pendingVideos.length; i++) {
      const vid = pendingVideos[i];
      if (isServerId(createdChapterId) && isApiConfigured && getAuthToken()) {
        try {
          let uploadedVid;
          if (vid.rawFile) {
            uploadedVid = await uploadVideoFileToChapter(
              createdChapterId,
              vid.rawFile,
              vid.title,
              1,
            );
          } else if (vid.url) {
            uploadedVid = await uploadVideoToChapter(createdChapterId, vid, 1);
          }

          if (uploadedVid) {
            syncedVideos.push({
              ...uploadedVid,
              title: vid.title || uploadedVid.title,
            });
            continue;
          }
        } catch (err) {
          console.error("Video upload failed:", err);
          setMediaError(err.message || "فشل رفع الفيديو.");
        }
      }
      syncedVideos.push(vid);
    }

    const syncedFiles = [];
    for (const item of newChapterFiles) {
      let uploadedSuccessfully = false;
      if (isServerId(createdChapterId) && isApiConfigured && getAuthToken()) {
        try {
          let fileObj = item?.rawFile || null;
          if (!fileObj && item?.storageKey) {
            const stored = await getMedia(item.storageKey);
            if (stored?.blob) {
              fileObj = new File([stored.blob], item.name || item.title || "file.pdf", {
                type: stored.blob.type || "application/pdf",
              });
            }
          }
          if (fileObj) {
            const uploadedFile = await uploadFileToChapter(
              createdChapterId,
              fileObj,
              item.title || item.name || fileObj.name,
            );
            if (uploadedFile) {
              syncedFiles.push({
                ...uploadedFile,
                title: item.title || uploadedFile.title,
              });
              uploadedSuccessfully = true;
            }
          }
        } catch (err) {
          console.error("File upload failed:", err);
          setMediaError(err.message || "فشل رفع الملف إلى السيرفر.");
        }
      }
      if (!uploadedSuccessfully) {
        syncedFiles.push(item);
      }
    }

    let savedQuiz = normalizedQuiz;
    if (normalizedQuiz && isServerId(createdChapterId) && isApiConfigured && getAuthToken()) {
      try {
        savedQuiz = await saveQuizToChapter(
          createdChapterId,
          {
            ...newChapterAiQuiz,
            title: `${newChapterName.trim()} - Quiz`,
          },
          newChapterName.trim(),
        );
      } catch (err) {
        console.error("Quiz creation failed:", err);
        setMediaError(err.message || "فشل حفظ الكويز.");
      }
    }

    const newChapter = normalizeChapter(
      {
        ...(createdChapterData || {}),
        id: createdChapterId,
        courseId: activeCourseId,
        name: newChapterName.trim(),
        title: newChapterName.trim(),
        description: newChapterDescription.trim(),
        createdAt: createdChapterData?.created_at || new Date().toISOString(),
        videos: syncedVideos,
        files: syncedFiles,
        quiz: savedQuiz,
        aiQuiz: savedQuiz,
      },
      activeCourseId,
    );

    const updatedCourse = {
      ...course,
      id: activeCourseId,
      chapters: [...(course.chapters || []), newChapter],
    };

    const allCourses = getCourses();
    const existsIndex = allCourses.findIndex(
      (item) => String(item.id) === String(activeCourseId),
    );
    const nextAllCourses =
      existsIndex >= 0
        ? allCourses.map((item, idx) => (idx === existsIndex ? updatedCourse : item))
        : [...allCourses, updatedCourse];

    localStorage.setItem("teacher_courses", JSON.stringify(nextAllCourses));
    setCourse(updatedCourse);
    setNewVideoDraft({ url: "" });
    setAddChapterOpen(false);
    if (String(activeCourseId) !== String(id)) {
      navigate(`/courses/${encodeURIComponent(activeCourseId)}`, { replace: true });
    }
    window.alert(t("chapterAddedSuccess"));
  };

  const addAssetsToChapter = async (chapterId, kind, files, meta = {}) => {
    const activeCourseId = resolveCourseId();
    if (!activeCourseId || !chapterId) {
      setMediaError("معرف المادة أو الفصل غير متوفر.");
      return;
    }

    const targetChapter = (course.chapters || []).find((c) => c.id === chapterId);
    if (kind === "videos" && (targetChapter?.videos || []).length >= 1) {
      setMediaError("يمكن إضافة فيديو واحد فقط لهذا الفصل.");
      return;
    }

    setMediaError("");
    const filesToProcess = kind === "videos" ? [files[0]] : files;

    try {
      if (kind === "files" && isServerId(chapterId) && isApiConfigured && getAuthToken()) {
        const uploadedItems = [];
        for (const file of filesToProcess) {
          const itemTitle = meta.title?.trim() || file.name;
          const uploaded = await uploadFileToChapter(chapterId, file, itemTitle);
          if (uploaded) {
            uploadedItems.push({
              ...uploaded,
              title: itemTitle,
            });
          }
        }
        const updatedCourse = {
          ...course,
          chapters: (course.chapters || []).map((chapter) =>
            chapter.id === chapterId
              ? { ...chapter, files: [...(chapter.files || []), ...uploadedItems] }
              : chapter,
          ),
        };
        persistCourseWithoutSync(updatedCourse);
        return;
      }

      if (kind === "videos" && isServerId(chapterId) && isApiConfigured && getAuthToken()) {
        const file = filesToProcess[0];
        const videoTitle = meta.title?.trim() || file.name;
        const uploaded = await uploadVideoFileToChapter(
          chapterId,
          file,
          videoTitle,
          1,
        );
        const finalVideo = uploaded
          ? {
              ...uploaded,
              title: videoTitle,
            }
          : null;
        if (finalVideo) {
          const updatedCourse = {
            ...course,
            chapters: (course.chapters || []).map((chapter) =>
              chapter.id === chapterId
                ? { ...chapter, videos: [finalVideo] }
                : chapter,
            ),
          };
          persistCourseWithoutSync(updatedCourse);
        }
        return;
      }

      const prepared = filesToProcess.map((file, idx) => {
        const itemId = `local_media_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
        const itemTitle = meta.title?.trim() || file.name;
        return {
          id: itemId,
          title: itemTitle,
          name: file.name,
          url: URL.createObjectURL(file),
          rawFile: file,
        };
      });

      updateCourse((current) => ({
        ...current,
        chapters: (current.chapters || []).map((chapter) =>
          chapter.id === chapterId
            ? {
                ...chapter,
                [kind]:
                  kind === "videos"
                    ? prepared.slice(0, 1)
                    : [...(chapter[kind] || []), ...prepared],
              }
            : chapter,
        ),
      }));
    } catch (error) {
      console.error(error);
      setMediaError(error.message || t("mediaSaveError"));
    }
  };

  const removeChapterAsset = async (chapterId, kind, item) => {
    const activeCourseId = resolveCourseId();
    if (!activeCourseId || !chapterId) return;
    setMediaError("");

    try {
      if (
        typeof item !== "string" &&
        isServerId(item?.id) &&
        isApiConfigured &&
        getAuthToken()
      ) {
        if (kind === "videos") {
          await deleteVideoFromServer(item.id);
        } else if (kind === "files") {
          await deleteFileFromServer(item.id);
        }
      }

      if (typeof item !== "string" && item?.storageKey) {
        await deleteMedia(item.storageKey);
      }

      const updatedCourse = {
        ...course,
        chapters: (course.chapters || []).map((chapter) =>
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
      };
      persistCourseWithoutSync(updatedCourse);
    } catch (error) {
      console.error(error);
      setMediaError(error.message || t("mediaDeleteError"));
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
                            setEditVideoDraft({ url: "" });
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
                        onAdd={(files, meta) =>
                          addAssetsToChapter(activeChapter.id, "videos", files, meta)
                        }
                        onAddVideo={addVideoUrlToEditingChapter}
                        videoDraft={editVideoDraft}
                        onVideoDraftChange={setEditVideoDraft}
                        onUpdateItem={(item, patch) =>
                          updateChapterAssetMeta(activeChapter.id, "videos", item, patch)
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
                        accept=".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                        uploadLabel={t("addFiles")}
                        uploadingLabel={t("uploading")}
                        deleteLabel={t("deleteFile")}
                        onAdd={(files, meta) =>
                          addAssetsToChapter(activeChapter.id, "files", files, meta)
                        }
                        onUpdateItem={(item, patch) =>
                          updateChapterAssetMeta(activeChapter.id, "files", item, patch)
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
          accept=".pdf,.ppt,.pptx"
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
              <div className="panel-header" style={{ marginBottom: "8px" }}>
                <span className="form-label">{t("videos")}</span>
                {newChapterVideos.length === 0 && (
                  <button
                    type="button"
                    className="btn btn--soft btn--sm"
                    onClick={() => setShowNewVideoForm((prev) => !prev)}
                  >
                    + {t("addVideo")}
                  </button>
                )}
              </div>

              {newChapterVideos.length === 0 && showNewVideoForm && (
                <div style={{ display: "grid", gap: "8px", marginBottom: "10px" }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="عنوان الفيديو"
                    value={newVideoTitle}
                    onChange={(event) => setNewVideoTitle(event.target.value)}
                  />
                  <input
                    type="file"
                    accept="video/*"
                    className="form-input"
                    onChange={(event) =>
                      uploadNewChapterAssets(event, "videos", newVideoTitle)
                    }
                  />
                </div>
              )}

              {newChapterVideos.map((item) => (
                <div className="chapter-asset" key={item.id}>
                  <div className="chapter-asset-main" style={{ flex: 1 }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="عنوان الفيديو"
                      value={item.title || item.name || ""}
                      onChange={(e) =>
                        setNewChapterVideos((old) =>
                          old.map((entry) =>
                            entry.id === item.id
                              ? { ...entry, title: e.target.value }
                              : entry,
                          ),
                        )
                      }
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={async () => {
                      if (item.storageKey) await deleteMedia(item.storageKey);
                      setNewChapterVideos([]);
                      setShowNewVideoForm(false);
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
                type="text"
                className="form-input"
                placeholder="أدخل عنوان الملف (مطلوب)"
                value={newFileTitle}
                onChange={(event) => setNewFileTitle(event.target.value)}
              />
              <input
                type="file"
                accept=".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                className="form-input"
                style={{ marginTop: "10px" }}
                onChange={(event) =>
                  uploadNewChapterAssets(event, "files", newFileTitle)
                }
              />
              {newChapterFiles.map((item) => (
                <div className="chapter-asset" key={item.id}>
                  <div className="chapter-asset-main" style={{ flex: 1 }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="عنوان الملف"
                      value={item.title || item.name || ""}
                      onChange={(e) =>
                        setNewChapterFiles((old) =>
                          old.map((entry) =>
                            entry.id === item.id
                              ? { ...entry, title: e.target.value, name: e.target.value }
                              : entry,
                          ),
                        )
                      }
                    />
                    {newChapterFileUrls[item.id] && (
                      <a
                        href={newChapterFileUrls[item.id]}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: "inline-block", marginTop: "4px", fontSize: "0.85em" }}
                      >
                        {item.name}
                      </a>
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