# Volume 5: Deep Hardware, Sprites & ARMv2-to-JS Reference

This companion volume extends **Volumes 1–3** with the low-level Acorn Archimedes hardware specifications, binary sprite formats, full keyboard/VDU lookup tables, and ARMv2-to-JavaScript translation traps required to reverse-engineer and rebuild commercial Archimedes games without stalling.

---

## 1. Default VIDC1 Physical Palettes (12-Bit)

When a game does not write custom palette registers, VIDC uses the default RISC OS 12-bit physical palette (`0x0BGR`, 4 bits per channel).

### A. Default 16-Colour Palette (Mode 9 / Mode 12)

| Index | Name | 12-Bit VIDC (`0xBGR`) | 24-Bit sRGB (`#RRGGBB`) |
| :---: | :--- | :---: | :---: |
| `0` | White | `0xFFF` | `#FFFFFF` |
| `1` | Grey 1 | `0xDDD` | `#DDDDDD` |
| `2` | Grey 2 | `0xBBB` | `#BBBBBB` |
| `3` | Grey 3 | `0x999` | `#999999` |
| `4` | Grey 4 | `0x777` | `#777777` |
| `5` | Grey 5 | `0x555` | `#555555` |
| `6` | Grey 6 | `0x333` | `#333333` |
| `7` | Black | `0x000` | `#000000` |
| `8` | Dark Blue | `0x940` | `#004499` |
| `9` | Yellow | `0x0EE` | `#EEEE00` |
| `10` | Green | `0x0C0` | `#00CC00` |
| `11` | Red | `0x00D` | `#DD0000` |
| `12` | Cream | `0xBEE` | `#EEEEBB` |
| `13` | Olive | `0x085` | `#558800` |
| `14` | Orange | `0x0BB` | `#FFBB00` |
| `15` | Light Blue | `0xFB0` | `#00BBFF` |

*(Note: Classic BBC-compatible 16-colour modes use `0=Black, 1=Red, 2=Green, 3=Yellow, 4=Blue, 5=Magenta, 6=Cyan, 7=White` for indices `0–7`.)*

### B. Default 256-Colour VIDC Registers (Mode 13 / Mode 15)

In 256-colour modes, the 16 physical VIDC registers default to a **tint-ramp** arrangement (`%BGgRbrTt`), where the lower 4 bits of each pixel byte select one of these 16 base values and the upper 4 bits override `B3, G3, G2, R3`:

```javascript
// Default 16 physical VIDC registers (0x0BGR) for Mode 13 / Mode 15
const DEFAULT_MODE13_VIDC16 = new Uint32Array([
  0x000, 0x111, 0x222, 0x333, // 0..3:  Tint 0..3 (R2=0, B2=0)
  0x004, 0x115, 0x226, 0x337, // 4..7:  Tint 0..3 (R2=1, B2=0)
  0x400, 0x511, 0x622, 0x733, // 8..11: Tint 0..3 (R2=0, B2=1)
  0x404, 0x515, 0x626, 0x737  // 12..15: Tint 0..3 (R2=1, B2=1)
]);
```

---

## 2. RISC OS Sprite (`&FF9`) Binary Format Specification

A RISC OS Sprite file (`&FF9`) omits the first word (`area_size`) of an in-memory Sprite Area. All integers are **32-bit little-endian**:

### A. File Header (12 bytes)
* `+&00`: `num_sprites` — Number of sprites in the file.
* `+&04`: `first_sprite_offset` — Byte offset from start of in-memory area (subtract `4` for file offset; normally `16` in memory = `12` in file).
* `+&08`: `first_free_offset` — Byte offset to first free word (subtract `4` for file size).

### B. Sprite Control Block (44 bytes per sprite)
| Offset | Field | Meaning |
| :---: | :--- | :--- |
| `+&00` | `next_offset` | Byte offset from start of this sprite to the next sprite |
| `+&04` | `name[12]` | Null-padded ASCII sprite name (up to 12 chars, lowercase) |
| `+&10` | `width_words_m1` | Width in 32-bit words **minus 1** (`stride_bytes = (width_words_m1 + 1) * 4`) |
| `+&14` | `height_m1` | Height in scanlines **minus 1** (`height = height_m1 + 1`) |
| `+&18` | `first_bit` | Left-hand bit wastage (`0..31`, usually `0`) |
| `+&1C` | `last_bit` | Last used bit in the rightmost 32-bit word (`0..31`) |
| `+&20` | `image_offset` | Byte offset from start of this sprite to pixel data |
| `+&24` | `mask_offset` | Byte offset to transparency mask (equals `image_offset` if **no mask**) |
| `+&28` | `screen_mode` | RISC OS screen mode number (e.g., `9`, `12`, `13`, `15`) or new-format mode word |

