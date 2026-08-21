import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

const TOKEN_KEY = 'ipc_auth_token';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  ad_soyad: string;
  unvan: string;
  role: string;
  role_label: string;
  screens: string[];
}

// ─────────────────────────────────────────────
//  State
// ─────────────────────────────────────────────

interface AuthState {
  token: string | null;
  user: AuthUser | null;
}

const USER_KEY = 'ipc_auth_user';

function loadStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

const initialState: AuthState = {
  token: localStorage.getItem(TOKEN_KEY),
  user: loadStoredUser(),
};

// ─────────────────────────────────────────────
//  Slice
// ─────────────────────────────────────────────

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setToken(state, action: PayloadAction<string>) {
      state.token = action.payload;
      localStorage.setItem(TOKEN_KEY, action.payload);
    },
    setUser(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload;
      localStorage.setItem(USER_KEY, JSON.stringify(action.payload));
    },
    clearToken(state) {
      state.token = null;
      state.user = null;
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    },
  },
});

export const { setToken, setUser, clearToken } = authSlice.actions;
export default authSlice.reducer;

// ─────────────────────────────────────────────
//  Selector
// ─────────────────────────────────────────────

export const selectToken = (state: { auth: AuthState }): string | null => state.auth.token;
export const selectCurrentUser = (state: { auth: AuthState }): AuthUser | null => state.auth.user;
