import { getSessionToken } from './api';

export type RealtimeStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export interface RealtimePacket {
  type: string;
  stateVersion?: number;
  syncRequired?: boolean;
  [key: string]: any;
}

type PacketListener = (packet: RealtimePacket) => void;
type StatusListener = (status: RealtimeStatus) => void;

class RealtimeClientManager {
  private ws: WebSocket | null = null;
  private sseAbort: AbortController | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private status: RealtimeStatus = 'connecting';
  private packetListeners = new Set<PacketListener>();
  private statusListeners = new Set<StatusListener>();
  private started = false;
  private retryAttempt = 0;
  private wsFailureCount = 0;
  private lastKnownVersion = 0;

  public start() {
    if (this.started) return;
    this.started = true;

    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);
    document.addEventListener('visibilitychange', this.handleVisibility);

    this.connect();
  }

  public stop() {
    this.started = false;
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.teardownTransport();
  }

  public setKnownVersion(version: number) {
    if (version > this.lastKnownVersion) {
      this.lastKnownVersion = version;
    }
  }

  public refreshAuth() {
    if (!this.started) return;
    const token = getSessionToken();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'auth',
          token: token || undefined,
          sinceVersion: this.lastKnownVersion,
        })
      );
      return;
    }
    // Reconnect SSE/WS cleanly under updated credentials
    this.teardownTransport();
    this.retryAttempt = 0;
    this.connect();
  }

  public subscribe(onPacket: PacketListener, onStatus?: StatusListener): () => void {
    this.packetListeners.add(onPacket);
    if (onStatus) {
      this.statusListeners.add(onStatus);
      onStatus(this.status);
    }
    this.start();
    return () => {
      this.packetListeners.delete(onPacket);
      if (onStatus) this.statusListeners.delete(onStatus);
    };
  }

  private setStatus(next: RealtimeStatus) {
    if (this.status === next) return;
    this.status = next;
    for (const listener of this.statusListeners) {
      listener(next);
    }
  }

  private emitPacket(packet: RealtimePacket) {
    if (typeof packet.stateVersion === 'number' && packet.stateVersion > this.lastKnownVersion) {
      this.lastKnownVersion = packet.stateVersion;
    }
    for (const listener of this.packetListeners) {
      try {
        listener(packet);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  private handleOnline = () => {
    this.retryAttempt = 0;
    this.wsFailureCount = 0;
    if (!this.ws && !this.sseAbort) {
      this.connect();
    } else {
      this.refreshAuth();
    }
  };

  private handleOffline = () => {
    this.setStatus('offline');
  };

  private handleVisibility = () => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping' }));
      } else if (!this.sseAbort) {
        this.retryAttempt = 0;
        this.connect();
      }
    }
  };

  private teardownTransport() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    if (this.sseAbort) {
      this.sseAbort.abort();
      this.sseAbort = null;
    }
  }

  private scheduleReconnect() {
    if (!this.started) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.setStatus('offline');
      return;
    }
    if (this.reconnectTimer) return;
    this.setStatus('reconnecting');
    const delay = Math.min(15_000, 500 * Math.pow(1.8, this.retryAttempt));
    this.retryAttempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private connect() {
    if (!this.started) return;
    this.teardownTransport();

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.setStatus('offline');
      return;
    }

    this.setStatus(this.retryAttempt > 0 ? 'reconnecting' : 'connecting');

    // Use SSE fallback automatically if WebSocket failed twice consecutively
    if (this.wsFailureCount >= 2 || typeof WebSocket === 'undefined') {
      this.connectSse();
      return;
    }

    this.connectWebSocket();
  }

  private connectWebSocket() {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    let opened = false;

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      const openTimeout = setTimeout(() => {
        if (!opened && ws.readyState !== WebSocket.OPEN) {
          this.wsFailureCount += 1;
          try {
            ws.close();
          } catch {
            // ignore
          }
        }
      }, 3500);

      ws.onopen = () => {
        opened = true;
        clearTimeout(openTimeout);
        this.wsFailureCount = 0;
        this.retryAttempt = 0;
        this.setStatus('connected');

        const token = getSessionToken();
        ws.send(
          JSON.stringify({
            type: 'auth',
            token: token || undefined,
            sinceVersion: this.lastKnownVersion,
          })
        );

        this.pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25_000);
      };

      ws.onmessage = (event) => {
        try {
          const packet = JSON.parse(String(event.data || '{}')) as RealtimePacket;
          if (packet.type === 'pong') return;
          this.emitPacket(packet);
        } catch {
          // ignore invalid frames
        }
      };

      ws.onerror = () => {
        if (!opened) this.wsFailureCount += 1;
      };

      ws.onclose = () => {
        clearTimeout(openTimeout);
        if (this.pingTimer) {
          clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (this.ws === ws) {
          this.ws = null;
          this.scheduleReconnect();
        }
      };
    } catch {
      this.wsFailureCount += 1;
      this.connectSse();
    }
  }

  private async connectSse() {
    const controller = new AbortController();
    this.sseAbort = controller;
    const headers: Record<string, string> = { Accept: 'text/event-stream' };
    const token = getSessionToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    try {
      const res = await fetch(`/api/realtime/stream?sinceVersion=${this.lastKnownVersion}`, {
        method: 'GET',
        credentials: 'include',
        headers,
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error('SSE stream failed');
      }

      this.retryAttempt = 0;
      this.setStatus('connected');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';
        for (const chunk of parts) {
          for (const line of chunk.split('\n')) {
            if (line.startsWith('data:')) {
              const raw = line.slice(5).trim();
              if (!raw) continue;
              try {
                const packet = JSON.parse(raw) as RealtimePacket;
                this.emitPacket(packet);
              } catch {
                // ignore
              }
            }
          }
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
    }

    if (this.sseAbort === controller) {
      this.sseAbort = null;
      this.scheduleReconnect();
    }
  }
}

export const realtimeClient = new RealtimeClientManager();
