import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Profile from "./Profile";
import { changePassword } from "../services/authService";

// Mock للملفات والسياقات الخارجية لتشغيل المكوّن بسلاسة في بيئة الاختبار
vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({
    user: {
      name: "مؤمن",
      email: "moumen@example.com",
      phone: "",
      image: "",
      cv: null,
    },
    updateUser: vi.fn(),
  }),
}));

vi.mock("../context/LanguageContext", () => ({
  useLanguage: () => ({
    t: (key) => key,
  }),
}));

vi.mock("../hooks/usePageTitle", () => ({
  default: vi.fn(),
}));

vi.mock("../components/Avatar", () => ({
  default: () => <div data-testid="avatar-mock" />,
}));

vi.mock("../components/Icons", () => ({
  IconEye: () => <span>eye</span>,
  IconEyeOff: () => <span>eye-off</span>,
}));

vi.mock("../utils/mediaStorage", () => ({
  saveMedia: vi.fn(),
  deleteMedia: vi.fn(),
}));

vi.mock("../services/authService", () => ({
  changePassword: vi.fn(),
  updateProfile: vi.fn(),
}));

describe("Profile - Change Password Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const fillPasswordForm = ({ current, next, confirm }, container) => {
    const currentInput = container.querySelector("#profile-password-current");
    const nextInput = container.querySelector("#profile-password-next");
    const confirmInput = container.querySelector("#profile-password-confirm");

    if (current !== undefined) {
      fireEvent.change(currentInput, { target: { value: current } });
    }
    if (next !== undefined) {
      fireEvent.change(nextInput, { target: { value: next } });
    }
    if (confirm !== undefined) {
      fireEvent.change(confirmInput, { target: { value: confirm } });
    }
  };

  it("shows requiredField error when submitting empty password fields", () => {
    const { container } = render(<Profile />);
    const submitBtn = screen.getByRole("button", { name: "changePassword" });

    fireEvent.click(submitBtn);

    expect(screen.getByRole("alert")).toHaveTextContent("requiredField");
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("shows passwordTooShort error when new password is less than 8 characters", () => {
    const { container } = render(<Profile />);

    fillPasswordForm(
      { current: "OldPass@123", next: "1234567", confirm: "1234567" },
      container
    );
    fireEvent.click(screen.getByRole("button", { name: "changePassword" }));

    expect(screen.getByRole("alert")).toHaveTextContent("passwordTooShort");
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("shows passwordsDoNotMatch error when confirmation does not match new password", () => {
    const { container } = render(<Profile />);

    fillPasswordForm(
      { current: "OldPass@123", next: "NewPass@123", confirm: "Different@123" },
      container
    );
    fireEvent.click(screen.getByRole("button", { name: "changePassword" }));

    expect(screen.getByRole("alert")).toHaveTextContent("passwordsDoNotMatch");
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("shows passwordSameAsCurrent error when new password matches current password", () => {
    const { container } = render(<Profile />);

    fillPasswordForm(
      { current: "SamePass@123", next: "SamePass@123", confirm: "SamePass@123" },
      container
    );
    fireEvent.click(screen.getByRole("button", { name: "changePassword" }));

    expect(screen.getByRole("alert")).toHaveTextContent("passwordSameAsCurrent");
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("submits valid password change and displays success message", async () => {
    changePassword.mockResolvedValueOnce({ success: true });
    const { container } = render(<Profile />);

    fillPasswordForm(
      { current: "OldPass@123", next: "NewPass@123", confirm: "NewPass@123" },
      container
    );
    fireEvent.click(screen.getByRole("button", { name: "changePassword" }));

    await waitFor(() => {
      expect(changePassword).toHaveBeenCalledWith({
        currentPassword: "OldPass@123",
        newPassword: "NewPass@123",
      });
      expect(screen.getByRole("status")).toHaveTextContent("passwordChangedSuccess");
    });

    expect(container.querySelector("#profile-password-current").value).toBe("");
    expect(container.querySelector("#profile-password-next").value).toBe("");
    expect(container.querySelector("#profile-password-confirm").value).toBe("");
  });

  it("displays error message when changePassword rejects", async () => {
    changePassword.mockRejectedValueOnce(new Error("كلمة المرور الحالية غير صحيحة"));
    const { container } = render(<Profile />);

    fillPasswordForm(
      { current: "WrongPass@123", next: "NewPass@123", confirm: "NewPass@123" },
      container
    );
    fireEvent.click(screen.getByRole("button", { name: "changePassword" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("كلمة المرور الحالية غير صحيحة");
    });
  });
});