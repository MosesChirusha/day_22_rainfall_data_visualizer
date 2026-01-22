const canvas = document.getElementById("rainChart");
const ctx = canvas.getContext("2d");

const summaryBox = document.getElementById("summary");
const regionSelect = document.getElementById("regionSelect");

const START_YEAR = 2023;
const END_YEAR = 2025;

// Month labels
const monthLabels = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

// Days per month (for mm/day → mm/month)
const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// Demo coordinates (capital cities)
const regions = {
  KEN: { name: "Kenya (Nairobi)", lat: -1.2921, lon: 36.8219 },
  UGA: { name: "Uganda (Kampala)", lat: 0.3476, lon: 32.5825 },
  TZA: { name: "Tanzania (Dodoma)", lat: -6.1630, lon: 35.7516 },
  NGA: { name: "Nigeria (Abuja)", lat: 9.0765, lon: 7.3986 },
  GHA: { name: "Ghana (Accra)", lat: 5.6037, lon: -0.1870 },
  ZAF: { name: "South Africa (Pretoria)", lat: -25.7479, lon: 28.2293 },
  ETH: { name: "Ethiopia (Addis Ababa)", lat: 8.9806, lon: 38.7578 }
};

// Populate dropdown
function populateRegions() {
  Object.keys(regions).forEach(code => {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = regions[code].name;
    regionSelect.appendChild(option);
  });
}

// Load data
async function loadRainfall() {
  const regionCode = regionSelect.value;
  const region = regions[regionCode];

  summaryBox.innerHTML = "<p>Loading rainfall data...</p>";

  const url = `https://power.larc.nasa.gov/api/temporal/monthly/point` +
    `?parameters=PRECTOTCORR` +
    `&community=AG` +
    `&longitude=${region.lon}` +
    `&latitude=${region.lat}` +
    `&start=${START_YEAR}` +
    `&end=${END_YEAR}` +
    `&format=JSON`;

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`NASA API error: ${response.status}`);

    const json = await response.json();
    const rawData = json?.properties?.parameter?.PRECTOTCORR;
    if (!rawData) throw new Error("No rainfall data returned");

    const rainfall = processRainfallData(rawData);

    drawChart(rainfall);
    showSummary(rainfall, region.name);

  } catch (err) {
    summaryBox.innerHTML = "<p style='color:red;'>Unable to load rainfall data.</p>";
    console.error(err);
  }
}

// Convert NASA data to monthly rainfall averages
function processRainfallData(rawData) {
  const monthlyTotals = new Array(12).fill(0);
  const monthlyCounts = new Array(12).fill(0);

  Object.entries(rawData).forEach(([key, value]) => {
    const month = parseInt(key.slice(4, 6), 10);

    // Ignore month 13 (annual summary)
    if (month < 1 || month > 12) return;

    const mmPerDay = parseFloat(value);
    if (isNaN(mmPerDay)) return;

    const mmPerMonth = mmPerDay * daysInMonth[month - 1];

    monthlyTotals[month - 1] += mmPerMonth;
    monthlyCounts[month - 1]++;
  });

  return monthlyTotals.map((total, i) => {
    if (!monthlyCounts[i]) return 0;
    return parseFloat((total / monthlyCounts[i]).toFixed(1));
  });
}

// Smart farming insights engine
function analyzeSeasons(data) {
  const avgRain = data.reduce((a, b) => a + b, 0) / data.length;

  // Thresholds (can be tuned per crop/region later)
  const plantingThreshold = avgRain * 1.1;
  const droughtThreshold = avgRain * 0.5;

  const plantingMonths = [];
  const droughtMonths = [];
  const rainyPeaks = [];

  data.forEach((val, i) => {
    if (val >= plantingThreshold) plantingMonths.push(i);
    if (val <= droughtThreshold) droughtMonths.push(i);
    if (val >= avgRain * 1.3) rainyPeaks.push(i);
  });

  return {
    plantingMonths,
    droughtMonths,
    rainyPeaks
  };
}

// Chart
function drawChart(data) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const padding = 50;
  const width = canvas.width - padding * 2;
  const height = canvas.height - padding * 2;

  const maxVal = Math.max(...data, 1);
  const barWidth = width / data.length;

  ctx.strokeStyle = "#333";
  ctx.beginPath();
  ctx.moveTo(padding, padding);
  ctx.lineTo(padding, canvas.height - padding);
  ctx.lineTo(canvas.width - padding, canvas.height - padding);
  ctx.stroke();

  ctx.font = "12px Arial";
  ctx.textAlign = "center";

  data.forEach((value, i) => {
    const barHeight = (value / maxVal) * height;
    const x = padding + i * barWidth;
    const y = canvas.height - padding - barHeight;

    ctx.fillStyle = "#3498db";
    ctx.fillRect(x + 8, y, barWidth - 16, barHeight);

    ctx.fillStyle = "#000";
    ctx.fillText(monthLabels[i], x + barWidth / 2, canvas.height - padding + 15);
    ctx.fillText(`${value} mm`, x + barWidth / 2, y - 5);
  });
}

// Display summary + smart insights
function showSummary(data, regionName) {
  const total = data.reduce((a, b) => a + b, 0).toFixed(1);
  const max = Math.max(...data);
  const min = Math.min(...data);

  const wetMonth = monthLabels[data.indexOf(max)];
  const dryMonth = monthLabels[data.indexOf(min)];

  const analysis = analyzeSeasons(data);

  const plantingText = analysis.plantingMonths.length
    ? analysis.plantingMonths.map(i => monthLabels[i]).join(", ")
    : "No strong planting window detected";

  const droughtText = analysis.droughtMonths.length
    ? analysis.droughtMonths.map(i => monthLabels[i]).join(", ")
    : "Low drought risk year-round";

  const secondarySeasonText = analysis.rainyPeaks.length > 1
    ? monthLabels[analysis.rainyPeaks[1]]
    : "No clear secondary season";

  summaryBox.innerHTML = `
    <h3>Rainfall & Farming Insights</h3>
    <p><strong>Region:</strong> ${regionName}</p>
    <p><strong>Data Range:</strong> ${START_YEAR}–${END_YEAR}</p>
    <p><strong>Average Annual Rainfall:</strong> ${total} mm</p>
    <p><strong>Wettest Month:</strong> ${wetMonth} (${max} mm)</p>
    <p><strong>Driest Month:</strong> ${dryMonth} (${min} mm)</p>
    <hr>
    <p><strong>Best Planting Months:</strong> ${plantingText}</p>
    <p><strong>Drought Risk Periods:</strong> ${droughtText}</p>
    <p><strong>Secondary Rainy Season:</strong> ${secondarySeasonText}</p>
  `;
}

// Events
regionSelect.addEventListener("change", loadRainfall);

// Init
loadRainfall();
