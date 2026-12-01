import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import usePageTitle from "../hooks/usePageTitle";
import { getCourses, loadCourses } from "../utils/storage";
import { IconCourses, IconSearch } from "../components/Icons";
import { formatDate, getAssignedDate } from "../utils/format";

export default function Dashboard() {
  const { t, lang } = useLanguage();
  const assignedLabel = (course) => formatDate(getAssignedDate(course), lang);
  usePageTitle(t("dashboard"));

  const [courses, setCourses] = useState(getCourses);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [syncError, setSyncError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onSyncError = (event) =>
      setSyncError(event.detail || "Could not sync changes with the server.");
    window.addEventListener("teacher:sync-error", onSyncError);
    return () => window.removeEventListener("teacher:sync-error", onSyncError);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    loadCourses()
      .then((items) => {
        if (active && Array.isArray(items)) {
          setCourses(items);
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(error?.message || "Failed to load courses.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? courses.filter((c) => (c?.name || "").toLowerCase().includes(q))
      : courses;
  }, [courses, query]);

  const stats = [
    { label: t("totalCourses"), value: courses.length, Icon: IconCourses },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{t("dashboard")}</h1>
      </div>

      <div className="dashboard-top">
        {stats.map(({ label, value, Icon }) => {
          void Icon;
          return (
            <div key={label} className="stat-card">
              <div className="stat-icon">
                <Icon size={22} />
              </div>
              <div>
                <div className="stat-label">{label}</div>
                <div className="stat-value">{value}</div>
              </div>
            </div>
          );
        })}

        <div className="dashboard-actions">
          <div className="search-wrapper">
            <span className="search-icon">
              <IconSearch size={18} />
            </span>
            <input
              type="search"
              className="search-input"
              placeholder={t("searchPlaceholder")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="section-bar">
        <h2 className="section-title">{t("coursesAssigned")}</h2>
      </div>

      {loadError && (
        <p className="error-text" role="alert">
          {loadError}
        </p>
      )}
      {syncError && (
        <p className="error-text" role="alert">
          {syncError}
        </p>
      )}

      {loading && courses.length === 0 ? (
        <div className="panel empty-panel">
          <p className="empty-text">Loading courses...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel empty-panel">
          <p className="empty-text">
            {query ? `${t("noSearchResults")} "${query}"` : t("noCourses")}
          </p>
        </div>
      ) : (
        <div className="cards-grid">
          {filtered.map((c) => (
            <article key={c.id} className="course-card">
              {c.image && (
                <div className="course-card-image-wrapper">
                  <img
                    src={c.image}
                    alt={c.name}
                    className="course-card-image"
                    loading="lazy"
                  />
                </div>
              )}
              <div className="course-card-body">
                <h3 className="course-card-name">{c.name}</h3>
                {c.description && (
                  <p className="course-card-desc">{c.description}</p>
                )}
                {assignedLabel(c) && (
                  <p className="course-card-date">
                    {t("assignedOn")}: {assignedLabel(c)}
                  </p>
                )}
                <Link
                  to={`/courses/${c.id}`}
                  className="btn btn--soft btn--block"
                >
                  {t("view")}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}