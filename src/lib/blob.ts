import { put, del } from '@vercel/blob';

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB server guard (setelah kompresi < 480 KB)

export async function uploadImageToBlob(
  file: File,
  folder: 'nota' | 'catatan'
): Promise<string> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error('BLOB_READ_WRITE_TOKEN belum disetel di environment.');
  }

  if (!file.type.startsWith('image/')) {
    throw new Error('File yang diunggah harus berupa gambar.');
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      'Ukuran gambar terlalu besar. Pastikan kompresi browser berjalan.'
    );
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const pathname = `${folder}/${Date.now()}-${safeName}`;

  const blob = await put(pathname, file, {
    access: 'private' as unknown as 'public',
    addRandomSuffix: true,
    contentType: file.type || 'image/jpeg',
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });

  return `/api/blob?url=${encodeURIComponent(blob.url)}`;
}

export async function deleteBlobIfExists(url: string | null | undefined) {
  if (!url || !process.env.BLOB_READ_WRITE_TOKEN) return;

  let targetUrl = url;
  if (url.startsWith('/api/blob?')) {
    const parsed = new URL(url, 'http://localhost');
    targetUrl = parsed.searchParams.get('url') ?? '';
  }

  if (!targetUrl.includes('blob.vercel-storage.com')) return;

  try {
    await del(targetUrl, { token: process.env.BLOB_READ_WRITE_TOKEN });
  } catch (err) {
    console.warn('Gagal menghapus file blob lama:', err);
  }
}
