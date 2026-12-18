import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Download,
  FileAudio,
  FileText,
  Film,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Maximize2,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react';
import { UnifiedMediaAsset, User } from '../../types';
import { hasAdminPermission } from '../../lib/adminPermissions';
import { api } from '../../services/api';
import { formatRelativeTime, resolveMediaUrl, type UploadFolder } from '../../lib/media';
import { useOverlayDismiss } from '../../lib/navigation';
import {
  formatUploadBytes,
  UploadProgressBar,
  type UploadProgressState,
} from '../../components/UploadProgressBar';
import { PageStage } from '../../components/MotionPrimitives';
import {
  AdminDataToolbar,
  AdminPaginationBar,
  exportRowsToCsv,
} from '../../components/admin/AdminDataToolbar';

interface AdminMediaSectionProps {
  currentUser: User;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const PAGE_SIZE = 16;

function inferUploadFolder(file: File): UploadFolder {
  const mime = (file.type || '').toLowerCase();
  const ext = file.name.toLowerCase().split('.').pop() || '';
  if (mime.startsWith('video/') || ['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v', 'ogv', '3gp'].includes(ext)) {
    return 'videos';
  }
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'aac', 'm4a', 'flac', 'ogg'].includes(ext)) {
    return 'audio';
  }
  if (['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'txt', 'csv'].includes(ext)) {
    return 'documents';
  }
  return 'posters';
}

