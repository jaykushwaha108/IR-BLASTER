"""Generates hardware/ir_blaster.kicad_sch (KiCad 8.0 format) from the stock
KiCad symbol libraries.  Run:  python gen_schematic.py

Style: one boxed, titled block per function. Parts are wired directly inside a
block; only signals that cross between blocks use net ports (global labels).

All coordinates below are in grid units of 2.54 mm (100 mil).
"""
import math
import re
import uuid
from pathlib import Path

from kilib import flat_symbol, pins, _top_properties

U = 2.54
OUT = Path(__file__).resolve().parent.parent / "ir_blaster.kicad_sch"
PROJECT = "ir_blaster"
_NS = uuid.UUID("6f1f2c0e-9a43-4f5e-8d55-1b0a5c0de001")
_n = [0]


def uid():
    _n[0] += 1
    return str(uuid.uuid5(_NS, str(_n[0])))


ROOT = uid()


def mm(v):
    return f"{round(v * U, 4):g}"


def xy(p):
    return f"{mm(p[0])} {mm(p[1])}"


def add(p, d, k=1.0):
    return (p[0] + d[0] * k, p[1] + d[1] * k)


def esc(s):
    return s.replace("\\", "\\\\").replace('"', '\\"')


class Sch:
    def __init__(self):
        self.libs = {}
        self.items = []
        self.counters = {}

    # ---- primitives
    def wire(self, *pts):
        for a, b in zip(pts, pts[1:]):
            self.items.append(f'(wire (pts (xy {xy(a)}) (xy {xy(b)})) (stroke (width 0) (type default)) (uuid "{uid()}"))')

    def junction(self, *pts):
        for p in pts:
            self.items.append(f'(junction (at {xy(p)}) (diameter 0) (color 0 0 0 0) (uuid "{uid()}"))')

    def nc(self, p):
        self.items.append(f'(no_connect (at {xy(p)}) (uuid "{uid()}"))')

    # Net port (flag). d = direction the flag points away from the wire end.
    def port(self, name, p, d=(1, 0), shape="bidirectional"):
        ang, just = {(1, 0): (0, "left"), (-1, 0): (180, "right"), (0, -1): (90, "left"), (0, 1): (270, "right")}[d]
        self.items.append(
            f'(global_label "{name}" (shape {shape}) (at {xy(p)} {ang}) (fields_autoplaced yes) '
            f'(effects (font (size 1.27 1.27) (thickness 0.254) (bold yes)) (justify {just})) (uuid "{uid()}") '
            f'(property "Intersheetrefs" "${{INTERSHEET_REFS}}" (at 0 0 0) (effects (font (size 1.27 1.27)) (hide yes))))')

    def text(self, s, p, size=1.27):
        self.items.append(f'(text "{esc(s).replace(chr(10), chr(92) + "n")}" (exclude_from_sim no) (at {xy(p)} 0) '
                          f'(effects (font (size {size} {size})) (justify left bottom)) (uuid "{uid()}"))')

    # Boxed block with a red title, like the reference schematic.
    def block(self, title, a, b):
        self.items.append(f'(rectangle (start {xy(a)}) (end {xy(b)}) (stroke (width 0.25) (type default) (color 60 60 60 1)) '
                          f'(fill (type none)) (uuid "{uid()}"))')
        self.items.append(f'(text "{esc(title)}" (exclude_from_sim no) (at {xy((a[0] + 1.5, a[1] + 3))} 0) '
                          f'(effects (font (size 2.8 2.8) (thickness 0.56) (bold yes) (color 200 20 20 1)) (justify left bottom)) '
                          f'(uuid "{uid()}"))')

    # Embedded PNG (KiCad assumes 300 px per inch at scale 1).
    def image(self, path, p, scale=1.0):
        import base64
        data = base64.b64encode(Path(path).read_bytes()).decode()
        lines = " ".join(f'"{data[i:i + 76]}"' for i in range(0, len(data), 76))
        self.items.append(f'(image (at {xy(p)}) (scale {scale}) (uuid "{uid()}") (data {lines}))')

    def auto_ref(self, prefix):
        self.counters[prefix] = self.counters.get(prefix, 0) + 1
        return f"{prefix}{self.counters[prefix]:02d}"

    # ---- symbols
    def place(self, lib, name, ref, value, p, rot=0, footprint=None, layout=None):
        part = Part(self, lib, name, ref, value, p, rot, footprint, layout)
        self.items.append(part.sexpr())
        return part

    def power(self, kind, p):
        prefix = "#FLG" if kind == "PWR_FLAG" else "#PWR"
        return self.place("power", kind, self.auto_ref(prefix), kind, p)

    # 2-pin part with one pin on point p, extending in direction d. Returns far end.
    def series(self, p, d, kind, ref, value, footprint, layout=None):
        lib, name, half, native = {
            "R": ("Device", "R", 1.5, "v"), "C": ("Device", "C", 1.5, "v"),
            "CP": ("Device", "C_Polarized", 1.5, "v"), "LED": ("Device", "LED", 1.5, "h"),
            "SW": ("Switch", "SW_Push", 2.0, "h")}[kind]
        horizontal = d[0] != 0
        rot = 0 if horizontal == (native == "h") else 90
        if rot == 90 and layout is None:
            layout = ("hc" if kind in ("C", "CP") else "hr") if horizontal else "side"
        self.place(lib, name, ref, value, add(p, d, half), rot, footprint, layout)
        return add(p, d, 2 * half)

    # capacitor from a point on a horizontal rail down to GND
    def cap_to_gnd(self, p, kind, ref, value, footprint):
        self.wire(p, add(p, DN, 1))
        self.power("GND", self.series(add(p, DN, 1), DN, kind, ref, value, footprint))

    def write(self):
        libs = "\n".join(self.libs.values())
        body = "\n".join(self.items)
        OUT.write_text(f'''(kicad_sch (version 20231120) (generator "eeschema") (generator_version "8.0")
(uuid "{ROOT}")
(paper "A3")
(title_block (title "Home IR Blaster - ESP8266, 7x IR LED, IR receiver") (date "2026-11-12") (rev "1.4") (company "AIMS Interactive Private Limited (AIPL)")
 (comment 1 "ESP-12E + ULN2003A driver + TSOP38238 receiver, 6-pin UART header for programming")
 (comment 2 "IR send GPIO14, IR receive GPIO12 (as techiesms board), LED GPIO2, button GPIO0")
 (comment 3 "www.aimsint.in"))
(lib_symbols
{libs}
)
{body}
(sheet_instances (path "/" (page "1")))
)
''', encoding="utf-8")


