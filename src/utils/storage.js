import { initialCourses } from "../data/courses";
import { apiRequest, getAuthToken, isApiConfigured, unwrapData } from "../services/api";

const KEY = "teacher_courses";

export function getCourses() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) {
      saveLocalCourses(initialCourses);
      return initialCourses;
    }
    const saved = JSON.parse(raw);
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveLocalCourses(courses) {
  localStorage.setItem(KEY, JSON.stringify(Array.isArray(courses) ? courses : []));
}

export function isServerId(val) {
  if (val === undefined || val === null) return false;
  const str = String(val).trim();
  if (!str) return false;
  return (
    !str.startsWith("c_") &&
    !str.startsWith("chapter_") &&
    !str.startsWith("video_") &&
    !str.startsWith("file_") &&
    !str.startsWith("quiz_") &&
    !str.startsWith("media_")
  );
}

export function normalizeVideoItem(video) {
  if (!video || typeof video !== "object") return null;
  const title = video.title || video.name || video.url || "فيديو";

  let resolvedUrl = video.url || video.video_url || video.link || "";

  if (!resolvedUrl && video.path) {
    const cleanPath = video.path.replace(/^\/+/, "");
    resolvedUrl = `/storage/${cleanPath}`;
  }

  return {
    ...video,
    id: video.id,
    title,
    name: title,
    url: resolvedUrl,
    sort_order: video.sort_order ?? video.sortOrder ?? 0,
  };
}

export function normalizeFileItem(file) {
  if (!file || typeof file !== "object") return null;
  const title = file.title || file.name || "ملف";

  let resolvedUrl = file.url || file.file_url || file.download_url || file.link || "";

  if (!resolvedUrl && file.path) {
    const cleanPath = file.path.replace(/^\/+/, "");
    resolvedUrl = `/storage/${cleanPath}`;
  }

  return {
    ...file,
    id: file.id,
    title,
    name: title,
    type: file.type || "pdf",
    path: file.path || "",
    url: resolvedUrl,
  };
}

export function normalizeQuizItem(quiz) {
  if (!quiz || typeof quiz !== "object") return null;
  const questionsCount = quiz.questions_count ?? quiz.questionsCount ?? "";
  const durationMinutes = quiz.duration_minutes ?? quiz.durationMinutes ?? "";
  const fullMark = quiz.full_mark ?? quiz.totalMark ?? quiz.total_mark ?? "";
  return {
    ...quiz,
    id: quiz.id,
    title: quiz.title || "",
    questionsCount,
    durationMinutes,
    totalMark: fullMark,
    questions_count: questionsCount,
    duration_minutes: durationMinutes,
    full_mark: fullMark,
  };
}

export function normalizeChapter(chapter, courseId = "") {
  if (!chapter || typeof chapter !== "object") return null;

  const videos = Array.isArray(chapter.videos)
    ? chapter.videos.map(normalizeVideoItem).filter(Boolean)
    : [];
  const files = Array.isArray(chapter.files)
    ? chapter.files.map(normalizeFileItem).filter(Boolean)
    : [];
  const rawQuiz = chapter.quiz ?? chapter.aiQuiz ?? null;
  const normalizedQuiz = rawQuiz ? normalizeQuizItem(rawQuiz) : null;

  const resolvedCreatedAt =
    chapter.createdAt ||
    chapter.created_at ||
    new Date().toISOString();

  return {
    ...chapter,
    id: chapter.id,
    courseId: chapter.course_id ?? chapter.courseId ?? courseId,
    name: chapter.title || chapter.name || "",
    title: chapter.title || chapter.name || "",
    description: chapter.description || "",
    sortOrder: chapter.sort_order ?? chapter.sortOrder ?? 0,
    createdAt: resolvedCreatedAt,
    videos,
    files,
    quiz: normalizedQuiz,
    aiQuiz: normalizedQuiz,
  };
}

