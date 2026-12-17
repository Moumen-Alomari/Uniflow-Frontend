import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import CourseDetails from "./CourseDetails";

vi.mock("../services/api", () => ({
  apiRequest: vi.fn(),
  isApiConfigured: false,
  getAuthToken: vi.fn(() => null),
  unwrapData: vi.fn((d) => d),
}));

vi.mock("../utils/storage", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    loadCourses: vi.fn(async () => actual.getCourses()),
    loadCourseChapters: vi.fn(async () => []),
  };
});

vi.mock("../utils/mediaStorage", () => ({
  getMedia: vi.fn(async () => null),
  deleteMedia: vi.fn(async () => {}),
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

vi.mock("../components/Navbar", () => ({
  default: () => <div data-testid="navbar">Navbar</div>,
}));

vi.mock("../components/Footer", () => ({
  default: () => <div data-testid="footer">Footer</div>,
}));

vi.mock("../components/Modal", () => ({
  default: ({ open, children }) =>
    open ? <div data-testid="modal">{children}</div> : null,
}));

vi.mock("../components/AiQuizFields", () => {
  const MockAiQuizFields = ({ value }) => (
    <div data-testid="ai-quiz-fields">{value?.enabled ? "enabled" : ""}</div>
  );
  return {
    default: MockAiQuizFields,
    EMPTY_AI_QUIZ: { enabled: false, questions: [] },
    normalizeAiQuiz: vi.fn(() => null),
    toDraft: vi.fn(() => ({ enabled: false, questions: [] })),
    validateAiQuiz: vi.fn(() => null),
    AiQuizFields: MockAiQuizFields,
    AiQuizSummary: () => <div data-testid="ai-quiz-summary" />,
  };
});

vi.mock("../components/ImageUrl", () => ({
  default: () => <div data-testid="image-url-field" />,
}));

vi.mock("../components/VideoUrl", () => ({
  VideoPlayer: () => <div data-testid="video-player" />,
  VideoUrlForm: () => <div data-testid="video-url-form" />,
  parseVideoUrl: vi.fn(() => ({ ok: true })),
  createVideoItem: vi.fn((url) => ({ id: "vid_url_1", url })),
}));

const renderCourseDetails = () => {
  return render(
    <MemoryRouter initialEntries={["/courses/1"]}>
      <Routes>
        <Route path="/courses/:id" element={<CourseDetails />} />
      </Routes>
    </MemoryRouter>,
  );
};

describe("CourseDetails - Delete Chapter Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem(
      "teacher_courses",
      JSON.stringify([
        {
          id: 1,
          name: "React Basics",
          title: "React Basics",
          description: "Learn React",
          students: 10,
          rating: 4.8,
          chapters: [
            {
              id: "chapter_1",
              name: "Chapter 1",
              title: "Chapter 1",
              description: "First chapter",
              videos: [],
              files: [],
            },
            {
              id: "chapter_2",
              name: "Chapter 2",
              title: "Chapter 2",
              description: "Second chapter",
              videos: [],
              files: [],
            },
          ],
          videos: [],
          files: [],
        },
      ]),
    );
    vi.spyOn(window, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps the chapter when delete confirmation is cancelled", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderCourseDetails();

    fireEvent.click(screen.getByText("Chapter 1"));
    fireEvent.click(screen.getByRole("button", { name: /deleteChapter/i }));

    expect(window.confirm).toHaveBeenCalledWith("deleteChapterConfirm");

    const savedCourses = JSON.parse(
      localStorage.getItem("teacher_courses") || "[]",
    );
    expect(savedCourses[0].chapters).toHaveLength(2);
    expect(
      screen.getByRole("heading", { name: "Chapter 1" }),
    ).toBeInTheDocument();
  });

  it("deletes the selected chapter when confirmation is accepted", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderCourseDetails();

    fireEvent.click(screen.getByText("Chapter 1"));
    fireEvent.click(screen.getByRole("button", { name: /deleteChapter/i }));

    expect(window.confirm).toHaveBeenCalledWith("deleteChapterConfirm");

    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "Chapter 1" }),
      ).not.toBeInTheDocument();
      expect(screen.getByText("Chapter 2")).toBeInTheDocument();
    });

    const savedCourses = JSON.parse(
      localStorage.getItem("teacher_courses") || "[]",
    );
    expect(savedCourses[0].chapters).toHaveLength(1);
    expect(savedCourses[0].chapters[0].id).toBe("chapter_2");
  });
});