class Part:
    def __init__(self, sch, lib, name, ref, value, p, rot, footprint, layout):
        self.sch, self.lib, self.name, self.ref, self.value = sch, lib, name, ref, value
        self.p, self.rot, self.footprint, self.layout = p, rot, footprint, layout
        self.lib_id = f"{lib}:{name}"
        if self.lib_id not in sch.libs:
            sch.libs[self.lib_id] = flat_symbol(lib, name)
        self.pins = pins(lib, name)

    def _find(self, key):
        if key in self.pins:
            return self.pins[key]
        for pin in self.pins.values():
            if pin["name"] == key:
                return pin
        raise KeyError(f"{self.ref}: no pin {key}")

    def pin(self, key):
        pin = self._find(key)
        r = math.radians(self.rot)
        px, py = pin["x"] / U, pin["y"] / U
        rx = px * math.cos(r) - py * math.sin(r)
        ry = px * math.sin(r) + py * math.cos(r)
        return (round((self.p[0] + rx) * 2) / 2, round((self.p[1] - ry) * 2) / 2)

    def sexpr(self):
        props = _top_properties(self.sch.libs[self.lib_id])
        out = [f'(symbol (lib_id "{self.lib_id}") (at {xy(self.p)} {self.rot}) (unit 1) (exclude_from_sim no) '
               f'(in_bom yes) (on_board yes) (dnp no) (uuid "{uid()}")']
        x, y = self.p[0] * U, self.p[1] * U
        lay = self.layout
        for key in ("Reference", "Value", "Footprint", "Datasheet", "Description"):
            txt = props.get(key, "")
            m = re.search(r'\(property "[^"]*" "((?:[^"\\]|\\.)*)"\s*\(at\s+([-\d.]+)\s+([-\d.]+)(?:\s+([-\d.]+))?\)', txt)
            val, px, py, ang = (m.group(1), float(m.group(2)), float(m.group(3)), float(m.group(4) or 0)) if m else ("", 0, 0, 0)
            hide = "(hide yes)" in txt or key in ("Footprint", "Datasheet", "Description")
            just = re.search(r'\(justify ([^)]*)\)', txt)
            just = f" (justify {just.group(1)})" if just else ""
            if key == "Reference":
                val = self.ref
                hide = hide or self.ref.startswith("#")
            elif key == "Value":
                val = esc(self.value)
            elif key == "Footprint" and self.footprint:
                val = self.footprint
            fx, fy = x + px, y - py
            if lay and key in ("Reference", "Value"):
                first = key == "Reference"
                # text angle is relative to the symbol: 90 on a 90-degree part reads horizontally
                ang, just = (90 if self.rot in (90, 270) else 0), ""
                if isinstance(lay, dict):       # explicit offsets in mm
                    dx, dy = lay["ref" if first else "val"]
                    fx, fy = x + dx, y + dy
                elif lay in ("hr", "hc"):       # horizontal part: ref above, value below
                    up, dn = (2.3, 2.5) if lay == "hr" else (3.3, 3.6)
                    fx, fy = x, y + (-up if first else dn)
                elif lay in ("above", "below"):  # horizontal part: ref and value on one line
                    fx, fy = x + (-2.4 if first else 2.2), y + (-2.3 if lay == "above" else 2.5)
                else:                           # vertical part: text on its left
                    fx, fy = x - 7.5, y + (-1.3 if first else 1.3)
            out.append(f' (property "{key}" "{val}" (at {round(fx, 3):g} {round(fy, 3):g} {ang:g}) '
                       f'(effects (font (size 1.27 1.27)){just}{" (hide yes)" if hide else ""}))')
        for num in self.pins:
            out.append(f' (pin "{num}" (uuid "{uid()}"))')
        out.append(f' (instances (project "{PROJECT}" (path "/{ROOT}" (reference "{self.ref}") (unit 1)))))')
        return "\n".join(out)