function normalizeCourse(course) {
  const courseId = course.id;
  const rawChapters = Array.isArray(course.chapters)
    ? course.chapters
    : Array.isArray(course.data?.chapters)
      ? course.data.chapters
      : [];

  return {
    ...course,
    id: courseId,
    name: course.title || course.name || "",
    description: course.description || "",
    image: course.image_url || course.image || "",
    teacherName: course.teacher?.name || course.teacherName || "",
    specializationName: course.specialization?.name || course.specializationName || "",
    chapters: rawChapters.map((ch) => normalizeChapter(ch, courseId)).filter(Boolean),
  };
}

function buildCoursePayload(course, { isCreate = false } = {}) {
  const rawImage = (course.image_url || course.image || "").trim();
  const payload = {
    description: (course.description || "").trim(),
  };

  if (isCreate) {
    payload.title = (course.title || course.name || "").trim();
  }

  if (rawImage) {
    payload.image_url = rawImage;
  }

  return payload;
}

function buildChapterPayload(chapter, index = 0) {
  return {
    title: (chapter.title || chapter.name || "").trim(),
    description: (chapter.description || "").trim(),
    sort_order: chapter.sort_order ?? chapter.sortOrder ?? index + 1,
  };
}

export function buildQuizPayload(quiz, chapterTitle = "") {
  return {
    title: (quiz?.title || `${chapterTitle || "المحاضرة"} - Quiz`).trim(),
    duration_minutes: Number(quiz?.durationMinutes ?? quiz?.duration_minutes ?? 1),
    full_mark: Number(quiz?.totalMark ?? quiz?.full_mark ?? 1),
    questions_count: Number(quiz?.questionsCount ?? quiz?.questions_count ?? 1),
  };
}

export function detectChapterFileType(fileName = "") {
  const ext = String(fileName).split(".").pop()?.toLowerCase() || "";
  if (ext === "ppt" || ext === "pptx") return "powerpoint";
  return "pdf";
}

export async function uploadVideoToChapter(chapterId, video, sortOrder = 0) {
  const cleanChapterId = String(chapterId ?? "").trim();
  const res = await apiRequest(`/chapters/${encodeURIComponent(cleanChapterId)}/videos`, {
    method: "POST",
    body: JSON.stringify({
      title: (video.title || video.name || video.url || "فيديو").trim(),
      url: String(video.url || "").trim(),
      sort_order: Number(video.sort_order ?? video.sortOrder ?? sortOrder),
    }),
  });
  const unwrapped = unwrapData(res);
  return normalizeVideoItem(unwrapped?.video || unwrapped);
}

export async function uploadVideoFileToChapter(chapterId, file, title = "", sortOrder = 0) {
  const cleanChapterId = String(chapterId ?? "").trim();
  const rawName = String(title || file?.name || "فيديو").trim();
  const cleanTitle = rawName.replace(/\.[^/.]+$/, "") || rawName;

  const formData = new FormData();
  formData.append("title", cleanTitle);
  formData.append("sort_order", String(sortOrder));
  formData.append("file", file);

  const res = await apiRequest(`/chapters/${encodeURIComponent(cleanChapterId)}/videos`, {
    method: "POST",
    body: formData,
  });
  const unwrapped = unwrapData(res);
  return normalizeVideoItem(unwrapped?.video || unwrapped);
}

export async function updateVideoOnServer(videoId, { title = "", sortOrder = 1 } = {}) {
  const cleanVideoId = String(videoId ?? "").trim();
  const cleanTitle = String(title ?? "").trim();

  const res = await apiRequest(`/videos/${encodeURIComponent(cleanVideoId)}`, {
    method: "PUT",
    body: JSON.stringify({
      title: cleanTitle,
      sort_order: Number(sortOrder),
    }),
  });

  const unwrapped = unwrapData(res);
  return normalizeVideoItem(
    unwrapped?.video || unwrapped || { id: cleanVideoId, title: cleanTitle },
  );
}

