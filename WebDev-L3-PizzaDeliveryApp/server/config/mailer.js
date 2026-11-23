const nodemailer = require('nodemailer');

let transporter = null;
const emailLog = []; // In-memory + persistent notification log

async function initMailer() {
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.ethereal.email',
      port: Number(process.env.SMTP_PORT) || 587,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
    console.log('📧 Custom SMTP Transporter initialized');
  } else {
    // Generate test Ethereal credentials
    try {
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
      console.log('📧 Ethereal Test Mailer initialized. Credentials:', testAccount.user);
    } catch (e) {
      console.warn('⚠️ Could not connect to Ethereal, using local Console Mailer fallback');
      transporter = {
        sendMail: async (opts) => {
          return { messageId: 'simulated-' + Date.now() };
        }
      };
    }
  }
}

async function sendEmail({ to, subject, html, text }) {
  if (!transporter) {
    await initMailer();
  }

  const from = process.env.FROM_EMAIL || '"Oasis Pizza Co." <noreply@oasis.pizza>';

  const record = {
    id: 'mail_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    to,
    from,
    subject,
    html,
    text: text || html.replace(/<[^>]*>?/gm, ''),
    sentAt: new Date().toISOString(),
    previewUrl: null
  };

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      html,
      text: record.text
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      record.previewUrl = previewUrl;
      console.log(`📬 Email sent to [${to}] - Subject: "${subject}" - Preview: ${previewUrl}`);
    } else {
      console.log(`📬 Email sent to [${to}] - Subject: "${subject}"`);
    }
  } catch (err) {
    console.warn(`⚠️ Error sending live mail (logged locally instead): ${err.message}`);
  }

  emailLog.unshift(record);
  if (emailLog.length > 50) emailLog.pop();

  return record;
}

function getEmailLogs() {
  return emailLog;
}

module.exports = {
  initMailer,
  sendEmail,
  getEmailLogs
};
