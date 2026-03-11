import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";

// ============================================================
// CONSTANTS & CONFIG
// ============================================================
const GAME_WIDTH = window.innerWidth;
const GAME_HEIGHT = window.innerHeight;
const PLAYER_MAX_HP = 100;
const PLAYER_MAX_SHIELD = 80;
const PLAYER_SPEED = 0.12;
const BULLET_SPEED_PLAYER = 0.45;
const BULLET_SPEED_ENEMY = 0.18;
const MAX_STARS = 4000;
const MAX_ASTEROIDS = 30;
const LEVELS = 10;

const WEAPON_TYPES = {
  LASER:   { name: "Laser",       color: 0x00ffff, damage: 12, rate: 10, spread: 0,    count: 1, speed: 0.45 },
  PLASMA:  { name: "Plasma",      color: 0xff00ff, damage: 20, rate: 16, spread: 0,    count: 1, speed: 0.35 },
  SPREAD:  { name: "Spread Shot", color: 0xffff00, damage: 8,  rate: 12, spread: 0.12, count: 3, speed: 0.40 },
  MISSILE: { name: "Missile",     color: 0xff6600, damage: 35, rate: 30, spread: 0,    count: 1, speed: 0.30 },
  BEAM:    { name: "Beam",        color: 0x00ff88, damage: 5,  rate: 3,  spread: 0,    count: 1, speed: 0.55 },
  TWIN:    { name: "Twin Laser",  color: 0x88aaff, damage: 10, rate: 9,  spread: 0.08, count: 2, speed: 0.48 },
};

const ENEMY_TYPES = {
  SCOUT: {
    name: "Scout", hp: 15, speed: 0.09, score: 100, color: 0xff2244,
    size: 0.5, shootRate: 90, shootChance: 0.4, shape: "octahedron", movePattern: "zigzag",
    dropChance: 0.1,
  },
  FIGHTER: {
    name: "Fighter", hp: 30, speed: 0.07, score: 200, color: 0xff6600,
    size: 0.7, shootRate: 60, shootChance: 0.7, shape: "tetrahedron", movePattern: "direct",
    dropChance: 0.15,
  },
  BOMBER: {
    name: "Bomber", hp: 60, speed: 0.04, score: 350, color: 0xaa00ff,
    size: 1.0, shootRate: 45, shootChance: 0.9, shape: "dodecahedron", movePattern: "straight",
    dropChance: 0.25,
  },
  DRONE: {
    name: "Drone", hp: 10, speed: 0.13, score: 80, color: 0xffcc00,
    size: 0.35, shootRate: 120, shootChance: 0.2, shape: "sphere", movePattern: "swarm",
    dropChance: 0.05,
  },
  SNIPER: {
    name: "Sniper", hp: 25, speed: 0.03, score: 300, color: 0x00aaff,
    size: 0.6, shootRate: 120, shootChance: 0.95, shape: "cone", movePattern: "strafe",
    dropChance: 0.2,
  },
  TANK: {
    name: "Tank", hp: 150, speed: 0.025, score: 600, color: 0x884400,
    size: 1.4, shootRate: 35, shootChance: 1.0, shape: "box", movePattern: "straight",
    dropChance: 0.4,
  },
  CARRIER: {
    name: "Carrier", hp: 200, speed: 0.02, score: 800, color: 0x223366,
    size: 2.0, shootRate: 50, shootChance: 0.8, shape: "cylinder", movePattern: "straight",
    dropChance: 0.5, spawnsMinions: true,
  },
  PHANTOM: {
    name: "Phantom", hp: 40, speed: 0.11, score: 400, color: 0x44ffaa,
    size: 0.65, shootRate: 70, shootChance: 0.8, shape: "torus", movePattern: "orbit",
    dropChance: 0.25,
  },
};

const BOSS_TYPES = [
  {
    name: "VOID REAPER", hp: 800, phases: 3, color: 0xff0044, size: 3.5, score: 5000,
    attacks: ["spiral", "cross", "barrage"],
    description: "Ancient destroyer of worlds",
  },
  {
    name: "NEBULA TITAN", hp: 1200, phases: 4, color: 0x8800ff, size: 4.0, score: 8000,
    attacks: ["laser_sweep", "mine_drop", "charge", "shockwave"],
    description: "Born from dying stars",
  },
  {
    name: "IRON COLOSSUS", hp: 2000, phases: 4, color: 0xaa6600, size: 4.5, score: 12000,
    attacks: ["triple_spiral", "beam", "minion_surge", "ram"],
    description: "Mechanical god of war",
  },
];

const POWERUP_TYPES = {
  HEALTH:      { name: "Health",       color: 0xff4466, icon: "❤", duration: 0,   effect: "instant" },
  SHIELD:      { name: "Shield",       color: 0x4488ff, icon: "🛡", duration: 0,   effect: "instant" },
  WEAPON_UP:   { name: "Weapon Up",    color: 0xffaa00, icon: "⬆", duration: 600,  effect: "timed" },
  SPEED:       { name: "Speed Boost",  color: 0x00ffaa, icon: "⚡", duration: 400,  effect: "timed" },
  BOMB:        { name: "Nova Bomb",    color: 0xff6600, icon: "💥", duration: 0,   effect: "instant" },
  TIME_SLOW:   { name: "Time Slow",    color: 0x88aaff, icon: "⏱", duration: 300,  effect: "timed" },
  TRIPLE_SHOT: { name: "Triple Shot",  color: 0xffff00, icon: "✦", duration: 500,  effect: "timed" },
  LASER_UP:    { name: "Super Laser",  color: 0xff00ff, icon: "☄", duration: 450,  effect: "timed" },
};

const ACHIEVEMENTS = [
  { id: "first_kill",    name: "First Blood",      desc: "Destroy your first enemy",          icon: "🩸", condition: s => s.totalKills >= 1 },
  { id: "combo_5",       name: "On Fire",           desc: "Get a 5x combo",                    icon: "🔥", condition: s => s.maxCombo >= 5 },
  { id: "combo_20",      name: "UNSTOPPABLE",       desc: "Get a 20x combo",                   icon: "⚡", condition: s => s.maxCombo >= 20 },
  { id: "kills_100",     name: "Century",           desc: "Destroy 100 enemies",               icon: "💯", condition: s => s.totalKills >= 100 },
  { id: "kills_500",     name: "War Machine",       desc: "Destroy 500 enemies",               icon: "⚙️", condition: s => s.totalKills >= 500 },
  { id: "boss_1",        name: "Boss Slayer",       desc: "Defeat your first boss",            icon: "👹", condition: s => s.bossKills >= 1 },
  { id: "boss_3",        name: "Titan Crusher",     desc: "Defeat 3 bosses",                   icon: "🏆", condition: s => s.bossKills >= 3 },
  { id: "no_damage",     name: "Ghost",             desc: "Complete a level without damage",   icon: "👻", condition: s => s.lastLevelNoDamage },
  { id: "score_10k",     name: "Score Hunter",      desc: "Reach 10,000 points",               icon: "💎", condition: s => s.score >= 10000 },
  { id: "score_100k",    name: "Legend",            desc: "Reach 100,000 points",              icon: "🌟", condition: s => s.score >= 100000 },
  { id: "powerup_20",    name: "Collector",         desc: "Collect 20 power-ups",              icon: "📦", condition: s => s.powerupsCollected >= 20 },
  { id: "level_5",       name: "Survivor",          desc: "Reach level 5",                     icon: "🛡", condition: s => s.level >= 5 },
  { id: "level_10",      name: "GALAXY DEFENDER",   desc: "Complete all 10 levels",            icon: "🌌", condition: s => s.level >= 10 },
];

const LEVEL_CONFIGS = [
  { enemies: ["SCOUT", "FIGHTER"],                        bossIndex: null, asteroids: 5,  nebula: 0x000010, name: "Outer Rim" },
  { enemies: ["SCOUT", "FIGHTER", "DRONE"],               bossIndex: null, asteroids: 8,  nebula: 0x100010, name: "Asteroid Belt" },
  { enemies: ["FIGHTER", "BOMBER", "DRONE"],              bossIndex: 0,    asteroids: 10, nebula: 0x100005, name: "Void Sector" },
  { enemies: ["FIGHTER", "SNIPER", "DRONE"],              bossIndex: null, asteroids: 12, nebula: 0x000020, name: "Nebula Cloud" },
  { enemies: ["BOMBER", "SNIPER", "TANK"],                bossIndex: null, asteroids: 15, nebula: 0x050020, name: "Deep Space" },
  { enemies: ["SNIPER", "TANK", "PHANTOM"],               bossIndex: 1,    asteroids: 8,  nebula: 0x200010, name: "Shadow Realm" },
  { enemies: ["TANK", "CARRIER", "PHANTOM"],              bossIndex: null, asteroids: 10, nebula: 0x001520, name: "Iron Expanse" },
  { enemies: ["CARRIER", "PHANTOM", "BOMBER"],            bossIndex: null, asteroids: 6,  nebula: 0x100020, name: "Phantom Zone" },
  { enemies: ["CARRIER", "TANK", "SNIPER", "PHANTOM"],    bossIndex: 2,    asteroids: 4,  nebula: 0x200005, name: "Final Approach" },
  { enemies: ["TANK", "CARRIER", "PHANTOM", "BOMBER"],    bossIndex: 2,    asteroids: 2,  nebula: 0x150020, name: "GALACTIC CORE" },
];

// ============================================================
// AUDIO ENGINE
// ============================================================
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = true;
    this.init();
  }

  init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.3;
      this.masterGain.connect(this.ctx.destination);
    } catch (e) {
      this.enabled = false;
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }

  playTone(freq, type, duration, volume = 0.3, detune = 0) {
    if (!this.enabled || !this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      osc.detune.value = detune;
      gain.gain.setValueAtTime(volume, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.start(this.ctx.currentTime);
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {}
  }

  playNoise(duration, volume = 0.2, highpass = 1000) {
    if (!this.enabled || !this.ctx) return;
    try {
      const bufferSize = this.ctx.sampleRate * duration;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = highpass;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      source.start();
      source.stop(this.ctx.currentTime + duration);
    } catch (e) {}
  }

  shoot() { this.playTone(880, "square", 0.08, 0.15); }
  shootPlasma() { this.playTone(440, "sawtooth", 0.12, 0.2, 100); }
  shootMissile() { this.playNoise(0.15, 0.25, 500); this.playTone(220, "sawtooth", 0.15, 0.2); }
  explode(big = false) {
    this.playNoise(big ? 0.8 : 0.4, big ? 0.5 : 0.3, big ? 100 : 300);
    this.playTone(big ? 80 : 120, "sine", big ? 0.6 : 0.3, big ? 0.4 : 0.25);
  }
  powerup() {
    this.playTone(880, "sine", 0.1, 0.3);
    setTimeout(() => this.playTone(1100, "sine", 0.1, 0.3), 100);
    setTimeout(() => this.playTone(1320, "sine", 0.15, 0.3), 200);
  }
  hit() { this.playNoise(0.1, 0.3, 2000); }
  bossRoar() {
    for (let i = 0; i < 5; i++) {
      setTimeout(() => this.playTone(80 + i * 20, "sawtooth", 0.5, 0.3, i * 50), i * 100);
    }
  }
  levelUp() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => setTimeout(() => this.playTone(n, "sine", 0.2, 0.35), i * 120));
  }
}

