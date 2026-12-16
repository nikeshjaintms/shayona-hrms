import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { DesignationsPage } from '@/features/designation/DesignationPage';
import { baseApi } from '@/services/baseApi';

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('DesignationsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads designations and creates a designation through the form', async () => {
    let submittedBody;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const method = typeof input === 'string' ? 'GET' : input.method;

      if (url.includes('/api/designations') && method === 'POST') {
        submittedBody = await input.clone().json();
        return new Response(
          JSON.stringify({
            success: true,
            message: 'designation created successfully',
            designation: {
              id: '1',
              DesignationCode: 'DES-001',
              DesignationName: 'Production Operator',
              status: 'Active',
              employeeCount: 0,
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          designations: [
            {
              id: '1',
              DesignationCode: 'DES-001',
              DesignationName: 'Production Operator',
              status: 'Active',
              employeeCount: 0,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(
      <Provider store={createTestStore()}>
        <DesignationsPage />
      </Provider>
    );

    expect(await screen.findByText('Production Operator')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: /add designation/i })
    );
    fireEvent.change(screen.getByLabelText(/designation name/i), {
      target: { value: 'Production Supervisor' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save designation/i }));

    await waitFor(() => {
      expect(submittedBody).toMatchObject({
        DesignationCode: 'DES-002',
        DesignationName: 'Production Supervisor',
        status: 'Active',
      });
    });
  });
});
