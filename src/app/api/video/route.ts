import { NextRequest } from 'next/server';

const DEFAULT_DRIVE_FILE_ID = '1S73CgPKqHS7Px3d3UYB1P1OrJKEIA69G';
const CHUNK_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB chunks (under Vercel 4.5 MB limit)

const sizeCache = new Map<string, number>();

function getDriveDownloadUrl(fileId: string): string {
  return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
}

async function getTotalSize(fileId: string): Promise<number> {
  const cached = sizeCache.get(fileId);
  if (cached) return cached;

  const url = getDriveDownloadUrl(fileId);
  const res = await fetch(url, {
    headers: { Range: 'bytes=0-0' },
    cache: 'no-store',
  });

  const contentRange = res.headers.get('content-range');
  if (contentRange) {
    const match = contentRange.match(/\/(\d+)$/);
    if (match) {
      const total = Number(match[1]);
      if (Number.isFinite(total) && total > 0) {
        sizeCache.set(fileId, total);
        return total;
      }
    }
  }

  const len = Number(res.headers.get('content-length') || 0);
  if (Number.isFinite(len) && len > 0) {
    sizeCache.set(fileId, len);
    return len;
  }

  throw new Error('Unable to determine video size from upstream.');
}

function getSafeFileId(req: NextRequest): string {
  const raw = req.nextUrl.searchParams.get('id') || DEFAULT_DRIVE_FILE_ID;
  return /^[a-zA-Z0-9_-]{10,80}$/.test(raw) ? raw : DEFAULT_DRIVE_FILE_ID;
}

export async function HEAD(req: NextRequest) {
  try {
    const fileId = getSafeFileId(req);
    const total = await getTotalSize(fileId);
    return new Response(null, {
      status: 200,
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const fileId = getSafeFileId(req);
    const total = await getTotalSize(fileId);
    const rangeHeader = req.headers.get('range');

    let start = 0;
    let end = Math.min(CHUNK_SIZE_BYTES - 1, total - 1);

    if (rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
      if (match) {
        start = match[1] ? Number(match[1]) : 0;
        const requestedEnd = match[2] ? Number(match[2]) : start + CHUNK_SIZE_BYTES - 1;
        end = Math.min(requestedEnd, start + CHUNK_SIZE_BYTES - 1, total - 1);
      }
    }

    if (start < 0 || start >= total || end < start) {
      return new Response(null, {
        status: 416,
        headers: {
          'Content-Range': `bytes */${total}`,
        },
      });
    }

    const upstream = await fetch(getDriveDownloadUrl(fileId), {
      headers: {
        Range: `bytes=${start}-${end}`,
      },
      cache: 'no-store',
    });

    if (!upstream.ok && upstream.status !== 206) {
      return new Response('Upstream video fetch failed', { status: 502 });
    }

    const contentLength = end - start + 1;

    return new Response(upstream.body, {
      status: 206,
      headers: {
        'Content-Type': 'video/mp4',
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Content-Length': String(contentLength),
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch {
    return new Response('Failed to stream video', { status: 500 });
  }
}
