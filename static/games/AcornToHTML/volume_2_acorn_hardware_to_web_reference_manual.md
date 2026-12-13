# Volume 2: Acorn Hardware-to-Web Reference Manual

This volume is the second of four engineering specifications for rebuilding classic Acorn Archimedes (ARM2/ARM3, RISC OS) games into modern HTML5/JavaScript web applications. It serves as the exact hardware-to-browser translation manual for RISC OS Software Interrupts (`SWI`), VIDC display modes, 8-bit logarithmic audio, input scanning, and 50Hz PAL timing.

---

## 1. RISC OS SWI-to-JavaScript Lookup Table

When reading ARMv2 disassembly, `SWI` instructions (`EFxxxxxx`) invoke RISC OS kernel or module routines. Always mask the 24-bit SWI number with `&1FFFF` to strip the `X`-bit (`&20000`, which suppresses fatal error traps and returns an error pointer in `R0` with the `V` flag set).

### Core OS & Timing SWIs

| SWI Number | Name | Key Input / Output Registers | Modern HTML5 / JavaScript Equivalent |
| :--- | :--- | :--- | :--- |
| `&00` | `OS_WriteC` | `R0` = ASCII/VDU byte | Console/HUD text buffer or VDU state machine |
| `&06` | `OS_Byte` | `R0` = reason code, `R1`/`R2` = params | Dispatched by `R0` (see `OS_Byte` table below) |
| `&07` | `OS_Word` | `R0` = reason code, `R1` = param block ptr | Palette (`R0=12`), Mouse bounds (`R0=21`), Clock (`R0=1/2`) |
| `&08` | `OS_File` | `R0` = op (`0`=Save, `16`=Load), `R1` = filename, `R2` = addr | `fetch()` / embedded `Uint8Array` (Load); `localStorage` (Save high scores) |
| `&1E` | `OS_Module` | `R0` = reason (`1`=Load, `4`=Kill, `6`=Claim RMA, `7`=Free) | JS module lifecycle / `ArrayBuffer` allocation |
| `&1C` | `OS_Mouse` | Out: `R0`=X (OS units), `R1`=Y, `R2`=buttons, `R3`=time | `pointermove` / `pointerdown` / `pointerup` + Pointer Lock API |
| `&2C` | `OS_ReadEscapeState` | Out: `C` flag set if Escape pressed | Check `keys.has('Escape')` |
| `&2E` | `OS_SpriteOp` | `R0` = reason (+256 user area, +512 ptr), `R1` = area, `R2` = name/ptr | `ctx.drawImage()` or offscreen `Canvas` / `ImageData` blitter |
| `&31` | `OS_ReadVduVariables` | `R0` = input var list (`-1` term), `R1` = output block | Query `<canvas>` dimensions (`width`, `height`, `stride`) |
| `&42` | `OS_ReadMonotonicTime` | Out: `R0` = centiseconds (100Hz) since boot | `Math.floor(performance.now() / 10)` |
| `&400C0`–`&400FF` | `Wimp_*` | `Wimp_Initialise`, `Wimp_Poll`, `Wimp_OpenWindow` | DOM / HTML5 UI overlays and `requestAnimationFrame` event loop |
| `&40140`–`&40147` | `Sound_*` | `Sound_Configure`, `Sound_Enable`, `Sound_Control`, `Sound_Stereo` | Web Audio API (`AudioContext`, `AudioWorkletNode`, `StereoPannerNode`) |

### Critical `OS_Byte` (`SWI &06`) Reason Codes in Games

| `R0` | Purpose | Parameters & Behaviour | JavaScript Equivalent |
| :--- | :--- | :--- | :--- |
| `19` (`&13`) | **Wait for VSync** | Blocks until the next 50Hz PAL vertical flyback. | Fixed 50Hz (`20ms`) accumulator inside `requestAnimationFrame`. |
| `112` (`&70`) | **Select Write Screen Bank** | `R1` = bank (`1` or `2`). Sets which bank VDU/direct writes target. | Swap active offscreen `Uint32Array` / `Canvas` write buffer. |
| `113` (`&71`) | **Select Display Screen Bank** | `R1` = bank (`1` or `2`). Sets which bank VIDC scans to CRT. | `ctx.putImageData()` / `ctx.drawImage()` of the display bank. |
| `121` (`&79`) | **Keyboard Scan** | `R1` = internal key number (`&80` + key to test specific key). Out: `R1 = &FF` if pressed. | `input.keys.has(KEY_MAP[keyNum])` |
| `129` (`&81`) | **Read Key / INKEY** | `R1` = `255 - keyNum`, `R2` = `&FF`. Out: `R1 = &FF` if pressed. | Same as `OS_Byte 121` (convert negative `INKEY(-n)` to internal key). |
| `13` / `14` | **Disable / Enable Event** | `R1` = event number (e.g., `4` = VSync event). | Register / unregister callback in 50Hz tick loop. |

