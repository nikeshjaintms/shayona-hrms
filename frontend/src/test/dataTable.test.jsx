import { render, screen, within } from '@testing-library/react';
import { DataTable } from '@/components/ui/table';

describe('DataTable serial numbers', () => {
  it('numbers rows continuously across server-paginated pages', () => {
    render(
      <DataTable
        columns={[
          {
            key: 'name',
            header: 'Name',
            render: (row) => row.name,
          },
        ]}
        rows={[
          { id: 'a', name: 'Alpha' },
          { id: 'b', name: 'Beta' },
        ]}
        page={3}
        pageSize={25}
      />
    );

    expect(screen.getByRole('columnheader', { name: 'Sr. No.' })).toBeInTheDocument();
    const rows = screen.getAllByRole('row');
    expect(within(rows[1]).getByText('51')).toBeInTheDocument();
    expect(within(rows[2]).getByText('52')).toBeInTheDocument();
  });
});