* **Pixel Width Calculation:** `pixel_width = ((width_words_m1 * 32) + last_bit + 1 - first_bit) / bpp`.
* **Embedded Palette:** If `image_offset > 44`, the bytes between `+&2C` and `image_offset` store the palette as **two 32-bit words per colour** (first and second flashing colours, `0xBBGGRR00`; use the first word).
* **Transparency Mask:** In classic (old-format) sprites, the mask has the exact same dimensions and BPP as the image (`0` = transparent, non-zero = opaque).

---

## 3. Direct Hardware Registers & OS Vectors

Fast commercial Archimedes games frequently bypass RISC OS SWIs by entering Supervisor mode (`SWI &16` — `OS_EnterOS`) and writing directly to the custom chipset, or by hooking OS vectors via `OS_Claim` (`&1F`) / `OS_Release` (`&20`).

### A. Memory-Mapped Hardware Base Addresses
| Chip | Physical/SVC Address | Common Game Usage | HTML5 / JS Equivalent |
| :--- | :---: | :--- | :--- |
| **IOC** | `&03200000` | Hardware timers (`Timer 0–3`), IRQ/FIQ masks, keyboard/mouse serial | `performance.now()`, 50Hz fixed-timestep accumulator |
| **VIDC1** | `&03400000` | Write-only 32-bit control words: Palette (`&00000000`–`&3C000000`), Border (`&40000000`), Stereo (`&60000000`–`&7C000000`), Sound Freq (`&C0000000`). Used for **raster-split palette swaps** mid-frame. | Per-scanline palette LUT swap during `Uint32Array` framebuffer blit |
| **MEMC** | `&03600000` | DMA address registers (`Vinit`, `Vstart`, `Vend` for hardware scrolling/bank flipping; `Sstart`, `SendN` for sound DMA) | Canvas scroll offset / `AudioWorklet` ring buffer |

### B. Key OS Vectors Hooked by Games (`OS_Claim` `&1F`)
* `IrqV` (`&02`) — Hardware interrupt handler.
* `EventV` (`&10`) — VSync (`Event 4`) and input events.
* `MouseV` (`&1A`) — Raw mouse movement interception.
* `TickerV` (`&1C`) — 100Hz centisecond timer callbacks.

---

## 4. Complete `OS_Byte 121` / `INKEY(-n)` Keycode Table

Remember: `INKEY(-n)` corresponds to `OS_Byte 121` internal key number `k = n - 1`.

| Key | `INKEY` | Internal (`k`) | `KeyboardEvent.code` | Key | `INKEY` | Internal (`k`) | `KeyboardEvent.code` |
| :--- | :---: | :---: | :--- | :--- | :---: | :---: | :--- |
| **Mouse Select (L)** | `-10` | `9` | Mouse `button 0` | **0–9** | `-40,-49,-50,-18,-19,-117,-53,-37,-22,-39` | `39,48,49,17,18,116,52,36,21,38` | `Digit0`–`Digit9` |
| **Mouse Menu (M)** | `-11` | `10` | Mouse `button 1` | **A–G** | `-66,-101,-83,-51,-35,-68,-84` | `65,100,82,50,34,67,83` | `KeyA`–`KeyG` |
| **Mouse Adjust (R)** | `-12` | `11` | Mouse `button 2` | **H–N** | `-85,-38,-70,-71,-87,-102,-86` | `84,37,69,70,86,101,85` | `KeyH`–`KeyN` |
| **Shift / Ctrl / Alt** | `-1,-2,-3` | `0,1,2` | `Shift`/`Control`/`Alt` | **O–U** | `-55,-56,-17,-52,-82,-36,-54` | `54,55,16,51,81,35,53` | `KeyO`–`KeyU` |
| **Up / Down** | `-58,-42` | `57,41` | `ArrowUp`/`ArrowDown` | **V–Z** | `-100,-34,-67,-69,-98` | `99,33,66,68,97` | `KeyV`–`KeyZ` |
| **Left / Right** | `-26,-122` | `25,121` | `ArrowLeft`/`ArrowRight` | **F1–F4** | `-114,-115,-116,-21` | `113,114,115,20` | `F1`–`F4` |
| **Space / Return** | `-99,-74` | `98,73` | `Space`/`Enter` | **F5–F8** | `-117,-118,-23,-119` | `116,117,22,118` | `F5`–`F8` |
| **Escape / Tab** | `-113,-97` | `112,96` | `Escape`/`Tab` | **F9–F12** | `-120,-31,-29,-30` | `119,30,28,29` | `F9`–`F12` |

