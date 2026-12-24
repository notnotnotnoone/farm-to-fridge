import { useRef, useState } from 'react';
import type { ProductReply } from '../../server/products.ts';
import { ApiFailure, getProduct } from './api.ts';
import { createScanGate } from './scan.ts';

const MESSAGES: Record<string, string> = {
  offline: 'No signal. Search by name instead.',
  'slow-down': 'Too many scans in a minute. Wait a moment, or search by name.',
  'bad-barcode': "That isn't a full barcode. Check the digits.",
};

// Looks barcodes up, from the camera or typed. Only the latest one counts.
// `fill` can stand in for an answer the AI could not give.
export function useScan(fill?: (reply: ProductReply) => ProductReply | null) {
  const [reply, setReply] = useState<ProductReply | null>(null);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('');
  const gate = useRef(createScanGate());
  const latest = useRef(0);

  const look = async (code: string, format?: string) => {
    const mine = ++latest.current;
    setMessage('Looking it up…');
    setReply(null);
    try {
      const answer = await getProduct(code, format);
      if (mine !== latest.current) return;
      const stand = fill?.(answer) ?? null;
      setSaved(stand !== null);
      setReply(stand ?? answer);
      setMessage('');
    } catch (err) {
      if (mine !== latest.current) return;
      setMessage(MESSAGES[err instanceof ApiFailure ? err.code : ''] ?? "Couldn't look that up. Search by name instead.");
    }
  };
  const seen = (code: string, format: string) => {
    if (gate.current(code, Date.now())) void look(code, format);
  };
  return { reply, saved, message, look, seen, clear: () => setReply(null) };
}
