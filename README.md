# AL Circle Audience Forecast

This repository contains the complete static dashboard from release 5. It runs in a browser with the included HTML, JavaScript, CSS, fonts and spreadsheet libraries. You can publish it without a build command, an npm installation or a database.

**Choose the audience before publishing.** The standard GitHub Pages setup below makes the dashboard public. A public repository also exposes the source and the forecasting rules. Upload only these project files. Keep company spreadsheets, exported reports, credentials and private keys out of the repository.

## 1. Publish through GitHub in your browser

1. Extract the ZIP. On Windows, right-click it and choose **Extract All**. Open the extracted folder until you see **docs**, **README.md** and **verify.mjs** together.
2. Sign in to GitHub and open [New repository](https://github.com/new). Choose the account or organisation that should own this project. Use the repository name **alcircle-audience-forecast**.
3. With GitHub Free, choose **Public** if the source can be public. Leave the automatic README, .gitignore and licence options off. Click **Create repository**.
4. On the empty repository page, click **uploading an existing file**. In a repository that already has files, use **Add file → Upload files**.
5. Drag the **docs** folder, **README.md** and **verify.mjs** into the upload area together. Keep the folder intact. Skip the ZIP and the outer extraction folder.
6. Check that the upload list contains **docs/index.html**. Enter a message such as “Add audience forecast dashboard” and click **Commit changes**. Use the default branch, usually **main**.
7. Open the repository's **Settings → Pages**. In **Build and deployment**, select **Deploy from a branch**. Choose **main** (or the branch you used) and **/docs**. Click **Save**.
8. Give GitHub up to ten minutes. Under **Settings → Pages**, click **Visit site**. The **Actions** tab shows deployment progress.

For an owner named `yourname`, the default address is `https://yourname.github.io/alcircle-audience-forecast/`. Replace `yourname` with the GitHub account or organisation that owns the repository. The published address omits the word `docs`.

## 2. Check the dashboard

1. The first visit shows **Sample data**. Verify that **Overview**, **Geography**, **Content** and **Verticals** open.
2. In **Verticals**, try **Last 30 days**, then **All dates**. The article count and rankings should update. The dates use the latest available data.
3. In **Content**, select multiple countries and compare two available months. Select **Monthly history** to see the intervening months.
4. Try **Upload data → Download Excel template**. Opening the dashboard and using spreadsheets works without a Google sign-in.

## 3. Connect Google Analytics 4 if needed

If you already use a Google OAuth web client, keep the existing entries and add the new site origin to that client.

1. In [Google Analytics](https://analytics.google.com/), select the correct property. In **Admin**, open the property settings and find **Property details**. Copy the numeric **Property ID**. A tag measurement ID beginning with `G-` will fail validation.
2. In [Google Cloud](https://console.cloud.google.com/), choose the project that owns your OAuth client. Enable the [Google Analytics Data API](https://console.cloud.google.com/apis/library/analyticsdata.googleapis.com).
3. For a new project, configure **Google Auth Platform → Branding**, **Audience** and **Data Access**. Use the read-only scope `https://www.googleapis.com/auth/analytics.readonly`. For an external app in testing, add the Google accounts that will test it under **Audience → Test users**. Each needs access to the GA4 property.
4. Open [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients). Select the existing **Web application** client or choose **Create client → Web application**.
5. In your published dashboard, click **Connect GA4 → One-time Google Cloud setup**. Copy the exact origin shown. Under **Authorized JavaScript origins** in Google Cloud, click **Add URI**, paste the origin and save. This app uses a pop-up with a JavaScript callback. It needs no new redirect URL.
6. Copy the public **Client ID** ending in `.apps.googleusercontent.com`. The dashboard never needs a client secret.
7. Open **Connect GA4** in your published dashboard. Enter the property ID and OAuth web client ID. Choose the completed months to load for article views. Leave **Only load the first and last months** unticked for a full monthly history. Click **Sign in with Google** and use an account with read access.
8. Check **Data sources** for the property and last sync. Use **Refresh GA4** or **Sync GA4** to fetch fresh reports. Google may ask you to sign in again.

### Prevent Google error 400, origin_mismatch

| Where to use it | Example |
| --- | --- |
| Browser address | `https://yourname.github.io/alcircle-audience-forecast/` |
| Google Cloud authorised JavaScript origin | `https://yourname.github.io` |
| Direct link to Vertical priorities | `https://yourname.github.io/alcircle-audience-forecast/#verticals` |

Use the actual scheme and hostname shown by the dashboard. Omit the trailing slash, repository name and section after the hash. A custom domain needs its own origin. Check that you edited the same OAuth client whose ID you entered in the dashboard. Allow Google sign-in pop-ups and retry after Google has applied your changes.

## 4. Bring in your own content

Use **Upload data → Download Excel template**. The workbook has instructions and three data tabs. Import one tab at a time using **Upload data**. The first successful import or GA4 sync replaces the example data.

| Tab | What to include |
| --- | --- |
| Articles | One row per story with publication date, headline or URL, vertical and format. Include the URL for GA4 matching. Leave views blank for GA4 to match the first seven days once they are complete. |
| Traffic | Monthly users and views for at least six consecutive completed months. Include one site total row with a blank country per month to avoid double-counting users across countries. |
| Article countries | One row per month, country and article URL, with views. Use the same URL as in Articles, or add the classification here. Enter zero only if zero views were measured. |

**Publication date** selects stories published within the inclusive dates and keeps their recorded views. **View month** totals views received in the selected completed months. Choosing particular countries switches Vertical priorities to monthly views because that breakdown is monthly. Upload article classifications if GA4 paths have no editorial vertical attached.

## How data is stored

- Each browser profile starts with the example data on the new address. Reconnect GA4 and import the original worksheets there. Keep copies of the original files.
- The app saves snapshots and public connection IDs in browser storage. The Google token stays in memory. GA4 queries send report dimensions, dates and relevant article paths to Google. The app has no central report database or scheduled refresh.
- Sharing the URL gives colleagues the dashboard. They need to load their own data or sign in with GA4 permission. Anyone using the same browser profile may see its saved reports. To remove them, open **Data sources → Clear local data and restore sample**.
- Different project paths on the same GitHub Pages hostname share a browser origin. For sensitive data, use a dedicated, trusted hostname and restrict who can change the code hosted there.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| 404 or a README appears | Check the selected branch, the **/docs** folder and the exact lower-case path **docs/index.html**. Review **Actions** for errors. |
| Blank page, missing icons or missing styles | Verify the entire docs folder was uploaded, including assets and flags. Open the published HTTPS link. On Windows, press **Ctrl + F5** to refresh. |
| Access denied or no reports | Check the Google account's property access, the OAuth test user list, API status and numeric property ID. |
| No vertical results | Load the Articles tab with verticals and matching URLs. Try **All dates** or **All months**, then check the country and engagement filters. |

## Source files and maintenance

All paths in the website are relative to its published folder. To update it, commit changes under **docs** on the selected branch. Changes made to other hosted copies do not automatically sync to this repository.

| File or directory | Purpose |
| --- | --- |
| docs/index.html, docs/style.css, docs/app.js | Page, layout, interactions and exports |
| docs/model.js, docs/charts.js | Forecast calculations, scoring and charts |
| docs/markets.js, docs/comparison.js, docs/selection.js, docs/verticals.js | Country analysis, comparisons, selections and date ranges |
| docs/ga4.js, docs/import.js, docs/reports.js | GA4 read-only queries, spreadsheets and browser storage |
| docs/sample.js, docs/icons.js, docs/mark.svg, docs/flags/, docs/assets/ | Example data, images, fonts, libraries and third-party licence files |
| docs/.nojekyll | Serves the static files without Jekyll processing |
| verify.mjs | Optional test suite with simulated GA4 responses and an isolated test date |

For an optional Windows preview, open a terminal in this folder and run `py -m http.server 8000 --bind 127.0.0.1 --directory docs` if Python is installed. Visit `http://127.0.0.1:8000/` to check the sample data. Double-clicking index.html can block JavaScript modules. For the automated checks, use Node.js 24 and run `node verify.mjs` from the repository root. Neither tool is required for publishing through the GitHub website.

## Official references

- [Uploading files and folders](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) and [choosing the Pages branch and folder](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [Google OAuth web client setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) and [consent screen and test accounts](https://developers.google.com/workspace/guides/configure-oauth-consent)
- [GA4 property ID](https://developers.google.com/analytics/devguides/reporting/data/v1/property-id) and [Analytics Data API](https://developers.google.com/analytics/devguides/reporting/data/v1/quickstart)
- [How browsers separate stored data](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy#cross-origin_data_storage_access)