export async function deleteVideoFromServer(videoId) {
  await apiRequest(`/videos/${encodeURIComponent(String(videoId).trim())}`, {
    method: "DELETE",
  });
}

export async function uploadFileToChapter(chapterId, file, title = "") {
  const cleanChapterId = String(chapterId ?? "").trim();
  const rawName = String(title || file?.name || "ملف").trim();
  const cleanTitle = rawName.replace(/\.[^/.]+$/, "") || rawName;
  const fileType = detectChapterFileType(file?.name || rawName);

  const formData = new FormData();
  formData.append("title", cleanTitle);
  formData.append("type", fileType);
  formData.append("file", file);

  const res = await apiRequest(`/chapters/${encodeURIComponent(cleanChapterId)}/files`, {
    method: "POST",
    body: formData,
  });
  const unwrapped = unwrapData(res);
  return normalizeFileItem(unwrapped?.file || unwrapped);
}

export async function updateFileOnServer(fileId, { title = "", type } = {}) {
  const cleanFileId = String(fileId ?? "").trim();
  const cleanTitle = String(title ?? "").trim();

  const body = {
    title: cleanTitle,
    ...(type ? { type } : {}),
  };

  const res = await apiRequest(`/chapter-files/${encodeURIComponent(cleanFileId)}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });

  const unwrapped = unwrapData(res);
  return normalizeFileItem(
    unwrapped?.file || unwrapped || { id: cleanFileId, title: cleanTitle, ...(type ? { type } : {}) },
  );
}

export async function deleteFileFromServer(fileId) {
  await apiRequest(`/chapter-files/${encodeURIComponent(String(fileId).trim())}`, {
    method: "DELETE",
  });
}

export async function saveQuizToChapter(chapterId, quizDraft, chapterTitle = "", existingQuizId = null) {
  const cleanChapterId = String(chapterId ?? "").trim();
  const payload = buildQuizPayload(quizDraft, chapterTitle);

  if (existingQuizId && isServerId(existingQuizId)) {
    const res = await apiRequest(`/quizzes/${encodeURIComponent(String(existingQuizId).trim())}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    const unwrapped = unwrapData(res);
    return normalizeQuizItem(unwrapped?.quiz || unwrapped);
  }

  const res = await apiRequest(`/chapters/${encodeURIComponent(cleanChapterId)}/quiz`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const unwrapped = unwrapData(res);
  return normalizeQuizItem(unwrapped?.quiz || unwrapped);
}

function extractChaptersList(rawResponse, courseId) {
  const unwrapped = unwrapData(rawResponse);
  const list = Array.isArray(unwrapped)
    ? unwrapped
    : Array.isArray(unwrapped?.chapters)
      ? unwrapped.chapters
      : Array.isArray(unwrapped?.data)
        ? unwrapped.data
        : unwrapped?.chapter && typeof unwrapped.chapter === "object"
          ? [unwrapped.chapter]
          : [];

  return list.map((ch) => normalizeChapter(ch, courseId)).filter(Boolean);
}

export async function loadCourseChapters(courseId) {
  const cleanCourseId = String(courseId ?? "").trim();
  if (!cleanCourseId || !isApiConfigured || !getAuthToken()) return [];

  const cachedCourse = getCourses().find((c) => String(c.id) === cleanCourseId);
  const cachedById = new Map(
    (cachedCourse?.chapters || []).map((ch) => [String(ch.id), ch]),
  );

  const raw = await apiRequest(`/courses/${encodeURIComponent(cleanCourseId)}/chapters`);
  return extractChaptersList(raw, cleanCourseId).map((ch) => {
    const localCh = cachedById.get(String(ch.id));
    return localCh?.createdAt ? { ...ch, createdAt: localCh.createdAt } : ch;
  });
}

export async function loadCourses() {
  if (!isApiConfigured || !getAuthToken()) return getCourses();

  const payload = unwrapData(await apiRequest("/courses"));

  let courses = [];
  if (Array.isArray(payload)) {
    courses = payload;
  } else if (Array.isArray(payload?.courses)) {
    courses = payload.courses;
  } else if (Array.isArray(payload?.data)) {
    courses = payload.data;
  } else if (payload?.course && typeof payload.course === "object") {
    courses = [payload.course];
  } else if (payload && typeof payload === "object" && payload.id) {
    courses = [payload];
  } else {
    throw new Error("The courses endpoint returned an invalid response.");
  }

  const userStr = localStorage.getItem("teacher_user") || sessionStorage.getItem("teacher_user");
  if (userStr) {
    try {
      const user = JSON.parse(userStr);
      const currentUserId = user?.id ?? user?.teacher?.id;
      const currentUserEmail = user?.email?.toLowerCase() || "";

      courses = courses.filter((course) => {
        const courseTeacherId = course?.teacher?.id ?? course?.teacher_id;
        const courseTeacherEmail = course?.teacher?.email?.toLowerCase() || "";

        if (courseTeacherId === undefined && !courseTeacherEmail) {
          return true;
        }

        const sameId =
          currentUserId !== undefined &&
          currentUserId !== null &&
          courseTeacherId !== undefined &&
          String(courseTeacherId) === String(currentUserId);

        const sameEmail =
          Boolean(currentUserEmail) &&
          Boolean(courseTeacherEmail) &&
          courseTeacherEmail === currentUserEmail;

        return sameId || sameEmail;
      });
    } catch {
      // تجاهل خطأ قراءة بيانات المستخدم
    }
  }

  const previousCourses = getCourses();
  const previousById = new Map(previousCourses.map((c) => [String(c.id), c]));

  const normalized = await Promise.all(
    courses.map(async (rawCourse) => {
      const baseNormalized = normalizeCourse(rawCourse);
      const oldCourse = previousById.get(String(baseNormalized.id));
      const oldChaptersById = new Map(
        (oldCourse?.chapters || []).map((ch) => [String(ch.id), ch]),
      );

      let chapters = baseNormalized.chapters.map((ch) => {
        const localCh = oldChaptersById.get(String(ch.id));
        return localCh?.createdAt ? { ...ch, createdAt: localCh.createdAt } : ch;
      });

      if (!chapters.length && baseNormalized.id) {
        try {
          const fetchedChapters = await loadCourseChapters(baseNormalized.id);
          if (fetchedChapters.length) {
            chapters = fetchedChapters;
          }
        } catch {
          if (oldCourse?.chapters?.length) {
            chapters = oldCourse.chapters;
          }
        }
      }

      return { ...baseNormalized, chapters };
    }),
  );

  saveLocalCourses(normalized);
  return normalized;
}

export function saveCourses(courses) {
  const previous = getCourses();
  const next = Array.isArray(courses) ? courses : [];
  saveLocalCourses(next);

  if (isApiConfigured && getAuthToken()) {
    void syncCourseChanges(previous, next).catch((error) => {
      console.error("Laravel course/chapter sync failed. Local changes are still saved:", error);
      window.dispatchEvent(new CustomEvent("teacher:sync-error", { detail: error.message }));
    });
  }
}

async function syncChaptersForCourse(courseId, oldChapters = [], newChapters = []) {
  const cleanCourseId = String(courseId ?? "").trim();
  if (!cleanCourseId || !isServerId(cleanCourseId)) return;

  const oldById = new Map(oldChapters.map((ch) => [String(ch.id), ch]));
  const newById = new Map(newChapters.map((ch) => [String(ch.id), ch]));
  const jobs = [];

  for (const [index, [chId, chapter]] of Array.from(newById.entries()).entries()) {
    const oldCh = oldById.get(chId);

    if (!oldCh || !isServerId(chId)) {
      jobs.push(
        (async () => {
          const createdRaw = await apiRequest(
            `/courses/${encodeURIComponent(cleanCourseId)}/chapters`,
            {
              method: "POST",
              body: JSON.stringify(buildChapterPayload(chapter, index)),
            },
          );
          const unwrapped = unwrapData(createdRaw);
          const created = normalizeChapter(
            unwrapped?.chapter || unwrapped,
            cleanCourseId,
          );

          if (created?.id) {
            const cached = getCourses().map((item) => {
              if (String(item.id) !== cleanCourseId) return item;
              const updatedChapters = (item.chapters || []).map((c) =>
                String(c.id) === chId
                  ? { ...created, ...c, id: created.id, createdAt: c.createdAt || created.createdAt }
                  : c,
              );
              return { ...item, chapters: updatedChapters };
            });
            saveLocalCourses(cached);
          }
        })(),
      );
    } else if (JSON.stringify(oldCh) !== JSON.stringify(chapter)) {
      jobs.push(
        apiRequest(`/chapters/${encodeURIComponent(chId)}`, {
          method: "PUT",
          body: JSON.stringify(buildChapterPayload(chapter, index)),
        }),
      );
    }
  }

  for (const oldChId of oldById.keys()) {
    if (!newById.has(oldChId) && isServerId(oldChId)) {
      jobs.push(
        apiRequest(`/chapters/${encodeURIComponent(oldChId)}`, {
          method: "DELETE",
        }),
      );
    }
  }

  await Promise.all(jobs);
}

async function syncCourseChanges(previous, next) {
  const previousById = new Map(previous.map((course) => [String(course.id), course]));
  const nextById = new Map(next.map((course) => [String(course.id), course]));
  const jobs = [];

  for (const [id, course] of nextById) {
    const cleanId = String(id ?? "").trim();
    if (!cleanId) continue;

    const old = previousById.get(cleanId);

    if (!old) {
      jobs.push(
        (async () => {
          const createdPayload = unwrapData(
            await apiRequest("/courses", {
              method: "POST",
              body: JSON.stringify(buildCoursePayload(course, { isCreate: true })),
            }),
          );
          const created = createdPayload?.course || createdPayload;
          const resolvedServerId = created?.id || cleanId;

          if (created?.id && String(created.id) !== cleanId) {
            const cached = getCourses().map((item) =>
              String(item.id) === cleanId
                ? normalizeCourse({ ...item, ...created })
                : item,
            );
            saveLocalCourses(cached);
          }

          if (course.chapters?.length && isServerId(resolvedServerId)) {
            await syncChaptersForCourse(resolvedServerId, [], course.chapters);
          }
        })(),
      );
    } else {
      const oldWithoutChapters = { ...old, chapters: undefined };
      const newWithoutChapters = { ...course, chapters: undefined };

      if (
        isServerId(cleanId) &&
        JSON.stringify(oldWithoutChapters) !== JSON.stringify(newWithoutChapters)
      ) {
        jobs.push(
          apiRequest(`/courses/${encodeURIComponent(cleanId)}`, {
            method: "PUT",
            body: JSON.stringify(buildCoursePayload(course, { isCreate: false })),
          }),
        );
      }

      if (
        isServerId(cleanId) &&
        JSON.stringify(old.chapters || []) !== JSON.stringify(course.chapters || [])
      ) {
        jobs.push(
          syncChaptersForCourse(cleanId, old.chapters || [], course.chapters || []),
        );
      }
    }
  }

  for (const id of previousById.keys()) {
    const cleanId = String(id ?? "").trim();
    if (!cleanId || !isServerId(cleanId)) continue;
    if (!nextById.has(cleanId)) {
      jobs.push(
        apiRequest(`/courses/${encodeURIComponent(cleanId)}`, {
          method: "DELETE",
        }),
      );
    }
  }

  await Promise.all(jobs);
}