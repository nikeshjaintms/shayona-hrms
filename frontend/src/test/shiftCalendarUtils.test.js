import {
  buildRosterLookupMap,
  getEmployeeShiftForDate,
  getMonthCalendarCells,
  getMonthDates,
  getRecordedShiftForDate,
  groupRostersByDate,
  parseIsoDateLocal,
  toIsoDateString,
} from '@/features/rosters/shiftCalendarUtils';

describe('shiftCalendarUtils', () => {
  it('formats and parses local ISO dates cleanly', () => {
    const dt = parseIsoDateLocal('2026-12-15');
    expect(dt.getFullYear()).toBe(2026);
    expect(dt.getMonth()).toBe(11);
    expect(dt.getDate()).toBe(15);
    expect(toIsoDateString(dt)).toBe('2026-12-15');
  });

  it('builds month dates and full 7-column calendar cells', () => {
    const dates = getMonthDates(2026, 11);
    expect(dates).toHaveLength(31);

    const cells = getMonthCalendarCells(2026, 11);
    expect(cells.length % 7).toBe(0);
    expect(cells.filter((c) => c.inMonth)).toHaveLength(31);
  });

  it('resolves overrides, weekly off, Saturday rules, and inactive status', () => {
    const employee = {
      id: '10',
      status: 'Active',
      shiftType: 'R',
      shift1: 'Morning (06:00 - 14:00)',
      weeklyOff1: 'SUN',
      weeklyOff2: 'NONE',
      saturdayOff: [2],
      saturdayHalfDay: [1],
      joiningDateEnabled: true,
      joiningDate: '2026-01-01',
    };

    const rosterMap = buildRosterLookupMap([
      {
        id: '99',
        employeeId: '10',
        date: '2026-12-08',
        shiftKey: 'night',
        shiftType: 'R',
        note: 'Night rotation',
      },
    ]);

    // First Saturday (Dec 5, 2026) -> Saturday Half Day
    const firstSat = getEmployeeShiftForDate(
      employee,
      parseIsoDateLocal('2026-12-05'),
      rosterMap
    );
    expect(firstSat.key).toBe('half');
    expect(firstSat.isWorking).toBe(true);

    // Sunday (Dec 6, 2026) -> Weekly Off
    const sunday = getEmployeeShiftForDate(
      employee,
      parseIsoDateLocal('2026-12-06'),
      rosterMap
    );
    expect(sunday.key).toBe('off');
    expect(sunday.isWorking).toBe(false);

    // Override date (Dec 8, 2026) -> Night override
    const overrideDay = getEmployeeShiftForDate(
      employee,
      parseIsoDateLocal('2026-12-08'),
      rosterMap
    );
    expect(overrideDay.key).toBe('night');
    expect(overrideDay.isOverride).toBe(true);

    // Second Saturday (Dec 12, 2026) -> Saturday Full Off
    const secondSat = getEmployeeShiftForDate(
      employee,
      parseIsoDateLocal('2026-12-12'),
      rosterMap
    );
    expect(secondSat.key).toBe('off');

    // Regular Monday (Dec 7, 2026) -> Base Morning Shift
    const normalDay = getEmployeeShiftForDate(
      employee,
      parseIsoDateLocal('2026-12-07'),
      rosterMap
    );
    expect(normalDay.key).toBe('morning');
    expect(normalDay.isWorking).toBe(true);

    // Inactive employee -> inactive
    const inactiveShift = getEmployeeShiftForDate(
      { ...employee, status: 'Inactive' },
      parseIsoDateLocal('2026-12-07'),
      rosterMap
    );
    expect(inactiveShift.key).toBe('inactive');
    expect(inactiveShift.isWorking).toBe(false);
  });

  it('returns null for dates without recorded backend roster data', () => {
    const rosters = [
      {
        id: '99',
        employeeId: '10',
        date: '2026-03-10',
        shiftKey: 'morning',
        shiftType: 'R',
        note: 'Morning shift',
      },
    ];
    const rosterMap = buildRosterLookupMap(rosters);
    const byDate = groupRostersByDate(rosters);

    expect(
      getRecordedShiftForDate('10', parseIsoDateLocal('2026-03-10'), rosterMap)?.key
    ).toBe('morning');
    expect(
      getRecordedShiftForDate('10', parseIsoDateLocal('2026-03-11'), rosterMap)
    ).toBeNull();
    expect(byDate.get('2026-03-10')).toHaveLength(1);
    expect(byDate.get('2026-03-11')).toBeUndefined();
  });
});
