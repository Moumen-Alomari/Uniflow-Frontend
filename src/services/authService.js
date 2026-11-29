import { apiRequest, isApiConfigured, unwrapData } from "./api";

export async function signIn({ university_id, password }) {
  if (!isApiConfigured) {
    // Local-only preview mode. Configure VITE_API_BASE_URL to use Laravel authentication.
    return {
      user: {
        id: `local-${university_id}`,
        name: "",
        university_id,
        phone: "",
        image: "",
        bio: "",
      },
      token: "",
    };
  }

  const payload = unwrapData(
    await apiRequest("/login", {
      method: "POST",
      body: JSON.stringify({ university_id, password }),
    }),
  );

  const token = payload?.access_token || payload?.token || "";
  const user = payload?.user || payload?.teacher;

  if (!user) throw new Error("The login response did not include a user.");
  if (!token)
    throw new Error("The login response did not include an access token.");

  return { user, token };
}

export async function signOut() {
  if (
    isApiConfigured &&
    (localStorage.getItem("teacher_token") ||
      sessionStorage.getItem("teacher_token"))
  ) {
    await apiRequest("/logout", { method: "POST" });
  }
}

export async function updateProfile(data) {
  if (!isApiConfigured) return data;
  const payload = unwrapData(
    await apiRequest("/user/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  );
  return (
    payload?.user || (payload?.id || payload?.university_id ? payload : data)
  );
}

export async function changePassword({ currentPassword, newPassword }) {
  if (!isApiConfigured) {
    // Local-only preview mode: there is no server-side password to update.
    return { message: "Password changed" };
  }

  // Laravel convention: current_password, password, password_confirmation.
  const payload = unwrapData(
    await apiRequest("/password", {
      method: "PUT",
      body: JSON.stringify({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: newPassword,
      }),
    }),
  );

  // 🔑 خزّن التوكن الجديد إذا رجع من الـ backend
  const newToken = payload?.token;
  if (newToken) {
    if (localStorage.getItem("teacher_token")) {
      localStorage.setItem("teacher_token", newToken);
    } else {
      sessionStorage.setItem("teacher_token", newToken);
    }
  }

  return payload;
}
