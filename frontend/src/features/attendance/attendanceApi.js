import { baseApi } from "@/services/baseApi";

export const attendanceApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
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

    downloadAttendanceWorkbook: builder.mutation({
      query: ({ date }) => ({
        url: `/api/attendance/template?date=${encodeURIComponent(date)}`,
        responseHandler: (response) => response.blob(),
      }),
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
      invalidatesTags: ["Attendance", "Roster"],
    }),

    createManualAttendance: builder.mutation({
      query: (body) => ({
        url: "/api/attendance/manual",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Attendance", "Roster"],
    }),

    updateAttendancePunch: builder.mutation({
      query: ({ punchId, ...body }) => ({
        url: `/api/attendance/punches/${encodeURIComponent(punchId)}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Attendance", "Roster"],
    }),

    deleteAttendancePunch: builder.mutation({
      query: (punchId) => ({
        url: `/api/attendance/punches/${encodeURIComponent(punchId)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Attendance", "Roster"],
    }),

    deleteAttendancePunchPair: builder.mutation({
      query: ({ punchInId, punchOutId }) => {
        const params = new URLSearchParams({ punchInId, punchOutId });
        return {
          url: `/api/attendance/punches/pair?${params.toString()}`,
          method: "DELETE",
        };
      },
      invalidatesTags: ["Attendance", "Roster"],
    }),

    deleteAttendancePunches: builder.mutation({
      query: ({ employeeId, date }) => {
        const params = new URLSearchParams({ employeeId, date });
        return {
          url: `/api/attendance/punches?${params.toString()}`,
          method: "DELETE",
        };
      },
      invalidatesTags: ["Attendance", "Roster"],
    }),
  }),
});

export const {
  useGetAttendanceQuery,
  useGetAttendancePunchesQuery,
  useDownloadAttendanceWorkbookMutation,
  useImportAttendanceWorkbookMutation,
  useCreateManualAttendanceMutation,
  useUpdateAttendancePunchMutation,
  useDeleteAttendancePunchMutation,
  useDeleteAttendancePunchPairMutation,
  useDeleteAttendancePunchesMutation,
} = attendanceApi;
