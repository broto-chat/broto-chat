import {
  ALERTA,
  AVISO,
  CAIXA_CHAPEU,
  COLOR_BY_ID,
  type Cor,
  DEFAULT_COLOR,
  LILAS,
  type Marca,
  MEDIDAS_CHAPEU,
  Pet,
  type Quadro,
  R,
  TETO_CHAPEU,
  type Tons,
  tons,
  VB,
} from '@broto/mascote'
import { type Agente, CHAPEUS_BROTO, ESTADO_BROTO, type EstadoAgente } from '@broto/tipos'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { AppState, type GestureResponderEvent, Pressable } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  FeComposite,
  FeFlood,
  FeGaussianBlur,
  FeOffset,
  Filter,
  G,
  Image,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg'
import {
  acorda as acordaAgente,
  agendador,
  marcaVivo,
  reage as reageAgente,
  registraBroto,
  temperamento,
  ultimoEvento,
  useAcordado,
} from '@/lib/brotoVivo'
import { useFotosDoChapeu } from '@/lib/chapeus'

export { acordaAgente as acorda, reageAgente as reage }

/**
 * Um só relógio para todos os Brotos da tela: um laço de quadros que para com o app em segundo
 * plano. Cada Broto pede 30 ou 60 quadros por segundo (os pequenos, 30, como na web).
 */
type Ouvinte = { f: (t: number) => void; passo: number; ultimo: number }
const ouvintes = new Set<Ouvinte>()
const INICIO = Date.now()
let laco: number | null = null
let ativo = AppState.currentState !== 'background'

function quadro() {
  laco = null
  if (!ativo || ouvintes.size === 0) return
  const agora = Date.now() - INICIO
  for (const o of ouvintes)
    if (agora - o.ultimo >= o.passo) {
      o.ultimo = agora
      o.f(agora / 1000)
    }
  laco = requestAnimationFrame(quadro)
}
const liga = () => {
  if (laco === null && ativo && ouvintes.size) laco = requestAnimationFrame(quadro)
}
AppState.addEventListener('change', (s) => {
  ativo = s !== 'background'
  liga()
})
const agoraEmSegundos = () => (Date.now() - INICIO) / 1000

function useRelogio(f: (t: number) => void, fps: number, ligado: boolean) {
  const ref = useRef(f)
  ref.current = f
  useEffect(() => {
    if (!ligado) return
    const o: Ouvinte = { f: (t) => ref.current(t), passo: 1000 / fps - 2, ultimo: 0 }
    ouvintes.add(o)
    liga()
    return () => {
      ouvintes.delete(o)
    }
  }, [fps, ligado])
}

function pinta(c: Cor, tom: Tons): string {
  switch (c) {
    case 'corpo':
      return tom.corpo
    case 'olho':
      return tom.olho
    case 'claro':
      return tom.luz
    case 'lilas':
      return LILAS
    case 'aviso':
      return AVISO
    case 'alerta':
      return ALERTA
  }
}

function Marcas({ lista, tom, papel }: { lista: Marca[]; tom: Tons; papel: string }) {
  return lista.map((m, i) =>
    m.k === 'anel' ? (
      <Circle
        key={i}
        cx={m.cx}
        cy={m.cy}
        r={m.r}
        fill="none"
        stroke={pinta(m.cor, tom)}
        strokeWidth={m.w}
        opacity={m.a}
      />
    ) : m.k === 'traco' ? (
      <Path
        key={i}
        d={m.d}
        fill="none"
        stroke={pinta(m.cor, tom)}
        strokeWidth={m.w}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={m.a}
      />
    ) : m.k === 'forma' ? (
      <Path key={i} d={m.d} fill={pinta(m.cor, tom)} opacity={m.a} />
    ) : (
      <Circle
        key={i}
        cx={m.cx}
        cy={m.cy}
        r={m.r}
        fill={pinta(m.cor, tom)}
        opacity={m.a}
        {...(m.borda ? { stroke: papel, strokeWidth: R * 0.045 } : {})}
      />
    ),
  )
}

