// A glide changes the velocity entering a fixed physics tick. Rapier still
// owns every collision, moving support, ledge, grapple and landing.
export const FLIGHT_SECONDS = 1.35;
export const GATE_RADIUS = 1.72;

export function createGates(world) {
  const byId = new Map(world.platforms.map(p => [p.id,p]));
  const gates = [];
  for (let i=0; i<world.route.length-1; i+=4) {
    const a = byId.get(world.route[i]), b = byId.get(world.route[i+1]);
    if (a.type === 'pump' || a.type === 'pad' || b.type === 'dump' || b.type === 'finish') continue;
    const dx = b.x-a.x, dz = b.z-a.z, length = Math.hypot(dx,dz);
    const fraction = i===0 ? .69 : .57;
    gates.push({ id: b.id, x: a.x + dx*fraction, z: a.z + dz*fraction,
      y: Math.max(a.y+2.65,b.y+1.68), nx: dx/length, nz: dz/length });
  }
  return gates;
}

// Test the plane intersection, not the current position. Passing above or
// alongside a ring never scores, nor does standing inside one or reversing.
export function crossing(gate, from, to) {
  const d0 = (from.x-gate.x)*gate.nx + (from.z-gate.z)*gate.nz;
  const d1 = (to.x-gate.x)*gate.nx + (to.z-gate.z)*gate.nz;
  if (d0 >= 0 || d1 < 0) return false;
  const t = -d0 / (d1-d0);
  const x = from.x + (to.x-from.x)*t - gate.x;
  const z = from.z + (to.z-from.z)*t - gate.z;
  const y = from.y + (to.y-from.y)*t + .92 - gate.y;
  return x*x + z*z + y*y <= GATE_RADIUS*GATE_RADIUS;
}

export class Flight {
  constructor(world) {
    this.gates = createGates(world);
    this.taken = new Set();
    this.reset();
  }
  reset(keepGates = false) {
    if (!keepGates) this.taken.clear();
    this.open = false;
    this.launched = false;
    this.used = false;
    this.fuel = FLIGHT_SECONDS;
  }
  step(physics, dt, input) {
    const p = physics.player;
    if (p.grounded) {
      this.reset(true);
      this.launched = true;
    }
    const blocked = p.grapple || physics.mantle || input.grapplePressed || input.roll;
    const airborne = !p.grounded && this.launched && physics.coyote <= 0;
    if (blocked) this.open = false;
    const wasOpen = this.open;
    if (airborne && !blocked && input.jumpPressed) {
      if (this.open) {
        this.open = false;
        p.vy = Math.min(-2,p.vy);
        input = { ...input, jumpPressed: false };
      } else if (!this.used && p.vy > -15) {
        this.open = true;
        this.used = true;
        p.vy = Math.max(4.2, p.vy);
      }
    }
    const from = this.open && { x:p.x, y:p.y, z:p.z };
    if (this.open) {
      this.fuel = Math.max(0,this.fuel-dt);
      p.vy = Math.max(-2.65,p.vy);
      // Letting the stick go brakes in mid-air, so small platforms are viable.
      if (Math.hypot(input.x || 0,input.z || 0) < .05) {
        p.vx *= Math.exp(-dt*5);
        p.vz *= Math.exp(-dt*5);
      }
      input = { ...input, jump:true, jumpPressed:false };
    }
    physics.step(dt,input);
    let passed;
    if (from && !p.grounded && !physics.mantle && !p.grapple) {
      for (const gate of this.gates) {
        if (Math.abs(gate.y-p.y)>4 || this.taken.has(gate.id) || !crossing(gate,from,p)) continue;
        this.taken.add(gate.id);
        this.fuel = FLIGHT_SECONDS;
        // A current gives a small, steerable lift. It never teleports the body.
        p.vy = Math.max(p.vy,3.5);
        passed = gate;
        break;
      }
    }
    if (this.fuel<=0 || p.grounded || physics.mantle || p.grapple) this.open = false;
    if (passed) return passed;
    if (!wasOpen && this.open) return 'open';
  }
}