// ============================================================
// PARTICLE SYSTEM
// ============================================================
class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
  }

  emit(config) {
    const {
      position, count = 10, color = 0xff6600, size = 0.1, speed = 0.15,
      life = 40, gravity = 0, spread = 1, type = "sphere"
    } = config;

    for (let i = 0; i < count; i++) {
      const geo = type === "sphere"
        ? new THREE.SphereGeometry(size * (0.5 + Math.random() * 0.5), 4, 4)
        : new THREE.BoxGeometry(size, size, size);
      const mat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(position);
      this.scene.add(mesh);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * speed * spread * 2,
        (Math.random() - 0.5) * speed * spread * 2,
        (Math.random() - 0.5) * speed * spread * 2
      );

      this.particles.push({
        mesh, vel, life, maxLife: life, gravity,
        rotSpeed: (Math.random() - 0.5) * 0.3,
        scaleDecay: 0.94 + Math.random() * 0.04,
      });
    }
  }

  emitExplosion(position, color = 0xff6600, scale = 1) {
    this.emit({ position, count: Math.floor(20 * scale), color, size: 0.12 * scale, speed: 0.25 * scale, life: 50, spread: 1.5 });
    this.emit({ position, count: Math.floor(10 * scale), color: 0xffffff, size: 0.06 * scale, speed: 0.4 * scale, life: 30, spread: 2 });
    this.emit({ position, count: Math.floor(8 * scale), color: 0xffaa00, size: 0.18 * scale, speed: 0.15 * scale, life: 70, spread: 0.8, type: "box" });
  }

  emitTrail(position, color = 0x0044ff, size = 0.05) {
    this.emit({ position, count: 2, color, size, speed: 0.02, life: 15, spread: 0.3 });
  }

  emitSparks(position, color = 0xffcc00, count = 8) {
    this.emit({ position, count, color, size: 0.04, speed: 0.3, life: 25, spread: 2 });
  }

  emitShockwave(position, color = 0x00ffff) {
    const geo = new THREE.RingGeometry(0.1, 0.3, 32);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(position);
    this.scene.add(mesh);
    this.particles.push({
      mesh, vel: new THREE.Vector3(0, 0, 0), life: 30, maxLife: 30,
      gravity: 0, rotSpeed: 0, scaleDecay: 1,
      isShockwave: true, shockwaveScale: 0.1,
    });
  }

  update(timeScale = 1) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= timeScale;

      if (p.isShockwave) {
        p.shockwaveScale += 0.3 * timeScale;
        p.mesh.scale.setScalar(p.shockwaveScale);
        p.mesh.material.opacity = (p.life / p.maxLife) * 0.8;
      } else {
        p.mesh.position.addScaledVector(p.vel, timeScale);
        p.vel.y -= p.gravity * timeScale;
        p.vel.multiplyScalar(Math.pow(0.92, timeScale));
        p.mesh.rotation.x += p.rotSpeed * timeScale;
        p.mesh.rotation.y += p.rotSpeed * timeScale;
        p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
        const sc = Math.pow(p.scaleDecay, timeScale);
        p.mesh.scale.multiplyScalar(sc);
      }

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  clear() {
    this.particles.forEach(p => { this.scene.remove(p.mesh); });
    this.particles = [];
  }
}

// ============================================================
// ENEMY MANAGER
// ============================================================
class EnemyManager {
  constructor(scene, particles, audio) {
    this.scene = scene;
    this.particles = particles;
    this.audio = audio;
    this.enemies = [];
    this.spawnTimer = 0;
    this.spawnRate = 80;
    this.level = 1;
    this.availableTypes = ["SCOUT", "FIGHTER"];
    this.formation = 0;
    this.formationCount = 0;
  }

  setLevel(level) {
    this.level = level;
    const cfg = LEVEL_CONFIGS[Math.min(level - 1, LEVEL_CONFIGS.length - 1)];
    this.availableTypes = cfg.enemies;
    this.spawnRate = Math.max(25, 90 - level * 6);
  }

  createEnemyMesh(typeName) {
    const type = ENEMY_TYPES[typeName];
    const group = new THREE.Group();
    let geo;

    switch (type.shape) {
      case "octahedron":  geo = new THREE.OctahedronGeometry(type.size, 0); break;
      case "tetrahedron": geo = new THREE.TetrahedronGeometry(type.size, 0); break;
      case "dodecahedron":geo = new THREE.DodecahedronGeometry(type.size, 0); break;
      case "sphere":      geo = new THREE.SphereGeometry(type.size, 8, 8); break;
      case "cone":        geo = new THREE.ConeGeometry(type.size * 0.7, type.size * 1.5, 8); break;
      case "box":         geo = new THREE.BoxGeometry(type.size * 1.5, type.size, type.size * 1.5); break;
      case "cylinder":    geo = new THREE.CylinderGeometry(type.size * 0.5, type.size, type.size * 2, 8); break;
      case "torus":       geo = new THREE.TorusGeometry(type.size * 0.6, type.size * 0.2, 8, 16); break;
      default:            geo = new THREE.OctahedronGeometry(type.size, 0);
    }

    const mat = new THREE.MeshPhongMaterial({
      color: type.color,
      emissive: type.color,
      emissiveIntensity: 0.3,
      shininess: 80,
      transparent: false,
    });

    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);

    // Glow light
    const light = new THREE.PointLight(type.color, 1.5, type.size * 6);
    group.add(light);

    // Detail rings for some types
    if (typeName === "TANK" || typeName === "CARRIER") {
      const ringGeo = new THREE.TorusGeometry(type.size * 1.1, 0.08, 6, 24);
      const ringMat = new THREE.MeshBasicMaterial({ color: type.color });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      group.add(ring);
    }

    if (typeName === "PHANTOM") {
      mat.transparent = true;
      mat.opacity = 0.7;
    }

    return group;
  }

  spawn(typeName, x, y, z = -25) {
    const type = ENEMY_TYPES[typeName];
    const group = this.createEnemyMesh(typeName);
    group.position.set(x, y, z);

    const enemy = {
      mesh: group,
      typeName,
      type,
      hp: type.hp * (1 + (this.level - 1) * 0.15),
      maxHp: type.hp * (1 + (this.level - 1) * 0.15),
      shootTimer: type.shootRate + Math.random() * 60,
      moveOffset: Math.random() * Math.PI * 2,
      moveTimer: 0,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      bullets: [],
      dead: false,
      hitFlash: 0,
      spawnMinionsTimer: typeName === "CARRIER" ? 200 : Infinity,
    };

    this.scene.add(group);
    this.enemies.push(enemy);
    return enemy;
  }

  spawnFormation(typeName, count, pattern = "line") {
    const spacing = 2.2;
    for (let i = 0; i < count; i++) {
      let x, y;
      if (pattern === "line") {
        x = (i - (count - 1) / 2) * spacing;
        y = 0;
      } else if (pattern === "v") {
        x = (i - (count - 1) / 2) * spacing;
        y = -Math.abs(i - (count - 1) / 2) * 1.2;
      } else if (pattern === "diamond") {
        const angle = (i / count) * Math.PI * 2;
        x = Math.cos(angle) * spacing * 1.5;
        y = Math.sin(angle) * spacing * 1.5;
      } else {
        x = (Math.random() - 0.5) * 14;
        y = (Math.random() - 0.5) * 7;
      }
      this.spawn(typeName, x, y, -28 - Math.random() * 5);
    }
  }

  update(playerPos, bullets, timeScale, onEnemyKilled, onEnemyShoot) {
    this.spawnTimer -= timeScale;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.spawnRate + Math.random() * 20;
      const typeName = this.availableTypes[Math.floor(Math.random() * this.availableTypes.length)];

      // Occasionally spawn formations
      this.formationCount++;
      if (this.formationCount % 5 === 0) {
        const count = 3 + Math.floor(Math.random() * 3);
        const patterns = ["line", "v", "diamond"];
        this.spawnFormation(typeName, count, patterns[Math.floor(Math.random() * patterns.length)]);
      } else {
        this.spawn(
          typeName,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 7,
          -25 - Math.random() * 10
        );
      }
    }

    const ENEMY_SPEED_MULT = timeScale;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) { this.scene.remove(e.mesh); this.enemies.splice(i, 1); continue; }

      const type = e.type;
      e.moveTimer += timeScale;

      // Move patterns
      const baseSpeed = type.speed * ENEMY_SPEED_MULT;
      e.mesh.position.z += baseSpeed;

      if (e.typeName === "SCOUT" || e.typeName === "PHANTOM") {
        e.mesh.position.x += Math.sin(e.moveTimer * 0.05 + e.moveOffset) * 0.08 * timeScale;
        e.mesh.position.y += Math.cos(e.moveTimer * 0.03 + e.moveOffset) * 0.05 * timeScale;
      } else if (e.typeName === "SNIPER") {
        e.mesh.position.x += e.strafeDir * 0.04 * timeScale;
        if (Math.abs(e.mesh.position.x) > 7) e.strafeDir *= -1;
      } else if (e.typeName === "DRONE") {
        // Swarm toward player
        const dx = playerPos.x - e.mesh.position.x;
        const dy = playerPos.y - e.mesh.position.y;
        e.mesh.position.x += dx * 0.008 * timeScale;
        e.mesh.position.y += dy * 0.008 * timeScale;
      } else if (e.typeName === "FIGHTER") {
        e.mesh.position.x += Math.sin(e.moveTimer * 0.03 + e.moveOffset) * 0.04 * timeScale;
      }

      // Rotation
      e.mesh.rotation.x += 0.02 * timeScale;
      e.mesh.rotation.y += 0.03 * timeScale;
      if (e.typeName === "PHANTOM") e.mesh.rotation.z += 0.015 * timeScale;

      // Hit flash
      if (e.hitFlash > 0) {
        e.hitFlash -= timeScale;
        e.mesh.children[0].material.emissiveIntensity = 2 + Math.sin(e.hitFlash) * 2;
      } else {
        e.mesh.children[0].material.emissiveIntensity = 0.3;
      }

      // Carrier spawns minions
      if (e.typeName === "CARRIER") {
        e.spawnMinionsTimer -= timeScale;
        if (e.spawnMinionsTimer <= 0) {
          e.spawnMinionsTimer = 200;
          const minionTypes = ["DRONE", "SCOUT", "FIGHTER"];
          const mType = minionTypes[Math.floor(Math.random() * minionTypes.length)];
          for (let m = 0; m < 2; m++) {
            this.spawn(mType, e.mesh.position.x + (m - 0.5) * 2.5, e.mesh.position.y, e.mesh.position.z);
          }
        }
      }

      // Shooting
      e.shootTimer -= timeScale;
      if (e.shootTimer <= 0 && Math.random() < type.shootChance) {
        e.shootTimer = type.shootRate + Math.random() * 30;
        const dir = new THREE.Vector3(
          playerPos.x - e.mesh.position.x,
          playerPos.y - e.mesh.position.y,
          playerPos.z - e.mesh.position.z
        ).normalize();
        onEnemyShoot(e.mesh.position.clone(), dir, type.color);
      }

      // Check bullet hits
      for (let bi = bullets.length - 1; bi >= 0; bi--) {
        const b = bullets[bi];
        if (b.isEnemy) continue;
        if (b.mesh.position.distanceTo(e.mesh.position) < type.size * 1.3) {
          e.hp -= b.damage;
          e.hitFlash = 8;
          this.particles.emitSparks(b.mesh.position.clone(), type.color, 5);
          this.scene.remove(b.mesh);
          bullets.splice(bi, 1);

          if (e.hp <= 0) {
            this.particles.emitExplosion(e.mesh.position.clone(), type.color, type.size);
            this.particles.emitShockwave(e.mesh.position.clone(), type.color);
            this.audio.explode(type.size > 1);
            onEnemyKilled(e);
            e.dead = true;
          }
          break;
        }
      }

      // Remove if past player
      if (e.mesh.position.z > 12) {
        e.dead = true;
      }
    }
  }

  clear() {
    this.enemies.forEach(e => this.scene.remove(e.mesh));
    this.enemies = [];
    this.spawnTimer = 0;
  }
}