# =========================================================================
FP_R = "Resistor_SMD:R_0805_2012Metric"
FP_R1206 = "Resistor_SMD:R_1206_3216Metric"
FP_C = "Capacitor_SMD:C_0805_2012Metric"
FP_CP = "Capacitor_THT:CP_Radial_D8.0mm_P3.50mm"
FP_IRLED = "LED_THT:LED_D5.0mm_IRGrey"
FP_LED = "LED_SMD:LED_0805_2012Metric"
FP_SW = "Button_Switch_SMD:SW_SPST_TL3342"
L, R_, UP, DN = (-1, 0), (1, 0), (0, -1), (0, 1)
LED_TXT = {"ref": (0, -2.7), "val": (0, 3.5)}

s = Sch()

# ============================================================ POWER SUPPLY
s.block("Power Supply  5V in, 3.3V out", (8, 12), (78, 33))
Y = 23
j2 = s.place("Connector_Generic", "Conn_01x02", "J2", "5V IN", (14, 24), rot=180,
             footprint="TerminalBlock:TerminalBlock_bornier-2_P5.08mm",
             layout={"ref": (-1.3, 5.6), "val": (-1.3, 8.1)})
u1 = s.place("Regulator_Linear", "AMS1117-3.3", "U1", "AMS1117-3.3", (44, Y))
vin, gnd_in = j2.pin("2"), j2.pin("1")
s.wire(vin, (21, Y), (26, Y), (31, Y), (36, Y), u1.pin("VI"))
s.junction((21, Y), (26, Y), (31, Y), (36, Y))
s.power("PWR_FLAG", (21, Y))
s.power("+5V", (26, Y))
s.cap_to_gnd((31, Y), "CP", "C3", "470uF 10V", FP_CP)
s.cap_to_gnd((36, Y), "C", "C1", "10uF", FP_C)
s.wire(gnd_in, (19, gnd_in[1]), (19, 27))
s.power("GND", (19, 27))
s.wire(u1.pin("GND"), add(u1.pin("GND"), DN, 1))
s.power("GND", add(u1.pin("GND"), DN, 1))
s.wire(u1.pin("VO"), (52, Y), (61, Y), (67, Y))
s.junction((52, Y), (61, Y))
s.cap_to_gnd((52, Y), "C", "C2", "22uF", FP_C)
far = s.series((61, Y), DN, "R", "R22", "1k", FP_R)
s.power("GND", s.series(far, DN, "LED", "D9", "PWR green", FP_LED))
s.power("+3V3", (67, Y))
s.text("J2: pin 1 = GND, pin 2 = +5V", (9.5, 31.5))
s.power("PWR_FLAG", (73, 25))
s.wire((73, 25), (73, 27))
s.power("GND", (73, 27))

