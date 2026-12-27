import React, { useState } from 'react';
import { KeyRound, Pencil, Radio, Send, Trash2, X } from 'lucide-react';
import { RemoteButton, RemoteDevice } from '../types';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-3">
    <div className="glass-panel w-full max-w-[420px] rounded-3xl p-5 bg-[var(--bg-surface-solid)] space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="min-h-[40px] min-w-[40px] -mr-1.5 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

interface CustomRemoteModalProps {
  rooms: string[];
  defaultRoom: string;
  onCreate: (name: string, room: string, options: { dp: boolean; rk: boolean }) => void;
  onClose: () => void;
}

export const CustomRemoteModal: React.FC<CustomRemoteModalProps> = ({
  rooms,
  defaultRoom,
  onCreate,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [room, setRoom] = useState(defaultRoom || rooms[0] || 'Living Room');
  const [dp, setDp] = useState(false);
  const [rk, setRk] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim().slice(0, 32), room, { dp, rk });
  };

  return (
    <ModalShell title="Build Custom Remote" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Remote Name
          </span>
          <input
            type="text"
            maxLength={32}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., LED Strip, Amplifier"
            className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#FF6700]"
          />
        </label>

        <label className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Room
          </span>
          <select
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3 text-sm text-[var(--text-primary)]"
          >
            {rooms.map((rm) => (
              <option key={rm} value={rm} className="bg-[var(--bg-surface-solid)] text-[var(--text-primary)]">
                {rm}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            Optional Hardware Sections
          </span>
          <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dp}
              onChange={(e) => setDp(e.target.checked)}
              className="w-4 h-4 accent-[#FF6700]"
            />
            Include Circular D-Pad Wheel
          </label>
          <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rk}
              onChange={(e) => setRk(e.target.checked)}
              className="w-4 h-4 accent-[#FF6700]"
            />
            Include Twin Vol / Ch Rockers
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] text-sm font-semibold text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="min-h-[46px] rounded-xl bg-[#FF6700] text-sm font-semibold text-white disabled:opacity-40"
          >
            Create Remote
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

interface RenameRemoteModalProps {
  remote: RemoteDevice;
  rooms: string[];
  onSave: (remoteId: string, name: string, room: string) => void;
  onClose: () => void;
}

export const RenameRemoteModal: React.FC<RenameRemoteModalProps> = ({
  remote,
  rooms,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(remote.n);
  const [room, setRoom] = useState(remote.rm);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(remote.id, name.trim().slice(0, 32), room);
  };

  return (
    <ModalShell title="Edit Remote" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Device Name
          </span>
          <input
            type="text"
            maxLength={32}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#FF6700]"
          />
        </label>

        <label className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Room
          </span>
          <select
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3 text-sm text-[var(--text-primary)]"
          >
            {rooms.map((rm) => (
              <option key={rm} value={rm} className="bg-[var(--bg-surface-solid)] text-[var(--text-primary)]">
                {rm}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] text-sm font-semibold text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="min-h-[46px] rounded-xl bg-[#FF6700] text-sm font-semibold text-white disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

interface ButtonLabelModalProps {
  title: string;
  initialLabel: string;
  keyPreview: string;
  onSave: (label: string) => void;
  onClose: () => void;
}

export const ButtonLabelModal: React.FC<ButtonLabelModalProps> = ({
  title,
  initialLabel,
  keyPreview,
  onSave,
  onClose,
}) => {
  const [label, setLabel] = useState(initialLabel);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    onSave(label.trim().slice(0, 24));
  };

  return (
    <ModalShell title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Button Label
          </span>
          <input
            type="text"
            maxLength={24}
            autoFocus
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g., Netflix, Sleep, Swing"
            className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#FF6700]"
          />
        </label>
        <p className="text-xs font-mono text-[var(--text-muted)]">
          Chip Key: {keyPreview} (max 24 chars)
        </p>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] text-sm font-semibold text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!label.trim()}
            className="min-h-[46px] rounded-xl bg-[#FF6700] text-sm font-semibold text-white disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

interface ButtonActionSheetProps {
  button: RemoteButton;
  learned: boolean;
  onTest: () => void;
  onRelearn: () => void;
  onRename: () => void;
  onClearCode: () => void;
  onClose: () => void;
}

export const ButtonActionSheet: React.FC<ButtonActionSheetProps> = ({
  button,
  learned,
  onTest,
  onRelearn,
  onRename,
  onClearCode,
  onClose,
}) => (
  <ModalShell title={button.l} onClose={onClose}>
    <p className="text-xs font-mono text-[var(--text-muted)] -mt-2">
      Key: {button.k} · {learned ? 'Learned on chip' : 'Unassigned'}
    </p>
    <div className="space-y-2">
      {learned && (
        <button
          type="button"
          onClick={onTest}
          className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-glass-subtle)] text-sm font-medium text-[var(--text-primary)] flex items-center gap-3 active:scale-[0.98]"
        >
          <Send className="w-4 h-4 text-[#FF6700]" />
          Test Signal
        </button>
      )}
      <button
        type="button"
        onClick={onRelearn}
        className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-glass-subtle)] text-sm font-medium text-[var(--text-primary)] flex items-center gap-3 active:scale-[0.98]"
      >
        <Radio className="w-4 h-4 text-[#FF6700]" />
        {learned ? 'Re-learn IR Code' : 'Learn IR Code'}
      </button>
      <button
        type="button"
        onClick={onRename}
        className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--bg-glass-subtle)] text-sm font-medium text-[var(--text-primary)] flex items-center gap-3 active:scale-[0.98]"
      >
        <Pencil className="w-4 h-4 text-[var(--text-secondary)]" />
        Rename Button
      </button>
      {learned && (
        <button
          type="button"
          onClick={onClearCode}
          className="w-full min-h-[48px] px-4 rounded-2xl bg-red-500/12 text-sm font-semibold text-red-500 flex items-center gap-3 active:scale-[0.98]"
        >
          <Trash2 className="w-4 h-4" />
          Clear / Delete Code
        </button>
      )}
    </div>
  </ModalShell>
);

