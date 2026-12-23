import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { AppAbilityProvider, Can, useAbility } from '@/ability';
import authReducer, { clearAuth } from '@/features/auth/authSlice';
import { baseApi } from '@/services/baseApi';

function createStoreWithRules(rules = [], roles = []) {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user: { id: '1', name: 'Test User', role: 'employee' },
        roles,
        rules,
        isAuthenticated: true,
        isCheckingAuth: false,
      },
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

function Probe() {
  const ability = useAbility();
  return (
    <div>
      <span>{ability.can('read', 'Employee') ? 'can-read' : 'no-read'}</span>
      <Can I="create" a="Salary">
        <button type="button">Add Salary</button>
      </Can>
      <Can not I="delete" a="Employee">
        <span>delete-blocked</span>
      </Can>
    </div>
  );
}

describe('CASL Frontend Ability Setup', () => {
  it('defaults to no permissions when rules are empty', () => {
    const store = createStoreWithRules([]);
    render(
      <Provider store={store}>
        <AppAbilityProvider>
          <Probe />
        </AppAbilityProvider>
      </Provider>
    );

    expect(screen.getByText('no-read')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Salary' })).not.toBeInTheDocument();
    expect(screen.getByText('delete-blocked')).toBeInTheDocument();
  });

  it('grants UI visibility strictly from CASL rules in Redux state', () => {
    const store = createStoreWithRules(
      [
        { action: 'read', subject: 'Employee' },
        { action: 'create', subject: 'Salary' },
        { action: 'delete', subject: 'Employee', inverted: true },
      ],
      ['custom_role']
    );

    render(
      <Provider store={store}>
        <AppAbilityProvider>
          <Probe />
        </AppAbilityProvider>
      </Provider>
    );

    expect(screen.getByText('can-read')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Salary' })).toBeInTheDocument();
    expect(screen.getByText('delete-blocked')).toBeInTheDocument();
  });

  it('clears roles and rules on clearAuth', () => {
    const store = createStoreWithRules(
      [{ action: 'read', subject: 'Employee' }],
      ['custom_role']
    );

    store.dispatch(clearAuth());
    const state = store.getState().auth;
    expect(state.user).toBeNull();
    expect(state.roles).toEqual([]);
    expect(state.rules).toEqual([]);
    expect(state.isAuthenticated).toBe(false);
  });
});
