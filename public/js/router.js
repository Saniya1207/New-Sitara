/**
 * Hash-based SPA router for all 16 screens.
 */
import { renderDashboard } from './pages/dashboard.js';
import { renderAddExpenses } from './pages/addExpenses.js';
import { renderAddSales } from './pages/addSales.js';
import { renderDayDetail } from './pages/dayDetail.js';
import { renderMonthReport } from './pages/monthReport.js';
import { renderYearView } from './pages/yearView.js';
import { renderSuppliersPage } from './pages/suppliers.js';
import { renderCustomersPage } from './pages/customers.js';
import { renderPartyLedgerPage } from './pages/partyLedger.js';
import { renderStaffPage } from './pages/staff.js';
import { renderFixedCostsPage } from './pages/fixedCosts.js';
import { renderItemsPage } from './pages/items.js';
import { renderMenuManagerPage } from './pages/menuManager.js';
import { renderQrGeneratorPage } from './pages/qrGenerator.js';
import { renderSettingsBackup } from './pages/settingsBackup.js';
import { renderSettingsSecurity } from './pages/settingsSecurity.js';
import { renderSettingsMaintenance } from './pages/settingsMaintenance.js';

export function parseHash() {
  if (window.location.pathname === '/qr' && !window.location.hash) {
    window.location.hash = '#/qr';
  }
  const raw = window.location.hash || '#/dashboard';
  const [pathPart, queryPart = ''] = raw.split('?');
  const params = {};
  if (queryPart) {
    for (const [k, v] of new URLSearchParams(queryPart).entries()) {
      params[k] = v;
    }
  }
  return { route: pathPart, params };
}

export async function navigateRoute(contentRoot) {
  const { route, params } = parseHash();
  switch (route) {
    case '#/dashboard':
      return renderDashboard(contentRoot);
    case '#/add-expenses':
      return renderAddExpenses(contentRoot);
    case '#/add-sales':
      return renderAddSales(contentRoot);
    case '#/day-detail':
      return renderDayDetail(contentRoot);
    case '#/month-report':
      return renderMonthReport(contentRoot);
    case '#/year-view':
      return renderYearView(contentRoot);
    case '#/suppliers':
      return renderSuppliersPage(contentRoot);
    case '#/customers':
      return renderCustomersPage(contentRoot);
    case '#/party-ledger':
      return renderPartyLedgerPage(contentRoot, params);
    case '#/staff':
      return renderStaffPage(contentRoot);
    case '#/fixed-costs':
      return renderFixedCostsPage(contentRoot);
    case '#/items':
      return renderItemsPage(contentRoot);
    case '#/menu':
      return renderMenuManagerPage(contentRoot);
    case '#/qr':
      return renderQrGeneratorPage(contentRoot);
    case '#/settings':
    case '#/settings/backup':
      return renderSettingsBackup(contentRoot);
    case '#/settings/security':
      return renderSettingsSecurity(contentRoot);
    case '#/settings/maintenance':
      return renderSettingsMaintenance(contentRoot);
    default:
      window.location.hash = '#/dashboard';
  }
}
