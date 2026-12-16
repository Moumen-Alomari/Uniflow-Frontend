import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Login from "./Login"; // تأكد من المسار الصحيح لملف Login عندك
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("react-router-dom", () => ({
  useNavigate: vi.fn(),
}));

vi.mock("../hooks/usePageTitle", () => ({
  default: vi.fn(),
}));

describe("Login component", () => {
  const mockLogin = vi.fn();
  const mockNavigate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useNavigate.mockReturnValue(mockNavigate);
    useAuth.mockReturnValue({
      user: null,
      login: mockLogin,
      authLoading: false,
    });
  });

  it("shows validation errors and does not call login when fields are empty", async () => {
    render(<Login />);

    const submitBtn = screen.getByRole("button", { name: /sign\s*in/i });
    fireEvent.click(submitBtn);

    const errorMessages = await screen.findAllByText(/required/i);
    expect(errorMessages.length).toBeGreaterThanOrEqual(2);
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it("calls login with form values and navigates to /dashboard on success", async () => {
    mockLogin.mockResolvedValueOnce({ id: 1, name: "Student" });
    render(<Login />);

    fireEvent.change(screen.getByLabelText(/university id/i), {
      target: { value: "20221045" },
    });

    const passwordInput = document.getElementById("password");
    fireEvent.change(passwordInput, {
      target: { value: "Secret123" },
    });

    fireEvent.click(screen.getByRole("button", { name: /sign\s*in/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        university_id: "20221045",
        password: "Secret123",
        remember: false,
      });
      expect(mockNavigate).toHaveBeenCalledWith("/dashboard", { replace: true });
    });
  });

  it("displays server error message when login fails", async () => {
    mockLogin.mockRejectedValueOnce(new Error("Invalid university ID or password"));
    render(<Login />);

    fireEvent.change(screen.getByLabelText(/university id/i), {
      target: { value: "20221045" },
    });

    const passwordInput = document.getElementById("password");
    fireEvent.change(passwordInput, {
      target: { value: "WrongPass" },
    });

    fireEvent.click(screen.getByRole("button", { name: /sign\s*in/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/invalid university id or password/i);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("toggles password visibility when eye button is clicked", () => {
    render(<Login />);

    const passwordInput = document.getElementById("password");
    expect(passwordInput).toHaveAttribute("type", "password");

    const toggleBtn = screen.getByRole("button", { name: /password/i });
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute("type", "text");
  });
});