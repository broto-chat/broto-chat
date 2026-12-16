import { escuro } from '@broto/tokens'
import type { ExpoConfig } from 'expo/config'

const config: ExpoConfig = {
  name: 'broto',
  slug: 'broto-chat',
  version: '0.1.0',
  scheme: 'broto',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icone.png',
  ios: {
    bundleIdentifier: 'chat.broto.app',
    supportsTablet: true,
    infoPlist: {
      NSCameraUsageDescription: 'A câmera lê o QR de Ajustes para entrar no seu broto.',
    },
  },
  android: {
    package: 'chat.broto.app',
    adaptiveIcon: {
      foregroundImage: './assets/icone-frente.png',
      backgroundImage: './assets/icone-fundo.png',
      backgroundColor: escuro.moldura,
    },
    permissions: ['android.permission.CAMERA'],
  },
  web: { output: 'single' },
  plugins: [
    'expo-router',
    'expo-secure-store',
    ['expo-camera', { cameraPermission: 'A câmera lê o QR de Ajustes para entrar no seu broto.' }],
    [
      'expo-splash-screen',
      { image: './assets/abertura.png', imageWidth: 160, backgroundColor: escuro.moldura },
    ],
  ],
  experiments: { typedRoutes: true },
}

export default config
