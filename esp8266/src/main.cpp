// Home IR Blaster firmware for ESP8266 (ESP-12E / NodeMCU / D1 mini)
//
//  - Learns IR remotes through a TSOP/VS1838 receiver and replays them through
//    7 IR LEDs driven by a ULN2003A.
//  - Phone-friendly web page: saved buttons, learning, air-conditioner panel.
//  - Standalone: it is its own WiFi hotspot and never joins a router.
//    Default WiFi password 88888888, changeable on the Settings tab.
//  - Flashed over the 6-pin UART header.
//
// AIMS Interactive Private Limited (AIPL) - https://www.aimsint.in
//
// Built on https://github.com/crankyoldgit/IRremoteESP8266

#include <Arduino.h>
#include <ESP8266WiFi.h>
#include <ESP8266WebServer.h>
#include <DNSServer.h>
#include <LittleFS.h>
#include <ArduinoJson.h>
#include <IRremoteESP8266.h>
#include <IRsend.h>
#include <IRrecv.h>
#include <IRac.h>
#include <IRutils.h>
#include "web_ui.h"

// ---------------------------------------------------------------- hardware
// IR pins match the techiesms Universal IR Blaster V2 schematic.
static const uint16_t PIN_IR_SEND = 14;  // GPIO14 (D5) -> ULN2003A IN1..IN7
static const uint16_t PIN_IR_RECV = 12;  // GPIO12 (D6) <- IR receiver OUT
static const uint8_t PIN_LED = 2;        // GPIO2  (D4) on-module LED, active low
static const uint8_t PIN_BTN = 0;        // GPIO0  (D3) FLASH button, active low

static const char *FW_VERSION = "1.0.0";
static const char *DEFAULT_AP_PASS = "88888888";  // WiFi password until the user changes it
static const IPAddress AP_IP(192, 168, 4, 1);
static const char *CODE_DIR = "/c";
static const char *CONFIG_FILE = "/config.json";
static const char *LAYOUT_FILE = "/layout.json";

static const uint16_t CAPTURE_BUF = 1024;  // long enough for AC remotes
static const uint8_t RX_TIMEOUT_MS = 50;   // gap that ends a message
static const uint16_t MAX_RAW = 1024;

// ---------------------------------------------------------------- globals
struct Config {
  String name = "IR Blaster";
  String webPass;
  String apPass = DEFAULT_AP_PASS;  // hotspot password, 8-63 characters
} cfg;

IRsend irsend(PIN_IR_SEND);
IRrecv irrecv(PIN_IR_RECV, CAPTURE_BUF, RX_TIMEOUT_MS, true);
IRac ac(PIN_IR_SEND);
decode_results results;
stdAc::state_t acPrev;
bool acPrevValid = false;

ESP8266WebServer server(80);
DNSServer dns;

String lastCodeJson;  // decoded form of the last received signal
String lastRawJson;   // raw timings of the last received signal
String lastDesc;      // human readable description (AC state)
uint32_t lastSeq = 0;
uint32_t ledOffAt = 0;
uint32_t restartAt = 0;
uint32_t btnDownAt = 0;

// ---------------------------------------------------------------- helpers
void ledFlash(uint16_t ms = 80) {
  digitalWrite(PIN_LED, LOW);
  ledOffAt = millis() + ms;
}

bool validName(const String &n) {
  if (n.length() < 1 || n.length() > 24) return false;
  for (size_t i = 0; i < n.length(); i++) {
    char c = n[i];
    if (!isalnum(c) && c != '_' && c != '-') return false;
  }
  return true;
}

String codePath(const String &name) { return String(CODE_DIR) + "/" + name; }

// Accepts true/false, 0/1, "On"/"Off"/"Yes"/"No"...
bool jsonBool(JsonVariantConst v, bool def) {
  if (v.isNull()) return def;
  if (v.is<bool>()) return v.as<bool>();
  if (v.is<const char *>()) return IRac::strToBool(v.as<const char *>(), def);
  if (v.is<int>()) return v.as<int>() != 0;
  return def;
}

