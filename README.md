# 📸 ImgVault

A self-hosted photo and video management application designed for **Unraid** and Docker environments. ImgVault automatically indexes your media library, extracts metadata, generates thumbnails, and provides a fast, modern web UI for browsing, searching, and organizing your photos and videos.

**All-in-one:** everything (FastAPI backend, SQLite database, Nginx, React frontend) runs inside a single container. No external database, Redis, or sidecar containers required — all metadata and thumbnails are stored locally on your array.

![ImgVault library view](screenshots/imgvault-library.png)

---

## ✨ Features

- **Automatic Indexing** — Parallel multithreaded scan of your photo directory, indexes new/changed files in the background
- **Quick Reindex** — Skip-hashing scan that picks up only newly added files (seconds instead of hours on large libraries); full reindex still available for metadata refresh
- **EXIF Metadata Extraction** — Camera, lens, ISO, aperture, shutter speed, GPS coordinates
- **Reverse Geocoding** — Language-aware resolution of GPS coordinates to country, city, and location names (via Nominatim) with persistent SQLite cache
- **WebP Thumbnails** — Generates optimized WebP thumbnails for fast grid loading (~30% smaller than JPEG)
- **Video Support** — Indexes MP4, MOV, AVI, MKV, WebM and more; extracts duration, generates 1-second frame thumbnails via ffmpeg, on-the-fly transcoding for MOV/HEVC, HTTP Range streaming
- **HEIC/HEIF Support** — Full support for Apple HEIC/HEIF formats with automatic JPEG conversion for browser display
- **Smart Cleanup** — Finds exact duplicates (by file hash), similar photos (by pHash hamming distance), plus short and oversized videos
- **Map View** — Browse photos by location on an interactive map with server-side clustering and language-aware location names
- **Virtual Albums** — Group photos and videos into custom albums without moving files on disk
- **Statistics Dashboard** — Storage breakdown, camera usage, timeline, and location stats by country/city
- **Folder Browsing** — Navigate your library by folder structure
- **Timeline Slider** — Filter photos by date range
- **Search** — Full-text search across filenames, locations, cameras, and folders
- **Sorting** — Sort the library grid by date, name, file size, duration or media type, ascending or descending. The choice is remembered per browser; month headers only appear while sorting by date
- **Photo Viewer** — Pinch-to-zoom on mobile, scroll-wheel and double-click zoom on desktop, persistent thumbnail strip, swipe navigation
- **Settings Hub** — Centralized view for theme, language, reindexing, stats, cleanup and trash
- **Trash / Recycle Bin** — Soft-delete with auto-purge after 30 days
- **PWA Support** — Installable as a Progressive Web App with offline thumbnail caching via Service Worker
- **Mobile Friendly** — Responsive minimalist dark theme with bottom navigation and iOS-aware layout

---

## 🏗️ Architecture

ImgVault is a single-container application with three components:

| Component | Technology | Description |
|-----------|------------|-------------|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui | SPA with TanStack Query for data fetching |
| **Backend** | Python 3.12, FastAPI, Uvicorn | REST API for indexing, search, and media serving |
| **Database** | SQLite (WAL mode) | Metadata storage with full-text search indexes |
| **Proxy** | Nginx | Serves static frontend, proxies `/api/` to backend |
| **Process Manager** | Supervisor | Manages nginx + uvicorn processes |

```
┌─────────────────────────────────────┐
│           Docker Container          │
│                                     │
│  ┌──────────┐    ┌───────────────┐  │
│  │  Nginx   │───▶│  FastAPI      │  │
│  │  :8080   │    │  :3001        │  │
│  │          │    │               │  │
│  │ Static   │    │ /api/*        │  │
│  │ Files    │    │ Indexer       │  │
│  └──────────┘    │ Geocoder      │  │
│                  │ SQLite DB     │  │
│                  └───────────────┘  │
└─────────────────────────────────────┘
```

---

## 🚀 Installation

### Docker Compose (Recommended)

```yaml
version: "3.8"
services:
  imgvault:
    image: imgvault:latest
    build: .
    container_name: imgvault
    ports:
      - "8180:8080"
    volumes:
      - /path/to/your/photos:/data/photos:rw
      - imgvault_db:/data/db
      - imgvault_thumbs:/data/thumbnails
      - imgvault_transcoded:/data/transcoded
      - imgvault_converted:/data/converted
      - imgvault_trash:/data/trash
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8080/api/health"]
      interval: 30s
      timeout: 5s
      start_period: 60s

volumes:
  imgvault_db:
  imgvault_thumbs:
  imgvault_transcoded:
  imgvault_converted:
  imgvault_trash:
```

### Unraid (Community Applications)

The easiest way to install on Unraid is via the bundled CA template.

1. In Unraid, open the **Apps** tab → **Install from URL** (or paste this template URL into a new container):
   ```
   https://raw.githubusercontent.com/Tjindarr/ImgVault/main/templates/imgvault.xml
   ```