---

## 2. VIDC Graphics, Palettes & Display Modes

The Acorn Archimedes Video Controller (**VIDC**) drives a linear framebuffer in main RAM. Unlike VGA or Amiga bitplanes, Archimedes screen memory is **chunky (packed-pixel)** and **little-endian**.

### A. Common Archimedes Game Screen Modes

| Mode | Resolution | Colours | BPP | Bytes / Line | Total RAM | Pixel Aspect | Typical Games |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Mode 9** | 320 × 256 | 16 | 4 bpp | 160 | 40 KB | ~1:1 (4:3 CRT) | 3D/Vector (*Zarch*, *Conqueror*) |
| **Mode 12** | 640 × 256 | 16 | 4 bpp | 320 | 80 KB | 2:1 (tall pixels) | Desktop, *Lemmings*, Strategy |
| **Mode 13** | 320 × 256 | 256 | 8 bpp | 320 | 80 KB | ~1:1 (4:3 CRT) | 2D Action (*SWIV*, *Terramex*, *TwinWorld*) |
| **Mode 15** | 640 × 256 | 256 | 8 bpp | 640 | 160 KB | 2:1 (tall pixels) | High-colour 2D / Title screens |

> **Aspect Ratio Rule:** For 640×256 modes (Mode 12 / 15), set the internal `<canvas width="640" height="256">` and scale the CSS display height by 2× (e.g., `aspect-ratio: 4 / 3; image-rendering: pixelated;`) so circles remain circular.

### B. VIDC 12-Bit Palette Decoding

VIDC has **16 physical palette registers**, each storing a 12-bit colour (4 bits per channel: `0..15`). In RISC OS palette blocks (`OS_Word 12` / `ColourTrans`), colours are stored as 32-bit words `0xBBGGRR00` (where the upper nibble of each byte holds the 4-bit VIDC value).

To convert a 4-bit VIDC channel `c` (`0..15`) to 8-bit sRGB (`0..255`), replicate the nibble:

$$c_8 = (c_4 \ll 4) \mid c_4 = c_4 \times 17$$

### C. Mode 13 (256-Colour) Hardware Quirk

Because VIDC only has 16 physical palette registers, **Mode 13** achieves 256 colours by splitting each 8-bit pixel byte into a 4-bit palette index and 4 "tint/extra" bits that override the upper bits of the RGB output:

* **Bits `0..3` (`L3 L2 L1 L0`)**: Selects one of the 16 physical palette registers (`0..15`).
* **Bits `4..7` (`B3 G3 G2 R3`)**:
  * Bit `4` (`R3`): Replaces bit 3 of the 4-bit Red channel.
  * Bit `5` (`G2`): Replaces bit 2 of the 4-bit Green channel.
  * Bit `6` (`G3`): Replaces bit 3 of the 4-bit Green channel.
  * Bit `7` (`B3`): Replaces bit 3 of the 4-bit Blue channel.

### D. Reference JavaScript Decoders (Mode 9 & Mode 13)

