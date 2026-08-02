import React, { createContext, useContext, useEffect, useState } from 'react';
import { User as FirebaseUser, onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';
import { api } from '../services/api';

interface FirebaseContextType {
  firebaseUser: FirebaseUser | null;
  loading: boolean;
}

const FirebaseContext = createContext<FirebaseContextType>({
  firebaseUser: null,
  loading: true,
});

export const useFirebase = () => useContext(FirebaseContext);

export const FirebaseProvider: React.FC<{ children: React.ReactNode; setCurrentUser: (u: any) => void }> = ({ children, setCurrentUser }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setLoading(false);
      
      if (user && !api.isAuthenticated()) {
        try {
          // Sync Firebase Google Auth with our backend if needed
          const backendRes = await api.authWithGoogle({
            email: user.email || '',
            name: user.displayName || 'User',
            avatar: user.photoURL || undefined,
            uid: user.uid
          });
          if (backendRes.user) {
            setCurrentUser(backendRes.user);
          }
        } catch (e) {
          console.error("Failed to sync Firebase auth with backend:", e);
        }
      }
    });

    return () => unsubscribe();
  }, [setCurrentUser]);

  return (
    <FirebaseContext.Provider value={{ firebaseUser, loading }}>
      {children}
    </FirebaseContext.Provider>
  );
};