# ============================================================ PROGRAMMING HEADER
s.block("Programming Header", (8, 36), (46, 66))
j1 = s.place("Connector_Generic", "Conn_01x06", "J1", "UART 1x6", (16, 48), rot=180,
             footprint="Connector_PinHeader_2.54mm:PinHeader_1x06_P2.54mm_Vertical",
             layout={"ref": (-1.3, -10.5), "val": (-1.3, 8.4)})
s.nc(j1.pin("6"))
s.wire(j1.pin("5"), (24, j1.pin("5")[1]))
s.port("ESP_TX", (24, j1.pin("5")[1]), R_, "input")
s.wire(j1.pin("4"), (24, j1.pin("4")[1]))
s.port("ESP_RX", (24, j1.pin("4")[1]), R_, "output")
s.wire(j1.pin("3"), (36, j1.pin("3")[1]))
s.power("+5V", (36, j1.pin("3")[1]))
s.nc(j1.pin("2"))
g = j1.pin("1")
s.wire(g, (21, g[1]), (21, g[1] + 2))
s.power("GND", (21, g[1] + 2))
s.text("\n".join(["FTDI pin order:", "1 GND", "2 CTS  (not connected)", "3 5V", "4 TXD of programmer",
                  "5 RXD of programmer", "6 DTR  (not connected)"]), (25, 59.5))
s.text("To flash: hold FLASH, tap RESET, release FLASH.\nPower from J1 pin 3 or J2, not both at once.", (9.5, 65))

