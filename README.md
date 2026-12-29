# <img src="assets/ir_blaster_logo.png" alt="IR BLASTER Logo" width="38" align="absmiddle" /> IR BLASTER — ESP8266 Hardware, Firmware & Android App

A standalone WiFi Universal IR Blaster built on **ESP8266 (ESP-12F / NodeMCU / D1 mini)** paired with the **IR BLASTER** Android/PWA controller app.

- **Android APK (Cloud Built):** Download the latest release from [GitHub Releases](https://github.com/jaykushwaha108/IR-BLASTER/releases/latest)

## Download Android App (Scan QR Code)

<p align="center">
  <img src="assets/apk_download_qr.png" alt="Scan to Download Mi-IR-Remote.apk" width="220" />
</p>

- **Direct Download (`v1.0.9`):** [Mi-IR-Remote.apk](https://github.com/jaykushwaha108/IR-BLASTER/releases/download/v1.0.9/Mi-IR-Remote.apk)
- **All Releases:** [GitHub Releases](https://github.com/jaykushwaha108/IR-BLASTER/releases)

## Repository Structure

```text
IR-BLASTER/
├── app/         # React + Vite + Capacitor Android mobile app
├── firmware/    # ESP8266 PlatformIO firmware (HTTP API, IR send/recv, LittleFS)
├── hardware/    # KiCad 8 schematic, PCB layout, PDF schematic & BOM
├── assets/      # Documentation assets (APK download QR code)
└── .github/     # Cloud Android APK CI/CD workflow
```

---

## System Architecture

```mermaid
flowchart LR
    Phone["Android App (app/)"] -->|"WiFi AP: IR Blaster (192.168.4.1)"| ESP["ESP8266 Firmware (firmware/)"]
    ESP -->|"HTTP REST API + CORS"| FS["LittleFS Flash (/c, /layout.json, /config.json)"]
    ESP -->|"GPIO14 (D5) PWM 38kHz"| ULN["ULN2003A Driver (hardware/)"]
    ULN -->|"7x 27R Resistors (5V)"| LEDS["7x TSAL6200 IR LEDs"]
    IRRX["TSOP38238 / VS1838B Receiver"] -->|"GPIO12 (D6)"| ESP
```

---

## Hardware Schematic Diagram

![IR Blaster Hardware Schematic](hardware/ir_blaster_schematic.png)

- **KiCad 8 Project:** [`hardware/ir_blaster.kicad_pro`](hardware/ir_blaster.kicad_pro)
- **Printable PDF Schematic:** [`hardware/ir_blaster_schematic.pdf`](hardware/ir_blaster_schematic.pdf)
- **Bill of Materials (BOM):** [`hardware/bom.csv`](hardware/bom.csv)

---

## Pinout & Wiring Diagram (NodeMCU / D1 mini / Custom PCB)

```mermaid
flowchart TD
    V5["+5V Input (J2, >= 1A)"] --> C3["470uF 10V Bulk Cap -> GND"]
    V5 --> REG["AMS1117-3.3V Regulator"]
    V5 --> COM["ULN2003A COM (Pin 9) & 7x 27R + TSAL6200 Anodes"]
    REG --> V3["+3.3V Rail"]
    V3 --> R13["100R + 4.7uF Filter -> TSOP38238 / VS1838B Vs"]
    D5["ESP GPIO14 (D5)"] -->|"10k Pull-Down"| ULNIN["ULN2003A IN1..IN7 (Joined)"]
    ULNOUT["ULN2003A OUT1..OUT7"] -->|"LED Cathodes"| COM
    IR["TSOP38238 / VS1838B OUT"] --> D6["ESP GPIO12 (D6)"]
```

| Function | ESP8266 GPIO | NodeMCU / D1 mini | Hardware Connection |
|---|---|---|---|
| **IR Transmitter** | `GPIO14` | `D5` | Joined `ULN2003A` `IN1..IN7` -> 7x `TSAL6200` IR LEDs via `27Ω` resistors |
| **IR Receiver** | `GPIO12` | `D6` | `TSOP38238` / `VS1838B` `OUT` (powered from `3.3V` via `100Ω` + `4.7µF`) |
| **Status LED** | `GPIO2` | `D4` | On-module blue LED (active low) |
| **Reset WiFi Button** | `GPIO0` | `D3` | `FLASH` button (hold **5s** to reset WiFi password to `88888888`) |

> **Important Receiver Note:** Use a **3.3V-compatible** `TSOP38238` or `VS1838B`. A 5V-only `TSOP1738` will not work safely on `3.3V`.

### FTDI Programming Header (`J1`)

| Pin | Signal | Connection |
|---|---|---|
| 1 | `GND` | Ground |
| 2 | `CTS` | Not connected |
| 3 | `5V` | `+5V` supply while flashing (do not connect `J1` pin 3 and `J2` simultaneously) |
| 4 | `TXD` (Programmer) | `ESP RXD` via `470Ω` (`R9`) |
| 5 | `RXD` (Programmer) | `ESP TXD` via `470Ω` (`R8`) |
| 6 | `DTR` | Not connected |

---

## Flashing the ESP8266 Firmware (`firmware/`)

1. Open [`firmware/`](firmware/) in **VS Code + PlatformIO**.
2. Put the board into flash mode (hold **FLASH**, tap **RESET**, release **FLASH**).
3. Build & upload:
   ```bash
   cd firmware
   pio run -t upload
   ```
   *(Use `-e d1_mini` for Wemos/Lolin D1 mini; default environment is `esp12e`.)*

---

## Android App (`app/`)

1. Install `Mi-IR-Remote.apk` from [Releases](https://github.com/jaykushwaha108/IR-BLASTER/releases/latest).
2. Power up the ESP8266 — it broadcasts standalone WiFi **`IR Blaster`** (default password: **`88888888`**).
3. In the app, tap the **WiFi icon** in the top header (or the connection status card below **All Remotes**) to join **`IR Blaster`** directly from the app.
4. All learned IR codes (`/c/*`) and shared layouts (`/layout.json`) persist permanently in **ESP8266 LittleFS** flash memory across power loss.

---

## HTTP REST API (`http://192.168.4.1`)

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/status` | `GET` | Device version, hotspot name, connected clients, free heap, uptime |
| `/api/last` | `GET` | Last received IR signal (`seq`, `desc`, `code`) |
| `/api/codes` | `GET` | List all saved button keys in LittleFS |
| `/api/layout` | `GET` / `POST` | Read/save shared remote layout JSON (max `8000` bytes) |
| `/api/save?name=KEY&raw=0\|1` | `POST` | Save last received signal (`KEY` max 24 chars `[A-Za-z0-9_-]`) |
| `/api/sendlast?raw=0\|1` | `POST` | Test-send last captured signal before saving |
| `/api/press?name=KEY` | `POST` / `GET` | Transmit a saved IR button code |
| `/api/delete?name=KEY` | `POST` | Delete a saved IR button code |
| `/api/send` | `POST` | Send raw or decoded IR JSON directly |
| `/api/acvendors` | `GET` | List supported stateful AC protocols |
| `/api/ac` | `POST` | Send full stateful AC frame (`Vendor`, `Power`, `Mode`, `Temp`, `FanSpeed`, `SwingV/H`, etc.) |
| `/api/config` | `GET` / `POST` | Read/update hotspot name, WiFi password, and optional web password |
