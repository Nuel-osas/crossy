import { TweenMax, Linear } from "gsap";
import { BoxGeometry, Group, Mesh, MeshPhongMaterial } from "three";

const SNOWFLAKE_COUNT = 100;
const SPAWN_AREA = { x: 20, y: 15, z: 20 };
const FALL_SPEED_MIN = 2;
const FALL_SPEED_MAX = 5;

export default class Snow {
  mesh: Group;
  parts: Mesh[];
  isRunning: boolean = false;
  snowMaterial: MeshPhongMaterial;

  constructor() {
    this.snowMaterial = new MeshPhongMaterial({
      color: 0xffffff,
      flatShading: true,
      transparent: true,
      opacity: 0.9,
    });

    this.mesh = new Group();
    this.parts = [];

    // Create snowflake particles of varying sizes
    for (let i = 0; i < SNOWFLAKE_COUNT; i++) {
      const size = 0.03 + Math.random() * 0.05;
      const geometry = new BoxGeometry(size, size, size);
      const snowflake = new Mesh(geometry, this.snowMaterial);

      // Initially hide all snowflakes
      snowflake.visible = false;

      this.parts.push(snowflake);
      this.mesh.add(snowflake);
    }
  }

  // Start continuous snowfall
  start = () => {
    if (this.isRunning) return;
    this.isRunning = true;

    // Initialize snowflakes at random positions
    for (let i = 0; i < this.parts.length; i++) {
      this.initSnowflake(this.parts[i], true);
    }
  };

  // Stop snowfall
  stop = () => {
    this.isRunning = false;
    for (const part of this.parts) {
      TweenMax.killTweensOf(part.position);
      TweenMax.killTweensOf(part.rotation);
      part.visible = false;
    }
  };

  // Initialize a single snowflake
  initSnowflake = (snowflake: Mesh, randomizeY: boolean = false) => {
    if (!this.isRunning) return;

    // Random starting position
    const startX = (Math.random() - 0.5) * SPAWN_AREA.x;
    const startY = randomizeY
      ? Math.random() * SPAWN_AREA.y
      : SPAWN_AREA.y + Math.random() * 2;
    const startZ = (Math.random() - 0.5) * SPAWN_AREA.z;

    snowflake.position.set(startX, startY, startZ);
    snowflake.visible = true;

    // Random fall duration
    const fallDuration = FALL_SPEED_MIN + Math.random() * (FALL_SPEED_MAX - FALL_SPEED_MIN);

    // Horizontal drift
    const driftX = (Math.random() - 0.5) * 3;
    const driftZ = (Math.random() - 0.5) * 3;

    // Animate falling
    TweenMax.to(snowflake.position, fallDuration, {
      y: -1,
      x: startX + driftX,
      z: startZ + driftZ,
      ease: Linear.easeNone,
      onComplete: () => {
        // Respawn at top when reaching bottom
        this.initSnowflake(snowflake, false);
      },
    });

    // Gentle rotation while falling
    TweenMax.to(snowflake.rotation, fallDuration, {
      x: Math.random() * Math.PI * 2,
      y: Math.random() * Math.PI * 2,
      z: Math.random() * Math.PI * 2,
      ease: Linear.easeNone,
    });
  };

  // Update mesh position to follow camera/player
  updatePosition = (x: number, z: number) => {
    this.mesh.position.x = x;
    this.mesh.position.z = z;
  };
}
