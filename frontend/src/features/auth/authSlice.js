import { createSlice } from '@reduxjs/toolkit';
import { authApi } from './authApi';

const initialState = {
  user: null,
  roles: [],
  rules: [],
  isAuthenticated: false,
  isCheckingAuth: true,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearAuth(state) {
      state.user = null;
      state.roles = [];
      state.rules = [];
      state.isAuthenticated = false;
      state.isCheckingAuth = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addMatcher(authApi.endpoints.getMe.matchPending, (state) => {
        if (!state.isAuthenticated) {
          state.isCheckingAuth = true;
        }
      })
      .addMatcher(authApi.endpoints.getMe.matchFulfilled, (state, action) => {
        const user = action.payload?.user || null;
        state.user = user;
        state.roles = Array.isArray(action.payload?.roles)
          ? action.payload.roles
          : [];
        state.rules = Array.isArray(action.payload?.rules)
          ? action.payload.rules
          : [];
        state.isAuthenticated = Boolean(user);
        state.isCheckingAuth = false;
      })
      .addMatcher(authApi.endpoints.getMe.matchRejected, (state) => {
        state.user = null;
        state.roles = [];
        state.rules = [];
        state.isAuthenticated = false;
        state.isCheckingAuth = false;
      })
      .addMatcher(authApi.endpoints.login.matchFulfilled, (state, action) => {
        const user = action.payload?.user || null;
        state.user = user;
        state.roles = Array.isArray(action.payload?.roles)
          ? action.payload.roles
          : [];
        state.rules = Array.isArray(action.payload?.rules)
          ? action.payload.rules
          : [];
        state.isAuthenticated = Boolean(user);
        state.isCheckingAuth = false;
      })
      .addMatcher(
        authApi.endpoints.getMyPermissions.matchFulfilled,
        (state, action) => {
          state.roles = Array.isArray(action.payload?.roles)
            ? action.payload.roles
            : [];
          state.rules = Array.isArray(action.payload?.rules)
            ? action.payload.rules
            : [];
        }
      )
      .addMatcher(authApi.endpoints.updateProfile.matchFulfilled, (state, action) => {
        const user = action.payload?.user || null;
        if (user) {
          state.user = user;
        }
      })
      .addMatcher(authApi.endpoints.getProfile.matchFulfilled, (state, action) => {
        const user = action.payload?.user || null;
        if (user) {
          state.user = user;
        }
      })
      .addMatcher(authApi.endpoints.logout.matchFulfilled, (state) => {
        state.user = null;
        state.roles = [];
        state.rules = [];
        state.isAuthenticated = false;
      })
      .addMatcher(authApi.endpoints.logout.matchRejected, (state) => {
        state.user = null;
        state.roles = [];
        state.rules = [];
        state.isAuthenticated = false;
      });
  },
});

export const { clearAuth } = authSlice.actions;
export default authSlice.reducer;
