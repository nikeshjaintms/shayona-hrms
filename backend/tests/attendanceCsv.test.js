const { parseCsv, parsePunchDateTime } = require("../src/utils/attendanceCsv");

describe("Attendance CSV parsing", () => {
  it("parses quoted headers, escaped quotes, commas, and CRLF rows", () => {
    const parsed = parseCsv(
      '\uFEFF"Badge, Number","Punch Time","Note"\r\n"0012","2026-12-01 08:15","door, ""north"""'
    );

    expect(parsed.headers).toEqual(["Badge, Number", "Punch Time", "Note"]);
    expect(parsed.records).toEqual([
      {
        rowNumber: 2,
        values: ["0012", "2026-12-01 08:15", 'door, "north"']
      }
    ]);
  });

  it("rejects malformed, duplicate-header, and mismatched-column CSV input", () => {
    expect(() => parseCsv("Badge,Time\n0012")).toThrow("expected 2");
    expect(() => parseCsv("Badge,Badge\n0012,0012")).toThrow(
      "headers must be unique"
    );
    expect(() => parseCsv('Badge,Time\n0012,"unfinished')).toThrow(
      "unclosed quoted field"
    );
  });

  it("parses explicit YMD, DMY, and MDY timestamp formats strictly", () => {
    expect(parsePunchDateTime("2026-12-01T08:15", "YMD")).toBe(
      "2026-12-01 08:15:00"
    );
    expect(parsePunchDateTime("01/12/2026 08:15:30", "DMY")).toBe(
      "2026-12-01 08:15:30"
    );
    expect(parsePunchDateTime("12/01/2026 08:15:30", "MDY")).toBe(
      "2026-12-01 08:15:30"
    );
    expect(parsePunchDateTime("2026-02-30 08:15", "YMD")).toBeNull();
    expect(parsePunchDateTime("01/12/2026 25:15", "DMY")).toBeNull();
    expect(parsePunchDateTime("2026-12-01 08:15", "MDY")).toBeNull();
  });
});