export const AdminMediaSection: React.FC<AdminMediaSectionProps> = ({
  currentUser,
  onToast,
}) => {
  const canManage = hasAdminPermission(currentUser, 'media.manage');

  const [assets, setAssets] = useState<UnifiedMediaAsset[]>([]);
  const [totalBytes, setTotalBytes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyUrl, setBusyUrl] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'largest' | 'unreferenced'>('newest');
  const [page, setPage] = useState(1);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressState | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<UploadProgressState | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);

  const [previewAsset, setPreviewAsset] = useState<UnifiedMediaAsset | null>(null);
  useOverlayDismiss(Boolean(previewAsset), () => setPreviewAsset(null));

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminMedia();
      setAssets(res.assets || []);
      setTotalBytes(Number(res.totalBytes || 0));
    } catch (err: any) {
      onToast('error', err.message || 'Could not load media inventory.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadMedia();
  }, [loadMedia]);

  const handleUploadFiles = async (files: FileList | File[]) => {
    if (!canManage) return;
    const queue = Array.from(files);
    if (queue.length === 0) return;

    let uploadedCount = 0;
    for (let i = 0; i < queue.length; i++) {
      const file = queue[i];
      const folder = inferUploadFolder(file);
      const controller = new AbortController();
      uploadAbortRef.current = controller;
      const prefix = queue.length > 1 ? `[${i + 1}/${queue.length}] ` : '';

      setUploadProgress({
        percent: 0,
        loaded: 0,
        total: file.size,
        fileName: file.name,
        label: `${prefix}Uploading original ${file.name}`,
        status: 'preparing',
      });

      try {
        await api.uploadBinaryMedia(file, folder, {
          signal: controller.signal,
          onProgress: (info) =>
            setUploadProgress({
              ...info,
              fileName: file.name,
              label: `${prefix}Uploading original ${file.name}`,
            }),
        });
        uploadedCount += 1;
      } catch (err: any) {
        onToast('error', err.message || `Failed to upload ${file.name}.`);
        if (String(err?.message || '').toLowerCase().includes('cancel')) {
          break;
        }
      } finally {
        uploadAbortRef.current = null;
      }
    }

    setUploadProgress(null);
    if (uploadedCount > 0) {
      await loadMedia();
      onToast(
        'success',
        `Saved ${uploadedCount} original-quality file${uploadedCount === 1 ? '' : 's'} with SHA-256 verification.`
      );
    }
  };

  const handleDownloadOriginal = async (asset: UnifiedMediaAsset) => {
    const controller = new AbortController();
    downloadAbortRef.current = controller;
    const targetName = asset.originalName || asset.filename;
    setDownloadProgress({
      percent: 0,
      loaded: 0,
      total: asset.sizeBytes,
      fileName: targetName,
      label: `Downloading original ${targetName}`,
      status: 'downloading',
    });

    try {
      const result = await api.downloadFileWithProgress(asset.url, targetName, {
        signal: controller.signal,
        onProgress: (info) =>
          setDownloadProgress({
            ...info,
            fileName: targetName,
            label: `Downloading original ${targetName}`,
          }),
      });
      onToast(
        'success',
        `Downloaded "${result.fileName}" (${formatUploadBytes(result.size)}) in original quality.`
      );
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        onToast('info', 'Download cancelled.');
      } else {
        onToast('error', err.message || 'Could not download original file.');
      }
    } finally {
      downloadAbortRef.current = null;
      setDownloadProgress(null);
    }
  };

  const stats = useMemo(() => {
    const archivedCount = assets.filter((a) => a.isArchived).length;
    const unreferencedCount = assets.filter((a) => a.referencedBy.length === 0).length;
    const byCategory = new Map<string, { count: number; bytes: number }>();
    for (const a of assets) {
      const cur = byCategory.get(a.category) || { count: 0, bytes: 0 };
      cur.count += 1;
      cur.bytes += Number(a.sizeBytes || 0);
      byCategory.set(a.category, cur);
    }
    return {
      archivedCount,
      unreferencedCount,
      byCategory: Array.from(byCategory.entries()).sort((a, b) => b[1].bytes - a[1].bytes),
    };
  }, [assets]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = assets.filter((a) => {
      if (categoryFilter === 'archived' && !a.isArchived) return false;
      else if (categoryFilter === 'unreferenced' && a.referencedBy.length > 0) return false;
      else if (
        categoryFilter !== 'all' &&
        categoryFilter !== 'archived' &&
        categoryFilter !== 'unreferenced' &&
        a.category !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        a.filename.toLowerCase().includes(q) ||
        String(a.originalName || '').toLowerCase().includes(q) ||
        a.url.toLowerCase().includes(q) ||
        a.referencedBy.some((r) => r.toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'largest') return Number(b.sizeBytes || 0) - Number(a.sizeBytes || 0);
      if (sortBy === 'unreferenced') return a.referencedBy.length - b.referencedBy.length;
      return String(b.recordedAt).localeCompare(String(a.recordedAt));
    });
  }, [assets, query, categoryFilter, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [query, categoryFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  const handleArchiveToggle = async (asset: UnifiedMediaAsset) => {
    if (!canManage) return;
    setBusyUrl(asset.url);
    try {
      const res = asset.isArchived
        ? await api.restoreMediaAsset(asset.url)
        : await api.archiveMediaAsset(asset.url);
      setAssets(res.assets || []);
      setTotalBytes(Number(res.totalBytes || 0));
      onToast(
        'success',
        asset.isArchived
          ? `Restored "${asset.originalName || asset.filename}" to active library.`
          : `Archived "${asset.originalName || asset.filename}" (existing public links preserved).`
      );
    } catch (err: any) {
      onToast('error', err.message || 'Could not update asset archive status.');
    } finally {
      setBusyUrl(null);
    }
  };

  const handleExportCsv = () => {
    exportRowsToCsv(
      'dynamic-events-media-inventory.csv',
      ['Original Name', 'Stored Filename', 'Category', 'MIME', 'Size Bytes', 'SHA-256', 'References', 'Archived', 'URL', 'Recorded At'],
      filtered.map((a) => [
        a.originalName || a.filename,
        a.filename,
        a.category,
        a.mimeType,
        a.sizeBytes,
        a.sha256 || '',
        a.referencedBy.join('; '),
        a.isArchived ? 'Yes' : 'No',
        a.url,
        a.recordedAt,
      ])
    );
    onToast('success', 'Exported media inventory CSV.');
  };

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Media &amp; Content Library
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Original-quality persistent storage with SHA-256 verification and real-time uploads &amp; downloads for images, videos, audio, documents, and archives.
          </p>
        </div>
        <button
          type="button"
          onClick={loadMedia}
          className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Rescan Storage
        </button>
      </div>

      {/* Original-Quality Drag & Drop Upload Zone */}
      {canManage && (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              void handleUploadFiles(e.dataTransfer.files);
            }
          }}
          className={`flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-3xl border border-dashed cursor-pointer transition-colors de-surface-specular ${
            isDragging
              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
              : 'border-[var(--surface-border)] hover:border-[var(--accent)]'
          }`}
        >
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <div className="w-11 h-11 rounded-2xl de-bg-accent-soft de-text-accent flex items-center justify-center shrink-0">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-[var(--text-primary)]">
                Drop files here or click to upload originals
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Preserves 100% native quality (Images, 4K Video, Audio, PDF, Office Docs, ZIP · up to 500 MB per file).
              </div>
            </div>
          </div>
          <span className="min-h-[40px] px-4 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-2 shrink-0 whitespace-nowrap">
            Select Files
          </span>
          <input
            type="file"
            multiple
            accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt,.csv"
            onChange={(e) => {
              if (e.target.files?.length) {
                void handleUploadFiles(e.target.files);
              }
              e.target.value = '';
            }}
            className="hidden"
          />
        </label>
      )}

      {uploadProgress && (
        <UploadProgressBar
          progress={uploadProgress}
          onCancel={() => uploadAbortRef.current?.abort()}
        />
      )}

      {downloadProgress && (
        <UploadProgressBar
          progress={downloadProgress}
          onCancel={() => downloadAbortRef.current?.abort()}
        />
      )}

      {/* Storage KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl border de-surface de-surface-specular">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Indexed Files
          </div>
          <div className="text-2xl font-display font-extrabold tabular-nums mt-1">{assets.length}</div>
        </div>
        <div className="p-4 rounded-2xl border de-surface de-surface-specular">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 de-text-accent" /> Disk Footprint
          </div>
          <div className="text-2xl font-display font-extrabold tabular-nums mt-1">
            {formatUploadBytes(totalBytes)}
          </div>
        </div>
        <div className="p-4 rounded-2xl border de-surface de-surface-specular">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Archived Assets
          </div>
          <div className="text-2xl font-display font-extrabold tabular-nums mt-1">{stats.archivedCount}</div>
        </div>
        <div className="p-4 rounded-2xl border de-surface de-surface-specular">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Unreferenced Files
          </div>
          <div className="text-2xl font-display font-extrabold tabular-nums mt-1">{stats.unreferencedCount}</div>
        </div>
      </div>

      {/* Folder Storage Breakdown */}
      {stats.byCategory.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {stats.byCategory.map(([cat, info]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter((prev) => (prev === cat ? 'all' : cat))}
              className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-2 transition-colors ${
                categoryFilter === cat
                  ? 'de-bg-accent border-transparent font-semibold'
                  : 'de-surface border-[var(--surface-border)] hover:border-[var(--accent)]'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span className="capitalize">{cat}</span>
              <span className="font-mono text-[11px] opacity-80 tabular-nums">
                {info.count} · {formatUploadBytes(info.bytes)}
              </span>
            </button>
          ))}
        </div>
      )}

      <AdminDataToolbar
        search={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search original filename, URL, or referencing record..."
        filters={[
          {
            id: 'category',
            label: 'Category',
            value: categoryFilter,
            onChange: setCategoryFilter,
            options: [
              { value: 'all', label: `All Files (${assets.length})` },
              { value: 'posters', label: 'Posters' },
              { value: 'videos', label: 'Videos' },
              { value: 'audio', label: 'Audio' },
              { value: 'documents', label: 'Documents' },
              { value: 'sponsors', label: 'Sponsors' },
              { value: 'ads', label: 'Ads' },
              { value: 'memories', label: 'Memories' },
              { value: 'proofs', label: 'Proofs' },
              { value: 'avatars', label: 'Avatars' },
              { value: 'payment-qr', label: 'Payment QR' },
              { value: 'archived', label: `Archived (${stats.archivedCount})` },
              { value: 'unreferenced', label: `Unreferenced (${stats.unreferencedCount})` },
            ],
          },
        ]}
        sortValue={sortBy}
        onSortChange={(val) => setSortBy(val as typeof sortBy)}
        sortOptions={[
          { value: 'newest', label: 'Newest' },
          { value: 'largest', label: 'Largest Size' },
          { value: 'unreferenced', label: 'Unreferenced First' },
        ]}
        onExportCsv={handleExportCsv}
        extraRight={
          <span className="text-xs font-mono text-[var(--text-muted)] px-2 tabular-nums">
            {filtered.length} asset(s)
          </span>
        }
      />

      {loading && assets.length === 0 ? (
        <div className="p-12 rounded-3xl border de-surface text-center text-sm text-[var(--text-muted)]">
          Scanning uploaded storage directories...
        </div>
      ) : paginated.length === 0 ? (
        <div className="p-12 rounded-3xl border de-surface text-center text-sm text-[var(--text-muted)]">
          No media assets match the current filter.
        </div>
      ) : (
        <div className="de-grid-4k">
          {paginated.map((asset) => {
            const isVideo = asset.mimeType.startsWith('video/');
            const isAudio = asset.mimeType.startsWith('audio/');
            const isImage = asset.mimeType.startsWith('image/');
            const displayName = asset.originalName || asset.filename;
            return (
              <div
                key={asset.id}
                className={`rounded-2xl border de-surface de-surface-specular overflow-hidden flex flex-col justify-between ${
                  asset.isArchived ? 'opacity-70' : ''
                }`}
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setPreviewAsset(asset)}
                    className="relative w-full h-36 bg-black/50 group block overflow-hidden text-left"
                  >
                    {isVideo ? (
                      <video
                        src={resolveMediaUrl(asset.url)}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : isImage ? (
                      <img
                        src={resolveMediaUrl(asset.url)}
                        alt={displayName}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full de-surface-subtle flex flex-col items-center justify-center gap-2 text-[var(--text-muted)]">
                        {isAudio ? (
                          <FileAudio className="w-8 h-8 de-text-accent" />
                        ) : (
                          <FileText className="w-8 h-8 de-text-accent" />
                        )}
                        <span className="font-mono text-[10px] uppercase">
                          {asset.filename.split('.').pop() || 'FILE'}
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Maximize2 className="w-5 h-5 text-white" />
                    </div>
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-mono uppercase inline-flex items-center gap-1">
                      {isVideo ? (
                        <Film className="w-3 h-3" />
                      ) : isAudio ? (
                        <FileAudio className="w-3 h-3" />
                      ) : isImage ? (
                        <ImageIcon className="w-3 h-3" />
                      ) : (
                        <FileText className="w-3 h-3" />
                      )}
                      {asset.category}
                    </span>
                    {asset.isArchived && (
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-amber-600 text-white text-[10px] font-mono font-bold uppercase">
                        Archived
                      </span>
                    )}
                  </button>

                  <div className="p-3.5 space-y-1.5 text-xs">
                    <div className="font-mono font-semibold text-[var(--text-primary)] truncate" title={displayName}>
                      {displayName}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                      {formatUploadBytes(asset.sizeBytes)} · {formatRelativeTime(asset.recordedAt)}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      {asset.referencedBy.length > 0
                        ? asset.referencedBy.slice(0, 2).join(', ')
                        : 'Unreferenced asset'}
                    </div>
                  </div>
                </div>

                <div className="p-3 pt-2 border-t border-[var(--surface-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => void handleDownloadOriginal(asset)}
                    className="min-h-[32px] px-2.5 rounded-lg de-bg-accent font-semibold inline-flex items-center gap-1"
                    title="Download untouched original file"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Original
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      disabled={busyUrl === asset.url}
                      onClick={() => handleArchiveToggle(asset)}
                      className="min-h-[32px] px-2.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle font-semibold inline-flex items-center gap-1 hover:border-[var(--accent)] disabled:opacity-50"
                    >
                      {asset.isArchived ? (
                        <>
                          <ArchiveRestore className="w-3.5 h-3.5 text-emerald-500" /> Restore
                        </>
                      ) : (
                        <>
                          <Archive className="w-3.5 h-3.5" /> Archive
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminPaginationBar
        page={currentPage}
        totalItems={filtered.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />

      {/* Preview Modal */}
      {previewAsset && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-center justify-center p-4"
          onClick={() => setPreviewAsset(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl border de-modal p-5 sm:p-6 space-y-4 shadow-2xl animate-modal-reveal max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-mono text-sm font-bold truncate">
                  {previewAsset.originalName || previewAsset.filename}
                </h3>
                <p className="text-[11px] font-mono text-[var(--text-muted)]">
                  {previewAsset.category} · {previewAsset.mimeType} · {formatUploadBytes(previewAsset.sizeBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                className="w-9 h-9 rounded-xl border border-[var(--surface-border)] flex items-center justify-center shrink-0"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-black border border-[var(--surface-border)] flex items-center justify-center max-h-[420px]">
              {previewAsset.mimeType.startsWith('video/') ? (
                <video
                  src={resolveMediaUrl(previewAsset.url)}
                  controls
                  className="max-h-[420px] w-full object-contain"
                />
              ) : previewAsset.mimeType.startsWith('audio/') ? (
                <div className="p-8 w-full flex flex-col items-center gap-4">
                  <FileAudio className="w-10 h-10 de-text-accent" />
                  <audio src={resolveMediaUrl(previewAsset.url)} controls className="w-full" />
                </div>
              ) : previewAsset.mimeType.startsWith('image/') ? (
                <img
                  src={resolveMediaUrl(previewAsset.url)}
                  alt={previewAsset.originalName || previewAsset.filename}
                  className="max-h-[420px] w-full object-contain"
                />
              ) : (
                <div className="p-10 text-center space-y-2 text-zinc-300">
                  <FileText className="w-10 h-10 de-text-accent mx-auto" />
                  <div className="font-mono text-xs">{previewAsset.originalName || previewAsset.filename}</div>
                  <div className="text-[11px] text-zinc-400">Use Download Original to open the exact source file.</div>
                </div>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadOriginal(previewAsset)}
                  className="min-h-[38px] px-4 rounded-xl de-bg-accent font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Download Original ({formatUploadBytes(previewAsset.sizeBytes)})
                </button>
                {previewAsset.sha256 && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-emerald-500">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    SHA-256: {previewAsset.sha256.slice(0, 16)}…
                  </span>
                )}
              </div>
              <div className="font-mono text-[11px] text-[var(--text-muted)] break-all">
                Path: {previewAsset.url}
              </div>
              <div className="font-semibold text-[var(--text-primary)]">
                Active References ({previewAsset.referencedBy.length}):
              </div>
              {previewAsset.referencedBy.length === 0 ? (
                <p className="text-[var(--text-muted)]">No active event, ad, sponsor, or user references detected.</p>
              ) : (
                <ul className="list-disc pl-5 text-[var(--text-secondary)] space-y-0.5">
                  {previewAsset.referencedBy.map((ref, idx) => (
                    <li key={idx}>{ref}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </PageStage>
  );
};

