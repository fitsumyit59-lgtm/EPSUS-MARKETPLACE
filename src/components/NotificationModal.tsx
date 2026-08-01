import React from 'react';
import { useNotifications } from '../context/NotificationContext';
import { NotificationDrawer } from './notifications/NotificationDrawer';

interface NotificationModalProps {
  onNavigate: (view: string, data?: any) => void;
  isOpen: boolean;
  onClose: () => void;
  notifications?: any[];
  onMarkRead?: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  onNavigate,
  isOpen,
  onClose,
}) => {
  const { setIsDrawerOpen } = useNotifications();

  React.useEffect(() => {
    setIsDrawerOpen(isOpen);
  }, [isOpen, setIsDrawerOpen]);

  return (
    <NotificationDrawer
      onNavigate={(view, data) => {
        onClose();
        onNavigate(view, data);
      }}
    />
  );
};
