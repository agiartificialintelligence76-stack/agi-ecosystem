// The moon procession. Hold a note, release on the beat to ride past
// whole turns. Only the velocity is driven, so the normal collision
// solver still owns every landing, bonk, moving platform and recovery.
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);
export function beatAt(index, streak, held) {
  const perfect = .56 + .17 * Math.sin(index*3.74 + 1.3);
  const half = Math.max(.079, .145 - streak*.009 - index*.00008);
  const phase = held * (1.18 + Math.min(streak,6)*.06);
  const marker = 1 - Math.abs(1 - (phase % 2));
  const good = Math.abs(marker-perfect) <= half;
  // The red end launches an unreliable short hop. A careful early
  // release buys one roof. Every third perfect charge wakes a gale.
  const skip = good ? (streak % 3 === 2 ? 4 : 2) : marker > .91 ? 0 : 1;
  return { perfect, half, marker, good, skip };
}

export class Dragon {
  constructor(world, live) {
    const map = new Map(live.map(p => [p.id,p]));
    this.route = world.route.map(id => map.get(id));
    this.index = new Map(this.route.map((p,i)=>[p.id,i]));
    this.reset();
  }
  reset() {
    this.anchor = 0;
    this.spent = false;
    this.best = 0;
    this.hits = 0;
    this.pulse = 0;
    this.ride = null;
    this.streak = 0;
    this.cancel();
  }
  cancel() { this.down = false; this.charge = 0; this.queued = false; }
  press() { if (!this.down) this.down = true; }
  release() { if (this.down) this.queued = true; this.down = false; }
  get beat() { return beatAt(this.anchor, this.streak, this.charge); }
  aim(p, n) {
    // A pad that has dropped away can't be a target. Avoid multi-storey
    // sweeps through the bottom of the next spiral.
    const end = Math.min(this.route.length-1,this.anchor+n);
    for (let i=end; i>this.anchor;i--) {
      const d = this.route[i];
      if (d.active !== false && d.y-p.y<9 && d.y-p.y>-7 && distance(p,d) <= 20) return d;
    }
    return null;
  }
  takeOff(physics, target, beat) {
    const p = physics.player;
    const duration = clamp(distance(p,target)/14, .66, 1.22);
    this.ride = {
      from: {x:p.x,y:p.y,z:p.z}, target, duration, progress:0,
      arch: beat.good ? 3.7 : 2.45, bonus: beat.good,
    };
    this.pulse = .65;
    physics.jumpBuffered = 0;
    physics.coyote = 0;
    this.cancel();
    return { kind: 'launch', perfect:beat.good, distance:this.index.get(target.id)-this.anchor };
  }
  step(physics, dt, buttons, demo=false) {
    const p=physics.player;
    this.pulse = Math.max(0,this.pulse-dt);
    if (p.grounded) this.spent=false;
    if (p.grounded && this.index.has(p.supportId)) this.anchor=this.index.get(p.supportId);
    if (buttons.jumpPressed || buttons.grapplePressed || p.grapple || physics.mantle) {
      this.ride = null;
      this.cancel();
      return;
    }
    let event = null;
    if (!this.ride) {
      if (demo && p.grounded) {
        this.press();
        if(this.beat.good && this.beat.marker>=this.beat.perfect-.016) this.release();
      }
      if (this.down) this.charge += dt;
      if (!this.queued) return;
      const beat=this.beat;
      const target=this.aim(p,beat.skip);
      const reachable = p.grounded || (!this.spent && p.vy > -14 && Math.abs(p.y-this.route[this.anchor].y)<5);
      if(!target || !reachable) {
        this.cancel(); this.streak = 0;
        return {kind:'miss', burnout:beat.skip===0};
      }
      event=this.takeOff(physics,target,beat);
      this.spent=true;
    }
    const r=this.ride;
    r.progress += dt;
    const f=clamp(r.progress/r.duration,0,1);
    const target=r.target;
    const x=r.from.x+(target.x-r.from.x)*f;
    const z=r.from.z+(target.z-r.from.z)*f;
    const y=r.from.y+(target.y-r.from.y)*f+4*r.arch*f*(1-f);
    const d=distance(p,target);
    const len=Math.max(.01,d);
    p.vx=clamp((x-p.x)/dt,-22,22);
    p.vz=clamp((z-p.z)/dt,-22,22);
    p.vy=clamp((y-p.y)/dt,-19,22)+physics.gravityAt(p.y)*dt;
    // A hit can put the rider under the stair. Release control if the
    // prescribed arc is no longer reachable instead of snapping through.
    const lost = Math.abs(y-p.y)>1.4 || distance(p,{x,z})>1.5 || target.active===false;
    physics.step(dt, { x: (target.x-p.x)/len, z:(target.z-p.z)/len, jump:true, sprint:true });
    if (lost || r.progress>r.duration+.1 || p.grounded) {
      this.ride=null;
      if(p.grounded && p.supportId===target.id) {
        this.anchor=this.index.get(p.supportId);
        this.spent=false;
        this.streak=r.bonus ? this.streak+1 : 0;
        this.best=Math.max(this.best,this.streak);
        if(r.bonus)this.hits++;
        p.vx*=.13;p.vz*=.13;
        return {kind:'arrive', rose:r.bonus, driven:true};
      }
      this.streak = 0;
      return {kind:'lost', driven:true};
    }
    return { ...event, driven:true };
  }
}
