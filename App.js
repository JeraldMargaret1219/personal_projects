
import { useEffect, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'

import { useAudioPlayer } from 'expo-audio'
import { Image as ExpoImage } from 'expo-image'

import {
  BIRD_SIZE,
  ENEMY_SIZE,
  GROUND_HEIGHT,
  createGame,
  flap,
} from './game'
import { BOUQUET_SIZE, updateWithDifficulty } from './difficulty'
import BonusRace, { BONUS_SECONDS } from './BonusRace'

// =====================================
// BACKGROUND
// =====================================

const BACKGROUND = require('./assets/backgrounds/wedding_reception.png')

// =====================================
// PLAYER SPRITE
// =====================================

const BURGER_PLAYER = require('./assets/sprites/burger.png')
const BOUQUET = require('./assets/sprites/bouquet.png')

// =====================================
// ENEMY GIFS
// =====================================

const ENEMY_GIFS = {
  hunter: require('./assets/sprites/sprite_run.gif'), // boy
  stalker: require('./assets/sprites/girl_run.gif'), // girl
}

// =====================================
// CHARACTER COMPONENT
// =====================================

function Character({
  x,
  y,
  size,
  sprite,
  tilt = 0,
  facingLeft = false,
}) {
  return (
    <ExpoImage
      source={sprite}
      contentFit="contain"
      style={[
        styles.character,
        {
          left: x - size / 2,
          top: y - size / 2,
          width: size,
          height: size,
        },
        {
          transform: [
            { scaleX: facingLeft ? -1 : 1 },
            { rotate: `${tilt}deg` },
          ],
        },
      ]}
    />
  )
}

// =====================================
// MESSAGES
// =====================================

// Title and comment depend on how many seconds the burger survived
function getRank(seconds) {
  if (seconds < 5) return { title: 'Gobbled up!', comment: 'That was a quick snack.' }
  if (seconds < 15) return { title: 'So close!', comment: 'Keep moving, they are hungry.' }
  if (seconds < 30) return { title: 'Great escape!', comment: 'The burger has some moves.' }
  if (seconds < 60) return { title: 'Burger Master!', comment: 'They can barely catch you.' }
  return { title: 'LEGENDARY!', comment: 'Nobody eats this burger.' }
}

function MessageCard({ title, lines = [], badge, footer }) {
  // Bounce in when the card appears
  const scale = useRef(new Animated.Value(0.6)).current

  useEffect(() => {
    Animated.spring(scale, {
      toValue: 1,
      friction: 4,
      tension: 80,
      useNativeDriver: true,
    }).start()
  }, [scale])

  return (
    <Animated.View style={[styles.card, { transform: [{ scale }] }]}>
      <Image source={BURGER_PLAYER} resizeMode="contain" style={styles.cardIcon} />

      <Text style={styles.cardTitle}>{title}</Text>

      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}

      {lines.map((line) => (
        <Text key={line} style={styles.cardLine}>
          {line}
        </Text>
      ))}

      <Text style={styles.cardFooter}>{footer}</Text>
    </Animated.View>
  )
}

// =====================================
// MAIN GAME
// =====================================

