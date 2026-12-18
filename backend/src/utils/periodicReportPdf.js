const PDFDocument = require("pdfkit");

const PAGE_OPTIONS = {
  size: "A4",
  margins: { top: 36, bottom: 16, left: 36, right: 36 }
};
const LEFT_X = 36;
const CONTENT_WIDTH = 523.28; // A4 width (595.28) - 2 * 36
const HEADER_ROW_HEIGHT = 24;
const DATA_ROW_HEIGHT = 20;
const TOTAL_ROW_HEIGHT = 24;
const FOOTER_RESERVE = 56;

const COLUMNS = [
  { key: "dateTm", label: "DateTm", width: 62, align: "left", padX: 6 },
  { key: "inTime", label: "InTime", width: 44, align: "center", padX: 4 },
  { key: "outTime", label: "OutTime", width: 46, align: "center", padX: 4 },
  { key: "shift", label: "Shift", width: 112, align: "center", padX: 4 },
  { key: "inDate", label: "Indate", width: 62, align: "center", padX: 4 },
  { key: "outDate", label: "OutDate", width: 62, align: "center", padX: 4 },
  { key: "wrkHrs", label: "WrkHrs", width: 50, align: "right", padX: 6 },
  { key: "status", label: "Status", width: 85.28, align: "center", padX: 4 }
];

function getColumnOffsets() {
  let cursor = LEFT_X;
  return COLUMNS.map((col) => {
    const entry = { ...col, x: cursor };
    cursor += col.width;
    return entry;
  });
}

const COLUMN_LAYOUT = getColumnOffsets();

function drawPageHeader(doc, report) {
  const rightEdge = LEFT_X + CONTENT_WIDTH;
  const companyTitle = String(
    report.companyName || "Shayona Glass Decor Pvt Ltd"
  ).toUpperCase();

  doc
    .font("Helvetica-Bold")
    .fontSize(13.5)
    .fillColor("#000000")
    .text(companyTitle, LEFT_X, 36, {
      width: CONTENT_WIDTH * 0.62,
      height: 16,
      ellipsis: true
    });

  doc
    .font("Helvetica-Bold")
    .fontSize(11.5)
    .fillColor("#000000")
    .text("PERIODIC REPORT", LEFT_X + CONTENT_WIDTH * 0.62, 37, {
      width: CONTENT_WIDTH * 0.38,
      height: 15,
      align: "right"
    });

  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor("#404040")
    .text("Attendance Periodic Summary", LEFT_X, 55, {
      width: CONTENT_WIDTH * 0.5,
      height: 12
    });

  const periodText =
    report.fromDateDmy && report.toDateDmy
      ? `Period: ${report.fromDateDmy} to ${report.toDateDmy}`
      : "";
  if (periodText) {
    doc
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .fillColor("#000000")
      .text(periodText, LEFT_X + CONTENT_WIDTH * 0.5, 55, {
        width: CONTENT_WIDTH * 0.5,
        height: 12,
        align: "right"
      });
  }

  doc
    .moveTo(LEFT_X, 71)
    .lineTo(rightEdge, 71)
    .strokeColor("#000000")
    .lineWidth(1.25)
    .stroke();

  const boxTop = 80;
  const boxHeight = 46;
  doc
    .rect(LEFT_X, boxTop, CONTENT_WIDTH, boxHeight)
    .fillAndStroke("#f5f5f5", "#404040");

  doc
    .moveTo(LEFT_X, boxTop + 23)
    .lineTo(rightEdge, boxTop + 23)
    .strokeColor("#d4d4d4")
    .lineWidth(0.5)
    .stroke();

  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor("#404040")
    .text("EmpCode:", LEFT_X + 10, boxTop + 7, { width: 50, height: 12 })
    .font("Helvetica-Bold")
    .fillColor("#000000")
    .text(report.employee.employeeCode || "-", LEFT_X + 60, boxTop + 7, {
      width: 90,
      height: 12,
      ellipsis: true
    })
    .font("Helvetica")
    .fillColor("#404040")
    .text("EmpName:", LEFT_X + 160, boxTop + 7, { width: 52, height: 12 })
    .font("Helvetica-Bold")
    .fillColor("#000000")
    .text(
      String(report.employee.name || "-").toUpperCase(),
      LEFT_X + 214,
      boxTop + 7,
      {
        width: CONTENT_WIDTH - 224,
        height: 12,
        ellipsis: true
      }
    );

  const deptText = report.employee.departmentName || "-";
  const daysCount = Array.isArray(report.rows) ? report.rows.length : 0;

  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor("#404040")
    .text("Department:", LEFT_X + 10, boxTop + 29, {
      width: 58,
      height: 12
    })
    .font("Helvetica-Bold")
    .fillColor("#000000")
    .text(deptText, LEFT_X + 70, boxTop + 29, {
      width: 140,
      height: 12,
      ellipsis: true
    })
    .font("Helvetica")
    .fillColor("#404040")
    .text("Present Days:", LEFT_X + 225, boxTop + 29, {
      width: 64,
      height: 12
    })
    .font("Helvetica-Bold")
    .fillColor("#000000")
    .text(String(daysCount), LEFT_X + 291, boxTop + 29, {
      width: 40,
      height: 12
    })
    .font("Helvetica")
    .fillColor("#404040")
    .text("Total WrkHrs:", LEFT_X + 365, boxTop + 29, {
      width: 64,
      height: 12
    })
    .font("Helvetica-Bold")
    .fillColor("#000000")
    .text(report.totalWrkHrs || "00:00", LEFT_X + 431, boxTop + 29, {
      width: CONTENT_WIDTH - 441,
      height: 12,
      align: "right"
    });

  return boxTop + boxHeight + 12;
}

