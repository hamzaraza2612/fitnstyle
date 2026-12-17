'use client';
import { useEffect, useRef, useState } from 'react';
import type { Order } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { Icon, Sheet } from './ui';

/** Finds the order a scanned code points to: the slip barcode (order number) or the QR (tracking link). */
export function orderFromCode(text: string, orders: Order[]): Order | undefined {
  const s = text.trim();
  const m = s.match(/\/t\/([A-Za-z0-9_-]+)/);
  if (m) return orders.find((o) => o.track_code === m[1]);
  const n = s.replace(/^#/, '');
  if (/^\d+$/.test(n)) return orders.find((o) => String(o.no) === n);
  return orders.find((o) => o.track_code === s);
}

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Camera scanner for slips. Uses the phone's built-in reader when it has one, otherwise a bundled one. */
export function ScanSheet({ onClose }: { onClose: () => void }) {
  const { data, open } = useStore();
  const { t } = useLang();
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState('');
  const [typed, setTyped] = useState('');
  const [miss, setMiss] = useState('');
  const done = useRef(false);

  const found = (text: string) => {
    if (done.current) return;
    const o = orderFromCode(text, data.orders);
    if (!o) { setMiss(text); return; }
    done.current = true;
    try { navigator.vibrate?.(60); } catch {}
    onClose();
    open({ kind: 'order', id: o.id });
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = () => {};
    let alive = true;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setErr(t('scan_no_camera')); return; }
      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
      try {
        if (BD) {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
          if (!alive || !video.current) return;
          video.current.srcObject = stream;
          await video.current.play();
          const det = new BD({ formats: ['code_128', 'qr_code'] });
          const tick = async () => {
            if (!alive || done.current || !video.current) return;
            try { const r = await det.detect(video.current); if (r[0]) found(r[0].rawValue); } catch {}
            setTimeout(tick, 180);
          };
          void tick();
          stop = () => stream?.getTracks().forEach((x) => x.stop());
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser');
          if (!alive || !video.current) return;
          const reader = new BrowserMultiFormatReader();
          const controls = await reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current, (res) => { if (res) found(res.getText()); });
          stop = () => controls.stop();
        }
      } catch (e) {
        const n = (e as { name?: string })?.name;
        setErr(n === 'NotAllowedError' ? t('scan_denied') : t('scan_no_camera'));
      }
    })();
    return () => { alive = false; stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Sheet onClose={onClose} kicker={t('scan_kicker')} title={t('scan_title')}
      foot={<button className="btn" onClick={onClose}>{t('close')}</button>}>
      {err ? <p className="warn">{err}</p> : (
        <div className="scanbox">
          <video ref={video} playsInline muted aria-label={t('scan_title')} />
          <span className="scanframe" aria-hidden="true" />
        </div>
      )}
      <p className="hint center">{t('scan_hint')}</p>
      {miss && <p className="warn">{t('scan_not_found', { c: miss.slice(0, 60) })}</p>}
      <form className="payadd" onSubmit={(e) => { e.preventDefault(); found(typed); }}>
        <input autoFocus={!!err} inputMode="numeric" placeholder={t('scan_type')} aria-label={t('scan_type')} value={typed} onChange={(e) => { setTyped(e.target.value); setMiss(''); }} />
        <button className="btn primary sm">{t('scan_open')}</button>
      </form>
    </Sheet>
  );
}

export function ScanButton({ className = 'btn' }: { className?: string }) {
  const { t } = useLang();
  const [on, setOn] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setOn(true)}><Icon name="scan" />{t('scan_btn')}</button>
      {on && <ScanSheet onClose={() => setOn(false)} />}
    </>
  );
}
