// Date helpers shared by the dashboard and the course pages.

// Formats an ISO date string for the current UI language (Latin digits in both languages).
export function formatDate(value, language = "en") {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const locale = language === "ar" ? "ar-u-nu-latn" : "en-GB";
  return date.toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// The assignment date of a course. New courses store `assignedAt`;
// the other names are accepted in case the Laravel API returns them.
export function getAssignedDate(course) {
  return (
    course?.assignedAt ||
    course?.assigned_at ||
    course?.createdAt ||
    course?.created_at ||
    ""
  );
}
