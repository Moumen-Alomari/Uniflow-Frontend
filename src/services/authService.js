import { apiRequest, isApiConfigured, unwrapData } from "./api";

export async function signIn({ university_id, password }) {
  if (!isApiConfigured) {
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
    })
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

export async function updateProfile(data, imageFile) {
  if (!isApiConfigured) return data;

  // ✅ استخدام المسار الصحيح من Postman
  // نحتاج معرف المدرّس (user.id أو user.teacher_id حسب ما يرجعه السيرفر عند تسجيل الدخول)
  const teacherId = data.id || data.teacher_id || data.user_id; 
  
  if (!teacherId) throw new Error("معرف المدرّس غير موجود");

  const formData = new FormData();
  formData.append("_method", "PUT"); // مطلوب للسيرفر
  formData.append("name", data.name || "");
  formData.append("university_id", data.university_id || "");
  formData.append("email", data.email || "");
  formData.append("phone", data.phone || "");
  
  if (imageFile) {
    formData.append("photo", imageFile);
  }

  // ✅ إرسال الطلب للمسار الصحيح
  const payload = unwrapData(
    await apiRequest(`/teachers/${teacherId}`, {
      method: "POST",
      body: formData,
    })
  );
  
  return payload?.teacher || payload; // السيرفر يرجع 'teacher' في الرد
}

export async function changePassword({ currentPassword, newPassword }) {
  if (!isApiConfigured) {
    return { message: "Password changed" };
  }

  const payload = unwrapData(
    await apiRequest("/password", {
      method: "PUT",
      body: JSON.stringify({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: newPassword,
      }),
    })
  );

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
