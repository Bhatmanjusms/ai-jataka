// ವೈದಿಕ ಜ್ಯೋತಿಷ್ಯ ಗಣಿತ ಎಂಜಿನ್ (Vedic Astrology Engine - Lahiri Ayanamsa, Meeus/VSOP87)

const AstroEngine = (() => {
  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;

  function norm360(deg) {
    let d = deg % 360;
    return d < 0 ? d + 360 : d;
  }

  function sind(d) { return Math.sin(d * DEG2RAD); }
  function cosd(d) { return Math.cos(d * DEG2RAD); }
  function tand(d) { return Math.tan(d * DEG2RAD); }

  // Julian Day (UT) from UTC Date components
  function toJulianDay(year, month, day, utHours) {
    let y = year;
    let m = month;
    if (m <= 2) {
      y -= 1;
      m += 12;
    }
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + utHours / 24 + B - 1524.5;
  }

  // Lahiri (Chitrapaksha) Ayanamsa in degrees
  function getLahiriAyanamsa(jd) {
    // J2000.0 = 2451545.0, Lahiri at J2000 = 23.857086 deg, rate = 50.290966"/yr
    const T = (jd - 2451545.0) / 36525.0;
    // Standard IAU precession-based Lahiri formula
    return 23.857086 + 1.39697128 * T + 0.0003086 * T * T;
  }

  // Mean Obliquity of Ecliptic (degrees)
  function getObliquity(T) {
    return 23.43929111 - 0.013004167 * T - 1.63889e-7 * T * T + 5.0361e-7 * T * T * T;
  }

  // Greenwich Mean Sidereal Time in degrees
  function getGMST(jd) {
    const T = (jd - 2451545.0) / 36525.0;
    const gmst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000;
    return norm360(gmst);
  }

  // Calculate Tropical Ascendant (Lagna) in degrees
  function getTropicalAscendant(jd, lat, lon) {
    const T = (jd - 2451545.0) / 36525.0;
    const eps = getObliquity(T);
    const lst = norm360(getGMST(jd) + lon); // Local Sidereal Time in degrees
    const ramc = lst;

    // Standard Meeus formula: tan(lambda) = cos(RAMC) / -(sin(RAMC)*cos(eps) + tan(lat)*sin(eps))
    const num = cosd(ramc);
    const den = -(sind(ramc) * cosd(eps) + tand(lat) * sind(eps));
    let lambda = Math.atan2(num, den) * RAD2DEG;
    return norm360(lambda);
  }

  // Solve Kepler's Equation E - e*sin(E) = M (in radians)
  function solveKepler(M_deg, e) {
    const M = norm360(M_deg) * DEG2RAD;
    let E = M + e * Math.sin(M);
    for (let i = 0; i < 8; i++) {
      const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= dE;
      if (Math.abs(dE) < 1e-9) break;
    }
    return E;
  }

  // Heliocentric ecliptic coordinates (x, y, z) in AU from orbital elements
  function getHeliocentricPos(el, d) {
    const N = norm360(el.N0 + el.Nd * d);
    const i = el.i0 + el.id * d;
    const w = norm360(el.w0 + el.wd * d);
    const a = el.a;
    const e = el.e0 + el.ed * d;
    const M = norm360(el.M0 + el.Md * d);

    const E = solveKepler(M, e);
    const xv = a * (Math.cos(E) - e);
    const yv = a * Math.sqrt(1 - e * e) * Math.sin(E);

    const v = Math.atan2(yv, xv) * RAD2DEG;
    const r = Math.sqrt(xv * xv + yv * yv);

    const xh = r * (cosd(N) * cosd(v + w) - sind(N) * sind(v + w) * cosd(i));
    const yh = r * (sind(N) * cosd(v + w) + cosd(N) * sind(v + w) * cosd(i));
    const zh = r * (sind(v + w) * sind(i));

    return { x: xh, y: yh, z: zh, r, v, M };
  }

  // Orbital elements at J2000.0 (epoch 2000 Jan 1.5 UT = JD 2451545.0, d = jd - 2451543.5 for Schlyter / Meeus J2000)
  // Using J2000.0 epoch (JD 2451545.0)
  const ELEMENTS = {
    Earth: {
      N0: 0.0, Nd: 0.0,
      i0: 0.0, id: 0.0,
      w0: 102.937348, wd: 0.00004708,
      a: 1.000001018,
      e0: 0.01670862, ed: -1.151e-9,
      M0: 357.529109, Md: 0.9856002585
    },
    Mercury: {
      N0: 48.330893, Nd: -0.0000338,
      i0: 7.004986, id: 5.0e-8,
      w0: 29.124279, wd: 0.0000277,
      a: 0.38709831,
      e0: 0.20563175, ed: 5.59e-10,
      M0: 174.7948, Md: 4.09233445
    },
    Venus: {
      N0: 76.679920, Nd: -0.0000278,
      i0: 3.394662, id: -2.1e-8,
      w0: 54.884, wd: 0.000014,
      a: 0.72332982,
      e0: 0.00677188, ed: -1.306e-9,
      M0: 50.4161, Md: 1.60213034
    },
    Mars: {
      N0: 49.558093, Nd: -0.0000295,
      i0: 1.849726, id: -6.0e-8,
      w0: 286.5016, wd: 0.0000292,
      a: 1.52367934,
      e0: 0.09340062, ed: 2.47e-9,
      M0: 19.3730, Md: 0.52402068
    },
    Jupiter: {
      N0: 100.464441, Nd: 0.0000277,
      i0: 1.303270, id: -1.5e-7,
      w0: 273.867, wd: 0.0000164,
      a: 5.20260319,
      e0: 0.04849485, ed: 4.46e-9,
      M0: 20.0202, Md: 0.08308529
    },
    Saturn: {
      N0: 113.665524, Nd: -0.0000256,
      i0: 2.488878, id: 1.0e-7,
      w0: 339.391, wd: 0.0000297,
      a: 9.55490959,
      e0: 0.05550862, ed: -9.49e-9,
      M0: 317.0207, Md: 0.03344414
    }
  };

  // Geocentric tropical longitudes for all planets at given JD
  function getTropicalLongitudes(jd) {
    const d = jd - 2451545.0;
    const T = d / 36525.0;

    // Earth heliocentric
    const earth = getHeliocentricPos(ELEMENTS.Earth, d);

    // Sun geocentric tropical longitude (high precision)
    const sunLon = norm360(Math.atan2(-earth.y, -earth.x) * RAD2DEG);

    // Moon geocentric tropical longitude (Meeus Ch. 47 main terms)
    const Lp = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + T * T * T / 538841);
    const D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + T * T * T / 545868);
    const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T);
    const Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + T * T * T / 69699);
    const F = norm360(93.2720950 + 483202.0175233 * T - 0.0036539 * T * T);

    const moonCorr =
      6.288774 * sind(Mp) +
      1.274027 * sind(2 * D - Mp) +
      0.658314 * sind(2 * D) +
      0.213618 * sind(2 * Mp) -
      0.185116 * sind(M) -
      0.114332 * sind(2 * F) +
      0.058793 * sind(2 * D - 2 * Mp) +
      0.057066 * sind(2 * D - M - Mp) +
      0.053322 * sind(2 * D + Mp) +
      0.045758 * sind(2 * D - M) -
      0.040923 * sind(M - Mp) -
      0.034720 * sind(D) -
      0.030383 * sind(M + Mp) +
      0.015327 * sind(2 * D - 2 * F) -
      0.012528 * sind(Mp + 2 * F) +
      0.010980 * sind(Mp - 2 * F) +
      0.010675 * sind(4 * D - Mp) +
      0.010034 * sind(3 * Mp) +
      0.008548 * sind(4 * D - 2 * Mp) -
      0.007888 * sind(2 * D + M - Mp) -
      0.006766 * sind(2 * D + M) -
      0.005163 * sind(D - Mp) +
      0.004987 * sind(D + M) +
      0.004036 * sind(2 * D - M + Mp);

    const moonLon = norm360(Lp + moonCorr);

    // Mean Lunar Node (Rahu)
    const rahuLon = norm360(125.04452 - 1934.136261 * T + 0.0020708 * T * T + T * T * T / 450000);
    const ketuLon = norm360(rahuLon + 180);

    // Planets (Mercury, Venus, Mars, Jupiter, Saturn)
    const result = {
      Sun: sunLon,
      Moon: moonLon,
      Rahu: rahuLon,
      Ketu: ketuLon
    };

    const planetNames = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn"];
    for (const pName of planetNames) {
      const p = getHeliocentricPos(ELEMENTS[pName], d);
      const xg = p.x - earth.x;
      const yg = p.y - earth.y;
      let lon = Math.atan2(yg, xg) * RAD2DEG;

      // Great inequality perturbation for Jupiter & Saturn
      if (pName === "Jupiter" || pName === "Saturn") {
        const Mj = norm360(ELEMENTS.Jupiter.M0 + ELEMENTS.Jupiter.Md * d);
        const Ms = norm360(ELEMENTS.Saturn.M0 + ELEMENTS.Saturn.Md * d);
        if (pName === "Jupiter") {
          lon += -0.332 * sind(2 * Mj - 5 * Ms - 67.6)
                 - 0.056 * sind(2 * Mj - 2 * Ms + 21)
                 + 0.042 * sind(3 * Mj - 5 * Ms + 21)
                 - 0.036 * sind(Mj - 2 * Ms)
                 + 0.022 * cosd(Mj - Ms)
                 + 0.023 * sind(2 * Mj - 3 * Ms + 52)
                 - 0.016 * sind(Mj - 5 * Ms - 69);
        } else {
          lon += 0.812 * sind(2 * Mj - 5 * Ms - 67.6)
                 - 0.229 * cosd(2 * Mj - 4 * Ms - 2)
                 + 0.119 * sind(Mj - 2 * Ms - 3)
                 + 0.046 * sind(2 * Mj - 6 * Ms - 69)
                 + 0.014 * sind(Mj - 3 * Ms + 32);
        }
      }
      result[pName] = norm360(lon);
    }

    return result;
  }

  // Convert Sidereal Longitude (0..360) to Rashi, Degree, Nakshatra, Pada, Navamsha
  function analyzeLongitude(sidLon) {
    const lon = norm360(sidLon);
    const rashiIndex = Math.floor(lon / 30);
    const degInRashi = lon % 30;
    const deg = Math.floor(degInRashi);
    const minFloat = (degInRashi - deg) * 60;
    const min = Math.floor(minFloat);
    const sec = Math.floor((minFloat - min) * 60);

    const nakSpan = 360 / 27; // 13.333333...
    const padaSpan = nakSpan / 4; // 3.333333...
    const nakIndex = Math.floor(lon / nakSpan);
    const pada = Math.floor((lon % nakSpan) / padaSpan) + 1;

    // Navamsha (D9): each rashi divided into 9 parts of 3°20' (3.3333°)
    // Fire signs (0,4,8) start from Aries(0); Earth (1,5,9) from Capricorn(9);
    // Air (2,6,10) from Libra(6); Water (3,7,11) from Cancer(3)
    const navPart = Math.floor(degInRashi / (30 / 9));
    const navStartMap = [0, 9, 6, 3];
    const navamshaRashi = (navStartMap[rashiIndex % 4] + navPart) % 12;

    return {
      lon,
      rashiIndex,
      degInRashi,
      degFormatted: `${String(deg).padStart(2, "0")}° ${String(min).padStart(2, "0")}' ${String(sec).padStart(2, "0")}"`,
      nakIndex,
      pada,
      navamshaRashi
    };
  }

  // Approximate Sunrise & Sunset in local hours
  function getSunriseSunset(year, month, day, lat, lon, tz) {
    const jdNoon = toJulianDay(year, month, day, 12 - tz);
    const n = Math.round(jdNoon - 2451545.0 + 0.0008);
    const Jstar = n - lon / 360;
    const M = norm360(357.5291 + 0.98560028 * Jstar);
    const C = 1.9148 * sind(M) + 0.0200 * sind(2 * M) + 0.0003 * sind(3 * M);
    const lambda = norm360(M + C + 180 + 102.9372);
    const Jtransit = 2451545.0 + Jstar + 0.0053 * sind(M) - 0.0069 * sind(2 * lambda);
    const sinDec = sind(lambda) * sind(23.4397);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosOmega = (sind(-0.833) - sind(lat) * sinDec) / (cosd(lat) * cosDec);
    if (cosOmega < -1 || cosOmega > 1) return { sunrise: "--:--", sunset: "--:--" };
    const omega = Math.acos(cosOmega) * RAD2DEG;
    const Jrise = Jtransit - omega / 360;
    const Jset = Jtransit + omega / 360;

    function jdToLocalTime(jdVal) {
      const frac = (jdVal + 0.5) - Math.floor(jdVal + 0.5);
      let hrs = frac * 24 + tz;
      hrs = ((hrs % 24) + 24) % 24;
      const h = Math.floor(hrs);
      const m = Math.floor((hrs - h) * 60);
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }

    return { sunrise: jdToLocalTime(Jrise), sunset: jdToLocalTime(Jset) };
  }

  // Main Jataka calculation function
  function calculateJataka({ name, year, month, day, hour, minute, lat, lon, tz, place }) {
    const localHours = hour + minute / 60;
    const utHours = localHours - tz;
    const jd = toJulianDay(year, month, day, utHours);
    const ayanamsa = getLahiriAyanamsa(jd);

    // Tropical positions at JD and JD + 1 day (for retrograde check)
    const tropNow = getTropicalLongitudes(jd);
    const tropNext = getTropicalLongitudes(jd + 0.5);
    const ascTrop = getTropicalAscendant(jd, lat, lon);

    const grahas = {};
    const order = ["Lag", "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];

    const RASHI_LORDS_MAP = [
      "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
      "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"
    ];

    const NATURAL_FRIENDS = {
      Sun: { friends: ["Moon", "Mars", "Jupiter"], enemies: ["Venus", "Saturn", "Rahu", "Ketu"] },
      Moon: { friends: ["Sun", "Mercury"], enemies: [] },
      Mars: { friends: ["Sun", "Moon", "Jupiter"], enemies: ["Mercury", "Rahu", "Ketu"] },
      Mercury: { friends: ["Sun", "Venus"], enemies: ["Moon", "Rahu", "Ketu"] },
      Jupiter: { friends: ["Sun", "Moon", "Mars"], enemies: ["Mercury", "Venus", "Rahu", "Ketu"] },
      Venus: { friends: ["Mercury", "Saturn"], enemies: ["Sun", "Moon", "Rahu", "Ketu"] },
      Saturn: { friends: ["Mercury", "Venus"], enemies: ["Sun", "Moon", "Mars", "Rahu", "Ketu"] },
      Rahu: { friends: ["Mercury", "Venus", "Saturn"], enemies: ["Sun", "Moon", "Mars"] },
      Ketu: { friends: ["Mars", "Venus", "Saturn"], enemies: ["Sun", "Moon"] }
    };

    for (const key of order) {
      let sidLon;
      let isRetro = false;
      if (key === "Lag") {
        sidLon = norm360(ascTrop - ayanamsa);
      } else {
        sidLon = norm360(tropNow[key] - ayanamsa);
        if (key === "Rahu" || key === "Ketu") {
          isRetro = true; // Nodes are always retrograde
        } else if (key !== "Sun" && key !== "Moon") {
          let diff = tropNext[key] - tropNow[key];
          if (diff > 180) diff -= 360;
          if (diff < -180) diff += 360;
          isRetro = diff < 0;
        }
      }

      const info = analyzeLongitude(sidLon);
      // Dignity check (Exalted / Debilitated / Own)
      const gMeta = KANNADA_DATA.grahas[key];
      let dignity = "";
      if (gMeta.exalt === info.rashiIndex) dignity = "ಉಚ್ಚ";
      else if (gMeta.debil === info.rashiIndex) dignity = "ನೀಚ";
      else if (gMeta.own && gMeta.own.includes(info.rashiIndex)) dignity = "ಸ್ವಕ್ಷೇತ್ರ";

      // Friendship with Rashi Lord (ಮೈತ್ರಿ / ಶತ್ರುತ್ವ)
      let friendship = "-";
      if (key !== "Lag") {
        const signLord = RASHI_LORDS_MAP[info.rashiIndex];
        if (signLord === key) {
          friendship = "ಸ್ವಕ್ಷೇತ್ರ (ಮೈತ್ರಿ)";
        } else {
          const rel = NATURAL_FRIENDS[key];
          if (rel.friends.includes(signLord)) friendship = "ಮಿತ್ರ ಕ್ಷೇತ್ರ";
          else if (rel.enemies.includes(signLord)) friendship = "ಶತ್ರು ಕ್ಷೇತ್ರ";
          else friendship = "ಸಮ ಕ್ಷೇತ್ರ";
        }
      }

      grahas[key] = {
        key,
        ...info,
        isRetro,
        isCombust: false,
        dignity,
        friendship
      };
    }

    // ಅಸ್ತಂಗತ (Combust) ಪರಿಶೀಲನೆ - ರವಿಯಿಂದ ಕೋನೀಯ ಅಂತರ
    const sunLonForCombust = grahas.Sun.lon;
    const combustLimits = {
      Moon: 12,
      Mars: 17,
      Mercury: 14,
      Jupiter: 11,
      Venus: 10,
      Saturn: 15
    };
    for (const [pKey, limit] of Object.entries(combustLimits)) {
      let diff = Math.abs(grahas[pKey].lon - sunLonForCombust);
      if (diff > 180) diff = 360 - diff;
      const effLimit = (pKey === "Mercury" && grahas[pKey].isRetro) ? 12
        : (pKey === "Venus" && grahas[pKey].isRetro) ? 8 : limit;
      grahas[pKey].isCombust = diff <= effLimit;
    }

    // House (Bhava) calculation using Whole Sign (from Lagna)
    const lagnaRashi = grahas.Lag.rashiIndex;
    for (const key of order) {
      grahas[key].house = ((grahas[key].rashiIndex - lagnaRashi + 12) % 12) + 1;
    }

    // Panchanga
    const sunSid = grahas.Sun.lon;
    const moonSid = grahas.Moon.lon;
    const tithiDiff = norm360(moonSid - sunSid);
    const tithiIndex = Math.floor(tithiDiff / 12); // 0..29
    const paksha = tithiIndex < 15 ? "ಶುಕ್ಲ ಪಕ್ಷ" : "ಕೃಷ್ಣ ಪಕ್ಷ";
    const yogaIndex = Math.floor(norm360(sunSid + moonSid) / (360 / 27));
    const karanaHalf = Math.floor(tithiDiff / 6); // 0..59
    let karanaIndex;
    if (karanaHalf === 0) karanaIndex = 10; // Kimstughna
    else if (karanaHalf >= 57) karanaIndex = 7 + (karanaHalf - 57); // Shakuni, Chatushpada, Naga
    else karanaIndex = (karanaHalf - 1) % 7;

    // Weekday from local date
    const localDate = new Date(year, month - 1, day);
    const varaIndex = localDate.getDay();
    const sunTimes = getSunriseSunset(year, month, day, lat, lon, tz);

    // Vimshottari Dasha Calculation
    const dashas = calculateVimshottariDasha(moonSid, new Date(year, month - 1, day, hour, minute));

    // Dosha & Yoga Checks
    const yogasAndDoshas = analyzeYogasAndDoshas(grahas, lagnaRashi);

    // Dasha Sandhi Analysis
    const dashaSandhis = analyzeDashaSandhis(dashas);

    // Age-based Life Events Forecast
    const lifeEvents = analyzeLifeEvents(grahas, lagnaRashi, dashas, new Date(year, month - 1, day, hour, minute));

    // Current Gochar (Transit) Alerts
    const gochar = analyzeGochar(grahas.Moon.rashiIndex);

    // Problems & Practical Remedies Analysis
    const problemsAndRemedies = analyzeProblemsAndRemedies(grahas, lagnaRashi, dashas);

    return {
      input: { name, year, month, day, hour, minute, lat, lon, tz, place },
      jd,
      ayanamsa,
      grahas,
      panchanga: {
        vara: KANNADA_DATA.varas[varaIndex],
        tithi: `${paksha} ${KANNADA_DATA.tithis[tithiIndex]}`,
        nakshatra: `${KANNADA_DATA.nakshatras[grahas.Moon.nakIndex].name} (${grahas.Moon.pada}ನೇ ಪಾದ)`,
        nakMeta: KANNADA_DATA.nakshatras[grahas.Moon.nakIndex],
        rashi: KANNADA_DATA.rashis[grahas.Moon.rashiIndex].name,
        lagna: KANNADA_DATA.rashis[lagnaRashi].name,
        yoga: KANNADA_DATA.yogas[yogaIndex],
        karana: KANNADA_DATA.karanas[karanaIndex],
        sunrise: sunTimes.sunrise,
        sunset: sunTimes.sunset
      },
      dashas,
      yogasAndDoshas,
      dashaSandhis,
      lifeEvents,
      gochar,
      problemsAndRemedies
    };
  }

  function calculateVimshottariDasha(moonSidLon, birthDate) {
    const nakSpan = 360 / 27;
    const nakIndex = Math.floor(moonSidLon / nakSpan);
    const elapsedFrac = (moonSidLon % nakSpan) / nakSpan;
    const remainingFrac = 1 - elapsedFrac;

    const startLord = KANNADA_DATA.nakshatras[nakIndex].lord;
    const order = KANNADA_DATA.dashaOrder;
    const startIdx = order.findIndex(d => d.key === startLord);

    const MS_PER_YEAR = 365.2425 * 24 * 3600 * 1000;
    const mahadashas = [];
    let currentTime = birthDate.getTime();

    for (let i = 0; i < 9; i++) {
      const mItem = order[(startIdx + i) % 9];
      const mYears = i === 0 ? mItem.years * remainingFrac : mItem.years;
      const mStart = new Date(currentTime);
      const mEnd = new Date(currentTime + mYears * MS_PER_YEAR);

      // Antardashas within this Mahadasha
      const antardashas = [];
      const fullMYears = mItem.years;
      let aStartTime = mStart.getTime();
      const mIdxInOrder = (startIdx + i) % 9;

      // For the first Mahadasha, we compute from its theoretical start so antardashas align
      const theoreticalStart = i === 0
        ? mEnd.getTime() - fullMYears * MS_PER_YEAR
        : mStart.getTime();

      let cursor = theoreticalStart;
      for (let j = 0; j < 9; j++) {
        const aItem = order[(mIdxInOrder + j) % 9];
        const aYears = (fullMYears * aItem.years) / 120;
        const aStart = new Date(cursor);
        const aEnd = new Date(cursor + aYears * MS_PER_YEAR);
        cursor = aEnd.getTime();

        if (aEnd.getTime() > birthDate.getTime()) {
          antardashas.push({
            lord: aItem.key,
            start: aStart.getTime() < birthDate.getTime() ? birthDate : aStart,
            end: aEnd
          });
        }
      }

      mahadashas.push({
        lord: mItem.key,
        years: mYears,
        start: mStart,
        end: mEnd,
        antardashas
      });

      currentTime = mEnd.getTime();
    }

    return mahadashas;
  }

  function analyzeYogasAndDoshas(grahas, lagnaRashi) {
    const items = [];
    const rName = (idx) => KANNADA_DATA.rashis[idx].name;
    const gName = (key) => KANNADA_DATA.grahas[key].name;

    const RASHI_LORDS = [
      "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
      "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"
    ];

    const houseFrom = (targetR, baseR) => ((targetR - baseR + 12) % 12) + 1;

    const hasAspect = (fromKey, targetR) => {
      const fromR = grahas[fromKey].rashiIndex;
      if (fromR === targetR) return true; // ಯುತಿ (Conjunction)
      const h = houseFrom(targetR, fromR);
      if (h === 7) return true;
      if (fromKey === "Jupiter" && (h === 5 || h === 9)) return true;
      if (fromKey === "Saturn" && (h === 3 || h === 10)) return true;
      if (fromKey === "Mars" && (h === 4 || h === 8)) return true;
      return false;
    };

    const malefics = ["Rahu", "Ketu", "Saturn", "Mars"];
    const getMaleficAfflictions = (targetR, excludeKeys = []) => {
      return malefics
        .filter(m => !excludeKeys.includes(m) && hasAspect(m, targetR))
        .map(m => gName(m));
    };

    const sunR = grahas.Sun.rashiIndex;
    const moonR = grahas.Moon.rashiIndex;
    const marsR = grahas.Mars.rashiIndex;
    const jupR = grahas.Jupiter.rashiIndex;
    const venR = grahas.Venus.rashiIndex;
    const saturnR = grahas.Saturn.rashiIndex;
    const rahuR = grahas.Rahu.rashiIndex;
    const ketuR = grahas.Ketu.rashiIndex;

    // 1. ಪಿತೃ ದೋಷ (Pitru Dosha)
    const house9R = (lagnaRashi + 8) % 12;
    const lord9Key = RASHI_LORDS[house9R];
    const lord9 = grahas[lord9Key];
    const pitruReasons = [];

    if (sunR === rahuR || sunR === ketuR) {
      const node = sunR === rahuR ? "ರಾಹು" : "ಕೇತು";
      const imp = [1, 2, 5, 9, 10].includes(grahas.Sun.house) ? " (ಪ್ರಮುಖ ಸ್ಥಾನದಲ್ಲಿ)" : "";
      pitruReasons.push(`${grahas.Sun.house}ನೇ ಮನೆಯಲ್ಲಿ ರವಿ-${node} ಗ್ರಹಣ ಯೋಗ${imp}`);
    }
    if (sunR === saturnR || houseFrom(saturnR, sunR) === 7) {
      pitruReasons.push(sunR === saturnR ? "ರವಿ-ಶನಿ ಸಂಯೋಗ" : "ರವಿ-ಶನಿ ಪರಸ್ಪರ 7ನೇ ದೃಷ್ಟಿ");
    }
    const h9Malefics = getMaleficAfflictions(house9R);
    if (h9Malefics.length > 0) {
      pitruReasons.push(`9ನೇ (ಪಿತೃ/ಭಾಗ್ಯ) ಮನೆಗೆ ${h9Malefics.join(", ")} ಪ್ರಭಾವ`);
    }
    if ([6, 8, 12].includes(lord9.house)) {
      pitruReasons.push(`9ನೇ ಅಧಿಪತಿ (${gName(lord9Key)}) ${lord9.house}ನೇ ದುಸ್ಥಾನದಲ್ಲಿದೆ`);
    } else {
      const l9Malefics = getMaleficAfflictions(lord9.rashiIndex, [lord9Key]);
      if (l9Malefics.length > 0) {
        pitruReasons.push(`9ನೇ ಅಧಿಪತಿ (${gName(lord9Key)}) ಮೇಲೆ ${l9Malefics.join(", ")} ಪ್ರಭಾವ`);
      }
    }
    if ((grahas.Rahu.house === 2 || grahas.Ketu.house === 2) && getMaleficAfflictions(sunR, ["Sun"]).length > 0) {
      pitruReasons.push("2ನೇ ಮನೆಯಲ್ಲಿ ರಾಹು/ಕೇತು ಹಾಗೂ ರವಿ ಪೀಡಿತ");
    }
    if ((grahas.Rahu.house === 5 || grahas.Ketu.house === 5) && (grahas.Jupiter.dignity === "ನೀಚ" || [6, 8, 12].includes(grahas.Jupiter.house))) {
      pitruReasons.push("5ನೇ ಮನೆಯಲ್ಲಿ ರಾಹು/ಕೇತು ಹಾಗೂ ಗುರು ಬಲಹೀನ");
    }

    if (pitruReasons.length > 0) {
      const jupProtects = hasAspect("Jupiter", sunR) || hasAspect("Jupiter", house9R) || hasAspect("Jupiter", lord9.rashiIndex);
      const bhangaText = jupProtects
        ? "ಭಂಗ/ಶಮನ: ಗುರುವಿನ ಶುಭ ದೃಷ್ಟಿ ಇರುವುದರಿಂದ ದೋಷದ ತೀವ್ರತೆ ಕಡಿಮೆಯಾಗುತ್ತದೆ. "
        : "";
      items.push({
        type: "dosha",
        title: "ಪಿತೃ ದೋಷ",
        status: pitruReasons.slice(0, 2).join(" • "),
        desc: `ಕಾರಣಗಳು: ${pitruReasons.join("; ")}. ಪರಿಣಾಮ: ಪೂರ್ವಜರ ಆಶೀರ್ವಾದದ ಕೊರತೆ, ಕುಟುಂಬ ಶಾಂತಿ ಮತ್ತು ವೃತ್ತಿ/ಭಾಗ್ಯ ಪ್ರಗತಿಯಲ್ಲಿ ಅಡೆತಡೆಗಳು. (ಸೂರ್ಯ/ರಾಹು/ಕೇತು/ಶನಿ/9ನೇ ಅಧಿಪತಿ ದಶಾ-ಭುಕ್ತಿಯಲ್ಲಿ ಮಾತ್ರ ಫಲ ಕಾಣಿಸುತ್ತದೆ).`,
        remedy: `${bhangaText}ಶಾಂತಿ/ಹೋಮ: ತಿಲ ಹೋಮ, ನಾರಾಯಣ ಬಲಿ / ಪಿತೃ ಶ್ರಾದ್ಧ. ಜಪ/ಸರಳ ಪೂಜೆ: ಅಮಾವಾಸ್ಯೆಯಂದು ಪಿತೃ ತರ್ಪಣ ಮತ್ತು ಅನ್ನದಾನ. ತಂತ್ರ/ಉಪಾಯ: ಪ್ರತಿ ಅಮಾವಾಸ್ಯೆಯಂದು ಅಶ್ವತ್ಥ ಮರಕ್ಕೆ ನೀರು-ಕಪ್ಪು ಎಳ್ಳು ಹಾಕಿ 7 ಪ್ರದಕ್ಷಿಣೆ ಹಾಗೂ ಕಾಗೆಗಳಿಗೆ ಆಹಾರ.`
      });
    } else {
      items.push({
        type: "good",
        title: "ಪಿತೃ ದೋಷ ರಹಿತ",
        status: "ಇಲ್ಲ",
        desc: "ರವಿ, 9ನೇ ಮನೆ ಹಾಗೂ 9ನೇ ಅಧಿಪತಿ ಮೇಲೆ ಪಿತೃ ದೋಷದ ಪ್ರಭಾವ ಕಂಡುಬಂದಿಲ್ಲ."
      });
    }

    // 2. ಗುರು + ರಾಹು/ಕೇತು (ಗುರು ಚಾಂಡಾಲ ಯೋಗ / ಬ್ರಹ್ಮರಾಕ್ಷಸ ದೋಷ)
    if (jupR === rahuR || jupR === ketuR) {
      const nodeKey = jupR === rahuR ? "Rahu" : "Ketu";
      const nodeName = gName(nodeKey);
      const jupH = grahas.Jupiter.house;
      const degLower = grahas.Jupiter.degInRashi < grahas[nodeKey].degInRashi;
      const isSevere = [5, 8, 12].includes(jupH) && (degLower || grahas.Jupiter.dignity === "ನೀಚ");
      const isReduced = grahas.Jupiter.dignity === "ಉಚ್ಚ" || grahas.Jupiter.dignity === "ಸ್ವಕ್ಷೇತ್ರ";

      let statusNote = `${jupH}ನೇ ಮನೆಯಲ್ಲಿ (${rName(jupR)}) ಗುರು-${nodeName} ಯುತಿ`;
      if (isSevere) statusNote += " (ತೀವ್ರ)";
      else if (isReduced) statusNote += ` (ಗುರು ${grahas.Jupiter.dignity} - ದೋಷ ಕಡಿಮೆ)`;

      items.push({
        type: "dosha",
        title: "ಗುರು ಚಾಂಡಾಲ ಯೋಗ (ಬ್ರಹ್ಮರಾಕ್ಷಸ ದೋಷ)",
        status: statusNote,
        desc: "ಪರಿಣಾಮ: ಶಾಸ್ತ್ರೀಯವಾಗಿ ಇದನ್ನು 'ಗುರು ಚಾಂಡಾಲ ಯೋಗ' (ಆಡುಮಾತಿನಲ್ಲಿ ಬ್ರಹ್ಮರಾಕ್ಷಸ ದೋಷ) ಎನ್ನುತ್ತಾರೆ. ನಿರ್ಧಾರಗಳಲ್ಲಿ ಗೊಂದಲ, ಹಿರಿಯರು/ಗುರುಗಳೊಂದಿಗೆ ಭಿನ್ನಾಭಿಪ್ರಾಯ ಬರಬಹುದು. ಶುಭ ಫಲ: ಆಧುನಿಕ ಯುಗದಲ್ಲಿ ತಂತ್ರಜ್ಞಾನ, ಸಂಶೋಧನೆ ಮತ್ತು ವಿದೇಶಿ ವ್ಯವಹಾರಗಳಲ್ಲಿ ಯಶಸ್ಸು ನೀಡಬಹುದು.",
        remedy: "ಶಾಂತಿ/ಹೋಮ: ಗುರು-ರಾಹು ಶಾಂತಿ ಹೋಮ, ನವಗ್ರಹ ಹೋಮ. ಜಪ/ಸರಳ ಪೂಜೆ: ಗುರುವಾರ ದತ್ತಾತ್ರೇಯ/ರಾಘವೇಂದ್ರ ಸ್ವಾಮಿ ಪೂಜೆ, ಗುರು ಚರಿತ್ರೆ ಪಾರಾಯಣ. ತಂತ್ರ/ಉಪಾಯ: ಹಣೆಗೆ ಅರಿಶಿನ-ಕೇಸರಿ ತಿಲಕ, ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ಹಳದಿ ವಸ್ತ್ರ/ಪುಸ್ತಕ ದಾನ."
      });
    }

    // 3. ಕುಜ ದೋಷ (Kuja / Manglik Dosha - Lagna, Moon, Venus)
    const kujaHouses = [1, 2, 4, 7, 8, 12];
    const marsFromLagna = grahas.Mars.house;
    const marsFromMoon = houseFrom(marsR, moonR);
    const marsFromVenus = houseFrom(marsR, venR);

    const kujaMatches = [];
    if (kujaHouses.includes(marsFromLagna)) kujaMatches.push(`ಲಗ್ನದಿಂದ ${marsFromLagna}ನೇ ಮನೆ`);
    if (kujaHouses.includes(marsFromMoon)) kujaMatches.push(`ಚಂದ್ರನಿಂದ ${marsFromMoon}ನೇ ಮನೆ`);
    if (kujaHouses.includes(marsFromVenus)) kujaMatches.push(`ಶುಕ್ರನಿಂದ ${marsFromVenus}ನೇ ಮನೆ`);

    if (kujaMatches.length > 0) {
      const bhangaReasons = [];
      if ([0, 3, 4, 7].includes(lagnaRashi)) {
        bhangaReasons.push(`${rName(lagnaRashi)} ಲಗ್ನದವರಿಗೆ ದೋಷ ಕಡಿಮೆ/ಇರುವುದಿಲ್ಲ`);
      }
      if (hasAspect("Jupiter", marsR)) {
        bhangaReasons.push("ಕುಜನ ಮೇಲೆ ಗುರುವಿನ ಶುಭ ದೃಷ್ಟಿ/ಸಂಯೋಗವಿದೆ");
      }
      if (marsR === saturnR || marsR === rahuR || marsR === ketuR) {
        bhangaReasons.push("ಕುಜನೊಂದಿಗೆ ಶನಿ/ರಾಹು/ಕೇತು ಇರುವುದರಿಂದ ಹೊಂದಾಣಿಕೆಯಲ್ಲಿ ಸಮತೋಲನ ಸಾಧ್ಯ");
      }

      const isHigh = [7, 8].includes(marsFromLagna) || [7, 8].includes(marsFromMoon);
      const severityLabel = isHigh ? "ಹೆಚ್ಚು ತೀವ್ರ (7/8ನೇ ಸ್ಥಾನ)" : "ಮಧ್ಯಮ/ಸಾಮಾನ್ಯ";

      items.push({
        type: bhangaReasons.length >= 2 ? "good" : "dosha",
        title: bhangaReasons.length >= 2 ? "ಕುಜ ದೋಷ (ಭಂಗವಾಗಿದೆ)" : `ಕುಜ ದೋಷ (${severityLabel})`,
        status: kujaMatches.join(" • "),
        desc: `ಪರಿಣಾಮ: 7 ಮತ್ತು 8ನೇ ಮನೆಗಳಲ್ಲಿ ದೋಷ ಹೆಚ್ಚು ತೀವ್ರ; 1, 4, 12ರಲ್ಲಿ ಮಧ್ಯಮ (2ನೇ ಮನೆಯನ್ನು ಕೆಲವರು ಪರಿಗಣಿಸುವುದಿಲ್ಲ). ವಿವಾಹ ವಿಳಂಬ ಅಥವಾ ದಾಂಪತ್ಯದಲ್ಲಿ ಆತುರ/ಭಿನ್ನಾಭಿಪ್ರಾಯ ತರಬಹುದು. (28 ವರ್ಷದ ನಂತರ ತೀವ್ರತೆ ಕಡಿಮೆಯಾಗುತ್ತದೆ).`,
        remedy: `${bhangaReasons.length ? `ದೋಷ ಭಂಗ: ${bhangaReasons.join("; ")}. ` : ""}ಶಾಂತಿ/ಹೋಮ: ಕುಜ ಶಾಂತಿ ಹೋಮ, ಸುಬ್ರಹ್ಮಣ್ಯ ಹೋಮ (7/8ನೇ ಮನೆ ತೀವ್ರತೆಗೆ). ಜಪ/ಸರಳ ಪೂಜೆ: ಮಂಗಳವಾರ ಹನುಮಾನ್ ಚಾಲೀಸಾ, ಸುಬ್ರಹ್ಮಣ್ಯ ಅಷ್ಟೋತ್ತರ. ತಂತ್ರ/ಉಪಾಯ: ಮಂಗಳವಾರ ಕೆಂಪು ವಸ್ತ್ರದಲ್ಲಿ ತೊಗರಿ ಬೇಳೆ-ಬೆಲ್ಲ ಕಟ್ಟಿ ಹರಿಯುವ ನೀರಿಗೆ ಬಿಡುವುದು; ವಿವಾಹಕ್ಕೆ ಕುಂಭ ವಿವಾಹ/ಅಶ್ವತ್ಥ ವಿವಾಹ ವಿಧಿ.`
      });
    } else {
      items.push({
        type: "good",
        title: "ಕುಜ ದೋಷ ರಹಿತ",
        status: `ಲಗ್ನ: ${marsFromLagna}, ಚಂದ್ರ: ${marsFromMoon}, ಶುಕ್ರ: ${marsFromVenus}ನೇ ಮನೆ`,
        desc: "ಲಗ್ನ, ಚಂದ್ರ ಮತ್ತು ಶುಕ್ರರಿಂದ ಕುಜ ದೋಷವಿರುವುದಿಲ್ಲ."
      });
    }

    // 4. ಕಾಳಸರ್ಪ ದೋಷ & ನಾಗ ದೋಷ / ಸರ್ಪ ದೋಷ
    const rahuLon = grahas.Rahu.lon;
    const ketuLon = grahas.Ketu.lon;
    const seven = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
    let arc1 = 0, arc2 = 0;
    for (const p of seven) {
      const pLon = grahas[p].lon;
      const distFromRahu = norm360(pLon - rahuLon);
      const spanRahuToKetu = norm360(ketuLon - rahuLon);
      if (distFromRahu <= spanRahuToKetu) arc1++;
      else arc2++;
    }
    const isKaalSarp = (arc1 === 7 || arc2 === 7);

    const rahuH = grahas.Rahu.house;
    const ketuH = grahas.Ketu.house;
    const nagaHouses = [1, 2, 5, 7, 8, 12];
    const hasNagaDosha = nagaHouses.includes(rahuH) || nagaHouses.includes(ketuH) || isKaalSarp;

    if (hasNagaDosha) {
      const nagaParts = [];
      if (nagaHouses.includes(rahuH)) nagaParts.push(`ರಾಹು ${rahuH}ನೇ ಮನೆ`);
      if (nagaHouses.includes(ketuH)) nagaParts.push(`ಕೇತು ${ketuH}ನೇ ಮನೆ`);
      if (isKaalSarp) nagaParts.push("ಕಾಳಸರ್ಪ ಯೋಗ (ಎಲ್ಲಾ ಗ್ರಹಗಳು ರಾಹು-ಕೇತು ಅಕ್ಷದೊಳಗೆ)");

      items.push({
        type: "dosha",
        title: isKaalSarp ? "ನಾಗ ದೋಷ ಮತ್ತು ಕಾಳಸರ್ಪ ಯೋಗ" : "ನಾಗ ದೋಷ / ಸರ್ಪ ದೋಷ",
        status: nagaParts.join(" • "),
        desc: "ಪರಿಣಾಮ: ಲಗ್ನದಿಂದ 1, 2, 5, 7, 8 ಅಥವಾ 12ನೇ ಮನೆಗಳಲ್ಲಿ ರಾಹು/ಕೇತು ಇದ್ದಾಗ ವಿವಾಹ ವಿಳಂಬ, ಸಂತಾನ ಸಮಸ್ಯೆ, ಚರ್ಮದ ಕಾಯಿಲೆಗಳು ಅಥವಾ ಮನೆಯಲ್ಲಿ ಅನಗತ್ಯ ಭಯ/ಗೊಂದಲಗಳು ಕಾಣಿಸಬಹುದು.",
        remedy: "ಶಾಂತಿ/ಹೋಮ: ಕುಕ್ಕೆ ಸುಬ್ರಹ್ಮಣ್ಯ/ಘಾಟಿ ಸುಬ್ರಹ್ಮಣ್ಯದಲ್ಲಿ ಆಶ್ಲೇಷ ಬಲಿ, ಸರ್ಪ ಶಾಂತಿ, ನಾಗ ಪ್ರತಿಷ್ಠೆ. ಜಪ/ಸರಳ ಪೂಜೆ: ಸುಬ್ರಹ್ಮಣ್ಯ ಜಪ (7,000 ಬಾರಿ), ನಾಗರ ಪಂಚಮಿ ಹಾಲಿನ ಅಭಿಷೇಕ. ತಂತ್ರ/ಉಪಾಯ: ಬೆಳ್ಳಿ/ತಾಮ್ರದ ನಾಗರಹಾವನ್ನು ದೇವಸ್ಥಾನದ ಹುಂಡಿಗೆ ಹಾಕುವುದು; ಹಾಲಿನಲ್ಲಿ ಎಳ್ಳು ಬೆರೆಸಿ ಶಿವಲಿಂಗಕ್ಕೆ ಅರ್ಪಿಸುವುದು."
      });
    } else {
      items.push({
        type: "good",
        title: "ನಾಗ / ಕಾಳಸರ್ಪ ದೋಷ ರಹಿತ",
        status: `ರಾಹು ${rahuH}ನೇ ಮನೆ, ಕೇತು ${ketuH}ನೇ ಮನೆ`,
        desc: "ನಾಗ ದೋಷ ಅಥವಾ ಕಾಳಸರ್ಪ ದೋಷದ ಪ್ರಭಾವ ಕಂಡುಬಂದಿಲ್ಲ."
      });
    }

    // 5. ಪುನರ್ಫೂ ದೋಷ / ವಿಷ ಯೋಗ (Saturn-Moon connection)
    const satToMoonH = houseFrom(moonR, saturnR);
    if (saturnR === moonR || satToMoonH === 7 || satToMoonH === 3 || satToMoonH === 10) {
      const relText = saturnR === moonR
        ? `${rName(moonR)} ರಾಶಿಯಲ್ಲಿ ಶನಿ-ಚಂದ್ರ ಯುತಿ`
        : satToMoonH === 7
          ? "ಶನಿ-ಚಂದ್ರ ಪರಸ್ಪರ 7ನೇ ದೃಷ್ಟಿ"
          : `ಶನಿಯ ${satToMoonH}ನೇ ದೃಷ್ಟಿ ಚಂದ್ರನ ಮೇಲೆ`;

      items.push({
        type: "dosha",
        title: "ಪುನರ್ಫೂ ದೋಷ / ವಿಷ ಯೋಗ (ಶನಿ-ಚಂದ್ರ ಸಂಬಂಧ)",
        status: relText,
        desc: "ಪರಿಣಾಮ: ಮಾನಸಿಕ ಒತ್ತಡ, ಅತಿಯಾದ ಚಿಂತೆ, ವಿವಾಹದಲ್ಲಿ ವಿಳಂಬ ಅಥವಾ ಕೊನೆಯ ಕ್ಷಣದಲ್ಲಿ ಮದುವೆ ಮುರಿದುಬೀಳುವುದು ಹಾಗೂ ಕೆಲಸಗಳಲ್ಲಿ ನಿಧಾನಗತಿ ಕಾಣಿಸಬಹುದು.",
        remedy: "ಶಾಂತಿ/ಹೋಮ: ರುದ್ರಾಭಿಷೇಕ, ಚಂದ್ರ-ಶನಿ ಶಾಂತಿ ಹೋಮ, ಮೃತ್ಯುಂಜಯ ಜಪ. ಜಪ/ಸರಳ ಪೂಜೆ: ಸೋಮವಾರ 'ಓಂ ನಮಃ ಶಿವಾಯ' 108 ಜಪ, ಶನಿವಾರ ಶನಿ ಸ್ತೋತ್ರ. ತಂತ್ರ/ಉಪಾಯ: ಸೋಮವಾರ ಶಿವಲಿಂಗಕ್ಕೆ ಹಸಿ ಹಾಲು-ಜೇನು ಅಭಿಷೇಕ ಮತ್ತು ಶನಿವಾರ ಅಶ್ವತ್ಥ ಮರದ ಕೆಳಗೆ ಎಳ್ಳೆಣ್ಣೆ ದೀಪ ಹಚ್ಚುವುದು."
      });
    }

    // 6. ಪುತ್ರ ದೋಷ / ಸಂತಾನ ದೋಷ (Putra Dosha)
    const house5R = (lagnaRashi + 4) % 12;
    const lord5Key = RASHI_LORDS[house5R];
    const lord5 = grahas[lord5Key];
    const putraReasons = [];

    const h5Malefics = getMaleficAfflictions(house5R);
    if (h5Malefics.length > 0) putraReasons.push(`5ನೇ (ಸಂತಾನ) ಮನೆಗೆ ${h5Malefics.join(", ")} ಪ್ರಭಾವ`);
    if ([6, 8, 12].includes(lord5.house)) {
      putraReasons.push(`5ನೇ ಅಧಿಪತಿ (${gName(lord5Key)}) ${lord5.house}ನೇ ದುಸ್ಥಾನದಲ್ಲಿದೆ`);
    } else {
      const l5Malefics = getMaleficAfflictions(lord5.rashiIndex, [lord5Key]);
      if (l5Malefics.length > 0) putraReasons.push(`5ನೇ ಅಧಿಪತಿ (${gName(lord5Key)}) ಮೇಲೆ ${l5Malefics.join(", ")} ಪ್ರಭಾವ`);
    }
    const jupMalefics = getMaleficAfflictions(jupR, ["Jupiter"]);
    if ([6, 8, 12].includes(grahas.Jupiter.house) || grahas.Jupiter.dignity === "ನೀಚ" || jupMalefics.length > 0) {
      putraReasons.push(`ಸಂತಾನ ಕಾರಕ ಗುರು ಪೀಡಿತ/ದುರ್ಬಲ`);
    }

    if (putraReasons.length >= 2) {
      items.push({
        type: "dosha",
        title: "ಪುತ್ರ ದೋಷ (ಸಂತಾನ ದೋಷ)",
        status: putraReasons.slice(0, 2).join(" • "),
        desc: `ಕಾರಣಗಳು: ${putraReasons.join("; ")}. ಪರಿಣಾಮ: ಸಂತಾನ ಪ್ರಾಪ್ತಿಯಲ್ಲಿ ವಿಳಂಬ, ಮಕ್ಕಳ ಆರೋಗ್ಯ ಅಥವಾ ಶಿಕ್ಷಣದ ಬಗ್ಗೆ ಚಿಂತೆ ಉಂಟಾಗಬಹುದು.`,
        remedy: "ಶಾಂತಿ/ಹೋಮ: ಸಂತಾನ ಗೋಪಾಲಕೃಷ್ಣ ಹೋಮ, ಆಶ್ಲೇಷ ಬಲಿ / ನಾಗ ಶಾಂತಿ. ಜಪ/ಸರಳ ಪೂಜೆ: ಸಂತಾನ ಗೋಪಾಲಕೃಷ್ಣ ಮಂತ್ರ ಜಪ (108 ಬಾರಿ), ಗುರುವಾರ ವಿಷ್ಣು ಪೂಜೆ. ತಂತ್ರ/ಉಪಾಯ: ಹಸುವಿಗೆ ಕರುವಿನ ಸಮೇತ ಆಹಾರ/ಹುಲ್ಲು ನೀಡುವುದು ಮತ್ತು ಹಳದಿ ಹಣ್ಣು-ಕಡಲೆ ಬೇಳೆ ದಾನ."
      });
    }

    // 7. ಶಾಪ / ಅಂಗಾರಕ ದೋಷ (Mars + Rahu/Ketu)
    if (marsR === rahuR || marsR === ketuR) {
      const nodeName = marsR === rahuR ? "ರಾಹು" : "ಕೇತು";
      items.push({
        type: "dosha",
        title: "ಶಾಪ / ಅಂಗಾರಕ ದೋಷ (ಕುಜ + ರಾಹು/ಕೇತು)",
        status: `${grahas.Mars.house}ನೇ ಮನೆಯಲ್ಲಿ (${rName(marsR)}) ಕುಜ-${nodeName} ಯುತಿ`,
        desc: "ಪರಿಣಾಮ: ಅತಿಯಾದ ಕೋಪ, ಆವೇಶ, ರಕ್ತ ಸಂಬಂಧಿ ಸಮಸ್ಯೆಗಳು, ವಾಹನ/ಅಗ್ನಿ ಅಪಘಾತಗಳ ಭಯ ಅಥವಾ ಭೂಮಿ/ಆಸ್ತಿ ವಿವಾದಗಳು ಕಾಣಿಸಬಹುದು.",
        remedy: "ಪರಿಹಾರ: ಮಂಗಳವಾರ ಹನುಮಾನ್ ಚಾಲೀಸಾ ಪಠಣ, ತಾಮ್ರ ಅಥವಾ ಕೆಂಪು ತೊಗರಿ ಬೇಳೆ ದಾನ ಹಾಗೂ ತಾಳ್ಮೆ ಅಭ್ಯಾಸ."
      });
    }

    // 8. ಕೇಮದ್ರುಮ ದೋಷ (Kemadruma Dosha)
    const moonPrev = (moonR + 11) % 12;
    const moonNext = (moonR + 1) % 12;
    const realPlanets = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
    const hasSupportFromMoon = realPlanets.some(p => grahas[p].rashiIndex === moonPrev || grahas[p].rashiIndex === moonNext);
    const hasPlanetWithMoon = realPlanets.some(p => grahas[p].rashiIndex === moonR);
    if (!hasSupportFromMoon && !hasPlanetWithMoon) {
      items.push({
        type: "dosha",
        title: "ಕೇಮದ್ರುಮ ದೋಷ",
        status: "ಚಂದ್ರನ 2 ಮತ್ತು 12ನೇ ಮನೆಗಳಲ್ಲಿ ಗ್ರಹಗಳಿಲ್ಲ",
        desc: "ಪರಿಣಾಮ: ಒಂಟಿತನದ ಭಾವನೆ, ಆರ್ಥಿಕ ಏರಿಳಿತ ಅಥವಾ ಸ್ವಂತ ಪರಿಶ್ರಮದಿಂದಲೇ ಮೇಲೇರಬೇಕಾದ ಪರಿಸ್ಥಿತಿ. (ಕೇಂದ್ರದಲ್ಲಿ ಶುಭ ಗ್ರಹಗಳಿದ್ದರೆ ದೋಷ ಭಂಗವಾಗುತ್ತದೆ).",
        remedy: "ಪರಿಹಾರ: ಪೌರ್ಣಮಿ ವ್ರತ, ಲಲಿತಾ ಸಹಸ್ರನಾಮ ಅಥವಾ ಶಿವಾರಾಧನೆ."
      });
    }

    // 9. ಶುಭ ಯೋಗಗಳು (Benefic Yogas)
    const jupFromMoon = houseFrom(jupR, moonR);
    if ([1, 4, 7, 10].includes(jupFromMoon)) {
      items.push({
        type: "yoga",
        title: "ಗಜಕೇಸರಿ ಯೋಗ",
        status: `ಚಂದ್ರನಿಂದ ${jupFromMoon}ನೇ ಭಾವದಲ್ಲಿ ಗುರು`,
        desc: "ಫಲ: ಅತ್ಯುತ್ತಮ ಬುದ್ಧಿವಂತಿಕೆ, ಸಮಾಜದಲ್ಲಿ ಗೌರವ, ಕೀರ್ತಿ, ಉತ್ತಮ ವಾಕ್ಚಾತುರ್ಯ ಮತ್ತು ಜೀವನದಲ್ಲಿ ಸಮೃದ್ಧಿಯನ್ನು ನೀಡುವ ಶ್ರೇಷ್ಠ ಶುಭ ಯೋಗ."
      });
    }

    if (sunR === grahas.Mercury.rashiIndex) {
      items.push({
        type: "yoga",
        title: "ಬುಧಾದಿತ್ಯ ಯೋಗ",
        status: `${rName(sunR)} ರಾಶಿಯಲ್ಲಿ ರವಿ-ಬುಧ ಯುತಿ`,
        desc: "ಫಲ: ಉನ್ನತ ಶಿಕ್ಷಣ, ಗಣಿತ/ತಾಂತ್ರಿಕ ಜ್ಞಾನ, ಆಡಳಿತ ಕೌಶಲ್ಯ ಮತ್ತು ವಿಶ್ಲೇಷಣಾ ಶಕ್ತಿಯನ್ನು ನೀಡುವ ಬುದ್ಧಿ ಯೋಗ."
      });
    }

    if (marsFromMoon === 1 || marsFromMoon === 7) {
      items.push({
        type: "yoga",
        title: "ಚಂದ್ರ-ಮಂಗಳ ಯೋಗ",
        status: "ಚಂದ್ರ-ಕುಜ ಸಂಯೋಗ / ಪರಸ್ಪರ ದೃಷ್ಟಿ",
        desc: "ಫಲ: ಧೈರ್ಯ, ಸ್ವಂತ ಉದ್ಯಮ ಅಥವಾ ವ್ಯಾಪಾರದಲ್ಲಿ ಲಾಭ ಹಾಗೂ ಆರ್ಥಿಕ ಸ್ವಾವಲಂಬನೆಯನ್ನು ನೀಡುವ ಯೋಗ."
      });
    }

    const mahapurusha = [
      { key: "Mars", name: "ರುಚಕ ಮಹಾಪುರುಷ ಯೋಗ", desc: "ಫಲ: ಅಪಾರ ಧೈರ್ಯ, ನಾಯಕತ್ವ, ಭೂಮಿ-ಆಸ್ತಿ ಲಾಭ ಹಾಗೂ ಉನ್ನತ ಪದವಿ." },
      { key: "Mercury", name: "ಭದ್ರ ಮಹಾಪುರುಷ ಯೋಗ", desc: "ಫಲ: ತೀಕ್ಷ್ಣ ಬುದ್ಧಿ, ವ್ಯಾಪಾರ/ಮಾತಿನ ಕೌಶಲ್ಯ ಮತ್ತು ದೀರ್ಘಾಯುಷ್ಯ." },
      { key: "Jupiter", name: "ಹಂಸ ಮಹಾಪುರುಷ ಯೋಗ", desc: "ಫಲ: ಧಾರ್ಮಿಕ ಪ್ರವೃತ್ತಿ, ಜ್ಞಾನ, ಸದ್ಗುಣ ಮತ್ತು ಜನಪ್ರಿಯತೆ." },
      { key: "Venus", name: "ಮಾಲವ್ಯ ಮಹಾಪುರುಷ ಯೋಗ", desc: "ಫಲ: ಸುಖ-ಸಂಪತ್ತು, ಕಲೆ, ವಾಹನ-ಮನೆ ಸೌಭಾಗ್ಯ ಮತ್ತು ಆಕರ್ಷಕ ವ್ಯಕ್ತಿತ್ವ." },
      { key: "Saturn", name: "ಶಶ ಮಹಾಪುರುಷ ಯೋಗ", desc: "ಫಲ: ಶ್ರಮದಿಂದ ಉನ್ನತ ಅಧಿಕಾರ, ದೀರ್ಘಾವಧಿ ಯಶಸ್ಸು ಮತ್ತು ನ್ಯಾಯಪರತೆ." }
    ];
    for (const mp of mahapurusha) {
      const g = grahas[mp.key];
      if ([1, 4, 7, 10].includes(g.house) && (g.dignity === "ಉಚ್ಚ" || g.dignity === "ಸ್ವಕ್ಷೇತ್ರ")) {
        items.push({
          type: "yoga",
          title: mp.name,
          status: `${g.house}ನೇ ಭಾವದಲ್ಲಿ ${gName(mp.key)} (${g.dignity})`,
          desc: mp.desc
        });
      }
    }

    // 10. ನಕ್ಷತ್ರ ಗಂಡಾಂತ / ಜನನ ದೋಷ (Ashwini-1, Ashlesha-4, Magha-1, Jyeshtha-4, Moola-1, Revati-4)
    const moonNak = grahas.Moon.nakIndex;
    const moonPada = grahas.Moon.pada;
    const gandantaMap = {
      0: { padas: [1], label: "ಅಶ್ವಿನಿ 1ನೇ ಪಾದ" },
      8: { padas: [4], label: "ಆಶ್ಲೇಷ 4ನೇ ಪಾದ" },
      9: { padas: [1], label: "ಮಘ (ಮಖ) 1ನೇ ಪಾದ" },
      17: { padas: [4], label: "ಜ್ಯೇಷ್ಠ 4ನೇ ಪಾದ" },
      18: { padas: [1], label: "ಮೂಲ 1ನೇ ಪಾದ" },
      26: { padas: [4], label: "ರೇವತಿ 4ನೇ ಪಾದ" }
    };
    const gandInfo = gandantaMap[moonNak];
    const isExactGandanta = gandInfo && gandInfo.padas.includes(moonPada);
    const isSpecialNak = [8, 17, 18].includes(moonNak); // ಆಶ್ಲೇಷ, ಜ್ಯೇಷ್ಠ, ಮೂಲ ವಿಶೇಷ ಶಾಂತಿ ನಕ್ಷತ್ರಗಳು

    if (isExactGandanta || isSpecialNak) {
      const nakTitle = KANNADA_DATA.nakshatras[moonNak].name;
      items.push({
        type: "dosha",
        title: isExactGandanta ? `ನಕ್ಷತ್ರ ಗಂಡಾಂತ / ಜನನ ದೋಷ (${gandInfo.label})` : `ಜನನ ಶಾಂತಿ ನಕ್ಷತ್ರ (${nakTitle} - ${moonPada}ನೇ ಪಾದ)`,
        status: `ಜನ್ಮ ನಕ್ಷತ್ರ: ${nakTitle} (${moonPada}ನೇ ಪಾದ)`,
        desc: isExactGandanta
          ? "ಪರಿಣಾಮ: ಅಶ್ವಿನಿ-1, ಆಶ್ಲೇಷ-4, ಮಘ-1, ಜ್ಯೇಷ್ಠ-4, ಮೂಲ-1 ಮತ್ತು ರೇವತಿ-4 ಗಂಡಾಂತ ಪಾದಗಳಾಗಿವೆ. ಬಾಲ್ಯದ ಆರೋಗ್ಯ, ತಂದೆ-ತಾಯಿ ಆರೋಗ್ಯ ಅಥವಾ ಜೀವನದ ಆರಂಭಿಕ ಹಂತದಲ್ಲಿ ಏರಿಳಿತಗಳ ಬಗ್ಗೆ ಎಚ್ಚರ ಅಗತ್ಯ."
          : `ಪರಿಣಾಮ: ${nakTitle} ನಕ್ಷತ್ರದಲ್ಲಿ ಜನನವಾಗಿದ್ದು, ಶಾಸ್ತ್ರೀಯವಾಗಿ ತಂದೆ-ತಾಯಿ ಅಥವಾ ಮಾವನ ಕಡೆಯ ಶುಭಕ್ಕಾಗಿ ನಕ್ಷತ್ರ ಜನನ ಶಾಂತಿ ಮಾಡಿಸುವುದು ವಾಡಿಕೆ.`,
        remedy: "ಪರಿಹಾರ: ಗಂಡಾಂತ ಶಾಂತಿ / ನಕ್ಷತ್ರ ಜನನ ಶಾಂತಿ ಹೋಮ, ರುದ್ರಾಭಿಷೇಕ ಹಾಗೂ ಗೋದಾನ/ತಿಲದಾನ."
      });
    }

    // 11. 6, 8, 12ನೇ ಮನೆಯ ದುಸ್ಥಾನ ದೋಷ ಮತ್ತು ವಿಪರೀತ ರಾಜಯೋಗ
    const h6Lord = RASHI_LORDS[(lagnaRashi + 5) % 12];
    const h8Lord = RASHI_LORDS[(lagnaRashi + 7) % 12];
    const h12Lord = RASHI_LORDS[(lagnaRashi + 11) % 12];
    const viparita = [];
    if ([6, 8, 12].includes(grahas[h6Lord].house)) viparita.push(`ಹರ್ಷ ಯೋಗ (6ನೇ ಅಧಿಪತಿ ${gName(h6Lord)} ${grahas[h6Lord].house}ರಲ್ಲಿ)`);
    if ([6, 8, 12].includes(grahas[h8Lord].house)) viparita.push(`ಸರಳ ಯೋಗ (8ನೇ ಅಧಿಪತಿ ${gName(h8Lord)} ${grahas[h8Lord].house}ರಲ್ಲಿ)`);
    if ([6, 8, 12].includes(grahas[h12Lord].house)) viparita.push(`ವಿಮಲ ಯೋಗ (12ನೇ ಅಧಿಪತಿ ${gName(h12Lord)} ${grahas[h12Lord].house}ರಲ್ಲಿ)`);

    if (viparita.length > 0) {
      items.push({
        type: "yoga",
        title: "ವಿಪರೀತ ರಾಜಯೋಗ (6/8/12ನೇ ಮನೆ)",
        status: viparita.join(" • "),
        desc: "ಫಲ: ದುಸ್ಥಾನಾಧಿಪತಿಗಳು ದುಸ್ಥಾನಗಳಲ್ಲೇ ಇರುವುದರಿಂದ ಕಷ್ಟಗಳ ನಡುವೆಯೂ ಅನಿರೀಕ್ಷಿತ ಯಶಸ್ಸು, ಶತ್ರು ಜಯ ಹಾಗೂ ಉನ್ನತ ಸ್ಥಾನಮಾನ ತರುತ್ತದೆ."
      });
    }

    const dusthanaMalefics = ["Sun", "Mars", "Saturn", "Rahu", "Ketu"].filter(k => [6, 8, 12].includes(grahas[k].house));
    if (dusthanaMalefics.length > 0) {
      const protectedList = dusthanaMalefics.filter(k => hasAspect("Jupiter", grahas[k].rashiIndex));
      const dDesc = protectedList.length > 0
        ? `ಪರಿಣಾಮ: 6/8/12ರಲ್ಲಿ ಪಾಪ ಗ್ರಹಗಳಿದ್ದರೂ, ಗುರುವಿನ ಶುಭ ದೃಷ್ಟಿ (${protectedList.map(gName).join(", ")} ಮೇಲೆ) ಇರುವುದರಿಂದ ದುಸ್ಥಾನ ದೋಷ ಶಮನವಾಗುತ್ತದೆ.`
        : "ಪರಿಣಾಮ: 6, 8 ಅಥವಾ 12ನೇ ಮನೆಯಲ್ಲಿ ಪಾಪ ಗ್ರಹಗಳಿದ್ದು, ಸಾಲ, ಶತ್ರು ಬಾಧೆ, ಆರೋಗ್ಯ ಅಥವಾ ಅನಗತ್ಯ ಖರ್ಚುಗಳ ಬಗ್ಗೆ ಎಚ್ಚರಿಕೆ ಅಗತ್ಯ.";
      items.push({
        type: protectedList.length === dusthanaMalefics.length ? "good" : "dosha",
        title: "6, 8, 12ನೇ ಮನೆ ದುಸ್ಥಾನ ಪರಿಶೀಲನೆ",
        status: dusthanaMalefics.map(k => `${gName(k)} (${grahas[k].house}ನೇ ಮನೆ)`).join(", "),
        desc: dDesc,
        remedy: protectedList.length === dusthanaMalefics.length
          ? undefined
          : "ಪರಿಹಾರ: ದುಸ್ಥಾನದಲ್ಲಿರುವ ಗ್ರಹಗಳ ಶಾಂತಿ, ವಿಷ್ಣು ಸಹಸ್ರನಾಮ ಮತ್ತು ನವಗ್ರಹ ಪ್ರಾರ್ಥನೆ."
      });
    }

    // 12. ಧನ ಯೋಗ (1, 2, 5, 9, 11ನೇ ಅಧಿಪತಿಗಳ ಸಂಯೋಗ/ಪರಸ್ಪರ ದೃಷ್ಟಿ)
    const dhanaLords = [1, 2, 5, 9, 11].map(h => ({ h, key: RASHI_LORDS[(lagnaRashi + h - 1) % 12] }));
    const dhanaPairs = [];
    for (let i = 0; i < dhanaLords.length; i++) {
      for (let j = i + 1; j < dhanaLords.length; j++) {
        const a = dhanaLords[i], b = dhanaLords[j];
        if (a.key === b.key) continue;
        if (grahas[a.key].rashiIndex === grahas[b.key].rashiIndex || houseFrom(grahas[b.key].rashiIndex, grahas[a.key].rashiIndex) === 7) {
          dhanaPairs.push(`${a.h}-${b.h}ನೇ ಅಧಿಪತಿಗಳು (${gName(a.key)}-${gName(b.key)})`);
        }
      }
    }
    if (dhanaPairs.length > 0) {
      items.push({
        type: "yoga",
        title: "ಧನ ಯೋಗ (ಸಂಪತ್ತು ಯೋಗ)",
        status: dhanaPairs.slice(0, 2).join(" • "),
        desc: "ಫಲ: ಲಗ್ನ, ಧನ, ಪಂಚಮ, ಭಾಗ್ಯ ಹಾಗೂ ಲಾಭಾಧಿಪತಿಗಳ ಶುಭ ಸಂಬಂಧದಿಂದ ಉತ್ತಮ ಆರ್ಥಿಕ ಪ್ರಗತಿ, ಸಂಪತ್ತು ಸಂಗ್ರಹಣೆ ಮತ್ತು ಐಶ್ವರ್ಯ ಪ್ರಾಪ್ತಿಯಾಗುತ್ತದೆ."
      });
    }

    return items;
  }

  function analyzeDashaSandhis(dashas) {
    const SANDHI_INFO = {
      "Mars-Rahu": {
        title: "ಕುಜ - ರಾಹು ದಶಾ ಸಂಧಿ (ಅತ್ಯಂತ ಪ್ರಮುಖ)",
        severity: "high",
        effect: "ಕುಜ ಮಹಾದಶೆ ಮುಗಿದು ರಾಹು ಮಹಾದಶೆ ಆರಂಭವಾಗುವ ಈ ಸಂಧಿ ಕಾಲವು ಜೀವನದಲ್ಲಿ ದೊಡ್ಡ ಬದಲಾವಣೆ ತರುತ್ತದೆ. ಅನಿರೀಕ್ಷಿತ ವೃತ್ತಿ/ಸ್ಥಳ ಬದಲಾವಣೆ, ಆತಂಕ, ಕೋಪ, ಆರೋಗ್ಯದಲ್ಲಿ ಏರುಪೇರು, ಹಾಗೂ ಹಣಕಾಸಿನ ವಿಷಯದಲ್ಲಿ ಎಚ್ಚರಿಕೆ ಅಗತ್ಯ.",
        remedy: "ದಶಾ ಸಂಧಿ ಶಾಂತಿ, ಸುಬ್ರಹ್ಮಣ್ಯ ಹಾಗೂ ದುರ್ಗಾ ದೇವಿ ಆರಾಧನೆ, ರಾಹು-ಕುಜ ಜಪ ಮಾಡಿಸುವುದು ಉತ್ತಮ."
      },
      "Rahu-Jupiter": {
        title: "ರಾಹು - ಬೃಹಸ್ಪತಿ (ರಾಹು-ಗುರು) ದಶಾ ಸಂಧಿ",
        severity: "high",
        effect: "18 ವರ್ಷಗಳ ರಾಹು ದಶೆ ಮುಗಿದು 16 ವರ್ಷಗಳ ಗುರು ದಶೆ ಆರಂಭವಾಗುವ ಪ್ರಮುಖ ಘಟ್ಟ. ಆರಂಭದಲ್ಲಿ ಹಳೆಯ ಗೊಂದಲಗಳು, ಆರೋಗ್ಯ ಅಥವಾ ಆರ್ಥಿಕ ಒತ್ತಡ ಕಾಣಿಸಿದರೂ, ಸಂಧಿ ಕಳೆದ ನಂತರ ಜ್ಞಾನ, ಸಂತಾನ, ಆಧ್ಯಾತ್ಮಿಕತೆ ಮತ್ತು ಶುಭ ಕಾರ್ಯಗಳು ಕೈಗೂಡುತ್ತವೆ.",
        remedy: "ಮೃತ್ಯುಂಜಯ ಹೋಮ, ಗುರು-ರಾಹು ದಶಾ ಸಂಧಿ ಶಾಂತಿ ಹಾಗೂ ಗುರುವಾರ ದತ್ತಾತ್ರೇಯ/ರಾಘವೇಂದ್ರ ಸ್ವಾಮಿ ಪೂಜೆ."
      },
      "Venus-Sun": {
        title: "ಶುಕ್ರ - ರವಿ (ಶುಕ್ರಾದಿತ್ಯ) ದಶಾ ಸಂಧಿ",
        severity: "medium",
        effect: "20 ವರ್ಷಗಳ ಶುಕ್ರ ದಶೆಯಿಂದ 6 ವರ್ಷಗಳ ರವಿ ದಶೆಗೆ ಬದಲಾವಣೆಯಾಗುವ ಸಮಯ. ಭೋಗ-ವಿಲಾಸದಿಂದ ಜವಾಬ್ದಾರಿ ಮತ್ತು ಅಧಿಕಾರದ ಕಡೆಗೆ ಮನಸ್ಸು ತಿರುಗುತ್ತದೆ. ಕಣ್ಣು/ಹೃದಯ ಆರೋಗ್ಯ ಹಾಗೂ ಹಿರಿಯರೊಂದಿಗೆ ಸಮನ್ವಯ ಕಾಪಾಡಿಕೊಳ್ಳಬೇಕು.",
        remedy: "ಆದಿತ್ಯ ಹೃದಯ ಪಾರಾಯಣ, ಸೂರ್ಯ ನಮಸ್ಕಾರ ಮತ್ತು ಶುಕ್ರ-ರವಿ ಶಾಂತಿ."
      },
      "Saturn-Mercury": {
        title: "ಶನಿ - ಬುಧ ದಶಾ ಸಂಧಿ",
        severity: "medium",
        effect: "19 ವರ್ಷಗಳ ಶನಿ ದಶೆ ಮುಗಿದು 17 ವರ್ಷಗಳ ಬುಧ ದಶೆ ಬರುವಾಗ ನರ ದೌರ್ಬಲ್ಯ, ಚರ್ಮ ಸಮಸ್ಯೆ ಅಥವಾ ವ್ಯಾಪಾರ/ಉದ್ಯೋಗದಲ್ಲಿ ಹೊಸ ತಿರುವುಗಳು ಕಾಣಿಸಬಹುದು. ಕ್ರಮೇಣ ಬುದ್ಧಿವಂತಿಕೆ ಮತ್ತು ಆರ್ಥಿಕ ಚೇತರಿಕೆ ಸಿಗುತ್ತದೆ.",
        remedy: "ವಿಷ್ಣು ಸಹಸ್ರನಾಮ ಪಾರಾಯಣ, ಹಸಿರು ವಸ್ತ್ರ/ಹೆಸರು ಕಾಳು ದಾನ ಮತ್ತು ಶನಿ-ಬುಧ ಶಾಂತಿ."
      },
      "Mercury-Ketu": {
        title: "ಬುಧ - ಕೇತು ದಶಾ ಸಂಧಿ",
        severity: "medium",
        effect: "ಬೌದ್ಧಿಕ ಮತ್ತು ವ್ಯಾಪಾರ ಕೇಂದ್ರಿತ ಬುಧ ದಶೆಯಿಂದ ಆಧ್ಯಾತ್ಮಿಕ ಹಾಗೂ ವೈರಾಗ್ಯದ ಕೇತು ದಶೆಗೆ ಪರಿವರ್ತನೆ. ನಿರ್ಧಾರಗಳಲ್ಲಿ ಗೊಂದಲ, ಒಂಟಿತನ ಅಥವಾ ಆಸ್ತಿ/ಕಾನೂನು ವಿಚಾರದಲ್ಲಿ ಎಚ್ಚರಿಕೆ ಬೇಕಾಗುತ್ತದೆ.",
        remedy: "ಗಣಪತಿ ಆರಾಧನೆ, ಸಂಕಷ್ಟಹರ ಗಣಪತಿ ವ್ರತ ಮತ್ತು ಕೇತು ಶಾಂತಿ."
      },
      "Ketu-Venus": {
        title: "ಕೇತು - ಶುಕ್ರ ದಶಾ ಸಂಧಿ",
        severity: "medium",
        effect: "ಕೇತು ದಶೆಯ ತಪಸ್ಸು/ಪರಿಶ್ರಮ ಮುಗಿದು ಶುಕ್ರ ದಶೆಯ ಸುಖ-ಸಂಪತ್ತು ಆರಂಭವಾಗುವ ಸಮಯ. ಆರಂಭಿಕ 6 ತಿಂಗಳು ದಾಂಪತ್ಯ ಅಥವಾ ಆರೋಗ್ಯದಲ್ಲಿ ಸಣ್ಣ ಏರಿಳಿತ ಕಂಡರೂ ನಂತರ ಅಭಿವೃದ್ಧಿಯಾಗುತ್ತದೆ.",
        remedy: "ಲಕ್ಷ್ಮೀ ಪೂಜೆ, ಗಣಪತಿ ಹೋಮ ಮತ್ತು ದಶಾ ಸಂಧಿ ಶಾಂತಿ."
      },
      "Sun-Moon": {
        title: "ರವಿ - ಚಂದ್ರ ದಶಾ ಸಂಧಿ",
        severity: "low",
        effect: "ಅಧಿಕಾರ ಮತ್ತು ತೇಜಸ್ಸಿನ ರವಿ ದಶೆಯಿಂದ ಮನಸ್ಸು ಮತ್ತು ಭಾವನೆಗಳ ಚಂದ್ರ ದಶೆಗೆ ಬದಲಾವಣೆ. ಮನಸ್ಸಿನಲ್ಲಿ ಭಾವನಾತ್ಮಕ ಏರಿಳಿತ, ಪ್ರವಾಸ ಅಥವಾ ಕುಟುಂಬದ ಕಡೆ ಹೆಚ್ಚು ಗಮನ ಹರಿಯುತ್ತದೆ.",
        remedy: "ಶಿವ-ಪಾರ್ವತಿ ಆರಾಧನೆ ಮತ್ತು ಸೋಮವಾರದ ಪೂಜೆ."
      },
      "Moon-Mars": {
        title: "ಚಂದ್ರ - ಕುಜ ದಶಾ ಸಂಧಿ",
        severity: "low",
        effect: "ಶಾಂತ ಚಂದ್ರ ದಶೆಯಿಂದ ಕ್ರಿಯಾಶೀಲ ಕುಜ ದಶೆಗೆ ಬದಲಾವಣೆ. ಆತುರ, ಕೋಪ ಅಥವಾ ರಕ್ತ/ಉಷ್ಣ ಸಂಬಂಧಿತ ಸಮಸ್ಯೆಗಳು ಕಾಣಿಸಬಹುದು; ಆದರೆ ಧೈರ್ಯ ಮತ್ತು ಹೊಸ ಕಾರ್ಯಾರಂಭಕ್ಕೆ ಉತ್ತಮ.",
        remedy: "ಸುಬ್ರಹ್ಮಣ್ಯ ಸ್ವಾಮಿ ಪ್ರಾರ್ಥನೆ ಮತ್ತು ತಾಳ್ಮೆ ಕಾಪಾಡಿಕೊಳ್ಳುವುದು."
      },
      "Jupiter-Saturn": {
        title: "ಗುರು - ಶನಿ ದಶಾ ಸಂಧಿ",
        severity: "medium",
        effect: "ಶುಭ ಗುರು ದಶೆಯಿಂದ ಕರ್ಮಫಲದಾತ ಶನಿ ದಶೆಗೆ ಪರಿವರ್ತನೆ. ಜವಾಬ್ದಾರಿಗಳು ಹೆಚ್ಚಾಗುತ್ತವೆ; ಕೆಲಸದಲ್ಲಿ ಕಠಿಣ ಪರಿಶ್ರಮ ಮತ್ತು ತಾಳ್ಮೆ ಅಗತ್ಯವಿರುತ್ತದೆ.",
        remedy: "ಶನಿ ಶಾಂತಿ, ಆಂಜನೇಯ ಸ್ವಾಮಿ ದರ್ಶನ ಮತ್ತು ದಾನಧರ್ಮ."
      }
    };

    const sandhis = [];
    const MS_6_MONTHS = 182.6 * 24 * 3600 * 1000;
    const now = Date.now();

    for (let i = 0; i < dashas.length - 1; i++) {
      const fromD = dashas[i];
      const toD = dashas[i + 1];
      const key = `${fromD.lord}-${toD.lord}`;
      const info = SANDHI_INFO[key];
      if (!info) continue;

      const transitionMs = fromD.end.getTime();
      const sandhiStart = new Date(transitionMs - MS_6_MONTHS);
      const sandhiEnd = new Date(transitionMs + MS_6_MONTHS);

      const isActive = now >= sandhiStart.getTime() && now <= sandhiEnd.getTime();
      const isUpcoming = !isActive && sandhiStart.getTime() > now && (sandhiStart.getTime() - now) < (3 * 365.25 * 24 * 3600 * 1000);

      sandhis.push({
        key,
        title: info.title,
        severity: info.severity,
        fromLord: fromD.lord,
        toLord: toD.lord,
        transitionDate: fromD.end,
        sandhiStart,
        sandhiEnd,
        isActive,
        isUpcoming,
        effect: info.effect,
        remedy: info.remedy
      });
    }

    return sandhis;
  }

  function analyzeLifeEvents(grahas, lagnaRashi, dashas, birthDate) {
    const events = [];
    const MS_PER_YEAR = 365.2425 * 24 * 3600 * 1000;
    const birthMs = birthDate.getTime();
    const gName = (k) => KANNADA_DATA.grahas[k].name;

    const RASHI_LORDS = [
      "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
      "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"
    ];

    // ಯಾವ ಗ್ರಹ ಯಾವ ಮನೆಯ ಅಧಿಪತಿ ಎಂದು ಗುರುತಿಸಿ
    const housesOwnedBy = {};
    for (let h = 1; h <= 12; h++) {
      const r = (lagnaRashi + h - 1) % 12;
      const lord = RASHI_LORDS[r];
      if (!housesOwnedBy[lord]) housesOwnedBy[lord] = [];
      housesOwnedBy[lord].push(h);
    }

    const isLordOf = (key, houseNums) => (housesOwnedBy[key] || []).some(h => houseNums.includes(h));

    // ವಯಸ್ಸಿನ ಪ್ರಕಾರ ಪ್ರಮುಖ ದಶಾ-ಅಂತರ್ದಶಾ ಘಟನೆಗಳು
    const seenCategories = new Set();

    for (const m of dashas) {
      for (const a of m.antardashas) {
        const startAge = Math.max(0, Math.round((a.start.getTime() - birthMs) / MS_PER_YEAR));
        const endAge = Math.round((a.end.getTime() - birthMs) / MS_PER_YEAR);
        if (startAge > 80 || endAge <= startAge) continue;

        const mKey = m.lord;
        const aKey = a.lord;
        const mH = grahas[mKey].house;
        const aH = grahas[aKey].house;
        const periodLabel = `${gName(mKey)} ದಶಾ - ${gName(aKey)} ಭುಕ್ತಿ`;
        const ageRange = `${startAge} ರಿಂದ ${endAge}ನೇ ವಯಸ್ಸು`;

        // 1. ವಿದ್ಯಾಭ್ಯಾಸ ಮತ್ತು ವೃತ್ತಿ ಆರಂಭ (16-27 ವರ್ಷ)
        if (startAge >= 16 && startAge <= 26 && !seenCategories.has("edu_career") &&
            (aKey === "Mercury" || aKey === "Jupiter" || isLordOf(aKey, [4, 5, 9, 10]) || [4, 5, 10].includes(aH))) {
          seenCategories.add("edu_career");
          events.push({
            type: "good",
            ageStart: startAge,
            ageRange,
            title: "ಉನ್ನತ ಶಿಕ್ಷಣ ಮತ್ತು ಉದ್ಯೋಗ ಪ್ರಾರಂಭ",
            period: periodLabel,
            desc: "ವಿದ್ಯಾಭ್ಯಾಸದಲ್ಲಿ ಪ್ರಗತಿ, ಪದವಿ/ಕೌಶಲ್ಯ ಗಳಿಕೆ ಹಾಗೂ ಮೊದಲ ಉದ್ಯೋಗ ಅಥವಾ ವೃತ್ತಿ ಜೀವನಕ್ಕೆ ಭದ್ರ ಬುನಾದಿ ಸಿಗುವ ಶುಭ ಕಾಲ."
          });
        }

        // 2. ವಿವಾಹ / ದಾಂಪತ್ಯ ಯೋಗ (22-35 ವರ್ಷ)
        if (startAge >= 22 && startAge <= 34 && !seenCategories.has("marriage") &&
            (aKey === "Venus" || aKey === "Jupiter" || isLordOf(aKey, [2, 7, 11]) || [2, 7].includes(aH))) {
          seenCategories.add("marriage");
          events.push({
            type: "good",
            ageStart: startAge,
            ageRange,
            title: "ವಿವಾಹ ಯೋಗ ಮತ್ತು ಕುಟುಂಬ ಶುಭಕಾರ್ಯ",
            period: periodLabel,
            desc: "ಸಂಗಾತಿ ಪ್ರಾಪ್ತಿ, ವಿವಾಹ ನೆರವೇರುವುದು ಅಥವಾ ದಾಂಪತ್ಯ ಜೀವನಕ್ಕೆ ಕಾಲಿಡುವ ಪ್ರಬಲ ಯೋಗ."
          });
        }

        // 3. ಸಂತಾನ ಮತ್ತು ಮನೆ/ಆಸ್ತಿ ಯೋಗ (26-42 ವರ್ಷ)
        if (startAge >= 26 && startAge <= 42 && !seenCategories.has("property_child") &&
            (aKey === "Jupiter" || aKey === "Mars" || aKey === "Venus" || isLordOf(aKey, [4, 5, 11]) || [4, 5, 11].includes(aH))) {
          seenCategories.add("property_child");
          events.push({
            type: "good",
            ageStart: startAge,
            ageRange,
            title: "ಆಸ್ತಿ / ಮನೆ ಖರೀದಿ ಹಾಗೂ ಸಂತಾನ ಸೌಭಾಗ್ಯ",
            period: periodLabel,
            desc: "ಭೂಮಿ, ಮನೆ ಅಥವಾ ವಾಹನ ಖರೀದಿ, ಸಂತಾನ ಭಾಗ್ಯ ಹಾಗೂ ಆರ್ಥಿಕವಾಗಿ ಸ್ಥಿರತೆ ಸಾಧಿಸುವ ಉತ್ತಮ ಅವಧಿ."
          });
        }

        // 4. ವೃತ್ತಿ ಉನ್ನತಿ / ಅಧಿಕಾರ / ಧನಲಾಭ (32-56 ವರ್ಷ)
        if (startAge >= 32 && startAge <= 55 && !seenCategories.has("peak_career") &&
            (aKey === "Sun" || aKey === "Jupiter" || isLordOf(aKey, [1, 9, 10, 11]) || [1, 9, 10, 11].includes(aH))) {
          seenCategories.add("peak_career");
          events.push({
            type: "good",
            ageStart: startAge,
            ageRange,
            title: "ವೃತ್ತಿಯಲ್ಲಿ ಉನ್ನತ ಪದವಿ ಮತ್ತು ಕೀರ್ತಿ",
            period: periodLabel,
            desc: "ಉದ್ಯೋಗದಲ್ಲಿ ಬಡ್ತಿ, ವ್ಯಾಪಾರ ವಿಸ್ತರಣೆ, ಸಮಾಜದಲ್ಲಿ ಗೌರವ ಮತ್ತು ಧನಸಂಚಯನಕ್ಕೆ ಶ್ರೇಷ್ಠ ಕಾಲ."
          });
        }

        // 5. ಆರೋಗ್ಯ / ಅಪಘಾತ / ಆರ್ಥಿಕ ಎಚ್ಚರಿಕೆ (6, 8, 12ನೇ ಮನೆ ಅಥವಾ ಕುಜ-ರಾಹು-ಶನಿ ದುಸ್ಥಾನ)
        const isDangerPeriod =
          ([6, 8, 12].includes(aH) && ["Mars", "Rahu", "Ketu", "Saturn"].includes(aKey)) ||
          (mKey === "Mars" && aKey === "Rahu") ||
          (mKey === "Rahu" && aKey === "Mars") ||
          (mKey === "Saturn" && [6, 8, 12].includes(aH));

        const dangerBucket = startAge < 30 ? "danger_young" : (startAge < 50 ? "danger_mid" : "danger_senior");
        if (startAge >= 18 && isDangerPeriod && !seenCategories.has(dangerBucket)) {
          seenCategories.add(dangerBucket);
          events.push({
            type: "caution",
            ageStart: startAge,
            ageRange,
            title: "ಆರೋಗ್ಯ, ವಾಹನ ಮತ್ತು ಹಣಕಾಸಿನ ಎಚ್ಚರಿಕೆ ಕಾಲ",
            period: periodLabel,
            desc: "ಈ ಅವಧಿಯಲ್ಲಿ ವಾಹನ ಚಾಲನೆ, ಶಸ್ತ್ರಚಿಕಿತ್ಸೆ/ರಕ್ತದೊತ್ತಡ ಅಥವಾ ಹಠಾತ್ ಅಪಘಾತಗಳ ಬಗ್ಗೆ ಎಚ್ಚರ ವಹಿಸಿ. ದೊಡ್ಡ ಸಾಲ ಅಥವಾ ಅಪಾಯಕಾರಿ ಹೂಡಿಕೆ ಬೇಡ; ಶಾಂತಿ/ದಾನ ಮಾಡುವುದು ಉತ್ತಮ."
          });
        }

        // 6. ಆಧ್ಯಾತ್ಮಿಕ ಪ್ರಗತಿ ಮತ್ತು ವಿಶ್ರಾಂತಿ (55+ ವರ್ಷ)
        if (startAge >= 55 && !seenCategories.has("spiritual") &&
            (aKey === "Jupiter" || aKey === "Ketu" || isLordOf(aKey, [9, 12]) || [9, 12].includes(aH))) {
          seenCategories.add("spiritual");
          events.push({
            type: "good",
            ageStart: startAge,
            ageRange,
            title: "ತೀರ್ಥಯಾತ್ರೆ, ಆಧ್ಯಾತ್ಮಿಕತೆ ಮತ್ತು ನೆಮ್ಮದಿ",
            period: periodLabel,
            desc: "ಪುಣ್ಯಕ್ಷೇತ್ರ ದರ್ಶನ, ಆಧ್ಯಾತ್ಮಿಕ ಚಿಂತನೆ, ಮೊಮ್ಮಕ್ಕಳ ಸುಖ ಹಾಗೂ ಕುಟುಂಬದಲ್ಲಿ ಮಾರ್ಗದರ್ಶಕ ಸ್ಥಾನ ಲಭಿಸುತ್ತದೆ."
          });
        }
      }
    }

    events.sort((a, b) => a.ageStart - b.ageStart);
    return events;
  }

  function analyzeGochar(moonRashi) {
    const now = new Date();
    const utHours = now.getUTCHours() + now.getUTCMinutes() / 60;
    const jdNow = toJulianDay(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate(), utHours);
    const ayanNow = getLahiriAyanamsa(jdNow);
    const tropNow = getTropicalLongitudes(jdNow);

    const saturnR = Math.floor(norm360(tropNow.Saturn - ayanNow) / 30);
    const jupiterR = Math.floor(norm360(tropNow.Jupiter - ayanNow) / 30);
    const rahuR = Math.floor(norm360(tropNow.Rahu - ayanNow) / 30);
    const ketuR = Math.floor(norm360(tropNow.Ketu - ayanNow) / 30);

    const rName = (r) => KANNADA_DATA.rashis[r].name;
    const fromMoon = (r) => ((r - moonRashi + 12) % 12) + 1;

    const satH = fromMoon(saturnR);
    const jupH = fromMoon(jupiterR);
    const rahuH = fromMoon(rahuR);
    const ketuH = fromMoon(ketuR);

    const alerts = [];

    // 1. ಶನಿ ಗೋಚಾರ (ಸಾಡೇಸಾತಿ / ಅಷ್ಟಮ / ಅರ್ಧಾಷ್ಟಮ / ಶುಭ)
    if ([12, 1, 2].includes(satH)) {
      const phase = satH === 12 ? "1ನೇ ಹಂತ (ಏಳರಾಟ ಆರಂಭ)" : satH === 1 ? "2ನೇ ಹಂತ (ಜನ್ಮ ಶನಿ)" : "3ನೇ ಹಂತ (ಅಂತ್ಯ ಶನಿ)";
      alerts.push({
        type: "caution",
        title: `ಸಾಡೇಸಾತಿ ಶನಿ ನಡೆಯುತ್ತಿದೆ — ${phase}`,
        meta: `ಪ್ರಸ್ತುತ ಶನಿ: ${rName(saturnR)} (ಜನ್ಮ ರಾಶಿಯಿಂದ ${satH}ನೇ ಮನೆ)`,
        desc: "ಪರಿಣಾಮ: ಕೆಲಸದಲ್ಲಿ ಹೆಚ್ಚಿನ ಶ್ರಮ, ಖರ್ಚು, ಮಾನಸಿಕ ಒತ್ತಡ ಅಥವಾ ಕುಟುಂಬ ಜವಾಬ್ದಾರಿಗಳು ಹೆಚ್ಚಾಗುತ್ತವೆ. ಶನಿ ದೇವರ/ಆಂಜನೇಯ ಆರಾಧನೆ ಮತ್ತು ತಾಳ್ಮೆ ಶ್ರೇಯಸ್ಕರ."
      });
    } else if (satH === 8) {
      alerts.push({
        type: "caution",
        title: "ಅಷ್ಟಮ ಶನಿ ನಡೆಯುತ್ತಿದೆ",
        meta: `ಪ್ರಸ್ತುತ ಶನಿ: ${rName(saturnR)} (ಜನ್ಮ ರಾಶಿಯಿಂದ 8ನೇ ಮನೆ)`,
        desc: "ಪರಿಣಾಮ: ಆರೋಗ್ಯ, ವಾಹನ ಚಾಲನೆ ಮತ್ತು ಹೊಸ ಹೂಡಿಕೆಗಳಲ್ಲಿ ಎಚ್ಚರಿಕೆ ಅಗತ್ಯ; ಅನಗತ್ಯ ವಾದ-ವಿವಾದಗಳಿಂದ ದೂರವಿರಿ."
      });
    } else if (satH === 4) {
      alerts.push({
        type: "caution",
        title: "ಅರ್ಧಾಷ್ಟಮ ಶನಿ (ಕಂಟಕ ಶನಿ) ನಡೆಯುತ್ತಿದೆ",
        meta: `ಪ್ರಸ್ತುತ ಶನಿ: ${rName(saturnR)} (ಜನ್ಮ ರಾಶಿಯಿಂದ 4ನೇ ಮನೆ)`,
        desc: "ಪರಿಣಾಮ: ಮನೆ/ತಾಯಿಯ ಆರೋಗ್ಯ, ವಾಹನ ಅಥವಾ ಸ್ಥಳ ಬದಲಾವಣೆ ಕುರಿತು ಸಣ್ಣ ಒತ್ತಡಗಳು ಇರಬಹುದು."
      });
    } else if ([3, 6, 11].includes(satH)) {
      alerts.push({
        type: "good",
        title: "ಶುಭ ಶನಿ ಗೋಚಾರ",
        meta: `ಪ್ರಸ್ತುತ ಶನಿ: ${rName(saturnR)} (ಜನ್ಮ ರಾಶಿಯಿಂದ ${satH}ನೇ ಮನೆ)`,
        desc: "ಪರಿಣಾಮ: ಶತ್ರು ಜಯ, ಧನಲಾಭ, ವೃತ್ತಿಯಲ್ಲಿ ಪ್ರಗತಿ ಮತ್ತು ಶ್ರಮಕ್ಕೆ ತಕ್ಕ ಉತ್ತಮ ಫಲ ಸಿಗುತ್ತದೆ."
      });
    } else {
      alerts.push({
        type: "neutral",
        title: "ಶನಿ ಗೋಚಾರ — ಸಾಧಾರಣ",
        meta: `ಪ್ರಸ್ತುತ ಶನಿ: ${rName(saturnR)} (ಜನ್ಮ ರಾಶಿಯಿಂದ ${satH}ನೇ ಮನೆ)`,
        desc: "ಸಾಡೇಸಾತಿ, ಅಷ್ಟಮ ಅಥವಾ ಅರ್ಧಾಷ್ಟಮ ಶನಿ ಇಲ್ಲ; ಸಾಮಾನ್ಯ ಫಲಗಳು."
      });
    }

    // 2. ಗುರುಬಲ (Jupiter in 2, 5, 7, 9, 11 from Moon)
    const hasGuruBala = [2, 5, 7, 9, 11].includes(jupH);
    alerts.push({
      type: hasGuruBala ? "good" : "caution",
      title: hasGuruBala ? "ಗುರುಬಲ ಇದೆ (ಶುಭ)" : "ಗುರುಬಲ ಕಡಿಮೆ / ಸಾಧಾರಣ",
      meta: `ಪ್ರಸ್ತುತ ಗುರು: ${rName(jupiterR)} (ಜನ್ಮ ರಾಶಿಯಿಂದ ${jupH}ನೇ ಮನೆ)`,
      desc: hasGuruBala
        ? "ಫಲ: ವಿವಾಹ, ಶುಭ ಕಾರ್ಯ, ಉದ್ಯೋಗ ಪ್ರಗತಿ, ಸಂತಾನ ಮತ್ತು ಹಣಕಾಸಿನ ವಿಷಯಗಳಿಗೆ ಗುರುವಿನ ಪೂರ್ಣ ಅನುಗ್ರಹವಿದೆ."
        : "ಪರಿಣಾಮ: ಶುಭ ಕಾರ್ಯಗಳಿಗೆ ಸ್ವಲ್ಪ ಹೆಚ್ಚಿನ ಪ್ರಯತ್ನ ಬೇಕು. ಗುರುವಾರ ದತ್ತಾತ್ರೇಯ/ರಾಘವೇಂದ್ರ ಸ್ವಾಮಿ ಪ್ರಾರ್ಥನೆ ಶುಭ."
    });

    // 3. ರಾಹು - ಕೇತು ಗೋಚಾರ
    alerts.push({
      type: [3, 6, 11].includes(rahuH) ? "good" : "neutral",
      title: "ಪ್ರಸ್ತುತ ರಾಹು-ಕೇತು ಗೋಚಾರ",
      meta: `ರಾಹು: ${rName(rahuR)} (${rahuH}ನೇ ಮನೆ) • ಕೇತು: ${rName(ketuR)} (${ketuH}ನೇ ಮನೆ)`,
      desc: [3, 6, 11].includes(rahuH)
        ? "ರಾಹು 3/6/11ರಲ್ಲಿ ಇರುವುದರಿಂದ ಧೈರ್ಯ, ಹೊಸ ಅವಕಾಶ ಮತ್ತು ಅನಿರೀಕ್ಷಿತ ಲಾಭ ಸಾಧ್ಯ."
        : "ಹೊಸ ನಿರ್ಧಾರಗಳಲ್ಲಿ ತಾಳ್ಮೆ ಮತ್ತು ಸ್ಪಷ್ಟತೆ ಕಾಪಾಡಿಕೊಳ್ಳುವುದು ಉತ್ತಮ."
    });

    return {
      dateLabel: `${String(now.getDate()).padStart(2, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-${now.getFullYear()}`,
      alerts
    };
  }

  function analyzeProblemsAndRemedies(grahas, lagnaRashi, dashas) {
    const gName = (k) => KANNADA_DATA.grahas[k].name;
    const rName = (r) => KANNADA_DATA.rashis[r].name;
    const RASHI_LORDS = [
      "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
      "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"
    ];

    // ಪ್ರತಿ ಗ್ರಹಕ್ಕೆ 3 ಹಂತದ ಪರಿಹಾರ: (1) ಶಾಂತಿ/ಹೋಮ, (2) ಸರಳ ಪೂಜೆ/ಜಪ, (3) ತಂತ್ರ/ಉಪಾಯ
    const PLANET_REMEDIES = {
      Sun: {
        homa: "ಸೂರ್ಯ ಶಾಂತಿ ಹೋಮ, ಆದಿತ್ಯ ಹೃದಯ ಹೋಮ ಅಥವಾ 7,000 ಸೂರ್ಯ ಗಾಯತ್ರಿ ಜಪ (ಅಧಿಕ ದೋಷ/ಅಸ್ತಂಗತದಲ್ಲಿ).",
        simple: "ಭಾನುವಾರ ಶ್ರೀರಾಮ/ಸೂರ್ಯ ದೇವರ ಪೂಜೆ, 'ಓಂ ಸೂರ್ಯಾಯ ನಮಃ' 108 ಜಪ, ಗೋಧಿ-ಬೆಲ್ಲ ದಾನ.",
        tantra: "ತಾಮ್ರದ ಪಾತ್ರೆಯಲ್ಲಿ ನೀರು-ಕೆಂಪು ಹೂವು ಹಾಕಿ ಉದಯ ಸೂರ್ಯನಿಗೆ ಅರ್ಘ್ಯ; ಭಾನುವಾರ ಉಪ್ಪು ರಹಿತ ಭೋಜನ ಹಾಗೂ ತಾಮ್ರದ ನಾಣ್ಯ ಹರಿಯುವ ನೀರಿಗೆ ಬಿಡುವುದು."
      },
      Moon: {
        homa: "ಚಂದ್ರ ಶಾಂತಿ ಹೋಮ, ರುದ್ರಾಭಿಷೇಕ ಅಥವಾ 11,000 ಚಂದ್ರ ಮಂತ್ರ ಜಪ (ಮಾನಸಿಕ ಒತ್ತಡ/ಪುನರ್ಫೂ ದೋಷದಲ್ಲಿ).",
        simple: "ಸೋಮವಾರ ಶಿವ/ಲಲಿತಾ ಪೂಜೆ, 'ಓಂ ನಮಃ ಶಿವಾಯ' 108 ಜಪ, ಹಾಲು-ಅಕ್ಕಿ ದಾನ.",
        tantra: "ಶಿವಲಿಂಗಕ್ಕೆ ಹಸಿ ಹಾಲು ಮತ್ತು ಜೇನು ಅಭಿಷೇಕ; ಸೋಮವಾರ ಬೆಳ್ಳಿ ಉಂಗುರ ಧಾರಣೆ ಅಥವಾ ತಾಯಿಯ ಕೈಯಿಂದ ಅಕ್ಕಿ/ಬೆಳ್ಳಿ ಆಶೀರ್ವಾದ ಪಡೆಯುವುದು."
      },
      Mars: {
        homa: "ಕುಜ ಶಾಂತಿ ಹೋಮ, ಸುಬ್ರಹ್ಮಣ್ಯ ಸಹಸ್ರನಾಮ ಹೋಮ ಅಥವಾ 10,000 ಅಂಗಾರಕ ಜಪ (ಕುಜ/ಅಂಗಾರಕ ದೋಷದಲ್ಲಿ).",
        simple: "ಮಂಗಳವಾರ ಸುಬ್ರಹ್ಮಣ್ಯ/ಹನುಮಾನ್ ಪೂಜೆ, 'ಓಂ ಅಂಗಾರಕಾಯ ನಮಃ' 108 ಜಪ, ತೊಗರಿ ಬೇಳೆ-ಬೆಲ್ಲ ದಾನ.",
        tantra: "ಮಂಗಳವಾರ ಕೆಂಪು ವಸ್ತ್ರದಲ್ಲಿ ತೊಗರಿ ಬೇಳೆ ಮತ್ತು ಬೆಲ್ಲ ಕಟ್ಟಿ ಹರಿಯುವ ನೀರಿಗೆ ಬಿಡುವುದು ಅಥವಾ ಹನುಮಾನ್ ದೇವಸ್ಥಾನದಲ್ಲಿ ಮಲ್ಲಿಗೆ ಎಣ್ಣೆ-ಸಿಂಧೂರ ಅರ್ಪಣೆ."
      },
      Mercury: {
        homa: "ಬುಧ ಶಾಂತಿ ಹೋಮ, ವಿಷ್ಣು ಸಹಸ್ರನಾಮ ಹೋಮ ಅಥವಾ 9,000 ಬುಧ ಜಪ (ವಿದ್ಯಾ/ವ್ಯಾಪಾರ ಅಡೆತಡೆಯಲ್ಲಿ).",
        simple: "ಬುಧವಾರ ಮಹಾವಿಷ್ಣು/ಗಣಪತಿ ಪೂಜೆ, 'ಓಂ ಬುಧಾಯ ನಮಃ' 108 ಜಪ, ಹೆಸರು ಕಾಳು-ಪುಸ್ತಕ ದಾನ.",
        tantra: "ಬುಧವಾರ ಹಸುವಿಗೆ ಹಸಿರು ಹುಲ್ಲು/ಪಾಲಕ್ ತಿನ್ನಿಸುವುದು; ತಾಮ್ರದ ರಂಧ್ರವಿರುವ ನಾಣ್ಯ ಹರಿಯುವ ನೀರಿಗೆ ಬಿಡುವುದು."
      },
      Jupiter: {
        homa: "ಗುರು ಶಾಂತಿ ಹೋಮ, ದತ್ತಾತ್ರೇಯ/ನವಗ್ರಹ ಹೋಮ ಅಥವಾ 19,000 ಗುರು ಜಪ (ಗುರು ಚಂಡಾಲ/ಪುತ್ರ ದೋಷದಲ್ಲಿ).",
        simple: "ಗುರುವಾರ ದತ್ತಾತ್ರೇಯ/ರಾಘವೇಂದ್ರ ಸ್ವಾಮಿ ಪೂಜೆ, 'ಓಂ ಬೃಹಸ್ಪತಯೇ ನಮಃ' 108 ಜಪ, ಕಡಲೆ ಬೇಳೆ-ಹಳದಿ ವಸ್ತ್ರ ದಾನ.",
        tantra: "ಗುರುವಾರ ಹಣೆಗೆ ಅರಿಶಿನ/ಕೇಸರಿ ತಿಲಕ ಹಚ್ಚುವುದು; ಅಶ್ವತ್ಥ ಮರಕ್ಕೆ ನೀರು ಹಾಕಿ 7 ಪ್ರದಕ್ಷಿಣೆ ಹಾಗೂ ಬಡ ವಿದ್ಯಾರ್ಥಿಗೆ ಪೆನ್ನು/ಪುಸ್ತಕ ನೀಡುವುದು."
      },
      Venus: {
        homa: "ಶುಕ್ರ ಶಾಂತಿ ಹೋಮ, ಶ್ರೀ ಸೂಕ್ತ ಹೋಮ ಅಥವಾ 16,000 ಶುಕ್ರ ಜಪ (ದಾಂಪತ್ಯ/ಐಶ್ವರ್ಯ ಕೊರತೆಯಲ್ಲಿ).",
        simple: "ಶುಕ್ರವಾರ ಮಹಾಲಕ್ಷ್ಮೀ ಪೂಜೆ, 'ಓಂ ಶುಕ್ರಾಯ ನಮಃ' 108 ಜಪ, ಅಕ್ಕಿ-ಸಕ್ಕರೆ-ಮೊಸರು ದಾನ.",
        tantra: "ಶುಕ್ರವಾರ ಬಿಳಿ ಗೋವಿಗೆ ಅಕ್ಕಿ ಹಿಟ್ಟು/ಹುಲ್ಲು ತಿನ್ನಿಸುವುದು; ಮನೆಯಲ್ಲಿ ಕರ್ಪೂರ-ಏಲಕ್ಕಿ ಹಚ್ಚಿ ಶುಚಿತ್ವ ಕಾಪಾಡುವುದು."
      },
      Saturn: {
        homa: "ಶನಿ ಶಾಂತಿ ಹೋಮ, ತಿಲ ಹೋಮ, ಮೃತ್ಯುಂಜಯ ಹೋಮ ಅಥವಾ 23,000 ಶನಿ ಜಪ (ಸಾಡೇಸಾತಿ/ಅಷ್ಟಮ ಶನಿಯಲ್ಲಿ).",
        simple: "ಶನಿವಾರ ಶನೇಶ್ವರ/ಆಂಜನೇಯ ಪೂಜೆ, 'ಓಂ ಶನೈಶ್ಚರಾಯ ನಮಃ' 108 ಜಪ, ಕಪ್ಪು ಎಳ್ಳು-ಅನ್ನದಾನ.",
        tantra: "ಶನಿವಾರ ಸಂಜೆ ಅಶ್ವತ್ಥ ಮರದ ಕೆಳಗೆ ಕಪ್ಪು ಎಳ್ಳೆಣ್ಣೆ ದೀಪ ಹಚ್ಚುವುದು; ಶನಿವಾರ ಕಬ್ಬಿಣದ ಬಟ್ಟಲಿನಲ್ಲಿ ಎಣ್ಣೆ ಹಾಕಿ ಮುಖ ನೋಡಿ ದಾನ (ಛಾಯಾ ದಾನ)."
      },
      Rahu: {
        homa: "ರಾಹು ಶಾಂತಿ ಹೋಮ, ದುರ್ಗಾ ಚಂಡಿ ಹೋಮ ಅಥವಾ 18,000 ರಾಹು ಜಪ (ರಾಹು ದಶಾ/ನಾಗ ದೋಷದಲ್ಲಿ).",
        simple: "ಶನಿವಾರ/ಮಂಗಳವಾರ ದುರ್ಗಾ ದೇವಿ ಪೂಜೆ, 'ಓಂ ರಾಹವೇ ನಮಃ' 108 ಜಪ, ಉದ್ದಿನ ಬೇಳೆ ದಾನ.",
        tantra: "ಶನಿವಾರ ಸಿಪ್ಪೆ ಇರುವ ತೆಂಗಿನಕಾಯಿಯನ್ನು ತಲೆಯ ಸುತ್ತ 7 ಬಾರಿ ತಿರುಗಿಸಿ ಹರಿಯುವ ನೀರಿಗೆ ಬಿಡುವುದು; ಪಕ್ಷಿಗಳಿಗೆ/ಮೀನುಗಳಿಗೆ ಕಾಳು ಹಾಕುವುದು."
      },
      Ketu: {
        homa: "ಕೇತು ಶಾಂತಿ ಹೋಮ, ಗಣಪತಿ ಹೋಮ ಅಥವಾ 17,000 ಕೇತು ಜಪ (ಕೇತು ದಶಾ/ಅಡೆತಡೆಯಲ್ಲಿ).",
        simple: "ಮಂಗಳವಾರ ಗಣಪತಿ ಪೂಜೆ, 'ಓಂ ಕೇತವೇ ನಮಃ' 108 ಜಪ, ಎರಡು ಬಣ್ಣದ ಕಂಬಳಿ ದಾನ.",
        tantra: "ಬೀದಿ ನಾಯಿಗಳಿಗೆ (ವಿಶೇಷವಾಗಿ ಕಪ್ಪು-ಬಿಳಿ ನಾಯಿಗೆ) ಪ್ರತಿದಿನ ರೊಟ್ಟಿ/ಆಹಾರ ಹಾಕುವುದು; ಗಣಪತಿಗೆ ಗರಿಕೆ ಅರ್ಪಿಸುವುದು."
      }
    };

    const issues = [];

    // 1. ಪ್ರಸ್ತುತ ನಡೆಯುತ್ತಿರುವ ದಶಾ-ಭುಕ್ತಿ ತೊಂದರೆ ಮತ್ತು ತಕ್ಷಣದ ಪರಿಹಾರ
    const nowMs = Date.now();
    let curM = dashas.find(m => nowMs >= m.start.getTime() && nowMs <= m.end.getTime()) || dashas[0];
    let curA = (curM && curM.antardashas.find(a => nowMs >= a.start.getTime() && nowMs <= a.end.getTime())) || (curM && curM.antardashas[0]);

    if (curM && curA) {
      const mG = grahas[curM.lord];
      const aG = grahas[curA.lord];
      const isChallenging = [6, 8, 12].includes(aG.house) || aG.dignity === "ನೀಚ" || aG.isCombust || ["Saturn", "Rahu", "Ketu", "Mars"].includes(curA.lord);
      const rem = PLANET_REMEDIES[curA.lord];

      let currentProblemText = "";
      if ([6, 8, 12].includes(aG.house) || aG.dignity === "ನೀಚ" || aG.isCombust) {
        currentProblemText = `ಪ್ರಸ್ತುತ ಭುಕ್ತಿ ಅಧಿಪತಿ ${gName(curA.lord)} (${aG.house}ನೇ ಮನೆ${aG.dignity === "ನೀಚ" ? ", ನೀಚ" : ""}${aG.isCombust ? ", ಅಸ್ತಂಗತ" : ""}) ದುರ್ಬಲವಾಗಿರುವುದರಿಂದ ಕೆಲಸಗಳಲ್ಲಿ ವಿಳಂಬ, ಅನಗತ್ಯ ಖರ್ಚು, ಮಾನಸಿಕ ಒತ್ತಡ ಅಥವಾ ಆರೋಗ್ಯ/ಹಣಕಾಸಿನ ಏರಿಳಿತ ಕಾಡಬಹುದು.`;
      } else if (["Saturn", "Rahu", "Ketu", "Mars"].includes(curA.lord)) {
        currentProblemText = `ಪ್ರಸ್ತುತ ${gName(curM.lord)} ದಶೆಯಲ್ಲಿ ${gName(curA.lord)} ಭುಕ್ತಿ (${aG.house}ನೇ ಮನೆ) ನಡೆಯುತ್ತಿದೆ. ಕಠಿಣ ಪರಿಶ್ರಮ, ಆತುರದ ನಿರ್ಧಾರ ಅಥವಾ ಮಾನಸಿಕ ಗೊಂದಲಗಳು ಬರದಂತೆ ತಾಳ್ಮೆ ವಹಿಸುವುದು ಅಗತ್ಯ.`;
      } else {
        currentProblemText = `ಪ್ರಸ್ತುತ ${gName(curM.lord)} ದಶೆಯಲ್ಲಿ ${gName(curA.lord)} ಭುಕ್ತಿ (${aG.house}ನೇ ಮನೆ) ನಡೆಯುತ್ತಿದೆ. ಇದು ಸಾಮಾನ್ಯವಾಗಿ ಅನುಕೂಲಕರವಾಗಿದ್ದು, ಶುಭ ಫಲಗಳನ್ನು ಇನ್ನಷ್ಟು ಹೆಚ್ಚಿಸಲು ಕೆಳಗಿನ ಸರಳ ಆರಾಧನೆ ಉತ್ತಮ.`;
      }

      issues.push({
        category: "current_dasha",
        severity: isChallenging ? "high" : "good",
        badge: "ಈಗ ನಡೆಯುತ್ತಿರುವ ದಶಾ-ಭುಕ್ತಿ",
        title: `${gName(curM.lord)} ಮಹಾದಶಾ — ${gName(curA.lord)} ಅಂತರ್ದಶಾ`,
        problem: currentProblemText,
        remedy: rem,
        targetPlanet: gName(curA.lord)
      });
    }

    // 2. ದುರ್ಬಲ ಭಾವಗಳ ಪತ್ತೆ (1, 2, 4, 5, 7, 9, 10, 11ನೇ ಮನೆಗಳು)
    const HOUSE_MEANINGS = [
      { h: 1, label: "1ನೇ ಮನೆ (ಲಗ್ನ/ಆರೋಗ್ಯ)", area: "ಆರೋಗ್ಯ, ಆತ್ಮವಿಶ್ವಾಸ ಮತ್ತು ವ್ಯಕ್ತಿತ್ವ", issue: "ಆರೋಗ್ಯದಲ್ಲಿ ಪದೇ ಪದೇ ಏರಿಳಿತ, ಆಯಾಸ ಅಥವಾ ಆತ್ಮವಿಶ್ವಾಸದ ಕೊರತೆ ಕಾಣಿಸಬಹುದು." },
      { h: 2, label: "2ನೇ ಮನೆ (ಧನ/ಕುಟುಂಬ)", area: "ಹಣಕಾಸು, ಉಳಿತಾಯ ಮತ್ತು ಕುಟುಂಬ ಶಾಂತಿ", issue: "ಹಣ ಉಳಿತಾಯವಾಗದಿರುವುದು, ಸಾಲದ ಒತ್ತಡ ಅಥವಾ ಕುಟುಂಬದಲ್ಲಿ ಮಾತಿನಿಂದ ಕಲಹ ಉಂಟಾಗಬಹುದು." },
      { h: 4, label: "4ನೇ ಮನೆ (ಸುಖ/ಮನೆ/ತಾಯಿ)", area: "ಮನೆ/ಆಸ್ತಿ, ವಾಹನ, ತಾಯಿಯ ಆರೋಗ್ಯ ಮತ್ತು ಮನಃಶಾಂತಿ", issue: "ಮನೆ/ಆಸ್ತಿ ವಿಚಾರದಲ್ಲಿ ತಡೆ, ಮನಃಶಾಂತಿ ಕೊರತೆ ಅಥವಾ ತಾಯಿಯ ಆರೋಗ್ಯದ ಬಗ್ಗೆ ಚಿಂತೆ ಇರಬಹುದು." },
      { h: 5, label: "5ನೇ ಮನೆ (ವಿದ್ಯಾ/ಸಂತಾನ)", area: "ವಿದ್ಯಾಭ್ಯಾಸ, ಬುದ್ಧಿ ಮತ್ತು ಸಂತಾನ", issue: "ಶಿಕ್ಷಣದಲ್ಲಿ ಏಕಾಗ್ರತೆ ಕೊರತೆ, ನಿರ್ಧಾರ ಗೊಂದಲ ಅಥವಾ ಸಂತಾನ ಸಂಬಂಧಿತ ಚಿಂತೆ ಕಾಣಿಸಬಹುದು." },
      { h: 7, label: "7ನೇ ಮನೆ (ಕಳತ್ರ/ವಿವಾಹ)", area: "ವಿವಾಹ, ದಾಂಪತ್ಯ ಮತ್ತು ಪಾಲುದಾರಿಕೆ", issue: "ವಿವಾಹ ವಿಳಂಬ, ದಾಂಪತ್ಯದಲ್ಲಿ ಭಿನ್ನಾಭಿಪ್ರಾಯ ಅಥವಾ ವ್ಯಾಪಾರ ಪಾಲುದಾರಿಕೆಯಲ್ಲಿ ತೊಂದರೆ ಬರಬಹುದು." },
      { h: 9, label: "9ನೇ ಮನೆ (ಭಾಗ್ಯ/ಪಿತೃ)", area: "ಅದೃಷ್ಟ, ತಂದೆ ಮತ್ತು ಧಾರ್ಮಿಕ ಪ್ರಗತಿ", issue: "ಪ್ರಯತ್ನಕ್ಕೆ ತಕ್ಕ ಅದೃಷ್ಟ ಸಿಗದಿರುವುದು, ಕೆಲಸಗಳು ಕೊನೆಯ ಕ್ಷಣದಲ್ಲಿ ನಿಲ್ಲುವುದು ಅಥವಾ ಹಿರಿಯರೊಂದಿಗೆ ಭಿನ್ನಾಭಿಪ್ರಾಯ." },
      { h: 10, label: "10ನೇ ಮನೆ (ಕರ್ಮ/ಉದ್ಯೋಗ)", area: "ಉದ್ಯೋಗ, ವ್ಯಾಪಾರ ಮತ್ತು ಸ್ಥಾನಮಾನ", issue: "ಉದ್ಯೋಗದಲ್ಲಿ ಅಸ್ಥಿರತೆ, ಬಡ್ತಿ ತಡೆ, ಮೇಲಧಿಕಾರಿಗಳೊಂದಿಗೆ ಒತ್ತಡ ಅಥವಾ ವ್ಯಾಪಾರ ನಷ್ಟ ಕಾಡಬಹುದು." },
      { h: 11, label: "11ನೇ ಮನೆ (ಲಾಭ/ಆದಾಯ)", area: "ಆದಾಯ, ಲಾಭ ಮತ್ತು ಆಶೋತ್ತರಗಳು", issue: "ನಿರೀಕ್ಷಿತ ಆದಾಯ/ಲಾಭದಲ್ಲಿ ಕೊರತೆ ಅಥವಾ ಸ್ನೇಹಿತರಿಂದ ನಿರಾಸೆ ಉಂಟಾಗಬಹುದು." }
    ];

    for (const hm of HOUSE_MEANINGS) {
      const rIdx = (lagnaRashi + hm.h - 1) % 12;
      const lordKey = RASHI_LORDS[rIdx];
      const lordG = grahas[lordKey];
      const weakReasons = [];

      if (lordG.dignity === "ನೀಚ") weakReasons.push("ನೀಚ ರಾಶಿಯಲ್ಲಿದೆ");
      if (lordG.friendship === "ಶತ್ರು ಕ್ಷೇತ್ರ") weakReasons.push("ಶತ್ರು ಕ್ಷೇತ್ರದಲ್ಲಿದೆ");
      if (lordG.isCombust) weakReasons.push("ಅಸ್ತಂಗತವಾಗಿದೆ");
      if ([6, 8, 12].includes(lordG.house)) weakReasons.push(`${lordG.house}ನೇ ದುಸ್ಥಾನದಲ್ಲಿದೆ`);

      if (weakReasons.length > 0) {
        issues.push({
          category: "weak_house",
          severity: weakReasons.length >= 2 ? "high" : "medium",
          badge: "ದುರ್ಬಲ ಭಾವ ಪತ್ತೆ",
          title: `${hm.label} — ಅಧಿಪತಿ ${gName(lordKey)} (${weakReasons.join(", ")})`,
          problem: `${hm.area}: ${hm.issue}`,
          remedy: PLANET_REMEDIES[lordKey],
          targetPlanet: gName(lordKey)
        });
      }
    }

    // 3. ಅಸ್ತಂಗತ (Combust) ಗ್ರಹಗಳ ಪತ್ತೆ
    const combustMeaning = {
      Moon: "ಮನಃಶಾಂತಿ ಮತ್ತು ಭಾವನಾತ್ಮಕ ಸಮತೋಲನ ಕಡಿಮೆಯಾಗಬಹುದು.",
      Mars: "ಧೈರ್ಯ, ಉತ್ಸಾಹ ಮತ್ತು ಆಸ್ತಿ/ಸಹೋದರ ಸಂಬಂಧಿತ ಶಕ್ತಿ ಕಡಿಮೆಯಾಗಬಹುದು.",
      Mercury: "ಬುದ್ಧಿವಂತಿಕೆ, ಮಾತು, ಲೆಕ್ಕಪತ್ರ ಮತ್ತು ವ್ಯಾಪಾರ ನಿರ್ಧಾರಗಳಲ್ಲಿ ಗೊಂದಲ ಬರಬಹುದು.",
      Jupiter: "ಗುರುಬಲ, ಆರ್ಥಿಕ ಜ್ಞಾನ, ಭಾಗ್ಯ ಮತ್ತು ಸಂತಾನ ಕಾರಕತ್ವ ದುರ್ಬಲವಾಗಬಹುದು.",
      Venus: "ದಾಂಪತ್ಯ ಸುಖ, ಐಶ್ವರ್ಯ, ವಾಹನ ಮತ್ತು ಆರ್ಥಿಕ ಆಕರ್ಷಣೆ ಕಡಿಮೆಯಾಗಬಹುದು.",
      Saturn: "ಉದ್ಯೋಗ ಸ್ಥಿರತೆ ಮತ್ತು ಕಠಿಣ ಪರಿಶ್ರಮದ ಫಲ ಸಿಗುವುದು ತಡವಾಗಬಹುದು."
    };

    const combustPlanets = ["Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"].filter(k => grahas[k].isCombust);
    for (const cKey of combustPlanets) {
      issues.push({
        category: "combust",
        severity: "medium",
        badge: "ಅಸ್ತಂಗತ (Combust) ಗ್ರಹ",
        title: `${gName(cKey)} ಗ್ರಹವು ರವಿಯಿಂದ ಅಸ್ತಂಗತವಾಗಿದೆ`,
        problem: `${gName(cKey)} ರವಿಗೆ ಅತ್ಯಂತ ಹತ್ತಿರವಿರುವುದರಿಂದ ತನ್ನ ಸಹಜ ಶಕ್ತಿಯನ್ನು ಕಳೆದುಕೊಂಡಿದೆ: ${combustMeaning[cKey]}`,
        remedy: PLANET_REMEDIES[cKey],
        targetPlanet: gName(cKey)
      });
    }

    // 4. ಬಾಧಕ ಸ್ಥಾನ / ಬಾಧಕಾಧಿಪತಿ ಪತ್ತೆ (ಚರ=11, ಸ್ಥಿರ=9, ದ್ವಿಸ್ವಭಾವ=7)
    const mod3 = lagnaRashi % 3; // 0=ಚರ, 1=ಸ್ಥಿರ, 2=ದ್ವಿಸ್ವಭಾವ
    const badhakaHouse = mod3 === 0 ? 11 : (mod3 === 1 ? 9 : 7);
    const lagnaTypeLabel = mod3 === 0 ? "ಚರ ಲಗ್ನ" : (mod3 === 1 ? "ಸ್ಥಿರ ಲಗ್ನ" : "ದ್ವಿಸ್ವಭಾವ ಲಗ್ನ");
    const badhakaRashi = (lagnaRashi + badhakaHouse - 1) % 12;
    const badhakaLordKey = RASHI_LORDS[badhakaRashi];
    const badhakaG = grahas[badhakaLordKey];

    issues.push({
      category: "badhaka",
      severity: "medium",
      badge: "ಬಾಧಕಾಧಿಪತಿ (ಅಡೆತಡೆ)",
      title: `${rName(lagnaRashi)} (${lagnaTypeLabel}) — ಬಾಧಕ ಗ್ರಹ: ${gName(badhakaLordKey)} (${badhakaHouse}ನೇ ಅಧಿಪತಿ)`,
      problem: `ಬಾಧಕಾಧಿಪತಿ ${gName(badhakaLordKey)} ${badhakaG.house}ನೇ ಮನೆಯಲ್ಲಿ ಸ್ಥಿತವಾಗಿದೆ. ಜೀವನದಲ್ಲಿ ಪದೇ ಪದೇ ಅನಿರೀಕ್ಷಿತ ಅಡೆತಡೆಗಳು, ಕೆಲಸಗಳು ಅರ್ಧಕ್ಕೆ ನಿಲ್ಲುವುದು ಅಥವಾ ಗುಪ್ತ ವಿರೋಧಗಳು ಎದುರಾದಾಗ ಈ ಬಾಧಕ ಗ್ರಹದ ಶಾಂತಿ ಮಾಡಿಸುವುದು ಉಪಯುಕ್ತ.`,
      remedy: PLANET_REMEDIES[badhakaLordKey],
      targetPlanet: gName(badhakaLordKey)
    });

    return issues;
  }

  return { calculateJataka };
})();
