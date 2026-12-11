import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  emailToAssignmentId,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from './firebase';
import {
  ActiveAgencyCode,
  AgencyCode,
  BOOTSTRAP_ADMIN_EMAIL,
  UserProfile,
  UserRole,
} from './types';
import { GoogleMapsProvider } from './components/maps/GoogleMapsProvider';
import { PortalAuthGate } from './components/PortalAuthGate';
import { PelaporPortal } from './components/portals/PelaporPortal';
import { WalikotaPortal } from './components/portals/WalikotaPortal';
import { PetugasPortal } from './components/portals/PetugasPortal';

export default function App() {
  const [selectedPortal, setSelectedPortal] = useState<UserRole>('pelapor');
  const [enteredPortal, setEnteredPortal] = useState<UserRole | null>(null);
  const [demoAgencyOverride, setDemoAgencyOverride] =
    useState<ActiveAgencyCode>('dishub');

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Listen for Google Maps Platform Demo Key quota errors
  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const syncUserProfile = useCallback(async (user: User): Promise<UserProfile | null> => {
    const userRef = doc(db, 'users', user.uid);
    const email = (user.email || '').toLowerCase();
    const isBootstrapOwner = email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    let assignedRole: UserRole = isBootstrapOwner ? 'walikota' : 'pelapor';
    let assignedAgency: AgencyCode = 'none';

    if (!isBootstrapOwner && email) {
      const assignmentId = emailToAssignmentId(email);
      try {
        const assignSnap = await getDoc(doc(db, 'roleAssignments', assignmentId));
        if (assignSnap.exists()) {
          const data = assignSnap.data() as {
            role?: 'walikota' | 'petugas';
            assignedAgency?: AgencyCode;
          };
          if (data.role === 'walikota' || data.role === 'petugas') {
            assignedRole = data.role;
            assignedAgency =
              data.role === 'petugas' ? data.assignedAgency || 'dishub' : 'none';
          }
        }
      } catch {
        // No assignment found or not readable; stays pelapor
      }
    }

    try {
      const existingSnap = await getDoc(userRef);
      const displayName = (user.displayName || email.split('@')[0] || 'Pengguna').slice(0, 80);
      const photoUrl = (user.photoURL || '').slice(0, 500);

      if (!existingSnap.exists()) {
        const initialProfile: UserProfile = {
          uid: user.uid,
          displayName,
          photoUrl,
          role: assignedRole,
          assignedAgency,
        };
        await setDoc(userRef, {
          ...initialProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (email) {
          await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
            email,
            updatedAt: serverTimestamp(),
          });
        }
        return initialProfile;
      } else {
        const current = existingSnap.data() as UserProfile;
        // Apply new roleAssignment if user was promoted since last sign-in
        if (
          !isBootstrapOwner &&
          assignedRole !== 'pelapor' &&
          (current.role !== assignedRole || current.assignedAgency !== assignedAgency)
        ) {
          await updateDoc(userRef, {
            role: assignedRole,
            assignedAgency,
            displayName,
            photoUrl,
            updatedAt: serverTimestamp(),
          });
          return {
            ...current,
            role: assignedRole,
            assignedAgency,
            displayName,
            photoUrl,
          };
        }
        return current;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      setAuthError(
        'Konfigurasi Firebase belum tersedia di environment hosting. Tambahkan variabel VITE_FIREBASE_* pada pengaturan Environment Variables.'
      );
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setAuthLoading(true);
        try {
          const synced = await syncUserProfile(user);
          setProfile(synced);
        } catch (err) {
          setAuthError(
            err instanceof Error ? err.message : 'Gagal memuat profil pengguna.'
          );
        } finally {
          setAuthLoading(false);
          setAuthReady(true);
        }
      } else {
        setProfile(null);
        setEnteredPortal(null);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [syncUserProfile]);

  const handleSignInGoogle = async () => {
    if (!isFirebaseConfigured) {
      setAuthError(
        'Konfigurasi Firebase belum tersedia di environment hosting. Tambahkan variabel VITE_FIREBASE_* terlebih dahulu.'
      );
      return;
    }
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Login Google dibatalkan atau gagal.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRefreshRole = async () => {
    if (!firebaseUser) return;
    setAuthLoading(true);
    try {
      const synced = await syncUserProfile(firebaseUser);
      setProfile(synced);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setEnteredPortal(null);
    setProfile(null);
  };

  const renderContent = () => {
    if (!enteredPortal || !profile || !firebaseUser) {
      return (
        <PortalAuthGate
          selectedPortal={selectedPortal}
          onSelectPortal={setSelectedPortal}
          firebaseUserEmail={firebaseUser?.email ?? null}
          firebaseUserName={firebaseUser?.displayName ?? null}
          profile={profile}
          authLoading={authLoading || !authReady}
          authError={authError}
          demoAgencyOverride={demoAgencyOverride}
          onChangeDemoAgency={setDemoAgencyOverride}
          onSignInGoogle={handleSignInGoogle}
          onEnterPortal={(portal) => setEnteredPortal(portal)}
          onRefreshRole={handleRefreshRole}
          onSignOut={handleSignOut}
        />
      );
    }

    if (enteredPortal === 'pelapor') {
      return (
        <PelaporPortal
          profile={profile}
          authReady={authReady}
          onSwitchPortal={() => setEnteredPortal(null)}
          onSignOut={handleSignOut}
        />
      );
    }

    if (enteredPortal === 'walikota') {
      return (
        <WalikotaPortal
          profile={profile}
          authReady={authReady}
          onSwitchPortal={() => setEnteredPortal(null)}
          onSignOut={handleSignOut}
        />
      );
    }

    return (
      <PetugasPortal
        profile={profile}
        userEmail={firebaseUser.email}
        authReady={authReady}
        demoAgencyOverride={demoAgencyOverride}
        onChangeDemoAgency={setDemoAgencyOverride}
        onSwitchPortal={() => setEnteredPortal(null)}
        onSignOut={handleSignOut}
      />
    );
  };

  return (
    <GoogleMapsProvider>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {renderContent()}
    </GoogleMapsProvider>
  );
}
