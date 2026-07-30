import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import api from "../lib/api";

export interface User {
  id: string;
  tenantId: string;
  email: string;
  fullName: string;
  role: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  tenant: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

interface AuthContextValue extends AuthState {
  login: (tenantSubdomain: string, email: string, password: string) => Promise<void>;
  signup: (tenantSubdomain: string, fullName: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  loadUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("token"),
  );
  const [tenant, setTenant] = useState<string | null>(() =>
    localStorage.getItem("tenant"),
  );
  const [isLoading, setIsLoading] = useState(true);

  const isAuthenticated = !!token && !!user;

  const storeSession = (t: string, u: User, tn: string) => {
    localStorage.setItem("token", t);
    localStorage.setItem("user", JSON.stringify(u));
    localStorage.setItem("tenant", tn);
    setToken(t);
    setUser(u);
    setTenant(tn);
  };

  const clearSession = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("tenant");
    setToken(null);
    setUser(null);
    setTenant(null);
  };

  const login = useCallback(
    async (tenantSubdomain: string, email: string, password: string) => {
      localStorage.setItem("tenant", tenantSubdomain);
      const { data } = await api.post("/auth/login", { email, password });
      storeSession(data.token, data.user, tenantSubdomain);
    },
    [],
  );

  const signup = useCallback(
    async (
      tenantSubdomain: string,
      fullName: string,
      email: string,
      password: string,
    ) => {
      localStorage.setItem("tenant", tenantSubdomain);
      const { data } = await api.post("/auth/signup", {
        fullName,
        email,
        password,
      });
      storeSession(data.token, data.user, tenantSubdomain);
    },
    [],
  );

  const logout = useCallback(() => {
    clearSession();
  }, []);

  const loadUser = useCallback(async () => {
    const storedToken = localStorage.getItem("token");
    const storedTenant = localStorage.getItem("tenant");
    if (!storedToken || !storedTenant) {
      setIsLoading(false);
      return;
    }
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
      setToken(storedToken);
      setTenant(storedTenant);
    } catch {
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        tenant,
        isLoading,
        isAuthenticated,
        login,
        signup,
        logout,
        loadUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
