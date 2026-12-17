import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { PaymentMethod, PaymentProviderType } from '../../types';
import { api } from '../../services/api';
import { prepareMediaForUpload } from '../../lib/media';
import { PageStage } from '../../components/MotionPrimitives';
import { UploadProgressBar, UploadProgressState } from '../../components/UploadProgressBar';

interface AdminPaymentSettingsSectionProps {
  methods: PaymentMethod[];
  onChanged: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AdminPaymentSettingsSection: React.FC<AdminPaymentSettingsSectionProps> = ({
  methods,
  onChanged,
  onToast,
}) => {
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [name, setName] = useState('');
  const [providerType, setProviderType] = useState<PaymentProviderType>('telebirr');
  const [accountName, setAccountName] = useState('DYNAMIC EVENTS PLC');
  const [accountNumber, setAccountNumber] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [qrImageUrl, setQrImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [qrProgress, setQrProgress] = useState<UploadProgressState | null>(null);
  const [confirmDeleteMethodId, setConfirmDeleteMethodId] = useState<string | null>(null);

  const openNew = () => {
    setEditing(null);
    setName('');
    setProviderType('custom');
    setAccountName('DYNAMIC EVENTS PLC');
    setAccountNumber('');
    setDescription('Manual transfer verification');
    setInstructions('Transfer exact order amount and upload payment receipt screenshot.');
    setQrImageUrl('');
    setIsActive(true);
    setIsFormOpen(true);
  };

  const openEdit = (m: PaymentMethod) => {
    setEditing(m);
    setName(m.name);
    setProviderType(m.providerType);
    setAccountName(m.accountName);
    setAccountNumber(m.accountNumber);
    setDescription(m.description);
    setInstructions(m.instructions);
    setQrImageUrl(m.qrImageUrl || '');
    setIsActive(m.isActive);
    setIsFormOpen(true);
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    setQrProgress({ percent: 0, loaded: 0, total: file.size, fileName: file.name, label: `Uploading QR: ${file.name}` });
    try {
      const dataUrl = await prepareMediaForUpload(file, 'payment-qr');
      const res = await api.uploadMedia(dataUrl, 'payment-qr', file.name, {
        onProgress: (info) =>
          setQrProgress({ ...info, fileName: file.name, label: `Uploading QR: ${file.name}` }),
      });
      setQrImageUrl(res.url);
      onToast('success', 'Payment QR image uploaded.');
    } catch (err: any) {
      onToast('error', err.message || 'QR upload failed.');
    } finally {
      setUploadingQr(false);
      setQrProgress(null);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        providerType,
        accountName,
        accountNumber,
        description,
        instructions,
        qrImageUrl,
        isActive,
      };
      if (editing) {
        await api.updatePaymentMethod(editing.id, payload);
        onToast('success', `Updated payment method "${name}".`);
      } else {
        await api.createPaymentMethod(payload);
        onToast('success', `Added payment method "${name}".`);
      }
      setIsFormOpen(false);
      onChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not save payment method.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (m: PaymentMethod) => {
    try {
      await api.updatePaymentMethod(m.id, { isActive: !m.isActive });
      onToast('info', `${m.name} is now ${!m.isActive ? 'active' : 'inactive'}.`);
      onChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not toggle method.');
    }
  };

  const handleDelete = async (m: PaymentMethod) => {
    try {
      await api.deletePaymentMethod(m.id);
      onToast('info', `Removed ${m.name}.`);
      onChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not delete method.');
    }
  };

  const moveOrder = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= methods.length) return;
    const copy = [...methods];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    try {
      await api.reorderPaymentMethods(copy.map((m) => m.id));
      onChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Reorder failed.');
    }
  };

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Payment Settings (Manual Verification)
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Configure Telebirr, CBE Birr, CBE, Bank of Abyssinia, and custom methods. Changes reflect immediately in user checkout.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[44px] px-4 rounded-xl de-bg-accent font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Payment Method
        </button>
      </div>

      <div className="p-4 rounded-2xl border de-border-accent de-bg-accent-soft flex items-start gap-3 text-xs text-[var(--text-secondary)]">
        <ShieldCheck className="w-4 h-4 de-text-accent shrink-0 mt-0.5" />
        <span>
          All configured channels operate as <strong className="text-[var(--text-primary)]">manual payment verification methods</strong>. Users transfer funds using the displayed details and upload proof for administrator approval before digital tickets are generated.
        </span>
      </div>

      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border de-surface p-6 space-y-4"
        >
          <h3 className="font-display text-lg font-extrabold">
            {editing ? `Edit ${editing.name}` : 'New Manual Payment Method'}
          </h3>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Telebirr / CBE / Custom Bank"
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Provider Type
              </label>
              <select
                value={providerType}
                onChange={(e) => setProviderType(e.target.value as PaymentProviderType)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
              >
                <option value="telebirr">Telebirr</option>
                <option value="cbe_birr">CBE Birr</option>
                <option value="cbe_bank">Commercial Bank of Ethiopia (CBE)</option>
                <option value="abyssinia">Bank of Abyssinia</option>
                <option value="custom">Custom Manual Method</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Account Holder / Merchant Name
              </label>
              <input
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Account Number / Phone / Shortcode
              </label>
              <input
                type="text"
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Short Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Payment Instructions for Buyers
            </label>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full p-3.5 rounded-xl de-input text-sm"
            />
          </div>

          <div className="space-y-2.5">
            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <label className="flex items-center justify-center gap-2 h-20 rounded-xl border border-dashed border-[var(--surface-border)] hover:border-[var(--accent)] cursor-pointer text-xs text-[var(--text-muted)]">
                <Upload className="w-4 h-4 de-text-accent" />
                <span>{uploadingQr ? 'Uploading QR...' : 'Upload Payment QR Code (Optional)'}</span>
                <input type="file" accept="image/*" onChange={handleQrUpload} className="hidden" />
              </label>
              {qrImageUrl && (
                <div className="flex items-center gap-3">
                  <img
                    src={qrImageUrl}
                    alt="Payment QR"
                    className="w-20 h-20 object-contain rounded-xl bg-white p-1 border border-[var(--surface-border)]"
                  />
                  <button
                    type="button"
                    onClick={() => setQrImageUrl('')}
                    className="text-xs text-red-500 hover:underline"
                  >
                    Remove QR
                  </button>
                </div>
              )}
            </div>
            {qrProgress && <UploadProgressBar progress={qrProgress} compact />}
          </div>

          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-[var(--surface-border)]"
            />
            Active in checkout
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingQr}
              className="px-5 py-2.5 rounded-xl de-bg-accent font-semibold text-xs"
            >
              {saving ? 'Saving...' : editing ? 'Update Method' : 'Add Method'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {methods.map((m, idx) => (
          <div
            key={m.id}
            className="p-4 sm:p-5 rounded-2xl border de-surface flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-[var(--text-muted)]">#{idx + 1}</span>
                <span className={m.isActive ? 'text-emerald-500 font-bold' : 'text-[var(--text-muted)]'}>
                  {m.isActive ? 'ACTIVE' : 'INACTIVE'}
                </span>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="text-[var(--text-muted)] uppercase">{m.providerType}</span>
              </div>
              <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                {m.name}
              </h3>
              <div className="text-xs text-[var(--text-secondary)]">
                {m.accountName} · <span className="font-mono font-semibold">{m.accountNumber}</span>
              </div>
              <p className="text-xs text-[var(--text-muted)] max-w-2xl">{m.instructions}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveOrder(idx, -1)}
                className="w-9 h-9 rounded-lg border border-[var(--surface-border)] de-surface-subtle flex items-center justify-center disabled:opacity-30 hover:border-[var(--accent)]"
                aria-label="Move up"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={idx === methods.length - 1}
                onClick={() => moveOrder(idx, 1)}
                className="w-9 h-9 rounded-lg border border-[var(--surface-border)] de-surface-subtle flex items-center justify-center disabled:opacity-30 hover:border-[var(--accent)]"
                aria-label="Move down"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => toggleActive(m)}
                className="h-9 px-3 rounded-lg border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold hover:border-[var(--accent)]"
              >
                {m.isActive ? 'Disable' : 'Enable'}
              </button>
              <button
                type="button"
                onClick={() => openEdit(m)}
                className="h-9 px-3 rounded-lg border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1 hover:border-[var(--accent)]"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit
              </button>
              {confirmDeleteMethodId === m.id ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleDelete(m);
                      setConfirmDeleteMethodId(null);
                    }}
                    className="h-9 px-3 rounded-lg bg-red-600 text-white text-xs font-bold"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteMethodId(null)}
                    className="h-9 px-2.5 rounded-lg border border-[var(--surface-border)] text-xs font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteMethodId(m.id)}
                  className="w-9 h-9 rounded-lg border border-[var(--surface-border)] text-[var(--text-muted)] hover:text-red-500 inline-flex items-center justify-center"
                  aria-label="Delete method"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </PageStage>
  );
};
