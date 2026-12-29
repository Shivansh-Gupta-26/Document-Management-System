import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { documentsApi, foldersApi, getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export const EditMetadataModal = ({ open, onClose, document: doc, onSaved }) => {
  const { toast } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [folderId, setFolderId] = useState('');
  const [folders, setFolders] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !doc) return;
    setTitle(doc.title || '');
    setDescription(doc.description || '');
    setTags((doc.tags || []).join(', '));
    setFolderId(doc.folder?._id || doc.folder || '');
    foldersApi
      .list()
      .then(({ data }) => setFolders(data.folders || []))
      .catch(() => setFolders([]));
  }, [open, doc]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.warning('Document name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      const { data } = await documentsApi.update(doc._id, {
        title: title.trim(),
        description: description.trim(),
        tags,
        folderId: folderId || null,
      });
      toast.success('Document updated!');
      onSaved?.(data.document);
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
      title="Edit Document"
      subtitle="Rename, update metadata, tags, or move to another folder."
      footer={
        <>
          <button onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button onClick={handleSave} disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="label">Document Name</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input"
            required
          />
        </div>
        <div>
          <label className="label">Folder</label>
          <select value={folderId} onChange={(e) => setFolderId(e.target.value)} className="input">
            <option value="">Root (No Folder)</option>
            {folders.map((f) => (
              <option key={f._id} value={f._id}>
                {f.path || f.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Tags (comma separated)</label>
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="report, draft, 2026"
            className="input"
          />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input resize-none"
            placeholder="Describe this document..."
          />
        </div>
      </form>
    </Modal>
  );
};