// ============================================================
// BOSS SYSTEM
// ============================================================
class BossSystem {
  constructor(scene, particles, audio) {
    this.scene = scene;
    this.particles = particles;
    this.audio = audio;
    this.boss = null;
    this.active = false;
    this.phase = 0;
    this.attackTimer = 0;
    this.attackIndex = 0;
    this.moveTimer = 0;
    this.introDone = false;
    this.introTimer = 120;
    this.onDefeated = null;
  }

  spawn(bossIndex, onDefeated) {
    this.onDefeated = onDefeated;
    const bossData = BOSS_TYPES[Math.min(bossIndex, BOSS_TYPES.length - 1)];
    const group = new THREE.Group();

    // Core
    const coreGeo = new THREE.IcosahedronGeometry(bossData.size, 1);
    const coreMat = new THREE.MeshPhongMaterial({
      color: bossData.color,
      emissive: bossData.color,
      emissiveIntensity: 0.5,
      wireframe: false,
      shininess: 120,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    group.add(core);

    // Outer shell
    const shellGeo = new THREE.SphereGeometry(bossData.size * 1.2, 16, 16);
    const shellMat = new THREE.MeshPhongMaterial({
      color: bossData.color,
      emissive: bossData.color,
      emissiveIntensity: 0.2,
      wireframe: true,
      transparent: true,
      opacity: 0.3,
    });
    const shell = new THREE.Mesh(shellGeo, shellMat);
    group.add(shell);

    // Ring1
    const ring1Geo = new THREE.TorusGeometry(bossData.size * 1.5, 0.12, 8, 40);
    const ring1Mat = new THREE.MeshBasicMaterial({ color: bossData.color });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI / 2;
    group.add(ring1);

    // Ring2
    const ring2Geo = new THREE.TorusGeometry(bossData.size * 1.8, 0.08, 8, 40);
    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.z = Math.PI / 3;
    group.add(ring2);

    // Boss light
    const bossLight = new THREE.PointLight(bossData.color, 3, bossData.size * 10);
    group.add(bossLight);

    group.position.set(0, 0, -35);

    this.boss = {
      mesh: group,
      data: bossData,
      hp: bossData.hp,
      maxHp: bossData.hp,
      phase: 0,
      hitFlash: 0,
      shieldActive: false,
      dead: false,
    };

    this.active = true;
    this.introDone = false;
    this.introTimer = 120;
    this.attackTimer = 60;
    this.scene.add(group);
    this.audio.bossRoar();
  }

  generateBullets(position, pattern, color) {
    const bullets = [];

    if (pattern === "spiral") {
      const count = 12;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + this.attackTimer * 0.05;
        const dir = new THREE.Vector3(Math.cos(angle) * 0.8, Math.sin(angle) * 0.8, 0.5).normalize();
        bullets.push({ pos: position.clone(), dir, color, damage: 15 });
      }
    } else if (pattern === "cross") {
      const dirs = [
        new THREE.Vector3(1, 0, 0.3), new THREE.Vector3(-1, 0, 0.3),
        new THREE.Vector3(0, 1, 0.3), new THREE.Vector3(0, -1, 0.3),
        new THREE.Vector3(0.7, 0.7, 0.3), new THREE.Vector3(-0.7, 0.7, 0.3),
        new THREE.Vector3(0.7, -0.7, 0.3), new THREE.Vector3(-0.7, -0.7, 0.3),
      ];
      dirs.forEach(d => bullets.push({ pos: position.clone(), dir: d.normalize(), color, damage: 20 }));
    } else if (pattern === "barrage") {
      for (let i = 0; i < 20; i++) {
        const dir = new THREE.Vector3(
          (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2, 0.8
        ).normalize();
        bullets.push({ pos: position.clone(), dir, color, damage: 10 });
      }
    } else if (pattern === "laser_sweep") {
      const sweep = Math.sin(this.attackTimer * 0.04) * 0.9;
      for (let i = 0; i < 8; i++) {
        const dir = new THREE.Vector3(sweep + (i - 4) * 0.05, 0, 0.8).normalize();
        bullets.push({ pos: position.clone(), dir, color, damage: 18 });
      }
    } else if (pattern === "triple_spiral") {
      for (let arm = 0; arm < 3; arm++) {
        const count = 8;
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2 + (arm * Math.PI * 2 / 3) + this.attackTimer * 0.04;
          const dir = new THREE.Vector3(Math.cos(angle) * 0.7, Math.sin(angle) * 0.7, 0.6).normalize();
          bullets.push({ pos: position.clone(), dir, color, damage: 12 });
        }
      }
    } else if (pattern === "shockwave") {
      const count = 24;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const dir = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0.2).normalize();
        bullets.push({ pos: position.clone(), dir, color, damage: 25 });
      }
      this.particles.emitShockwave(position.clone(), color);
    }

    return bullets;
  }

  update(playerPos, playerBullets, timeScale, onShoot) {
    if (!this.active || !this.boss) return;

    const b = this.boss;
    if (b.dead) return;

    this.moveTimer += timeScale;

    // Intro animation
    if (!this.introDone) {
      b.mesh.position.z += 0.15 * timeScale;
      this.introTimer -= timeScale;
      if (b.mesh.position.z >= -8) {
        b.mesh.position.z = -8;
        this.introDone = true;
      }
      b.mesh.rotation.y += 0.02 * timeScale;
      return;
    }

    // Movement
    b.mesh.position.x = Math.sin(this.moveTimer * 0.015) * 5;
    b.mesh.position.y = Math.cos(this.moveTimer * 0.01) * 2.5;

    // Rotation
    b.mesh.rotation.y += 0.015 * timeScale;
    b.mesh.rotation.z += 0.008 * timeScale;
    b.mesh.children[2].rotation.z += 0.03 * timeScale; // ring1
    b.mesh.children[3].rotation.x += 0.02 * timeScale; // ring2

    // Phase transition
    const hpPercent = b.hp / b.maxHp;
    const newPhase = hpPercent > 0.66 ? 0 : hpPercent > 0.33 ? 1 : 2;
    if (newPhase !== b.phase) {
      b.phase = newPhase;
      this.particles.emitShockwave(b.mesh.position.clone(), b.data.color);
      this.audio.bossRoar();
      b.mesh.children[0].material.emissiveIntensity = 0.5 + b.phase * 0.5;
    }

    // Hit flash
    if (b.hitFlash > 0) {
      b.hitFlash -= timeScale;
      b.mesh.children[0].material.emissiveIntensity = 3;
    } else {
      b.mesh.children[0].material.emissiveIntensity = 0.5 + b.phase * 0.5;
    }

    // Attack
    this.attackTimer -= timeScale;
    const attackRate = Math.max(20, 60 - b.phase * 15);
    if (this.attackTimer <= 0) {
      this.attackTimer = attackRate;
      const attacks = b.data.attacks;
      const attack = attacks[this.attackIndex % attacks.length];
      this.attackIndex++;
      const newBullets = this.generateBullets(b.mesh.position.clone(), attack, b.data.color);
      newBullets.forEach(bl => onShoot(bl.pos, bl.dir, bl.color, bl.damage));
    }

    // Check hits from player
    for (let i = playerBullets.length - 1; i >= 0; i--) {
      const pb = playerBullets[i];
      if (pb.isEnemy) continue;
      if (pb.mesh.position.distanceTo(b.mesh.position) < b.data.size * 1.4) {
        b.hp -= pb.damage;
        b.hitFlash = 5;
        this.particles.emitSparks(pb.mesh.position.clone(), b.data.color, 4);
        this.scene.remove(pb.mesh);
        playerBullets.splice(i, 1);

        if (b.hp <= 0) {
          this.particles.emitExplosion(b.mesh.position.clone(), b.data.color, 3);
          this.particles.emitShockwave(b.mesh.position.clone(), b.data.color);
          this.audio.explode(true);
          this.scene.remove(b.mesh);
          this.active = false;
          b.dead = true;
          if (this.onDefeated) this.onDefeated();
          return;
        }
      }
    }

    // Boss trail
    if (Math.random() < 0.3) {
      this.particles.emitTrail(b.mesh.position.clone(), b.data.color, 0.15);
    }
  }

  getHpPercent() {
    if (!this.boss) return 0;
    return Math.max(0, this.boss.hp / this.boss.maxHp);
  }

  clear() {
    if (this.boss && !this.boss.dead) this.scene.remove(this.boss.mesh);
    this.boss = null;
    this.active = false;
  }
}

// ============================================================
// ASTEROID SYSTEM
// ============================================================
class AsteroidSystem {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.asteroids = [];
  }

  spawn(count = 10) {
    for (let i = 0; i < count; i++) {
      const size = 0.4 + Math.random() * 1.2;
      const geo = new THREE.DodecahedronGeometry(size, Math.random() > 0.5 ? 1 : 0);
      const mat = new THREE.MeshPhongMaterial({
        color: new THREE.Color().setHSL(0.07, 0.3, 0.2 + Math.random() * 0.2),
        emissive: 0x111111,
        shininess: 20,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 10,
        -30 - Math.random() * 40
      );
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      this.scene.add(mesh);
      this.asteroids.push({
        mesh, size,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.02,
          (Math.random() - 0.5) * 0.01,
          0.04 + Math.random() * 0.06
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.02,
          (Math.random() - 0.5) * 0.02,
          (Math.random() - 0.5) * 0.02
        ),
        dead: false,
      });
    }
  }

  update(bullets, timeScale, onHit) {
    for (let i = this.asteroids.length - 1; i >= 0; i--) {
      const a = this.asteroids[i];
      if (a.dead) { this.scene.remove(a.mesh); this.asteroids.splice(i, 1); continue; }

      a.mesh.position.addScaledVector(a.vel, timeScale);
      a.mesh.rotation.x += a.rotVel.x * timeScale;
      a.mesh.rotation.y += a.rotVel.y * timeScale;
      a.mesh.rotation.z += a.rotVel.z * timeScale;

      if (a.mesh.position.z > 15) {
        a.mesh.position.z = -40 - Math.random() * 20;
        a.mesh.position.x = (Math.random() - 0.5) * 20;
        a.mesh.position.y = (Math.random() - 0.5) * 10;
      }

      // Bullet collision
      for (let bi = bullets.length - 1; bi >= 0; bi--) {
        const b = bullets[bi];
        if (b.mesh.position.distanceTo(a.mesh.position) < a.size * 1.1) {
          this.particles.emitSparks(b.mesh.position.clone(), 0x886644, 6);
          this.scene.remove(b.mesh);
          bullets.splice(bi, 1);
          if (a.size > 0.8) {
            // Split
            a.size *= 0.6;
            a.mesh.scale.setScalar(0.6);
            a.vel.x += (Math.random() - 0.5) * 0.05;
            a.vel.y += (Math.random() - 0.5) * 0.05;
          } else {
            this.particles.emitExplosion(a.mesh.position.clone(), 0x886644, 0.5);
            a.dead = true;
          }
          if (onHit) onHit(a.mesh.position.clone());
          break;
        }
      }
    }
  }

  checkPlayerCollision(playerPos) {
    for (const a of this.asteroids) {
      if (a.dead) continue;
      if (a.mesh.position.distanceTo(playerPos) < a.size + 0.5) {
        return true;
      }
    }
    return false;
  }

  clear() {
    this.asteroids.forEach(a => this.scene.remove(a.mesh));
    this.asteroids = [];
  }
}

