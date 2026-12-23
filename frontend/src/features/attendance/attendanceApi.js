import { baseApi } from "@/services/baseApi";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";

async function triggerBlobDownload(url, fallbackError, filename) {
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) {
    let message = fallbackError;
    try {
      const errJson = await response.json();
      if (errJson?.message) message = errJson.message;
    } catch {
      // keep fallback error message
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function downloadAttendanceWorkbookFile({ date }) {
  return triggerBlobDownload(
    `${API_BASE_URL}/api/attendance/template?date=${encodeURIComponent(date)}`,
    "Unable to download the attendance workbook.",
    `attendance-template-${date}.xlsx`,
  );
}

export async function downloadPeriodicAttendanceReportFile({
  fromDate,
  toDate,
  department = "",
  employeeId = "",
  employeeCode = "",
}) {
  const params = new URLSearchParams({ fromDate, toDate });
  if (department && department !== "ALL") {
    params.set("department", department);
  }
  if (employeeId) {
    params.set("employeeId", String(employeeId));
  }

  const safeCode = employeeCode
    ? `-${String(employeeCode).replace(/[^A-Za-z0-9_-]/g, "")}`
    : "";
  const rangeSuffix =
    fromDate === toDate ? fromDate : `${fromDate}_to_${toDate}`;

  return triggerBlobDownload(
    `${API_BASE_URL}/api/attendance/periodic-report/pdf?${params.toString()}`,
    "Unable to download the periodic attendance report.",
    `Periodic-Report${safeCode}-${rangeSuffix}.pdf`,
  );
}

export const attendanceApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyAttendance: builder.query({
      query: ({ month } = {}) => {
        const params = new URLSearchParams();
        if (month) params.set("month", month);
        const qs = params.toString();
        return `/api/attendance/me${qs ? `?${qs}` : ""}`;
      },
      providesTags: ["Attendance"],
    }),

    getAttendance: builder.query({
      query: ({ date, search, page, limit }) => {
        const params = new URLSearchParams({
          date,
          page: String(page),
          limit: String(limit),
        });
        if (search) params.set("search", search);
        return `/api/attendance?${params.toString()}`;
      },
      providesTags: ["Attendance"],
    }),

    getAttendancePunches: builder.query({
      query: ({ employeeId, date }) => {
        const params = new URLSearchParams({ employeeId, date });
        return `/api/attendance/punches?${params.toString()}`;
      },
      providesTags: ["Attendance"],
    }),

    importAttendanceWorkbook: builder.mutation({
      query: ({ file }) => {
        const body = new FormData();
        body.append("attendanceWorkbook", file);
        return {
          url: "/api/attendance/import-workbook",
          method: "POST",
          body,
        };
      },
      invalidatesTags: ["Attendance", "Roster", "Salary"],
    }),

    createManualAttendance: builder.mutation({
      query: (body) => ({
        url: "/api/attendance/manual",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Attendance", "Roster", "Salary"],
    }),

    updateAttendancePunch: builder.mutation({
      query: ({ punchId, ...body }) => ({
        url: `/api/attendance/punches/${encodeURIComponent(punchId)}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Attendance", "Roster", "Salary"],
    }),

    deleteAttendancePunch: builder.mutation({
      query: (punchId) => ({
        url: `/api/attendance/punches/${encodeURIComponent(punchId)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Attendance", "Roster", "Salary"],
    }),

    deleteAttendancePunchPair: builder.mutation({
      query: ({ punchInId, punchOutId }) => {
        const params = new URLSearchParams({ punchInId, punchOutId });
        return {
          url: `/api/attendance/punches/pair?${params.toString()}`,
          method: "DELETE",
        };
      },
      invalidatesTags: ["Attendance", "Roster", "Salary"],
    }),

    deleteAttendancePunches: builder.mutation({
      query: ({ employeeId, date }) => {
        const params = new URLSearchParams({ employeeId, date });
        return {
          url: `/api/attendance/punches?${params.toString()}`,
          method: "DELETE",
        };
      },
      invalidatesTags: ["Attendance", "Roster", "Salary"],
    }),
  }),
});

export const {
  useGetMyAttendanceQuery,
  useGetAttendanceQuery,
  useGetAttendancePunchesQuery,
  useImportAttendanceWorkbookMutation,
  useCreateManualAttendanceMutation,
  useUpdateAttendancePunchMutation,
  useDeleteAttendancePunchMutation,
  useDeleteAttendancePunchPairMutation,
  useDeleteAttendancePunchesMutation,
} = attendanceApi;
