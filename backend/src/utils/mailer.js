const nodemailer = require("nodemailer");
const { env } = require("../config/env");
const { logger } = require("../config/logger");
const { AppError } = require("./AppError");

let transporter = null;
const testOutbox = [];

function isSmtpConfigured() {
  return Boolean(env.smtp.host);
}

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth:
        env.smtp.user || env.smtp.pass
          ? { user: env.smtp.user, pass: env.smtp.pass }
          : undefined
    });
  }
  return transporter;
}

function formatFromAddress(rawFrom) {
  const clean = String(rawFrom || "").trim();
  if (!clean || clean.includes("<")) return clean;
  return `"Shayona Glass Decor HRMS" <${clean}>`;
}

async function sendMail({ to, subject, text, html, meta = {} }) {
  const fromAddress = formatFromAddress(env.smtp.from);
  const payload = {
    from: fromAddress,
    replyTo: env.smtp.from,
    to,
    subject,
    text,
    html
  };

  if (env.isTest) {
    testOutbox.push({ ...payload, meta, sentAt: new Date().toISOString() });
    return { delivered: true, mode: "test" };
  }

  const client = getTransporter();
  if (!client) {
    if (env.isProd) {
      throw new AppError(
        "Email service is not configured on the server. Please contact the administrator.",
        503
      );
    }
    // Development fallback so OTP / recovery flow works visibly without SMTP credentials
    logger.warn(
      { to, subject, text, ...meta },
      "SMTP_HOST not configured — DigiLocker email logged to console (dev mode)"
    );
    return { delivered: true, mode: "dev-console" };
  }

  const info = await client.sendMail(payload);
  logger.info(
    {
      to,
      subject,
      messageId: info.messageId,
      accepted: info.accepted,
      rejected: info.rejected,
      response: info.response
    },
    "DigiLocker email sent via SMTP"
  );
  return {
    delivered: true,
    mode: "smtp",
    messageId: info.messageId
  };
}

function getLastSentMail(filterTo = null) {
  if (!filterTo) return testOutbox[testOutbox.length - 1] || null;
  const target = String(filterTo).toLowerCase();
  for (let i = testOutbox.length - 1; i >= 0; i -= 1) {
    if (String(testOutbox[i].to).toLowerCase() === target) {
      return testOutbox[i];
    }
  }
  return null;
}

function clearSentMails() {
  testOutbox.length = 0;
}

function wrapEmailHtml({ title, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;">
      <tr>
        <td style="padding:24px 28px;">
          ${bodyHtml}
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0 12px;" />
          <p style="margin:0;font-size:12px;color:#64748b;">
            Sent by Shayona Glass Decor HRMS. If you did not request this message, you can safely ignore it.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function sendLockerOtpEmail({ to, otp, purpose, documentTitle = "" }) {
  const isChangePass = purpose === "change_password";
  const subject = isChangePass
    ? "Verification code to update your document password"
    : "Your Shayona HRMS verification code";
  const heading = isChangePass
    ? `Confirm password change${documentTitle ? ` — ${documentTitle}` : ""}`
    : "Email verification code";
  const intro = isChangePass
    ? "Use the 6-character verification code below to confirm changing your DigiLocker document password."
    : "Use the 6-character verification code below to verify your email address for your DigiLocker document.";

  const text = `Hello,\n\n${intro}\n\nVerification code: ${otp}\n\nPlease type this code manually. It expires in 10 minutes — do not share it with anyone.\n\nRegards,\nShayona Glass Decor HRMS`;
  const html = wrapEmailHtml({
    title: subject,
    bodyHtml: `
      <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a;">${heading}</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">Hello,</p>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#334155;">${intro}</p>
      <p style="margin:0 0 20px;padding:14px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;text-align:center;font-family:monospace;font-size:26px;font-weight:700;letter-spacing:6px;color:#0369a1;user-select:none;-webkit-user-select:none;-moz-user-select:none;">${otp}</p>
      <p style="margin:0;font-size:13px;line-height:1.5;color:#475569;">Please type this code manually (copy/paste is disabled). This code expires in 10 minutes.</p>
    `
  });

  return sendMail({ to, subject, text, html, meta: { purpose, otp } });
}

async function sendLockerRecoveryPasswordEmail({
  to,
  documentTitle,
  recoveryPassword
}) {
  const subject = `Recovery access for ${documentTitle}`;
  const text = `Hello,\n\nYour DigiLocker document "${documentTitle}" was locked after repeated unsuccessful attempts. Your file is safe.\n\nRecovery password: ${recoveryPassword}\n\nPlease use this password to open the document and update it afterwards.\n\nRegards,\nShayona Glass Decor HRMS`;
  const html = wrapEmailHtml({
    title: subject,
    bodyHtml: `
      <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a;">DigiLocker document recovery</h2>
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#334155;">Hello,</p>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">
        Your encrypted document <strong>${documentTitle}</strong> was locked after repeated unsuccessful attempts. Your file is safe.
      </p>
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#334155;">Use this recovery password to open the document:</p>
      <p style="margin:0 0 20px;padding:14px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;text-align:center;font-family:monospace;font-size:20px;font-weight:700;color:#15803d;">${recoveryPassword}</p>
      <p style="margin:0;font-size:13px;line-height:1.5;color:#475569;">After opening the file, please update your password to a new one.</p>
    `
  });

  return sendMail({
    to,
    subject,
    text,
    html,
    meta: { purpose: "recovery", recoveryPassword }
  });
}

module.exports = {
  isSmtpConfigured,
  sendMail,
  sendLockerOtpEmail,
  sendLockerRecoveryPasswordEmail,
  getLastSentMail,
  clearSentMails
};
