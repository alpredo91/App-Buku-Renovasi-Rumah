'use client';

import imageCompression from 'browser-image-compression';

export async function compressImageForUpload(file: File): Promise<File> {
  const compressed = await imageCompression(file, {
    maxSizeMB: 0.48,
    maxWidthOrHeight: 1600,
    useWebWorker: true,
    fileType: 'image/jpeg',
  });

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'foto';
  return new File([compressed], `${baseName}.jpg`, {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}
