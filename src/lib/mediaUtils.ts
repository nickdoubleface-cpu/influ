import { InfluAttachment, MAX_INFLU_VIDEO_DURATION_SECONDS } from '../types';

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDurationHms(sec?: number): string {
  if (!sec || sec <= 0) return '';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function inferMediaKind(
  urlOrName: string,
  mimeType = ''
): InfluAttachment['kind'] {
  const mime = mimeType.toLowerCase();
  const clean = urlOrName.split('?')[0].toLowerCase();
  if (mime.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|bmp|avif|heic|heif|ico|tif|tiff)$/.test(clean)) {
    return 'photo';
  }
  if (mime.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi|m4v|3gp|ogv|flv|wmv)$/.test(clean)) {
    return 'video';
  }
  if (mime.startsWith('audio/') || /\.(mp3|wav|ogg|aac|flac|m4a|opus)$/.test(clean)) {
    return 'audio';
  }
  if (
    mime.includes('zip') ||
    mime.includes('rar') ||
    mime.includes('7z') ||
    mime.includes('tar') ||
    mime.includes('gzip') ||
    mime.includes('compressed') ||
    /\.(zip|rar|7z|tar|gz|bz2|xz)$/.test(clean)
  ) {
    return 'archive';
  }
  if (
    mime.startsWith('text/') ||
    mime.includes('pdf') ||
    mime.includes('word') ||
    mime.includes('excel') ||
    mime.includes('spreadsheet') ||
    mime.includes('powerpoint') ||
    mime.includes('presentation') ||
    mime.includes('opendocument') ||
    mime.includes('json') ||
    /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|rtf|odt|ods|odp|json|md|epub)$/.test(clean)
  ) {
    return 'document';
  }
  return 'other';
}

export async function readVideoDurationSeconds(file: File): Promise<number | undefined> {
  if (!file.type.startsWith('video/') && inferMediaKind(file.name, file.type) !== 'video') {
    return undefined;
  }
  return new Promise<number | undefined>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const cleanup = () => {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
    };
    const timer = window.setTimeout(() => {
      cleanup();
      resolve(undefined);
    }, 6000);

    video.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const duration = Number.isFinite(video.duration) ? Math.round(video.duration) : undefined;
      cleanup();
      if (duration !== undefined && duration > MAX_INFLU_VIDEO_DURATION_SECONDS) {
        reject(
          new Error(
            `Videyo "${file.name}" dire ${formatDurationHms(duration)} — li depase limit maksimòm 02:00:00 (2 èdtan) pou Rezo INFLU.`
          )
        );
        return;
      }
      resolve(duration);
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(undefined);
    };
    video.src = objectUrl;
  });
}
