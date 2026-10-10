import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cmc.completemobilecare',
  appName: 'CMC Mobile Repair',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: true,
  },
  plugins: {
    CapacitorContacts: {
      permissionType: 'contacts'
    }
  }
};

export default config;
