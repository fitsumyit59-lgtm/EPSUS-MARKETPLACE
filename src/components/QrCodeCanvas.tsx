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
    QRCode.toDataURL(value || 'DYNAMIC-EVENTS', {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#09090B',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        className={`bg-white rounded-xl border border-zinc-200 flex items-center justify-center text-[10px] font-mono text-zinc-400 ${className}`}
        style={{ width: size, height: size }}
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
      className={`rounded-xl bg-white p-2 border border-zinc-200 shadow-sm ${className}`}
    />
  );
};

