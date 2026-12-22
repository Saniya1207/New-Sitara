# New Sitara Khata PWA

Admin-only daily expense, sales, udhaar, staff salary, fixed costs, and cash-basis monthly profit Progressive Web App for **New Sitara Restaurant & Caterers**.

Built with plain HTML5, CSS3, and vanilla ES Modules on the **Firebase Free Spark Plan** (Hosting + Authentication + Cloud Firestore in `asia-south1`). **Total cost: ₹0** (no Cloud Functions, no Cloud Storage, no credit card, no build step).

---

## Step-by-Step Free Setup (Spark Plan)

1. **Create a Firebase Project**
   - Open [Firebase Console](https://console.firebase.google.com/) with the owner's Google account (enable 2-Step Verification on the Google account).
   - Click **Create a project**, name it (e.g. `newsitara-khata`), and stay on the **Spark (Free)** plan.
   - Add a second trusted owner in **Project settings > Users and permissions** as a backup.

2. **Enable Authentication (Email/Password)**
   - Go to **Authentication > Sign-in method** and enable **Email/Password**.
   - Go to **Authentication > Users > Add user** and create the single admin user.
   - Copy the **User UID** of that admin user.

3. **Set the Admin UID in `firestore.rules`**
   - Open [`firestore.rules`](firestore.rules) and replace `'PUT_ADMIN_UID_HERE'` (in `isAdmin()`) with the copied User UID.

4. **Create Cloud Firestore (`asia-south1`)**
   - Go to **Firestore Database > Create database**.
   - Choose **Standard edition**, select region **`asia-south1` (Mumbai)** (cannot be changed later), and start in production mode.

5. **Configure `public/js/firebase.js` & `.firebaserc`**
   - In Firebase Console > **Project settings > Your apps**, add a **Web app** and copy `apiKey`, `authDomain`, `projectId`, `appId` into `public/js/firebase.js`.
   - Update `.firebaserc` with your `projectId`.
   - *(Recommended)* Restrict the Web API key to your `.web.app` / `.firebaseapp.com` domain in Google Cloud Console.

6. **Deploy**
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase deploy --only hosting,firestore
   ```

7. **Install & Load Starting Items**
   - Open `https://<project-id>.web.app` on Android Chrome or iPhone Safari and choose **Add to Home Screen**.
   - Sign in as the admin, then go to **Settings > Maintenance & PWA > Load Starting Items (PRD §8)**.

---

## Running Tests

- **Cash-basis formula unit tests (Node built-in runner)**:
  ```bash
  npm test
  ```
- **Firestore Security Rules tests (Firebase Emulator Suite, requires Java 11+)**:
  ```bash
  npm run test:rules
  ```

---

## Known Limits (Free Spark Plan)

- **iPhone / iOS Safari**: Apple may evict cached site data if the app is unused for several weeks. Always **Add to Home Screen** and download a weekly backup.
- **Automatic Backups**: Firebase's scheduled Firestore backups and point-in-time recovery require the paid Blaze plan. Use **Settings > Backup & Export** (reminders appear every Sunday and on the 1st of the month if the last backup is >7 days old) or enable the optional `.github/workflows/weekly-backup.yml` GitHub Action with a read-only service account secret.
- **No Cloud Storage**: Staff photos are replaced with gold initials circles.
- **Quota**: Spark plan includes 50k reads/day, 20k writes/day, 1 GiB storage. If ever exceeded, Google pauses requests until the next day and never charges.
