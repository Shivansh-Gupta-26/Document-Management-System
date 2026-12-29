import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { foldersApi, getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const COLORS = ['#4F46E5', '#2563EB', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

export const FolderModal = ({ open, onClose, folder = null, parentFolderId = null, onSaved }) => {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#4F46E5');
  const [saving, setSaving] = useState(false);

  const isEdit = Boolean(folder?._id);

  useEffect(() => {
    if (!open) return;
    setName(folder?.name || '');
    setColor(folder?.color || '#4F46E5');
  }, [open, folder]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.warning('Please enter a folder name.');
      return;
    }
    setSaving(true);
    try {
      if (isEdit) {
        const { data } = await foldersApi.update(folder._id, { name: name.trim(), color });
        toast.success('Folder updated.');
        onSaved?.(data.folder);
      } else {
        const { data } = await foldersApi.create({
          name: name.trim(),
          parentFolderId: parentFolderId || null,
          color,
        });
        toast.success('Folder created.');
        onSaved?.(data.folder);
      }
      onClose?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Rename Folder' : 'New Folder'}
      subtitle={isEdit ? 'Update folder name or color' : 'Organize your documents cleanly'}
      maxWidth="max-w-md"
      footer={
        <>
          <button onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : isEdit ? 'Save' : 'Create Folder'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Folder Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Research Papers"
            className="input"
            autoFocus
            required
          />
        </div>
        <div>
          <label className="label">Accent Color</label>
          <div className="flex items-center gap-2 flex-wrap">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`w-7 h-7 rounded-full transition-transform ${
                  color === c ? 'ring-2 ring-offset-2 ring-brand-500 scale-110 dark:ring-offset-slate-900' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Select color ${c}`}
              />
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
};
