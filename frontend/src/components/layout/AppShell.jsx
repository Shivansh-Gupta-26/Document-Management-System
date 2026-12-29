import React, { useState, useCallback } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { UploadModal } from '../documents/UploadModal';
import { DocumentPreviewModal } from '../documents/DocumentPreviewModal';
import { useAuth } from '../../context/AuthContext';

export const AppShell = () => {
  const { refreshUser } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFolderId, setUploadFolderId] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
    refreshUser();
  }, [refreshUser]);

  const openUploadModal = useCallback((folderId = null) => {
    setUploadFolderId(folderId);
    setUploadOpen(true);
  }, []);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenUpload={() => openUploadModal(null)}
          onOpenPreview={(doc) => setPreviewDoc(doc)}
        />

        <main className="flex-1 px-4 lg:px-8 py-6 max-w-[1440px] w-full mx-auto animate-fade-in">
          <Outlet
            context={{
              refreshTick,
              triggerRefresh,
              openUploadModal,
              openPreview: (doc) => setPreviewDoc(doc),
            }}
          />
        </main>
      </div>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        defaultFolderId={uploadFolderId}
        onUploaded={() => {
          triggerRefresh();
        }}
      />

      {previewDoc && (
        <DocumentPreviewModal
          document={previewDoc}
          open={Boolean(previewDoc)}
          onClose={() => setPreviewDoc(null)}
          onUpdated={() => {
            triggerRefresh();
          }}
        />
      )}
    </div>
  );
};
