# Mulberry Wedding Planning

The project is a browser-global React/Babel site with an Express and MongoDB Atlas backend.

## Important notes
1. The front end loads JSX with Babel Standalone and has not been converted to Vite.
2. Package and Customize drafts are autosaved separately in MongoDB and linked to the signed-in client account. The **My drafts** page shows each plan's summary and lets the client continue or delete it. Enquiries, staff settings, and package gallery metadata are also stored in MongoDB.
3. Package gallery and admin-managed image files are stored in the MongoDB GridFS bucket `packageGallery`. Staff can assign each upload to either the Package gallery or Customize gallery and choose the matching function. Customize uploaded images appear in that function's inspiration gallery alongside Drive photos. Drive galleries load resized thumbnails only near the viewport, cache them in the browser, and never fetch a full-size original as a thumbnail fallback; the initial Drive scan checks up to four folders concurrently. Customize assigns Drive photos to decoration styles deterministically from folder, category, and filename labels; Mangalashtak uses the `Mandap` folder and After Party uses the optimized local images in `assets/after-party/`, both with fixed style previews, so the same photos appear for every visitor without an AI classification API. In Inspiration, clients can also finalize extra décor photos from the Centrepiece, Entrance arch, Floral Chadar, Photobooth & Hospidesk, Props Arrangements, Welcome Boards, and Small sofa with stage decor Drive folders; those choices appear in the review and quotation. The Customize function picker excludes Roka and Varmala. Engagement and Reception use the `Stage decore 1` folder when it contains photos. Inspiration presents style-matched photos and all other fetched photos for a function together in one gallery.
4. Never put a MongoDB URI, Google service-account JSON, WhatsApp token, or private API key in frontend code or commit them to GitHub.

## Run the extracted front end
Because the page loads JSX using Babel Standalone, open `index.html` through VS Code Live Server. Keep internet access enabled for the CDN scripts.

## Start the backend
```bash
cd server
npm install
```
Create `server/.env` using the placeholders in the root `.env.example`. Set `GOOGLE_SERVICE_ACCOUNT_KEY_FILE` to the server-side credential path and `GOOGLE_DRIVE_FOLDER_ID` to the Wedding folder ID, then:
```bash
npm run dev
```
Health check: `http://localhost:5000/api/health`

## Import the supplied package photos
With MongoDB configured in `server/.env`, run this once from the `server` folder:
```bash
npm run import-package-images -- "C:\Users\anjali gaikwad\OneDrive\Documents\Package Photos"
```
The importer maps the existing function folders to the package function IDs, converts HEIC files to JPEG, and stores the real images in GridFS. Since the folders are organized by function rather than package/tier, imported photos are initially assigned to all packages and tiers, in the customization gallery, with no upgrade charge. The import is safe to rerun: previously imported source paths are skipped.

Staff can upload, assign, reorder, price, deactivate, or delete gallery images in **Employee Dashboard → Image management**. Client package galleries show three images per function initially and provide **Load more**.

Package and customization quotation PDFs are saved in GridFS and linked to the enquiry. Submitting an enquiry saves it with status **New** in the Admin Portal, sends a WhatsApp confirmation to the client, and sends an enquiry alert to the configured Mulberry WhatsApp Business recipient. The Admin Portal refreshes new enquiries every 10 seconds. WhatsApp delivery statuses are saved with the enquiry and shown in both the client confirmation and Admin Portal.

Automatic WhatsApp requires valid `WHATSAPP_PROVIDER=meta`, `WHATSAPP_TOKEN`, and `WHATSAPP_PHONE_NUMBER_ID` settings in `server/.env`, plus approved WhatsApp templates. The client confirmation template (`enquiry_thank_you` by default) accepts client name and enquiry ID. Set `WHATSAPP_ENQUIRY_NOTIFY_PHONE` for the Mulberry team alert; its template (`the_decorwala` by default) accepts enquiry ID, client name, client phone, package/functions, and estimate total. If WhatsApp is unavailable or not configured, the enquiry is still saved in the Admin Portal and the delivery state is reported as failed or off.

Client draft endpoints (`GET /api/drafts`, `PUT /api/drafts/package`, `PUT /api/drafts/custom`, and matching `DELETE` endpoints) require a client login. Each account has one independent Package draft and one Customize draft.

## Reset staff credentials
Set `STAFF_RESET_SECRET` in `server/.env` to a unique random value of at least 32 characters. Generate one locally with:
```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```
After a failed staff login, choose **Need to set new staff credentials?**, enter that recovery secret and the new username/password, then confirm the replacement. The reset replaces all staff logins, hashes the new password, and invalidates old staff sessions. Keep the secret private, do not commit it, and use HTTPS when deploying the reset form.