function drawTableHeader(doc, y) {
  const rightEdge = LEFT_X + CONTENT_WIDTH;
  doc
    .rect(LEFT_X, y, CONTENT_WIDTH, HEADER_ROW_HEIGHT)
    .fillAndStroke("#e6e6e6", "#000000");

  for (let i = 1; i < COLUMN_LAYOUT.length; i += 1) {
    const col = COLUMN_LAYOUT[i];
    doc
      .moveTo(col.x, y)
      .lineTo(col.x, y + HEADER_ROW_HEIGHT)
      .strokeColor("#b3b3b3")
      .lineWidth(0.5)
      .stroke();
  }

  doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#000000");
  for (const col of COLUMN_LAYOUT) {
    doc.text(col.label, col.x + col.padX, y + 8, {
      width: col.width - col.padX * 2,
      height: 12,
      align: col.align
    });
  }

  doc
    .moveTo(LEFT_X, y + HEADER_ROW_HEIGHT)
    .lineTo(rightEdge, y + HEADER_ROW_HEIGHT)
    .strokeColor("#000000")
    .lineWidth(0.75)
    .stroke();

  return y + HEADER_ROW_HEIGHT;
}

function drawDataRow(doc, y, row, rowIndex) {
  const fillColor = rowIndex % 2 === 1 ? "#f9f9f9" : "#ffffff";
  doc.rect(LEFT_X, y, CONTENT_WIDTH, DATA_ROW_HEIGHT).fill(fillColor);

  doc
    .rect(LEFT_X, y, CONTENT_WIDTH, DATA_ROW_HEIGHT)
    .strokeColor("#808080")
    .lineWidth(0.5)
    .stroke();

  for (let i = 1; i < COLUMN_LAYOUT.length; i += 1) {
    const col = COLUMN_LAYOUT[i];
    doc
      .moveTo(col.x, y)
      .lineTo(col.x, y + DATA_ROW_HEIGHT)
      .strokeColor("#e0e0e0")
      .lineWidth(0.5)
      .stroke();
  }

  for (const col of COLUMN_LAYOUT) {
    const rawValue = row[col.key] || "";
    const text = rawValue ? String(rawValue) : col.key === "status" ? "" : "-";
    if (!text) continue;
    doc
      .font(col.key === "wrkHrs" ? "Helvetica-Bold" : "Helvetica")
      .fontSize(8)
      .fillColor("#000000")
      .text(text, col.x + col.padX, y + 6.5, {
        width: col.width - col.padX * 2,
        height: 11,
        align: col.align,
        ellipsis: true
      });
  }

  return y + DATA_ROW_HEIGHT;
}

