import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EmployeeFormView } from '@/features/employees/EmployeeFormView';
import { getNextEmployeeDefaults } from '@/features/employees/employeeOptions';

const masterOptions = {
  companies: [{ id: '01 - Shayona Glass Decor Pvt Ltd', label: 'Shayona Glass Decor Pvt Ltd' }],
  departments: [{ id: '01 - STAFF', label: 'STAFF' }],
  designations: [{ id: '01 - STAFF', label: 'STAFF' }],
  categories: [
    { id: '02 - PERMANENT', label: 'PERMANENT' },
    { id: '03 - CONTRACTOR', label: 'CONTRACTOR' },
  ],
  otAllowedOptions: [
    { value: 'Y', label: 'Yes (Y)' },
    { value: 'N', label: 'No (N)' },
  ],
  entryRequiredOptions: [{ value: '2', label: '2 Punches / Day' }],
  statusOptions: ['Active', 'Inactive', 'Resigned'],
  shiftTypes: [{ value: 'F', label: 'F - Fixed' }],
  shifts: ['NA'],
  weeklyOffDays: ['SUN', 'MON', 'NONE'],
  saturdayOrdinals: [{ value: 1, label: '1st' }],
  genderOptions: [
    { value: 'M', label: 'Male' },
    { value: 'F', label: 'Female' },
  ],
  qualifications: ['B.Com'],
  statesAndCities: { Gujarat: ['Surat'] },
  stateOptions: ['Gujarat'],
};

const contractors = [
  {
    id: '1',
    contractorCode: 'CON-001',
    contractorName: 'Shree Sai Manpower Services',
  },
];

describe('EmployeeFormView contractor mode', () => {
  it('hides optional personal/address fields while keeping Department & Job and Shift & Weekly Off tabs accessible', async () => {
    const onSave = vi.fn();
    const defaults = getNextEmployeeDefaults([], masterOptions);

    render(
      <EmployeeFormView
        formData={defaults}
        masterOptions={masterOptions}
        mode="add"
        employees={[]}
        contractors={contractors}
        selectedId={null}
        isSaving={false}
        isDeleting={false}
        onSave={onSave}
        onCancel={vi.fn()}
        onClose={vi.fn()}
      />
    );

    // Initially non-contractor: all tabs and personal/address fields are visible
    expect(screen.getByRole('tab', { name: /department & job/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /shift & weekly off/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/date of birth/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/aadhaar number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/permanent address/i)).toBeInTheDocument();

    // Select Contractor category
    fireEvent.change(screen.getByLabelText(/^category/i), {
      target: { value: '03 - CONTRACTOR' },
    });

    // Optional personal & address fields are hidden
    expect(screen.queryByLabelText(/date of birth/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/email address/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/aadhaar number/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/permanent address/i)).not.toBeInTheDocument();

    // Contractor-required fields are visible on Personal Details tab
    expect(screen.getByLabelText(/^category/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^contractor/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/employee \/ user code/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/father's name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/mobile number/i)).toBeInTheDocument();

    // Department & Job and Shift & Weekly Off tabs remain accessible with required fields
    const deptTab = screen.getByRole('tab', { name: /department & job/i });
    const shiftTab = screen.getByRole('tab', { name: /shift & weekly off/i });
    expect(deptTab).toBeInTheDocument();
    expect(shiftTab).toBeInTheDocument();

    fireEvent.click(deptTab);
    expect(screen.getByLabelText(/^department/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^designation/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/swipe card number/i), {
      target: { value: '11620670' },
    });

    fireEvent.click(shiftTab);
    expect(screen.getByLabelText(/shift type/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/1st weekly off/i)).toBeInTheDocument();

    // Return to Personal Details tab, fill contractor-required fields, and submit
    fireEvent.click(screen.getByRole('tab', { name: /personal details/i }));
    fireEvent.change(screen.getByLabelText(/^contractor/i), {
      target: { value: '1' },
    });
    fireEvent.change(screen.getByLabelText(/employee \/ user code/i), {
      target: { value: 'CON01' },
    });
    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Rameshbhai Solanki' },
    });
    fireEvent.change(screen.getByLabelText(/father's name/i), {
      target: { value: 'Bhikhabhai Solanki' },
    });
    fireEvent.change(screen.getByLabelText(/mobile number/i), {
      target: { value: '9876543210' },
    });

    fireEvent.click(screen.getAllByRole('button', { name: /create employee/i })[0]);

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: '03 - CONTRACTOR',
        contractorId: '1',
        employeeCode: 'CON01',
        userId: 'CON01',
        name: 'Rameshbhai Solanki',
        fatherName: 'Bhikhabhai Solanki',
        mobile: '9876543210',
      })
    );

    // Switching back to non-contractor restores personal & address fields
    fireEvent.change(screen.getByLabelText(/^category/i), {
      target: { value: '02 - PERMANENT' },
    });
    expect(
      await screen.findByLabelText(/date of birth/i)
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/permanent address/i)).toBeInTheDocument();
  });

  it('shows empty Department and Designation placeholders when Masters have no active records', () => {
    const emptyMasterOptions = {
      ...masterOptions,
      departments: [],
      designations: [],
    };
    const defaults = getNextEmployeeDefaults([], emptyMasterOptions);
    expect(defaults.departmentId).toBe('');
    expect(defaults.designationId).toBe('');

    render(
      <EmployeeFormView
        formData={defaults}
        masterOptions={emptyMasterOptions}
        mode="add"
        employees={[]}
        contractors={contractors}
        selectedId={null}
        isSaving={false}
        isDeleting={false}
        onSave={vi.fn()}
        onCancel={vi.fn()}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: /department & job/i }));
    expect(screen.getByLabelText(/^department/i)).toHaveValue('');
    expect(
      screen.getByRole('option', {
        name: /no active departments in department master/i,
      })
    ).toBeInTheDocument();
    const desigSelect = screen.getByLabelText(/^designation/i);
    expect(desigSelect).toHaveValue('');
    expect(
      screen.getByRole('option', {
        name: /no active designations in designation master/i,
      })
    ).toBeInTheDocument();
  });
});
