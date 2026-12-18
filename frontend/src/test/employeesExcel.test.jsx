import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import authReducer from '@/features/auth/authSlice';
import { EmployeesPage } from '@/features/employees/EmployeesPage';
import { baseApi } from '@/services/baseApi';

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('EmployeesPage Excel download and import', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('downloads .xlsx template and imports .xlsx employee workbook', async () => {
    const requestedUrls = [];
    const downloads = [];
    const NativeURL = globalThis.URL;
    vi.stubGlobal(
      'URL',
      Object.assign(class URLMock extends NativeURL {}, {
        createObjectURL: vi.fn(() => 'blob:employee-excel'),
        revokeObjectURL: vi.fn(),
      })
    );
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      downloads.push({ href: this.href, filename: this.download });
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      requestedUrls.push(url);

      if (url.includes('/api/employees/template')) {
        return new Response('xlsx-template', {
          status: 200,
          headers: {
            'Content-Type':
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          },
        });
      }

      if (url.includes('/api/employees/import-workbook')) {
        return new Response(
          JSON.stringify({
            success: true,
            message: 'Import complete: 2 created, 0 skipped (duplicate)',
            created: 2,
            updated: 0,
            skipped: 0,
            errors: [],
            errorRows: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/employees/master-options')) {
        return new Response(JSON.stringify({ success: true, options: {} }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.includes('/api/contractors')) {
        return new Response(
          JSON.stringify({ success: true, contractors: [] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          employees: [],
          pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
          stats: { total: 0, active: 0, otEnabled: 0, departments: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const { container } = render(
      <Provider store={createTestStore()}>
        <EmployeesPage />
      </Provider>
    );

    const downloadBtn = await screen.findByRole('button', {
      name: 'Download Excel',
    });
    const importBtn = screen.getByRole('button', { name: 'Import Excel' });
    expect(downloadBtn).toBeInTheDocument();
    expect(importBtn).toBeInTheDocument();

    fireEvent.click(downloadBtn);
    await waitFor(() => {
      expect(
        requestedUrls.some((u) => u.includes('/api/employees/template'))
      ).toBe(true);
      expect(downloads).toEqual([
        {
          href: 'blob:employee-excel',
          filename: 'shayona-emp-upload-template.xlsx',
        },
      ]);
    });

    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).toHaveAttribute(
      'accept',
      '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );

    const xlsxFile = new File(['xlsx'], 'employees.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(fileInput, { target: { files: [xlsxFile] } });

    await waitFor(() => {
      expect(
        requestedUrls.some((u) => u.includes('/api/employees/import-workbook'))
      ).toBe(true);
    });
  });
});
