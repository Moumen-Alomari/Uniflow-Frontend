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
    deleteVideoFromServer: vi.fn(async () => {}),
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
  VideoPlayer: ({ item }) => (
    <div data-testid="video-player">{item?.title || item?.name || "Video"}</div>
  ),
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

describe("CourseDetails - Delete Video Unit Tests", () => {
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
              videos: [
                {
                  id: "video_1",
                  title: "Intro Video",
                  name: "intro.mp4",
                  url: "https://example.com/intro.mp4",
                },
              ],
              files: [],
            },
          ],
          videos: [],
          files: [],
        },
      ]),
    );
    vi.spyOn(window, "alert").mockImplementation(() => {});
    vi.spyOn(URL, "createObjectURL").mockReturnValue(
      "blob:http://localhost/video-1",
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("removes an added video inside add chapter modal before saving", async () => {
    renderCourseDetails();

    fireEvent.click(screen.getByRole("button", { name: /\+ addChapter/i }));
    fireEvent.click(screen.getByRole("button", { name: /\+ addVideo/i }));

    const videoTitleInput = await screen.findByPlaceholderText("عنوان الفيديو");
    fireEvent.change(videoTitleInput, { target: { value: "Draft Lesson" } });

    const fileInput = document.querySelector(
      'input[type="file"][accept="video/*"]',
    );
    const videoFile = new File(["video-bytes"], "draft.mp4", {
      type: "video/mp4",
    });
    fireEvent.change(fileInput, { target: { files: [videoFile] } });

    await waitFor(() => {
      expect(screen.getByDisplayValue("Draft Lesson")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /deleteFile/i }));

    await waitFor(() => {
      expect(
        screen.queryByDisplayValue("Draft Lesson"),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /\+ addVideo/i }),
      ).toBeInTheDocument();
    });
  });

  it("deletes an existing video from an open chapter in edit mode", async () => {
    renderCourseDetails();

    fireEvent.click(screen.getByText("Chapter 1"));

    const chapterEditButton = document.querySelector(
      ".chapter-open-toolbar button",
    );
    fireEvent.click(chapterEditButton);

    await waitFor(() => {
      expect(screen.getByDisplayValue("Intro Video")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /deleteFile: Intro Video/i }),
    );

    await waitFor(() => {
      expect(screen.queryByDisplayValue("Intro Video")).not.toBeInTheDocument();
    });

    const savedCourses = JSON.parse(
      localStorage.getItem("teacher_courses") || "[]",
    );
    expect(savedCourses[0].chapters[0].videos).toHaveLength(0);
  });
});
