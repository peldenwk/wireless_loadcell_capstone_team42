import React, { useState, useEffect, useRef } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Label,
} from "recharts";

function App() {
  const [weightG, setWeightG] = useState(0);
  const [connected, setConnected] = useState(false);
  const [recording, setRecording] = useState(false);
  const [unit, setUnit] = useState("g");
  const [chartData, setChartData] = useState([]);
  const [message, setMessage] = useState("");

  const ESP32_URL = "http://192.168.4.1/json";
  const lastWeight = useRef(0);

  // Helpers
  const convertWeight = (grams, u) =>
    u === "kg"
      ? grams / 1000
      : u === "lb"
      ? grams * 0.00220462
      : u === "oz"
      ? grams * 0.035274
      : grams;

  const pad = (n) => n.toString().padStart(2, "0");
  const formatTimestamp = (d) =>
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

  // Fetch live data from ESP32
  useEffect(() => {
    const interval = setInterval(() => {
      fetch(ESP32_URL)
        .then((res) => {
          if (!res.ok) throw new Error("Network error");
          setConnected(true);
          return res.json();
        })
        .then((data) => {
          const weight = data.weight_g;
          setWeightG(weight);

          // Record fluctuations while recording (threshold to avoid noise)
          if (recording && Math.abs(weight - lastWeight.current) > 0.05) {
            const now = new Date();
            setChartData((prev) => [
              ...prev,
              {
                id: prev.length + 1,
                time: formatTimestamp(now),
                value: parseFloat(weight.toFixed(2)),
              },
            ]);
            lastWeight.current = weight;
          }
        })
        .catch((err) => {
          console.error("Error fetching:", err);
          setConnected(false);
        });
    }, 1000);

    return () => clearInterval(interval);
  }, [ESP32_URL, recording]);

  // Actions
  const handleTare = () => {
    fetch("http://192.168.4.1/tare", { method: "POST" }).catch((err) =>
      console.error("Tare failed:", err)
    );
    setWeightG(0);
    setMessage("Scale tared (reset to zero).");
    setTimeout(() => setMessage(""), 2000);
  };

  const handleStart = () => {
    setChartData([]);
    setRecording(true);
    setMessage("Recording started...");
    setTimeout(() => setMessage(""), 2000);
  };

  const handleStop = () => {
    setRecording(false);
    setMessage("Recording stopped.");
    setTimeout(() => setMessage(""), 2000);
  };

  const handleExportCSV = () => {
    if (chartData.length === 0) {
      alert("No recorded data to export!");
      return;
    }
    const headers = ["ID", "Time (HH:MM:SS)", "Weight (g)"];
    const rows = chartData.map((d) => [d.id, d.time, d.value]);
    const csv =
      [headers, ...rows]
        .map((r) =>
          r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
        )
        .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "fluctuation_readings.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleClearChart = () => {
    setChartData([]);
    setMessage("Chart cleared.");
    setTimeout(() => setMessage(""), 1500);
  };

  const displayedWeight = convertWeight(weightG, unit);

  // UI
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 flex flex-col justify-between">
      {/* Header */}
      <header className="bg-white py-6 shadow-md flex flex-col items-center relative">
        <img src="/uc-logo.jpg" alt="University of Canberra Logo" className="h-16 mb-3" />
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 text-center">
          Wireless Load Cell Dashboard
        </h1>
        <p className="text-sm text-gray-600 mt-1">Capstone Project ID: 11522-S2-42</p>
        <div className="absolute right-6 top-6 flex items-center gap-2">
          <span className={`h-3 w-3 rounded-full ${connected ? "bg-green-500" : "bg-red-500"}`}></span>
          <span className="text-sm font-medium text-gray-700">
            {connected ? "Connected" : "Device not connected"}
          </span>
        </div>
      </header>

      {/* Main */}
      <main className="flex flex-col items-center justify-center flex-grow p-6">
        {/* Current weight */}
        <div className="bg-white shadow-xl rounded-2xl p-10 mb-6 w-full max-w-md text-center">
          <p className="text-gray-500 text-lg">Current Weight</p>
          <h2 className="text-5xl font-extrabold mt-3" style={{ color: "#2596be" }}>
            {displayedWeight.toFixed(3)} {unit}
          </h2>
          {!connected && <p className="text-red-500 text-sm mt-3">Device not connected</p>}
          {message && <p className="text-green-600 text-sm mt-3">{message}</p>}

          {/* Unit Selector */}
          <div className="mt-6 flex justify-center gap-2 flex-wrap">
            {["g", "kg", "lb", "oz"].map((u) => (
              <button
                key={u}
                onClick={() => setUnit(u)}
                className={`px-3 py-1 text-sm rounded-md shadow-sm ${
                  unit === u ? "bg-gray-500 text-white" : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
                title={`Switch to ${u.toUpperCase()}`}
              >
                {u.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Tare below units */}
          <div className="mt-6">
            <button
              onClick={handleTare}
              disabled={!connected}
              className={`px-6 py-2 rounded-md text-sm shadow-sm transition ${
                connected ? "bg-gray-300 hover:bg-red-200" : "bg-gray-200 text-gray-500 cursor-not-allowed"
              }`}
              title="Set weight reading to zero"
            >
              Tare
            </button>
          </div>
        </div>

        {/* Chart */}
        <div className="bg-white shadow-lg rounded-2xl p-8 w-full max-w-3xl mb-6">
          <h3 className="text-gray-700 font-semibold mb-6 text-center">Weight Fluctuation Chart</h3>

          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData} margin={{ top: 10, right: 30, left: 30, bottom: 40 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="time">
                <Label
                  value="Time (HH:MM:SS)"
                  offset={-20}
                  position="insideBottom"
                  className="fill-gray-700 text-sm"
                />
              </XAxis>
              <YAxis>
                <Label
                  value="Weight (g)"
                  angle={-90}
                  position="insideLeft"
                  className="fill-gray-700 text-sm"
                />
              </YAxis>
              <Tooltip
                formatter={(value) => `${Number(value).toFixed(2)} g`}
                labelFormatter={(label) => `Time: ${label}`}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#2596be"
                strokeWidth={2}
                dot={{ r: 3, fill: "#2596be" }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>

          {/* Controls under chart */}
          <div className="flex justify-center gap-4 mt-6 flex-wrap">
            <button
              onClick={handleStart}
              disabled={!connected || recording}
              className={`px-5 py-2 rounded-md text-sm shadow-sm transition ${
                connected ? "bg-gray-300 hover:bg-green-200" : "bg-gray-200 text-gray-500 cursor-not-allowed"
              }`}
              title="Start recording fluctuations"
            >
              Start
            </button>

            <button
              onClick={handleStop}
              disabled={!recording}
              className={`px-5 py-2 rounded-md text-sm shadow-sm transition ${
                recording ? "bg-gray-300 hover:bg-red-200" : "bg-gray-200 text-gray-500 cursor-not-allowed"
              }`}
              title="Stop recording fluctuations"
            >
              Stop
            </button>

            <button
              onClick={handleExportCSV}
              disabled={chartData.length === 0}
              className={`px-5 py-2 rounded-md text-sm shadow-sm transition ${
                chartData.length > 0 ? "bg-gray-300 hover:bg-blue-200" : "bg-gray-200 text-gray-500 cursor-not-allowed"
              }`}
              title="Export recorded fluctuations as CSV"
            >
              Export
            </button>

            <button
              onClick={handleClearChart}
              disabled={chartData.length === 0}
              className={`px-5 py-2 rounded-md text-sm shadow-sm transition ${
                chartData.length > 0 ? "bg-gray-300 hover:bg-red-200" : "bg-gray-200 text-gray-500 cursor-not-allowed"
              }`}
              title="Clear all recorded points from the chart"
            >
              Clear
            </button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-white py-3 text-center text-sm" style={{ backgroundColor: "#2596be" }}>
        <p>Developed by Group Members: u3269200, u3295146, u3292486, u3290387 — Semester 2, 2025</p>
      </footer>
    </div>
  );
}

export default App;