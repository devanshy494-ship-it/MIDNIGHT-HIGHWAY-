/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Moon,
  Sun,
  RotateCcw,
  Play,
  Pause,
  Clock,
  Volume2,
  VolumeX,
  Flame,
  Activity,
  Award,
  CloudRain,
  Video,
  Radio,
  Maximize2,
  Minimize2,
  Sparkles,
  Zap
} from 'lucide-react';
import Leaderboard from './components/Leaderboard';
import { Racer, GameSettings, Star, Particle, RaceStatus } from './types';

class NinjaEngineSynth {
  private ctx: AudioContext | null = null;
  private oscBase: OscillatorNode | null = null;
  private oscHarmonic1: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private isRunning: boolean = false;

  init() {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    } catch (e) {
      console.warn("Web Audio API not supported", e);
    }
  }

  start() {
    if (!this.ctx) this.init();
    if (!this.ctx || this.isRunning) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    try {
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.setValueAtTime(0.0, this.ctx.currentTime);
      this.oscBase = this.ctx.createOscillator();
      this.oscBase.type = 'sawtooth';
      this.oscHarmonic1 = this.ctx.createOscillator();
      this.oscHarmonic1.type = 'sawtooth';
      this.oscSub = this.ctx.createOscillator();
      this.oscSub.type = 'triangle';
      this.oscBase.connect(this.gainNode);
      this.oscHarmonic1.connect(this.gainNode);
      this.oscSub.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);
      this.oscBase.start();
      this.oscHarmonic1.start();
      this.oscSub.start();
      this.isRunning = true;
    } catch (e) {
      console.warn("Could not start audio elements", e);
    }
  }

  update(rpm: number, alignment: number) {
    if (!this.isRunning || !this.ctx || !this.gainNode) return;
    try {
      const now = this.ctx.currentTime;
      const pitchFactor = rpm / 16050;
      const fundamental = 38 + pitchFactor * 190;
      if (this.oscBase) this.oscBase.frequency.setValueAtTime(fundamental, now);
      if (this.oscHarmonic1) this.oscHarmonic1.frequency.setValueAtTime(fundamental * 2.5, now);
      if (this.oscSub) this.oscSub.frequency.setValueAtTime(fundamental * 0.5, now);
      const alignmentBonusFactor = alignment > 80 ? 0.05 : 0.0;
      const targetVol = 0.01 + (rpm / 16000) * 0.07 + alignmentBonusFactor;
      this.gainNode.gain.setTargetAtTime(targetVol, now, 0.05);
    } catch (e) {}
  }

  stop() {
    if (!this.isRunning) return;
    this.isRunning = false;
    try {
      if (this.oscBase) { this.oscBase.stop(); this.oscBase.disconnect(); }
      if (this.oscHarmonic1) { this.oscHarmonic1.stop(); this.oscHarmonic1.disconnect(); }
      if (this.oscSub) { this.oscSub.stop(); this.oscSub.disconnect(); }
      if (this.gainNode) { this.gainNode.disconnect(); }
    } catch (e) {}
  }
}

