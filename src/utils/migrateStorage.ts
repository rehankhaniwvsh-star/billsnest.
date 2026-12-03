export function migrateLegacyLocalStorageKeys(): void {
  if (typeof window === 'undefined') return;
  try {
    const keyPairs: Array<[string, string]> = [
      ['navobill_cms_data_v1', 'navobill_cms_data_v1'],
      ['billnest_cms_data_v1', 'navobill_cms_data_v1'],
      ['invoiceify_cms_data_v1', 'navobill_cms_data_v1'],
      ['ledgerly_cms_data_v1', 'navobill_cms_data_v1'],

      ['navobill_invoices_data_v1', 'navobill_invoices_data_v1'],
      ['billnest_invoices_data_v1', 'navobill_invoices_data_v1'],
      ['invoiceify_invoices_data_v1', 'navobill_invoices_data_v1'],
      ['ledgerly_invoices_data_v1', 'navobill_invoices_data_v1'],

      ['navobill_admin_auth_v1', 'navobill_admin_auth_v1'],
      ['navobill_admin_token_v1', 'navobill_admin_token_v1'],
      ['navobill_guest_session_v1', 'navobill_guest_session_v1'],
      ['navobill_users_db', 'navobill_users_db'],
      ['billnest_users_db', 'navobill_users_db'],

      ['navobill_footer_ratings_v1', 'navobill_footer_ratings_v1'],
      ['navobill_analytics_consent_v1', 'navobill_analytics_consent_v1'],
      ['navobill_anon_visitor_v1', 'navobill_anon_visitor_v1'],
      ['navobill_anon_session_v1', 'navobill_anon_session_v1'],
      ['navobill_session_started_v1', 'navobill_session_started_v1'],
    ];

    for (const [oldKey, newKey] of keyPairs) {
      const existingOld = localStorage.getItem(oldKey);
      const existingNew = localStorage.getItem(newKey);
      if (existingOld !== null && (existingNew === null || existingNew === '')) {
        let migratedValue = existingOld;
        try {
          migratedValue = existingOld
            .replace(/NavoBill/g, 'NavoBill')
            .replace(/navobill/g, 'navobill');
        } catch {}
        localStorage.setItem(newKey, migratedValue);
        localStorage.removeItem(oldKey);
      } else if (existingOld !== null) {
        localStorage.removeItem(oldKey);
      }
    }
  } catch (err) {
    console.warn('[LocalStorage Migration] Error migrating keys:', err);
  }
}
