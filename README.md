# Wireless Load Cell Module – Capstone Project

**University of Canberra – Semester 2, 2025**  
**Capstone Project ID:** 11522-S2-42  
**Group Members:**  
u3269200 · u3295146 · u3292486 · u3290387  

---

## Project Overview
This project demonstrates the design and implementation of a **Wireless Load Cell Measurement Module** that enables real-time weight sensing, wireless data transmission, and interactive visualization through a **browser-based dashboard**.

It combines:
- **ESP32 Microcontroller + HX711** for signal acquisition and wireless communication  
- **React.js Web UI** for live display, data logging, unit conversion, and weight fluctuation visualization  

The system operates as a self-contained Wi-Fi network (no external server required), allowing users to connect and monitor readings directly through a local web browser.

---

## Load Cell → HX711 Amplifier → ESP32 → Wi-Fi (SoftAP/Hotspot) → Web UI (React)

---

### Components
| Component | Description |
|------------|-------------|
| **ESP32-S3** | Microcontroller handling data acquisition, Wi-Fi, and HTTP server |
| **HX711** | 24-bit ADC amplifier for load cell signal conditioning |
| **Load Cell** | Weight sensor converting applied force to electrical signal |
| **React Web UI** | Browser interface for live display, unit conversion, taring, history, and CSV export |

---

## Features
### Hardware (ESP32)
- Real-time load cell readings in grams
- Built-in HTTP server (`/json` endpoint) serving JSON data
- `/tare` endpoint for remote taring
- Operates in SoftAP mode (default IP `192.168.4.1`)
- JSON format response:  
  ```json
  { "weight_g": 123.45, "raw": 8388608, "ready": 1 }

## User Interface (React)
	•	Displays current weight in grams, kilograms, pounds, or ounces
	•	Tare button to zero the scale remotely
	•	Record button to log readings with timestamps
	•	History view with CSV export
	•	Fluctuation chart for dynamic visualization of weight changes
	•	Start/Stop controls for data capture
	•	Responsive, minimalist UI designed for educational and research use

## Folder Structure
<pre>
wireless_loadcell_capstone_11522-S2-42/
├── hx711-esp32/               # Arduino code for ESP32 + HX711
│   ├── arduino.ino
│   └── ...
│
├── ui_react/                  # React web dashboard
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── App.js
│
├── README.md
└── .gitignore
</pre>


## How to Run
1. Flash the ESP32
	1.	Open esp32/main.ino in Arduino IDE.
	2.	Select ESP32-S3 (or your variant) as the board.
	3.	Upload the code.
	4.	Open the Serial Monitor to verify startup messages:
        AP SSID: ESP32-S3-Scale
        AP IP:   192.168.4.1
        HTTP server started
    5.	Connect your computer to ESP32-S3-Scale Wi-Fi (password 12345678).

2. Run the Web UI
	1.	Navigate to the UI folder:
        cd ui
        npm install
        npm start
3. Open your browser at http://localhost:3000.
4. The app fetches weight data from http://192.168.4.1/json automatically.

## Demo Features
	•	Live reading display with conversion
	•	Interactive chart of weight fluctuations
	•	Unit switching (g, kg, lb, oz)
	•	Data export in .csv format
	•	Connection status indicator
	•	Minimal responsive layout for desktop & mobile

## Technologies Used
	•	Hardware: ESP32-S3, HX711 Load Cell Amplifier
	•	Software:
            •	Arduino IDE (C/C++)
            •	React.js (JavaScript + TailwindCSS)
            •	Charting: Recharts
            •	RESTful Communication (HTTP JSON API)

## Educational Impact
This project supports:
	•	IoT and embedded system demonstrations
	•	Real-time data acquisition and visualization exercises
	•	Research and lab experiments in sensor calibration, biomechanics, and automation

## Contact

For technical queries or further collaboration:
Team Wireless Load Cell Module_ 11522-S2-42 _ University of Canberra



