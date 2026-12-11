/// <reference types="vite/client" />

declare module 'virtual:firebase-config' {
  const firebaseAppletConfig: {
    projectId?: string;
    appId?: string;
    apiKey?: string;
    authDomain?: string;
    firestoreDatabaseId?: string;
    storageBucket?: string;
    messagingSenderId?: string;
    measurementId?: string;
  };
  export default firebaseAppletConfig;
}
