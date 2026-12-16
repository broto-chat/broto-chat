import type { NativeStackNavigationOptions } from 'expo-router/native-stack'
import { useCores } from './tema'

/** O topo nativo das telas que o usam (folhas, a tela do computador): sem linha, voltar só com a seta. */
export function useOpcoesDeTela(): NativeStackNavigationOptions {
  const cores = useCores()
  return {
    headerStyle: { backgroundColor: cores.fundo },
    headerTintColor: cores.texto,
    headerTitleStyle: { color: cores.texto },
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal',
    contentStyle: { backgroundColor: cores.fundo },
  }
}
