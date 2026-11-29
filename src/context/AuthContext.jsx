import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { signIn, signOut, updateProfile } from "../services/authService";
import { getAuthToken, isApiConfigured } from "../services/api";

const AuthContext = createContext(null);
const KEY = "teacher_user";

const readStoredUser = () => {
  try {
    if (isApiConfigured && !getAuthToken()) return null;
    const stored = localStorage.getItem(KEY) || sessionStorage.getItem(KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener("teacher:unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("teacher:unauthorized", handleUnauthorized);
  }, []);

  const login = useCallback(async ({ university_id, password, remember }) => {
    setAuthLoading(true);
    try {
      const result = await signIn({ university_id, password });
      const storage = remember ? localStorage : sessionStorage;
      const otherStorage = remember ? sessionStorage : localStorage;
      otherStorage.removeItem(KEY);
      otherStorage.removeItem("teacher_token");
      storage.setItem(KEY, JSON.stringify(result.user));
      if (result.token) storage.setItem("teacher_token", result.token);
      else storage.removeItem("teacher_token");
      setUser(result.user);
      return result.user;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut();
    } finally {
      localStorage.removeItem(KEY);
      localStorage.removeItem("teacher_token");
      sessionStorage.removeItem(KEY);
      sessionStorage.removeItem("teacher_token");
      setUser(null);
    }
  }, []);

  const updateUser = useCallback(async (data) => {
    const updatedData = await updateProfile(data);
    setUser((prev) => {
      const updated = { ...prev, ...updatedData };
      const storage = localStorage.getItem(KEY) ? localStorage : sessionStorage;
      storage.setItem(KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const value = useMemo(
    () => ({ user, login, logout, updateUser, authLoading }),
    [user, login, logout, updateUser, authLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