2. Defaults are already set:

   | Field | Value |
   |---|---|
   | **Repository** | `ghcr.io/tjindarr/imgvault:latest` |
   | **WebUI Port** | Host `8180` → Container `8080` |
   | **Photos** | `/mnt/user/Pictures` → `/data/photos` |
   | **Appdata** | `/mnt/user/appdata/imgvault/*` → `/data/db,thumbnails,transcoded,converted,trash` |

3. Adjust the **Photos** path to point at your media library, then click **Apply**. The UI is available at `http://<UNRAID_IP>:8180`.

Manual volume mappings (if not using the template):

| Container Path | Host Path | Description |
|---------------|-----------|-------------|
| `/data/photos` | `/mnt/user/Pictures` | Source media (read-write) |
| `/data/db` | `/mnt/user/appdata/imgvault/db` | SQLite database |
| `/data/thumbnails` | `/mnt/user/appdata/imgvault/thumbs` | Thumbnail cache |
| `/data/transcoded` | `/mnt/user/appdata/imgvault/transcoded` | Video transcode cache |
| `/data/converted` | `/mnt/user/appdata/imgvault/converted` | Image conversion cache |
| `/data/trash` | `/mnt/user/appdata/imgvault/trash` | Recycle bin |

**Port:** `8180` → `8080`

### Building from Source

```bash
# Clone the repository
git clone https://github.com/Tjindarr/ImgVault.git
cd imgvault

# Build the Docker image
docker build -t imgvault .

# Run it
docker run -d \
  --name imgvault \
  -p 8180:8080 \
  -v /path/to/photos:/data/photos \
  -v imgvault_db:/data/db \
  -v imgvault_thumbs:/data/thumbnails \
  -v imgvault_transcoded:/data/transcoded \
  -v imgvault_converted:/data/converted \
  -v imgvault_trash:/data/trash \
  imgvault
```

---

## ⚙️ Configuration

All configuration is done via environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `PHOTOS_DIR` | `/data/photos` | Root directory to scan for media |
| `THUMB_DIR` | `/data/thumbnails` | Thumbnail storage directory |
| `DB_PATH` | `/data/db/snapvault.db` | SQLite database file path |
| `TRANSCODE_DIR` | `/data/transcoded` | Transcoded video cache directory |
| `CONVERT_DIR` | `/data/converted` | Converted image cache directory |
| `TRASH_DIR` | `/data/trash` | Trash/recycle bin directory |

---

## 📡 API Reference

All endpoints are prefixed with `/api/`. The routes below match `backend/main.py`
(they are the source of truth — if this table and the code disagree, the code wins).

### Health & Status

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check (`{"status":"ok","photos_dir":...}`) |
| `GET` | `/api/index-status` | Current indexing status and progress |

### Indexing

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/reindex` | Trigger a full reindex (re-hashes and re-reads metadata for all files) |
| `POST` | `/api/reindex?quick=true` | Quick scan — only indexes files not yet in the database |
| `POST` | `/api/reindex?full=false` | Incremental scan — re-checks changed files only |

Returns `409` if indexing is already running.

### Photos

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/photos` | Search / browse photos (paginated, sortable) |
| `GET` | `/api/photos/{photo_id}` | Get single photo metadata |
| `GET` | `/api/media/{photo_id}` | Serve the original file (images, videos with range support, transcoded on the fly if needed) |
| `GET` | `/api/thumbnails/{photo_id}` | Serve a WebP thumbnail |
| `POST` | `/api/photos/delete` | Move photos to trash — body `{"ids": ["...", "..."]}` |

`GET /api/photos` query parameters:

| Parameter | Values | Default | Meaning |
|-----------|--------|---------|---------|
| `q` | text | — | Filename / location / camera / folder substring |
| `folder` | path prefix | — | Restrict to a folder (prefix match) |
| `date_from`, `date_to` | ISO date | — | Filter on `date_taken` |
| `type` | `image` \| `video` | — | Media type filter |
| `sort` | `date`, `name`, `size`, `duration`, `type`, `indexed` | `date` | Sort key (anything else → `422`) |
| `order` | `asc` \| `desc` | `desc` | Sort direction |
| `limit` | 1–50000 | `200` | Page size |
| `offset` | ≥ 0 | `0` | Page offset |

Sorting notes: rows with no value for the sort key (for example photos without a
taken-date, or images when sorting by duration) always come last, and `id` is the
final tiebreaker so paging stays stable. Sorting by `type` groups images before
videos and orders each group by date.

### Folders

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/folders` | Get folder tree with counts |

### Statistics

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/stats` | Library statistics (counts, storage, cameras, etc.) |

### Map

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/map-photos` | Flat list of geotagged photos (`q`, `folder`, `limit`) |
| `GET` | `/api/map-clusters` | Server-side clustered map data (`q`, `folder`, `country`, `city`) |
| `GET` | `/api/map-countries` | List of countries with photo counts |
| `GET` | `/api/map-cities` | List of cities with photo counts (`country` optional) |

### Cleanup & duplicates

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/cleanup` | Duplicate and similar photo groups plus short/oversized videos |
| `GET` | `/api/duplicates` | Exact duplicate file groups (by `file_hash`) |

