
import { google } from "googleapis";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const keyFile = path.resolve(
  __dirname,
  "..",
  process.env.GOOGLE_SERVICE_ACCOUNT_KEY_FILE || "./keys/service-account.json"
);

const auth = new google.auth.GoogleAuth({
  keyFile,
  scopes: ["https://www.googleapis.com/auth/drive.readonly"],
});

const drive = google.drive({
  version: "v3",
  auth,
});



// Google Drive occasionally fails (rate limits, 5xx, timeouts). Retry with backoff.
async function withRetry(fn, tries = 5) {
  let lastError;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const wait = 1000 * 2 ** i + Math.random() * 500;
      console.warn(`Drive call failed (${error.message}). Retry ${i + 1}/${tries} in ${Math.round(wait)}ms`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw lastError;
}

async function scanWeddingFolder() {
  const rootFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  if (!rootFolderId) {
    throw new Error("GOOGLE_DRIVE_FOLDER_ID is missing in .env");
  }

  const allPhotos = [];

  async function getChildren(folderId) {
    let files = [];
    let pageToken;

    do {
      const response = await withRetry(() => drive.files.list({
        q: `'${folderId}' in parents and trashed = false`,
        fields:
          "nextPageToken, files(id, name, mimeType, webViewLink, thumbnailLink, size, modifiedTime, imageMediaMetadata(time,width,height))",
        pageSize: 1000,
        pageToken,
        orderBy: "name",
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      }));

      files.push(...(response.data.files || []));
      pageToken = response.data.nextPageToken;
    } while (pageToken);

    return files;
  }

  const categories = await getChildren(rootFolderId);
  const folders = categories
    .filter((folder) => folder.mimeType === "application/vnd.google-apps.folder")
    .map((folder) => ({ id: folder.id, category: folder.name, folderPath: folder.name }));
  let nextFolder = 0;

  async function scanWorker() {
    while (nextFolder < folders.length) {
      const current = folders[nextFolder++];
      const files = await getChildren(current.id);

      for (const file of files) {
        if (file.mimeType === "application/vnd.google-apps.folder") {
          folders.push({
            id: file.id,
            category: current.category || file.name,
            folderPath: `${current.folderPath}/${file.name}`,
          });
        } else if (file.mimeType?.startsWith("image/")) {
          allPhotos.push({
            id: file.id,
            name: file.name,
            mimeType: file.mimeType,
            category: current.category || "Other",
            folderPath: current.folderPath || "Wedding",
            webViewLink: file.webViewLink,
            thumbnailLink: file.thumbnailLink,
            size: file.size,
            modifiedTime: file.modifiedTime,
            time: file.imageMediaMetadata?.time,
            width: file.imageMediaMetadata?.width,
            height: file.imageMediaMetadata?.height,
          });
        }
      }
    }
  }

  const workerCount = Math.min(4, folders.length);
  await Promise.all(Array.from({ length: workerCount }, () => scanWorker()));
  allPhotos.sort((a, b) =>
    String(a.folderPath || "").localeCompare(String(b.folderPath || "")) ||
    String(a.name || "").localeCompare(String(b.name || "")) ||
    String(a.id).localeCompare(String(b.id))
  );

  console.log("Wedding photos fetched:", allPhotos.length);

  return allPhotos;
}




// Scanning thousands of photos is slow, so keep the result in memory.
// - Fresh for 10 minutes (Google thumbnailLinks expire after a while).
// - After that, the old list is still served instantly while a new scan runs
//   in the background, so visitors never wait for (or see) a failed scan.
// - The scan also runs when the server starts and every 10 minutes.
const REFRESH_MS = 10 * 60 * 1000;
let cache = { photos: null, at: 0, pending: null };

function refreshPhotos() {
  if (!cache.pending) {
    cache.pending = scanWeddingFolder()
      .then((photos) => {
        cache = { photos, at: Date.now(), pending: null };
        return photos;
      })
      .catch((error) => {
        cache.pending = null;
        console.error("Photo refresh failed:", error.message);
        throw error;
      });
  }
  return cache.pending;
}

export async function getWeddingFolderContents() {
  if (cache.photos) {
    if (Date.now() - cache.at > REFRESH_MS) {
      refreshPhotos().catch(() => {}); // keep serving the old list meanwhile
    }
    return cache.photos;
  }
  return refreshPhotos(); // first ever load: wait for the scan
}

// Call once at startup so the first visitor does not wait.
export function startPhotoWarmup() {
  refreshPhotos().catch(() => {});
  setInterval(() => refreshPhotos().catch(() => {}), REFRESH_MS).unref();
}

export async function getWeddingPhotoImage(fileId) {
  // Allow access only to images inside the selected Weddings folder
  const photos = await getWeddingFolderContents();

  const photo = photos.find((item) => item.id === fileId);

  if (!photo) {
    throw new Error("Photo not found in the Weddings folder");
  }

  const response = await drive.files.get(
    {
      fileId,
      alt: "media",
    },
    {
      responseType: "stream",
    }
  );

  return {
    stream: response.data,
    mimeType: photo.mimeType,
  };
}


// Fetches the Drive thumbnail on the server (with the service-account token)
// and streams it to the browser. Used when the browser cannot load the
// thumbnailLink directly.
export async function getWeddingPhotoThumbnail(fileId, size = 640) {
  const photos = await getWeddingFolderContents();
  const photo = photos.find((item) => item.id === fileId);

  if (!photo || !photo.thumbnailLink) {
    throw new Error("Thumbnail not found");
  }

  const url = photo.thumbnailLink.replace(/=s\d+(-c)?$/i, `=s${size}`);
  const client = await auth.getClient();
  const { token } = await client.getAccessToken();

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok || !response.body) {
    throw new Error(`Thumbnail request failed (${response.status})`);
  }

  return {
    body: response.body,
    mimeType: response.headers.get("content-type") || "image/jpeg",
  };
}
