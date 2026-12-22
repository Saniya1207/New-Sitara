/**
 * Optional GitHub Actions weekly backup script.
 * Reads all Firestore collections via REST API using a read-only service account
 * and writes a JSON snapshot to backups/backup-YYYY-MM-DD.json.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';

const saJson = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!saJson) {
  console.error('FIREBASE_SERVICE_ACCOUNT secret is not set.');
  process.exit(1);
}
const sa = JSON.parse(saJson);
const projectId = sa.project_id;

const COLLECTIONS = [
  'settings', 'categories', 'items', 'parties', 'expenses', 'dailySales',
  'creditSales', 'partyPayments', 'staff', 'salaryEntries', 'fixedCostTypes',
  'fixedCosts', 'dailySummaries', 'monthClosures', 'auditLog',
];

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

async function getAccessToken() {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64url(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/datastore.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now,
  }));
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(`${header}.${claim}`);
  const sig = sign.sign(sa.private_key, 'base64url');
  const jwt = `${header}.${claim}.${sig}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  const data = await res.json();
  if (!data.access_token) throw new Error(`Token error: ${JSON.stringify(data)}`);
  return data.access_token;
}

async function fetchCollection(token, col) {
  const docs = [];
  let pageToken = '';
  do {
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${col}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`Failed ${col}: ${res.status}`);
    const json = await res.json();
    if (json.documents) docs.push(...json.documents);
    pageToken = json.nextPageToken || '';
  } while (pageToken);
  return docs;
}

const token = await getAccessToken();
const out = { exportedAt: new Date().toISOString(), projectId, collections: {} };
for (const col of COLLECTIONS) {
  out.collections[col] = await fetchCollection(token, col);
}
fs.mkdirSync('backups', { recursive: true });
const date = new Date().toISOString().slice(0, 10);
fs.writeFileSync(`backups/backup-${date}.json`, JSON.stringify(out, null, 2));
console.log(`Saved backups/backup-${date}.json`);
