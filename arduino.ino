#include <WiFi.h>
#include <WebServer.h>
#include "HX711.h"

// ===== SoftAP Configuration =====
const char* AP_SSID = "ESP32-S3-Scale";
const char* AP_PASS = "12345678";                 // 至少 8 位
IPAddress apIP  (192,168,4,1);
IPAddress apGW  (192,168,4,1);
IPAddress apMASK(255,255,255,0);

// ===== HX711 Pinout and Calibration =====
#define DT_PIN  4    // HX711 DT
#define SCK_PIN 5    // HX711 SCK
float CAL = 144.0f;  // Calibration Coefficient

HX711 scale;
WebServer server(80);

// ===== Operational Data (Non-Blocking Sampling + EMA Smoothing)=====
volatile float latestG = 0.0f;
volatile long  latestRaw = 0;
volatile bool  hxReady = false;

float ema = 0.0f;
bool  emaInit = false;
const float ALPHA = 0.2f;                  // Smoothness: 0.1 for greater stability, 0.3 for enhanced responsiveness
unsigned long lastSample = 0;
const unsigned long SAMPLE_PERIOD_MS = 200; // 5Hz 采样

// ===== CORS  =====
inline void addCORS() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

// ===== Minimalist Webpage (Displaying Current Data)=====
const char INDEX_HTML[] PROGMEM = R"HTML(
<!doctype html><html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>ESP32 Scale</title>
<style>
  body{font-family:system-ui,Segoe UI,Arial;margin:24px;background:#0b1020;color:#e9f1fb}
  .card{max-width:520px;background:#121a2e;border:1px solid rgba(255,255,255,.08);
        border-radius:14px;padding:16px;box-shadow:0 6px 24px rgba(0,0,0,.25)}
  h1{margin:.2rem 0 1rem;font-size:20px}
  .big{font-size:56px;font-weight:800;letter-spacing:-1px}
  .muted{color:#8aa0b5}
  button{height:40px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.1);
         background:#1a2338;color:#e9f1fb;cursor:pointer}
  .row{display:flex;gap:8px;margin-top:12px}
</style>
</head><body>
<div class="card">
  <h1>ESP32-S3 Wireless Scale</h1>
  <div class="muted">SSID: <b>ESP32-S3-Scale</b> · IP: <b>192.168.4.1</b></div>
  <div style="margin:16px 0" class="big"><span id="val">--</span> <span id="unit">g</span></div>
  <div class="row">
    <button onclick="tare()">Tare</button>
    <button onclick="unitCycle()">Unit: <span id="ubtn">g</span></button>
  </div>
  <div class="muted" id="status" style="margin-top:10px">Status: —</div>
  <div class="muted" style="margin-top:8px"><a href="/json" style="color:#3fa9f5">/json</a></div>
</div>
<script>
let unit="g";
function unitCycle(){
  unit = unit==="g"?"kg":unit==="kg"?"lb":"g";
  document.getElementById("ubtn").textContent = unit;
  document.getElementById("unit").textContent = unit;
}
function conv(g){
  if(unit==="kg") return (g/1000).toFixed(3);
  if(unit==="lb") return (g*0.0022046226).toFixed(3);
  return g.toFixed(1);
}
async function poll(){
  try{
    const ctrl = new AbortController();
    setTimeout(()=>ctrl.abort(), 1200);
    const r = await fetch("/json",{cache:"no-store",signal:ctrl.signal,mode:"cors"});
    if(!r.ok) throw new Error(r.statusText);
    const j = await r.json();
    document.getElementById("val").textContent = conv(j.weight_g);
    document.getElementById("status").textContent = 
      "Status: Connected · raw="+j.raw+" · ready="+j.ready;
  }catch(e){
    document.getElementById("status").textContent = "Status: Disconnected";
  }
}
async function tare(){
  try{ await fetch("/tare",{method:"POST",mode:"cors"});}catch(e){}
}
setInterval(poll, 1000);
poll();
</script>
</body></html>
)HTML";

// ===== router =====
void handleRoot(){
  addCORS();
  server.send(200,"text/html; charset=utf-8", INDEX_HTML);
}

void handleJson(){
  addCORS();
  server.sendHeader("Cache-Control","no-store");
  float g = latestG; long r = latestRaw; int ready = hxReady ? 1 : 0;
  char buf[112];
  snprintf(buf,sizeof(buf),
    "{\"weight_g\":%.3f,\"raw\":%ld,\"ready\":%d}", g, r, ready);
  server.send(200,"application/json",buf);
}

void handleTare(){
  addCORS();
  scale.tare(10);
  server.send(200,"text/plain","OK");
}

void setup(){
  Serial.begin(115200);
  delay(600);

  // —— SoftAP —— 
  WiFi.mode(WIFI_AP);
  WiFi.setSleep(false);
  #ifdef WIFI_POWER_19_5dBm
    WiFi.setTxPower(WIFI_POWER_19_5dBm);
  #endif
  WiFi.softAPConfig(apIP, apGW, apMASK);
  WiFi.softAP(AP_SSID, AP_PASS);

  Serial.print("AP SSID: "); Serial.println(AP_SSID);
  Serial.print("AP IP:   "); Serial.println(WiFi.softAPIP());

  // —— HX711 —— 
  scale.begin(DT_PIN, SCK_PIN);
  scale.set_scale(CAL);
  delay(300);
  scale.tare(10);
  Serial.println("Scale ready.");

  // —— HTTP router —— 
  server.on("/",     HTTP_GET,      handleRoot);
  server.on("/json", HTTP_GET,      handleJson);
  server.on("/tare", HTTP_POST,     handleTare);

  // CORS 预检 OPTIONS
  server.on("/json", HTTP_OPTIONS, [](){ addCORS(); server.send(204); });
  server.on("/tare", HTTP_OPTIONS, [](){ addCORS(); server.send(204); });

  server.on("/generate_204", [](){ server.send(204); });
  server.on("/favicon.ico",  [](){ server.send(204); });
  server.onNotFound([](){
    addCORS();
    server.send(404,"text/plain","Not found");
  });
  server.begin();
  Serial.println("HTTP server started");
}

void loop(){
  unsigned long now = millis();
  if (now - lastSample >= SAMPLE_PERIOD_MS){
    lastSample = now;
    if (scale.is_ready()){
      long raw = scale.read();
      hxReady = true;
      latestRaw = raw;

      float g = scale.get_units(1);
      if (!emaInit){ ema = g; emaInit = true; }
      else         { ema = ALPHA*g + (1-ALPHA)*ema; }
      latestG = ema;
    } else {
      hxReady = false;
    }
  }
  server.handleClient();
  delay(1);
}