interface AuthPasswordModalProps {
  onSubmit: (password: string) => void;
  onClose: () => void;
}

export const AuthPasswordModal: React.FC<AuthPasswordModalProps> = ({ onSubmit, onClose }) => {
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    onSubmit(password);
  };

  return (
    <ModalShell title="ESP8266 Password Required" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
          <KeyRound className="w-4 h-4 text-[#FF6700] shrink-0 mt-0.5" />
          <p>
            This device returned 401 Unauthorized. Enter the web admin password for user{' '}
            <span className="font-mono text-[var(--text-primary)]">admin</span>.
          </p>
        </div>
        <input
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Admin password"
          className="w-full min-h-[44px] rounded-xl bg-[var(--bg-glass-subtle)] border border-[var(--border-glass)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#FF6700]"
        />
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] text-sm font-semibold text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!password}
            className="min-h-[46px] rounded-xl bg-[#FF6700] text-sm font-semibold text-white disabled:opacity-40"
          >
            Unlock
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

interface ConfirmModalProps {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
}) => (
  <ModalShell title={title} onClose={onClose}>
    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{description}</p>
    <div className="grid grid-cols-2 gap-3 pt-1">
      <button
        type="button"
        onClick={onClose}
        className="min-h-[46px] rounded-xl bg-[var(--bg-glass-subtle)] text-sm font-semibold text-[var(--text-secondary)]"
      >
        Cancel
      </button>
      <button
        type="button"
        onClick={onConfirm}
        className="min-h-[46px] rounded-xl bg-red-500 text-sm font-semibold text-white active:scale-[0.98]"
      >
        {confirmLabel}
      </button>
    </div>
  </ModalShell>
);
