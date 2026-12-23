# Hosting Luna Lab Music on GitHub Pages

This project builds and deploys automatically to **GitHub Pages** on every push to `main` or `master`—with no extra server or Vite setup required.

## Setup Steps

### 1. Push to GitHub
Use the **GitHub** button in AI Studio to push this repo to GitHub.

### 2. Enable GitHub Pages
1. Open your repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.

### 3. Add your domain in Firebase
In **Firebase Console → Authentication → Settings → Authorized domains**, add `<your-github-username>.github.io` (and any custom domain) so sign-in works.

### How streaming works
When running on GitHub Pages (where no Node backend exists), Luna Lab Music automatically connects directly to `https://music.lunalabmedia.dpdns.org` over `GET` requests for browsing, playlists, favorites, lyrics, cover art, and audio streaming. On full-stack hosts running `server.ts`, it automatically uses the server proxy and `ALLOWED_ORIGINS`.