export default function App() {
  const gameRef = useRef(null)
  const overAt = useRef(0)
  const [screenWidth, setScreenWidth] = useState(0)
  const backgroundX = useRef(new Animated.Value(0)).current

  const [, setFrame] = useState(0)

  const bestRef = useRef(0)
  const [best, setBest] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const [musicEnabled, setMusicEnabled] = useState(true)
  const [bonusOpen, setBonusOpen] = useState(false)

  const musicPlayer = useAudioPlayer(
    require('./assets/audio/retro_game_loop.wav')
  )

  // Force screen updates
  const redraw = () => {
    setFrame((frame) => frame + 1)
  }

  // Scroll two mirrored copies continuously, at 45 pixels per second.
  useEffect(() => {
    if (screenWidth <= 0) return
    backgroundX.setValue(0)
    const animation = Animated.loop(
      Animated.timing(backgroundX, {
        toValue: -2 * screenWidth,
        duration: Math.round(2 * screenWidth / 45 * 1000),
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      })
    )
    animation.start()
    return () => animation.stop()
  }, [screenWidth, backgroundX])

  // =====================================
  // BACKGROUND MUSIC
  // =====================================

  useEffect(() => {
    musicPlayer.loop = true
    musicPlayer.volume = 0.3

    return () => {
      musicPlayer.pause()
    }
  }, [musicPlayer])

  function toggleMusic() {
    if (musicEnabled) {
      musicPlayer.pause()
      setMusicEnabled(false)
    } else {
      musicPlayer.play()
      setMusicEnabled(true)
    }
  }

  // =====================================
  // GAME LOOP
  // =====================================

  useEffect(() => {
    let id
    let last = null

    function loop(now) {
      const dt =
        last === null
          ? 0
          : Math.min((now - last) / 1000, 0.033)

      last = now

      const game = gameRef.current

      if (game?.status === 'playing') {
        updateWithDifficulty(game, dt)

        if (game.status === 'over') {
          overAt.current = Date.now()

          const score = Math.floor(game.time)
          const isNewBest = score > bestRef.current

          if (isNewBest) bestRef.current = score

          setBest(bestRef.current)
          setNewBest(isNewBest)
        }

        redraw()
      }

      id = requestAnimationFrame(loop)
    }

    id = requestAnimationFrame(loop)

    return () => cancelAnimationFrame(id)
  }, [])

  // =====================================
  // SCREEN DIMENSIONS
  // =====================================

  function handleLayout(event) {
    const { width, height } = event.nativeEvent.layout

    if (width <= 0 || height <= 0) return
    setScreenWidth(width)
    const current = gameRef.current
    if (current?.width === width && current?.height === height) return
    if (bonusOpen) setBonusOpen(false)
    setNewBest(false)
    gameRef.current = createGame(width, height)

    redraw()
  }

  // =====================================
  // PLAYER TAP
  // =====================================

  function handleTap() {
    const game = gameRef.current

    if (!game) return

    if (musicEnabled) {
      musicPlayer.play()
    }

    if (game.status === 'over') {
      if (Date.now() - overAt.current < 600) return

      gameRef.current = createGame(
        game.width,
        game.height
      )

      setNewBest(false)
      redraw()
      return
    }

    flap(game)

    redraw()
  }

  // =====================================
  // BONUS ROUND
  // =====================================

  function finishBonus(won) {
    const current = gameRef.current

    current.bonusPlayed = true

    if (won) {
      current.time += BONUS_SECONDS
      const score = Math.floor(current.time)

      if (score > bestRef.current) {
        bestRef.current = score
        setBest(score)
        setNewBest(true)
      }
    }

    overAt.current = Date.now()
    setBonusOpen(false)
  }

  const game = gameRef.current

  // =====================================
  // GAME SCREEN
  // =====================================

  return (
    <View
      style={styles.screen}
      onLayout={handleLayout}
    >

      {/* WEDDING RECEPTION BACKGROUND */}

      {screenWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.background,
            { width: screenWidth * 3, transform: [{ translateX: backgroundX }] },
          ]}
        >
          {[0, 1, 2].map((tile) => (
            <Image
              key={tile}
              source={BACKGROUND}
              resizeMode="stretch"
              style={{
                width: screenWidth,
                height: '100%',
                transform: [{ scaleX: tile === 1 ? -1 : 1 }],
              }}
            />
          ))}
        </Animated.View>
      )}

      {/* GAMEPLAY AREA */}

      <Pressable
        style={StyleSheet.absoluteFill}
        onPressIn={handleTap}
      >

        {game && (
          <View
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >

            {/* PLAYER */}

            <Character
              x={game.bird.x}
              y={game.bird.y}
              size={BIRD_SIZE}
              sprite={BURGER_PLAYER}
              tilt={Math.max(
                -25,
                Math.min(60, game.bird.velocity / 10)
              )}
            />

            {/* ENEMIES */}

            {game.enemies
              .filter((enemy) => enemy.active)
              .map((enemy) => (
                <Character
                  key={enemy.id}
                  x={enemy.x}
                  y={enemy.y}
                  size={ENEMY_SIZE}
                  sprite={ENEMY_GIFS[enemy.id]}
                  facingLeft={Math.cos(enemy.angle) < 0}
                />
              ))}

            {/* BOUQUETS AND WARNINGS */}

            {game.bouquets?.map((b) =>
              b.warning > 0 ? (
                Math.floor(b.warning * 8) % 2 === 0 && (
                  <Text
                    key={b.id}
                    style={[styles.warning, { top: b.y - 24 }]}
                  >
                    !
                  </Text>
                )
              ) : (
                <Image
                  key={b.id}
                  source={BOUQUET}
                  resizeMode="contain"
                  style={[
                    styles.bouquet,
                    {
                      left: b.x - BOUQUET_SIZE / 2,
                      top: b.y - BOUQUET_SIZE / 2,
                      transform: [{ rotate: `${-20 + Math.sin(b.x / 40) * 12}deg` }],
                    },
                  ]}
                />
              )
            )}

            {/* SCORE */}

            <Text style={styles.score}>
              {Math.floor(game.time)}
            </Text>

            {/* READY MESSAGE */}

            {game.status === 'ready' && (
              <MessageCard
                title="Save the Burger!"
                lines={[
                  'Tap to fly',
                  'Dodge Jerald, Anne and flying bouquets.',
                  'The longer you survive, the higher your score.',
                ]}
                footer={best > 0 ? `Best: ${best}s` : 'Tap to start'}
              />
            )}

            {/* GAME OVER MESSAGE */}

            {game.status === 'over' && (
              <MessageCard
                title={getRank(Math.floor(game.time)).title}
                badge={newBest ? 'NEW BEST!' : null}
                lines={[
                  getRank(Math.floor(game.time)).comment,
                  `Survived: ${Math.floor(game.time)}s`,
                  `Best: ${best}s`,
                ]}
                footer="Tap to retry"
              />
            )}

          </View>
        )}

      </Pressable>

      {/* BONUS ROUND */}

      {game?.status === 'over' && game.time >= 15 && !game.bonusPlayed && (
        <Pressable
          style={styles.bonusButton}
          onPress={() => setBonusOpen(true)}
        >
          <Text style={styles.bonusText}>★ Play Bonus Round</Text>
        </Pressable>
      )}

      {bonusOpen && <BonusRace onDone={finishBonus} />}

      {/* MUSIC BUTTON */}

      <Pressable
        style={styles.musicButton}
        onPress={toggleMusic}
      >
        <Text style={styles.musicText}>
          {musicEnabled
            ? '♫ Music: ON'
            : '♫ Music: OFF'}
        </Text>
      </Pressable>

    </View>
  )
}