const char *jsonStr(JsonVariantConst v, const char *def) {
  return v.is<const char *>() ? v.as<const char *>() : def;
}

// "0x12AB" / "12AB" -> bytes. Returns number of bytes, 0 on error.
uint16_t hexToBytes(const char *hex, uint8_t *out, uint16_t maxLen) {
  if (hex[0] == '0' && (hex[1] == 'x' || hex[1] == 'X')) hex += 2;
  size_t len = strlen(hex);
  if (len == 0 || (len & 1) || len / 2 > maxLen) return 0;
  for (size_t i = 0; i < len / 2; i++) {
    char b[3] = {hex[2 * i], hex[2 * i + 1], 0};
    if (!isxdigit(b[0]) || !isxdigit(b[1])) return 0;
    out[i] = (uint8_t)strtoul(b, nullptr, 16);
  }
  return len / 2;
}

// ---------------------------------------------------------------- config
void loadConfig() {
  File f = LittleFS.open(CONFIG_FILE, "r");
  if (!f) return;
  JsonDocument d;
  if (!deserializeJson(d, f)) {
    cfg.name = jsonStr(d["name"], cfg.name.c_str());
    cfg.webPass = jsonStr(d["webPass"], "");
    cfg.apPass = jsonStr(d["apPass"], DEFAULT_AP_PASS);
    if (cfg.apPass.length() < 8 || cfg.apPass.length() > 63) cfg.apPass = DEFAULT_AP_PASS;
    if (cfg.name.length() < 1 || cfg.name.length() > 32) cfg.name = "IR Blaster";
  }
  f.close();
}

bool saveConfig() {
  JsonDocument d;
  d["name"] = cfg.name;
  d["webPass"] = cfg.webPass;
  d["apPass"] = cfg.apPass;
  File f = LittleFS.open(CONFIG_FILE, "w");
  if (!f) return false;
  serializeJson(d, f);
  f.close();
  return true;
}

// ---------------------------------------------------------------- IR send
// Sends one code described by a JSON object:
//   {"Protocol":"NEC","Bits":32,"Data":"0x20DF10EF","Repeat":0}
//   {"Protocol":"DAIKIN","Data":"0x11DA27..."}          (AC state bytes)
//   {"Protocol":"RAW","Freq":38,"Raw":[9000,4500,560,...]}
bool sendCode(JsonObjectConst o, String &err) {
  uint16_t repeat = o["Repeat"] | 0;
  bool ok = false;

  if (o["Raw"].is<JsonArrayConst>()) {
    JsonArrayConst a = o["Raw"].as<JsonArrayConst>();
    size_t n = a.size();
    if (n == 0 || n > MAX_RAW) {
      err = "Raw must have 1.." + String(MAX_RAW) + " entries";
      return false;
    }
    uint16_t *buf = new (std::nothrow) uint16_t[n];
    if (!buf) {
      err = "Out of memory";
      return false;
    }
    size_t i = 0;
    for (JsonVariantConst v : a) buf[i++] = v.as<uint16_t>();
    uint16_t freq = o["Freq"] | 38;
    irrecv.pause();
    for (uint16_t r = 0; r <= repeat; r++) {
      irsend.sendRaw(buf, n, freq);
      if (r < repeat) delay(40);
    }
    irrecv.resume();
    delete[] buf;
    ok = true;
  } else {
    const char *proto = jsonStr(o["Protocol"], jsonStr(o["Vendor"], ""));
    decode_type_t t = strToDecodeType(proto);
    if (t == decode_type_t::UNKNOWN) {
      err = String("Unknown protocol '") + proto + "'";
      return false;
    }
    if (hasACState(t)) {
      uint8_t state[kStateSizeMax];
      uint16_t n = hexToBytes(jsonStr(o["Data"], ""), state, kStateSizeMax);
      if (!n) {
        err = "Data must be a hex string of the state bytes";
        return false;
      }
      irrecv.pause();
      ok = irsend.send(t, state, n);
      irrecv.resume();
    } else {
      uint64_t data;
      if (o["Data"].is<const char *>()) data = strtoull(o["Data"].as<const char *>(), nullptr, 16);
      else if (o["Data"].is<uint64_t>()) data = o["Data"].as<uint64_t>();
      else {
        err = "Data missing";
        return false;
      }
      uint16_t bits = o["Bits"] | IRsend::defaultBits(t);
      uint16_t minRep = IRsend::minRepeats(t);
      irrecv.pause();
      ok = irsend.send(t, data, bits, repeat > minRep ? repeat : minRep);
      irrecv.resume();
    }
    if (!ok) err = String("Protocol '") + proto + "' cannot be sent";
  }
  if (ok) ledFlash();
  return ok;
}

