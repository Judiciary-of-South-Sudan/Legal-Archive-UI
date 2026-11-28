import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authService } from '@/services/authService';
import { LoginRequest, RegisterRequest, LoginResponse } from '@/types/api';

interface AuthContextType {
  user: LoginResponse | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  isAdmin: () => boolean;
  isEditor: () => boolean;
  hasRole: (role: string) => boolean;
  /** Mirrors the API rule: admins edit anything; editors only their own DRAFTs. */
  canEdit: (doc: { createdBy?: string; verificationStatus?: string } | null | undefined) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<LoginResponse | null>(null);
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const storedUser = authService.getStoredUser();
      if (!storedUser) {
        setIsLoading(false);
        return;
      }
      try {
        await authService.getCurrentUser();
        setUser(storedUser);
      } catch {
        // Token rejected by server (expired, revoked, secret rotated)
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };
    initAuth();
  }, []);

  const login = async (credentials: LoginRequest) => {
    try {
      const userData = await authService.login(credentials);
      // Drop anything cached for the previous user (bookmarks, drafts, admin lists).
      queryClient.clear();
      setUser(userData);
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const register = async (data: RegisterRequest) => {
    try {
      await authService.register(data);
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Private data must not survive into the next session on a shared device.
      queryClient.clear();
      setUser(null);
    }
  };

  const isAdmin = () => {
    return authService.isAdmin();
  };

  const isEditor = () => {
    return authService.hasRole('ROLE_EDITOR');
  };

  const hasRole = (role: string) => {
    return authService.hasRole(role);
  };

  const canEdit = (doc: { createdBy?: string; verificationStatus?: string } | null | undefined) => {
    if (!doc || !user) return false;
    if (isAdmin()) return true;
    return isEditor()
      && doc.createdBy === user.username
      && (!doc.verificationStatus || doc.verificationStatus === 'DRAFT');
  };

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    register,
    logout,
    isAdmin,
    isEditor,
    hasRole,
    canEdit,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Context providers and their consuming hook are intentionally colocated.
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
