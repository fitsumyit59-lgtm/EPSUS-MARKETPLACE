import React, { createContext, useContext, useState, ReactNode } from 'react';
import { ShareableItem, User } from '../types';
import { ShareModal } from '../components/share/ShareModal';

interface ShareContextType {
  openShareModal: (item: ShareableItem) => void;
  closeShareModal: () => void;
  isShareModalOpen: boolean;
  shareableItem: ShareableItem | null;
}

const ShareContext = createContext<ShareContextType | undefined>(undefined);

export const ShareProvider: React.FC<{
  children: ReactNode;
  currentUser: User | null;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
  onShareComplete?: (count: number) => void;
}> = ({ children, currentUser, showToast, onShareComplete }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [item, setItem] = useState<ShareableItem | null>(null);

  const openShareModal = (shareableItem: ShareableItem) => {
    setItem(shareableItem);
    setIsOpen(true);
  };

  const closeShareModal = () => {
    setIsOpen(false);
  };

  return (
    <ShareContext.Provider
      value={{
        openShareModal,
        closeShareModal,
        isShareModalOpen: isOpen,
        shareableItem: item,
      }}
    >
      {children}
      <ShareModal
        isOpen={isOpen}
        item={item}
        currentUser={currentUser}
        onClose={closeShareModal}
        showToast={showToast}
        onShareComplete={onShareComplete}
      />
    </ShareContext.Provider>
  );
};

export const useShare = (): ShareContextType => {
  const context = useContext(ShareContext);
  if (!context) {
    return {
      openShareModal: () => console.warn('ShareProvider not mounted'),
      closeShareModal: () => {},
      isShareModalOpen: false,
      shareableItem: null,
    };
  }
  return context;
};
