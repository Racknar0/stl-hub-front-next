// El tamaño en bytes puede llegar como BigInt serializado por la API.
function positiveBytes(value) {
  const n = typeof value === 'bigint' || (typeof value === 'string' && /^\d+$/.test(value))
    ? Number(value) : value;
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function modelFileSize(asset) {
  return positiveBytes(asset?.archiveSizeB) ?? positiveBytes(asset?.fileSizeB);
}

export function formatBytes(value, compact = false) {
  let size = positiveBytes(value);
  if (size === null) return compact ? '' : 'N/A';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i += 1;
  }
  const text = size.toFixed(i === 0 || (compact && size >= 100) ? 0 : 2);
  return `${compact ? Number(text) : text} ${units[i]}`;
}