bool sendCodeString(const String &json, String &err) {
  JsonDocument d;
  DeserializationError e = deserializeJson(d, json);
  if (e || !d.is<JsonObject>()) {
    err = "Bad JSON";
    return false;
  }
  return sendCode(d.as<JsonObjectConst>(), err);
}

bool pressButton(const String &name, String &err) {
  if (!validName(name)) {
    err = "Invalid name";
    return false;
  }
  File f = LittleFS.open(codePath(name), "r");
  if (!f) {
    err = "No button named '" + name + "'";
    return false;
  }
  JsonDocument d;
  DeserializationError e = deserializeJson(d, f);
  f.close();
  if (e) {
    err = "Stored code is corrupt";
    return false;
  }
  return sendCode(d.as<JsonObjectConst>(), err);
}

// Air conditioner: {"Vendor":"DAIKIN","Power":"On","Mode":"Cool","Temp":24,...}
// (same fields as Tasmota's IRhvac command)
bool sendAc(JsonObjectConst o, String &err) {
  const char *vendor = jsonStr(o["Vendor"], jsonStr(o["Protocol"], ""));
  decode_type_t t = strToDecodeType(vendor);
  if (!IRac::isProtocolSupported(t)) {
    err = String("Unsupported AC vendor '") + vendor + "'";
    return false;
  }
  stdAc::state_t s;
  IRac::initState(&s);
  s.protocol = t;
  if (o["Model"].is<const char *>()) s.model = IRac::strToModel(o["Model"].as<const char *>());
  else s.model = o["Model"] | -1;
  s.power = jsonBool(o["Power"], true);
  s.mode = IRac::strToOpmode(jsonStr(o["Mode"], "Auto"));
  s.celsius = jsonBool(o["Celsius"], true);
  s.degrees = o["Temp"] | 24.0f;
  if (o["FanSpeed"].is<int>()) {
    int f = o["FanSpeed"].as<int>();
    s.fanspeed = (f >= 0 && f <= 5) ? (stdAc::fanspeed_t)f : stdAc::fanspeed_t::kAuto;
  } else {
    s.fanspeed = IRac::strToFanspeed(jsonStr(o["FanSpeed"], "Auto"));
  }
  s.swingv = IRac::strToSwingV(jsonStr(o["SwingV"], "Off"));
  s.swingh = IRac::strToSwingH(jsonStr(o["SwingH"], "Off"));
  s.quiet = jsonBool(o["Quiet"], false);
  s.turbo = jsonBool(o["Turbo"], false);
  s.econo = jsonBool(o["Econo"], false);
  s.light = jsonBool(o["Light"], true);
  s.filter = jsonBool(o["Filter"], false);
  s.clean = jsonBool(o["Clean"], false);
  s.beep = jsonBool(o["Beep"], false);
  s.sleep = o["Sleep"] | -1;
  s.clock = -1;

  irrecv.pause();
  bool ok = ac.sendAc(s, acPrevValid ? &acPrev : nullptr);
  irrecv.resume();
  if (!ok) {
    err = "AC send failed";
    return false;
  }
  acPrev = s;
  acPrevValid = true;
  ledFlash();
  return true;
}

