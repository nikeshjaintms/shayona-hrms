import { contractorSchema } from '@/features/contractors/contractorSchema';
import { employeeSchema } from '@/features/employees/employeeSchema';

function makeValidContractor(overrides = {}) {
  return {
    contractorCode: 'CON-001',
    status: 'Active',
    contractorName: 'Shree Sai Manpower Services',
    contactPerson: 'Rameshbhai Patel',
    mobile: '9876543210',
    email: 'sai@example.com',
    gstNo: '24AABCS1429B1Z5',
    address: 'Plot 14, GIDC Pandesara, Surat',
    ...overrides,
  };
}

function makeValidEmployee(overrides = {}) {
  return {
    employeeCode: '0001',
    codeAlias: 'EMP1',
    name: 'Kiranbhai Patel',
    fatherName: 'Manubhai Patel',
    dateOfBirth: '1995-05-15',
    sex: 'M',
    email: 'kiran@shayonaglass.com',
    mobile: '9898012345',
    qualification: 'B.Com',
    aadhaarNo: '123456789012',
    panNo: 'ABCDE1234F',
    permanentAddress: '12 Ring Road, Surat',
    localAddress: '12 Ring Road, Surat',
    state: 'Gujarat',
    city: 'Surat',
    pin: '395006',
    experienceHistory: '5 Years',
    companyId: '01 - Shayona Glass Decor Pvt Ltd',
    departmentId: '01 - STAFF',
    designationId: '01 - STAFF',
    categoryId: '02 - PERMANENT',
    contractorId: '',
    status: 'Active',
    userId: '00000001',
    swipeCardNo: '11620670',
    joiningDate: '2022-04-01',
    resignDate: '',
    otAllowed: 'Y',
    entryRequired: '2',
    shiftType: 'F',
    shift1: 'NA',
    weeklyOff1: 'SUN',
    weeklyOff2: 'SUN',
    ...overrides,
  };
}

describe('Validation Schemas (Zod)', () => {
  it('validates contractorSchema required fields and Indian formats', () => {
    expect(contractorSchema.safeParse(makeValidContractor()).success).toBe(true);

    const badGst = contractorSchema.safeParse(
      makeValidContractor({ gstNo: 'INVALIDGST' })
    );
    expect(badGst.success).toBe(false);
    expect(badGst.error.issues[0].path).toContain('gstNo');

    const badMobile = contractorSchema.safeParse(
      makeValidContractor({ mobile: '1234567890' })
    );
    expect(badMobile.success).toBe(false);
    expect(badMobile.error.issues[0].path).toContain('mobile');
  });

  it('validates employeeSchema formats and cross-field rules', () => {
    expect(employeeSchema.safeParse(makeValidEmployee()).success).toBe(true);

    const badPan = employeeSchema.safeParse(
      makeValidEmployee({ panNo: '12345' })
    );
    expect(badPan.success).toBe(false);
    expect(badPan.error.issues[0].path).toContain('panNo');

    const joinBeforeDob = employeeSchema.safeParse(
      makeValidEmployee({ dateOfBirth: '1995-05-15', joiningDate: '1994-01-01' })
    );
    expect(joinBeforeDob.success).toBe(false);
    expect(joinBeforeDob.error.issues.some((i) => i.path.includes('joiningDate'))).toBe(true);

    const resignedNoDate = employeeSchema.safeParse(
      makeValidEmployee({ status: 'Resigned', resignDate: '' })
    );
    expect(resignedNoDate.success).toBe(false);
    expect(resignedNoDate.error.issues.some((i) => i.path.includes('resignDate'))).toBe(true);

    const contractorMissing = employeeSchema.safeParse(
      makeValidEmployee({ categoryId: '03 - CONTRACTOR', contractorId: '' })
    );
    expect(contractorMissing.success).toBe(false);
    expect(
      contractorMissing.error.issues.some((i) => i.path.includes('contractorId'))
    ).toBe(true);

    const minimalContractor = employeeSchema.safeParse({
      employeeCode: 'CON01',
      codeAlias: '',
      name: 'Rameshbhai Solanki',
      fatherName: 'Bhikhabhai Solanki',
      dateOfBirth: '',
      sex: '',
      email: '',
      mobile: '9876543210',
      qualification: '',
      aadhaarNo: '',
      panNo: '',
      permanentAddress: '',
      localAddress: '',
      state: '',
      city: '',
      pin: '',
      experienceHistory: '',
      companyId: '01 - Shayona Glass Decor Pvt Ltd',
      departmentId: '01 - STAFF',
      designationId: '01 - STAFF',
      categoryId: '03 - CONTRACTOR',
      contractorId: '1',
      status: 'Active',
      swipeCardNo: '11620670',
      joiningDate: '2026-12-16',
      resignDate: '',
      otAllowed: 'Y',
      entryRequired: '2',
      shiftType: 'F',
      shift1: 'NA',
      weeklyOff1: 'SUN',
      weeklyOff2: '',
    });
    expect(minimalContractor.success).toBe(true);

    const contractorMissingSwipe = employeeSchema.safeParse({
      employeeCode: 'CON02',
      codeAlias: '',
      name: 'Rameshbhai Solanki',
      fatherName: 'Bhikhabhai Solanki',
      dateOfBirth: '',
      sex: '',
      email: '',
      mobile: '9876543210',
      qualification: '',
      aadhaarNo: '',
      panNo: '',
      permanentAddress: '',
      localAddress: '',
      state: '',
      city: '',
      pin: '',
      experienceHistory: '',
      companyId: '01 - Shayona Glass Decor Pvt Ltd',
      departmentId: '01 - STAFF',
      designationId: '01 - STAFF',
      categoryId: '03 - CONTRACTOR',
      contractorId: '1',
      status: 'Active',
      swipeCardNo: '',
      joiningDate: '2026-12-16',
      resignDate: '',
      otAllowed: 'Y',
      entryRequired: '2',
      shiftType: 'F',
      shift1: 'NA',
      weeklyOff1: 'SUN',
      weeklyOff2: '',
    });
    expect(contractorMissingSwipe.success).toBe(false);
    expect(
      contractorMissingSwipe.error.issues.some((i) => i.path.includes('swipeCardNo'))
    ).toBe(true);

    const contractorMissingMobile = employeeSchema.safeParse({
      employeeCode: 'CON02',
      codeAlias: '',
      name: 'Rameshbhai Solanki',
      fatherName: 'Bhikhabhai Solanki',
      dateOfBirth: '',
      sex: '',
      email: '',
      mobile: '',
      qualification: '',
      aadhaarNo: '',
      panNo: '',
      permanentAddress: '',
      localAddress: '',
      state: '',
      city: '',
      pin: '',
      experienceHistory: '',
      companyId: '01 - Shayona Glass Decor Pvt Ltd',
      departmentId: '01 - STAFF',
      designationId: '01 - STAFF',
      categoryId: '03 - CONTRACTOR',
      contractorId: '1',
      status: 'Active',
      swipeCardNo: '11620670',
      joiningDate: '2026-12-16',
      resignDate: '',
      otAllowed: 'Y',
      entryRequired: '2',
      shiftType: 'F',
      shift1: 'NA',
      weeklyOff1: 'SUN',
      weeklyOff2: '',
    });
    expect(contractorMissingMobile.success).toBe(false);
    expect(
      contractorMissingMobile.error.issues.some((i) => i.path.includes('mobile'))
    ).toBe(true);
  });
});