export default function App() {
  const [raceStatus, setRaceStatus] = useState<RaceStatus>('idle');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState<string>('00:00:00');
  const [stamina, setStamina] = useState<number>(100);
  const [raceDistance, setRaceDistance] = useState<number>(3500);
  const [activeTab, setActiveTab] = useState<'play' | 'diy-guide'>('play');
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(true);
  const [weather, setWeather] = useState<'clear' | 'rain'>('clear');
  const [cameraAngle, setCameraAngle] = useState<'cinematic' | 'low-angle' | 'warp'>('cinematic');
  const [raytraced, setRaytraced] = useState<boolean>(true);
  const [activeKeysState, setActiveKeysState] = useState<{ [key: string]: boolean }>({});
  const [nitroCount, setNitroCount] = useState<number>(3);
  const [nitroCooldown, setNitroCooldown] = useState<boolean>(false);
  const [raceTime, setRaceTime] = useState<number>(0);
  const [bestTime, setBestTime] = useState<number | null>(null);
  const [finalRank, setFinalRank] = useState<number>(1);
  const raceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const toggleFullscreen = async () => {
    const element = document.getElementById('highway-canvas');
    if (!element) return;
    try {
      if (!document.fullscreenElement) {
        await element.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (err) {
      setIsFullscreen(prev => !prev);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const [commentary, setCommentary] = useState<{
    id: string;
    text: string;
    type: 'speed' | 'near-miss' | 'rank' | 'start' | 'finish' | 'redline';
    timestamp: number;
  } | null>(null);

  const triggerCommentary = (text: string, type: 'speed' | 'near-miss' | 'rank' | 'start' | 'finish' | 'redline') => {
    setCommentary({ id: Math.random().toString(36).substr(2, 9), text, type, timestamp: Date.now() });
  };

  const triggerCommentaryRef = useRef(triggerCommentary);
  useEffect(() => { triggerCommentaryRef.current = triggerCommentary; });

  const commentatorStateRef = useRef({
    lastNearMissTime: 0,
    lastRankUpTime: 0,
    lastRankDownTime: 0,
    lastTopSpeedTime: 0,
    lastRedlineTime: 0,
    currentPostRank: 2,
    hasTriggeredTopSpeed: false,
  });

  useEffect(() => {
    if (!commentary) return;
    const t = setTimeout(() => setCommentary(null), 4200);
    return () => clearTimeout(t);
  }, [commentary]);

  useEffect(() => {
    const weatherInterval = setInterval(() => {
      setWeather(prev => {
        const nextWeather = prev === 'clear' ? 'rain' : 'clear';
        if (gameStateRef.current.status === 'racing') {
          const quotes = nextWeather === 'rain'
            ? ["Rain incoming! Traction control adjusting!", "Wet conditions ahead — careful on the throttle!"]
            : ["Skies clearing! Full grip restored!", "Dry asphalt — push it to the limit!"];
          triggerCommentaryRef.current(quotes[Math.floor(Math.random() * quotes.length)], 'redline');
        }
        return nextWeather;
      });
    }, 18000);
    return () => clearInterval(weatherInterval);
  }, []);

  // Cycle camera silently every 12 seconds
  useEffect(() => {
    const cameraInterval = setInterval(() => {
      if (gameStateRef.current.status !== 'racing') return;
      setCameraAngle(prev => {
        const angles: ('cinematic' | 'low-angle' | 'warp')[] = ['cinematic', 'low-angle', 'warp'];
        return angles[(angles.indexOf(prev) + 1) % angles.length];
      });
    }, 12000);
    return () => clearInterval(cameraInterval);
  }, []);

  const [settings, setSettings] = useState<GameSettings>({
    totalDistance: 3500,
    isLowLightTheme: true,
    uiColorStyle: 'neon-cyan',
    controlMethod: 'keyboard',
  });

  const [playerGear, setPlayerGear] = useState<number>(1);
  const [playerRpm, setPlayerRpm] = useState<number>(1350);

  const [racers, setRacers] = useState<Racer[]>([
    { id: 'player', name: 'ZX-Custom (EV-X)', avatar: '🏍️', color: '#ff007f', speed: 0, targetSpeed: 0, distance: 0, rank: 2, isPlayer: true, lightAlignment: 100, engineRpm: 1350 },
    { id: 'racer_1', name: 'D3-SYS Cyclone', avatar: '🤖', color: '#00e5ff', speed: 0, targetSpeed: 0, distance: 12, rank: 1, isPlayer: false, lightAlignment: 0, engineRpm: 1350 },
    { id: 'racer_2', name: 'EVX CyberPhantom', avatar: '🧬', color: '#a855f7', speed: 0, targetSpeed: 0, distance: -8, rank: 3, isPlayer: false, lightAlignment: 0, engineRpm: 1350 },
    { id: 'racer_3', name: 'Brembo Interceptor', avatar: '🦊', color: '#fbbf24', speed: 0, targetSpeed: 0, distance: -20, rank: 4, isPlayer: false, lightAlignment: 0, engineRpm: 1350 },
  ]);

  const [playerSteeringY, setPlayerSteeringY] = useState<number>(0);
  const [targetSteeringY, setTargetSteeringY] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineSynthRef = useRef<NinjaEngineSynth | null>(null);

  useEffect(() => {
    engineSynthRef.current = new NinjaEngineSynth();
    return () => { engineSynthRef.current?.stop(); };
  }, []);

  const gameStateRef = useRef({
    status: 'idle' as RaceStatus,
    playerSpeed: 0,
    playerTargetSpeed: 0,
    playerSteeringY: 0,
    targetSteeringY: 0,
    stamina: 100,
    distanceTraveled: 0,
    trackXScroll: 0,
    lightAlignment: 100,
    settings: { ...settings },
    racers: [] as Racer[],
    opponentSpeeds: [215.5, 208.2, 198.8],
    lastFrameTime: 0,
    engineRpm: 1350,
    gear: 1,
    weather: 'clear' as 'clear' | 'rain',
    cameraAngle: 'cinematic' as 'cinematic' | 'low-angle' | 'warp',
    raytraced: true,
    nitroCount: 3,
  });

  useEffect(() => {
    gameStateRef.current.status = raceStatus;
    gameStateRef.current.settings = settings;
    gameStateRef.current.racers = racers;
    gameStateRef.current.stamina = stamina;
    gameStateRef.current.weather = weather;
    gameStateRef.current.cameraAngle = cameraAngle;
    gameStateRef.current.raytraced = raytraced;
  }, [raceStatus, settings, racers, stamina, weather, cameraAngle, raytraced]);

  // Race timer
  useEffect(() => {
    if (raceStatus === 'racing') {
      raceTimerRef.current = setInterval(() => setRaceTime(t => t + 1), 1000);
    } else {
      if (raceTimerRef.current) clearInterval(raceTimerRef.current);
    }
    return () => { if (raceTimerRef.current) clearInterval(raceTimerRef.current); };
  }, [raceStatus]);

  const keysPressedRef = useRef<{ [key: string]: boolean }>({});

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysPressedRef.current[k] = true;
      setActiveKeysState(prev => prev[k] ? prev : { ...prev, [k]: true });
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key)) e.preventDefault();

      if (gameStateRef.current.status === 'idle') {
        if (k === 'w' || e.key === 'ArrowUp') startCountdown();
      }

      // Nitro burst
      if (k === 'n' && gameStateRef.current.status === 'racing') {
        if (gameStateRef.current.nitroCount > 0) {
          gameStateRef.current.nitroCount -= 1;
          setNitroCount(gameStateRef.current.nitroCount);
          gameStateRef.current.playerTargetSpeed = Math.min(gameStateRef.current.playerTargetSpeed + 55, 238);
          setNitroCooldown(true);
          setTimeout(() => setNitroCooldown(false), 2000);
          triggerCommentaryRef.current('🔥 Nitro burst!', 'speed');
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysPressedRef.current[k] = false;
      setActiveKeysState(prev => { const copy = { ...prev }; delete copy[k]; return copy; });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => { window.removeEventListener('keydown', handleKeyDown); window.removeEventListener('keyup', handleKeyUp); };
  }, []);

  useEffect(() => {
    let frameId: number;
    const smoothSteer = () => {
      const current = playerSteeringY;
      const target = targetSteeringY;
      const diff = target - current;
      if (Math.abs(diff) > 0.1) {
        const cornerGrip = gameStateRef.current.weather === 'rain' ? 0.078 : 0.14;
        const next = current + diff * cornerGrip;
        setPlayerSteeringY(next);
        gameStateRef.current.playerSteeringY = next;
      } else {
        setPlayerSteeringY(target);
        gameStateRef.current.playerSteeringY = target;
      }
      gameStateRef.current.targetSteeringY = target;
      frameId = requestAnimationFrame(smoothSteer);
    };
    frameId = requestAnimationFrame(smoothSteer);
    return () => cancelAnimationFrame(frameId);
  }, [playerSteeringY, targetSteeringY]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const pad = (n: number) => n.toString().padStart(2, '0');
      setCurrentTime(`${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const pointerRef = useRef({ isActive: false, x: 0, y: 0 });

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (raceStatus !== 'racing') { if (raceStatus === 'idle') startCountdown(); return; }
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerRef.current.isActive = true;
    updatePointerSteering(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointerRef.current.isActive || raceStatus !== 'racing') return;
    updatePointerSteering(e);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointerRef.current.isActive = false;
    if (raceStatus === 'racing') setTargetSteeringY(0);
  };

  const updatePointerSteering = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    pointerRef.current.x = x;
    pointerRef.current.y = e.clientY - rect.top;
    const offsetFromCenter = x - canvas.width / 2;
    setTargetSteeringY(Math.max(-45, Math.min(45, (offsetFromCenter / 160) * 45)));
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        if (entry.contentRect) {
          canvas.width = entry.contentRect.width;
          canvas.height = entry.contentRect.height;
        }
      }
    });
    if (containerRef.current) resizeObserver.observe(containerRef.current);
    canvas.width = canvas.parentElement?.clientWidth || 800;
    canvas.height = canvas.parentElement?.clientHeight || 450;

    const stars: Star[] = Array.from({ length: 150 }, () => ({
      x: Math.random() * canvas.width * 2,
      y: Math.random() * (canvas.height * 0.65),
      size: Math.random() * 2.2 + 0.6,
      opacity: Math.random() * 0.85 + 0.15,
      speed: Math.random() * 0.15 + 0.04,
    }));

    const particles: Particle[] = [];
    const raindrops: { x: number; y: number; speedY: number; speedX: number; len: number; opacity: number }[] = [];
    const splashes: { x: number; y: number; radius: number; maxRadius: number; opacity: number; speed: number }[] = [];

    let lightWaveOffset = 0;
    let fogOffset = 0;
    let animationFrameId: number;
    let gameLoopTime = 0;

    const gameTick = (timestamp: number) => {
      const dt = timestamp - (gameStateRef.current.lastFrameTime || timestamp);
      gameStateRef.current.lastFrameTime = timestamp;

      const keys = keysPressedRef.current;
      const baseSteerDelta = 2.6;

      if (gameStateRef.current.status === 'racing') {
        if (keys['w'] || keys['arrowup']) gameStateRef.current.playerTargetSpeed = Math.min(gameStateRef.current.playerTargetSpeed + 1.25, 238);
        if (keys['s'] || keys['arrowdown']) gameStateRef.current.playerTargetSpeed = Math.max(gameStateRef.current.playerTargetSpeed - 3.2, 0);
        if (keys[' '] || keys['spacebar']) gameStateRef.current.playerTargetSpeed = Math.max(gameStateRef.current.playerTargetSpeed - 5.5, 0);

        let steered = false;
        if (keys['a'] || keys['arrowleft']) { setTargetSteeringY(y => Math.max(y - baseSteerDelta, -45)); steered = true; }
        if (keys['d'] || keys['arrowright']) { setTargetSteeringY(y => Math.min(y + baseSteerDelta, 45)); steered = true; }
        if (!steered) {
          setTargetSteeringY(y => {
            if (y > 1.2) return Math.max(0, y - baseSteerDelta * 1.5);
            if (y < -1.2) return Math.min(0, y + baseSteerDelta * 1.5);
            return 0;
          });
        }
        if (pointerRef.current.isActive) {
          gameStateRef.current.playerTargetSpeed = Math.min(gameStateRef.current.playerTargetSpeed + 1.1, 238);
          setStamina(s => Math.min(s + 0.1, 100));
        }
      }

      const playerSpeed = gameStateRef.current.playerSpeed;
      const targetSpeed = gameStateRef.current.playerTargetSpeed;
      let speedChange = (targetSpeed - playerSpeed) * 0.045;
      if (gameStateRef.current.weather === 'rain') {
        speedChange *= speedChange > 0 ? 0.72 : 0.65;
      }
      gameStateRef.current.playerSpeed += speedChange;

      if (gameStateRef.current.status === 'racing') {
        gameStateRef.current.playerTargetSpeed = Math.max(gameStateRef.current.playerTargetSpeed - 0.22, 0);
        const speedMps = gameStateRef.current.playerSpeed / 3.6;
        gameStateRef.current.distanceTraveled += (speedMps * (dt / 1000));
        gameStateRef.current.trackXScroll += gameStateRef.current.playerSpeed * 0.28;
      }

      const horizonX = canvas.width / 2;
      const horizonY = canvas.height * 0.42;

      if (gameStateRef.current.weather === 'rain' && raindrops.length < 180) {
        for (let i = 0; i < 3; i++) {
          raindrops.push({ x: Math.random() * canvas.width * 1.5 - canvas.width * 0.25, y: -25, speedY: Math.random() * 6 + 12, speedX: Math.random() * 2 - 4, len: Math.random() * 10 + 12, opacity: Math.random() * 0.40 + 0.15 });
        }
      }

      for (let r = raindrops.length - 1; r >= 0; r--) {
        const drop = raindrops[r];
        drop.y += drop.speedY;
        drop.x += drop.speedX - (gameStateRef.current.playerSteeringY * 0.08);
        if (drop.y > horizonY) {
          if (drop.x > 0 && drop.x < canvas.width && Math.random() < 0.45) {
            splashes.push({ x: drop.x, y: drop.y + Math.random() * 5, radius: 1, maxRadius: Math.random() * 11 + 7, opacity: drop.opacity * 0.75, speed: Math.random() * 0.35 + 0.6 });
          }
          if (gameStateRef.current.weather === 'rain') { drop.y = -20; drop.x = Math.random() * canvas.width * 1.5 - canvas.width * 0.25; }
          else raindrops.splice(r, 1);
        }
      }

      for (let s = splashes.length - 1; s >= 0; s--) {
        const spl = splashes[s];
        spl.radius += spl.speed;
        spl.opacity -= 0.045;
        if (spl.opacity <= 0 || spl.radius >= spl.maxRadius) splashes.splice(s, 1);
      }

      const isNight = gameStateRef.current.settings.isLowLightTheme;
      if (isNight) {
        ctx.fillStyle = '#020108';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const sunsetGrad = ctx.createLinearGradient(0, horizonY - 140, 0, horizonY);
        sunsetGrad.addColorStop(0, '#020108');
        sunsetGrad.addColorStop(0.2, '#0c0423');
        sunsetGrad.addColorStop(0.5, '#2e0a4f');
        sunsetGrad.addColorStop(0.75, '#5e0b60');
        sunsetGrad.addColorStop(0.92, '#ab0f5d');
        sunsetGrad.addColorStop(1, '#ff055f');
        ctx.fillStyle = sunsetGrad;
        ctx.fillRect(0, horizonY - 140, canvas.width, 140);
        const nebGrad = ctx.createRadialGradient(canvas.width * 0.75, canvas.height * 0.18, 20, canvas.width * 0.75, canvas.height * 0.18, 400);
        nebGrad.addColorStop(0, 'rgba(217, 38, 98, 0.18)');
        nebGrad.addColorStop(0.4, 'rgba(124, 58, 237, 0.08)');
        nebGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = nebGrad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        const moonX = canvas.width * 0.82;
        const moonY = horizonY - 125;
        const moonGlow = ctx.createRadialGradient(moonX, moonY, 1, moonX, moonY, 32);
        moonGlow.addColorStop(0, 'rgba(255, 15, 95, 0.28)');
        moonGlow.addColorStop(0.4, 'rgba(124, 58, 237, 0.08)');
        moonGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = moonGlow;
        ctx.beginPath(); ctx.arc(moonX, moonY, 32, 0, Math.PI * 2); ctx.fill();
        ctx.shadowColor = '#ff2c75'; ctx.shadowBlur = 12; ctx.fillStyle = '#ffebf3';
        ctx.beginPath(); ctx.arc(moonX, moonY, 12, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#020108';
        ctx.beginPath(); ctx.arc(moonX - 5, moonY - 2, 11.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#020211'); gradient.addColorStop(0.3, '#100624');
        gradient.addColorStop(0.6, '#4d0b3b'); gradient.addColorStop(0.85, '#991b1b');
        gradient.addColorStop(1, '#ea580c');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.save(); ctx.globalAlpha = 0.32;
      for (let i = 0; i < 7; i++) {
        const cloudX = ((canvas.width * i * 0.32) - (gameStateRef.current.trackXScroll * 0.03)) % (canvas.width * 1.5) - canvas.width * 0.25;
        const cloudY = horizonY - 45 - (i % 4) * 14;
        const cloudR = 48 + (i % 3) * 18;
        const cGrad = ctx.createRadialGradient(cloudX, cloudY, 5, cloudX, cloudY, cloudR);
        cGrad.addColorStop(0, '#ec4899'); cGrad.addColorStop(0.35, '#701a75');
        cGrad.addColorStop(0.7, '#1e1b4b'); cGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cGrad; ctx.beginPath(); ctx.arc(cloudX, cloudY, cloudR, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      stars.forEach((star) => {
        const speedRatio = (gameStateRef.current.playerSpeed + 12) / 240;
        let dx = star.x - horizonX; let dy = star.y - horizonY;
        let dist = Math.sqrt(dx * dx + dy * dy); if (dist === 0) dist = 1;
        const moveAmount = star.speed * speedRatio * 32.0;
        star.x += (dx / dist) * moveAmount; star.y += (dy / dist) * moveAmount;
        if (star.x < 0 || star.x > canvas.width || star.y < 0 || star.y > canvas.height * 0.72) {
          const angle = Math.random() * Math.PI * 2; const startDist = Math.random() * 50 + 5;
          star.x = horizonX + Math.cos(angle) * startDist; star.y = horizonY + Math.sin(angle) * startDist;
        }
        const currentDist = Math.sqrt(Math.pow(star.x - horizonX, 2) + Math.pow(star.y - horizonY, 2));
        ctx.strokeStyle = isNight ? `rgba(232, 121, 249, ${star.opacity})` : `rgba(251, 191, 36, ${star.opacity})`;
        ctx.lineWidth = star.size * (currentDist / 160 + 0.4); ctx.lineCap = 'round';
        const stretchFactor = Math.min(3.2, 0.4 + speedRatio * 2.5);
        ctx.beginPath(); ctx.moveTo(star.x, star.y);
        ctx.lineTo(star.x - (dx / dist) * moveAmount * stretchFactor, star.y - (dy / dist) * moveAmount * stretchFactor);
        ctx.stroke();
      });

      const currentCameraMode = gameStateRef.current.cameraAngle;
      const curSpeed = gameStateRef.current.playerSpeed;
      const speedPct = curSpeed / 240.0;
      let camScale = 1.0, camTranslateY = 0, camTranslateX = 0, camSwayAngle = 0;

      if (currentCameraMode === 'cinematic') {
        camScale = 1.0 - speedPct * 0.085; camTranslateY = speedPct * 18;
        camTranslateX = -gameStateRef.current.playerSteeringY * 0.42;
        camSwayAngle = Math.sin(timestamp * 0.0016) * 0.004;
      } else if (currentCameraMode === 'low-angle') {
        camScale = 1.08; camTranslateY = -12;
        camTranslateX = -gameStateRef.current.playerSteeringY * 0.25;
        camSwayAngle = Math.sin(timestamp * 0.002) * 0.002;
      } else if (currentCameraMode === 'warp') {
        camScale = 0.9 + speedPct * 0.04; camTranslateY = 32 - speedPct * 10;
        camTranslateX = -gameStateRef.current.playerSteeringY * 0.65;
        camSwayAngle = -gameStateRef.current.playerSteeringY * 0.0005 + (Math.random() - 0.5) * 0.003 * speedPct;
      }

      if (gameStateRef.current.status === 'racing') {
        const shakeIntensity = speedPct * 1.5 + (keysPressedRef.current['w'] ? 0.8 : 0);
        camTranslateX += (Math.random() - 0.5) * shakeIntensity;
        camTranslateY += (Math.random() - 0.5) * shakeIntensity;
      }

      ctx.save();
      ctx.translate(canvas.width / 2, horizonY);
      ctx.scale(camScale, camScale);
      ctx.rotate(camSwayAngle);
      ctx.translate(-canvas.width / 2 + camTranslateX, -horizonY + camTranslateY);

      ctx.save();
      const skylineShift = -gameStateRef.current.playerSteeringY * 0.65;
      const skylineXStart = horizonX - 520 + skylineShift;

      const distantTowers = [
        { w: 32, h: 55, xOff: -40 }, { w: 45, h: 90, xOff: 30 }, { w: 28, h: 74, xOff: 90 },
        { w: 50, h: 110, xOff: 160 }, { w: 36, h: 68, xOff: 240 }, { w: 40, h: 81, xOff: 310 },
        { w: 26, h: 50, xOff: 380 }, { w: 42, h: 105, xOff: 440 }, { w: 35, h: 60, xOff: 510 },
      ];
      ctx.fillStyle = '#0f0a28';
      distantTowers.forEach((t) => ctx.fillRect(skylineXStart + t.xOff, horizonY - t.h, t.w, t.h));

      ctx.globalCompositeOperation = 'screen'; ctx.shadowBlur = 10;
      const holoX1 = skylineXStart + 110, holoY1 = horizonY - 145;
      ctx.shadowColor = '#ec4899'; ctx.strokeStyle = '#ec4899'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(holoX1, holoY1); ctx.lineTo(holoX1 + 14, holoY1 + 22); ctx.lineTo(holoX1 - 14, holoY1 + 22); ctx.closePath(); ctx.stroke();
      ctx.strokeStyle = '#a855f7'; ctx.strokeRect(holoX1 - 18, holoY1 + 25, 36, 4);
      const holoX2 = skylineXStart + 350, holoY2 = horizonY - 120;
      ctx.shadowColor = '#06b6d4'; ctx.strokeStyle = 'rgba(6, 182, 212, 0.7)'; ctx.strokeRect(holoX2, holoY2, 50, 15);
      ctx.fillStyle = '#22d3ee'; ctx.font = 'bold 8.5px monospace'; ctx.textAlign = 'center';
      ctx.fillText('NIGHT', holoX2 + 25, holoY2 + 11); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over';

      if (isNight) {
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        for (let sw = 0; sw < 3; sw++) {
          const bX = skylineXStart + 160 + sw * 130, bY = horizonY - 14;
          const sweepAngle = Math.sin(timestamp * 0.00045 + sw * 2.2) * 0.35 - Math.PI / 2;
          const sGrad = ctx.createLinearGradient(bX, bY, bX + Math.cos(sweepAngle) * 280, bY + Math.sin(sweepAngle) * 280);
          sGrad.addColorStop(0, 'rgba(224, 242, 254, 0.16)'); sGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.06)'); sGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = sGrad; ctx.beginPath();
          ctx.moveTo(bX - 2.5, bY); ctx.lineTo(bX + Math.cos(sweepAngle - 0.02) * 280, bY + Math.sin(sweepAngle - 0.02) * 280);
          ctx.lineTo(bX + Math.cos(sweepAngle + 0.02) * 280, bY + Math.sin(sweepAngle + 0.02) * 280); ctx.lineTo(bX + 2.5, bY); ctx.closePath(); ctx.fill();
        }
        for (let dr = 0; dr < 4; dr++) {
          const drX = ((skylineXStart + dr * 140 + timestamp * 0.06) % (canvas.width * 1.4)) - canvas.width * 0.2;
          const drY = horizonY - 120 + Math.sin(timestamp * 0.0012 + dr) * 12;
          ctx.fillStyle = dr % 2 === 0 ? '#ff007f' : '#00f0ff';
          ctx.beginPath(); ctx.arc(drX, drY, 1.3, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = dr % 2 === 0 ? 'rgba(255, 0, 127, 0.35)' : 'rgba(0, 240, 255, 0.35)'; ctx.lineWidth = 0.7;
          ctx.beginPath(); ctx.moveTo(drX, drY); ctx.lineTo(drX - 14, drY); ctx.stroke();
        }
        ctx.restore();
      }

      const towers = [
        { w: 32, h: 80, spire: true, color: '#090514' }, { w: 50, h: 135, spire: true, color: '#0b0617', needle: true },
        { w: 38, h: 72, spire: false, color: '#0e081e' }, { w: 45, h: 95, spire: true, color: '#070412' },
        { w: 30, h: 58, spire: false, color: '#0a0616' }, { w: 58, h: 112, spire: true, color: '#0c071a' },
        { w: 34, h: 86, spire: false, color: '#0d081f' }, { w: 52, h: 102, spire: true, color: '#0a0515' },
        { w: 28, h: 63, spire: false, color: '#0e0921' }, { w: 44, h: 85, spire: true, color: '#080413' },
      ];

      let currentX = skylineXStart;
      towers.forEach((t) => {
        ctx.fillStyle = (t as any).color; ctx.fillRect(currentX, horizonY - t.h, t.w, t.h);
        if (t.spire) {
          ctx.strokeStyle = (t as any).color; ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.moveTo(currentX + t.w / 2, horizonY - t.h); ctx.lineTo(currentX + t.w / 2, horizonY - t.h - 22); ctx.stroke();
          if (Math.sin(timestamp * 0.007 + currentX) > 0.0) {
            ctx.fillStyle = '#ff1155'; ctx.beginPath(); ctx.arc(currentX + t.w / 2, horizonY - t.h - 22, 1.8, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.save(); ctx.globalAlpha = 0.65 + Math.sin(timestamp * 0.0024 + currentX) * 0.28;
        const cols = Math.floor(t.w / 5.5); const rows = Math.floor(t.h / 11);
        for (let c = 1; c < cols; c++) {
          for (let r = 2; r < rows; r++) {
            const seed = Math.sin(currentX * 14 + c * 8 + r * 16);
            if (seed > -0.05) {
              ctx.fillStyle = seed > 0.72 ? '#ff1177' : seed > 0.42 ? '#00e5ff' : seed > 0.15 ? '#bd93f9' : '#ffffff';
              ctx.fillRect(currentX + c * 5.5, horizonY - t.h + r * 10, 1.6, 1.6);
            }
          }
        }
        ctx.restore();
        currentX += t.w + 6;
      });
      ctx.restore();

      const steerShift = gameStateRef.current.playerSteeringY * 0.45;
      ctx.fillStyle = isNight ? 'rgba(8, 4, 28, 0.35)' : 'rgba(20, 20, 58, 0.25)';
      ctx.beginPath(); ctx.moveTo(0, canvas.height * 0.6);
      ctx.quadraticCurveTo(canvas.width * 0.2 - steerShift, canvas.height * 0.38, canvas.width * 0.45 - steerShift, canvas.height * 0.50);
      ctx.quadraticCurveTo(canvas.width * 0.7 - steerShift, canvas.height * 0.35, canvas.width - steerShift, canvas.height * 0.55);
      ctx.lineTo(canvas.width + 100, canvas.height); ctx.lineTo(-100, canvas.height); ctx.closePath(); ctx.fill();

      fogOffset += (gameStateRef.current.playerSpeed * 0.015);
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = isNight ? `rgba(236, 72, 153, ${0.015 + j * 0.010})` : `rgba(99, 102, 241, 0.022)`;
        const shiftX = (fogOffset * (j + 1)) % canvas.width;
        ctx.beginPath(); ctx.moveTo(0, horizonY - 10);
        for (let ix = 0; ix <= canvas.width; ix += 45) {
          const waveHeight = Math.sin((ix + shiftX) * 0.01) * 8 + Math.cos(timestamp * 0.001) * 4;
          ctx.lineTo(ix, horizonY + 8 + waveHeight);
        }
        ctx.lineTo(canvas.width, canvas.height); ctx.lineTo(0, canvas.height); ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      const roadWidthHorizon = 44, roadWidthBottom = canvas.width * 1.35;
      const segments: { lx: number, rx: number, cx: number, y: number, w: number, p: number }[] = [];
      const steps = 30;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps; const p = Math.pow(t, 2.3);
        const yVal = horizonY + p * (canvas.height - horizonY);
        const roadW = roadWidthHorizon + (roadWidthBottom - roadWidthHorizon) * p;
        const pCurveFactor = Math.pow(p, 1.8);
        const roadCenterX = horizonX + Math.sin(lightWaveOffset + p * 3.4) * (canvas.width * 0.22) * pCurveFactor;
        segments.push({ lx: roadCenterX - roadW / 2, rx: roadCenterX + roadW / 2, cx: roadCenterX, y: yVal, w: roadW, p: p });
      }

      const roadGrad = ctx.createLinearGradient(horizonX, horizonY, horizonX, canvas.height);
      roadGrad.addColorStop(0, '#04030a'); roadGrad.addColorStop(1, '#0e0c19');
      ctx.fillStyle = roadGrad; ctx.beginPath();
      ctx.moveTo(segments[0].lx, segments[0].y);
      for (let s = 1; s <= steps; s++) ctx.lineTo(segments[s].lx, segments[s].y);
      for (let s = steps; s >= 0; s--) ctx.lineTo(segments[s].rx, segments[s].y);
      ctx.closePath(); ctx.fill();

      ctx.save(); ctx.shadowBlur = 12; ctx.shadowColor = isNight ? '#ff007f' : '#6366f1';
      ctx.strokeStyle = isNight ? 'rgba(255, 0, 127, 0.85)' : 'rgba(99, 102, 241, 0.8)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(segments[0].lx, segments[0].y);
      for (let s = 1; s <= steps; s++) ctx.lineTo(segments[s].lx, segments[s].y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(segments[0].rx, segments[0].y);
      for (let s = 1; s <= steps; s++) ctx.lineTo(segments[s].rx, segments[s].y); ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)'; ctx.lineWidth = 2.2;
      const lineSpacing = 38; const scrollOffset = (gameStateRef.current.trackXScroll * 0.1) % lineSpacing;
      for (let s = 1; s < steps; s++) {
        const seg = segments[s]; const nextSeg = segments[s+1 < steps ? s+1 : s];
        const cycle = Math.floor((seg.y + scrollOffset) / lineSpacing);
        if (cycle % 2 === 0) {
          const lx1 = seg.lx + (seg.rx - seg.lx) * 0.33; const nlx1 = nextSeg.lx + (nextSeg.rx - nextSeg.lx) * 0.33;
          ctx.beginPath(); ctx.moveTo(lx1, seg.y); ctx.lineTo(nlx1, nextSeg.y); ctx.stroke();
          const rx1 = seg.lx + (seg.rx - seg.lx) * 0.67; const nrx1 = nextSeg.lx + (nextSeg.rx - nextSeg.lx) * 0.67;
          ctx.beginPath(); ctx.moveTo(rx1, seg.y); ctx.lineTo(nrx1, nextSeg.y); ctx.stroke();
        }
      }

      ctx.save();
      for (let s = 2; s < steps; s += 5) {
        const seg = segments[s]; const currentP = seg.p;
        const lampH = 85 * currentP; const poleX = seg.lx - 12 * currentP;
        const lampX = seg.lx + 24 * currentP; const lampY = seg.y - lampH;
        ctx.strokeStyle = '#110c22'; ctx.lineWidth = 3.8 * currentP + 0.6;
        ctx.beginPath(); ctx.moveTo(poleX, seg.y); ctx.quadraticCurveTo(poleX - 5 * currentP, lampY, lampX, lampY); ctx.stroke();
        const isPinkLamp = (s % 10 < 5);
        const lampDimHex = isPinkLamp ? 'rgba(255, 0, 127, 0.6)' : 'rgba(0, 240, 255, 0.6)';
        const lightGlow = ctx.createRadialGradient(lampX, lampY, 1 * currentP + 0.1, lampX, lampY, 30 * currentP);
        lightGlow.addColorStop(0, '#ffffff'); lightGlow.addColorStop(0.3, lampDimHex); lightGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = lightGlow;
        ctx.beginPath(); ctx.arc(lampX, lampY, 30 * currentP, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = 'screen';
        const streakW = 16 * currentP + 4; const streakH = canvas.height - seg.y;
        const streakColor = ctx.createLinearGradient(lampX, seg.y, lampX, canvas.height);
        streakColor.addColorStop(0, isPinkLamp ? 'rgba(255, 0, 127, 0.45)' : 'rgba(0, 240, 255, 0.45)');
        streakColor.addColorStop(0.4, isPinkLamp ? 'rgba(255, 0, 127, 0.18)' : 'rgba(0, 240, 255, 0.18)');
        streakColor.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
        ctx.fillStyle = streakColor; ctx.beginPath();
        ctx.ellipse(lampX, (seg.y + canvas.height) / 2, streakW, streakH / 2, 0, 0, Math.PI * 2); ctx.fill();
      }

      if (gameStateRef.current.raytraced) {
        const skylineShiftLocal = -gameStateRef.current.playerSteeringY * 0.65;
        const skylineXStartLocal = horizonX - 520 + skylineShiftLocal;
        const reflectionColumns = [
          { xShift: 110, w: 42, color: 'rgba(236, 72, 153, 0.15)' },
          { xShift: 240, w: 32, color: 'rgba(124, 58, 237, 0.12)' },
          { xShift: 350, w: 48, color: 'rgba(6, 182, 212, 0.16)' },
          { xShift: 480, w: 35, color: 'rgba(168, 85, 247, 0.14)' }
        ];
        reflectionColumns.forEach(col => {
          const colX = skylineXStartLocal + col.xShift;
          const isRainy = gameStateRef.current.weather === 'rain';
          const shiftRipple = isRainy ? Math.sin(timestamp * 0.015 + colX) * 4.2 : 0;
          const finalW = col.w + shiftRipple;
          const refGrad = ctx.createLinearGradient(colX, horizonY, colX + shiftRipple, canvas.height);
          refGrad.addColorStop(0, col.color); refGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = refGrad;
          ctx.beginPath(); ctx.moveTo(colX - finalW/2, horizonY);
          ctx.lineTo(colX + shiftRipple - finalW * 1.6, canvas.height);
          ctx.lineTo(colX + shiftRipple + finalW * 1.6, canvas.height);
          ctx.lineTo(colX + finalW/2, horizonY); ctx.closePath(); ctx.fill(); ctx.restore();
        });
        const playerBaseSeg = segments[25];
        const pReflectX = playerBaseSeg.cx + (gameStateRef.current.playerSteeringY * 4.8);
        const pReflectY = playerBaseSeg.y;
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        const isRainyActive = gameStateRef.current.weather === 'rain';
        const rippleX = isRainyActive ? Math.sin(timestamp * 0.024) * 2.8 : 0;
        const activeUnderglow2 = gameStateRef.current.lightAlignment > 80;
        const engineRefColor = activeUnderglow2 ? 'rgba(0, 240, 255, 0.38)' : 'rgba(255, 0, 127, 0.32)';
        const reflectY = pReflectY + 20; const reflexH = 75;
        const motorRefGrad = ctx.createLinearGradient(pReflectX, reflectY, pReflectX + rippleX, reflectY + reflexH);
        motorRefGrad.addColorStop(0, engineRefColor); motorRefGrad.addColorStop(0.4, 'rgba(168, 85, 247, 0.16)'); motorRefGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = motorRefGrad; ctx.beginPath();
        ctx.ellipse(pReflectX + rippleX/2, reflectY + reflexH/2, 28, reflexH/2, 0, 0, Math.PI * 2); ctx.fill();
        const nozzlesRef = [-23, 23];
        nozzlesRef.forEach(nozzleX => {
          const nzX = pReflectX + nozzleX;
          const nzGrad = ctx.createLinearGradient(nzX, reflectY, nzX + rippleX, reflectY + 45);
          nzGrad.addColorStop(0, 'rgba(255, 0, 127, 0.35)'); nzGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = nzGrad; ctx.beginPath();
          ctx.ellipse(nzX + rippleX/2, reflectY + 22, 10, 22, 0, 0, Math.PI * 2); ctx.fill();
        });
        ctx.restore();
      }

      if (gameStateRef.current.playerSpeed > 40) {
        ctx.globalCompositeOperation = 'screen'; ctx.strokeStyle = 'rgba(255, 0, 127, 0.15)'; ctx.lineWidth = 1.5;
        for (let m = 0; m < 5; m++) {
          const streakSegIndex = Math.floor((timestamp * 0.04 + m * 6) % 28) + 1;
          const sSeg = segments[streakSegIndex];
          const offsetLeftX = sSeg.lx + 45 * sSeg.p; const offsetRightX = sSeg.rx - 45 * sSeg.p; const len = 35 * sSeg.p;
          ctx.beginPath(); ctx.moveTo(offsetLeftX, sSeg.y); ctx.lineTo(offsetLeftX + (Math.sin(m * 17) * 4), sSeg.y + len); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(offsetRightX, sSeg.y); ctx.lineTo(offsetRightX + (Math.sin(m * 23) * 4), sSeg.y + len); ctx.stroke();
        }
      }
      ctx.restore();

      lightWaveOffset += (0.015 + (gameStateRef.current.playerSpeed * 0.0004));
      const neonPathPoints: { x: number, y: number, w: number, p: number }[] = [];
      let targetTrackXOfPlayer = horizonX;
      for (let s = 0; s <= steps; s++) {
        const seg = segments[s];
        const laneShift = Math.sin(lightWaveOffset + seg.p * 3.8) * 0.32;
        const neonX = seg.cx + laneShift * seg.w;
        neonPathPoints.push({ x: neonX, y: seg.y, w: seg.w, p: seg.p });
        if (s === 25) targetTrackXOfPlayer = neonX;
      }

      ctx.shadowBlur = 18; ctx.shadowColor = isNight ? '#22d3ee' : '#818cf8';
      const lightPathGradient = ctx.createLinearGradient(0, horizonY, 0, canvas.height);
      if (isNight) {
        lightPathGradient.addColorStop(0, 'rgba(34, 211, 238, 0.1)');
        lightPathGradient.addColorStop(0.5, 'rgba(6, 182, 212, 0.85)');
        lightPathGradient.addColorStop(1, 'rgba(16, 185, 129, 0.95)');
      } else {
        lightPathGradient.addColorStop(0, 'rgba(129, 140, 248, 0.1)');
        lightPathGradient.addColorStop(0.5, 'rgba(99, 102, 241, 0.7)');
        lightPathGradient.addColorStop(1, 'rgba(129, 140, 248, 0.9)');
      }
      ctx.strokeStyle = lightPathGradient; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(neonPathPoints[0].x, neonPathPoints[0].y);
      for (let s = 1; s <= steps; s++) ctx.lineTo(neonPathPoints[s].x, neonPathPoints[s].y);
      ctx.stroke(); ctx.shadowBlur = 0;

      ctx.save();
      splashes.forEach(spl => {
        ctx.strokeStyle = `rgba(168, 230, 255, ${spl.opacity})`; ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.ellipse(spl.x, spl.y, spl.radius * 1.3, spl.radius * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.restore();

      const playerBaseSeg2 = segments[25];
      const playerRenderX = playerBaseSeg2.cx + (gameStateRef.current.playerSteeringY * 4.8);
      const playerActualY = playerBaseSeg2.y;

      const deviation = Math.abs(playerRenderX - targetTrackXOfPlayer);
      const alignmentScore = Math.max(0, Math.min(100, Math.round(100 - (deviation / 130) * 100)));
      gameStateRef.current.lightAlignment = alignmentScore;

      let speed = gameStateRef.current.playerSpeed;
      let gear = 1, rpm = 1350;
      if (speed > 5) {
        const rpmPerGearSpeedRatio = 40;
        gear = Math.min(6, Math.floor(speed / rpmPerGearSpeedRatio) + 1);
        const speedInGear = speed - (gear - 1) * rpmPerGearSpeedRatio;
        rpm = Math.min(15800, 3000 + (speedInGear / rpmPerGearSpeedRatio) * 11500 + Math.sin(timestamp * 0.02) * 50);
      } else {
        rpm = 1350 + Math.sin(timestamp * 0.04) * 35;
      }
      gameStateRef.current.gear = gear;
      gameStateRef.current.engineRpm = Math.round(rpm);
      if (gameLoopTime % 10 === 0) { setPlayerGear(gear); setPlayerRpm(Math.round(rpm)); }

      if (gameStateRef.current.status === 'racing') {
        if (alignmentScore > 82) {
          setStamina(s => Math.min(s + 0.15, 100));
          gameStateRef.current.playerTargetSpeed = Math.min(gameStateRef.current.playerTargetSpeed + 0.35, 240);
        } else if (alignmentScore < 45) {
          setStamina(s => Math.max(s - 0.08, 12));
          gameStateRef.current.playerTargetSpeed = Math.max(gameStateRef.current.playerTargetSpeed - 0.18, 20);
        }

        gameStateRef.current.racers = gameStateRef.current.racers.map(r => {
          if (r.isPlayer) {
            return { ...r, speed: gameStateRef.current.playerSpeed, distance: gameStateRef.current.distanceTraveled, lightAlignment: alignmentScore, engineRpm: Math.round(rpm) };
          } else {
            const index = r.id === 'racer_1' ? 0 : r.id === 'racer_2' ? 1 : 2;
            const baseSpd = gameStateRef.current.opponentSpeeds[index];
            const fluctuations = Math.sin(timestamp * 0.0016 + index * 5) * 12;
            const playerDist = gameStateRef.current.distanceTraveled;
            const gap = playerDist - r.distance;
            const rubberBand = gap > 300 ? Math.min((gap - 300) * 0.04, 25) : 0;
            const liveSpd = Math.max(80, baseSpd + fluctuations + rubberBand);
            const deltaM = (liveSpd / 3.6) * (dt / 1000);
            return { ...r, speed: liveSpd, distance: Math.min(r.distance + deltaM, gameStateRef.current.settings.totalDistance), engineRpm: Math.round(11000 + fluctuations * 250) };
          }
        });

        const sortedCurrentRacers = [...gameStateRef.current.racers].sort((a,b) => b.distance - a.distance);
        const playerLiveRank = sortedCurrentRacers.findIndex(rd => rd.isPlayer) + 1;
        const totalRacerCount = sortedCurrentRacers.length;

        if (commentatorStateRef.current.currentPostRank !== playerLiveRank && commentatorStateRef.current.currentPostRank !== 0) {
          if (playerLiveRank < commentatorStateRef.current.currentPostRank) {
            if (timestamp - commentatorStateRef.current.lastRankUpTime > 4200) {
              const climbQuotes = [`Superb overtake! P${playerLiveRank} of ${totalRacerCount}!`, `Slicing past! Into position P${playerLiveRank}!`, `Power delivery! Rider reclaims P${playerLiveRank}!`];
              triggerCommentaryRef.current(climbQuotes[Math.floor(Math.random() * climbQuotes.length)], 'rank');
              commentatorStateRef.current.lastRankUpTime = timestamp;
            }
          } else {
            if (timestamp - commentatorStateRef.current.lastRankDownTime > 4200) {
              const dropQuotes = [`Slipping to P${playerLiveRank}!`, `Lost position! Back to P${playerLiveRank}!`];
              triggerCommentaryRef.current(dropQuotes[Math.floor(Math.random() * dropQuotes.length)], 'rank');
              commentatorStateRef.current.lastRankDownTime = timestamp;
            }
          }
        }
        commentatorStateRef.current.currentPostRank = playerLiveRank;

        if (gameStateRef.current.playerSpeed >= 234.0 && timestamp - commentatorStateRef.current.lastTopSpeedTime > 8500) {
          triggerCommentaryRef.current(`Blistering ${Math.round(gameStateRef.current.playerSpeed)} km/h!`, 'speed');
          commentatorStateRef.current.lastTopSpeedTime = timestamp;
        }
        if (alignmentScore > 86 && timestamp - commentatorStateRef.current.lastRedlineTime > 12000) {
          triggerCommentaryRef.current('Perfect lane sync! Speed boost active!', 'redline');
          commentatorStateRef.current.lastRedlineTime = timestamp;
        }
      }

      if (!isAudioMuted && gameStateRef.current.status === 'racing') {
        engineSynthRef.current?.start();
        engineSynthRef.current?.update(rpm, alignmentScore);
      } else {
        engineSynthRef.current?.stop();
      }

      if (gameStateRef.current.status === 'racing' && gameStateRef.current.playerSpeed > 10) {
        if (Math.random() < 0.42) {
          particles.push({ x: playerRenderX + 16 + (Math.random() - 0.5) * 4, y: playerActualY + 6, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, alpha: 1.0, size: Math.random() * 2.8 + 1.2, color: alignmentScore > 80 ? '#00f0ff' : 'rgba(239, 68, 68, 0.82)' });
        }
      }
      particles.forEach((p, idx) => {
        p.x += p.vx; p.y += p.vy; p.alpha -= 0.032; p.size += 0.12;
        if (p.alpha <= 0) { particles.splice(idx, 1); return; }
        ctx.fillStyle = p.color; ctx.globalAlpha = p.alpha;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1.0;
      });

      ctx.save();
      const underglowRadius = 55 + Math.sin(timestamp * 0.012) * 6 + (rpm / 16000) * 10;
      const activeUnderglow = ctx.createRadialGradient(playerRenderX, playerActualY + 18, 2, playerRenderX, playerActualY + 18, underglowRadius);
      if (alignmentScore > 82) {
        activeUnderglow.addColorStop(0, 'rgba(34, 197, 94, 0.7)'); activeUnderglow.addColorStop(0.4, 'rgba(6, 182, 212, 0.25)'); activeUnderglow.addColorStop(1, 'rgba(0,0,0,0)');
      } else if (alignmentScore > 45) {
        activeUnderglow.addColorStop(0, 'rgba(251, 191, 36, 0.5)'); activeUnderglow.addColorStop(0.5, 'rgba(251, 191, 36, 0.15)'); activeUnderglow.addColorStop(1, 'rgba(0,0,0,0)');
      } else {
        activeUnderglow.addColorStop(0, 'rgba(239, 68, 68, 0.6)'); activeUnderglow.addColorStop(0.5, 'rgba(239, 68, 68, 0.2)'); activeUnderglow.addColorStop(1, 'rgba(0,0,0,0)');
      }
      ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = activeUnderglow;
      ctx.beginPath(); ctx.arc(playerRenderX, playerActualY + 18, underglowRadius, 0, Math.PI * 2); ctx.fill(); ctx.restore();

      ctx.save(); ctx.globalCompositeOperation = 'screen';
      const headlightIntensity = 0.55 + (gameStateRef.current.engineRpm / 16000) * 0.45;
      const lightX = playerRenderX; const lightY = playerActualY - 14;
      const coneGradient = ctx.createLinearGradient(0, lightY, 0, horizonY);
      if (isNight) {
        coneGradient.addColorStop(0, `rgba(224, 242, 254, ${0.35 * headlightIntensity})`); coneGradient.addColorStop(1, 'rgba(6, 182, 212, 0)');
      } else {
        coneGradient.addColorStop(0, `rgba(224, 242, 254, ${0.25 * headlightIntensity})`); coneGradient.addColorStop(1, 'rgba(99, 102, 241, 0)');
      }
      ctx.fillStyle = coneGradient; ctx.beginPath();
      ctx.moveTo(lightX - 8, lightY); ctx.lineTo(lightX - 45, horizonY + 20);
      ctx.lineTo(lightX + 45, horizonY + 20); ctx.lineTo(lightX + 8, lightY); ctx.closePath(); ctx.fill(); ctx.restore();

      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath(); ctx.ellipse(playerRenderX, canvas.height, 90, 18, 0, 0, Math.PI * 2); ctx.fill();

      // Draw bike
      ctx.save();
      const bikeY = canvas.height - 60;
      ctx.translate(playerRenderX, bikeY); ctx.rotate(0); ctx.scale(1.35, 1.35);

      const shadowGlow = ctx.createRadialGradient(0, 18, 1, 0, 18, 52);
      shadowGlow.addColorStop(0, 'rgba(255, 0, 127, 0.45)'); shadowGlow.addColorStop(0.35, 'rgba(168, 85, 247, 0.18)'); shadowGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shadowGlow; ctx.beginPath(); ctx.ellipse(0, 18, 48, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)'; ctx.beginPath(); ctx.ellipse(0, 18, 28, 6, 0, 0, Math.PI * 2); ctx.fill();

      const throttleActive = keysPressedRef.current['w'] || keysPressedRef.current['arrowup'];
      const hoverPulse = Math.sin(timestamp * 0.08) * 1.8;
      ctx.save(); ctx.translate(0, 3 + hoverPulse);
      const casingGrad = ctx.createLinearGradient(-18, -14, 18, 14);
      casingGrad.addColorStop(0, '#1e293b'); casingGrad.addColorStop(0.5, '#0f172a'); casingGrad.addColorStop(1, '#020617');
      ctx.fillStyle = casingGrad; ctx.beginPath(); ctx.roundRect(-18, -14, 36, 28, 8); ctx.fill();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.save(); ctx.shadowBlur = throttleActive ? 22 : 12; ctx.shadowColor = '#00f0ff';
      const coilGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 11);
      coilGrad.addColorStop(0, '#00f0ff'); coilGrad.addColorStop(0.5, '#0369a1'); coilGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = coilGrad; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.0;
      const fluxRotation = (timestamp * (throttleActive ? 0.18 : 0.06)) % (Math.PI * 2);
      for (let s = 0; s < 4; s++) {
        const segAngle = fluxRotation + s * (Math.PI / 2);
        ctx.beginPath(); ctx.arc(0, 0, 7.5, segAngle, segAngle + 0.5); ctx.stroke();
      }
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.strokeStyle = throttleActive ? 'rgba(0, 240, 255, 0.45)' : 'rgba(0, 240, 255, 0.22)'; ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
      const nodeColors2 = ['#ff007f', '#00f0ff'];
      for (let nd = 0; nd < 4; nd++) {
        const nAngle = nd * (Math.PI / 2) + (timestamp * 0.02);
        ctx.fillStyle = nodeColors2[nd % 2]; ctx.beginPath(); ctx.arc(Math.cos(nAngle) * 14, Math.sin(nAngle) * 14, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      ctx.save(); ctx.globalCompositeOperation = 'screen';
      ctx.shadowBlur = throttleActive ? 30 : 15; ctx.shadowColor = '#00f0ff';
      const thrustGrad = ctx.createLinearGradient(0, 10, 0, 36);
      thrustGrad.addColorStop(0, throttleActive ? 'rgba(0, 240, 255, 0.85)' : 'rgba(0, 240, 255, 0.42)');
      thrustGrad.addColorStop(0.4, throttleActive ? 'rgba(165, 56, 248, 0.6)' : 'rgba(165, 56, 248, 0.28)');
      thrustGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = thrustGrad; ctx.beginPath();
      ctx.moveTo(-12, 10); ctx.lineTo(-32, 38); ctx.lineTo(32, 38); ctx.lineTo(12, 10); ctx.closePath(); ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#ff007f'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-16, -42); ctx.lineTo(0, -32); ctx.lineTo(16, -42);
      ctx.moveTo(-10, -38); ctx.lineTo(-10, -20); ctx.moveTo(10, -38); ctx.lineTo(10, -20); ctx.stroke();

      const tailGrad = ctx.createLinearGradient(-26, -60, 26, -30);
      tailGrad.addColorStop(0, '#050408'); tailGrad.addColorStop(0.35, '#1e082f'); tailGrad.addColorStop(0.65, '#35011d'); tailGrad.addColorStop(1, '#050408');
      ctx.fillStyle = tailGrad; ctx.beginPath();
      ctx.moveTo(-24, -46); ctx.lineTo(24, -46); ctx.lineTo(19, -82); ctx.lineTo(-19, -82); ctx.closePath(); ctx.fill();

      const isBraking2 = keysPressedRef.current['s'] || keysPressedRef.current['arrowdown'];
      ctx.save(); ctx.shadowBlur = isBraking2 ? 18 : 8; ctx.shadowColor = '#ff003c';
      ctx.fillStyle = isBraking2 ? '#ff1e4b' : '#b90022';
      [[-11,-80],[-7.3,-78],[-3.6,-76],[0,-74.5],[3.6,-76],[7.3,-78],[11,-80]].forEach(([bx, by]) => {
        ctx.beginPath(); ctx.arc(bx, by, isBraking2 ? 2.4 : 1.7, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();

      ctx.save(); ctx.translate(0, -142);
      ctx.fillStyle = 'rgba(2, 1, 6, 0.65)'; ctx.strokeStyle = 'rgba(255, 0, 127, 0.85)'; ctx.lineWidth = 1.6;
      ctx.shadowBlur = 10; ctx.shadowColor = 'rgba(255, 0, 127, 0.65)';
      ctx.beginPath(); ctx.roundRect(-34, -22, 68, 44, 7); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 17px monospace'; ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(speed)}`, 0, -2);
      ctx.fillStyle = '#00f0ff'; ctx.font = '800 6.5px monospace'; ctx.fillText('KM/H SPRINT', 0, 6);
      ctx.fillStyle = '#ff007f'; ctx.font = '900 8.5px monospace'; ctx.fillText(`GEAR G${gear}`, 0, 15);
      ctx.restore();

      ctx.restore(); // end bike

      if (gameStateRef.current.status === 'racing') {
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = alignmentScore > 82 ? '#00ffff' : alignmentScore > 45 ? '#fbbf24' : '#ef4444';
        ctx.lineWidth = alignmentScore > 82 ? 3.5 : 1.5; ctx.shadowBlur = 10; ctx.shadowColor = ctx.strokeStyle;
        ctx.beginPath(); ctx.moveTo(playerRenderX, playerActualY - 14);
        const electricSteps = 5;
        for (let s = 1; s <= electricSteps; s++) {
          const ratio = s / electricSteps;
          const currentTargetX = playerRenderX + (targetTrackXOfPlayer - playerRenderX) * ratio;
          const noiseX = (Math.random() - 0.5) * 8 * (1 - ratio);
          ctx.lineTo(currentTargetX + noiseX, playerActualY - 14 + (playerActualY + 20 - (playerActualY - 14)) * ratio + (Math.random() - 0.5) * 5);
        }
        ctx.stroke(); ctx.restore();
      }

      ctx.strokeStyle = alignmentScore > 82 ? '#00ffff' : alignmentScore > 45 ? '#fbbf24' : '#ef4444';
      ctx.lineWidth = 1.8; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(targetTrackXOfPlayer, playerActualY + 20, 22, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = alignmentScore > 82 ? '#00ffff' : '#cbd5e1'; ctx.font = 'bold 9px monospace';
      ctx.fillText(`${alignmentScore}% SYNC`, targetTrackXOfPlayer + 26, playerActualY + 23);

      gameStateRef.current.racers.forEach((r) => {
        if (r.isPlayer) return;
        const meterDiff = r.distance - gameStateRef.current.distanceTraveled;
        const competitorP = 0.82 + (meterDiff * 0.0028);
        if (competitorP > 0.05 && competitorP < 1.05) {
          const curveFactor = Math.pow(competitorP, 1.8);
          const compRoadCenterX = horizonX + Math.sin(lightWaveOffset + competitorP * 3.4) * (canvas.width * 0.22) * curveFactor;
          const idHash = r.id === 'racer_1' ? -0.22 : r.id === 'racer_2' ? 0.24 : -0.05;
          const compW = roadWidthHorizon + (roadWidthBottom - roadWidthHorizon) * competitorP;
          const compX = compRoadCenterX + idHash * compW;
          const compY = horizonY + competitorP * (canvas.height - horizonY);
          const compScale = competitorP * 0.82;

          if (Math.abs(meterDiff) < 5.8 && Math.abs(compX - playerRenderX) < 42 && gameStateRef.current.playerSpeed > 90) {
            if (timestamp - commentatorStateRef.current.lastNearMissTime > 4500) {
              triggerCommentaryRef.current(`Near miss with ${r.name}!`, 'near-miss');
              commentatorStateRef.current.lastNearMissTime = timestamp;
            }
          }

          ctx.save(); ctx.translate(compX, compY); ctx.scale(compScale, compScale);
          ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(0, 10, 16, 4, 0, 0, Math.PI*2); ctx.fill();
          if (meterDiff > 0) {
            ctx.fillStyle = '#0a0a0c'; ctx.beginPath(); ctx.roundRect(-6, 0, 12, 11, 3); ctx.fill();
            ctx.fillStyle = r.color; ctx.beginPath(); ctx.moveTo(-10, -9); ctx.lineTo(10, -9); ctx.lineTo(7, 3); ctx.lineTo(-7, 3); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#ff1d3f'; ctx.shadowBlur = 6; ctx.shadowColor = '#ff1d3f';
            ctx.beginPath(); ctx.arc(-3, -7, 1.5, 0, Math.PI * 2); ctx.arc(3, -7, 1.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
            ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(0, -14, 5.5, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = '#0a0a0c'; ctx.beginPath(); ctx.roundRect(-5, 0, 10, 11, 3); ctx.fill();
            ctx.fillStyle = r.color; ctx.beginPath(); ctx.moveTo(-10, -9); ctx.lineTo(10, -9); ctx.lineTo(5, 5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#ffffff'; ctx.shadowBlur = 10; ctx.shadowColor = '#ffffff';
            ctx.beginPath(); ctx.arc(-4, -6, 2, 0, Math.PI * 2); ctx.arc(4, -6, 2, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
            ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0, -14, 5.5, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
          ctx.font = 'bold 8px monospace'; ctx.fillStyle = '#cbd5e1'; ctx.textAlign = 'center';
          ctx.fillText(r.name.split(' ')[0], compX, compY - 22 * compScale);
        }
      });

      ctx.restore(); // close camera ctx

      if (curSpeed > 80) {
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        const blurAlpha = Math.min(0.42, (curSpeed - 80) / 160.0);
        ctx.strokeStyle = `rgba(32, 220, 255, ${blurAlpha * 0.38})`; ctx.lineWidth = 1.15;
        const numLines = Math.floor(8 + speedPct * 12);
        for (let sl = 0; sl < numLines; sl++) {
          const ang = (sl / numLines) * Math.PI * 2;
          const startR = canvas.width * 0.38; const endR = canvas.width * 0.54;
          const offsetCycle = (timestamp * 0.015 + sl * 4) % (endR - startR);
          const r1 = startR + offsetCycle; const r2 = Math.min(canvas.width * 0.65, r1 + 35 * speedPct);
          const sx = canvas.width/2 + Math.cos(ang) * r1; const sy = horizonY + Math.sin(ang) * r1 * 0.6;
          const ex = canvas.width/2 + Math.cos(ang) * r2; const ey = horizonY + Math.sin(ang) * r2 * 0.6;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        }
        ctx.restore();
      }

      if (gameStateRef.current.weather === 'rain') {
        ctx.save();
        ctx.strokeStyle = isNight ? 'rgba(34, 211, 238, 0.45)' : 'rgba(99, 102, 241, 0.35)'; ctx.lineWidth = 1.35;
        raindrops.forEach(drop => {
          ctx.beginPath(); ctx.moveTo(drop.x, drop.y);
          const angleX = drop.speedX - (gameStateRef.current.playerSteeringY * 0.08);
          ctx.lineTo(drop.x + angleX * 1.05, drop.y + drop.speedY * 1.05); ctx.stroke();
        });
        ctx.restore();
      }

      if (pointerRef.current.isActive) {
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        const ptX = pointerRef.current.x; const ptY = pointerRef.current.y;
        ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ptX, ptY, 22 + Math.sin(timestamp * 0.015) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(34, 211, 238, 0.45)'; ctx.beginPath(); ctx.arc(ptX, ptY, 6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Race completion
      if (gameStateRef.current.distanceTraveled >= gameStateRef.current.settings.totalDistance) {
        setRaceStatus('finished');
        gameStateRef.current.status = 'finished';
        setRacers(gameStateRef.current.racers);
        engineSynthRef.current?.stop();
        setCommentary(null);
        const sorted = [...gameStateRef.current.racers].sort((a, b) => b.distance - a.distance);
        const rank = sorted.findIndex(r => r.isPlayer) + 1;
        setFinalRank(rank);
        setBestTime(prev => (prev === null || raceTime < prev) ? raceTime : prev);
      }

      gameLoopTime++;
      animationFrameId = requestAnimationFrame(gameTick);
    };

    animationFrameId = requestAnimationFrame(gameTick);
    return () => { cancelAnimationFrame(animationFrameId); resizeObserver.disconnect(); };
  }, [isAudioMuted]);

  const startCountdown = () => {
    if (raceStatus === 'finished') resetGame();
    setCountdown(3);
    setRaceStatus('countdown');
    gameStateRef.current.status = 'countdown';
    if (!isAudioMuted) engineSynthRef.current?.start();
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      setRaceStatus('racing');
      gameStateRef.current.status = 'racing';
      gameStateRef.current.playerTargetSpeed = 125.0;
      const startQuotes = ["Engines screaming! Go!", "All systems clear — launch!", "Neon road is yours!"];
      triggerCommentary(startQuotes[Math.floor(Math.random() * startQuotes.length)], 'start');
      return;
    }
    const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const resetGame = () => {
    setRaceStatus('idle');
    gameStateRef.current.status = 'idle';
    gameStateRef.current.playerSpeed = 0;
    gameStateRef.current.playerTargetSpeed = 0;
    gameStateRef.current.distanceTraveled = 0;
    gameStateRef.current.trackXScroll = 0;
    gameStateRef.current.nitroCount = 3;
    setPlayerSteeringY(0); setTargetSteeringY(0); setStamina(100);
    setNitroCount(3); setNitroCooldown(false); setRaceTime(0);
    engineSynthRef.current?.stop();
    commentatorStateRef.current = { lastNearMissTime: 0, lastRankUpTime: 0, lastRankDownTime: 0, lastTopSpeedTime: 0, lastRedlineTime: 0, currentPostRank: 2, hasTriggeredTopSpeed: false };
    setCommentary(null);
    setRacers([
      { id: 'player', name: 'ZX-Custom (EV-X)', avatar: '🏍️', color: '#ff007f', speed: 0, targetSpeed: 0, distance: 0, rank: 2, isPlayer: true, lightAlignment: 100, engineRpm: 1350 },
      { id: 'racer_1', name: 'D3-SYS Cyclone', avatar: '🤖', color: '#00e5ff', speed: 0, targetSpeed: 0, distance: 12, rank: 1, isPlayer: false, lightAlignment: 0, engineRpm: 1350 },
      { id: 'racer_2', name: 'EVX CyberPhantom', avatar: '🧬', color: '#a855f7', speed: 0, targetSpeed: 0, distance: -8, rank: 3, isPlayer: false, lightAlignment: 0, engineRpm: 1350 },
      { id: 'racer_3', name: 'Brembo Interceptor', avatar: '🦊', color: '#fbbf24', speed: 0, targetSpeed: 0, distance: -20, rank: 4, isPlayer: false, lightAlignment: 0, engineRpm: 1350 },
    ]);
  };

  const isLowLightTheme = settings.isLowLightTheme;
  const liveRank = [...racers].sort((a,b) => b.distance - a.distance).findIndex(r => r.isPlayer) + 1;

  return (
    <div id="app-container" className={`min-h-screen font-sans flex flex-col transition-colors duration-300 ${isLowLightTheme ? 'bg-slate-950 text-slate-100' : 'bg-slate-900 text-slate-100'}`}>
      
      {/* Nav */}
      <nav className="z-20 flex items-center justify-between px-6 py-4 bg-slate-900/60 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-green-600 rounded-xl flex items-center justify-center shadow-lg shadow-green-500/20">
            <Flame className="w-6 h-6 text-white animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-[0.2em] text-green-400 font-semibold font-mono">SUPERSPEED SERIES</span>
            <h1 className="text-xl font-black tracking-tight flex items-center gap-2">
              MIDNIGHT HIGHWAY <span className="text-xs bg-green-950 text-green-400 border border-green-800 px-2 py-0.5 rounded font-mono">399cc</span>
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-center hidden md:block border-r border-white/10 pr-4">
            <span className="text-[9px] uppercase tracking-widest text-slate-400 block font-mono">Time</span>
            <span className="text-xs font-mono font-bold text-cyan-400 flex items-center gap-1"><Clock className="w-3 h-3" /> {currentTime}</span>
          </div>
          <button onClick={() => setIsAudioMuted(!isAudioMuted)}
            className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-mono font-bold transition-all ${!isAudioMuted ? 'bg-green-500 text-black border-green-400' : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-100'}`}>
            {isAudioMuted ? <><VolumeX className="w-4 h-4 text-rose-400" /><span className="hidden sm:inline">Sound</span></> : <><Volume2 className="w-4 h-4 text-black animate-bounce" /><span className="hidden sm:inline">Sound On</span></>}
          </button>
          <div className="flex items-center gap-2 bg-slate-800/80 p-1.5 rounded-full border border-slate-700">
            <button onClick={() => setSettings(s => ({ ...s, isLowLightTheme: false }))} className={`p-1.5 rounded-full transition-all ${!isLowLightTheme ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}><Sun className="w-4 h-4" /></button>
            <button onClick={() => setSettings(s => ({ ...s, isLowLightTheme: true }))} className={`p-1.5 rounded-full transition-all ${isLowLightTheme ? 'bg-green-500 text-black' : 'text-slate-400 hover:text-slate-200'}`}><Moon className="w-4 h-4" /></button>
          </div>
        </div>
      </nav>

      {/* Main grid */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left: game canvas */}
        <div className="lg:col-span-2 flex flex-col gap-4">

          {isAudioMuted && (
            <div className="bg-slate-900/60 border border-slate-800 px-4 py-2.5 rounded-xl flex items-center gap-3">
              <VolumeX className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="text-xs text-slate-400">Engine audio is off — hit <strong className="text-slate-200">Sound</strong> in the top bar to enable.</span>
            </div>
          )}

          <div ref={containerRef} id="highway-canvas"
            className={`relative w-full rounded-2xl border border-slate-800 overflow-hidden bg-slate-950 shadow-2xl transition-all duration-300 ${isFullscreen ? 'h-screen rounded-none border-none' : 'h-[28rem]'}`}>
            
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block touch-none cursor-crosshair select-none"
              onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp} />

            <button onClick={toggleFullscreen}
              className="absolute bottom-4 right-4 z-40 p-2.5 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-slate-700 text-slate-300 hover:text-white transition-all shadow-xl flex items-center gap-1.5 backdrop-blur-md text-xs font-mono uppercase tracking-wider">
              {isFullscreen ? <><Minimize2 className="w-4 h-4 text-pink-500" /><span className="hidden sm:inline">Exit</span></> : <><Maximize2 className="w-4 h-4 text-cyan-400" /><span className="hidden sm:inline">Fullscreen</span></>}
            </button>

            {/* HUD — only while racing */}
            {raceStatus === 'racing' && (
              <div className="absolute inset-x-0 top-3 px-4 flex justify-between pointer-events-none">
                <div className="flex flex-col gap-1 bg-slate-950/85 backdrop-blur-md px-3 py-2 rounded-lg border border-slate-800">
                  <span className="text-[9px] text-slate-400 font-mono">Lane sync</span>
                  <span className={`text-sm font-black font-mono ${gameStateRef.current.lightAlignment > 80 ? 'text-green-400' : gameStateRef.current.lightAlignment > 45 ? 'text-amber-400' : 'text-red-400'}`}>
                    {gameStateRef.current.lightAlignment > 80 ? '⚡ SYNCED' : `${gameStateRef.current.lightAlignment}%`}
                  </span>
                </div>
                <div className="flex flex-col gap-1 bg-slate-950/85 backdrop-blur-md px-3 py-2 rounded-lg border border-slate-800 text-center">
                  <span className="text-[9px] text-slate-400 font-mono">Nitro</span>
                  <div className="flex gap-1 justify-center">
                    {[0,1,2].map(i => <div key={i} className={`w-4 h-2 rounded-sm ${i < nitroCount ? 'bg-pink-500' : 'bg-slate-700'}`} />)}
                  </div>
                  <span className="text-[8px] text-slate-500 font-mono">N key</span>
                </div>
                <div className="flex flex-col gap-1 bg-slate-950/85 backdrop-blur-md px-3 py-2 rounded-lg border border-slate-800 text-right">
                  <span className="text-[9px] text-slate-400 font-mono">Time</span>
                  <span className="text-sm font-black font-mono text-cyan-400">
                    {Math.floor(raceTime / 60)}:{String(raceTime % 60).padStart(2, '0')}
                  </span>
                </div>
              </div>
            )}

            {/* Commentary toast */}
            <AnimatePresence>
              {commentary && raceStatus !== 'finished' && (
                <motion.div key={commentary.id} initial={{ opacity: 0, y: -45, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -15, scale: 0.95 }} transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                  className="absolute inset-x-0 top-[4.5rem] z-40 mx-auto max-w-[85%] md:max-w-lg pointer-events-none flex justify-center">
                  <div className="flex flex-col gap-1 px-4 py-2.5 rounded-xl backdrop-blur-md bg-slate-950/90 border border-pink-500/30 relative overflow-hidden shadow-xl w-full">
                    <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-pink-500 via-purple-500 to-cyan-400 animate-pulse" />
                    <div className="flex items-center gap-2">
                      <Radio className="w-3.5 h-3.5 text-pink-400 animate-pulse" />
                      <span className="text-[9px] uppercase tracking-wider text-pink-400 font-bold font-mono">Live Commentary</span>
                    </div>
                    <p className="text-xs text-slate-100 font-sans pt-1 pl-1">"{commentary.text}"</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Countdown */}
            <AnimatePresence>
              {countdown !== null && (
                <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm z-30">
                  <span className="text-xs font-mono font-bold tracking-[0.3em] text-cyan-400 animate-pulse mb-4 uppercase">Get ready</span>
                  <motion.span key={countdown} initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260 }}
                    className="text-9xl font-mono font-black text-fuchsia-400 drop-shadow-[0_0_20px_#d946ef]">
                    {countdown}
                  </motion.span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Finish modal */}
            <AnimatePresence>
              {raceStatus === 'finished' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/92 backdrop-blur-md z-30 px-6 text-center">
                  <Award className={`w-14 h-14 animate-bounce mb-3 ${finalRank === 1 ? 'text-yellow-400' : finalRank === 2 ? 'text-slate-300' : 'text-amber-600'}`} />
                  <h3 className="text-2xl font-black text-white mb-1">
                    {finalRank === 1 ? '🏆 Victory!' : finalRank === 2 ? '2nd Place' : finalRank === 3 ? '3rd Place' : '4th Place'}
                  </h3>
                  <p className="text-slate-400 text-xs font-mono mb-4">P{finalRank} / 4 · {raceDistance}m completed</p>
                  <div className="grid grid-cols-2 gap-3 mb-6 w-full max-w-xs">
                    <div className="bg-slate-900 rounded-xl p-3 border border-slate-800">
                      <span className="text-[10px] text-slate-500 font-mono block">Time</span>
                      <span className="text-lg font-mono font-black text-cyan-400">{Math.floor(raceTime / 60)}:{String(raceTime % 60).padStart(2, '0')}</span>
                    </div>
                    <div className="bg-slate-900 rounded-xl p-3 border border-slate-800">
                      <span className="text-[10px] text-slate-500 font-mono block">Best</span>
                      <span className="text-lg font-mono font-black text-green-400">{bestTime !== null ? `${Math.floor(bestTime / 60)}:${String(bestTime % 60).padStart(2, '0')}` : '--:--'}</span>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={resetGame} className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold font-mono text-xs uppercase">Menu</button>
                    <button onClick={startCountdown} className="px-5 py-2 bg-green-500 hover:bg-green-400 text-black font-extrabold rounded-xl text-xs uppercase shadow-lg shadow-green-500/20">Race Again</button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Start screen */}
            {raceStatus === 'idle' && (
              <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-6 text-center z-20">
                <div className="max-w-sm w-full bg-slate-900/90 rounded-2xl border border-slate-800 p-6 shadow-2xl">
                  <Flame className="w-10 h-10 text-pink-500 mx-auto mb-3 animate-pulse" />
                  <h3 className="text-2xl font-black text-white mb-1">MIDNIGHT HIGHWAY</h3>
                  <p className="text-xs text-slate-400 font-mono mb-5">Stay on the neon line · Go fast · Beat your rivals</p>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 mb-5 text-left">
                    <div className="bg-slate-800/60 rounded-lg p-2.5"><span className="text-cyan-400 font-bold block mb-1">Throttle</span><span>W / ↑ to accelerate</span></div>
                    <div className="bg-slate-800/60 rounded-lg p-2.5"><span className="text-amber-400 font-bold block mb-1">Brake</span><span>S / ↓ or Space</span></div>
                    <div className="bg-slate-800/60 rounded-lg p-2.5"><span className="text-green-400 font-bold block mb-1">Steer</span><span>A / D or ← →</span></div>
                    <div className="bg-slate-800/60 rounded-lg p-2.5"><span className="text-pink-400 font-bold block mb-1">Nitro ×3</span><span>N key — use wisely</span></div>
                  </div>
                  {bestTime !== null && (
                    <div className="mb-4 text-xs text-slate-400 font-mono bg-slate-800/40 rounded-lg px-3 py-2">
                      Best time: <span className="text-green-400 font-bold">{Math.floor(bestTime / 60)}:{String(bestTime % 60).padStart(2, '0')}</span>
                    </div>
                  )}
                  <button onClick={startCountdown} className="w-full py-3.5 bg-green-500 hover:bg-green-400 text-black font-black text-sm uppercase rounded-xl transition-all shadow-lg shadow-green-500/20 active:scale-95">
                    Start Race
                  </button>
                  <span className="text-[10px] text-slate-600 font-mono mt-2 block">Press W or ↑ to launch instantly</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: telemetry */}
        <div className="flex flex-col gap-6">
          <div className={`p-5 rounded-2xl border ${isLowLightTheme ? 'bg-slate-950/80 border-green-950 shadow-xl' : 'bg-slate-900/60 border-slate-700'}`}>
            <h2 className="text-xs font-mono font-bold tracking-wider text-green-400 uppercase mb-4 pb-2 border-b border-white/5 flex items-center justify-between">
              <span>Telemetry</span>
              <span className="text-[9px] text-slate-400">P{liveRank} / 4</span>
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-900/60 border border-slate-800">
                <span className="text-[10px] uppercase font-bold tracking-widest text-green-400 mb-1">Speed</span>
                <div className="text-3xl font-mono font-black text-white">{gameStateRef.current.playerSpeed.toFixed(1)}</div>
                <span className="text-[9px] text-slate-500 font-mono">KM/H</span>
              </div>
              <div className="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-900/60 border border-slate-800">
                <span className="text-[10px] uppercase font-bold tracking-widest text-green-400 mb-1">Distance</span>
                <div className="text-3xl font-mono font-black text-white">{gameStateRef.current.distanceTraveled.toFixed(0)}</div>
                <span className="text-[9px] text-slate-500 font-mono">METERS</span>
              </div>
            </div>
            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                <span className="text-[11px] font-mono text-slate-400 uppercase font-bold">Gear</span>
                <span className="text-lg font-mono font-black text-green-400 bg-green-950 border border-green-800 px-3 py-0.5 rounded">G{playerGear}</span>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-[10px] font-mono">
                  <span className="text-slate-400">RPM</span>
                  <span className="text-green-400 font-bold">{playerRpm.toLocaleString()}</span>
                </div>
                <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden relative">
                  <div className={`h-full transition-all duration-100 ${playerRpm > 12000 ? 'bg-rose-500' : playerRpm > 7500 ? 'bg-green-400' : 'bg-cyan-400'}`} style={{ width: `${(playerRpm / 16000) * 100}%` }} />
                  <div className="absolute right-0 top-0 bottom-0 w-1/5 border-l border-dashed border-red-500/50 bg-red-500/5" />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-[10px] font-mono">
                  <span className="text-slate-400">Stamina</span>
                  <span className="text-cyan-400 font-bold">{Math.round(stamina)}%</span>
                </div>
                <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all duration-300 ${stamina > 70 ? 'bg-fuchsia-500' : stamina > 35 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${stamina}%` }} />
                </div>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400 font-mono">
              <span className="flex items-center gap-1.5 font-bold"><CloudRain className="w-3.5 h-3.5 text-cyan-400" /> Weather:</span>
              <div className="flex bg-slate-900 rounded p-1 border border-slate-700/80 gap-1">
                <button onClick={() => setWeather('clear')} className={`px-2.5 py-0.5 rounded text-[10px] uppercase font-bold transition-all ${weather === 'clear' ? 'bg-cyan-500 text-black' : 'text-slate-400 hover:text-slate-200'}`}>Clear</button>
                <button onClick={() => setWeather('rain')} className={`px-2.5 py-0.5 rounded text-[10px] uppercase font-bold transition-all ${weather === 'rain' ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-slate-200'}`}>Rain</button>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-col gap-2 text-xs text-slate-400 font-mono">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold"><Video className="w-3.5 h-3.5 text-pink-400" /> Camera:</span>
                <div className="flex bg-slate-900 rounded p-1 border border-slate-700/80 gap-1">
                  <button onClick={() => setCameraAngle('cinematic')} className={`px-2 py-0.5 rounded text-[9px] uppercase font-bold transition-all ${cameraAngle === 'cinematic' ? 'bg-pink-500 text-white' : 'text-slate-400 hover:text-slate-200'}`}>Cine</button>
                  <button onClick={() => setCameraAngle('low-angle')} className={`px-2 py-0.5 rounded text-[9px] uppercase font-bold transition-all ${cameraAngle === 'low-angle' ? 'bg-cyan-500 text-black' : 'text-slate-400 hover:text-slate-200'}`}>Low</button>
                  <button onClick={() => setCameraAngle('warp')} className={`px-2 py-0.5 rounded text-[9px] uppercase font-bold transition-all ${cameraAngle === 'warp' ? 'bg-amber-500 text-black' : 'text-slate-400 hover:text-slate-200'}`}>Warp</button>
                </div>
              </div>
              <div className="flex items-center justify-between mt-1 pt-1 border-t border-slate-800/40">
                <span className="flex items-center gap-1.5 font-bold"><Sparkles className="w-3.5 h-3.5 text-amber-400" /> RT Reflections:</span>
                <button onClick={() => setRaytraced(r => !r)}
                  className={`px-2.5 py-0.5 rounded text-[9px] uppercase font-extrabold transition-all border ${raytraced ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white border-amber-500' : 'bg-slate-900 text-slate-500 border-slate-700 hover:text-slate-300'}`}>
                  {raytraced ? '● On' : '○ Off'}
                </button>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>Track:</span>
              <select disabled={raceStatus === 'racing' || raceStatus === 'countdown'} value={raceDistance}
                onChange={(e) => { const val = Number(e.target.value); setRaceDistance(val); setSettings(s => ({ ...s, totalDistance: val })); }}
                className="bg-slate-900 text-slate-200 px-2 py-1 rounded border border-slate-700 text-xs font-mono">
                <option value="500">Short (500m)</option>
                <option value="1000">Sprint (1000m)</option>
                <option value="2500">Enduro (2500m)</option>
                <option value="3500">Hyperway (3500m)</option>
                <option value="5000">Grand Prix (5000m)</option>
                <option value="10000">Megalopolis (10000m)</option>
              </select>
            </div>
          </div>

          <div className="flex gap-2">
            {raceStatus === 'racing' ? (
              <button onClick={() => { setRaceStatus('idle'); gameStateRef.current.status = 'idle'; engineSynthRef.current?.stop(); }}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-amber-400 rounded-xl font-bold font-mono text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 border border-slate-700">
                <Pause className="w-4 h-4" /> Pause
              </button>
            ) : (
              <button onClick={startCountdown} disabled={raceStatus === 'countdown'}
                className="flex-1 py-3 px-4 bg-green-500 hover:bg-green-400 text-black rounded-xl font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-green-500/10">
                <Play className="w-4 h-4" /> {raceStatus === 'idle' ? 'Start' : 'Resume'}
              </button>
            )}
            <button onClick={resetGame} className="py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold text-xs uppercase transition-all border border-slate-700" title="Reset">
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-800 text-xs">
            <div className="flex border-b border-slate-800 pb-2 mb-3">
              <button className={`pb-1 px-2 font-bold uppercase tracking-wider ${activeTab === 'play' ? 'text-green-400 border-b-2 border-green-400' : 'text-slate-500'}`} onClick={() => setActiveTab('play')}>Rules</button>
              <button className={`pb-1 px-2 font-bold uppercase tracking-wider ${activeTab === 'diy-guide' ? 'text-green-400 border-b-2 border-green-400' : 'text-slate-500'}`} onClick={() => setActiveTab('diy-guide')}>Specs</button>
            </div>
            {activeTab === 'play' ? (
              <ul className="space-y-2 text-slate-400">
                <li className="flex items-start gap-1.5"><span className="text-green-400 font-bold">•</span><span><strong>Stay on the neon line</strong> for a speed boost and stamina recovery.</span></li>
                <li className="flex items-start gap-1.5"><span className="text-pink-400 font-bold">•</span><span><strong>Use Nitro (N)</strong> at the right moment — only 3 charges per race.</span></li>
              </ul>
            ) : (
              <ul className="space-y-2 text-slate-400">
                <li className="flex items-start gap-1.5"><span className="text-cyan-400 font-bold">•</span><span><strong>399cc Inline-4</strong> engine, redlining at 16,000 RPM across 6 gears.</span></li>
                <li className="flex items-start gap-1.5"><span className="text-cyan-400 font-bold">•</span><span><strong>Web Audio synth</strong> pitch matches real-time RPM and gear changes.</span></li>
              </ul>
            )}
          </div>
        </div>
      </div>

      <footer className="z-10 bg-slate-950/80 backdrop-blur-md border-t border-white/5 py-3 px-6 flex flex-wrap justify-between items-center gap-4 text-xs text-slate-500 font-mono">
        <span>MIDNIGHT HIGHWAY — RACING SIMULATION</span>
        <span>60FPS · NEON HIGHWAY</span>
      </footer>
    </div>
  );
}