// ---------------------------------------------------------------- IR receive
void irLoop() {
  if (!irrecv.decode(&results)) return;
  if (results.repeat) return;  // "key held down" frames carry no data
  ledFlash();

  // Raw timings - always kept so that anything can be replayed.
  uint16_t rawLen = getCorrectedRawLength(&results);
  uint16_t *raw = resultToRawArray(&results);
  lastRawJson = "";
  if (raw) {
    lastRawJson.reserve(40 + rawLen * 6);
    lastRawJson = F("{\"Protocol\":\"RAW\",\"Freq\":38,\"Raw\":[");
    for (uint16_t i = 0; i < rawLen; i++) {
      if (i) lastRawJson += ',';
      lastRawJson += raw[i];
    }
    lastRawJson += "]}";
    delete[] raw;
  }

  if (results.decode_type == decode_type_t::UNKNOWN) {
    lastCodeJson = lastRawJson;
    lastDesc = results.overflow ? F("Unknown protocol - signal too long, capture was cut off")
                                : F("Unknown protocol - will be saved as raw timings");
  } else {
    JsonDocument d;
    d["Protocol"] = typeToString(results.decode_type);
    d["Bits"] = results.bits;
    if (hasACState(results.decode_type)) {
      String hex = "0x";
      uint16_t n = results.bits / 8;
      for (uint16_t i = 0; i < n && i < kStateSizeMax; i++) {
        if (results.state[i] < 0x10) hex += '0';
        hex += String(results.state[i], HEX);
      }
      hex.toUpperCase();
      hex.setCharAt(1, 'x');
      d["Data"] = hex;
    } else {
      String hex = uint64ToString(results.value, 16);
      d["Data"] = "0x" + hex;
    }
    lastCodeJson = "";
    serializeJson(d, lastCodeJson);
    lastDesc = IRAcUtils::resultAcToString(&results);
  }
  lastSeq++;
}

// ---------------------------------------------------------------- web
void sendCors() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

bool auth() {
  if (!cfg.webPass.length()) return true;
  if (server.authenticate("admin", cfg.webPass.c_str())) return true;
  sendCors();
  server.requestAuthentication();
  return false;
}

void replyOk() {
  sendCors();
  server.send(200, "application/json", F("{\"ok\":true}"));
}

void replyErr(int code, const String &msg) {
  sendCors();
  JsonDocument d;
  d["error"] = msg;
  String out;
  serializeJson(d, out);
  server.send(code, "application/json", out);
}

