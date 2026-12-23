# Hosting Luna Lab Music on GitHub Pages

This project includes a GitHub Actions workflow that automatically builds and publishes the app to **GitHub Pages** on every push to `main`—no Vite config needed.

## Setup Steps

### 1. Push to GitHub
Use the **GitHub** button in AI Studio to push this repo to GitHub.

### 2. Enable GitHub Pages
1. Open your repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.

### 3. Set `ALLOWED_ORIGINS` on your server
Set this environment variable where your Luna Lab Music server runs:

```env
ALLOWED_ORIGINS=https://<your-github-username>.github.io
```

If you use multiple frontend URLs (such as a custom domain), separate them with commas:

```env
ALLOWED_ORIGINS=https://<your-github-username>.github.io,https://music.yourdomain.com
```

### 4. Add your domain in Firebase
In **Firebase Console → Authentication → Settings → Authorized domains**, add `<your-github-username>.github.io` (and your custom domain, if any) so sign-in works.

### Note on streaming
GitHub Pages only hosts static files (the web app UI and PWA icons), not the Node backend (`server.ts`). To stream music, keep the backend hosted on a Node server (or publish the app directly from AI Studio, which runs both frontend and backend together on one URL with no extra setup).
