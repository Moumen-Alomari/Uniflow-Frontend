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
    deleteFileFromServer: vi.fn(async () => {}),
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
    </MemoryRouter>
  );
};

describe("CourseDetails - Delete File Unit Tests", () => {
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
              description: "Intro chapter",
              videos: [],
              files: [
                {
                  id: "file_1",
                  title: "Existing Notes",
                  name: "notes.pdf",
                },
              ],
            },
          ],
          videos: [],
          files: [],
        },
      ])
    );
    vi.spyOn(window, "alert").mockImplementation(() => {});
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:http://localhost/temp-file");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("removes an added file inside add chapter modal before saving", async () => {
    renderCourseDetails();

    fireEvent.click(screen.getByRole("button", { name: /\+ addChapter/i }));

    const fileTitleInput = screen.getByPlaceholderText("أدخل عنوان الملف (مطلوب)");
    fireEvent.change(fileTitleInput, { target: { value: "Draft Sheet" } });

    const fileInput = document.querySelector('input[type="file"][accept*=".pdf"]');
    const file = new File(["pdf-bytes"], "draft.pdf", { type: "application/pdf" });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByDisplayValue("Draft Sheet")).toBeInTheDocument();
    });

    const deleteButtons = screen.getAllByRole("button", { name: /deleteFile/i });
    fireEvent.click(deleteButtons[deleteButtons.length - 1]);

    await waitFor(() => {
      expect(screen.queryByDisplayValue("Draft Sheet")).not.toBeInTheDocument();
    });
  });

  it("deletes an existing file from an open chapter in edit mode", async () => {
    renderCourseDetails();

    fireEvent.click(screen.getByText("Chapter 1"));
const chapterEditButton = document.querySelector(".chapter-open-toolbar button");
fireEvent.click(chapterEditButton);
    await waitFor(() => {
      expect(screen.getByDisplayValue("Existing Notes")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /deleteFile: Existing Notes/i })
    );

    await waitFor(() => {
      expect(screen.queryByDisplayValue("Existing Notes")).not.toBeInTheDocument();
    });

    const savedCourses = JSON.parse(localStorage.getItem("teacher_courses") || "[]");
    expect(savedCourses[0].chapters[0].files).toHaveLength(0);
  });
});