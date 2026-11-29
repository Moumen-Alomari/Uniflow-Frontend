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

export async function loadCourses() {
  if (!isApiConfigured || !getAuthToken()) return getCourses();
  const payload = unwrapData(await apiRequest("/teacher/courses"));
  const courses = Array.isArray(payload) ? payload : payload?.courses;
  if (!Array.isArray(courses)) throw new Error("The courses endpoint returned an invalid response.");
  saveLocalCourses(courses);
  return courses;
}

export function saveCourses(courses) {
  const previous = getCourses();
  const next = Array.isArray(courses) ? courses : [];
  saveLocalCourses(next);

  // Keep the local cache responsive while syncing changed records through Laravel REST endpoints.
  if (isApiConfigured && getAuthToken()) {
    void syncCourseChanges(previous, next).catch((error) => {
      console.error("Laravel course sync failed. Local changes are still saved:", error);
      window.dispatchEvent(new CustomEvent("teacher:sync-error", { detail: error.message }));
    });
  }
}

async function syncCourseChanges(previous, next) {
  const previousById = new Map(previous.map((course) => [String(course.id), course]));
  const nextById = new Map(next.map((course) => [String(course.id), course]));
  const jobs = [];
  for (const [id, course] of nextById) {
    const old = previousById.get(id);
    if (!old) {
      jobs.push((async () => {
        const createdPayload = unwrapData(await apiRequest("/teacher/courses", {
          method: "POST",
          body: JSON.stringify(course),
        }));
        const created = createdPayload?.course || createdPayload;
        if (created?.id && String(created.id) !== id) {
          const cached = getCourses().map((item) =>
            String(item.id) === id ? { ...item, id: created.id } : item,
          );
          saveLocalCourses(cached);
        }
      })());
    } else if (JSON.stringify(old) !== JSON.stringify(course)) {
      jobs.push(apiRequest(`/teacher/courses/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(course),
      }));
    }
  }
  for (const id of previousById.keys()) {
    if (!nextById.has(id)) {
      jobs.push(apiRequest(`/teacher/courses/${encodeURIComponent(id)}`, { method: "DELETE" }));
    }
  }
  await Promise.all(jobs);
}
