import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { createSalt, hashPassword, validateNewPassword, verifyPassword } from "@/lib/auth";
import type { AdminUser } from "@/types";

const SESSION_KEY = "ami-purchasing-admin-session";

interface AuthContextValue {
  users: AdminUser[];
  currentUser: AdminUser | null;
  loading: boolean;
  setup: (name: string, username: string, password: string) => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  updateProfile: (name: string, username: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const users = useLiveQuery(() => db.users.toArray(), []);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);

  useEffect(() => {
    setSessionUserId(sessionStorage.getItem(SESSION_KEY));
    setSessionLoaded(true);
  }, []);

  const currentUser = users?.find((user) => user.id === sessionUserId) ?? null;

  const value = useMemo<AuthContextValue>(() => ({
    users: users ?? [],
    currentUser,
    loading: users === undefined || !sessionLoaded,
    setup: async (name, username, password) => {
      if (!name.trim() || !username.trim()) throw new Error("Name and username are required.");
      const passwordError = validateNewPassword(password);
      if (passwordError) throw new Error(passwordError);
      if ((await db.users.count()) > 0) throw new Error("Administrator setup is already complete.");
      const salt = createSalt();
      const passwordHash = await hashPassword(password, salt);
      const timestamp = new Date().toISOString();
      const user: AdminUser = {
        id: crypto.randomUUID(),
        username: username.trim().toLowerCase(),
        displayName: name.trim(),
        passwordHash,
        salt,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await db.users.add(user);
      sessionStorage.setItem(SESSION_KEY, user.id);
      setSessionUserId(user.id);
    },
    login: async (username, password) => {
      const user = await db.users.where("username").equalsIgnoreCase(username.trim()).first();
      if (!user || !(await verifyPassword(password, user.salt, user.passwordHash))) {
        throw new Error("The username or password is incorrect.");
      }
      sessionStorage.setItem(SESSION_KEY, user.id);
      setSessionUserId(user.id);
    },
    logout: () => {
      sessionStorage.removeItem(SESSION_KEY);
      setSessionUserId(null);
    },
    updateProfile: async (name, username) => {
      if (!currentUser) throw new Error("Sign in again to continue.");
      if (!name.trim() || !username.trim()) throw new Error("Name and username are required.");
      const duplicate = await db.users
        .filter((user) => user.id !== currentUser.id && user.username === username.trim().toLowerCase())
        .first();
      if (duplicate) throw new Error("That username is already in use.");
      await db.users.update(currentUser.id, {
        displayName: name.trim(),
        username: username.trim().toLowerCase(),
        updatedAt: new Date().toISOString(),
      });
    },
    changePassword: async (currentPassword, newPassword) => {
      if (!currentUser) throw new Error("Sign in again to continue.");
      if (!(await verifyPassword(currentPassword, currentUser.salt, currentUser.passwordHash))) {
        throw new Error("Your current password is incorrect.");
      }
      const passwordError = validateNewPassword(newPassword);
      if (passwordError) throw new Error(passwordError);
      const salt = createSalt();
      await db.users.update(currentUser.id, {
        salt,
        passwordHash: await hashPassword(newPassword, salt),
        updatedAt: new Date().toISOString(),
      });
    },
  }), [currentUser, sessionLoaded, users]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