void setupWeb() {
  server.on("/", HTTP_GET, []() {
    if (!auth()) return;
    server.sendHeader("Content-Encoding", "gzip");
    server.send_P(200, "text/html", (const char *)INDEX_HTML_GZ, INDEX_HTML_GZ_LEN);
  });

  server.on("/index.html", HTTP_GET, []() {
    if (!auth()) return;
    server.sendHeader("Content-Encoding", "gzip");
    server.send_P(200, "text/html", (const char *)INDEX_HTML_GZ, INDEX_HTML_GZ_LEN);
  });

  server.on("/manifest.json", HTTP_GET, []() {
    server.send_P(200, "application/manifest+json", MANIFEST_JSON);
  });

  server.on("/sw.js", HTTP_GET, []() {
    server.send_P(200, "application/javascript", SW_JS);
  });

  server.on("/api/status", HTTP_GET, []() {
    if (!auth()) return;
    sendCors();
    JsonDocument d;
    d["version"] = FW_VERSION;
    d["name"] = cfg.name;
    d["ip"] = AP_IP.toString();
    d["clients"] = WiFi.softAPgetStationNum();
    d["heap"] = ESP.getFreeHeap();
    d["uptime"] = millis() / 1000;
    String out;
    serializeJson(d, out);
    server.send(200, "application/json", out);
  });

  server.on("/api/last", HTTP_GET, []() {
    if (!auth()) return;
    sendCors();
    JsonDocument d;
    d["seq"] = lastSeq;
    d["desc"] = lastDesc;
    String out;
    serializeJson(d, out);
    // splice the (possibly large) code in without re-parsing it
    out.remove(out.length() - 1);
    out += F(",\"code\":");
    out += lastCodeJson.length() ? lastCodeJson : String("null");
    out += '}';
    server.send(200, "application/json", out);
  });

  server.on("/api/codes", HTTP_GET, []() {
    if (!auth()) return;
    sendCors();
    String out = "[";
    Dir dir = LittleFS.openDir(CODE_DIR);
    while (dir.next()) {
      if (!validName(dir.fileName())) continue;
      if (out.length() > 1) out += ',';
      out += '"' + dir.fileName() + '"';
    }
    out += ']';
    server.send(200, "application/json", out);
  });

  // Remote-screen layout (groups, button size/colour/icon). The firmware only
  // stores it; the web page owns the format.
  server.on("/api/layout", HTTP_GET, []() {
    if (!auth()) return;
    sendCors();
    File f = LittleFS.open(LAYOUT_FILE, "r");
    if (!f) return server.send(200, "application/json", F("{}"));
    server.streamFile(f, "application/json");
    f.close();
  });

  server.on("/api/layout", HTTP_POST, []() {
    if (!auth()) return;
    const String &body = server.arg("plain");
    if (body.length() < 2 || body.length() > 8000) return replyErr(413, F("Layout too large"));
    if (body[0] != '{' || body[body.length() - 1] != '}') return replyErr(400, F("Bad JSON"));
    File f = LittleFS.open(LAYOUT_FILE, "w");
    if (!f || f.print(body) != body.length()) {
      if (f) f.close();
      return replyErr(500, F("Storage write failed (full?)"));
    }
    f.close();
    replyOk();
  });

  server.on("/api/save", HTTP_POST, []() {
    if (!auth()) return;
    String name = server.arg("name");
    if (!validName(name)) return replyErr(400, F("Invalid name"));
    const String &code = (server.arg("raw") == "1") ? lastRawJson : lastCodeJson;
    if (!code.length()) return replyErr(400, F("Nothing received yet"));
    File f = LittleFS.open(codePath(name), "w");
    if (!f || f.print(code) != code.length()) {
      if (f) f.close();
      return replyErr(500, F("Storage write failed (full?)"));
    }
    f.close();
    replyOk();
  });

  server.on("/api/delete", HTTP_POST, []() {
    if (!auth()) return;
    String name = server.arg("name");
    if (!validName(name) || !LittleFS.remove(codePath(name))) return replyErr(404, F("No such button"));
    replyOk();
  });

  server.on("/api/press", HTTP_ANY, []() {
    if (!auth()) return;
    String err;
    if (pressButton(server.arg("name"), err)) replyOk();
    else replyErr(400, err);
  });

  server.on("/api/sendlast", HTTP_POST, []() {
    if (!auth()) return;
    const String &code = (server.arg("raw") == "1") ? lastRawJson : lastCodeJson;
    if (!code.length()) return replyErr(400, F("Nothing received yet"));
    String err;
    if (sendCodeString(code, err)) replyOk();
    else replyErr(400, err);
  });

  server.on("/api/send", HTTP_POST, []() {
    if (!auth()) return;
    String err;
    if (sendCodeString(server.arg("plain"), err)) replyOk();
    else replyErr(400, err);
  });

  server.on("/api/ac", HTTP_POST, []() {
    if (!auth()) return;
    JsonDocument d;
    if (deserializeJson(d, server.arg("plain")) || !d.is<JsonObject>()) return replyErr(400, F("Bad JSON"));
    String err;
    if (sendAc(d.as<JsonObjectConst>(), err)) replyOk();
    else replyErr(400, err);
  });

  server.on("/api/acvendors", HTTP_GET, []() {
    if (!auth()) return;
    sendCors();
    String out = "[";
    for (int i = 1; i <= kLastDecodeType; i++) {
      if (!IRac::isProtocolSupported((decode_type_t)i)) continue;
      if (out.length() > 1) out += ',';
      out += '"' + typeToString((decode_type_t)i) + '"';
    }
    out += ']';
    server.send(200, "application/json", out);
  });

  server.on("/api/config", HTTP_GET, []() {
    if (!auth()) return;
    sendCors();
    JsonDocument d;  // passwords are never sent back
    d["name"] = cfg.name;
    String out;
    serializeJson(d, out);
    server.send(200, "application/json", out);
  });

  server.on("/api/config", HTTP_POST, []() {
    if (!auth()) return;
    JsonDocument d;
    if (deserializeJson(d, server.arg("plain")) || !d.is<JsonObject>()) return replyErr(400, F("Bad JSON"));
    String name = jsonStr(d["name"], cfg.name.c_str());
    name.trim();
    if (name.length() < 1 || name.length() > 32) return replyErr(400, F("Name must be 1-32 characters"));
    String apPass = cfg.apPass;
    if (d["apPass"].is<const char *>()) {
      apPass = d["apPass"].as<String>();
      if (apPass.length() < 8 || apPass.length() > 63) return replyErr(400, F("WiFi password must be 8-63 characters"));
    }
    cfg.name = name;
    cfg.apPass = apPass;
    if (d["webPass"].is<const char *>()) {
      String p = d["webPass"].as<String>();
      cfg.webPass = (p == "none") ? String() : p;
    }
    if (!saveConfig()) return replyErr(500, F("Could not save"));
    replyOk();
    restartAt = millis() + 1000;
  });

  // Anything else (including the phone's "is there internet?" probes) is sent
  // to the remote page, so it opens by itself after joining the hotspot.
  server.onNotFound([]() {
    if (server.method() == HTTP_OPTIONS) {
      sendCors();
      server.send(204);
      return;
    }
    server.sendHeader("Location", String("http://") + AP_IP.toString() + "/", true);
    server.send(302, "text/plain", "");
  });

  server.begin();
}