// =====================================
// STYLES
// =====================================

const styles = StyleSheet.create({

  screen: {
    flex: 1,
    backgroundColor: '#EDE7D8',
    overflow: 'hidden',
  },

  // Wedding background
  background: {
    position: 'absolute',
    top: 0,
    left: 0,
    flexDirection: 'row',
    height: '100%',
  },

  // Characters
  character: {
    position: 'absolute',
  },

  // Bouquets
  bouquet: {
    position: 'absolute',
    width: BOUQUET_SIZE,
    height: BOUQUET_SIZE,
  },

  warning: {
    position: 'absolute',
    right: 12,
    fontSize: 40,
    fontWeight: 'bold',
    color: '#D7263D',
    textShadowColor: '#FFFFFF',
    textShadowRadius: 6,
  },

  // Score
  score: {
    position: 'absolute',
    top: 60,
    alignSelf: 'center',
    fontSize: 48,
    fontWeight: 'bold',
    color: '#657653',
    textShadowColor: 'rgba(255,255,255,0.8)',
    textShadowOffset: { width: 1, height: 2 },
    textShadowRadius: 4,
  },

  // Message card
  card: {
    position: 'absolute',
    top: '22%',
    alignSelf: 'center',
    width: '82%',
    maxWidth: 360,
    alignItems: 'center',
    paddingVertical: 22,
    paddingHorizontal: 20,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: '#F4EFE1',
    backgroundColor: 'rgba(68, 85, 59, 0.92)',
  },

  cardIcon: {
    width: 64,
    height: 64,
    marginBottom: 6,
  },

  cardTitle: {
    color: '#FFD966',
    fontSize: 30,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 1, height: 2 },
    textShadowRadius: 3,
  },

  cardLine: {
    color: '#FFFFFF',
    fontSize: 18,
    textAlign: 'center',
    lineHeight: 26,
  },

  cardFooter: {
    marginTop: 16,
    color: '#F4EFE1',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },

  badge: {
    marginBottom: 8,
    paddingVertical: 4,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#FFD966',
  },

  badgeText: {
    color: '#44553B',
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 1,
  },

  // Bonus button
  bonusButton: {
    position: 'absolute',
    bottom: 100,
    alignSelf: 'center',
    zIndex: 5,
    backgroundColor: '#FFD966',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 999,
  },

  bonusText: {
    color: '#44553B',
    fontWeight: 'bold',
    fontSize: 18,
  },

  // Music button
  musicButton: {
    position: 'absolute',
    top: 48,
    right: 16,
    zIndex: 5,
    backgroundColor: 'rgba(68, 85, 59, 0.85)',
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 20,
  },

  musicText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 13,
  },

})
