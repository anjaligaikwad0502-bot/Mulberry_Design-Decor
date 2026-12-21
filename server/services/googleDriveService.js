
import { google } from "googleapis";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

// ==================================================
// 1. FILE PATH CONFIGURATION
// ==================================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Render Secret File
const renderKeyFile = "/etc/secrets/service-account.json";

// Local credentials file
const localKeyFile = path.resolve(
  __dirname,
  "..",
  "keys",
  "service-account.json"
);

// Automatically select available credentials
const keyFile = fs.existsSync(renderKeyFile)
  ? renderKeyFile
  : localKeyFile;

// Verify credentials exist
if (!fs.existsSync(keyFile)) {
  throw new Error(
    `Google service account credentials not found: ${keyFile}`
  );
}

console.log("Google credentials path selected:", keyFile);

// ==================================================
// 2. GOOGLE AUTHENTICATION
// ==================================================

const auth = new google.auth.GoogleAuth({
  keyFile,
  scopes: [
    "https://www.googleapis.com/auth/drive.readonly",
  ],
});

// Initialize Google Drive
const drive = google.drive({
  version: "v3",
  auth,
});

// ==================================================
// 3. RETRY MECHANISM
// ==================================================

async function withRetry(fn, tries = 5) {
  let lastError;

  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      const wait = 1000 * 2 ** i + Math.random() * 500;

      console.warn(
        `Drive call failed (${error.message}). Retry ${i + 1}/${tries} in ${Math.round(wait)}ms`
      );

      await new Promise((resolve) =>
        setTimeout(resolve, wait)
      );
    }
  }

  throw lastError;
}

// ==================================================
// 4. SCAN WEDDING GOOGLE DRIVE FOLDER
// ==================================================

async function scanWeddingFolder() {
  const rootFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  if (!rootFolderId) {
    throw new Error(
      "GOOGLE_DRIVE_FOLDER_ID is missing in .env"
    );
  }

  const allPhotos = [];

  async function getChildren(folderId) {
    let files = [];
    let pageToken;

    do {
      const response = await withRetry(() =>
        drive.files.list({
          q: `'${folderId}' in parents and trashed = false`,
          fields:
            "nextPageToken, files(id, name, mimeType, webViewLink, thumbnailLink, size, modifiedTime, imageMediaMetadata(time,width,height))",
          pageSize: 1000,
          pageToken,
          orderBy: "name",
          supportsAllDrives: true,
          includeItemsFromAllDrives: true,
        })
      );

      files.push(...(response.data.files || []));

      pageToken = response.data.nextPageToken;
    } while (pageToken);

    return files;
  }

  // Get category folders
  const categories = await getChildren(rootFolderId);

  const folders = categories
    .filter(
      (folder) =>
        folder.mimeType ===
        "application/vnd.google-apps.folder"
    )
    .map((folder) => ({
      id: folder.id,
      category: folder.name,
      folderPath: folder.name,
    }));

  let nextFolder = 0;

  // Recursively scan folders
  async function scanWorker() {
    while (nextFolder < folders.length) {
      const current = folders[nextFolder++];

      const files = await getChildren(current.id);

      for (const file of files) {
        if (
          file.mimeType ===
          "application/vnd.google-apps.folder"
        ) {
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

  await Promise.all(
    Array.from(
      { length: workerCount },
      () => scanWorker()
    )
  );

  // Sort photos
  allPhotos.sort(
    (a, b) =>
      String(a.folderPath || "").localeCompare(
        String(b.folderPath || "")
      ) ||
      String(a.name || "").localeCompare(
        String(b.name || "")
      ) ||
      String(a.id).localeCompare(String(b.id))
  );

  console.log(
    "Wedding photos fetched:",
    allPhotos.length
  );

  return allPhotos;
}

// ==================================================
// 5. PHOTO CACHE AND AUTOMATIC REFRESH
// ==================================================

const REFRESH_MS = 10 * 60 * 1000;

let cache = {
  photos: null,
  at: 0,
  pending: null,
};

function refreshPhotos() {
  if (!cache.pending) {
    cache.pending = scanWeddingFolder()
      .then((photos) => {
        cache = {
          photos,
          at: Date.now(),
          pending: null,
        };

        return photos;
      })
      .catch((error) => {
        cache.pending = null;

        console.error(
          "Photo refresh failed:",
          error.message
        );

        throw error;
      });
  }

  return cache.pending;
}

// ==================================================
// 6. GET WEDDING FOLDER CONTENTS
// ==================================================

export async function getWeddingFolderContents() {
  if (cache.photos) {
    if (Date.now() - cache.at > REFRESH_MS) {
      refreshPhotos().catch(() => {});
    }

    return cache.photos;
  }

  return refreshPhotos();
}

// ==================================================
// 7. START PHOTO CACHE WARMUP
// ==================================================

export function startPhotoWarmup() {
  refreshPhotos().catch(() => {});

  setInterval(() => {
    refreshPhotos().catch(() => {});
  }, REFRESH_MS).unref();
}

// ==================================================
// 8. GET ORIGINAL WEDDING PHOTO
// ==================================================

export async function getWeddingPhotoImage(fileId) {
  const photos = await getWeddingFolderContents();

  const photo = photos.find(
    (item) => item.id === fileId
  );

  if (!photo) {
    throw new Error(
      "Photo not found in the Weddings folder"
    );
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

// ==================================================
// 9. GET WEDDING PHOTO THUMBNAIL
// ==================================================

export async function getWeddingPhotoThumbnail(
  fileId,
  size = 640
) {
  const photos = await getWeddingFolderContents();

  const photo = photos.find(
    (item) => item.id === fileId
  );

  if (!photo || !photo.thumbnailLink) {
    throw new Error("Thumbnail not found");
  }

  const url = photo.thumbnailLink.replace(
    /=s\d+(-c)?$/i,
    `=s${size}`
  );

  const client = await auth.getClient();

  const { token } = await client.getAccessToken();

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok || !response.body) {
    throw new Error(
      `Thumbnail request failed (${response.status})`
    );
  }

  return {
    body: response.body,
    mimeType:
      response.headers.get("content-type") ||
      "image/jpeg",
  };
}
