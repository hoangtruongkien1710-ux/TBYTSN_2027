'use client';

import jsQR from 'jsqr';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Lấy id thiết bị từ nội dung mã QR (địa chỉ dạng .../thiet-bi/123) */
function deviceIdFrom(text: string): number | null {
  const m = /\/thiet-bi\/(\d+)(?:[/?#]|$)/.exec(text.trim());
  return m ? Number(m[1]) : null;
}

export function Scanner() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'idle' | 'starting' | 'scanning' | 'unsupported' | 'denied'>('idle');
  const [msg, setMsg] = useState('');
  const [code, setCode] = useState('');

  const handle = useCallback(
    (text: string) => {
      const id = deviceIdFrom(text);
      if (id) {
        setMsg('Đã đọc được mã, đang mở thiết bị...');
        router.push(`/thiet-bi/${id}`);
        return true;
      }
      setMsg(`Mã QR này không phải nhãn thiết bị của app: ${text.slice(0, 120)}`);
      return false;
    },
    [router],
  );

  const decode = (source: CanvasImageSource, w: number, h: number) => {
    const canvas = (canvasRef.current ??= document.createElement('canvas'));
    const scale = Math.min(1, 800 / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' })?.data ?? null;
  };

  // Quét liên tục từ camera khi đã bật
  useEffect(() => {
    if (status !== 'scanning') return;
    const video = videoRef.current;
    let raf = 0;
    let stopped = false;
    let last = 0;
    const tick = (t: number) => {
      if (stopped || !video) return;
      if (t - last > 150 && video.readyState >= 2 && video.videoWidth) {
        last = t;
        const text = decode(video, video.videoWidth, video.videoHeight);
        if (text && handle(text)) { stopped = true; return; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }, [status, handle]);

  // Tắt camera khi rời trang
  useEffect(() => () => {
    const s = videoRef.current?.srcObject as MediaStream | null;
    s?.getTracks().forEach((t) => t.stop());
  }, []);

  const start = async () => {
    setMsg('');
    if (!navigator.mediaDevices?.getUserMedia) { setStatus('unsupported'); return; }
    setStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      const v = videoRef.current;
      if (!v) return;
      v.srcObject = stream;
      await v.play();
      setStatus('scanning');
    } catch {
      setStatus('denied');
    }
  };

  const fromFile = (file: File) => {
    setMsg('Đang đọc ảnh...');
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const text = decode(img, img.naturalWidth, img.naturalHeight);
      URL.revokeObjectURL(url);
      if (text) handle(text);
      else setMsg('Không tìm thấy mã QR trong ảnh. Hãy chụp gần hơn, đủ sáng và không bị mờ.');
    };
    img.onerror = () => { URL.revokeObjectURL(url); setMsg('Không đọc được ảnh.'); };
    img.src = url;
  };

  return (
    <div className="scan-wrap">
      <div className="panel" style={{ display: 'grid', gap: 12 }}>
        <h3 style={{ margin: 0 }}>Quét mã QR trên nhãn thiết bị</h3>
        <div className="scan-video" hidden={status !== 'scanning' && status !== 'starting'}>
          <video ref={videoRef} playsInline muted />
          <div className="scan-frame" />
        </div>
        {status !== 'scanning' && status !== 'starting' && (
          <button type="button" className="btn primary" onClick={start}>Bật camera để quét</button>
        )}
        {status === 'scanning' && <div className="scan-msg">Đưa mã QR vào giữa khung, app sẽ tự mở thiết bị.</div>}
        {status === 'unsupported' && (
          <div className="scan-msg">Trình duyệt không cho mở camera trực tiếp (thường do app đang chạy bằng http, chưa có https). Hãy dùng nút chụp ảnh bên dưới.</div>
        )}
        {status === 'denied' && <div className="scan-msg">Không mở được camera. Hãy cho phép quyền camera cho trang này, hoặc dùng nút chụp ảnh bên dưới.</div>}
        <label className="btn secondary" style={{ textAlign: 'center' }}>
          Chụp ảnh / chọn ảnh mã QR
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) fromFile(f); e.target.value = ''; }} />
        </label>
        {msg && <div className="scan-msg" role="status">{msg}</div>}
      </div>

      <form
        className="panel"
        style={{ display: 'grid', gap: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          const v = code.trim();
          if (v) router.push(`/thiet-bi?q=${encodeURIComponent(v)}`);
        }}
      >
        <label className="label">Hoặc nhập mã / serial thiết bị
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="VD: MOCK.KD.001 hoặc số serial" />
        </label>
        <button className="btn secondary" type="submit">Tìm thiết bị</button>
      </form>
    </div>
  );
}