/**
 * O desenho de um quadro do motor, camada por camada como o <broto-pet> da web: sombra no chão,
 * marcas de trás, corpo com luz, sombra de dentro e aro, olhos com brilho, chapéu e marcas da frente.
 */
function Desenho({
  q,
  tom,
  leve,
  uid,
  chapeu,
  fotos,
  papel,
}: {
  q: Quadro
  tom: Tons
  leve: boolean
  uid: string
  chapeu: string
  fotos: string[] | null
  papel: string
}) {
  const caixa = CAIXA_CHAPEU[chapeu]
  const medidas = MEDIDAS_CHAPEU[chapeu]
  return (
    <>
      <Defs>
        <ClipPath id={`${uid}-clip`}>
          <Path d={q.corpo} />
        </ClipPath>
        <RadialGradient id={`${uid}-corpo`} cx={0.38 - q.giro.x * 0.12} cy={0.3 + q.giro.y * 0.08} r="0.85">
          <Stop offset="0" stopColor={tom.luz} />
          <Stop offset="0.55" stopColor={tom.corpo} />
          <Stop offset="1" stopColor={tom.fundo} />
        </RadialGradient>
        <LinearGradient id={`${uid}-olho`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={tom.olhoTopo} />
          <Stop offset="0.5" stopColor={tom.olho} />
          <Stop offset="1" stopColor={tom.olhoBase} />
        </LinearGradient>
        <RadialGradient id={`${uid}-brilho`} cx="0.3" cy="0.18" r="0.38">
          <Stop offset="0" stopColor="white" stopOpacity={0.85} />
          <Stop offset="1" stopColor="white" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`${uid}-sombra-chapeu`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={tom.sombra} stopOpacity={0.5} />
          <Stop offset="1" stopColor={tom.sombra} stopOpacity={0} />
        </RadialGradient>
        {leve ? null : (
          <>
            <Filter id={`${uid}-dentro`} x="-20%" y="-20%" width="140%" height="140%">
              <FeGaussianBlur in="SourceAlpha" stdDeviation={R * 0.11} result="b" />
              <FeOffset in="b" dy={-R * 0.05} result="o" />
              <FeComposite in="SourceAlpha" in2="o" operator="arithmetic" k2={1} k3={-1} result="borda" />
              <FeFlood floodColor={tom.sombra} floodOpacity={0.55} />
              <FeComposite in2="borda" operator="in" />
            </Filter>
            <Filter id={`${uid}-aro`} x="-20%" y="-20%" width="140%" height="140%">
              <FeGaussianBlur in="SourceAlpha" stdDeviation={R * 0.025} result="b" />
              <FeComposite in="SourceAlpha" in2="b" operator="arithmetic" k2={1} k3={-1} result="borda" />
              <FeFlood floodColor="white" floodOpacity={0.9} />
              <FeComposite in2="borda" operator="in" />
            </Filter>
            <Filter id={`${uid}-macio`} x="-50%" y="-50%" width="200%" height="200%">
              <FeGaussianBlur stdDeviation={R * 0.04} />
            </Filter>
          </>
        )}
      </Defs>

      <Ellipse
        cx={q.sombra.x}
        cy={R * 1.06}
        rx={R * 0.62 * q.sombra.s}
        ry={R * 0.07 * q.sombra.s}
        fill={tom.sombra}
        opacity={0.18 * q.alphaCorpo}
        {...(leve ? {} : { filter: `url(#${uid}-macio)` })}
      />

      <G transform={`translate(${q.ancora.x} ${q.ancora.y})`}>
        <Marcas lista={q.atras} tom={tom} papel={papel} />
      </G>

      <G opacity={q.alphaCorpo}>
        <Path d={q.corpo} fill={`url(#${uid}-corpo)`} />
        {leve ? null : (
          <>
            <Path d={q.corpo} fill="black" filter={`url(#${uid}-dentro)`} />
            <G clipPath={`url(#${uid}-clip)`}>
              <G
                transform={`translate(${q.giro.ox - q.giro.x * R * 0.16} ${q.giro.oy + q.giro.y * R * 0.1})`}
              >
                <Ellipse
                  cx={-R * 0.38}
                  cy={-R * 0.55}
                  rx={R * 0.5}
                  ry={R * 0.26}
                  fill="white"
                  opacity={0.32}
                  filter={`url(#${uid}-macio)`}
                  transform="rotate(-28)"
                />
                <Ellipse
                  cx={R * 0.1}
                  cy={R * 0.9}
                  rx={R * 0.55}
                  ry={R * 0.22}
                  fill={tom.luz}
                  opacity={0.35}
                  filter={`url(#${uid}-macio)`}
                />
              </G>
              <Path d={q.corpo} fill="black" filter={`url(#${uid}-aro)`} transform="translate(0 1.5)" />
            </G>
          </>
        )}
        {q.olhos.map((o, i) => (
          <Path key={`o${i}`} d={o.d} transform={o.matriz} fill={`url(#${uid}-olho)`} />
        ))}
        {q.olhos.map((o, i) => (
          <Path key={`b${i}`} d={o.d} transform={o.matriz} fill={`url(#${uid}-brilho)`} />
        ))}
        {q.acessorio && caixa && fotos ? (
          <G transform={q.acessorio.matriz}>
            {medidas ? (
              <Ellipse
                cx={0}
                cy={q.acessorio.fundo - 7}
                rx={Math.min(medidas.meiaLargura * 0.92, 84)}
                ry={10}
                fill={`url(#${uid}-sombra-chapeu)`}
              />
            ) : null}
            {q.acessorio.vistas.map((v) =>
              fotos[v.i] ? (
                <Image
                  key={`v${v.i}`}
                  href={fotos[v.i]}
                  x={caixa.x}
                  y={caixa.y}
                  width={caixa.w}
                  height={caixa.h}
                  opacity={v.a}
                  preserveAspectRatio="none"
                />
              ) : null,
            )}
          </G>
        ) : null}
      </G>

      <G transform={`translate(${q.ancora.x} ${q.ancora.y})`}>
        <Marcas lista={q.frente} tom={tom} papel={papel} />
      </G>
    </>
  )
}

/** 3 toques em 1 s num Broto de agente: ele fica bravo (com humor), como na web. */
const BRAVO_TOQUES = 3
const BRAVO_JANELA = 1
/** o primeiro Broto grande e interativo da sessão olha a sala ao abrir */
let chegou = false

/**
 * O Broto do desktop no celular: o mesmo motor do mascote, a mesma cor, expressão, chapéu e
 * semente do agente, as mesmas reações (eventos do servidor, gestos ociosos, digitação) e os
 * mesmos toques: feliz no toque, cada vez mais animado, bravo se insistir, contente com carinho.
 */
export function Broto({
  cor = 'ouro',
  estado: estadoDoAgente = 'parado',
  tamanho = 40,
  expressao,
  olhar,
  chapeu = 'nenhum',
  agenteId,
  interativo = false,
  reacao,
  congelado = false,
  papel = 'white',
}: {
  cor?: string
  estado?: EstadoAgente
  tamanho?: number
  /** expressão de repouso (a personalidade do agente) */
  expressao?: string | undefined
  /** olhar parado: cima, baixo, esquerda, direita ou "x,y" */
  olhar?: string | undefined
  /** chapéu do mascote: nenhum, natal, bruxa */
  chapeu?: string | undefined
  /** recebe as reações deste agente e ganha uma agenda própria de piscadas */
  agenteId?: string | undefined
  /** toque e carinho */
  interativo?: boolean
  /** reação ao montar */
  reacao?: string | undefined
  /** desenha uma pose e para */
  congelado?: boolean
  /** cor do fundo atrás do Broto (borda dos pontos de aviso) */
  papel?: string
}) {
  const uid = `b${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const acordado = useAcordado(agenteId)
  const estado = acordado && estadoDoAgente === 'dormindo' ? 'parado' : estadoDoAgente
  const acessorio = (CHAPEUS_BROTO as readonly string[]).includes(chapeu ?? '')
    ? (chapeu as string)
    : 'nenhum'
  const fotos = useFotosDoChapeu(acessorio)
  const leve = tamanho <= 40
  const tom = useMemo(() => {
    const c = COLOR_BY_ID.get(cor) ?? COLOR_BY_ID.get(DEFAULT_COLOR)
    return tons(c?.hex ?? LILAS, c?.quente ?? false)
  }, [cor])

  const pet = useRef<Pet | null>(null)
  if (!pet.current) pet.current = new Pet({ semente: agenteId ?? 0 })
  const p = pet.current
  const [q, setQ] = useState<Quadro>(() => p.amostra(agoraEmSegundos()))

  const config = useRef({ estado, tamanho, expressao })
  config.current = { estado, tamanho, expressao }
  useEffect(() => {
    p.configura(
      {
        estado: ESTADO_BROTO[estado] ?? 'idle',
        expressao: expressao ?? 'neutre',
        acessorio,
        semente: agenteId ?? 0,
        olhar: olhar ?? '',
      },
      agoraEmSegundos(),
    )
    if (congelado) setQ(p.amostra(agoraEmSegundos()))
  }, [p, estado, expressao, acessorio, agenteId, olhar, congelado])

  // pulinho de mola das reações (sem pulo com menos movimento, como na web)
  const menos = useReducedMotion()
  const sx = useSharedValue(1)
  const sy = useSharedValue(1)
  const ty = useSharedValue(0)
  const pula = (forca: number) => {
    if (menos) return
    const a = 0.1 * forca
    const passo = (v: number, ms: number) =>
      withTiming(v, { duration: ms, easing: Easing.bezier(0.3, 0.7, 0.4, 1) })
    sx.value = withSequence(
      passo(1 + a, 130),
      passo(1 - a * 0.6, 156),
      passo(1 + a * 0.25, 130),
      passo(1, 104),
    )
    sy.value = withSequence(
      passo(1 - a, 130),
      passo(1 + a * 0.8, 156),
      passo(1 - a * 0.25, 130),
      passo(1, 104),
    )
    ty.value = withSequence(passo(0, 130), passo(-0.06 * forca * tamanho, 156), passo(0, 130), passo(0, 104))
  }
  const mola = useAnimatedStyle(() => ({
    transform: [{ translateY: ty.value }, { scaleX: sx.value }, { scaleY: sy.value }],
  }))

  useRelogio(
    (t) => {
      const forca = p.pulo()
      if (forca) pula(forca)
      setQ(p.amostra(t))
    },
    leve ? 30 : 60,
    !congelado,
  )

  // o mesmo Broto em vários lugares: cada um registrado no reator e no agendador do agente
  const chave = useRef({}).current
  const toca = (r: string) => {
    const ok = p.reage(r, agoraEmSegundos())
    const forca = p.pulo()
    if (forca) pula(forca)
    return ok
  }
  const tocaRef = useRef(toca)
  tocaRef.current = toca
  useEffect(() => {
    if (!agenteId) return
    return registraBroto(agenteId, {
      el: chave,
      toca: (r) => tocaRef.current(r),
      temperamento: () => temperamento(agenteId, config.current.expressao),
    })
  }, [agenteId, chave])
  useEffect(() => {
    if (!agenteId || tamanho < 24 || congelado) return
    const tira = marcaVivo(chave, agenteId)
    const sai = agendador.registra({
      temperamento: () => temperamento(agenteId, config.current.expressao),
      estado: () => ({
        congelado: false,
        foraDaTela: false,
        tamanho: config.current.tamanho,
        ocupado: config.current.estado === 'pensando' || config.current.estado === 'trabalhando',
        dormindo: config.current.estado === 'dormindo',
        reacaoEventoEm: ultimoEvento(agenteId),
      }),
      gesto: (id) => {
        const e = config.current.estado
        if (
          e === 'parado' ||
          e === 'esperando' ||
          e === 'pensando' ||
          e === 'trabalhando' ||
          e === 'dormindo'
        )
          reageAgente(agenteId, id, { prioridade: 'ocioso', so: chave })
      },
    })
    return () => {
      tira()
      sai()
    }
  }, [agenteId, tamanho, congelado, chave])
  useEffect(() => {
    if (!agenteId || !interativo || tamanho < 40 || chegou) return
    const t = setTimeout(() => {
      if (chegou) return
      chegou = true
      reageAgente(agenteId, 'varre-sala', { prioridade: 'ocioso', so: chave })
    }, 900)
    return () => clearTimeout(t)
  }, [agenteId, interativo, tamanho, chave])
  useEffect(() => {
    if (reacao) tocaRef.current(reacao)
  }, [reacao])

  // toques: o olhar segue o dedo, toque deixa feliz, carinho deixa contente
  const toquesBravo = useRef<number[]>([])
  const aponta = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent
    p.aponta((locationX - tamanho / 2) / tamanho, (locationY - tamanho / 2) / tamanho)
  }
  const aoTocar = () => {
    const t = agoraEmSegundos()
    p.toca(t)
    const forca = p.pulo()
    if (forca) pula(forca)
    if (!agenteId) return
    toquesBravo.current = [...toquesBravo.current.filter((x) => t - x < BRAVO_JANELA), t]
    if (toquesBravo.current.length >= BRAVO_TOQUES) {
      toquesBravo.current = []
      reageAgente(agenteId, 'bravo', { prioridade: 'evento', so: chave })
    }
  }

  // com chapéu, o desenho sobe até o teto do chapéu e transborda da caixa, como na web
  const teto = acessorio === 'nenhum' ? VB : TETO_CHAPEU
  const escala = tamanho / (VB * 2)
  const desenho = (
    <Animated.View
      style={[{ width: tamanho, height: tamanho, overflow: 'visible' }, mola]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg
        width={tamanho}
        height={(teto + VB) * escala}
        viewBox={`${-VB} ${-teto} ${VB * 2} ${teto + VB}`}
        style={{ position: 'absolute', left: 0, top: -(teto - VB) * escala }}
      >
        <Desenho q={q} tom={tom} leve={leve} uid={uid} chapeu={acessorio} fotos={fotos} papel={papel} />
      </Svg>
    </Animated.View>
  )
  if (!interativo) return desenho
  return (
    <Pressable
      onPressIn={(e) => {
        p.emCimaDe(true, agoraEmSegundos())
        aponta(e)
      }}
      onPressOut={() => p.emCimaDe(false, agoraEmSegundos())}
      onPress={aoTocar}
      onTouchMove={(e) => {
        aponta(e)
        if (p.arrasta(e.nativeEvent.pageX, tamanho, agoraEmSegundos())) {
          const forca = p.pulo()
          if (forca) pula(forca)
        }
      }}
      accessibilityRole="button"
      accessibilityLabel="Broto"
      hitSlop={8}
    >
      {desenho}
    </Pressable>
  )
}

/** O Broto de um agente: cor, estado, expressão, chapéu e semente dele. */
export function BrotoDoAgente({
  agente,
  tamanho,
  interativo,
  olhar,
}: {
  agente: Pick<Agente, 'id' | 'cor' | 'estado' | 'expressao' | 'chapeu'>
  tamanho: number
  interativo?: boolean
  olhar?: string
}) {
  return (
    <Broto
      cor={agente.cor}
      estado={agente.estado}
      expressao={agente.expressao}
      chapeu={agente.chapeu}
      agenteId={agente.id}
      tamanho={tamanho}
      interativo={interativo ?? false}
      olhar={olhar}
    />
  )
}
