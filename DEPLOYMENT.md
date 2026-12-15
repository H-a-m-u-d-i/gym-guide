# GymGuide — Cloudflare Pages Deployment Guide

## 1. Cloudflare Pages Build Settings
- **Framework preset:** Vite
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node.js version:** `20` (or newer)

## 2. Environment Variables (Cloudflare Pages → Settings → Environment variables)
Add the following **public** Firebase Web App configuration variables for both Production and Preview:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

*(Never add Firebase Admin SDK credentials or service-account private keys.)*

## 3. Manual Firebase Console Steps
1. **Deploy Firestore Security Rules:** Copy `firestore.rules` into **Firebase Console → Firestore Database → Rules** and publish.
2. **Authorize Cloudflare Domain:** In **Firebase Console → Authentication → Settings → Authorized domains**, add your `*.pages.dev` (and custom domain, if any) so Google Sign-In works in production.
3. **Verify Spark Plan:** Confirm no Blaze-only services (Cloud Storage, Cloud Functions, SMS Auth) are enabled.
