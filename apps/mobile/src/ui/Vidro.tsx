import { BlurView } from 'expo-blur'
import type { ReactNode } from 'react'
import { Platform, type StyleProp, StyleSheet, useColorScheme, View, type ViewStyle } from 'react-native'
import { useCores } from './tema'

/**
 * Superfície de vidro para os controles que flutuam sobre o conteúdo (botões da barra, busca,
 * campo de mensagem). No iPhone, o desfoque do sistema; no resto, o cinza cheio dos controles,
 * sem sombra nem brilho.
 */
export function Vidro({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const cores = useCores()
  const escuro = useColorScheme() !== 'light'
  if (Platform.OS === 'ios')
    return (
      <View style={[estilos.base, { borderColor: cores.linha }, style]}>
        <BlurView
          intensity={60}
          tint={escuro ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
          style={StyleSheet.absoluteFill}
        />
        {children}
      </View>
    )
  return (
    <View style={[estilos.base, { backgroundColor: cores.elevada, borderColor: cores.linha }, style]}>
      {children}
    </View>
  )
}

const estilos = StyleSheet.create({
  base: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderCurve: 'continuous' },
})
