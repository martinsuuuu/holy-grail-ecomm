import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import crypto from 'node:crypto';
import { authOptions } from '@/lib/auth';
import { isAdmin, isBackOffice } from '@/lib/roles';
import { presignPut, publicUrlFor, r2Config } from '@/lib/r2';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_IMAGE = 15 * 1024 * 1024;
const MAX_VIDEO = 300 * 1024 * 1024;

// Hands the browser a short-lived URL to upload one file straight to R2.
// Photos: admin and staff. Site videos: admin only.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !isBackOffice(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const cfg = r2Config();
  if (!cfg) {
    return NextResponse.json({ error: 'File storage is not configured yet (R2 settings missing)' }, { status: 503 });
  }

  const { name, type, size, kind } = await request.json();
  const isVideo = kind === 'video';
  if (isVideo && !isAdmin(session.user.role)) {
    return NextResponse.json({ error: 'Only the admin can upload site videos' }, { status: 401 });
  }
  if (typeof name !== 'string' || typeof type !== 'string' || !(isVideo ? VIDEO_TYPES : IMAGE_TYPES).includes(type)) {
    return NextResponse.json({ error: isVideo ? 'Upload an MP4, WebM or MOV video' : 'Upload a JPG, PNG, WebP, GIF or SVG image' }, { status: 400 });
  }
  if (typeof size === 'number' && size > (isVideo ? MAX_VIDEO : MAX_IMAGE)) {
    return NextResponse.json({ error: isVideo ? 'Video is over 300 MB' : 'Image is over 15 MB' }, { status: 400 });
  }

  const safeName = name.normalize('NFKD').replace(/[^\w.\-]+/g, '-').replace(/-+/g, '-').slice(-60) || 'file';
  const key = `${isVideo ? 'videos' : 'images'}/${new Date().toISOString().slice(0, 7)}/${crypto.randomBytes(6).toString('hex')}-${safeName}`;

  return NextResponse.json({ uploadUrl: presignPut(cfg, key), url: publicUrlFor(cfg, key) });
}
