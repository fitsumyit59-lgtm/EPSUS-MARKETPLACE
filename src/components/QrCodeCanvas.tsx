import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeCanvasProps {
  value: string;
  size?: number;
  className?: string;
}

export const QrCodeGraphic: React.FC<QrCodeCanvasProps> = ({ value, size = 180, className = '' }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toString(value || 'DYNAMIC-EVENTS', {
      type: 'svg',
      margin: 2,
      color: {
        dark: '#09090B',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'Q',
    })
      .then((svgMarkup) => {
        if (!active) return;
        const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
        setDataUrl(encoded);
      })
      .catch(() => {
        if (!active) return;
        QRCode.toDataURL(value || 'DYNAMIC-EVENTS', {
          width: Math.max(512, size * 4),
          margin: 2,
          color: { dark: '#09090B', light: '#FFFFFF' },
          errorCorrectionLevel: 'Q',
        })
          .then((url) => {
            if (active) setDataUrl(url);
          })
          .catch(() => {});
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        className={`bg-white rounded-xl border border-zinc-200 flex items-center justify-center text-[10px] font-mono text-zinc-400 ${className}`}
        style={{ width: size, height: size }}
        aria-label="Generating QR code"
      >
        QR...
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt="Ticket QR Verification Code"
      width={size}
      height={size}
      decoding="sync"
      className={`rounded-xl bg-white p-2 border border-zinc-200 shadow-sm de-qr-crisp ${className}`}
    />
  );
};


