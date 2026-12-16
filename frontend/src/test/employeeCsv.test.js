import { buildErrorCsvLines, parseEmployeeCsv } from '@/features/employees/employeeCsv';

describe('employeeCsv Excel parsing and error export', () => {
  it('normalizes Excel-formatted CSV rows (leading zeros, scientific Aadhaar, DD-MM-YY dates, BOM)', () => {
    const sampleCsv = `\uFEFFemployeeCode,name,fatherName,dateOfBirth,sex,email,qualification,permanentAddress,localAddress,state,city,pin,mobile,experienceHistory,aadhaarNo,panNo,companyId,departmentId,designationId,categoryId,contractorId,contractorName,otAllowed,swipeCardNo,joiningDate,resignDate,entryRequired,status,userId,shiftType,shift1,weeklyOff1,weeklyOff2,showOvertime
1,SACHIN THAKORBHAI PATEL,THAKORBHAI PATEL,30-09-01,F,support@rssolutionsindia.com,B.Com,"Surat, Gujarat","Surat, Gujarat",Gujarat,Surat,395006,9876543210,5 Years,4.03312E+11,ABCDE1234F,01 - Shayona Glass Decor Pvt Ltd,01 - STAFF,01 - STAFF,03 - CONTRACTOR,1,Shree Sai Manpower Services,Y,11620670,01-01-11,,2,Active,1,F,NA,SUN,SUN,TRUE`;

    const rows = parseEmployeeCsv(sampleCsv);
    expect(rows).toHaveLength(1);
    expect(rows[0].employeeCode).toBe('0001');
    expect(rows[0].userId).toBe('0001');
    expect(rows[0].dateOfBirth).toBe('2001-09-30');
    expect(rows[0].joiningDate).toBe('2011-01-01');
    expect(rows[0].aadhaarNo).toBe('403312000000');
    expect(rows[0].showOvertime).toBe(true);
  });

  it('generates Excel error CSV lines containing only invalid rows with importRow & importError', () => {
    const lines = buildErrorCsvLines([
      {
        rowNumber: 2,
        error: 'Aadhaar Number must be exactly 12 digits',
        rawRow: {
          employeeCode: '0004',
          name: 'SAKSHI PATEL',
          aadhaarNo: '4033210000000',
        },
      },
    ]);

    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^importRow,importError,employeeCode,/);
    expect(lines[1]).toContain('2,Aadhaar Number must be exactly 12 digits,0004,SAKSHI PATEL');
  });
});
