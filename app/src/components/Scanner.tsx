import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill';
import { useEffect, useRef } from 'react';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

// Serve the reader from our own site, not the package's default CDN.
prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });

export default function Scanner({ onCode, onUnavailable }: {
  onCode: (code: string, format: string) => void; onUnavailable: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const latest = useRef({ onCode, onUnavailable });
  latest.current = { onCode, onUnavailable };

  useEffect(() => {
    let stopped = false;
    let timer = 0;
    let stream: MediaStream | undefined;
    const detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    const look = async () => {
      try {
        const [found] = video.current && video.current.readyState >= 2 ? await detector.detect(video.current) : [];
        if (found && !stopped) latest.current.onCode(found.rawValue, found.format);
      } catch {
        // One unreadable frame: try the next.
      }
      if (!stopped) timer = window.setTimeout(look, 200);
    };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        video.current!.srcObject = stream;
        await video.current!.play();
        void look();
      } catch {
        if (!stopped) latest.current.onUnavailable();
      }
    })();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return <video ref={video} className="camera" muted playsInline aria-label="Camera: point it at a barcode" />;
}