---

## 5. `OS_ReadVduVariables` (`&31`) & Joystick SWIs

### A. Essential VDU Variable Numbers
| Index | Name | Meaning |
| :---: | :--- | :--- |
| `4` / `5` | `XEigFactor` / `YEigFactor` | $\log_2(\text{OS units per pixel})$ (e.g., `2` = 4 OS units/px in Mode 9/13) |
| `6` | `LineLength` | Bytes per scanline (stride) |
| `7` | `ScreenSize` | Total bytes for one screen bank |
| `9` | `Log2BPP` | $\log_2(\text{bits per pixel})$ (`2` = 4bpp, `3` = 8bpp) |
| `11` / `12` | `XWindLimit` / `YWindLimit` | Screen width $- 1$ and height $- 1$ in pixels |
| `148` | `ScreenStart` | Logical RAM address of the **write** screen bank |
| `149` | `DisplayStart` | Logical RAM address of the **displayed** screen bank |

### B. Joystick Polling -> Gamepad API
* **`OS_Byte 128` (`&80`)**: Reads analogue ADC channels (`R1 = 1..4`) or fire buttons (`R1 = 0`).
* **`Joystick_Read` (`SWI &43F40`)** (and custom modules like `!Swiv/JoyMod`): `R0` = joystick number; returns signed 8-bit X/Y in bits `0..15` and fire buttons in bits `16..23`. Map directly to `navigator.getGamepads()[0]`.

---

## 6. ARMv2-to-JavaScript Translation Traps & Unpacking Notes

1. **32-Bit Integer Semantics in JS:** JavaScript numbers are IEEE-754 64-bit floats. When translating ARMv2 instructions:
   * Force 32-bit signed wraparound with `| 0` (e.g., `r0 = (r0 + r1) | 0`).
   * Use `Math.imul(a, b)` for ARM `MUL` / `MLA` (prevents 53-bit float precision loss).
   * Map `LSR` to `>>>`, `ASR` to `>>`, and `ROR #n` to `(val >>> n) | (val << (32 - n))`.
2. **No Hardware Divide on ARM2/ARM3:** Watch for tight shift-and-subtract loops or multiplication by a fixed-point reciprocal constant (e.g., `(x * 0x5556) >> 16` for `/ 3`).
3. **Rotated Unaligned `LDR` Reads:** On ARMv2, loading a 32-bit word from an address not divisible by 4 does **not** fault—it loads the aligned word at `addr & ~3` and **rotates it right by `8 * (addr & 3)` bits**. Some graphics/audio routines exploit this deliberately.
4. **On-the-Fly Asset Decompression:** Beyond crunched executables, individual level/sprite files may use `SQSH` (`SWI Squash_Decompress &42700`), RLE, or LZSS. Always trace `OS_File` load calls to see if a decompressor runs immediately after reading a level file.
5. **Emulator & Archive Compatibility (Volume 1 Addendum):**
   * **Interrupt-Disabled Games & RISC OS 2.00:** Many 1988–1990 titles disable IRQs or assume **ARM2 + MEMC1A + RISC OS 2.00**. If a game crashes or hangs under RISC OS 3.11 in RPCEmu, switch to **Arculator** configured as an A310/A440 (ARM2, 4MB RAM, RISC OS 2.00).
   * **Restoring Load/Exec Addresses:** For Arthur-era untyped files or high-memory loaders (`LOADER` at `&70000`), use `*Stamp` or `*SetType` / `OS_File 2` & `3` in RISC OS to restore exact load/exec addresses.
   * **Floppy Images & Spark Archives:** Future games may arrive as `.adf`/`.adl` ADFS disc images or Spark (`&DDC`) archives—extract them first using `ADFSlib` / `nspark` before running `reconstruct_and_triage.py`.