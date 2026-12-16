import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CourseDetails from "./CourseDetails";
import { getCourses, loadCourses } from "../utils/storage";
import { apiRequest } from "../services/api";

vi.mock("../context/LanguageContext", () => ({
  useLanguage: () => ({
    t: (key) => key,
    lang: "ar",
  }),
}));

vi.mock("../hooks/usePageTitle", () => ({
  default: vi.fn(),
}));

vi.mock("../components/Modal", () => ({
  default: ({ open, children }) =>
    open ? <div data-testid="chapter-modal">{children}</div> : null,
}));

vi.mock("../components/AiQuizFields", () => ({
  default: () => <div data-testid="ai-quiz-fields" />,
  AiQuizSummary: () => null,
  EMPTY_AI_QUIZ: { enabled: false },
  normalizeAiQuiz: vi.fn(() => null),
  toDraft: vi.fn((q) => q || { enabled: false }),
  validateAiQuiz: vi.fn(() => ""),
}));

vi.mock("../components/ImageUrl", () => ({
  default: () => null,
}));

vi.mock("../components/VideoUrl", () => ({
  VideoPlayer: () => null,
  VideoUrlForm: () => null,
  parseVideoUrl: vi.fn(() => ({ ok: true })),
  createVideoItem: vi.fn(() => null),
}));

vi.mock("../components/Icons", () => ({
  IconArrowLeft: () => null,
  IconUsers: () => null,
  IconStar: () => null,
  IconVideo: () => null,
  IconFile: () => null,
  IconUpload: () => null,
}));

vi.mock("../utils/format", () => ({
  formatDate: vi.fn(() => "2026-12-16"),
}));

vi.mock("../utils/mediaStorage", () => ({
  getMedia: vi.fn(),
  deleteMedia: vi.fn(),
}));

vi.mock("../services/api", () => ({
  apiRequest: vi.fn(),
  isApiConfigured: false,
  getAuthToken: vi.fn(() => null),
  unwrapData: vi.fn((res) => res),
}));

vi.mock("../utils/storage", () => ({
  getCourses: vi.fn(() => []),
  loadCourses: vi.fn(() => Promise.resolve([])),
  loadCourseChapters: vi.fn(() => Promise.resolve([])),
  saveCourses: vi.fn(),
  isServerId: vi.fn((id) => /^\d+$/.test(String(id))),
  uploadVideoToChapter: vi.fn(),
  uploadVideoFileToChapter: vi.fn(),
  updateVideoOnServer: vi.fn(),
  deleteVideoFromServer: vi.fn(),
  uploadFileToChapter: vi.fn(),
  updateFileOnServer: vi.fn(),
  deleteFileFromServer: vi.fn(),
  saveQuizToChapter: vi.fn(),
  normalizeChapter: vi.fn((ch, courseId) => ({ ...ch, courseId })),
}));

const sampleCourse = {
  id: "101",
  name: "هندسة البرمجيات",
  description: "مقرر متكامل",
  students: 25,
  rating: 4.8,
  chapters: [],
};

function renderCourseDetails() {
  return render(
    <MemoryRouter initialEntries={["/courses/101"]}>
      <Routes>
        <Route path="/courses/:id" element={<CourseDetails />} />
        <Route path="/dashboard" element={<div>Dashboard</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("CourseDetails - Add Chapter Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("teacher_courses", JSON.stringify([sampleCourse]));
    getCourses.mockImplementation(() =>
      JSON.parse(localStorage.getItem("teacher_courses") || "[]")
    );
    loadCourses.mockImplementation(() =>
      Promise.resolve(JSON.parse(localStorage.getItem("teacher_courses") || "[]"))
    );
    window.alert = vi.fn();
  });

  it("opens the add chapter modal when clicking + addChapter", () => {
    renderCourseDetails();

    fireEvent.click(screen.getByRole("button", { name: /\+ addChapter/i }));

    expect(screen.getByTestId("chapter-modal")).toBeInTheDocument();
  });

  it("shows validation alert and does not save when chapter name is empty", () => {
    const { container } = renderCourseDetails();

    fireEvent.click(screen.getByRole("button", { name: /\+ addChapter/i }));

    const modal = screen.getByTestId("chapter-modal");
    const inputs = modal.querySelectorAll("input.form-input");
    const saveBtn = Array.from(modal.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("saveChanges")
    );

    fireEvent.change(inputs[0], { target: { value: "   " } });
    fireEvent.click(saveBtn);

    expect(window.alert).toHaveBeenCalledWith("chapterNameRequired");
    const savedCourses = JSON.parse(localStorage.getItem("teacher_courses") || "[]");
    expect(savedCourses[0].chapters).toHaveLength(0);
    expect(apiRequest).not.toHaveBeenCalled();
    expect(container).toBeTruthy();
  });

  it("adds a new chapter locally and displays it in the chapters list", async () => {
    renderCourseDetails();

    fireEvent.click(screen.getByRole("button", { name: /\+ addChapter/i }));

    const modal = screen.getByTestId("chapter-modal");
    const nameInput = modal.querySelector("input.form-input");
    const descTextarea = modal.querySelector("textarea.form-textarea");
    const saveBtn = Array.from(modal.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("saveChanges")
    );

    fireEvent.change(nameInput, { target: { value: "الفصل الأول: المقدمة" } });
    fireEvent.change(descTextarea, { target: { value: "شرح المفاهيم الأساسية" } });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.getByText("الفصل الأول: المقدمة")).toBeInTheDocument();
      expect(screen.getByText("شرح المفاهيم الأساسية")).toBeInTheDocument();
      expect(window.alert).toHaveBeenCalledWith("chapterAddedSuccess");
    });

    const savedCourses = JSON.parse(localStorage.getItem("teacher_courses") || "[]");
    expect(savedCourses[0].chapters).toHaveLength(1);
    expect(savedCourses[0].chapters[0].name).toBe("الفصل الأول: المقدمة");
  });
});