```javascript
/**
 * Builds a 256-entry ABGR Uint32Array lookup table for Mode 13 (little-endian Canvas ImageData).
 * @param {Uint32Array} vidc16 - 16 physical VIDC palette entries in 0x00000BGR (12-bit) format.
 */
function buildMode13Palette(vidc16) {
  const lut = new Uint32Array(256);
  for (let px = 0; px < 256; px++) {
    const base = vidc16[px & 0x0F];
    let r4 = base & 0x0F;
    let g4 = (base >> 4) & 0x0F;
    let b4 = (base >> 8) & 0x0F;

    // Apply Mode 13 upper-nibble overrides (B3, G3, G2, R3)
    r4 = (r4 & 0x07) | ((px & 0x10) >> 1);
    g4 = (g4 & 0x03) | ((px & 0x60) >> 3);
    b4 = (b4 & 0x07) | ((px & 0x80) >> 4);

    const r8 = r4 * 17;
    const g8 = g4 * 17;
    const b8 = b4 * 17;
    // Little-endian ImageData 32-bit pixel: 0xAABBGGRR
    lut[px] = (0xFF << 24) | (b8 << 16) | (g8 << 8) | r8;
  }
  return lut;
}

/**
 * Blits a raw Mode 9 (4bpp, 320x256) Archimedes screen buffer into a Canvas ImageData Uint32Array.
 * Little-endian nibble order: low nibble = left pixel, high nibble = right pixel.
 */
function blitMode9(srcBytes, dstUint32, palette16ABGR) {
  let dstIdx = 0;
  for (let i = 0; i < srcBytes.length; i++) {
    const byte = srcBytes[i];
    dstUint32[dstIdx++] = palette16ABGR[byte & 0x0F];
    dstUint32[dstIdx++] = palette16ABGR[byte >> 4];
  }
}

/**
 * Blits a raw Mode 13 (8bpp, 320x256) Archimedes screen buffer into a Canvas ImageData Uint32Array.
 */
function blitMode13(srcBytes, dstUint32, palette256ABGR) {
  for (let i = 0; i < srcBytes.length; i++) {
    dstUint32[i] = palette256ABGR[srcBytes[i]];
  }
}
```

---

## 3. Acorn 8-Bit Logarithmic Audio & VIDC Sound

