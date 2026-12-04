// Game rules and movement. Change these numbers to adjust the difficulty.
export const BIRD_SIZE = 40
export const ENEMY_SIZE = 90
export const GROUND_HEIGHT = 90

const GRAVITY = 1300
const FLAP_SPEED = -450
const MAX_FALL_SPEED = 600
const HIT_FORGIVENESS = 0.62 // smaller number = easier

const LOCK_DISTANCE = 200 // enemies stop steering when this close: your chance to dodge
const OFFSCREEN = 80

const ENEMIES = [
  // Fast, but makes wide turns
  { id: 'hunter', speed: 180, turn: 1.5, delay: 4, side: 1, height: 0.2 },
  // Slow, but turns sharply
  { id: 'stalker', speed: 115, turn: 2.0, delay: 7, side: -1, height: 0.7 },
]

export function createGame(width, height) {
  return {
    status: 'ready', // ready | playing | over
    width,
    height,
    time: 0,
    bird: { x: width * 0.50, y: height * 0.50, velocity: 0 },
    enemies: ENEMIES.map((enemy) => ({
      ...enemy,
      active: false,
      charging: false, // true while flying straight past the bird
      x: enemy.side === 1 ? width + ENEMY_SIZE : -ENEMY_SIZE,
      y: height * enemy.height,
      angle: enemy.side === 1 ? Math.PI : 0,
    })),
  }
}

export function flap(game) {
  game.status = 'playing'
  game.bird.velocity = FLAP_SPEED
}

// Turns an enemy toward an angle, but only a little at a time
function turnToward(enemy, target, dt) {
  const difference = Math.atan2(Math.sin(target - enemy.angle), Math.cos(target - enemy.angle))
  const maxTurn = enemy.turn * dt
  enemy.angle += Math.max(-maxTurn, Math.min(maxTurn, difference))
}

// An enemy aims at the bird, charges past it, leaves the screen, then comes back
function chase(enemy, bird, game, dt) {
  const toBird = Math.atan2(bird.y - enemy.y, bird.x - enemy.x)

  if (!enemy.charging) {
    turnToward(enemy, toBird, dt)
    if (Math.hypot(bird.x - enemy.x, bird.y - enemy.y) < LOCK_DISTANCE) enemy.charging = true
  } else {
    // Level out so it leaves through the side of the screen
    turnToward(enemy, Math.cos(enemy.angle) < 0 ? Math.PI : 0, dt * 0.5)

    const leftScreen = Math.cos(enemy.angle) < 0 && enemy.x < -OFFSCREEN
    const rightScreen = Math.cos(enemy.angle) >= 0 && enemy.x > game.width + OFFSCREEN
    if (leftScreen || rightScreen) {
      enemy.charging = false
      enemy.angle = toBird
    }
  }

  // Enemies get faster over time, up to 50% faster
  const boost = 1 + Math.min(game.time / 90, 1)
  enemy.x += Math.cos(enemy.angle) * enemy.speed * boost * dt
  enemy.y += Math.sin(enemy.angle) * enemy.speed * boost * dt

  // Bounce off the sky and the ground
  const top = ENEMY_SIZE / 2
  const bottom = game.height - GROUND_HEIGHT - ENEMY_SIZE / 2
  if (enemy.y < top || enemy.y > bottom) {
    enemy.y = Math.max(top, Math.min(bottom, enemy.y))
    enemy.angle = -enemy.angle
  }
}

// Moves everything forward by dt seconds
export function update(game, dt) {
  if (game.status !== 'playing') return

  const { bird } = game
  game.time += dt

  bird.velocity = Math.min(bird.velocity + GRAVITY * dt, MAX_FALL_SPEED)
  bird.y += bird.velocity * dt

  if (bird.y < BIRD_SIZE / 2) {
    bird.y = BIRD_SIZE / 2
    bird.velocity = 0
  }

  const floor = game.height - GROUND_HEIGHT - BIRD_SIZE / 2
  if (bird.y >= floor) {
    bird.y = floor
    game.status = 'over'
  }

  for (const enemy of game.enemies) {
    if (!enemy.active) {
      enemy.active = game.time >= enemy.delay
      continue
    }
    chase(enemy, bird, game, dt)

    const distance = Math.hypot(enemy.x - bird.x, enemy.y - bird.y)
    if (distance < ((BIRD_SIZE + ENEMY_SIZE) / 2) * HIT_FORGIVENESS) {
      game.status = 'over'
    }
  }
}
