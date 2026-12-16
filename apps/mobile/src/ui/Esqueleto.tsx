import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { AVATAR_LISTA, ESPACO, LADO, LINHA_LISTA } from './ritmo'
import { useCores } from './tema'

/** Carregando com a forma da lista, nunca uma rodinha solta. */
export function EsqueletoDeLista({ linhas = 6 }: { linhas?: number }) {
  const cores = useCores()
  const pulso = useRef(new Animated.Value(0.5)).current
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    )
    a.start()
    return () => a.stop()
  }, [pulso])
  return (
    <Animated.View style={{ opacity: pulso }} accessibilityLabel="Carregando">
      {Array.from({ length: linhas }, (_, i) => (
        <View key={i} style={estilos.linha}>
          <View style={[estilos.avatar, { backgroundColor: cores.elevada }]} />
          <View style={{ flex: 1, gap: ESPACO.s }}>
            <View style={[estilos.barra, { width: '45%', backgroundColor: cores.elevada }]} />
            <View style={[estilos.barra, { width: '80%', backgroundColor: cores.superficie }]} />
          </View>
        </View>
      ))}
    </Animated.View>
  )
}

const estilos = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACO.m,
    paddingHorizontal: LADO,
    minHeight: LINHA_LISTA,
  },
  avatar: { width: AVATAR_LISTA, height: AVATAR_LISTA, borderRadius: AVATAR_LISTA / 2 },
  barra: { height: 12, borderRadius: 6 },
})
