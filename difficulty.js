import { BIRD_SIZE, GROUND_HEIGHT, update } from './game'

// ===== SETTINGS (change these to tune) =====
const GRACE = 10 // seconds with nothing extra
const STEP_SECONDS = 10 // enemies speed up this often
const STEP_BOOST = 0.08 // +8% per step
const MAX_SPEED = 1.4 // never faster than 140%
const WARNING = 1 // seconds the "!" flashes
export const BOUQUET_SIZE = 55

export function speedMultiplier(time) {
  const steps = Math.floor(time / STEP_SECONDS)
  return Math.min(MAX_SPEED, 1 + steps * STEP_BOOST)
}

export function updateWithDifficulty(game, dt) {
  const before = game.enemies.map((e) => ({ x: e.x, y: e.y, active: e.active }))

  update(game, dt)

  if (game.status !== 'playing') return

  // Speed ramp: stretch each enemy's movement for this frame
  const extra = speedMultiplier(game.time) - 1
  game.enemies.forEach((enemy, i) => {
    const old = before[i]
    if (!old || !old.active || !enemy.active) return
    const dx = enemy.x - old.x
    const dy = enemy.y - old.y
    if (Math.hypot(dx, dy) > 50) return // respawn or teleport
    enemy.x += dx * extra
    enemy.y += dy * extra
  })

  updateBouquets(game, dt)
}

function updateBouquets(game, dt) {
  if (!game.bouquets) {
    game.bouquets = []
    game.nextBouquet = GRACE
  }

  if (game.time >= game.nextBouquet) {
    const top = 120
    const bottom = game.height - GROUND_HEIGHT - BOUQUET_SIZE
    const aim = game.bird.y + (Math.random() - 0.5) * 120

    game.bouquets.push({
      id: game.nextBouquet,
      x: game.width + BOUQUET_SIZE,
      y: Math.max(top, Math.min(bottom, aim)),
      warning: WARNING,
    })

    // Gap shrinks from 5s to a minimum of 2.5s
    game.nextBouquet += Math.max(2.5, 5 - (game.time - GRACE) / 30)
  }

  for (const b of game.bouquets) {
    if (b.warning > 0) {
      b.warning -= dt
      continue
    }

    b.x -= game.width * 0.6 * dt

    // Slightly smaller than the pictures, so near misses feel fair
    const reach = (BIRD_SIZE + BOUQUET_SIZE) * 0.35
    if (Math.hypot(b.x - game.bird.x, b.y - game.bird.y) < reach) {
      game.status = 'over'
    }
  }

  game.bouquets = game.bouquets.filter((b) => b.x > -BOUQUET_SIZE)
}