### Trash

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/trash` | List trashed items |
| `GET` | `/api/trash/thumbnails/{item_id}` | Thumbnail for a trashed item |
| `POST` | `/api/trash/restore` | Restore items from trash — body `{"ids": [...]}` |
| `POST` | `/api/trash/empty` | Permanently delete from trash — body `{"ids": [...]}` or `{}` / `{"ids": null}` for all |

### Albums

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/albums` | List albums with photo counts and cover |
| `POST` | `/api/albums` | Create album — body `{"name": "...", "description": "..."}` |
| `PUT` | `/api/albums/{album_id}` | Update name/description/cover |
| `DELETE` | `/api/albums/{album_id}` | Delete album (photos stay on disk) |
| `GET` | `/api/albums/{album_id}/photos` | Album photos (`limit`, `offset`) |
| `POST` | `/api/albums/{album_id}/photos` | Add photos — body `{"photo_ids": [...]}` |
| `POST` | `/api/albums/{album_id}/photos/remove` | Remove photos — body `{"photo_ids": [...]}` |

### Recent & settings

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/recent` | Recently added photos (`limit` 1–5000, default 200) |
| `GET` | `/api/settings` | Read stored settings |
| `PUT` | `/api/settings/{key}` | Set a setting value |

---

## 🗂️ Supported Formats

### Images
`.jpg` `.jpeg` `.png` `.gif` `.bmp` `.webp` `.tiff` `.tif` `.heic` `.heif` `.avif`

### Videos
`.mp4` `.mov` `.avi` `.mkv` `.webm` `.m4v` `.wmv` `.flv`

> **Note:** HEIC/HEIF, TIFF, BMP, and AVIF images are automatically converted to JPEG for browser display. MOV, AVI, MKV, WMV, and FLV videos are transcoded to MP4 on first play.

---

## 🧠 Technical Details

### Indexing Pipeline

1. **File Discovery** — Recursively scans `PHOTOS_DIR` for supported media files
2. **Change Detection** — Compares file hash (size + mtime + first 8KB) against stored hashes; skips unchanged files. Quick mode skips hashing entirely and only processes paths not yet in the database
3. **Parallel Processing** — Multithreaded worker pool extracts metadata and generates thumbnails concurrently
4. **Metadata Extraction** — EXIF data via `exifread` (JPEG/TIFF) or Pillow (HEIC/PNG/WebP)
5. **Thumbnail Generation** — WebP thumbnails at 400×400 max using Pillow (images) or ffmpeg 1-second frame extraction (videos)
6. **Perceptual Hashing** — Computes pHash via `imagehash` for content-based similarity detection
7. **Reverse Geocoding** — GPS coordinates → country/city/location via Nominatim API with SQLite-backed cache (~1km grid)
8. **Database Upsert** — Stores all metadata in SQLite with WAL mode for concurrent reads

### Similarity Detection

- **Exact Duplicates**: Matched by `file_hash` (identical file content)
- **Similar Photos**: Matched by pHash hamming distance ≤ 10 (configurable), detecting visually similar images regardless of resolution, format, or minor edits

### Performance Optimizations

- **SQLite WAL mode** for concurrent read/write
- **Composite indexes** on `(country, city)`, `(folder)`, `(date_taken)`, `(phash)`
- **Server-side map clustering** — Groups thousands of markers into clusters via SQL aggregation
- **Persistent geocode cache** — Avoids redundant Nominatim API calls across reindexes
- **Service Worker caching** — Thumbnails cached for 30 days (up to 5,000 entries), API metadata cached for 5 minutes
- **WebP thumbnails** — ~30% smaller than JPEG equivalents

---

## 🛠️ Development

### Prerequisites

- Node.js 20+
- Python 3.12+
- ffmpeg / ffprobe

### Frontend

```bash
npm install --legacy-peer-deps   # the lockfile has a peer conflict (react-leaflet-cluster); the Dockerfile does the same
npm run dev
```

The dev server runs on `http://localhost:8080` and proxies `/api/` requests to the backend at `:3001`.

### Backend

```bash
cd backend
pip install -r requirements.txt
export PHOTOS_DIR=/path/to/your/photos
export THUMB_DIR=/tmp/thumbs
export DB_PATH=/tmp/snapvault.db
python -m uvicorn main:app --host 0.0.0.0 --port 3001 --reload
```

### Running Tests

```bash
npm run test                            # Frontend unit tests (Vitest)
cd backend && python3 -m unittest       # Backend unit tests (stdlib unittest; runs against a temp DB)
```

Playwright is configured (`playwright.config.ts`) but no E2E specs exist yet.

---

## 📄 License

MIT — see [LICENSE](LICENSE).
