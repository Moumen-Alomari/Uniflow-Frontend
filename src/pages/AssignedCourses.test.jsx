import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Dashboard from "./Dashboard";
import { getCourses, loadCourses } from "../utils/storage";

vi.mock("../utils/storage", () => ({
  getCourses: vi.fn(() => []),
  loadCourses: vi.fn(async () => []),
}));

vi.mock("../context/LanguageContext", () => ({
  useLanguage: () => ({
    t: (key) => key,
    lang: "en",
  }),
}));

vi.mock("../hooks/usePageTitle", () => ({
  default: vi.fn(),
}));

vi.mock("../utils/format", () => ({
  formatDate: (val) => val || "",
  getAssignedDate: (course) => course?.assigned_at || course?.assignedAt || "",
}));

const renderDashboard = () => {
  return render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Dashboard />
    </MemoryRouter>,
  );
};

describe("Dashboard - Assigned Courses Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCourses.mockReturnValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads and renders courses assigned to the instructor", async () => {
    loadCourses.mockResolvedValueOnce([
      {
        id: 101,
        name: "Software Engineering",
        description: "UML and architecture",
        assigned_at: "2026-10-01",
      },
      {
        id: 102,
        name: "Database Systems",
        description: "Relational modeling and SQL",
        assigned_at: "2026-10-05",
      },
    ]);

    renderDashboard();

    await waitFor(() => {
      expect(loadCourses).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Software Engineering")).toBeInTheDocument();
      expect(screen.getByText("Database Systems")).toBeInTheDocument();
    });

    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("shows empty courses message when no courses are assigned", async () => {
    loadCourses.mockResolvedValueOnce([]);

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText("noCourses")).toBeInTheDocument();
      expect(screen.getByText("0")).toBeInTheDocument();
    });
  });
});
