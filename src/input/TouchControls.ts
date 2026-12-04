export class TouchControls {
  private joyZone: HTMLElement | null = null;
  private joyRing: HTMLElement | null = null;
  private joyKnob: HTMLElement | null = null;
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private moveX = 0;
  private moveY = 0;

  public sprintHeld = false;
  public actionHeld = false;
  private actionJustPressed = false;
  private secondaryJustPressed = false;
  private buildJustPressed = false;
  private cancelJustPressed = false;
  private jumpJustPressed = false;

  public sensitivity = 1.0;
  public deadzone = 0.14;
  private maxRadius = 42;

  private actionHoldTimer: number | null = null;

  attach(
    joyZone: HTMLElement,
    joyRing: HTMLElement,
    joyKnob: HTMLElement,
    actionBtn: HTMLElement,
    _secondaryBtn: HTMLElement,
    sprintBtn: HTMLElement,
    _buildBtn: HTMLElement,
    jumpBtn?: HTMLElement
  ): void {
    this.joyZone = joyZone;
    this.joyRing = joyRing;
    this.joyKnob = joyKnob;

    if (jumpBtn) {
      jumpBtn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.jumpJustPressed = true;
      });
    }

    // Floating touch joystick: anchors dynamically at exact finger placement inside the left-side zone
    joyZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.joyPointerId !== null) return;
      this.joyPointerId = e.pointerId;
      joyZone.setPointerCapture(e.pointerId);

      const zoneRect = joyZone.getBoundingClientRect();
      const ringW = joyRing.offsetWidth || 104;
      const ringH = joyRing.offsetHeight || 104;
      const halfR = ringW * 0.5;
      const clampedLeft = Math.max(4, Math.min(zoneRect.width - ringW - 4, e.clientX - zoneRect.left - halfR));
      const clampedTop = Math.max(4, Math.min(zoneRect.height - ringH - 4, e.clientY - zoneRect.top - ringH * 0.5));

      joyRing.style.left = `${clampedLeft}px`;
      joyRing.style.top = `${clampedTop}px`;
      joyRing.style.bottom = 'auto';
      joyRing.classList.add('active');

      this.joyOriginX = zoneRect.left + clampedLeft + halfR;
      this.joyOriginY = zoneRect.top + clampedTop + ringH * 0.5;
      this.maxRadius = Math.max(30, ringW * 0.36);
      this.updateJoystick(e.clientX, e.clientY);
    });

    joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this.updateJoystick(e.clientX, e.clientY);
    });

    const releaseJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.moveX = 0;
      this.moveY = 0;
      if (this.joyKnob) {
        this.joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
      }
      if (this.joyRing) {
        this.joyRing.classList.remove('active');
        this.joyRing.style.left = '';
        this.joyRing.style.top = '';
        this.joyRing.style.bottom = '';
      }
    };
    joyZone.addEventListener('pointerup', releaseJoy);
    joyZone.addEventListener('pointercancel', releaseJoy);

    // Primary contextual action button: single taps use HUD click listener, holding enables auto-repeat
    actionBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (this.actionHoldTimer !== null) window.clearTimeout(this.actionHoldTimer);
      this.actionHoldTimer = window.setTimeout(() => {
        this.actionHeld = true;
      }, 220);
    });
    const releaseAction = () => {
      if (this.actionHoldTimer !== null) {
        window.clearTimeout(this.actionHoldTimer);
        this.actionHoldTimer = null;
      }
      this.actionHeld = false;
    };
    actionBtn.addEventListener('pointerup', releaseAction);
    actionBtn.addEventListener('pointercancel', releaseAction);
    actionBtn.addEventListener('pointerleave', releaseAction);

    // Sprint button (hold to sprint)
    sprintBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sprintBtn.setPointerCapture(e.pointerId);
      this.sprintHeld = true;
      sprintBtn.classList.add('active');
    });
    const releaseSprint = (e: PointerEvent) => {
      e.preventDefault();
      this.sprintHeld = false;
      sprintBtn.classList.remove('active');
    };
    sprintBtn.addEventListener('pointerup', releaseSprint);
    sprintBtn.addEventListener('pointercancel', releaseSprint);
  }

  private updateJoystick(clientX: number, clientY: number): void {
    const dx = clientX - this.joyOriginX;
    const dy = clientY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(this.maxRadius, dist);
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;

    if (this.joyKnob) {
      this.joyKnob.style.transform = `translate3d(${nx * clampedDist}px, ${ny * clampedDist}px, 0)`;
    }

    const normMag = Math.min(1, (dist / this.maxRadius) * this.sensitivity);
    if (normMag < this.deadzone) {
      this.moveX = 0;
      this.moveY = 0;
    } else {
      const scaled = (normMag - this.deadzone) / (1 - this.deadzone);
      this.moveX = nx * Math.min(1, scaled);
      this.moveY = ny * Math.min(1, scaled);
    }
  }

  getMoveVector(): { x: number; y: number } {
    return { x: this.moveX, y: this.moveY };
  }

  triggerJump(): void {
    this.jumpJustPressed = true;
  }

  consumeFlags(): { action: boolean; secondary: boolean; build: boolean; cancel: boolean; jump: boolean } {
    const res = {
      action: this.actionJustPressed,
      secondary: this.secondaryJustPressed,
      build: this.buildJustPressed,
      cancel: this.cancelJustPressed,
      jump: this.jumpJustPressed,
    };
    this.actionJustPressed = false;
    this.secondaryJustPressed = false;
    this.buildJustPressed = false;
    this.cancelJustPressed = false;
    this.jumpJustPressed = false;
    return res;
  }

  reset(): void {
    this.joyPointerId = null;
    this.moveX = 0;
    this.moveY = 0;
    this.sprintHeld = false;
    this.actionHeld = false;
    this.actionJustPressed = false;
    this.secondaryJustPressed = false;
    this.buildJustPressed = false;
    this.cancelJustPressed = false;
    this.jumpJustPressed = false;
    if (this.joyKnob) {
      this.joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
    }
    if (this.joyRing) {
      this.joyRing.classList.remove('active');
      this.joyRing.style.left = '';
      this.joyRing.style.top = '';
      this.joyRing.style.bottom = '';
    }
  }

  get isActive(): boolean {
    return this.joyZone !== null && (this.joyPointerId !== null || this.actionHeld || this.sprintHeld);
  }
}
