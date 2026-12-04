import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Image } from 'expo-image'

export const BONUS_SECONDS = 10 // reward for a correct pick

const RACERS = [
  { id: 'burger', name: 'Burger', sprite: require('./assets/sprites/burger.png') },
  { id: 'jerald', name: 'Jerald', sprite: require('./assets/sprites/sprite_run.gif') },
  { id: 'anne', name: 'Anne', sprite: require('./assets/sprites/girl_run.gif') },
]

export default function BonusRace({ onDone }) {
  const [pick, setPick] = useState(null)
  const [progress, setProgress] = useState([0, 0, 0])
  const [winner, setWinner] = useState(null)
  const frame = useRef(null)

  useEffect(() => {
    if (!pick) return

    const pos = [0, 0, 0]
    const speed = [0.2, 0.2, 0.2]
    let last = null
    let nextChange = 0

    function run(now) {
      const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05)
      last = now

      // Everyone gets a new random speed often, so the lead keeps changing
      nextChange -= dt
      if (nextChange <= 0) {
        for (let i = 0; i < 3; i++) speed[i] = 0.08 + Math.random() * 0.26
        nextChange = 0.5
      }

      for (let i = 0; i < 3; i++) pos[i] += speed[i] * dt
      setProgress(pos.map((p) => Math.min(1, p)))

      const lead = Math.max(...pos)
      if (lead >= 1) {
        setWinner(RACERS[pos.indexOf(lead)])
        return
      }

      frame.current = requestAnimationFrame(run)
    }

    frame.current = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frame.current)
  }, [pick])

  const won = winner !== null && winner.id === pick

  let message = 'Who will win the race?'
  if (pick) message = 'And they are off!'
  if (winner) {
    message = won
      ? `${winner.name} wins! +${BONUS_SECONDS} seconds`
      : `${winner.name} wins. No bonus this time.`
  }

  return (
    <View style={styles.overlay}>
      <Text style={styles.title}>BONUS ROUND</Text>
      <Text style={styles.message}>{message}</Text>

      {RACERS.map((racer, i) => (
        <View
          key={racer.id}
          style={[styles.lane, pick === racer.id && styles.picked]}
        >
          <Text style={styles.name}>{racer.name}</Text>
          <View style={styles.track}>
            <Image
              source={racer.sprite}
              contentFit="contain"
              style={[styles.racer, { left: `${progress[i] * 100}%` }]}
            />
          </View>
          <View style={styles.finish} />
        </View>
      ))}

      {!pick && (
        <View style={styles.row}>
          {RACERS.map((racer) => (
            <Pressable
              key={racer.id}
              style={styles.button}
              onPress={() => setPick(racer.id)}
            >
              <Text style={styles.buttonText}>{racer.name}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {winner && (
        <Pressable style={styles.button} onPress={() => onDone(won)}>
          <Text style={styles.buttonText}>Continue</Text>
        </Pressable>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
    elevation: 10,
    justifyContent: 'center',
    padding: 16,
    backgroundColor: 'rgba(68, 85, 59, 0.97)',
  },
  title: { color: '#FFD966', fontSize: 32, fontWeight: 'bold', textAlign: 'center' },
  message: { color: '#FFFFFF', fontSize: 18, textAlign: 'center', marginVertical: 14 },
  lane: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 84,
    marginBottom: 8,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: 'transparent',
    backgroundColor: '#EDE7D8',
  },
  picked: { borderColor: '#FFD966' },
  name: { width: 58, color: '#44553B', fontWeight: 'bold' },
  track: { flex: 1, height: 64, marginRight: 60 },
  racer: { position: 'absolute', width: 56, height: 64 },
  finish: { width: 4, height: '100%', backgroundColor: '#44553B' },
  row: { flexDirection: 'row', justifyContent: 'center' },
  button: {
    alignSelf: 'center',
    margin: 6,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: '#FFD966',
  },
  buttonText: { color: '#44553B', fontSize: 16, fontWeight: 'bold' },
})