// ============================================================
// POWERUP MANAGER
// ============================================================
class PowerupManager {
  constructor(scene) {
    this.scene = scene;
    this.powerups = [];
  }

  spawn(position, typeKey) {
    const type = POWERUP_TYPES[typeKey];
    const geo = new THREE.OctahedronGeometry(0.3, 0);
    const mat = new THREE.MeshBasicMaterial({ color: type.color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(position);

    const light = new THREE.PointLight(type.color, 2, 3);
    mesh.add(light);

    // Outer ring
    const ringGeo = new THREE.TorusGeometry(0.5, 0.04, 6, 16);
    const ringMat = new THREE.MeshBasicMaterial({ color: type.color, transparent: true, opacity: 0.6 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    mesh.add(ring);

    this.scene.add(mesh);
    this.powerups.push({ mesh, typeKey, type, life: 400, ring });
  }

  update(playerPos, timeScale, onCollect) {
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.life -= timeScale;
      p.mesh.position.z += 0.05 * timeScale;
      p.mesh.rotation.y += 0.04 * timeScale;
      p.ring.rotation.x += 0.06 * timeScale;
      p.ring.rotation.z += 0.03 * timeScale;

      // Pulse
      const pulse = 0.9 + Math.sin(p.life * 0.1) * 0.1;
      p.mesh.scale.setScalar(pulse);

      if (p.mesh.position.distanceTo(playerPos) < 1.2) {
        onCollect(p.typeKey);
        this.scene.remove(p.mesh);
        this.powerups.splice(i, 1);
        continue;
      }

      if (p.life <= 0 || p.mesh.position.z > 12) {
        this.scene.remove(p.mesh);
        this.powerups.splice(i, 1);
      }
    }
  }

  clear() {
    this.powerups.forEach(p => this.scene.remove(p.mesh));
    this.powerups = [];
  }
}

// ============================================================
// MAIN GAME COMPONENT
// ============================================================
export default function App() {
  const mountRef = useRef(null);
  const gameRef = useRef(null);
  const audioRef = useRef(null);

  const [gameState, setGameState] = useState("menu"); // menu, playing, paused, levelup, gameover, win
  const [score, setScore] = useState(0);
  const [hp, setHp] = useState(PLAYER_MAX_HP);
  const [shield, setShield] = useState(PLAYER_MAX_SHIELD);
  const [level, setLevel] = useState(1);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [bossHp, setBossHp] = useState(0);
  const [bossName, setBossName] = useState("");
  const [bossActive, setBossActive] = useState(false);
  const [activeWeapon, setActiveWeapon] = useState("LASER");
  const [activePowerups, setActivePowerups] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [newAchievement, setNewAchievement] = useState(null);
  const [kills, setKills] = useState(0);
  const [levelName, setLevelName] = useState("Outer Rim");
  const [screenShake, setScreenShake] = useState(0);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [upgradeOptions, setUpgradeOptions] = useState([]);
  const [playerUpgrades, setPlayerUpgrades] = useState({
    damageUp: 0, shieldUp: 0, speedUp: 0, fireRateUp: 0,
  });
  const [stats, setStats] = useState({
    totalKills: 0, bossKills: 0, score: 0, level: 1,
    maxCombo: 0, powerupsCollected: 0, lastLevelNoDamage: false,
  });

  // Init audio on first interaction
  const initAudio = useCallback(() => {
    if (!audioRef.current) audioRef.current = new AudioEngine();
    audioRef.current.resume();
  }, []);

  // ============================================================
  // GAME LOOP
  // ============================================================
  useEffect(() => {
    if (gameState !== "playing") return;
    const mount = mountRef.current;
    if (!mount) return;

    initAudio();
    const audio = audioRef.current;

    const W = mount.clientWidth, H = mount.clientHeight;

    // Scene setup
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000008, 0.012);

    const camera = new THREE.PerspectiveCamera(70, W / H, 0.1, 500);
    camera.position.set(0, 3, 12);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    mount.appendChild(renderer.domElement);

    // ---- ENVIRONMENT ----
    const cfg = LEVEL_CONFIGS[level - 1] || LEVEL_CONFIGS[0];
    scene.background = new THREE.Color(cfg.nebula);

    // Stars
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(MAX_STARS * 3);
    const starColors = new Float32Array(MAX_STARS * 3);
    for (let i = 0; i < MAX_STARS; i++) {
      starPos[i * 3]     = (Math.random() - 0.5) * 300;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 300;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 300;
      const hue = Math.random();
      const col = new THREE.Color().setHSL(hue, 0.6, 0.7 + Math.random() * 0.3);
      starColors[i * 3]     = col.r;
      starColors[i * 3 + 1] = col.g;
      starColors[i * 3 + 2] = col.b;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({ size: 0.3, vertexColors: true, transparent: true, opacity: 0.9 });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Nebula particles
    const nebulaGeo = new THREE.BufferGeometry();
    const nebulaPos = new Float32Array(800 * 3);
    const nebulaCol = new Float32Array(800 * 3);
    for (let i = 0; i < 800; i++) {
      nebulaPos[i * 3]     = (Math.random() - 0.5) * 60;
      nebulaPos[i * 3 + 1] = (Math.random() - 0.5) * 40;
      nebulaPos[i * 3 + 2] = -20 - Math.random() * 60;
      const c = new THREE.Color(cfg.nebula).offsetHSL(Math.random() * 0.2 - 0.1, 0.5, 0.3);
      nebulaCol[i * 3]     = c.r;
      nebulaCol[i * 3 + 1] = c.g;
      nebulaCol[i * 3 + 2] = c.b;
    }
    nebulaGeo.setAttribute("position", new THREE.BufferAttribute(nebulaPos, 3));
    nebulaGeo.setAttribute("color", new THREE.BufferAttribute(nebulaCol, 3));
    const nebulaMat = new THREE.PointsMaterial({ size: 1.5, vertexColors: true, transparent: true, opacity: 0.15 });
    const nebula = new THREE.Points(nebulaGeo, nebulaMat);
    scene.add(nebula);

    // Distant planet
    const planetGeo = new THREE.SphereGeometry(8, 32, 32);
    const planetMat = new THREE.MeshPhongMaterial({
      color: new THREE.Color(cfg.nebula).offsetHSL(0.1, 0.5, 0.3),
      emissive: new THREE.Color(cfg.nebula),
      emissiveIntensity: 0.5,
    });
    const planet = new THREE.Mesh(planetGeo, planetMat);
    planet.position.set(20, -5, -80);
    scene.add(planet);

    // Planet rings
    const pRingGeo = new THREE.TorusGeometry(12, 1.5, 4, 64);
    const pRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cfg.nebula).offsetHSL(0.05, 0.8, 0.5),
      transparent: true, opacity: 0.4, side: THREE.DoubleSide,
    });
    const pRing = new THREE.Mesh(pRingGeo, pRingMat);
    pRing.rotation.x = Math.PI * 0.3;
    planet.add(pRing);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x111122, 0.8);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0x4466ff, 1.5);
    sunLight.position.set(10, 20, -30);
    scene.add(sunLight);

    const rimLight = new THREE.PointLight(0xff2244, 2, 60);
    rimLight.position.set(-15, -8, 5);
    scene.add(rimLight);

    const frontLight = new THREE.PointLight(0x00aaff, 1.5, 40);
    frontLight.position.set(0, 8, 10);
    scene.add(frontLight);

    // ---- PLAYER SHIP ----
    const playerGroup = new THREE.Group();

    // Main hull
    const hullGeo = new THREE.ConeGeometry(0.45, 2.2, 10);
    const hullMat = new THREE.MeshPhongMaterial({ color: 0x1188ff, emissive: 0x003366, shininess: 150 });
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.rotation.x = Math.PI / 2;
    playerGroup.add(hull);

