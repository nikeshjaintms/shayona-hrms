const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

const LOGO_PATH = path.resolve(__dirname, "../assets/shayona-logo.png");
const COMPANY_ADDRESS =
  "Plot No. 128/15, At & Pos. Vavli, Ta. Jambusar, Dist. Bharuch - 392150";
const PAGE_OPTIONS = {
  size: "A4",
  margins: { top: 32, bottom: 24, left: 42, right: 42 }
};

function formatMoney(value) {
  return `Rs. ${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(value || 0))}`;
}

function drawCellBox(
  doc,
  x,
  y,
  width,
  height,
  fillColor,
  strokeColor = "#cbd5e1"
) {
  if (fillColor) {
    doc.rect(x, y, width, height).fillAndStroke(fillColor, strokeColor);
  } else {
    doc
      .rect(x, y, width, height)
      .strokeColor(strokeColor)
      .lineWidth(0.75)
      .stroke();
  }
}

function drawStackedAmountTable(
  doc,
  {
    left,
    top,
    width,
    headerTitle,
    rows,
    totalLabel,
    totalAmount,
    netRow = null
  }
) {
  const headerHeight = 23;
  const rowHeight = 20;
  const totalHeight = 22;
  const netHeight = 24;
  const splitX = left + width * 0.72;
  const labelWidth = splitX - left - 18;
  const amountWidth = left + width - splitX - 18;

  // Header
  drawCellBox(doc, left, top, splitX - left, headerHeight, "#e6f2f6");
  drawCellBox(doc, splitX, top, left + width - splitX, headerHeight, "#e6f2f6");
  doc
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .fillColor("#0f172a")
    .text(headerTitle, left + 9, top + 7, { width: labelWidth, height: 12 })
    .text("Amount (INR)", splitX + 9, top + 7, {
      width: amountWidth,
      height: 12,
      align: "right"
    });

  let y = top + headerHeight;

  for (const item of rows) {
    drawCellBox(doc, left, y, splitX - left, rowHeight, "#ffffff");
    drawCellBox(doc, splitX, y, left + width - splitX, rowHeight, "#ffffff");
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor("#1e293b")
      .text(String(item.label || "-"), left + 9, y + 6, {
        width: labelWidth,
        height: 12,
        ellipsis: true
      })
      .text(formatMoney(item.amount), splitX + 9, y + 6, {
        width: amountWidth,
        height: 12,
        align: "right"
      });
    y += rowHeight;
  }

  // Total row
  drawCellBox(doc, left, y, splitX - left, totalHeight, "#f2f7f9");
  drawCellBox(doc, splitX, y, left + width - splitX, totalHeight, "#f2f7f9");
  doc
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .fillColor("#0f172a")
    .text(totalLabel, left + 9, y + 6.5, { width: labelWidth, height: 12 })
    .text(formatMoney(totalAmount), splitX + 9, y + 6.5, {
      width: amountWidth,
      height: 12,
      align: "right"
    });
  y += totalHeight;

  // Optional Net Pay row
  if (netRow) {
    drawCellBox(doc, left, y, splitX - left, netHeight, "#e6f4ea");
    drawCellBox(doc, splitX, y, left + width - splitX, netHeight, "#e6f4ea");
    doc
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .fillColor("#0f172a")
      .text(netRow.label, left + 9, y + 7, { width: labelWidth, height: 13 })
      .text(formatMoney(netRow.amount), splitX + 9, y + 7, {
        width: amountWidth,
        height: 13,
        align: "right"
      });
    y += netHeight;
  }

  return y;
}