The Archimedes VIDC chip provides **8-channel stereo DMA audio** using an **8-bit signed logarithmic PCM** format (similar to µ-law, but with Acorn's own bit layout). Treating raw Archimedes sound samples as standard 8-bit linear PCM will produce severe distortion.

### A. Bit Layout of an Acorn Logarithmic Sample Byte

```text
Bit:    7   6   5   4   3   2   1   0
      +-----------+---------------+---+
      |  Chord    |   Mantissa    | S |
      |  (0..7)   |    (0..15)    |   |
      +-----------+---------------+---+
```

* **Bit `0` (`S`)**: Sign bit (`0` = positive, `1` = negative).
* **Bits `1..4` (`M`)**: 4-bit mantissa (`0..15`).
* **Bits `5..7` (`C`)**: 3-bit chord / exponent (`0..7`).

The exact linear amplitude $A$ (in range $[-4063, +4063]$) is:

$$A = (-1)^S \times \left( ((2M + 33) \ll C) - 33 \right)$$

### B. JavaScript Decoder & Web Audio API Integration

```javascript
/**
 * Precomputes the 256-entry Acorn 8-bit logarithmic -> Float32 (-1.0..+1.0) lookup table.
 */
function buildAcornLogTable() {
  const lut = new Float32Array(256);
  for (let b = 0; b < 256; b++) {
    const sign = (b & 1) ? -1 : 1;
    const mantissa = (b >> 1) & 0x0F;
    const chord = (b >> 5) & 0x07;
    const linear = (((mantissa << 1) + 33) << chord) - 33;
    lut[b] = (sign * linear) / 4063.0;
  }
  return lut;
}

const ACORN_LOG_LUT = buildAcornLogTable();

/**
 * Decodes a raw Acorn logarithmic sample buffer into a Web Audio AudioBuffer.
 * @param {AudioContext} audioCtx
 * @param {Uint8Array} rawBytes - Raw 8-bit Acorn log samples
 * @param {number} sampleRate - Typical VIDC rates: 10416 Hz, 15625 Hz, 20833 Hz, 41666 Hz
 */
function decodeAcornSample(audioCtx, rawBytes, sampleRate = 20833) {
  const buffer = audioCtx.createBuffer(1, rawBytes.length, sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < rawBytes.length; i++) {
    channel[i] = ACORN_LOG_LUT[rawBytes[i]];
  }
  return buffer;
}
```

### C. Stereo Panning & Tracker Modules

* **Stereo Position (`Sound_Stereo`):** Archimedes channels accept a signed 8-bit pan value from `-127` (hard left) to `+127` (hard right), with `0` centred. Map directly to `StereoPannerNode`:
  ```javascript
  pannerNode.pan.value = Math.max(-1, Math.min(1, acornPan / 127));
  ```
* **Tracker Modules (`MusicModule2`, `!Tracker`, `.mod`):** For commercial games using custom sound modules (such as `!Swiv`'s `MUSMOD2`), either:
  1. **Pre-render** the unpacked module tracks to `.ogg`/`.mp3` via OpenMPT / Arculator for zero-CPU playback, or
  2. **Decode natively** in an `AudioWorkletProcessor` (or `libopenmpt.js`) if you require dynamic sub-song switching and seamless loop points.

---

## 4. Input Hardware: Internal Keycodes & Mouse

### A. RISC OS Internal Key Numbers (`OS_Byte 121` / `INKEY(-n)`)

BBC BASIC's `INKEY(-n)` maps to `OS_Byte 121` internal key number `k = n - 1` (for example, `INKEY(-98)` = key `97` = `Z`). Use this lookup table to translate disassembly key checks into `KeyboardEvent.code`:

| `INKEY` | Internal Key (`OS_Byte 121`) | Acorn Key | `KeyboardEvent.code` |
| :--- | :--- | :--- | :--- |
| `-1` | `0` (`&00`) | Shift (either) | `ShiftLeft` / `ShiftRight` |
| `-2` | `1` (`&01`) | Ctrl (either) | `ControlLeft` / `ControlRight` |
| `-17` | `16` (`&10`) | `Q` | `KeyQ` |
| `-26` | `25` (`&19`) | Left Arrow | `ArrowLeft` |
| `-42` | `41` (`&29`) | Down Arrow | `ArrowDown` |
| `-58` | `57` (`&39`) | Up Arrow | `ArrowUp` |
| `-67` | `66` (`&42`) | `X` | `KeyX` |
| `-74` | `73` (`&49`) | Return | `Enter` |
| `-98` | `97` (`&61`) | `Z` | `KeyZ` |
| `-99` | `98` (`&62`) | Space | `Space` |
| `-113` | `112` (`&70`) | Escape | `Escape` |
| `-122` | `121` (`&79`) | Right Arrow | `ArrowRight` |

### B. `OS_Mouse` (`SWI &1C`) Mapping

* **Coordinate System:** RISC OS reports mouse coordinates in **OS Units**, where the origin `(0, 0)` is the **bottom-left** of the screen (standard 1280 × 1024 OS units across a 320×256 Mode 9/13 screen = 4 OS units per pixel).
  * Convert Canvas `(cx, cy)` to RISC OS `(rx, ry)`:
    ```javascript
    const rx = Math.floor(cx * 4);
    const ry = Math.floor((255 - cy) * 4);
    ```
* **Button Bitmask (`R2`):**
  * Bit `2` (`4`): **Select** (Left mouse button — `e.buttons & 1`)
  * Bit `1` (`2`): **Menu** (Middle mouse button — `e.buttons & 4`)
  * Bit `0` (`1`): **Adjust** (Right mouse button — `e.buttons & 2`)
* **Relative Mouse Flight (e.g., *Zarch*):** Use `canvas.requestPointerLock()` and accumulate `e.movementX` / `e.movementY` per 50Hz tick.

---

## 5. The 50Hz PAL Fixed-Timestep Engine Harness

Archimedes games synchronise their physics and AI to the **50Hz PAL VSync** (`OS_Byte 19`). Never tie game logic directly to `requestAnimationFrame`, or the game will run 20% fast on 60Hz screens and 140%–188% fast on 120Hz/144Hz displays.

```javascript
const PAL_STEP_MS = 20; // Exact 50Hz (1000 / 50)
let lastTime = performance.now();
let accumulator = 0;

function mainLoop(now) {
  requestAnimationFrame(mainLoop);

  // Clamp delta to prevent spiral-of-death after tab backgrounding
  const frameDelta = Math.min(now - lastTime, 100);
  lastTime = now;
  accumulator += frameDelta;

  try {
    while (accumulator >= PAL_STEP_MS) {
      update50Hz(); // Deterministic 50Hz game logic / physics / AI
      accumulator -= PAL_STEP_MS;
    }
    render(); // Blit framebuffer or draw Canvas 2D / WebGL scene
  } catch (err) {
    console.error('[Engine Loop Error]', err);
  }
}

requestAnimationFrame(mainLoop);
```