    // Wings
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0); wingShape.lineTo(1.2, -0.3);
    wingShape.lineTo(1.0, 0.6); wingShape.lineTo(0, 0.3); wingShape.closePath();
    const wingGeo = new THREE.ShapeGeometry(wingShape);
    const wingMat = new THREE.MeshPhongMaterial({ color: 0x0055cc, emissive: 0x001133, side: THREE.DoubleSide });
    const wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.position.set(0, 0.1, 0.5); wingL.rotation.y = -Math.PI / 2;
    const wingR = wingL.clone(); wingR.scale.x = -1;
    playerGroup.add(wingL, wingR);

    // Engine
    const engGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.5, 8);
    const engMat = new THREE.MeshPhongMaterial({ color: 0x222244 });
    const eng = new THREE.Mesh(engGeo, engMat);
    eng.rotation.x = Math.PI / 2; eng.position.z = 1.1;
    playerGroup.add(eng);

    // Engine glow
    const glowGeo = new THREE.SphereGeometry(0.22, 8, 8);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x00aaff });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.z = 1.35;
    playerGroup.add(glow);

    // Engine trail inner
    const trailInGeo = new THREE.ConeGeometry(0.15, 1.2, 8);
    const trailInMat = new THREE.MeshBasicMaterial({ color: 0x0055ff, transparent: true, opacity: 0.7 });
    const trailIn = new THREE.Mesh(trailInGeo, trailInMat);
    trailIn.rotation.x = -Math.PI / 2; trailIn.position.z = 2.1;
    playerGroup.add(trailIn);

    // Engine trail outer
    const trailOutGeo = new THREE.ConeGeometry(0.08, 2.0, 8);
    const trailOutMat = new THREE.MeshBasicMaterial({ color: 0x00ccff, transparent: true, opacity: 0.4 });
    const trailOut = new THREE.Mesh(trailOutGeo, trailOutMat);
    trailOut.rotation.x = -Math.PI / 2; trailOut.position.z = 2.8;
    playerGroup.add(trailOut);

    // Cockpit
    const cockpitGeo = new THREE.SphereGeometry(0.28, 8, 8);
    const cockpitMat = new THREE.MeshPhongMaterial({ color: 0x88ccff, emissive: 0x224488, transparent: true, opacity: 0.8, shininess: 200 });
    const cockpit = new THREE.Mesh(cockpitGeo, cockpitMat);
    cockpit.position.z = -0.5;
    playerGroup.add(cockpit);

    // Player light
    const playerLight = new THREE.PointLight(0x0088ff, 2, 6);
    playerGroup.add(playerLight);

    // Shield bubble
    const shieldGeo = new THREE.SphereGeometry(1.2, 16, 16);
    const shieldMat = new THREE.MeshBasicMaterial({ color: 0x4488ff, transparent: true, opacity: 0, wireframe: false, side: THREE.FrontSide });
    const shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
    playerGroup.add(shieldBubble);

    playerGroup.position.set(0, 0, 7);
    scene.add(playerGroup);

    // ---- SYSTEMS ----
    const particleSystem = new ParticleSystem(scene);
    const enemyManager = new EnemyManager(scene, particleSystem, audio);
    const bossSystem = new BossSystem(scene, particleSystem, audio);
    const asteroidSystem = new AsteroidSystem(scene, particleSystem);
    const powerupManager = new PowerupManager(scene);

    enemyManager.setLevel(level);
    asteroidSystem.spawn(cfg.asteroids);

    // ---- GAME STATE ----
    const state = {
      playerPos: new THREE.Vector3(0, 0, 7),
      targetPos: new THREE.Vector2(0, 0),
      hp: PLAYER_MAX_HP,
      shield: PLAYER_MAX_SHIELD,
      shieldRegen: 0,
      score: 0,
      combo: 0,
      comboTimer: 0,
      maxCombo: 0,
      kills: 0,
      totalKills: 0,
      bossKills: 0,
      powerupsCollected: 0,
      level,
      alive: true,
      invincible: 0,
      bullets: [],
      shootCooldown: 0,
      weaponKey: "LASER",
      weapon: WEAPON_TYPES.LASER,
      activePowerups: {},
      bossSpawned: false,
      bossDefeated: false,
      levelKills: 0,
      levelKillsNeeded: 20 + level * 8,
      levelTimer: 0,
      noDamageThisLevel: true,
      screenShake: 0,
      cameraBaseZ: 12,
      cameraTilt: 0,
      upgrades: { damageUp: 0, shieldUp: 0, speedUp: 0, fireRateUp: 0 },
      frameCount: 0,
      warpEffect: 0,
      achievements: new Set(),
      timeScale: 1,
      bossPhase: 0,
    };

    gameRef.current = { state, scene, renderer, camera, particleSystem, enemyManager, bossSystem, asteroidSystem, powerupManager };

    // Input
    const mouse = { x: 0, y: 0, clicking: false };
    const keys = {};

    const onMouseMove = (e) => {
      const rect = mount.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };
    const onTouchMove = (e) => {
      const t = e.touches[0];
      const rect = mount.getBoundingClientRect();
      mouse.x = ((t.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((t.clientY - rect.top) / rect.height) * 2 + 1;
      e.preventDefault();
    };
    const onKeyDown = (e) => {
      keys[e.key] = true;
      if (e.key === "1") switchWeapon("LASER");
      if (e.key === "2") switchWeapon("PLASMA");
      if (e.key === "3") switchWeapon("SPREAD");
      if (e.key === "4") switchWeapon("MISSILE");
      if (e.key === "5") switchWeapon("BEAM");
      if (e.key === "6") switchWeapon("TWIN");
      if (e.key === " ") useBomb();
    };
    const onKeyUp = (e) => { keys[e.key] = false; };

    mount.addEventListener("mousemove", onMouseMove);
    mount.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    function switchWeapon(key) {
      if (!WEAPON_TYPES[key]) return;
      state.weaponKey = key;
      state.weapon = WEAPON_TYPES[key];
      state.shootCooldown = 0;
      setActiveWeapon(key);
    }

    function useBomb() {
      if (state.activePowerups.BOMB) {
        delete state.activePowerups.BOMB;
        // Clear all enemies
        const pos = state.playerPos.clone();
        enemyManager.enemies.forEach(e => {
          particleSystem.emitExplosion(e.mesh.position.clone(), e.type.color, e.type.size);
          scene.remove(e.mesh);
          e.dead = true;
          state.score += e.type.score;
          state.kills++;
          state.totalKills++;
          state.levelKills++;
        });
        enemyManager.enemies = [];
        particleSystem.emitShockwave(pos, 0xff6600);
        audio.explode(true);
        updateHUD();
      }
    }

    // ---- BULLET SYSTEM ----
    function createBullet(pos, dir, isEnemy = false, color = 0x00ffff, damage = 12, size = 1) {
      const len = 0.5 * size;
      const rad = 0.06 * size;
      const geo = new THREE.CapsuleGeometry(rad, len, 4, 4);
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      const light = new THREE.PointLight(color, isEnemy ? 1.5 : 2.5, isEnemy ? 3 : 4);
      mesh.add(light);
      scene.add(mesh);
      return { mesh, dir: dir.clone().normalize(), isEnemy, damage, color, life: isEnemy ? 120 : 80, isTracking: false };
    }

    function shootPlayer() {
      const weapon = state.weapon;
      const rateBonus = state.upgrades.fireRateUp * 2;
      const actualRate = Math.max(3, weapon.rate - rateBonus - (state.activePowerups.WEAPON_UP ? 4 : 0));
      state.shootCooldown--;
      if (state.shootCooldown > 0) return;
      state.shootCooldown = actualRate;

      const damageBonus = 1 + state.upgrades.damageUp * 0.15 + (state.activePowerups.LASER_UP ? 0.5 : 0);
      const basePos = state.playerPos.clone().add(new THREE.Vector3(0, 0, -0.8));

      if (state.activePowerups.TRIPLE_SHOT) {
        for (let t = -1; t <= 1; t++) {
          const dir = new THREE.Vector3(t * 0.08, 0, -1).normalize();
          const b = createBullet(basePos.clone(), dir, false, weapon.color, weapon.damage * damageBonus, 1.2);
          state.bullets.push(b);
        }
        if (state.frameCount % 2 === 0) audio.shoot();
        return;
      }

      if (weapon.count === 1) {
        if (state.activePowerups.MISSILE) {
          // Homing missile
          const b = createBullet(basePos.clone(), new THREE.Vector3(0, 0, -1), false, 0xff6600, 35, 1.5);
          b.isTracking = true;
          state.bullets.push(b);
          audio.shootMissile();
        } else {
          const b = createBullet(basePos.clone(), new THREE.Vector3(0, 0, -1), false, weapon.color, weapon.damage * damageBonus);
          state.bullets.push(b);
          if (state.frameCount % 2 === 0) {
            if (state.weaponKey === "PLASMA") audio.shootPlasma();
            else audio.shoot();
          }
        }
      } else {
        for (let c = 0; c < weapon.count; c++) {
          const offsetX = weapon.count === 1 ? 0 : (c - (weapon.count - 1) / 2) * 0.5;
          const spreadX = (Math.random() - 0.5) * weapon.spread;
          const spreadY = (Math.random() - 0.5) * weapon.spread * 0.5;
          const dir = new THREE.Vector3(offsetX * 0.1 + spreadX, spreadY, -1).normalize();
          const bpos = basePos.clone().add(new THREE.Vector3(offsetX * 0.4, 0, 0));
          const b = createBullet(bpos, dir, false, weapon.color, weapon.damage * damageBonus);
          state.bullets.push(b);
        }
        if (state.frameCount % 2 === 0) audio.shoot();
      }
    }

    // ---- POWERUP EFFECTS ----
    function applyPowerup(typeKey) {
      const type = POWERUP_TYPES[typeKey];
      audio.powerup();
      state.powerupsCollected++;

      if (typeKey === "HEALTH") {
        state.hp = Math.min(PLAYER_MAX_HP, state.hp + 40);
      } else if (typeKey === "SHIELD") {
        state.shield = Math.min(PLAYER_MAX_SHIELD + state.upgrades.shieldUp * 20, state.shield + 50);
      } else if (typeKey === "BOMB") {
        state.activePowerups.BOMB = true;
      } else if (typeKey === "TIME_SLOW") {
        state.activePowerups.TIME_SLOW = type.duration;
      } else {
        state.activePowerups[typeKey] = type.duration;
      }
      updateActivePowerupsUI();
    }

    function updateActivePowerupsUI() {
      const arr = Object.entries(state.activePowerups)
        .filter(([k, v]) => v !== true)
        .map(([k, v]) => ({ key: k, name: POWERUP_TYPES[k]?.name || k, remaining: v, max: POWERUP_TYPES[k]?.duration || 1 }));
      setActivePowerups(arr);
    }

    // ---- HUD UPDATES ----
    let hudThrottle = 0;
    function updateHUD() {
      hudThrottle++;
      if (hudThrottle % 3 !== 0) return;
      setScore(state.score);
      setHp(state.hp);
      setShield(state.shield);
      setCombo(state.combo);
      if (state.combo > state.maxCombo) {
        state.maxCombo = state.combo;
        setMaxCombo(state.combo);
      }
      setKills(state.kills);
      if (bossSystem.active && bossSystem.boss) {
        setBossHp(bossSystem.getHpPercent());
        setBossName(bossSystem.boss.data.name);
        setBossActive(true);
      } else {
        setBossActive(false);
      }
    }

    // ---- ACHIEVEMENT CHECKER ----
    function checkAchievements() {
      const s = {
        totalKills: state.totalKills,
        bossKills: state.bossKills,
        score: state.score,
        level: state.level,
        maxCombo: state.maxCombo,
        powerupsCollected: state.powerupsCollected,
        lastLevelNoDamage: state.noDamageThisLevel,
      };

      ACHIEVEMENTS.forEach(ach => {
        if (!state.achievements.has(ach.id) && ach.condition(s)) {
          state.achievements.add(ach.id);
          setAchievements(prev => [...prev, ach.id]);
          setNewAchievement(ach);
          setTimeout(() => setNewAchievement(null), 3000);
        }
      });
    }

    // ---- LEVEL PROGRESSION ----
    function advanceLevel() {
      if (state.level >= LEVELS) {
        state.alive = false;
        setTimeout(() => setGameState("win"), 500);
        return;
      }

      // Generate upgrade options
      const allUpgrades = [
        { key: "damageUp",   label: "⚡ Damage +15%",      desc: "All weapons deal more damage" },
        { key: "shieldUp",   label: "🛡 Shield Capacity +20", desc: "Increase max shield" },
        { key: "speedUp",    label: "🚀 Engine Boost",       desc: "Increase ship speed" },
        { key: "fireRateUp", label: "🔥 Fire Rate +20%",     desc: "Shoot faster" },
        { key: "healFull",   label: "❤ Full Repair",         desc: "Restore all health" },
        { key: "shieldFull", label: "💙 Full Shield",        desc: "Restore all shields" },
      ];
      const shuffled = [...allUpgrades].sort(() => Math.random() - 0.5).slice(0, 3);
      setUpgradeOptions(shuffled);
      setShowUpgrade(true);
    }

    function applyUpgrade(upgradeKey) {
      if (upgradeKey === "healFull") state.hp = PLAYER_MAX_HP;
      else if (upgradeKey === "shieldFull") state.shield = PLAYER_MAX_SHIELD + state.upgrades.shieldUp * 20;
      else state.upgrades[upgradeKey] = (state.upgrades[upgradeKey] || 0) + 1;

      state.level++;
      const newCfg = LEVEL_CONFIGS[Math.min(state.level - 1, LEVEL_CONFIGS.length - 1)];
      enemyManager.setLevel(state.level);
      scene.background = new THREE.Color(newCfg.nebula);
      asteroidSystem.clear();
      asteroidSystem.spawn(newCfg.asteroids);
      setLevel(state.level);
      setLevelName(newCfg.name);
      state.levelKills = 0;
      state.levelKillsNeeded = 20 + state.level * 8;
      state.noDamageThisLevel = true;
      state.bossSpawned = false;
      state.bossDefeated = false;
      setShowUpgrade(false);
      audio.levelUp();
      setPlayerUpgrades({ ...state.upgrades });
    }

    // Expose applyUpgrade globally
    window.__novaApplyUpgrade = applyUpgrade;

    // ---- MAIN ANIMATE ----
    let animId;

    const animate = () => {
      if (!state.alive) return;
      animId = requestAnimationFrame(animate);
      state.frameCount++;

      // Time scale (powerup)
      state.timeScale = state.activePowerups.TIME_SLOW ? 0.35 : 1;
      const ts = state.timeScale;

      // ---- PLAYER MOVEMENT ----
      const speedMult = 1 + state.upgrades.speedUp * 0.12 + (state.activePowerups.SPEED ? 0.5 : 0);
      const spd = PLAYER_SPEED * speedMult;

      // WASD / Arrow keys
      if (keys["ArrowLeft"] || keys["a"] || keys["A"]) mouse.x -= spd * 0.03;
      if (keys["ArrowRight"] || keys["d"] || keys["D"]) mouse.x += spd * 0.03;
      if (keys["ArrowUp"] || keys["w"] || keys["W"]) mouse.y += spd * 0.03;
      if (keys["ArrowDown"] || keys["s"] || keys["S"]) mouse.y -= spd * 0.03;
      mouse.x = Math.max(-1, Math.min(1, mouse.x));
      mouse.y = Math.max(-0.85, Math.min(0.85, mouse.y));

      state.targetPos.x += (mouse.x * 6 - state.targetPos.x) * spd * 1.5;
      state.targetPos.y += (mouse.y * 3.5 - state.targetPos.y) * spd * 1.5;

      playerGroup.position.x = state.targetPos.x;
      playerGroup.position.y = state.targetPos.y;
      playerGroup.rotation.z = -state.targetPos.x * 0.12;
      playerGroup.rotation.x = state.targetPos.y * 0.06;
      state.playerPos.copy(playerGroup.position);

      // Engine trail
      if (state.frameCount % 3 === 0) {
        particleSystem.emitTrail(
          state.playerPos.clone().add(new THREE.Vector3(0, 0, 2)),
          state.activePowerups.SPEED ? 0x00ffaa : 0x0044ff,
          0.06
        );
      }

      // Invincibility
      if (state.invincible > 0) {
        state.invincible -= ts;
        playerGroup.visible = Math.floor(state.invincible / 4) % 2 === 0;
      } else {
        playerGroup.visible = true;
      }

      // Shield recharge
      if (state.invincible <= 0) {
        state.shieldRegen += ts;
        if (state.shieldRegen > 120) {
          const maxShield = PLAYER_MAX_SHIELD + state.upgrades.shieldUp * 20;
          if (state.shield < maxShield) state.shield = Math.min(maxShield, state.shield + 0.3 * ts);
        }
      }

      // Shield bubble visual
      const shieldAlpha = (state.shield / (PLAYER_MAX_SHIELD + state.upgrades.shieldUp * 20)) * 0.25;
      shieldBubble.material.opacity = shieldAlpha;
      if (state.invincible > 60) {
        shieldBubble.material.opacity = 0.5 + Math.sin(state.frameCount * 0.3) * 0.3;
        shieldBubble.material.color.setHex(0xff4466);
      } else {
        shieldBubble.material.color.setHex(0x4488ff);
      }

      // ---- SHOOT ----
      shootPlayer();

      // ---- BULLETS ----
      for (let i = state.bullets.length - 1; i >= 0; i--) {
        const b = state.bullets[i];
        const speed = b.isEnemy ? BULLET_SPEED_ENEMY * ts : BULLET_SPEED_PLAYER * ts;

        // Homing
        if (b.isTracking && enemyManager.enemies.length > 0) {
          const nearest = enemyManager.enemies.reduce((a, c) =>
            c.mesh.position.distanceTo(b.mesh.position) < a.mesh.position.distanceTo(b.mesh.position) ? c : a
          );
          const toTarget = nearest.mesh.position.clone().sub(b.mesh.position).normalize();
          b.dir.lerp(toTarget, 0.05);
          b.dir.normalize();
        }

        b.mesh.position.addScaledVector(b.dir, speed);
        b.life -= ts;

        // Trail
        if (state.frameCount % 4 === 0 && !b.isEnemy) {
          particleSystem.emitTrail(b.mesh.position.clone(), b.color, 0.03);
        }

        if (b.life <= 0 || b.mesh.position.z < -35 || b.mesh.position.z > 15 ||
            Math.abs(b.mesh.position.x) > 20 || Math.abs(b.mesh.position.y) > 15) {
          scene.remove(b.mesh);
          state.bullets.splice(i, 1);
          continue;
        }

        // Enemy bullets hit player
        if (b.isEnemy && state.invincible <= 0) {
          if (b.mesh.position.distanceTo(state.playerPos) < 0.9) {
            scene.remove(b.mesh);
            state.bullets.splice(i, 1);
            takeDamage(b.damage || 15);
            continue;
          }
        }
      }

      // ---- ENEMIES ----
      enemyManager.update(
        state.playerPos, state.bullets, ts,
        (enemy) => {
          // On enemy killed
          state.combo++;
          state.comboTimer = 80;
          const mult = 1 + Math.floor(state.combo / 5) * 0.5;
          const pts = Math.floor(enemy.type.score * mult * (1 + (state.level - 1) * 0.1));
          state.score += pts;
          state.kills++;
          state.totalKills++;
          state.levelKills++;

          // Score popup
          particleSystem.emitSparks(enemy.mesh.position.clone(), 0xffcc00, 3);

          // Drop powerup
          if (Math.random() < enemy.type.dropChance) {
            const keys2 = Object.keys(POWERUP_TYPES);
            const randKey = keys2[Math.floor(Math.random() * keys2.length)];
            powerupManager.spawn(enemy.mesh.position.clone(), randKey);
          }

          checkAchievements();

          // Boss spawn check
          if (!state.bossSpawned) {
            const bossData = cfg.bossIndex !== null && cfg.bossIndex !== undefined ? BOSS_TYPES[cfg.bossIndex] : null;
            if (bossData && state.levelKills >= state.levelKillsNeeded) {
              state.bossSpawned = true;
              enemyManager.spawnTimer = 9999; // pause spawning
              enemyManager.clear();
              bossSystem.spawn(cfg.bossIndex, () => {
                // Boss defeated
                state.bossKills++;
                state.score += bossData.score;
                state.bossDefeated = true;
                checkAchievements();
                setBossActive(false);
                setTimeout(() => advanceLevel(), 2000);
              });
            } else if (!bossData && state.levelKills >= state.levelKillsNeeded) {
              advanceLevel();
            }
          }
        },
        (pos, dir, color) => {
          // Enemy shoot
          state.bullets.push(createBullet(pos, dir, true, color, 15 + (state.level - 1) * 2));
        }
      );

      // ---- BOSS ----
      bossSystem.update(
        state.playerPos, state.bullets, ts,
        (pos, dir, color, damage) => {
          state.bullets.push(createBullet(pos, dir, true, color, damage || 20, 1.2));
        }
      );

      // ---- ASTEROIDS ----
      asteroidSystem.update(state.bullets, ts, (pos) => {
        state.score += 50;
      });

      // Asteroid player collision
      if (state.invincible <= 0 && asteroidSystem.checkPlayerCollision(state.playerPos)) {
        takeDamage(20);
      }

      // ---- POWERUPS ----
      powerupManager.update(state.playerPos, ts, (typeKey) => {
        applyPowerup(typeKey);
      });

      // Tick powerup timers
      Object.keys(state.activePowerups).forEach(k => {
        if (typeof state.activePowerups[k] === "number") {
          state.activePowerups[k] -= ts;
          if (state.activePowerups[k] <= 0) delete state.activePowerups[k];
        }
      });

      // ---- COMBO DECAY ----
      if (state.comboTimer > 0) {
        state.comboTimer -= ts;
      } else if (state.combo > 0) {
        state.combo = 0;
      }

      // ---- PARTICLE SYSTEM ----
      particleSystem.update(ts);

      // ---- ENVIRONMENT ----
      stars.rotation.z += 0.0002 * ts;
      nebula.rotation.z += 0.0001 * ts;
      planet.rotation.y += 0.001 * ts;

      // Engine glow pulse
      glow.material.color.setHex(state.activePowerups.SPEED ? 0x00ffaa : 0x00aaff);
      const pulse = 0.8 + Math.sin(state.frameCount * 0.15) * 0.2;
      glow.scale.setScalar(pulse);
      trailIn.scale.y = 0.8 + Math.sin(state.frameCount * 0.2) * 0.3;
      trailOut.scale.y = 0.6 + Math.sin(state.frameCount * 0.1) * 0.4;

      // ---- SCREEN SHAKE ----
      if (state.screenShake > 0) {
        state.screenShake -= ts;
        camera.position.x = Math.sin(state.frameCount * 0.8) * state.screenShake * 0.1;
        camera.position.y = 3 + Math.cos(state.frameCount * 0.7) * state.screenShake * 0.1;
      } else {
        camera.position.x += (0 - camera.position.x) * 0.1;
        camera.position.y += (3 - camera.position.y) * 0.1;
      }

      // Camera tilt
      const camTilt = -state.targetPos.x * 0.03;
      camera.rotation.z += (camTilt - camera.rotation.z) * 0.05;

      // ---- HUD UPDATE ----
      updateHUD();

      renderer.render(scene, camera);
    };

    function takeDamage(amount) {
      state.noDamageThisLevel = false;
      state.shieldRegen = 0;
      if (state.shield > 0) {
        state.shield -= amount * 0.6;
        amount = Math.max(0, amount - state.shield * 0.4);
        state.shield = Math.max(0, state.shield);
      }
      state.hp -= amount;
      state.invincible = 60;
      state.screenShake = 8;
      state.combo = 0;
      audio.hit();

      // Red flash
      particleSystem.emitShockwave(state.playerPos.clone(), 0xff2244);
      setScreenShake(8);
      setTimeout(() => setScreenShake(0), 300);

      if (state.hp <= 0) {
        state.hp = 0;
        state.alive = false;
        particleSystem.emitExplosion(state.playerPos.clone(), 0x0088ff, 2);
        particleSystem.emitShockwave(state.playerPos.clone(), 0x00aaff);
        audio.explode(true);
        setTimeout(() => setGameState("gameover"), 1500);
      }
    }

    animate();

    const handleResize = () => {
      const w = mount.clientWidth, h = mount.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(animId);
      mount.removeEventListener("mousemove", onMouseMove);
      mount.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", handleResize);
      delete window.__novaApplyUpgrade;
      renderer.dispose();
      particleSystem.clear();
      enemyManager.clear();
      bossSystem.clear();
      asteroidSystem.clear();
      powerupManager.clear();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, [gameState, level]);

  // ============================================================
  // UI COMPONENTS
  // ============================================================

  const C = {
    bg: "#000010",
    primary: "#00ccff",
    secondary: "#0044cc",
    accent: "#ff2244",
    gold: "#ffcc00",
    green: "#00ff88",
    purple: "#aa00ff",
    text: "#cce8ff",
    dim: "rgba(255,255,255,0.4)",
  };

  const barStyle = (pct, color, height = 8) => ({
    width: "100%", height, background: "rgba(0,0,0,0.6)",
    borderRadius: 4, overflow: "hidden", border: "1px solid rgba(255,255,255,0.1)",
  });

  const barFill = (pct, color) => ({
    width: `${Math.max(0, pct * 100)}%`, height: "100%",
    background: color, transition: "width 0.1s",
    boxShadow: `0 0 8px ${color}`,
  });

  // ---- MENU ----
  if (gameState === "menu") {
    return (
      <div style={{ width: "100vw", height: "100vh", background: "radial-gradient(ellipse at 30% 50%, #0a0035 0%, #000010 60%, #000000 100%)", overflow: "hidden", position: "relative", fontFamily: "'Orbitron', 'Courier New', monospace" }}>
        {/* Animated stars */}
        {[...Array(80)].map((_, i) => (
          <div key={i} style={{
            position: "absolute",
            left: Math.random() * 100 + "%", top: Math.random() * 100 + "%",
            width: Math.random() * 3 + 0.5, height: Math.random() * 3 + 0.5,
            borderRadius: "50%", background: `hsl(${Math.random() * 360},60%,80%)`,
            opacity: Math.random() * 0.7 + 0.1,
            animation: `twinkle ${2 + Math.random() * 4}s ease-in-out infinite`,
            animationDelay: Math.random() * 4 + "s",
          }} />
        ))}

        {/* Grid lines */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(rgba(0,100,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(0,100,255,0.04) 1px, transparent 1px)", backgroundSize: "40px 40px" }} />

        <div style={{ position: "relative", zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 0 }}>

          {/* Logo */}
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <div style={{ fontSize: 11, letterSpacing: 10, color: "#4488aa", marginBottom: 8, textTransform: "uppercase" }}>✦ Epic Space Combat ✦</div>
            <div style={{
              fontSize: "clamp(52px,10vw,110px)", fontWeight: 900, lineHeight: 0.9,
              background: "linear-gradient(135deg, #00ccff 0%, #0066ff 40%, #aa00ff 70%, #ff2244 100%)",
              WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              letterSpacing: 4, marginBottom: 4,
              filter: "drop-shadow(0 0 30px rgba(0,150,255,0.5))",
            }}>NOVA</div>
            <div style={{
              fontSize: "clamp(40px,8vw,88px)", fontWeight: 900, lineHeight: 0.9,
              background: "linear-gradient(135deg, #ff2244, #ff6600, #ffcc00)",
              WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              letterSpacing: 8,
              filter: "drop-shadow(0 0 20px rgba(255,50,50,0.5))",
            }}>STRIKE</div>
            <div style={{ fontSize: 13, color: "#446688", letterSpacing: 4, marginTop: 10 }}>GALACTIC WARFARE EDITION</div>
          </div>

          {/* Feature bullets */}
          <div style={{ display: "flex", gap: 32, marginBottom: 24, flexWrap: "wrap", justifyContent: "center" }}>
            {[
              ["🚀","6 سلاح"],
              ["👾","8 نوع عدو"],
              ["👹","3 Boss"],
              ["💎","10 مستوى"],
              ["⚡","نظام Combo"],
              ["🏆","13 إنجاز"],
            ].map(([icon, txt]) => (
              <div key={txt} style={{ color: "#446688", fontSize: 11, letterSpacing: 1, textAlign: "center" }}>
                <div style={{ fontSize: 20, marginBottom: 3 }}>{icon}</div>
                {txt}
              </div>
            ))}
          </div>

          {/* Controls */}
          <div style={{ display: "flex", gap: 24, marginBottom: 28, flexWrap: "wrap", justifyContent: "center", maxWidth: 520 }}>
            {[
              ["🖱 الماوس", "توجيه السفينة"],
              ["1-6", "تغيير السلاح"],
              ["SPACE", "Nova Bomb"],
              ["W A S D", "تحرك بديل"],
            ].map(([key, desc]) => (
              <div key={key} style={{ background: "rgba(0,60,100,0.3)", border: "1px solid rgba(0,120,200,0.3)", borderRadius: 6, padding: "8px 14px", textAlign: "center" }}>
                <div style={{ color: "#00ccff", fontSize: 11, fontWeight: 700, letterSpacing: 2 }}>{key}</div>
                <div style={{ color: "#446688", fontSize: 10, marginTop: 2 }}>{desc}</div>
              </div>
            ))}
          </div>

          {/* Start Button */}
          <button
            onClick={() => { initAudio(); setGameState("playing"); }}
            style={{
              padding: "18px 70px", fontSize: 20, fontWeight: 900, letterSpacing: 5,
              background: "linear-gradient(135deg, #0033aa, #0077ff)",
              border: "2px solid #00ccff", borderRadius: 4, color: "white",
              cursor: "pointer", fontFamily: "inherit",
              boxShadow: "0 0 40px rgba(0,120,255,0.5), 0 0 80px rgba(0,60,200,0.3)",
              transition: "all 0.2s", marginBottom: 12,
            }}
            onMouseEnter={e => { e.target.style.boxShadow = "0 0 60px rgba(0,180,255,0.8), 0 0 120px rgba(0,100,255,0.4)"; e.target.style.transform = "scale(1.05)"; }}
            onMouseLeave={e => { e.target.style.boxShadow = "0 0 40px rgba(0,120,255,0.5), 0 0 80px rgba(0,60,200,0.3)"; e.target.style.transform = "scale(1)"; }}
          >
            🚀 ابدأ المعركة
          </button>

          <div style={{ color: "#223344", fontSize: 10, letterSpacing: 3 }}>MOVE MOUSE TO PILOT • AUTO-FIRE ENABLED</div>
        </div>

        <style>{`
          @keyframes twinkle { 0%,100%{opacity:0.1} 50%{opacity:0.9} }
        `}</style>
      </div>
    );
  }

  // ---- GAME OVER ----
  if (gameState === "gameover") {
    return (
      <div style={{ width: "100vw", height: "100vh", background: "radial-gradient(ellipse at center, #1a0008 0%, #000 100%)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "'Orbitron','Courier New',monospace", gap: 14 }}>
        <div style={{ fontSize: 12, letterSpacing: 8, color: "#ff4466" }}>— SHIP DESTROYED —</div>
        <div style={{ fontSize: "clamp(48px,9vw,80px)", fontWeight: 900, color: "#ff1133", textShadow: "0 0 40px #ff0022, 0 0 80px #880011", letterSpacing: 4 }}>GAME OVER</div>
        <div style={{ color: "#666", fontSize: 11, letterSpacing: 4 }}>MISSION FAILED</div>
        <div style={{ fontSize: 14, color: "#aaa", letterSpacing: 3, marginTop: 8 }}>FINAL SCORE</div>
        <div style={{ fontSize: 56, fontWeight: 900, color: "#ffcc00", textShadow: "0 0 20px #ffaa00" }}>{score.toLocaleString()}</div>
        <div style={{ display: "flex", gap: 32, color: "#446655", fontSize: 11, letterSpacing: 2 }}>
          <span>Lvl {level}</span>
          <span>{kills} Kills</span>
          <span>Max Combo {maxCombo}x</span>
        </div>
        {achievements.length > 0 && (
          <div style={{ color: "#665500", fontSize: 10, letterSpacing: 2, maxWidth: 400, textAlign: "center" }}>
            إنجازات: {achievements.map(id => ACHIEVEMENTS.find(a => a.id === id)?.name).filter(Boolean).join(" • ")}
          </div>
        )}
        <div style={{ display: "flex", gap: 16, marginTop: 16 }}>
          <button
            onClick={() => { setScore(0); setKills(0); setLevel(1); setCombo(0); setMaxCombo(0); setAchievements([]); setActiveWeapon("LASER"); setBossActive(false); setGameState("playing"); }}
            style={{ padding: "14px 48px", background: "linear-gradient(135deg, #880011, #cc0022)", border: "2px solid #ff2244", borderRadius: 4, color: "white", fontSize: 15, fontWeight: 900, letterSpacing: 3, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 0 30px #ff0022" }}
          >العب مجدداً</button>
          <button
            onClick={() => setGameState("menu")}
            style={{ padding: "14px 48px", background: "rgba(0,0,0,0.5)", border: "2px solid #334455", borderRadius: 4, color: "#667788", fontSize: 14, fontWeight: 700, letterSpacing: 2, cursor: "pointer", fontFamily: "inherit" }}
          >القائمة</button>
        </div>
      </div>
    );
  }

  // ---- WIN ----
  if (gameState === "win") {
    return (
      <div style={{ width: "100vw", height: "100vh", background: "radial-gradient(ellipse at center, #001040 0%, #000010 100%)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "'Orbitron','Courier New',monospace", gap: 12 }}>
        <div style={{ fontSize: 12, letterSpacing: 8, color: "#00ccff" }}>✦ MISSION COMPLETE ✦</div>
        <div style={{ fontSize: "clamp(36px,6vw,64px)", fontWeight: 900, letterSpacing: 4, background: "linear-gradient(135deg,#ffcc00,#ff6600,#ff2244)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>GALAXY SAVED!</div>
        <div style={{ fontSize: 14, color: "#00ff88", letterSpacing: 3 }}>أنت أنقذت المجرة! 🌌</div>
        <div style={{ fontSize: 56, fontWeight: 900, color: "#ffcc00", textShadow: "0 0 30px #ffaa00", marginTop: 8 }}>{score.toLocaleString()}</div>
        <div style={{ display: "flex", gap: 32, color: "#446655", fontSize: 11, letterSpacing: 2 }}>
          <span>{kills} Kills</span><span>Max Combo {maxCombo}x</span><span>{achievements.length} Achievements</span>
        </div>
        <button
          onClick={() => { setScore(0); setKills(0); setLevel(1); setCombo(0); setMaxCombo(0); setAchievements([]); setBossActive(false); setGameState("menu"); }}
          style={{ marginTop: 20, padding: "14px 56px", background: "linear-gradient(135deg,#004488,#0088ff)", border: "2px solid #00ccff", borderRadius: 4, color: "white", fontSize: 16, fontWeight: 900, letterSpacing: 4, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 0 40px #0066ff" }}
        >العب مجدداً</button>
      </div>
    );
  }

  // ---- PLAYING HUD ----
  const hpPct = hp / PLAYER_MAX_HP;
  const shieldPct = shield / (PLAYER_MAX_SHIELD + playerUpgrades.shieldUp * 20);
  const levelProgress = kills / (20 + level * 8);

  return (
    <div style={{ width: "100vw", height: "100vh", background: "#000", overflow: "hidden", position: "relative", fontFamily: "'Orbitron','Courier New',monospace", cursor: "crosshair" }}>

      {/* 3D Canvas */}
      <div ref={mountRef} style={{ width: "100%", height: "100%", position: "absolute", inset: 0 }} />

      {/* Screen shake overlay */}
      {screenShake > 0 && (
        <div style={{ position: "absolute", inset: 0, background: "rgba(255,30,50,0.08)", pointerEvents: "none", zIndex: 5 }} />
      )}

      {/* ---- TOP HUD ---- */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, padding: "12px 20px", pointerEvents: "none", zIndex: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>

          {/* Left: HP + Shield */}
          <div style={{ minWidth: 180 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
              <span style={{ fontSize: 9, letterSpacing: 2, color: "#ff4466" }}>HULL</span>
              <span style={{ fontSize: 10, color: "#ff4466", fontWeight: 700 }}>{Math.ceil(hp)}</span>
            </div>
            <div style={barStyle(hpPct, "#ff4466")}>
              <div style={{ ...barFill(hpPct, hpPct > 0.5 ? "#00ff88" : hpPct > 0.25 ? "#ffcc00" : "#ff2244") }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, marginBottom: 3 }}>
              <span style={{ fontSize: 9, letterSpacing: 2, color: "#4488ff" }}>SHIELD</span>
              <span style={{ fontSize: 10, color: "#4488ff", fontWeight: 700 }}>{Math.ceil(shield)}</span>
            </div>
            <div style={barStyle(shieldPct, "#4488ff")}>
              <div style={{ ...barFill(shieldPct, "#4488ff") }} />
            </div>
          </div>

          {/* Center: Score + Level */}
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 9, letterSpacing: 4, color: "#446688", marginBottom: 2 }}>SCORE</div>
            <div style={{ fontSize: "clamp(18px,3vw,28px)", fontWeight: 900, color: "#00ccff", textShadow: "0 0 15px #0066ff", lineHeight: 1 }}>
              {score.toLocaleString()}
            </div>
            <div style={{ fontSize: 9, color: "#334455", marginTop: 4, letterSpacing: 2 }}>
              LVL {level} — {levelName}
            </div>
            {/* Level progress */}
            {!bossActive && (
              <div style={{ marginTop: 4, width: 140 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                  <span style={{ fontSize: 8, color: "#334455", letterSpacing: 1 }}>KILLS</span>
                  <span style={{ fontSize: 8, color: "#446666" }}>{kills}/{20 + level * 8}</span>
                </div>
                <div style={barStyle(1, "#334455", 4)}>
                  <div style={{ ...barFill(Math.min(1, levelProgress), "#00aaff"), height: 4 }} />
                </div>
              </div>
            )}
          </div>

          {/* Right: Weapon + Kills */}
          <div style={{ textAlign: "right", minWidth: 160 }}>
            <div style={{ fontSize: 9, letterSpacing: 2, color: "#446655", marginBottom: 2 }}>WEAPON</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: `#${WEAPON_TYPES[activeWeapon]?.color.toString(16).padStart(6, "0")}`, marginBottom: 6 }}>
              {WEAPON_TYPES[activeWeapon]?.name}
            </div>
            <div style={{ display: "flex", gap: 4, justifyContent: "flex-end", flexWrap: "wrap" }}>
              {Object.keys(WEAPON_TYPES).map((k, i) => (
                <div key={k} style={{
                  width: 22, height: 22, borderRadius: 3, fontSize: 8, fontWeight: 700,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  background: activeWeapon === k ? `rgba(${parseInt(WEAPON_TYPES[k].color.toString(16).padStart(6,"0").slice(0,2),16)},${parseInt(WEAPON_TYPES[k].color.toString(16).padStart(6,"0").slice(2,4),16)},${parseInt(WEAPON_TYPES[k].color.toString(16).padStart(6,"0").slice(4,6),16)},0.3)` : "rgba(0,0,0,0.4)",
                  border: `1px solid ${activeWeapon === k ? "#00ccff" : "#223344"}`,
                  color: activeWeapon === k ? "#fff" : "#446655",
                }}>{i + 1}</div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ---- COMBO ---- */}
      {combo >= 3 && (
        <div style={{
          position: "absolute", top: "50%", left: "50%",
          transform: "translate(-50%, -50%)",
          pointerEvents: "none", zIndex: 15, textAlign: "center",
          animation: "comboAnim 0.3s ease",
        }}>
          <div style={{
            fontSize: combo >= 15 ? 52 : combo >= 8 ? 40 : 28,
            fontWeight: 900,
            color: combo >= 15 ? "#ff6600" : combo >= 8 ? "#ffcc00" : "#00ffaa",
            textShadow: `0 0 30px currentColor`,
          }}>
            {combo}× COMBO{combo >= 20 ? " 🔥🔥🔥" : combo >= 10 ? " 🔥🔥" : combo >= 5 ? " 🔥" : ""}
          </div>
        </div>
      )}

      {/* ---- BOSS BAR ---- */}
      {bossActive && (
        <div style={{ position: "absolute", bottom: 80, left: "50%", transform: "translateX(-50%)", width: "min(600px, 80vw)", zIndex: 10, pointerEvents: "none" }}>
          <div style={{ textAlign: "center", marginBottom: 6 }}>
            <span style={{ fontSize: 9, letterSpacing: 4, color: "#ff4466" }}>⚠ BOSS ⚠</span>
            <span style={{ fontSize: 14, fontWeight: 900, color: "#ff2244", marginLeft: 12, textShadow: "0 0 15px #ff0022" }}>{bossName}</span>
          </div>
          <div style={{ background: "rgba(0,0,0,0.8)", borderRadius: 6, padding: "3px 4px", border: "1px solid #ff2244", boxShadow: "0 0 20px rgba(255,0,50,0.3)" }}>
            <div style={{ height: 14, borderRadius: 4, background: `linear-gradient(90deg, #ff0044 ${bossHp * 100}%, transparent ${bossHp * 100}%)`, transition: "all 0.1s", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(90deg, transparent, transparent 30px, rgba(0,0,0,0.2) 30px, rgba(0,0,0,0.2) 31px)" }} />
            </div>
          </div>
        </div>
      )}

      {/* ---- ACTIVE POWERUPS ---- */}
      {activePowerups.length > 0 && (
        <div style={{ position: "absolute", bottom: 130, left: 20, zIndex: 10, pointerEvents: "none", display: "flex", flexDirection: "column", gap: 4 }}>
          {activePowerups.map(p => (
            <div key={p.key} style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(0,0,0,0.7)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 4, padding: "4px 10px" }}>
              <span style={{ fontSize: 14 }}>{POWERUP_TYPES[p.key]?.icon}</span>
              <div>
                <div style={{ fontSize: 8, color: "#aaa", letterSpacing: 1 }}>{p.name}</div>
                <div style={{ width: 80, height: 3, background: "rgba(255,255,255,0.1)", borderRadius: 2, marginTop: 2 }}>
                  <div style={{ width: `${(p.remaining / p.max) * 100}%`, height: "100%", background: "#00ccff", borderRadius: 2 }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ---- BOTTOM HUD ---- */}
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "10px 20px", background: "linear-gradient(transparent, rgba(0,0,20,0.8))", pointerEvents: "none", zIndex: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 10, color: "#223344" }}>
            {Object.keys(WEAPON_TYPES).map((k, i) => (
              <span key={k} style={{ marginRight: 12, color: activeWeapon === k ? "#00ccff" : "#223344" }}>
                [{i + 1}]{WEAPON_TYPES[k].name}
              </span>
            ))}
          </div>
          <div style={{ display: "flex", gap: 24 }}>
            <span style={{ fontSize: 10, color: "#334455" }}>KILLS: <span style={{ color: "#00aaff" }}>{kills}</span></span>
            <span style={{ fontSize: 10, color: "#334455" }}>LEVEL: <span style={{ color: "#ffcc00" }}>{level}/10</span></span>
            {activePowerups.find(p => p.key === "BOMB") && (
              <span style={{ fontSize: 10, color: "#ff6600", animation: "pulse 0.5s infinite" }}>[SPACE] NOVA BOMB 💥</span>
            )}
          </div>
        </div>
      </div>

      {/* ---- ACHIEVEMENT POPUP ---- */}
      {newAchievement && (
        <div style={{
          position: "absolute", top: 80, left: "50%", transform: "translateX(-50%)",
          background: "linear-gradient(135deg, rgba(0,40,80,0.95), rgba(0,20,60,0.95))",
          border: "1px solid #ffcc00", borderRadius: 8,
          padding: "12px 24px", zIndex: 20, textAlign: "center",
          boxShadow: "0 0 30px rgba(255,200,0,0.3)",
          animation: "achieveAnim 0.4s ease",
          pointerEvents: "none",
        }}>
          <div style={{ fontSize: 9, letterSpacing: 4, color: "#ffcc00", marginBottom: 4 }}>✦ ACHIEVEMENT UNLOCKED ✦</div>
          <div style={{ fontSize: 20 }}>{newAchievement.icon}</div>
          <div style={{ fontSize: 13, fontWeight: 900, color: "#ffcc00" }}>{newAchievement.name}</div>
          <div style={{ fontSize: 10, color: "#668899", marginTop: 2 }}>{newAchievement.desc}</div>
        </div>
      )}

      {/* ---- UPGRADE SCREEN ---- */}
      {showUpgrade && (
        <div style={{
          position: "absolute", inset: 0, background: "rgba(0,0,20,0.9)",
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          zIndex: 30, gap: 20,
        }}>
          <div style={{ fontSize: 10, letterSpacing: 6, color: "#00ccff" }}>✦ LEVEL COMPLETE ✦</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: "#ffcc00", textShadow: "0 0 20px #ffaa00" }}>UPGRADES</div>
          <div style={{ fontSize: 12, color: "#446666", letterSpacing: 2 }}>اختر تطويرًا واحدًا</div>
          <div style={{ display: "flex", gap: 20, flexWrap: "wrap", justifyContent: "center", maxWidth: 600 }}>
            {upgradeOptions.map(opt => (
              <button
                key={opt.key}
                onClick={() => window.__novaApplyUpgrade && window.__novaApplyUpgrade(opt.key)}
                style={{
                  padding: "20px 28px", minWidth: 160, background: "linear-gradient(135deg, rgba(0,40,80,0.9), rgba(0,20,60,0.9))",
                  border: "1px solid #0066aa", borderRadius: 8, color: "white",
                  cursor: "pointer", fontFamily: "inherit", textAlign: "center",
                  transition: "all 0.2s",
                }}
                onMouseEnter={e => { e.currentTarget.style.border = "1px solid #00ccff"; e.currentTarget.style.boxShadow = "0 0 20px rgba(0,150,255,0.3)"; }}
                onMouseLeave={e => { e.currentTarget.style.border = "1px solid #0066aa"; e.currentTarget.style.boxShadow = "none"; }}
              >
                <div style={{ fontSize: 22, marginBottom: 8 }}>{opt.label.split(" ")[0]}</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#00ccff", marginBottom: 4 }}>{opt.label.slice(opt.label.indexOf(" ") + 1)}</div>
                <div style={{ fontSize: 10, color: "#446666" }}>{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      <style>{`
        @keyframes comboAnim { 0%{transform:translate(-50%,-50%) scale(0.5);opacity:0} 100%{transform:translate(-50%,-50%) scale(1);opacity:1} }
        @keyframes achieveAnim { 0%{transform:translateX(-50%) translateY(-20px);opacity:0} 100%{transform:translateX(-50%) translateY(0);opacity:1} }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
      `}</style>
    </div>
  );
}
