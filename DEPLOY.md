# Put CAMPUS//OS on GitHub Pages

I cannot open an SSH session to your computer or add keys to your GitHub
account. Everything is prepared here, so you only need to push once.

## 1. Create the repository

Make an empty repository on GitHub, for example `campus-os`. Do not add a
README, licence or `.gitignore`.

## 2. Push this project

Run these commands in this project folder on your own machine:

```sh
git init
git add .
git commit -m "CAMPUS//OS — local-first academic command centre"
git branch -M main
git remote add origin git@github.com:<your-username>/campus-os.git
git push -u origin main
```

`git@github.com:...` uses SSH. Set up a key on your GitHub account first
(Settings → SSH and GPG keys). If you prefer HTTPS, use the repository URL
that GitHub shows you.

## 3. Turn on Pages

In the repository: **Settings → Pages → Build and deployment → Source:
GitHub Actions**. No branch needs to be selected.

## 4. Wait for the deploy

Every push to `main` runs `.github/workflows/deploy-pages.yml`. It installs
dependencies, type checks, builds with `bun run build:pages` and publishes
`dist-pages`. The site appears at:

```
https://<your-username>.github.io/campus-os/
```

The first run takes a minute or two. Check the **Actions** tab for progress.

## Why this build works on a project site

- `bun run build:pages` uses Vite mode `pages`, which sets `base: './'` so the
  assets load from `/campus-os/` without you editing a repo name anywhere.
- The app uses hash routing (`#/attendance`), so deep links need no 404 page.
- The manifest and service worker use scope-relative paths, so the PWA also
  works under the repository subpath.
- Records stay in the visitor's browser (IndexedDB). GitHub only serves files.

## If you want a user site instead

Name the repository `<your-username>.github.io`. The same workflow works and
the site is served from `https://<your-username>.github.io/`.

## Optional: let me push from this workspace

If you want this chat to do the push, add a deploy key for this repository
(Settings → Deploy keys, allow write) and give me the repository URL. I will
push from here. I still cannot create keys on your account for you.
