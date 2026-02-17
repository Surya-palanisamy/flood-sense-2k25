import { initializeApp, type FirebaseApp } from "firebase/app"
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth"
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore"

const firebaseConfig = {
  apiKey: "AIzaSyAzrUJw-OUnbFmz5d1pdUtWDSaIqAND1MI",
  authDomain: "flood-sense-sm.firebaseapp.com",
  databaseURL: "https://flood-sense-sm-default-rtdb.firebaseio.com",
  projectId: "flood-sense-sm",
  storageBucket: "flood-sense-sm.firebasestorage.app",
  messagingSenderId: "632693125006",
  appId: "1:632693125006:web:19e04222fe3a230e103edf",
}

let app: FirebaseApp | undefined
let auth: Auth | undefined
let db: Firestore | undefined
let googleProvider: GoogleAuthProvider | undefined

const initializeFirebase = () => {
  if (!app) {
    app = initializeApp(firebaseConfig)

    auth = getAuth(app)

    googleProvider = new GoogleAuthProvider()
    googleProvider.setCustomParameters({
      prompt: "select_account",
    })

    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    })
  }
}

export const getFirebaseAuth = (): Auth => {
  initializeFirebase()
  return auth!
}

export const getFirebaseDb = (): Firestore => {
  initializeFirebase()
  return db!
}

export const getGoogleProvider = (): GoogleAuthProvider => {
  initializeFirebase()
  return googleProvider!
}