// ---------------------------------------------------------------- setup/loop
// Standalone WiFi hotspot. The blaster never joins a router: phones connect
// straight to it and every web address resolves to the remote page.
void startHotspot() {
  WiFi.persistent(false);
  WiFi.mode(WIFI_AP);
  WiFi.softAPConfig(AP_IP, AP_IP, IPAddress(255, 255, 255, 0));
  WiFi.softAP(cfg.name.c_str(), cfg.apPass.c_str(), 6, false, 4);
  dns.setErrorReplyCode(DNSReplyCode::NoError);
  dns.start(53, "*", AP_IP);
  Serial.printf("Hotspot \"%s\" up, open http://%s/\n", cfg.name.c_str(), AP_IP.toString().c_str());
}

void setup() {
  pinMode(PIN_IR_SEND, OUTPUT);
  digitalWrite(PIN_IR_SEND, LOW);  // IR LEDs off as early as possible
  pinMode(PIN_LED, OUTPUT);
  digitalWrite(PIN_LED, LOW);  // LED on while starting
  pinMode(PIN_BTN, INPUT_PULLUP);
  Serial.begin(115200);
  Serial.println();
  Serial.printf("Home IR Blaster %s\n", FW_VERSION);

  if (!LittleFS.begin()) {
    Serial.println(F("Formatting file system..."));
    LittleFS.format();
    LittleFS.begin();
  }
  LittleFS.mkdir(CODE_DIR);
  loadConfig();

  irsend.begin();
  startHotspot();
  setupWeb();

  irrecv.setUnknownThreshold(12);  // ignore short bursts of IR noise
  irrecv.enableIRIn();
  digitalWrite(PIN_LED, HIGH);
}

void loop() {
  dns.processNextRequest();
  server.handleClient();
  irLoop();

  uint32_t now = millis();
  if (ledOffAt && (int32_t)(now - ledOffAt) >= 0) {
    digitalWrite(PIN_LED, HIGH);
    ledOffAt = 0;
  }

  // Hold the FLASH button for 5 s to put the WiFi password back to the
  // default and remove the web password (saved buttons are kept).
  if (digitalRead(PIN_BTN) == LOW) {
    if (!btnDownAt) btnDownAt = now;
    else if (now - btnDownAt > 5000) {
      digitalWrite(PIN_LED, LOW);
      cfg.apPass = DEFAULT_AP_PASS;
      cfg.webPass = "";
      saveConfig();
      delay(500);
      ESP.restart();
    }
  } else {
    btnDownAt = 0;
  }

  if (restartAt && (int32_t)(now - restartAt) >= 0) {
    delay(100);
    ESP.restart();
  }
}