# ============================================================ ESP8266
s.block("ESP8266", (50, 36), (119, 72))
u3 = s.place("RF_Module", "ESP-12E", "U3", "ESP-12F", (80, 60))
# supply + decoupling
vcc = u3.pin("VCC")
top = (vcc[0], 48)
s.wire(vcc, top, add(top, UP, 1))
s.power("+3V3", add(top, UP, 1))
s.wire(top, (92, 48))
s.junction(top)
s.power("GND", s.series((92, 48), DN, "C", "C4", "100nF", FP_C))
s.wire(u3.pin("GND"), add(u3.pin("GND"), DN, 1))
s.power("GND", add(u3.pin("GND"), DN, 1))
# RESET: pull-up, button, filter capacitor
rst = u3.pin("~{RST}")
n = (62, 46)
s.wire(rst, (73, rst[1]), (73, 46), (68, 46), n)
s.junction((68, 46), n)
s.power("+3V3", s.series(n, UP, "R", "R3", "10k", FP_R))
s.power("GND", s.series(n, DN, "SW", "SW1", "RESET", FP_SW))
s.power("GND", s.series((68, 46), DN, "C", "C8", "100nF", FP_C))
# EN pull-up
en = u3.pin("EN")
s.wire(en, add(en, L, 3))
far = s.series(add(en, L, 3), L, "R", "R4", "10k", FP_R)
s.wire(far, add(far, L, 1))
s.power("+3V3", add(far, L, 1))
# GPIO0: pull-up + FLASH button
g0 = u3.pin("GPIO0")
n = (114, 53)
s.wire(g0, (87, g0[1]), (87, 53), n)
s.junction(n)
s.power("+3V3", s.series(n, UP, "R", "R5", "10k", FP_R))
s.power("GND", s.series(n, DN, "SW", "SW2", "FLASH", FP_SW))
# UART to the programming header
tx, rx = u3.pin("GPIO1/TXD"), u3.pin("GPIO3/RXD")
s.wire(tx, add(tx, R_, 3))
far = s.series(add(tx, R_, 3), R_, "R", "R8", "470", FP_R, layout="above")
s.wire(far, add(far, R_, 1))
s.port("ESP_TX", add(far, R_, 1), R_, "output")
s.wire(rx, add(rx, R_, 3))
far = s.series(add(rx, R_, 3), R_, "R", "R9", "470", FP_R, layout="below")
s.wire(far, add(far, R_, 1))
s.port("ESP_RX", add(far, R_, 1), R_, "input")
# GPIO2 boot strap pull-up (the module's blue LED is on this pin)
g2 = u3.pin("GPIO2")
s.wire(g2, add(g2, R_, 16))
far = s.series(add(g2, R_, 16), R_, "R", "R6", "10k", FP_R)
s.wire(far, add(far, R_, 1))
s.power("+3V3", add(far, R_, 1))
# IR signals
p = u3.pin("GPIO12")
s.wire(p, add(p, R_, 3))
s.port("IR_RX", add(p, R_, 3), R_, "input")
p = u3.pin("GPIO14")
s.wire(p, add(p, R_, 3))
s.port("IR_TX", add(p, R_, 3), R_, "output")
# GPIO15 boot strap pull-down
g15 = u3.pin("GPIO15")
s.wire(g15, add(g15, R_, 12))
far = s.series(add(g15, R_, 12), R_, "R", "R7", "10k", FP_R)
s.wire(far, add(far, R_, 1))
s.power("GND", add(far, R_, 1))
for k in ("ADC", "CS0", "MISO", "GPIO9", "GPIO10", "MOSI", "SCLK", "GPIO4", "GPIO5", "GPIO13", "GPIO16"):
    s.nc(u3.pin(k))

# ============================================================ IR TRANSMITTER
s.block("IR Transmitter", (122, 12), (160, 50))
u4 = s.place("Transistor_Array", "ULN2003A", "U4", "ULN2003A", (136, 30), footprint="Package_DIP:DIP-16_W7.62mm")
bus_x = u4.pin("1")[0] - 2
for i in range(1, 8):
    p = u4.pin(str(i))
    s.wire(p, (bus_x, p[1]))
    if i < 7:
        s.wire((bus_x, p[1]), (bus_x, p[1] + 1))
    if 1 < i < 7:
        s.junction((bus_x, p[1]))
mid = (bus_x, u4.pin("4")[1])
tap = add(mid, L, 3)
s.wire(mid, tap, add(tap, L, 1))
s.junction(tap)
s.port("IR_TX", add(tap, L, 1), L, "input")
s.power("GND", s.series(tap, DN, "R", "R12", "10k", FP_R))
com = u4.pin("COM")
s.wire(com, add(com, R_, 2))
s.power("+5V", add(com, R_, 2))
s.wire(u4.pin("GND"), add(u4.pin("GND"), DN, 1))
s.power("GND", add(u4.pin("GND"), DN, 1))
x0 = u4.pin("O1")[0]
led_x, rail_x = x0 + 9, x0 + 18
rows = []
for k in range(7):
    o = u4.pin(f"O{k + 1}")
    row_y = 20 + 3.5 * k
    turn_x = x0 + {0: 3, 1: 4, 2: 5, 3: 6, 4: 5, 5: 4, 6: 3}[k]
    s.wire(o, (turn_x, o[1]), (turn_x, row_y))
    if k == 6:  # visible "transmitting" LED shares output 7
        s.wire((turn_x, row_y), (led_x - 1, row_y), (led_x, row_y))
        s.junction((led_x - 1, row_y))
    else:
        s.wire((turn_x, row_y), (led_x, row_y))
    a = s.series((led_x, row_y), R_, "LED", f"D{k + 1}", "TSAL6200", FP_IRLED, layout=LED_TXT)
    s.wire(a, add(a, R_, 1))
    far = s.series(add(a, R_, 1), R_, "R", f"R{14 + k}", "27R", FP_R1206)
    s.wire(far, (rail_x, row_y))
    rows.append(row_y)