function renderSalarySlipPage(doc, slip) {
  const pageWidth = doc.page.width;
  const left = 42;
  const contentWidth = pageWidth - left * 2;
  let y = 32;

  // Centered Company Logo
  if (fs.existsSync(LOGO_PATH)) {
    doc.image(LOGO_PATH, (pageWidth - 115) / 2, y, {
      fit: [115, 48],
      align: "center"
    });
    y += 54;
  }

  // Centered Company Name & Address
  const companyTitle = String(
    slip.companyName || "Shayona Glass Decor Pvt Ltd"
  ).toUpperCase();
  doc
    .font("Helvetica-Bold")
    .fontSize(14)
    .fillColor("#0f7a44")
    .text(companyTitle, left, y, {
      width: contentWidth,
      align: "center"
    });
  y += 18;

  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor("#475569")
    .text(COMPANY_ADDRESS, left, y, {
      width: contentWidth,
      align: "center"
    });
  y += 18;

  // Centered Salary Slip Title & Month
  doc
    .font("Helvetica-Bold")
    .fontSize(13)
    .fillColor("#1d70b8")
    .text("SALARY SLIP", left, y, {
      width: contentWidth,
      align: "center"
    });
  y += 17;

  doc
    .font("Helvetica-Bold")
    .fontSize(9.5)
    .fillColor("#1e293b")
    .text(slip.monthLabel || slip.salaryMonth || "", left, y, {
      width: contentWidth,
      align: "center"
    });
  y += 18;

  // Employee & Attendance Table (Project fields in shaded-label grid)
  const emp = slip.employee || {};
  const att = slip.attendance || {};
  const infoPairs = [
    [
      "Employee Name",
      emp.name || "-",
      "Salary Month",
      slip.monthLabel || slip.salaryMonth || "-"
    ],
    [
      "Employee Code",
      emp.employeeCode || "-",
      "Slip No.",
      slip.slipNumber || "-"
    ],
    [
      "Department",
      emp.departmentName || "-",
      "Pay Basis",
      `${att.payBasis || "Per Hour"} (${formatMoney(att.perHourCharge)}/hr)`
    ],
    [
      "Designation",
      emp.designationName || "-",
      "Present Days",
      String(att.presentDays ?? 0)
    ],
    [
      "Category",
      emp.contractorName
        ? `${emp.categoryName} (${emp.contractorName})`
        : emp.categoryName || "-",
      "Regular Hours",
      `${att.regularHours ?? 0} hrs`
    ],
    [
      "Swipe Card No.",
      emp.swipeCardNo || "-",
      "Overtime Hours",
      `${att.overtimeHours ?? 0} hrs`
    ],
    [
      "Joining Date",
      emp.joiningDate || "-",
      "Total Worked",
      `${att.workedHours ?? 0} hrs`
    ],
    ["PAN Number", emp.panNo || "-", "Status", slip.status || "-"]
  ];

  const halfW = contentWidth / 2;
  const labelW = 92;
  const valW = halfW - labelW;
  const infoRowH = 19;

  for (const [l1, v1, l2, v2] of infoPairs) {
    drawCellBox(doc, left, y, labelW, infoRowH, "#e6f2f6");
    drawCellBox(doc, left + labelW, y, valW, infoRowH, "#ffffff");
    drawCellBox(doc, left + halfW, y, labelW, infoRowH, "#e6f2f6");
    drawCellBox(doc, left + halfW + labelW, y, valW, infoRowH, "#ffffff");

    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor("#0f172a")
      .text(l1, left + 7, y + 6, { width: labelW - 14, height: 11 })
      .text(l2, left + halfW + 7, y + 6, { width: labelW - 14, height: 11 });

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#1e293b")
      .text(String(v1), left + labelW + 7, y + 6, {
        width: valW - 14,
        height: 11,
        ellipsis: true
      })
      .text(String(v2), left + halfW + labelW + 7, y + 6, {
        width: valW - 14,
        height: 11,
        ellipsis: true
      });

    y += infoRowH;
  }

  y += 14;

  // Stacked Earnings Table
  y = drawStackedAmountTable(doc, {
    left,
    top: y,
    width: contentWidth,
    headerTitle: "Earnings",
    rows: slip.earnings || [],
    totalLabel: "Total Earnings",
    totalAmount: slip.totals?.grossEarnings || 0
  });

  y += 12;

  // Stacked Deductions + Net Pay Table
  y = drawStackedAmountTable(doc, {
    left,
    top: y,
    width: contentWidth,
    headerTitle: "Deductions",
    rows: slip.deductions || [],
    totalLabel: "Total Deductions",
    totalAmount: slip.totals?.totalDeductions || 0,
    netRow: {
      label: "Net Pay",
      amount: slip.totals?.netSalary || 0
    }
  });

  y += 12;

  // Net Pay in Words
  doc
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .fillColor("#0f172a")
    .text("Net Pay in Words: ", left, y, { continued: true })
    .font("Helvetica")
    .fillColor("#1e293b")
    .text(slip.totals?.amountInWords || "-");

  // Signatures & Computer-Generated Note
  const sigLineY = Math.max(y + 52, doc.page.height - 96);
  const sigWidth = 150;
  const leftSigX = left + 34;
  const rightSigX = left + contentWidth - sigWidth - 34;

  doc
    .moveTo(leftSigX, sigLineY)
    .lineTo(leftSigX + sigWidth, sigLineY)
    .strokeColor("#475569")
    .lineWidth(0.75)
    .stroke();
  doc
    .moveTo(rightSigX, sigLineY)
    .lineTo(rightSigX + sigWidth, sigLineY)
    .strokeColor("#475569")
    .lineWidth(0.75)
    .stroke();

  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor("#475569")
    .text("Employee Signature", leftSigX, sigLineY + 6, {
      width: sigWidth,
      align: "center"
    })
    .text("Authorized Signatory", rightSigX, sigLineY + 6, {
      width: sigWidth,
      align: "center"
    });

  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor("#64748b")
    .text("This is a computer-generated salary slip.", left, sigLineY + 32, {
      width: contentWidth,
      align: "center"
    });
}

function generateMonthlySalarySlipsPdf(slips) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument(PAGE_OPTIONS);
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    slips.forEach((slip, idx) => {
      if (idx > 0) doc.addPage(PAGE_OPTIONS);
      renderSalarySlipPage(doc, slip);
    });

    doc.end();
  });
}

function generateSalarySlipPdf(slip) {
  return generateMonthlySalarySlipsPdf([slip]);
}

module.exports = {
  generateSalarySlipPdf,
  generateMonthlySalarySlipsPdf
};
