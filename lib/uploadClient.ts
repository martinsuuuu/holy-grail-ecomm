// Browser-side uploader for product photos and site videos (Cloudflare R2). Drop-in replacement for
// the old Vercel Blob `upload(name, file, { handleUploadUrl })` call: the video route is told apart by
// its handleUploadUrl.
export async function upload(
  _name: string,
  file: File,
  options: { access?: 'public'; handleUploadUrl: string }
): Promise<{ url: string }> {
  const kind = options.handleUploadUrl.includes('video') ? 'video' : 'image';

  const res = await fetch('/api/admin/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: file.name, type: file.type, size: file.size, kind }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not start the upload');

  const put = await fetch(data.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
  if (!put.ok) throw new Error(`Storage rejected the upload (${put.status})`);

  return { url: data.url };
}
