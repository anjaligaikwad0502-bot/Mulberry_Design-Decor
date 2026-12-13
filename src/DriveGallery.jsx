import { useEffect, useMemo, useState } from "react";

// Same defaults as the "Google Drive photo layer" in App.jsx.
const API_BASE =
  (typeof window !== "undefined" && window.MULBERRY_API_URL) ||
  "http://localhost:5000";
const API_URL = `${API_BASE}/api/photos`;

// Category detection: photo.category, then folders in photo.folderPath (deepest first), then file name.
// Keep this list in sync with CAT_RX in App.jsx.
const CAT_RX = [
  ["Simant Pujan", /simant/i],
  ["Mangalashtak", /mangalashtak|antarpat/i],
  ["Varmala", /varmala|jaimala|jai[\s_-]?mala/i],
  ["Roka", /\broka\b|thaka|tilak/i],
  ["Engagement", /engagement|\bsagai\b|sagan|sakhar|gol[\s_-]?dhana|\bring\b/i],
  ["Haldi", /haldi|halad|pithi|ubtan|vatna/i],
  ["Mehndi", /mehn?di|mehendi|henna/i],
  ["Sangeet", /sangeet|garba|raas|jaggo|dandiya/i],
  ["After Party", /after[\s_-]?party|cocktail/i],
  ["Reception", /reception/i],
  ["Vidhi", /vidhi|lagna|phera|kanyadaan|saptapadi/i],
  ["Mandap", /mandap|mandab/i],
];

export function categoryOf(photo) {
  const parts = [
    photo.category,
    ...String(photo.folderPath || "").split(/[\\/>|]+/).reverse(),
    photo.name,
  ];
  for (const part of parts) {
    if (!part) continue;
    for (const [name, rx] of CAT_RX) if (rx.test(String(part))) return name;
  }
  return null;
}

// Drive thumbnailLinks are small (=s220). Ask Google for a larger rendition of the same link.
export function sizeUp(url, width = 600) {
  if (!url) return url;
  if (/=s\d+(-[\w-]+)?$/.test(url)) return url.replace(/=s\d+(-[\w-]+)?$/, `=s${width}`);
  if (/[?&]sz=s?\d+/.test(url)) return url.replace(/([?&]sz=)s?\d+/, `$1s${width}`);
  return url;
}

function DrivePhoto({ photo, className }) {
  // 0 = resized thumbnailLink, 1 = original thumbnailLink, 2 = give up (placeholder)
  const [stage, setStage] = useState(0);
  const resized = sizeUp(photo.thumbnailLink);
  const src =
    stage === 0
      ? resized
      : stage === 1 && photo.thumbnailLink !== resized
      ? photo.thumbnailLink
      : null;

  if (!src) {
    return (
      <div
        role="img"
        aria-label={photo.name}
        className={`${className} flex items-center justify-center bg-stone-200 text-xs text-stone-500`}
      >
        Photo unavailable
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={photo.name}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setStage((s) => s + 1)}
      className={className}
    />
  );
}

/**
 * <DriveGallery category="Haldi" onSelect={photo => ...} photos={optionalAlreadyLoadedPhotos} />
 * - category matching is case-insensitive and also understands folder names (e.g. "Mehendi" => "Mehndi")
 * - pass `photos` to reuse photos you already fetched; otherwise it fetches /api/photos itself
 */
export default function DriveGallery({ category, onSelect, photos: photosProp, pageSize = 48 }) {
  const [fetched, setFetched] = useState([]);
  const [loading, setLoading] = useState(!photosProp);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(pageSize);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (photosProp) return undefined;
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError("");
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error(`Server error: ${response.status}`);
        const data = await response.json();
        if (data.success === false || !Array.isArray(data.photos)) {
          throw new Error("Unable to load wedding photos");
        }
        if (active) setFetched(data.photos);
      } catch (err) {
        if (active) setError(err.message || "Unable to load wedding photos");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [photosProp, tick]);

  useEffect(() => setShown(pageSize), [category, pageSize]);

  const all = photosProp || fetched;
  const filtered = useMemo(() => {
    const usable = all.filter((p) => p && p.id != null && p.thumbnailLink);
    if (!category) return usable;
    const want = String(category).toLowerCase();
    return usable.filter((p) => {
      const detected = categoryOf(p);
      return (
        (detected && detected.toLowerCase() === want) ||
        String(p.category || "").toLowerCase() === want
      );
    });
  }, [all, category]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4" aria-busy="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-48 rounded-2xl bg-stone-200 animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center">
        <p className="text-sm text-red-700 mb-3">{error}</p>
        <button
          type="button"
          onClick={() => setTick((t) => t + 1)}
          className="px-5 py-2 rounded-full border text-sm"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!filtered.length) {
    return (
      <p className="text-center text-sm text-stone-500">
        {category ? `No photos found in the "${category}" category yet.` : "No photos found."}
      </p>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.slice(0, shown).map((photo) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => onSelect?.(photo)}
            className="text-left"
          >
            <DrivePhoto photo={photo} className="w-full h-48 object-cover rounded-2xl" />
            <p className="mt-2 text-sm">{photo.name}</p>
          </button>
        ))}
      </div>
      {shown < filtered.length && (
        <div className="text-center mt-6">
          <button
            type="button"
            onClick={() => setShown((n) => n + pageSize)}
            className="px-6 py-2 rounded-full bg-stone-800 text-white text-sm"
          >
            Load more photos
          </button>
        </div>
      )}
    </>
  );
}
