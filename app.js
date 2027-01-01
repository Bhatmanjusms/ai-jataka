// ಶ್ರೀ ಕನ್ನಡ ಜಾತಕ ದರ್ಶಿನಿ - UI ನಿಯಂತ್ರಕ (App Controller)

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("jataka-form");
  const placeInput = document.getElementById("place-search");
  const suggestionsBox = document.getElementById("place-suggestions");
  const latInput = document.getElementById("latitude");
  const lonInput = document.getElementById("longitude");
  const tzInput = document.getElementById("timezone");
  const outputSection = document.getElementById("jataka-output");
  const btnSample = document.getElementById("btn-sample");
  const btnPrint = document.getElementById("btn-print");

  let searchTimer = null;

  function estimateTimezone(lat, lon) {
    // ಭಾರತದ ಭೌಗೋಳಿಕ ವ್ಯಾಪ್ತಿಗೆ IST (+5.5)
    if (lat >= 6 && lat <= 38 && lon >= 68 && lon <= 98) return 5.5;
    return Math.round((lon / 15) * 2) / 2;
  }

  function selectPlace(item) {
    placeInput.value = item.name;
    latInput.value = Number(item.lat).toFixed(4);
    lonInput.value = Number(item.lon).toFixed(4);
    tzInput.value = item.tz !== undefined ? item.tz : estimateTimezone(item.lat, item.lon);
    suggestionsBox.classList.add("hidden");
  }

  function renderSuggestions(items, isLoading = false) {
    if (items.length === 0 && !isLoading) {
      suggestionsBox.innerHTML = `<li class="place-sug-status">ಸ್ಥಳ ಕಂಡುಬಂದಿಲ್ಲ — ಅಕ್ಷಾಂಶ/ರೇಖಾಂಶ ನೇರವಾಗಿ ನಮೂದಿಸಿ</li>`;
      suggestionsBox.classList.remove("hidden");
      return;
    }

    const html = items.map((item, i) => `
      <li data-idx="${i}" role="option">
        <span>${item.name}</span>
        <span class="place-sug-coords">ಅಕ್ಷಾಂಶ: ${Number(item.lat).toFixed(4)}°, ರೇಖಾಂಶ: ${Number(item.lon).toFixed(4)}°</span>
      </li>
    `).join("") + (isLoading ? `<li class="place-sug-status">ಇನ್ನಷ್ಟು ಸ್ಥಳಗಳನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ...</li>` : "");

    suggestionsBox.innerHTML = html;
    suggestionsBox.classList.remove("hidden");

    suggestionsBox.querySelectorAll("li[data-idx]").forEach(li => {
      li.addEventListener("click", () => {
        selectPlace(items[Number(li.dataset.idx)]);
      });
    });
  }

  placeInput.addEventListener("input", () => {
    const q = placeInput.value.trim();
    clearTimeout(searchTimer);
    if (q.length < 2) {
      suggestionsBox.classList.add("hidden");
      return;
    }

    // "yellapura, karnataka" ನಂತಹ ಹುಡುಕಾಟಕ್ಕೂ ಹೊಂದಿಕೊಳ್ಳುವಂತೆ ಮೊದಲ ಪದ & 'a' ಅಂತ್ಯದ ವ್ಯತ್ಯಾಸ ಪರಿಶೀಲನೆ
    const firstToken = q.split(",")[0].trim().toLowerCase();
    const altToken = firstToken.endsWith("a") && firstToken.length > 3 ? firstToken.slice(0, -1) : firstToken;
    const localMatches = KANNADA_DATA.cities.filter(c => {
      const n = c.name.toLowerCase();
      return n.includes(firstToken) || n.includes(altToken);
    });
    renderSuggestions(localMatches, true);

    searchTimer = setTimeout(async () => {
      try {
        // Photon API (fuzzy spelling support) + Nominatim fallback
        let remoteItems = [];
        try {
          const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6`;
          const pRes = await fetch(photonUrl);
          if (pRes.ok) {
            const pData = await pRes.json();
            remoteItems = (pData.features || []).map(f => {
              const p = f.properties || {};
              const parts = [p.name, p.county || p.state_district, p.state, p.country].filter(Boolean);
              return {
                name: parts.slice(0, 3).join(", "),
                lat: f.geometry.coordinates[1],
                lon: f.geometry.coordinates[0]
              };
            });
          }
        } catch { /* ignore and fallback to Nominatim */ }

        if (remoteItems.length === 0) {
          const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=6&accept-language=kn,en`;
          const res = await fetch(nomUrl);
          if (res.ok) {
            const data = await res.json();
            remoteItems = data.map(d => ({
              name: d.display_name.split(",").slice(0, 3).join(", "),
              lat: parseFloat(d.lat),
              lon: parseFloat(d.lon)
            }));
          }
        }

        const combined = [...localMatches];
        for (const r of remoteItems) {
          const dup = combined.some(c => Math.abs(c.lat - r.lat) < 0.05 && Math.abs(c.lon - r.lon) < 0.05);
          if (!dup) combined.push(r);
        }
        renderSuggestions(combined, false);
      } catch {
        renderSuggestions(localMatches, false);
      }
    }, 350);
  });

  // ಹೊರಗೆ ಕ್ಲಿಕ್ ಮಾಡಿದರೆ ಸಲಹೆ ಪಟ್ಟಿ ಮುಚ್ಚಿ
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".place-group")) {
      suggestionsBox.classList.add("hidden");
    }
  });

  const hourSelect = document.getElementById("birth-hour");
  const minuteSelect = document.getElementById("birth-minute");
  const ampmSelect = document.getElementById("birth-ampm");

  for (let h = 1; h <= 12; h++) {
    const opt = document.createElement("option");
    opt.value = String(h);
    opt.textContent = String(h).padStart(2, "0");
    hourSelect.appendChild(opt);
  }
  for (let m = 0; m < 60; m++) {
    const opt = document.createElement("option");
    opt.value = String(m);
    opt.textContent = String(m).padStart(2, "0");
    minuteSelect.appendChild(opt);
  }

  function setTime12h(hour24, minute) {
    const ampm = hour24 >= 12 ? "PM" : "AM";
    let h12 = hour24 % 12;
    if (h12 === 0) h12 = 12;
    hourSelect.value = String(h12);
    minuteSelect.value = String(minute);
    ampmSelect.value = ampm;
  }

  function getTime24h() {
    let h = parseInt(hourSelect.value, 10);
    const m = parseInt(minuteSelect.value, 10);
    const ampm = ampmSelect.value;
    if (ampm === "AM") {
      if (h === 12) h = 0;
    } else {
      if (h !== 12) h += 12;
    }
    return [h, m];
  }

  // ಡೀಫಾಲ್ಟ್ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ (ಇಂದಿನದು)
  const now = new Date();
  document.getElementById("birth-date").value = now.toISOString().slice(0, 10);
  setTime12h(now.getHours(), now.getMinutes());

  // ಮಾದರಿ ಜಾತಕ ಬಟನ್
  btnSample.addEventListener("click", () => {
    document.getElementById("person-name").value = "ರಾಘವೇಂದ್ರ";
    document.getElementById("birth-date").value = "1995-05-14";
    setTime12h(8, 30);
    selectPlace(KANNADA_DATA.cities[0]); // ಬೆಂಗಳೂರು
    generateAndRender();
  });

  // ಮುದ್ರಣ ಬಟನ್
  btnPrint.addEventListener("click", () => {
    window.print();
  });

  // ಫಾರ್ಮ್ ಸಲ್ಲಿಕೆ
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    generateAndRender();
  });

  function generateAndRender() {
    const name = document.getElementById("person-name").value.trim() || "ಜಾತಕರು";
    const dateStr = document.getElementById("birth-date").value;
    if (!dateStr) return;

    const [year, month, day] = dateStr.split("-").map(Number);
    const [hour, minute] = getTime24h();
    const lat = parseFloat(latInput.value);
    const lon = parseFloat(lonInput.value);
    const tz = parseFloat(tzInput.value);

    const place = placeInput.value.trim() || `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E`;

    const result = AstroEngine.calculateJataka({
      name, year, month, day, hour, minute, lat, lon, tz, place
    });

    renderJataka(result);
    outputSection.classList.remove("hidden");
    btnPrint.disabled = false;
    outputSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function formatDateKn(d) {
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  function formatAyanamsa(deg) {
    const d = Math.floor(deg);
    const mFloat = (deg - d) * 60;
    const m = Math.floor(mFloat);
    const s = Math.floor((mFloat - m) * 60);
    return `${d}° ${String(m).padStart(2, "0")}' ${String(s).padStart(2, "0")}"`;
  }

  function renderJataka(data) {
    const { input, ayanamsa, grahas, panchanga, dashas, yogasAndDoshas, dashaSandhis, lifeEvents, gochar, problemsAndRemedies } = data;

    // 1. Header Summary
    document.getElementById("out-name").textContent = input.name;
    const dd = String(input.day).padStart(2, "0");
    const mm = String(input.month).padStart(2, "0");
    const ampmOut = input.hour >= 12 ? "PM" : "AM";
    let h12Out = input.hour % 12;
    if (h12Out === 0) h12Out = 12;
    const hh = String(h12Out).padStart(2, "0");
    const min = String(input.minute).padStart(2, "0");
    document.getElementById("out-birth-meta").textContent =
      `ಜನನ: ${dd}-${mm}-${input.year} • ಸಮಯ: ${hh}:${min} ${ampmOut} • ಸ್ಥಳ: ${input.place}`;
    document.getElementById("out-ayanamsa").textContent = formatAyanamsa(ayanamsa);

    // 2. Panchanga Grid
    const pItems = [
      { label: "ವಾರ", value: panchanga.vara },
      { label: "ತಿಥಿ", value: panchanga.tithi },
      { label: "ಜನ್ಮ ನಕ್ಷತ್ರ", value: panchanga.nakshatra },
      { label: "ಜನ್ಮ ರಾಶಿ", value: panchanga.rashi },
      { label: "ಲಗ್ನ", value: panchanga.lagna },
      { label: "ಯೋಗ", value: panchanga.yoga },
      { label: "ಕರಣ", value: panchanga.karana },
      { label: "ಗಣ / ನಾಡಿ / ಯೋನಿ", value: `${panchanga.nakMeta.gana} • ${panchanga.nakMeta.nadi} • ${panchanga.nakMeta.yoni}` },
      { label: "ಸೂರ್ಯೋದಯ / ಸೂರ್ಯಾಸ್ತ", value: `${panchanga.sunrise} / ${panchanga.sunset}` }
    ];

    const pGrid = document.getElementById("panchanga-grid");
    pGrid.innerHTML = pItems.map(item => `
      <div class="panchanga-item">
        <span class="panchanga-label">${item.label}</span>
        <span class="panchanga-value">${item.value}</span>
      </div>
    `).join("");

    // 3. South Indian Charts (D1 & D9)
    renderSouthIndianChart("rashi-chart", grahas, "rashiIndex", "ರಾಶಿ ಕುಂಡಲಿ", `ಲಗ್ನ: ${panchanga.lagna}`);
    const navLagnaName = KANNADA_DATA.rashis[grahas.Lag.navamshaRashi].name;
    renderSouthIndianChart("navamsha-chart", grahas, "navamshaRashi", "ನವಾಂಶ (D-9)", `ಲಗ್ನ: ${navLagnaName}`);

    // 3b. Current Gochar (Transit) Alerts
    document.getElementById("gochar-date").textContent = `ಇಂದಿನ ದಿನಾಂಕ: ${gochar.dateLabel}`;
    const gocharGrid = document.getElementById("gochar-grid");
    gocharGrid.innerHTML = gochar.alerts.map(a => `
      <div class="gochar-card gochar-${a.type}">
        <div class="gochar-title">${a.title}</div>
        <div class="gochar-meta">${a.meta}</div>
        <div class="yoga-desc">${a.desc}</div>
      </div>
    `).join("");

    // 4. Graha Sthiti Table
    const tbody = document.querySelector("#graha-table tbody");
    const order = ["Lag", "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
    tbody.innerHTML = order.map(key => {
      const g = grahas[key];
      const meta = KANNADA_DATA.grahas[key];
      const rashiName = KANNADA_DATA.rashis[g.rashiIndex].name;
      const navName = KANNADA_DATA.rashis[g.navamshaRashi].name;
      const nakName = KANNADA_DATA.nakshatras[g.nakIndex].name;

      const badges = [];
      if (g.isRetro) badges.push(`<span class="badge badge-retro">ವಕ್ರಿ</span>`);
      if (g.isCombust) badges.push(`<span class="badge badge-debil">ಅಸ್ತಂಗತ</span>`);
      if (g.dignity === "ಉಚ್ಚ") badges.push(`<span class="badge badge-exalt">ಉಚ್ಚ</span>`);
      else if (g.dignity === "ನೀಚ") badges.push(`<span class="badge badge-debil">ನೀಚ</span>`);
      else if (g.dignity === "ಸ್ವಕ್ಷೇತ್ರ") badges.push(`<span class="badge badge-own">ಸ್ವಕ್ಷೇತ್ರ</span>`);

      let friendHtml = "-";
      if (g.friendship && g.friendship !== "-") {
        const fCls = g.friendship.includes("ಶತ್ರು")
          ? "badge-enemy"
          : (g.friendship.includes("ಮಿತ್ರ") || g.friendship.includes("ಮೈತ್ರಿ") ? "badge-friend" : "badge-neutral");
        friendHtml = `<span class="badge ${fCls}">${g.friendship}</span>`;
      }

      return `
        <tr>
          <td><strong style="color:${meta.color}">${meta.name}</strong></td>
          <td>${rashiName}</td>
          <td>${g.degFormatted}</td>
          <td>${g.house}</td>
          <td>${nakName}</td>
          <td>${g.pada}</td>
          <td>${navName}</td>
          <td>${friendHtml}</td>
          <td>${badges.length ? badges.join(" ") : "ಸಾಮಾನ್ಯ"}</td>
        </tr>
      `;
    }).join("");

    // 5. Yogas & Doshas
    const yogaGrid = document.getElementById("yoga-dosha-grid");
    yogaGrid.innerHTML = yogasAndDoshas.map(item => `
      <div class="yoga-card type-${item.type}">
        <div class="yoga-title">${item.title}</div>
        <div class="yoga-status">${item.status}</div>
        <div class="yoga-desc">${item.desc}</div>
        ${item.remedy ? `<div class="yoga-remedy">${item.remedy}</div>` : ""}
      </div>
    `).join("");

    // 5b. Dasha Sandhi
    const sandhiGrid = document.getElementById("sandhi-grid");
    sandhiGrid.innerHTML = dashaSandhis.map(s => {
      const stateCls = s.isActive ? "sandhi-active" : (s.isUpcoming ? "sandhi-upcoming" : "");
      const badgeHtml = s.isActive
        ? `<span class="sandhi-badge">ಪ್ರಸ್ತುತ ಸಂಧಿ ಕಾಲ</span>`
        : (s.isUpcoming ? `<span class="sandhi-badge sandhi-badge-upcoming">ಸಮೀಪದ ಸಂಧಿ</span>` : "");
      return `
        <div class="sandhi-card sandhi-${s.severity} ${stateCls}">
          <div class="sandhi-head">
            <div class="sandhi-title">${s.title}</div>
            ${badgeHtml}
          </div>
          <div class="sandhi-dates">
            ಸಂಧಿ ಅವಧಿ: ${formatDateKn(s.sandhiStart)} ರಿಂದ ${formatDateKn(s.sandhiEnd)} (ಬದಲಾವಣೆ: ${formatDateKn(s.transitionDate)})
          </div>
          <div class="yoga-desc">${s.effect}</div>
          <div class="yoga-remedy">ಪರಿಹಾರ: ${s.remedy}</div>
        </div>
      `;
    }).join("");

    // 5c. Problems & Practical Remedies
    const probGrid = document.getElementById("problems-remedies-grid");
    probGrid.innerHTML = problemsAndRemedies.map(item => `
      <div class="problem-card sev-${item.severity}">
        <span class="problem-badge">${item.badge}</span>
        <div class="problem-title">${item.title}</div>
        <div class="yoga-desc">${item.problem}</div>
        <div class="remedy-box">
          <div><strong>${item.targetPlanet} ಗ್ರಹಕ್ಕೆ 3 ಹಂತದ ಪರಿಹಾರಗಳು:</strong></div>
          <div>• <strong>ಶಾಂತಿ / ಹೋಮ (ವಿಶೇಷ):</strong> ${item.remedy.homa}</div>
          <div>• <strong>ಜಪ / ಸರಳ ಪೂಜೆ:</strong> ${item.remedy.simple}</div>
          <div>• <strong>ತಂತ್ರ / ಉಪಾಯ:</strong> ${item.remedy.tantra}</div>
        </div>
      </div>
    `).join("");

    // 5d. Life Events Forecast
    const eventsGrid = document.getElementById("life-events-grid");
    eventsGrid.innerHTML = lifeEvents.map(ev => `
      <div class="event-card event-${ev.type}">
        <span class="event-age">${ev.ageRange}</span>
        <div class="event-title">${ev.title}</div>
        <div class="event-period">${ev.period}</div>
        <div class="yoga-desc">${ev.desc}</div>
      </div>
    `).join("");

    // 6. Vimshottari Dasha
    const dashaContainer = document.getElementById("dasha-container");
    const todayMs = Date.now();

    dashaContainer.innerHTML = dashas.map((m, idx) => {
      const mLord = KANNADA_DATA.grahas[m.lord];
      const isCurrentM = todayMs >= m.start.getTime() && todayMs <= m.end.getTime();
      const antarsHtml = m.antardashas.map(a => {
        const aLord = KANNADA_DATA.grahas[a.lord];
        const isCurrentA = todayMs >= a.start.getTime() && todayMs <= a.end.getTime();
        return `
          <div class="antardasha-item ${isCurrentA ? "current-antar" : ""}">
            <span>${mLord.short} - ${aLord.name}</span>
            <span>${formatDateKn(a.start)} → ${formatDateKn(a.end)}</span>
          </div>
        `;
      }).join("");

      return `
        <div class="dasha-item ${isCurrentM ? "active-dasha open" : ""}" data-idx="${idx}">
          <button type="button" class="dasha-row" aria-expanded="${isCurrentM ? "true" : "false"}">
            <span class="dasha-lord">
              <span style="color:${mLord.color}">${mLord.name} ಮಹಾದಶಾ</span>
              ${isCurrentM ? '<span class="current-tag">ಪ್ರಸ್ತುತ ದಶಾ</span>' : ""}
            </span>
            <span class="dasha-dates">${formatDateKn(m.start)} ರಿಂದ ${formatDateKn(m.end)} (${m.years.toFixed(1)} ವರ್ಷ)</span>
          </button>
          <div class="antardasha-list">
            ${antarsHtml}
          </div>
        </div>
      `;
    }).join("");

    // Accordion toggle
    dashaContainer.querySelectorAll(".dasha-row").forEach(btn => {
      btn.addEventListener("click", () => {
        const parent = btn.closest(".dasha-item");
        const isOpen = parent.classList.toggle("open");
        btn.setAttribute("aria-expanded", String(isOpen));
      });
    });
  }

  function renderSouthIndianChart(containerId, grahas, rashiField, centerTitle, centerSub) {
    const container = document.getElementById(containerId);
    container.innerHTML = "";

    const lagnaRashi = grahas.Lag[rashiField];
    const order = ["Lag", "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];

    // Group planets by rashi
    const byRashi = Array.from({ length: 12 }, () => []);
    for (const key of order) {
      const rIdx = grahas[key][rashiField];
      byRashi[rIdx].push(grahas[key]);
    }

    let centerAdded = false;
    const grid = KANNADA_DATA.southIndianGrid;

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const rashiId = grid[r][c];
        if (rashiId === -1) {
          if (!centerAdded) {
            const centerDiv = document.createElement("div");
            centerDiv.className = "chart-center";
            centerDiv.innerHTML = `
              <div class="chart-center-title">${centerTitle}</div>
              <div class="chart-center-sub">${centerSub}</div>
            `;
            container.appendChild(centerDiv);
            centerAdded = true;
          }
          continue;
        }

        const cell = document.createElement("div");
        const isLagna = rashiId === lagnaRashi;
        cell.className = `chart-cell ${isLagna ? "lagna-cell" : ""}`;
        cell.style.gridRow = String(r + 1);
        cell.style.gridColumn = String(c + 1);

        const rashiMeta = KANNADA_DATA.rashis[rashiId];
        const houseNum = ((rashiId - lagnaRashi + 12) % 12) + 1;

        const planetsHtml = byRashi[rashiId].map(g => {
          const meta = KANNADA_DATA.grahas[g.key];
          const retroMark = (g.isRetro && g.key !== "Rahu" && g.key !== "Ketu") ? " (ವ)" : "";
          const deg = Math.floor(g.degInRashi);
          const min = Math.floor((g.degInRashi - deg) * 60);
          const degText = rashiField === "rashiIndex"
            ? ` ${String(deg).padStart(2, "0")}°${String(min).padStart(2, "0")}'`
            : "";
          const cls = g.key === "Lag" ? "planet-pill planet-lagna" : "planet-pill";
          return `<span class="${cls}" style="color:${meta.color}" title="${meta.name} ${g.degFormatted}">${meta.name}${retroMark}<small class="planet-deg">${degText}</small></span>`;
        }).join("");

        cell.innerHTML = `
          <div class="cell-rashi-label">
            <span>${rashiMeta.short}</span>
            <span>${houseNum}</span>
          </div>
          <div class="cell-planets">${planetsHtml}</div>
        `;

        container.appendChild(cell);
      }
    }
  }
});
