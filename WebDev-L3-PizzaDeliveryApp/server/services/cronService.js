const cron = require('node-cron');
const Inventory = require('../models/Inventory');
const { sendEmail } = require('../config/mailer');

async function checkAndNotifyLowStock() {
  try {
    const items = await Inventory.find();
    const lowStockItems = items.filter(i => Number(i.stock) <= Number(i.threshold || 20));

    if (lowStockItems.length === 0) {
      return { triggered: false, count: 0 };
    }

    const adminEmail = process.env.ADMIN_EMAIL || 'admin@oasis.pizza';

    const rowsHtml = lowStockItems.map(item => `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px; font-weight: bold;">${item.name}</td>
        <td style="padding: 10px; text-transform: capitalize;">${item.category}</td>
        <td style="padding: 10px; color: #dc2626; font-weight: bold;">${item.stock} ${item.unit || 'units'}</td>
        <td style="padding: 10px;">${item.threshold}</td>
      </tr>
    `).join('');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 650px; margin: auto; padding: 24px; border: 1px solid #fecaca; border-radius: 12px; background-color: #fffaf0;">
        <h2 style="color: #b91c1c; margin-top: 0;">⚠️ Low Stock Inventory Alert</h2>
        <p>This is an automated scheduled notification from the Oasis Pizza Inventory Management System.</p>
        <p>The following items have fallen below their configured threshold limit:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <thead>
            <tr style="background-color: #fee2e2; color: #991b1b; text-align: left;">
              <th style="padding: 10px;">Item Name</th>
              <th style="padding: 10px;">Category</th>
              <th style="padding: 10px;">Current Stock</th>
              <th style="padding: 10px;">Threshold</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
        <p>Please log in to the Admin Dashboard to replenish stock levels immediately to avoid order processing delays.</p>
        <div style="margin-top: 24px; font-size: 12px; color: #64748b;">
          Triggered at: ${new Date().toLocaleString()} (Scheduled Cron Monitor)
        </div>
      </div>
    `;

    await sendEmail({
      to: adminEmail,
      subject: `🚨 [ALERT] Low Stock Notice: ${lowStockItems.length} item(s) below threshold`,
      html
    });

    console.log(`⏰ [CRON JOB] Low stock check complete. Alert dispatched to ${adminEmail} for ${lowStockItems.length} items.`);
    return { triggered: true, count: lowStockItems.length, items: lowStockItems };
  } catch (err) {
    console.error('❌ Error during automated inventory check:', err.message);
    return { error: err.message };
  }
}

function initCronService() {
  // Run every 10 minutes (or configurable cron string)
  const cronExpression = process.env.CRON_SCHEDULE || '*/10 * * * *';
  
  cron.schedule(cronExpression, async () => {
    console.log('⏰ Running scheduled node-cron inventory check...');
    await checkAndNotifyLowStock();
  });

  console.log(`🕒 Automated Stock Monitoring Cron initialized with pattern: "${cronExpression}"`);
}

module.exports = {
  initCronService,
  checkAndNotifyLowStock
};
