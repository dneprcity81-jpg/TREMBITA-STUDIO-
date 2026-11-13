import { Capacitor } from '@capacitor/core';

export async function downloadBlob(blob: Blob, filename: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'), import('@capacitor/share'),
    ]);
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    const path = `exports/${filename.replace(/[/\\]/g, '_')}`;
    const { uri } = await Filesystem.writeFile({ path, data, directory: Directory.Cache, recursive: true });
    await Share.share({ title: filename, files: [uri], dialogTitle: filename });
    return;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Allow the browser to finish consuming the blob before revoking it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Source-code downloads use ordinary anchors. Android WebView cannot download
// blob URLs, so route these through the same native file/share flow as audio.
export function installNativeDownloads(): void {
  if (!Capacitor.isNativePlatform()) return;
  document.documentElement.classList.add('native-app');
  document.addEventListener('click', (event) => {
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[download]');
    if (!link) return;
    event.preventDefault();
    void fetch(link.href)
      .then((response) => {
        if (!response.ok) throw new Error(`Download: HTTP ${response.status}`);
        return response.blob();
      })
      .then((blob) => downloadBlob(blob, link.download || 'TREMBITA-export'))
      .catch((error) => {
        console.error('Native download failed:', error);
        window.alert(String(error.message || error));
      });
  }, true);
}