ind_y = rows[-1] + 3.5
s.wire((led_x - 1, rows[-1]), (led_x - 1, ind_y), (led_x, ind_y))
a = s.series((led_x, ind_y), R_, "LED", "D8", "TX red", FP_LED, layout=LED_TXT)
s.wire(a, add(a, R_, 1))
far = s.series(add(a, R_, 1), R_, "R", "R21", "470R", FP_R)
s.wire(far, (rail_x, ind_y))
rows.append(ind_y)
for a, b in zip(rows, rows[1:]):
    s.wire((rail_x, a), (rail_x, b))
    if a != rows[0]:
        s.junction((rail_x, a))
s.wire((rail_x, rows[0]), (rail_x, rows[0] - 2))
s.junction((rail_x, rows[0]))
s.power("+5V", (rail_x, rows[0] - 2))

# ============================================================ IR RECEIVER
s.block("IR Receiver", (8, 69), (46, 96))
u5 = s.place("Interface_Optical", "TSOP382xx", "U5", "TSOP38238 / VS1838B", (16, 86))
out, vs, gnd = u5.pin("OUT"), u5.pin("Vs"), u5.pin("GND")
s.wire(out, (31, out[1]))
s.port("IR_RX", (31, out[1]), R_, "output")
n1, n2 = (23, 80), (29, 80)
s.wire(vs, (n1[0], vs[1]), n1, n2, (34, 80))
s.junction(n1, n2)
s.power("+3V3", s.series(n1, UP, "R", "R13", "100R", FP_R))
s.power("GND", s.series(n2, DN, "C", "C7", "4.7uF", FP_C))
s.power("PWR_FLAG", (34, 80))
s.wire(gnd, (23, gnd[1]))
s.power("GND", (23, gnd[1]))

# ============================================================ NOTES
s.block("Notes", (50, 78), (119, 96))
s.text("\n".join([
    "1. Boot straps: GPIO0 high, GPIO2 high, GPIO15 low, EN high.",
    "2. ULN2003A inputs have internal pull-downs; R12 keeps the LEDs off while GPIO14 floats.",
    "3. IR LED current = (5 V - 1.35 V LED - 0.95 V ULN) / 27 R = ~100 mA peak, pulsed at 38 kHz.",
    "   R14-R20: 1206 / 0.25 W. Aim the 7 LEDs in different directions for room coverage.",
    "4. Status LED = blue LED on the ESP-12 module (GPIO2). D8 lights while transmitting.",
    "5. Programmer: FT232 at 3.3 V logic if it has a jumper; R8/R9 limit current if it is 5 V.",
    "6. Place C3 (470 uF) close to the IR LEDs.",
]), (51.5, 94.5))

# ============================================================ COMPANY
LOGO = Path(__file__).resolve().parent.parent.parent / "assets" / "logo_transparent.png"
s.image(LOGO, (128, 90), 0.8)
s.items.append(f'(text "AIPL" (exclude_from_sim no) (at {xy((133, 89.5))} 0) '
               f'(effects (font (size 4 4) (thickness 0.8) (bold yes)) (justify left bottom)) (uuid "{uid()}"))')
s.text("AIMS Interactive Private Limited", (133, 91.5), 1.8)
s.text("www.aimsint.in", (133, 93), 1.5)

s.write()
print("wrote", OUT, "-", len(s.items), "items")
