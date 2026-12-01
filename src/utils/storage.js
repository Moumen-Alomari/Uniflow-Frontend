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

export function normalizeChapter(chapter, courseId = "") {
  if (!chapter || typeof chapter !== "object") return null;

  return {
    ...chapter,
    id: chapter.id,
    courseId: chapter.course_id ?? chapter.courseId ?? courseId,
    name: chapter.title || chapter.name || "",
    title: chapter.title || chapter.name || "",
    description: chapter.description || "",
    sortOrder: chapter.sort_order ?? chapter.sortOrder ?? 0,
    createdAt: chapter.created_at || chapter.createdAt || "",
    videos: Array.isArray(chapter.videos) ? chapter.videos : [],
    files: Array.isArray(chapter.files) ? chapter.files : [],
    aiQuiz: chapter.aiQuiz ?? chapter.quiz ?? null,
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
  const payload = {
    title: (chapter.title || chapter.name || "").trim(),
    description: (chapter.description || "").trim(),
    sort_order: chapter.sort_order ?? chapter.sortOrder ?? index + 1,
  };

  if (chapter.aiQuiz !== undefined) {
    payload.quiz = chapter.aiQuiz;
  }

  return payload;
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

  const raw = await apiRequest(`/courses/${encodeURIComponent(cleanCourseId)}/chapters`);
  return extractChaptersList(raw, cleanCourseId);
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
      let chapters = baseNormalized.chapters;

      if (!chapters.length && baseNormalized.id) {
        try {
          const fetchedChapters = await loadCourseChapters(baseNormalized.id);
          if (fetchedChapters.length) {
            chapters = fetchedChapters;
          }
        } catch {
          const oldCourse = previousById.get(String(baseNormalized.id));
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

function isServerId(val) {
  if (val === undefined || val === null) return false;
  const str = String(val).trim();
  if (!str) return false;
  return !str.startsWith("c_") && !str.startsWith("chapter_");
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
                String(c.id) === chId ? { ...c, ...created } : c,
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