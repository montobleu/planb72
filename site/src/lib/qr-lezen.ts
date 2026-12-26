// QR-codes lezen met de camera of uit een foto. Eerst de BarcodeDetector van de browser; waar die ontbreekt
// (iPhone, Firefox, sommige computers) de lezer uit het pakket qr (MIT of Apache-2.0), pas geladen als hij nodig is.
// De camera werkt alleen op een beveiligd adres (https of 127.0.0.1); een foto kiezen werkt overal.

type Lezer = (bron: HTMLVideoElement | ImageBitmap | HTMLImageElement) => Promise<string | null>;

async function eigenLezer(): Promise<Lezer> {
  const { default: decodeQR } = await import('qr/decode.js');
  const doek = document.createElement('canvas');
  const ctx = doek.getContext('2d', { willReadFrequently: true })!;
  return async (bron) => {
    const b = bron instanceof HTMLVideoElement ? bron.videoWidth : bron instanceof HTMLImageElement ? bron.naturalWidth : bron.width;
    const h = bron instanceof HTMLVideoElement ? bron.videoHeight : bron instanceof HTMLImageElement ? bron.naturalHeight : bron.height;
    if (!b || !h) return null;
    const video = bron instanceof HTMLVideoElement;
    const schaal = Math.min(1, (video ? 1280 : 2400) / Math.max(b, h));
    doek.width = Math.round(b * schaal);
    doek.height = Math.round(h * schaal);
    ctx.drawImage(bron, 0, 0, doek.width, doek.height);
    try {
      return decodeQR(ctx.getImageData(0, 0, doek.width, doek.height), { timeLimit: video ? 60 : 3000 }) || null;
    } catch {
      return null; // geen (leesbare) code in beeld
    }
  };
}

async function maakLezer(): Promise<Lezer> {
  const BD = (globalThis as any).BarcodeDetector;
  try {
    if (BD && (await BD.getSupportedFormats()).includes('qr_code')) {
      const d = new BD({ formats: ['qr_code'] });
      let reserve: Lezer | null = null;
      return async (bron) => {
        if (reserve) return reserve(bron);
        try {
          return (await d.detect(bron))[0]?.rawValue || null;
        } catch {
          // Op Android haalt de browser dit onderdeel soms pas later op; zonder internet lukt dat niet.
          reserve = await eigenLezer();
          return reserve(bron);
        }
      };
    }
  } catch {}
  return eigenLezer();
}

export const cameraMogelijk = () => !!navigator.mediaDevices?.getUserMedia;

export class CameraGeweigerd extends Error {}

/**
 * Toont de camera in `video` tot er een code gelezen is. De stroom blijft open tot stop(): zolang de camera
 * aanstaat geeft de browser bij WebRTC het echte netwerkadres, en dat helpt om te verbinden.
 */
export async function leesMetCamera(video: HTMLVideoElement, signaal: AbortSignal): Promise<{ tekst: string; stop: () => void } | null> {
  let stroom: MediaStream;
  try {
    stroom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
  } catch {
    throw new CameraGeweigerd();
  }
  const stop = () => { stroom.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  if (signaal.aborted) { stop(); return null; }
  try {
    video.srcObject = stroom;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    const lees = await maakLezer();
    while (!signaal.aborted) {
      const tekst = await lees(video);
      if (tekst && !signaal.aborted) return { tekst, stop };
      await new Promise((ok) => setTimeout(ok, 120));
    }
  } catch (e) {
    stop();
    if (signaal.aborted) return null;
    throw e;
  }
  stop();
  return null;
}

/** Leest een QR-code uit een foto (bestand of genomen met de camera-app). */
export async function leesUitFoto(bestand: File): Promise<string | null> {
  const url = URL.createObjectURL(bestand);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return (await (await maakLezer())(img)) ?? (await (await eigenLezer())(img));
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Kort het camera-recht vragen, zodat de browser het echte netwerkadres gebruikt. Geeft stop() terug. */
export async function metCamerarecht(): Promise<(() => void) | null> {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    return () => s.getTracks().forEach((t) => t.stop());
  } catch {
    return null;
  }
}
