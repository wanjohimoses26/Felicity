# Publishing a Felicity release

The one-line installer downloads the latest **published GitHub release**. A commit on `main` alone does not create an installable AppImage.

1. Update the version in `showcase/tauri/src-tauri/tauri.conf.json`.
2. Run the local checks from `felicity/showcase/tauri/sidecar`:

   ```bash
   npm ci
   npm test
   npm run build
   ```

3. Commit and push the version change to `main`.
4. Create and push a matching tag from the repository root:

   ```bash
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```

5. Open the repository's **Actions** tab and wait for the **Release** workflow to finish. It builds the macOS, Windows, and Linux packages and attaches them to a draft release.
6. When all four installers (two macOS, Windows, Linux AppImage) are attached, the workflow publishes the release by itself. If one is missing it stays a **draft** (the installer gets a 404 for drafts): open it under **Releases**, check it, and click **Publish release**.
7. Test the public Linux installer:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/Wanjohimoses26/Felicity/main/felicity/get.sh | bash
   ```

The workflow uses stable asset names such as `Felicity-linux-x64.AppImage`, so the installer always points at the newest published release. Linux is currently the primary target; actual microphone, speaker, Wayland, keyring, and AppImage behavior should still be checked on a representative desktop before calling a release production-ready.
