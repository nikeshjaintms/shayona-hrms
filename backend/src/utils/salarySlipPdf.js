const PDFDocument = require("pdfkit");

function formatMoney(value) {
  return `Rs. ${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(value || 0))}`;
}

function drawKeyValueRow(doc, x, y, labelWidth, valueWidth, label, value) {
  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor("#64748b")
    .text(label, x, y, { width: labelWidth });
  doc
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .fillColor("#0f172a")
    .text(value || "-", x + labelWidth, y, { width: valueWidth });
}

function renderSalarySlipPage(doc, slip) {
  const pageWidth = doc.page.width;
  const left = 40;
  const contentWidth = pageWidth - 80;

  // Top Shayona accent bar
  const third = contentWidth / 3;
  doc.rect(left, 34, third, 4).fill("#00A3CC");
  doc.rect(left + third, 34, third, 4).fill("#10B981");
  doc.rect(left + third * 2, 34, third, 4).fill("#D946EF");

  // Header
  doc
    .font("Helvetica-Bold")
    .fontSize(16)
    .fillColor("#0f172a")
    .text(
      String(slip.companyName || "Shayona Glass Decor Pvt Ltd").toUpperCase(),
      left,
      48,
      {
        width: contentWidth * 0.68
      }
    );

  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .fillColor("#007a99")
    .text("SALARY SLIP", left + contentWidth * 0.68, 48, {
      width: contentWidth * 0.32,
      align: "right"
    });

  doc
    .font("Helvetica")
    .fontSize(9.5)
    .fillColor("#475569")
    .text(`Pay Period: ${slip.monthLabel} (${slip.salaryMonth})`, left, 68)
    .text(`Slip No: ${slip.slipNumber}`, left + contentWidth * 0.5, 68, {
      width: contentWidth * 0.5,
      align: "right"
    });

  doc
    .moveTo(left, 88)
    .lineTo(left + contentWidth, 88)
    .strokeColor("#cbd5e1")
    .lineWidth(1)
    .stroke();

  // Employee & Attendance Summary Box
  const infoTop = 100;
  const infoHeight = 148;
  doc
    .roundedRect(left, infoTop, contentWidth, infoHeight, 6)
    .fillAndStroke("#f8fcfe", "#cbd5e1");

  const midX = left + contentWidth / 2;
  doc
    .moveTo(midX, infoTop)
    .lineTo(midX, infoTop + infoHeight)
    .strokeColor("#e2e8f0")
    .lineWidth(1)
    .stroke();

  const colPad = 12;
  const lw = 86;
  const vw = contentWidth / 2 - lw - colPad * 2;
  const emp = slip.employee;
  const att = slip.attendance;

  const leftRows = [
    ["Employee Name", emp.name],
    ["Employee Code", emp.employeeCode],
    ["Department", emp.departmentName],
    ["Designation", emp.designationName],
    [
      "Category",
      emp.contractorName
        ? `${emp.categoryName} (${emp.contractorName})`
        : emp.categoryName
    ],
    ["Swipe Card No.", emp.swipeCardNo],
    ["Joining Date", emp.joiningDate],
    ["PAN Number", emp.panNo]
  ];

  const rightRows = [
    ["Salary Month", slip.monthLabel],
    ["Pay Basis", `${att.payBasis} (${formatMoney(att.perHourCharge)}/hr)`],
    ["Present Days", String(att.presentDays)],
    ["Regular Hours", `${att.regularHours} hrs`],
    ["Overtime Hours", `${att.overtimeHours} hrs`],
    ["Total Worked", `${att.workedHours} hrs`],
    ["Status", slip.status],
    ["Generated On", String(slip.generatedAt || "").slice(0, 10)]
  ];

  leftRows.forEach(([lbl, val], idx) => {
    drawKeyValueRow(
      doc,
      left + colPad,
      infoTop + 12 + idx * 16.5,
      lw,
      vw,
      lbl,
      val
    );
  });
  rightRows.forEach(([lbl, val], idx) => {
    drawKeyValueRow(
      doc,
      midX + colPad,
      infoTop + 12 + idx * 16.5,
      lw,
      vw,
      lbl,
      val
    );
  });

  // Earnings & Deductions Side-by-Side Table
  const tableTop = infoTop + infoHeight + 18;
  const halfWidth = contentWidth / 2;
  const rowHeight = 24;
  const maxItems = Math.max(slip.earnings.length, slip.deductions.length);
  const bodyHeight = maxItems * rowHeight;

  doc
    .rect(left, tableTop, contentWidth, 26)
    .fillAndStroke("#eff6ff", "#cbd5e1");
  doc
    .moveTo(midX, tableTop)
    .lineTo(midX, tableTop + 26 + bodyHeight + 28)
    .strokeColor("#cbd5e1")
    .stroke();

  doc
    .font("Helvetica-Bold")
    .fontSize(9.5)
    .fillColor("#0f172a")
    .text("EARNINGS", left + 10, tableTop + 8, { width: halfWidth - 90 })
    .text("AMOUNT", left + halfWidth - 85, tableTop + 8, {
      width: 75,
      align: "right"
    })
    .text("DEDUCTIONS", midX + 10, tableTop + 8, { width: halfWidth - 90 })
    .text("AMOUNT", midX + halfWidth - 85, tableTop + 8, {
      width: 75,
      align: "right"
    });

  doc
    .rect(left, tableTop + 26, contentWidth, bodyHeight)
    .strokeColor("#cbd5e1")
    .stroke();

  for (let i = 0; i < maxItems; i += 1) {
    const y = tableTop + 26 + i * rowHeight;
    if (i > 0) {
      doc
        .moveTo(left, y)
        .lineTo(left + contentWidth, y)
        .strokeColor("#e2e8f0")
        .stroke();
    }
    const earn = slip.earnings[i];
    if (earn) {
      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor("#1e293b")
        .text(earn.label, left + 10, y + 7, { width: halfWidth - 95 })
        .font("Helvetica-Bold")
        .text(formatMoney(earn.amount), left + halfWidth - 85, y + 7, {
          width: 75,
          align: "right"
        });
    }
    const ded = slip.deductions[i];
    if (ded) {
      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor("#1e293b")
        .text(ded.label, midX + 10, y + 7, { width: halfWidth - 95 })
        .font("Helvetica-Bold")
        .text(formatMoney(ded.amount), midX + halfWidth - 85, y + 7, {
          width: 75,
          align: "right"
        });
    }
  }

  doc
    .moveTo(midX, tableTop)
    .lineTo(midX, tableTop + 26 + bodyHeight + 28)
    .strokeColor("#cbd5e1")
    .stroke();

  const totalsTop = tableTop + 26 + bodyHeight;
  doc
    .rect(left, totalsTop, contentWidth, 28)
    .fillAndStroke("#f8fafc", "#cbd5e1");
  doc
    .moveTo(midX, totalsTop)
    .lineTo(midX, totalsTop + 28)
    .strokeColor("#cbd5e1")
    .stroke();

  doc
    .font("Helvetica-Bold")
    .fontSize(9.5)
    .fillColor("#0f172a")
    .text("Total Earnings", left + 10, totalsTop + 9)
    .fillColor("#047857")
    .text(
      formatMoney(slip.totals.grossEarnings),
      left + halfWidth - 95,
      totalsTop + 9,
      {
        width: 85,
        align: "right"
      }
    )
    .fillColor("#0f172a")
    .text("Total Deductions", midX + 10, totalsTop + 9)
    .fillColor("#be185d")
    .text(
      formatMoney(slip.totals.totalDeductions),
      midX + halfWidth - 95,
      totalsTop + 9,
      {
        width: 85,
        align: "right"
      }
    );

  const netTop = totalsTop + 44;
  doc
    .roundedRect(left, netTop, contentWidth, 62, 6)
    .fillAndStroke("#ecfdf5", "#10b981");

  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor("#065f46")
    .text("NET SALARY PAYABLE", left + 16, netTop + 13)
    .fontSize(16)
    .fillColor("#047857")
    .text(
      formatMoney(slip.totals.netSalary),
      left + contentWidth - 196,
      netTop + 10,
      {
        width: 180,
        align: "right"
      }
    );

  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor("#065f46")
    .text(
      `Amount in Words: ${slip.totals.amountInWords}`,
      left + 16,
      netTop + 37,
      {
        width: contentWidth - 32
      }
    );

  const footerTop = netTop + 98;
  doc
    .moveTo(left + contentWidth - 170, footerTop)
    .lineTo(left + contentWidth, footerTop)
    .strokeColor("#94a3b8")
    .stroke();

  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor("#475569")
    .text(
      "This is a system-generated salary slip from Shayona Glass Decor HRMS.",
      left,
      footerTop - 12
    )
    .font("Helvetica-Bold")
    .text("Authorized Signatory", left + contentWidth - 170, footerTop + 6, {
      width: 170,
      align: "center"
    });
}

function generateMonthlySalarySlipsPdf(slips) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    slips.forEach((slip, idx) => {
      if (idx > 0) doc.addPage({ size: "A4", margin: 40 });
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
