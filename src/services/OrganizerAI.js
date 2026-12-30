import axios from 'axios';
import HttpService from './HttpService';

// Cliente aislado. El token del VPS nunca se envía al proceso local.
const local = axios.create({ baseURL: 'http://127.0.0.1:19471', timeout: 195000 });
const http = new HttpService();

export async function checkWorker(signal) {
  return (await local.post('/status', {}, { signal, timeout: 4000 })).data;
}

export function nearby(files, index) {
  const names = [];
  for (let distance = 1; distance <= 12 && names.length < 6; distance++) {
    for (const f of [files[index - distance], files[index + distance]]) {
      if (f?.type === 'anchor') names.push(f.name);
    }
  }
  return names;
}

export async function classifyImage(name, names, en, signal) {
  const { data } = await http.getRaw('/organizer/image', { params: { name }, responseType: 'blob', signal });
  const bitmap = await createImageBitmap(data);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const image = canvas.toDataURL('image/jpeg', 0.86).split(',')[1];
  const { data: result } = await local.post('/match', { names, image, en }, { signal });
  const target = result.choice === 'trash' ? 'trash' : names[Number(result.choice)] || 'pending';
  return { target, reason: result.reason };
}
