# Home IR Blaster (ESP8266)

**AIMS Interactive Private Limited (AIPL)** - [www.aimsint.in](https://www.aimsint.in)

A WiFi universal remote modelled on the techiesms *Universal IR Blaster V2*:
ESP-12E/F, 7 IR LEDs on a ULN2003 and an IR receiver for learning. It is
programmed through a 6-pin UART header with an external FT232 programmer and two
SMD buttons (RESET, FLASH); there is no USB connector or USB-serial chip on board.

| Path | What it is |
|---|---|
| `hardware/ir_blaster.kicad_pro` / `.kicad_sch` | KiCad 8.0 schematic (open the `.kicad_pro`) |
| `hardware/ir_blaster_schematic.pdf` | Same schematic as a PDF |
| `hardware/ir_blaster_schematic.png` | Same schematic as an image |
| `hardware/bom.csv` | Parts list |
| `hardware/tools/check.sh` | Regenerates the schematic and re-runs ERC, PDF and BOM export |
| `hardware/tools/gen_schematic.py` | Script that generated the schematic |
| `src/` + `platformio.ini` | Firmware (PlatformIO, Arduino framework) |
| `image1.png`, `image2.png` | Screenshots of the original techiesms schematic |

## Hardware

| Function | ESP8266 pin | NodeMCU / D1 mini label |
|---|---|---|
| IR send -> ULN2003 IN1..IN7 (all tied together) | GPIO14 | D5 |
| IR receive <- TSOP38238 / VS1838B OUT | GPIO12 | D6 |
| Status LED (blue LED on the module, active low) | GPIO2 | D4 |
| Button (FLASH) | GPIO0 | D3 |

The IR pins are the same as on the techiesms board, so this firmware should also
run on an original unit (not tested on one).

### Differences from the original schematic, and why

| Original (image1/2) | This design | Reason |
|---|---|---|
| ULN2003**LV**, IR LEDs with **no series resistor** | ULN2003A + 27 ohm per LED | Without a resistor the current is set only by the driver's on-resistance, so it varies part to part and can exceed the LED rating. 27 ohm gives a defined ~100 mA peak. |
| LEDs fed from the 3.3 V regulator | LEDs fed from the 5 V input, 470 uF beside them | 0.7 A pulses no longer pass through the regulator that powers the ESP8266, so WiFi does not brown out while transmitting. |
| TSOP1738 on 5 V, 330 ohm pull-up to 3.3 V | TSOP38238 / VS1838B on 3.3 V through 100 ohm + 4.7 uF | Output can never exceed 3.3 V and the supply filter improves range. A TSOP1738 needs 5 V and will **not** work here. |
| TX indicator LED, power LED | Kept (D8, D9) | |
| RX / TX / UPLOAD / EN flags to a programming circuit | 6-pin header (J1) + RESET and FLASH buttons | Programmed with an external FT232 adapter. |

If you build with a **ULN2003LV** instead of the ULN2003A, keep everything else
the same; LED current just rises to roughly 120 mA.

### Easy build on a dev board

With a NodeMCU or D1 mini you only need: ULN2003A, 7 IR LEDs, 7 x 27 ohm, the
receiver, 100 ohm, 4.7 uF, 470 uF. Leave out J1, J2, U1, the buttons and the
pull-up/down resistors - the dev board has them.

```
5V/VIN ---+--- 470uF --- GND
          +--- 27R --- LED anode, LED cathode --- ULN2003 OUT1   (x7, OUT1..OUT7)
          +--- ULN2003 COM (pin 9)
D5 (GPIO14) --- ULN2003 IN1..IN7 joined          ULN2003 GND (pin 8) --- GND
3V3 --- 100R ---+--- receiver VCC                receiver GND --- GND
                +--- 4.7uF --- GND               receiver OUT --- D6 (GPIO12)
```

Fan the seven LEDs out (one up, six around) for whole-room coverage.

### Power and programming header

- **J2** is the 5 V input for normal use. Use a supply rated 1 A or more.
- **J1** follows the usual FTDI 6-pin order, so an FT232 adapter plugs straight in:

| J1 pin | Signal | Connects to |
|---|---|---|
| 1 | GND | GND |
| 2 | CTS | not connected |
| 3 | 5 V | +5 V rail (powers the board while programming) |
| 4 | programmer TXD | ESP RXD through 470 ohm |
| 5 | programmer RXD | ESP TXD through 470 ohm |
| 6 | DTR | not connected |

Power the board from J1 pin 3 **or** J2, not both at once. Set the FT232 adapter
to 3.3 V logic if it has a jumper; the 470 ohm resistors limit the current if it
is 5 V only. If your adapter's VCC pin gives 3.3 V instead of 5 V, power the
board from J2 while programming.

## Firmware

Plug the FT232 programmer into J1, then put the ESP8266 in flash mode: hold
**FLASH**, tap **RESET**, release **FLASH**. Then:

```
pio run -t upload
```

Tap RESET afterwards to start the firmware. Use `-e d1_mini` for a D1 mini.
There is no over-the-air update; every update goes through J1.

### Connecting (standalone hotspot)

The blaster never joins a router. It is its own WiFi hotspot, so it works
anywhere there is 5 V power.

1. Power it up. It creates a WiFi network called **IR Blaster**.
2. On your phone join that network. Default password: **88888888**.
3. The remote page normally opens by itself. If not, open **http://192.168.4.1/**.

Things to know:

- Your phone has no internet through this WiFi. Android may warn about that -
  choose to stay connected. If the page does not load, turn mobile data off.
- Up to 4 phones can be connected at the same time.
- Change the hotspot name and WiFi password on the **Settings** tab (password
  8-63 characters). The blaster restarts and you reconnect with the new details.
- Forgot the password? Hold the **FLASH** button for 5 seconds: the WiFi
  password goes back to 88888888 and the web password is removed. Saved buttons
  and the layout are kept.

### Using it

- **Learn** tab: point a remote at the receiver, press a key, type a name, Save.
  "Test: send it back" replays it first. If a saved button does not work, save
  it again with "raw timings" ticked.
- **Remote** tab: all your remotes on one screen, grouped (TV, AC, Fan ...).
  Press **Edit layout**, then tap any button to set its label, group, size
  (small / medium / full width / big square), shape, colour, icon and position.
  The layout is stored on the device, so every phone sees the same remote.
  Type the group in the Learn tab when saving a key to put it in the right
  remote straight away.
- In Chrome on Android open `http://192.168.4.1/` and use the menu -> "Add to Home screen" for a shortcut.
- Tick the "compact AC control" box in the AC tab to get a small AC card
  (temperature, mode, ON/OFF) on the Remote screen. Brand, fan and swing stay
  on the AC tab.
- **AC** tab: full air-conditioner control (brand, mode, temperature, fan,
  swing) without learning every key. Press a key on the AC remote while on the
  Learn tab to see which brand/protocol to choose.
- **Settings** tab: hotspot name, WiFi password, optional web password (user `admin`).

Anyone who knows the WiFi password can use the remote, so change it from the
default. A separate web password can be set in Settings as a second lock.

### HTTP API

| Call | Purpose |
|---|---|
| `POST /api/press?name=tv_power` | Send a saved button (GET also works, handy for shortcuts) |
| `POST /api/send` body `{"Protocol":"NEC","Bits":32,"Data":"0x20DF10EF"}` | Send a code directly |
| `POST /api/send` body `{"Protocol":"RAW","Freq":38,"Raw":[9000,4500,560,...]}` | Send raw timings (microseconds) |
| `POST /api/ac` body `{"Vendor":"DAIKIN","Power":"On","Mode":"Cool","Temp":24,"FanSpeed":"Auto"}` | Air conditioner |
| `GET /api/last` | Last received code |
| `GET /api/codes` | Saved button names |

## Status

- Firmware compiles for `esp12e` (57 % of flash, 40 % of RAM). It has **not**
  been run on hardware.
- Schematic passes KiCad 8 ERC with 0 errors / 0 warnings and the exported
  netlist was checked net by net. No PCB layout has been made.
