/**
 * Invobill Admin Panel Demo Seed Script
 * Usage: npx tsx scripts/seedAdminFirestore.ts
 *
 * Seeds realistic 30-day visitor analytics, subscribers, users, saved invoices,
 * newsletter emails, feedback & support tickets, invoice templates, SEO configs,
 * announcements, feature flags, admin team roles, and login logs.
 */
import { adminOpsStore } from '../server/adminOpsStore';
import { billingStore } from '../server/billingStore';

async function main() {
  console.log('[Invobill Seed] Enabling Demo Mode with strictly isDemo: true tagged records...');
  const snapshot = adminOpsStore.setDemoMode(true);

  billingStore.appendAudit({
    actorEmail: 'seed-script',
    action: 'settings_updated',
    reason: 'Enabled Demo Mode via scripts/seedAdminFirestore.ts (all demo records tagged isDemo: true)',
  });

  console.log('[Invobill Seed] Completed successfully:');
  console.log(`  - Demo Mode Enabled:      ${snapshot.opsSettings.demoModeEnabled}`);
  console.log(`  - Analytics events:       ${snapshot.analyticsEvents.length}`);
  console.log(`  - Subscribers:            ${snapshot.subscribers.length}`);
  console.log(`  - Users:                  ${snapshot.users.length}`);
  console.log(`  - Saved Invoices:         ${snapshot.invoices.length}`);
  console.log(`  - Newsletter Subscribers: ${snapshot.newsletter.length}`);
  console.log(`  - Support Inbox Messages: ${snapshot.inbox.length}`);
  console.log('Tip: Toggle Demo Mode OFF or click "Delete All Demo Data" inside /admin → Audit & Settings at any time.');
}

main().catch((err) => {
  console.error('[Invobill Seed] Failed:', err);
  process.exit(1);
});
