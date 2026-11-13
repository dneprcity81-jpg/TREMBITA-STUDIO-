import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.trembita.studio',
  appName: 'TREMBITA Studio',
  webDir: 'dist',
  android: {
    backgroundColor: '#080b11',
    allowMixedContent: false,
  },
  server: { androidScheme: 'https' },
  plugins: { SystemBars: { insetsHandling: 'native', style: 'DARK' } },
};

export default config;