function drawTotalRow(doc, y, report) {
  doc
    .rect(LEFT_X, y, CONTENT_WIDTH, TOTAL_ROW_HEIGHT)
    .fillAndStroke("#ebebeb", "#000000");

  const wrkCol = COLUMN_LAYOUT.find((col) => col.key === "wrkHrs");
  const statusCol = COLUMN_LAYOUT.find((col) => col.key === "status");
  const labelSpanWidth = wrkCol.x - LEFT_X;

  doc
    .moveTo(wrkCol.x, y)
    .lineTo(wrkCol.x, y + TOTAL_ROW_HEIGHT)
    .strokeColor("#808080")
    .lineWidth(0.5)
    .stroke();
  doc
    .moveTo(statusCol.x, y)
    .lineTo(statusCol.x, y + TOTAL_ROW_HEIGHT)
    .strokeColor("#808080")
    .lineWidth(0.5)
    .stroke();

  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor("#000000")
    .text("Total Worked Hours", LEFT_X + 8, y + 7.5, {
      width: labelSpanWidth - 16,
      height: 12,
      align: "right"
    });

  doc
    .font("Helvetica-Bold")
    .fontSize(9.5)
    .fillColor("#000000")
    .text(report.totalWrkHrs || "00:00", wrkCol.x + wrkCol.padX, y + 7, {
      width: wrkCol.width - wrkCol.padX * 2,
      height: 12,
      align: "right"
    });

  const dayCount = Array.isArray(report.rows) ? report.rows.length : 0;
  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor("#404040")
    .text(
      `${dayCount} ${dayCount === 1 ? "day" : "days"}`,
      statusCol.x + statusCol.padX,
      y + 8,
      {
        width: statusCol.width - statusCol.padX * 2,
        height: 11,
        align: "center"
      }
    );

  return y + TOTAL_ROW_HEIGHT;
}

function drawPageFooter(doc, pageNumber) {
  const footerY = doc.page.height - 34;
  doc
    .moveTo(LEFT_X, footerY - 6)
    .lineTo(LEFT_X + CONTENT_WIDTH, footerY - 6)
    .strokeColor("#cccccc")
    .lineWidth(0.5)
    .stroke();

  doc
    .font("Helvetica")
    .fontSize(7.5)
    .fillColor("#595959")
    .text("Generated by Shayona Glass Decor HRMS", LEFT_X, footerY, {
      width: CONTENT_WIDTH * 0.6,
      height: 11
    })
    .text(`Page ${pageNumber}`, LEFT_X + CONTENT_WIDTH * 0.6, footerY, {
      width: CONTENT_WIDTH * 0.4,
      height: 11,
      align: "right"
    });
}

function renderEmployeePeriodicReport(doc, report, pageState) {
  let y = drawPageHeader(doc, report);
  y = drawTableHeader(doc, y);

  report.rows.forEach((row, index) => {
    if (y + DATA_ROW_HEIGHT > doc.page.height - FOOTER_RESERVE) {
      drawPageFooter(doc, pageState.current);
      doc.addPage(PAGE_OPTIONS);
      pageState.current += 1;
      y = drawPageHeader(doc, report);
      y = drawTableHeader(doc, y);
    }
    y = drawDataRow(doc, y, row, index);
  });

  if (y + TOTAL_ROW_HEIGHT > doc.page.height - FOOTER_RESERVE) {
    drawPageFooter(doc, pageState.current);
    doc.addPage(PAGE_OPTIONS);
    pageState.current += 1;
    y = drawPageHeader(doc, report);
    y = drawTableHeader(doc, y);
  }

  drawTotalRow(doc, y, report);
  drawPageFooter(doc, pageState.current);
}

function generatePeriodicAttendanceReportPdf(reports) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument(PAGE_OPTIONS);
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const pageState = { current: 1 };
    reports.forEach((report, index) => {
      if (index > 0) {
        doc.addPage(PAGE_OPTIONS);
        pageState.current += 1;
      }
      renderEmployeePeriodicReport(doc, report, pageState);
    });

    doc.end();
  });
}

module.exports = {
  generatePeriodicAttendanceReportPdf
};
