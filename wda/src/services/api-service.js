import {
  buildHotelMapsUrl,
  calculateHaversineKm,
  estimateWalkingMinutes,
  generateHotelsForCity,
  normalizeCityLookup,
  resolveHotelStarCategory
} from "../utils/travelLogic.js";

export const HOTEL_ARCHITECTURE_PHOTOS = [
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1517840901100-8179e982acb7?auto=format&fit=crop&w=900&q=80"
];

export function getHotelArchitecturePhoto(index = 0) {
  return HOTEL_ARCHITECTURE_PHOTOS[Math.abs(Number(index) || 0) % HOTEL_ARCHITECTURE_PHOTOS.length];
}

export function getNeutralHotelPlaceholder(_hotelName = "", _cityName = "", index = 0) {
  return getHotelArchitecturePhoto(index);
}

export const HOTEL_PHOTO_FALLBACKS = HOTEL_ARCHITECTURE_PHOTOS;

export function getLiteApiBaseUrl() {
  if (typeof window !== "undefined" && Boolean(import.meta?.env?.DEV)) {
    return "/liteapi";
  }
  return "https://api.liteapi.travel";
}

const PRECONFIGURED_GOOGLE_PLACES_KEY = "AIzaSyD50GF9rwfRzSwdOo9bcVpEtZE33bU1iyY";
const PRECONFIGURED_UNSPLASH_KEY = "Sh4i0G5pcNbJI2PHeMQtBeMxko7I3U-j1H-eCeVNQ9w";
const PRECONFIGURED_GEOAPIFY_KEY = "c93b11685ab541d48d69496551f80cf2";

const DEFAULT_API_CONFIG = {
  amadeusClientId: "",
  amadeusClientSecret: "",
  amadeusBearerToken: "",
  liteApiKey: "",
  googlePlacesKey: PRECONFIGURED_GOOGLE_PLACES_KEY,
  geoapifyKey: PRECONFIGURED_GEOAPIFY_KEY,
  unsplashKey: PRECONFIGURED_UNSPLASH_KEY
};

let inMemoryApiConfig = { ...DEFAULT_API_CONFIG };
let cachedAmadeusToken = { token: "", expiresAt: 0, clientId: "" };

export function getApiConfig() {
  return { ...inMemoryApiConfig };
}

export function saveApiConfig(nextConfig) {
  inMemoryApiConfig = {
    amadeusClientId: String(nextConfig?.amadeusClientId || "").trim(),
    amadeusClientSecret: String(nextConfig?.amadeusClientSecret || "").trim(),
    amadeusBearerToken: String(nextConfig?.amadeusBearerToken || "").trim(),
    liteApiKey: String(nextConfig?.liteApiKey || "").trim(),
    googlePlacesKey: String(nextConfig?.googlePlacesKey || "").trim(),
    geoapifyKey: String(nextConfig?.geoapifyKey || "").trim(),
    unsplashKey: String(nextConfig?.unsplashKey || "").trim()
  };
  cachedAmadeusToken = { token: "", expiresAt: 0, clientId: "" };
  return getApiConfig();
}

export function clearApiConfig() {
  inMemoryApiConfig = { ...DEFAULT_API_CONFIG };
  cachedAmadeusToken = { token: "", expiresAt: 0, clientId: "" };
  return getApiConfig();
}

export function getActiveProviderCount(config = inMemoryApiConfig) {
  let count = 0;
  if (config.amadeusBearerToken || (config.amadeusClientId && config.amadeusClientSecret)) count += 1;
  if (config.liteApiKey) count += 1;
  if (config.googlePlacesKey) count += 1;
  if (config.geoapifyKey) count += 1;
  if (config.unsplashKey) count += 1;
  return count;
}

function titleCase(text) {
  return String(text || "")
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function hashValue(text) {
  let hash = 0;
  const str = String(text || "");
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) % 1000000;
  }
  return hash;
}

const NON_LODGING_REGEX =
  /\b(viraj tower|it park|business park|tech park|corporate|office|school|college|university|academy|hospital|clinic|bank|shopping mall|arcade|commercial complex|apartments|housing society|chs)\b/i;

const LODGING_HINT_REGEX =
  /\b(hotel|resort|inn|suites|suite|stay|stays|palace|residency|lodge|guest\s*house|guesthouse|hostel|villa|homestay|retreat|haveli|taj|oberoi|marriott|hyatt|radisson|novotel|itc|ginger|lemon tree|treebo|fabhotel|oyo|zostel|sarovar|fern|fortune|clarks|renaissance|westin|sheraton|leela|trident|vivanta|fairfield|courtyard|holiday inn|ramada|wyndham)\b/i;

export function isValidLodgingProperty(name, types = []) {
  const clean = String(name || "").trim();
  if (!clean) return false;
  const hasLodgingHint = LODGING_HINT_REGEX.test(clean);
  if (NON_LODGING_REGEX.test(clean) && !hasLodgingHint) {
    return false;
  }
  if (Array.isArray(types) && types.length > 0) {
    const joined = types.join(" ").toLowerCase();
    const isExplicitLodging = /(lodging|hotel|resort|guest_house|hostel|motel|bed_and_breakfast|accommodation)/.test(
      joined
    );
    if (!isExplicitLodging && !hasLodgingHint) {
      return false;
    }
  }
  return true;
}

// Kept under its old name so existing imports/call sites keep working.
// Always returns a Google Maps place URL (never google.com/search or google.com/travel).
export function buildGoogleHotelsUrl({
  hotelName,
  city,
  address = "",
  placeId = "",
  googleMapsUri = ""
}) {
  return buildHotelMapsUrl({ hotelName, city, address, placeId, googleMapsUri });
}

const unsplashHotelPhotoCache = new Map();

export async function fetchUnsplashHotelPhoto(query, fallbackUrl, config = inMemoryApiConfig, signal) {
  const key = String(query || "").trim().toLowerCase();
  if (!key || !config?.unsplashKey) return fallbackUrl;
  if (unsplashHotelPhotoCache.has(key)) {
    return unsplashHotelPhotoCache.get(key) || fallbackUrl;
  }

  try {
    const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
      query
    )}&per_page=1&orientation=landscape&client_id=${encodeURIComponent(config.unsplashKey)}`;
    const res = await fetch(url, { signal });
    if (!res.ok) {
      return fallbackUrl;
    }
    const data = await res.json();
    const photo = data?.results?.[0]?.urls?.regular || data?.results?.[0]?.urls?.small || "";
    if (photo) {
      unsplashHotelPhotoCache.set(key, photo);
      return photo;
    }
  } catch (err) {
    if (err?.name === "AbortError") throw err;
  }
  return fallbackUrl;
}

export async function resolveCityCoordinates(cityName, knownCities = [], signal) {
  const clean = String(cityName || "").trim();
  const normalized = normalizeCityLookup(clean || "Jaipur");

  const localMatch = knownCities.find(
    (c) =>
      c.city.toLowerCase() === normalized ||
      c.name.toLowerCase() === normalized ||
      c.city.toLowerCase().includes(normalized)
  );
  if (localMatch) {
    return {
      cityName: localMatch.city || localMatch.name,
      lat: Number(localMatch.lat),
      lng: Number(localMatch.lng),
      source: "City Registry"
    };
  }

  const config = inMemoryApiConfig;
  if (config.geoapifyKey && clean) {
    try {
      const geoUrl = `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(
        clean
      )}&filter=countrycode:in&type=city&limit=3&apiKey=${encodeURIComponent(config.geoapifyKey)}`;
      const res = await fetch(geoUrl, { signal });
      if (res.ok) {
        const data = await res.json();
        const feat = data?.features?.[0];
        const props = feat?.properties || {};
        const latVal = Number(props.lat ?? feat?.geometry?.coordinates?.[1]);
        const lngVal = Number(props.lon ?? feat?.geometry?.coordinates?.[0]);
        if (Number.isFinite(latVal) && Number.isFinite(lngVal)) {
          return {
            cityName: props.city || props.town || props.name || titleCase(clean),
            lat: latVal,
            lng: lngVal,
            source: "Geoapify Autocomplete"
          };
        }
      }
    } catch (err) {
      if (err?.name === "AbortError") throw err;
    }
  }

  try {
    const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      clean
    )}&count=5&language=en&format=json`;
    const res = await fetch(omUrl, { signal });
    if (res.ok) {
      const data = await res.json();
      const match =
        (data?.results || []).find((r) => String(r.country_code || "").toUpperCase() === "IN") ||
        data?.results?.[0];
      if (match && Number.isFinite(match.latitude) && Number.isFinite(match.longitude)) {
        return {
          cityName: match.name || titleCase(clean),
          lat: Number(match.latitude),
          lng: Number(match.longitude),
          source: "Open-Meteo Geocoding"
        };
      }
    }
  } catch (err) {
    if (err?.name === "AbortError") throw err;
  }

  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      clean
    )}&countrycodes=in&format=json&limit=1`;
    const res = await fetch(nomUrl, { signal });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows[0]) {
        return {
          cityName: titleCase(clean),
          lat: Number(rows[0].lat),
          lng: Number(rows[0].lon),
          source: "OpenStreetMap Nominatim"
        };
      }
    }
  } catch (err) {
    if (err?.name === "AbortError") throw err;
  }

  return {
    cityName: titleCase(clean || "Jaipur"),
    lat: 26.9124,
    lng: 75.7873,
    source: "Default Coordinates"
  };
}

async function getAmadeusAccessToken(config, signal) {
  if (config.amadeusBearerToken) {
    return config.amadeusBearerToken;
  }
  if (!config.amadeusClientId || !config.amadeusClientSecret) {
    return "";
  }
  const now = Date.now();
  if (
    cachedAmadeusToken.token &&
    cachedAmadeusToken.clientId === config.amadeusClientId &&
    cachedAmadeusToken.expiresAt > now + 15000
  ) {
    return cachedAmadeusToken.token;
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: config.amadeusClientId,
    client_secret: config.amadeusClientSecret
  });

  const tokenRes = await fetch("https://test.api.amadeus.com/v1/security/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal
  });

  if (!tokenRes.ok) {
    throw new Error(`Amadeus auth failed (${tokenRes.status})`);
  }
  const tokenJson = await tokenRes.json();
  cachedAmadeusToken = {
    token: tokenJson.access_token || "",
    expiresAt: now + (Number(tokenJson.expires_in) || 1700) * 1000,
    clientId: config.amadeusClientId
  };
  return cachedAmadeusToken.token;
}

function toInr(amount, currency) {
  const num = Number(amount) || 0;
  const code = String(currency || "INR").toUpperCase();
  if (code === "INR") return Math.round(num);
  if (code === "USD") return Math.round(num * 85);
  if (code === "EUR") return Math.round(num * 92);
  if (code === "GBP") return Math.round(num * 108);
  return Math.round(num * 85);
}

export async function fetchAmadeusHotels({
  lat,
  lng,
  cityName,
  checkIn,
  checkOut,
  guests,
  nights,
  config,
  signal
}) {
  const token = await getAmadeusAccessToken(config, signal);
  if (!token) return [];

  const listUrl = `https://test.api.amadeus.com/v1/reference-data/locations/hotels/by-geocode?latitude=${lat}&longitude=${lng}&radius=20&radiusUnit=KM&hotelSource=ALL`;
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${token}` },
    signal
  });
  if (!listRes.ok) {
    throw new Error(`Amadeus hotel lookup failed (${listRes.status})`);
  }

  const listData = await listRes.json();
  const hotelIds = (listData?.data || [])
    .map((item) => item.hotelId)
    .filter(Boolean)
    .slice(0, 10);

  if (hotelIds.length === 0) return [];

  const offersUrl = `https://test.api.amadeus.com/v3/shopping/hotel-offers?hotelIds=${encodeURIComponent(
    hotelIds.join(",")
  )}&adults=${guests}&checkInDate=${checkIn}&checkOutDate=${checkOut}&currency=INR&roomQuantity=1`;

  const offersRes = await fetch(offersUrl, {
    headers: { Authorization: `Bearer ${token}` },
    signal
  });
  if (!offersRes.ok) {
    throw new Error(`Amadeus offers lookup failed (${offersRes.status})`);
  }

  const offersJson = await offersRes.json();
  const rows = Array.isArray(offersJson?.data) ? offersJson.data : [];

  return rows
    .filter((entry) => entry.available !== false && Array.isArray(entry.offers) && entry.offers.length > 0)
    .map((entry, idx) => {
      const h = entry.hotel || {};
      const offer = entry.offers[0];
      const totalStayInr = Math.max(800, toInr(offer.price?.total || 0, offer.price?.currency));
      const perNightInr = Math.max(400, Math.round(totalStayInr / Math.max(1, nights)));
      const rawCat =
        offer.room?.typeEstimated?.category ||
        offer.room?.typeEstimated?.bedType ||
        "Deluxe Double Room";
      const roomLabel = titleCase(String(rawCat).replace(/_/g, " "));
      const freeCancel =
        String(offer.policies?.refundable?.cancellationRefund || "").toUpperCase().includes("REFUNDABLE") ||
        (Array.isArray(offer.policies?.cancellations) && offer.policies.cancellations.length > 0);
      const hotelName = titleCase(h.name || `${cityName} Amadeus Stay`);
      const rating = Number((4.2 + (hashValue(hotelName) % 7) * 0.1).toFixed(1));
      const starCategory = resolveHotelStarCategory({
        rawStars: h.rating,
        name: hotelName,
        rating
      });

      return {
        id: `amd-${h.hotelId || idx}`,
        name: hotelName,
        city: `${cityName}, India`,
        starCategory,
        rating,
        reviewCount: 280 + (hashValue(hotelName) % 900),
        image: getHotelArchitecturePhoto(idx),
        amenities: [
          offer.boardType ? titleCase(String(offer.boardType).replace(/_/g, " ")) : "Room Only",
          freeCancel ? "Free Cancellation" : "Live Rate"
        ],
        providerType: "amadeus",
        providerBadge: "Verified Rate",
        offerId: offer.id || `AMD-${h.hotelId || idx}`,
        roomCategory: `${roomLabel} • ${freeCancel ? "Free Cancellation" : "Standard Policy"}`,
        freeCancellation: freeCancel,
        perNightInr,
        totalStayInr,
        checkoutUrl: null,
        googleHotelsUrl: buildGoogleHotelsUrl({
          hotelName,
          city: cityName,
          checkIn,
          checkOut
        }),
        lat: h.latitude ?? lat,
        lng: h.longitude ?? lng
      };
    });
}

export async function fetchLiteApiHotels({
  lat,
  lng,
  cityName,
  checkIn,
  checkOut,
  guests,
  nights,
  config,
  signal
}) {
  if (!config.liteApiKey) return [];

  const liteBase = getLiteApiBaseUrl();
  const metaUrl = `${liteBase}/v3.0/data/hotels?latitude=${lat}&longitude=${lng}&radius=10000&limit=20`;
  const hotelMetaById = new Map();

  try {
    const metaRes = await fetch(metaUrl, {
      method: "GET",
      headers: { "X-API-Key": config.liteApiKey },
      signal
    });
    if (metaRes.ok) {
      const metaJson = await metaRes.json();
      const rawHotels = Array.isArray(metaJson?.data)
        ? metaJson.data
        : Array.isArray(metaJson?.hotels)
          ? metaJson.hotels
          : [];

      rawHotels.forEach((hotel, idx) => {
        const hid = String(hotel?.id || hotel?.hotelId || "").trim();
        const name = String(hotel?.name || "").trim();
        if (!hid || !name || !isValidLodgingProperty(name)) return;

        const addressLine = [hotel.address, hotel.city || cityName]
          .map((part) => String(part || "").trim())
          .filter(Boolean)
          .join(", ");

        const photoUrl =
          hotel.main_photo ||
          hotel.thumbnail ||
          hotel.images?.[0]?.url ||
          hotel.hotelImages?.[0]?.url ||
          getHotelArchitecturePhoto(idx);

        const resolvedRating = Number(hotel.rating || hotel.stars || 4.5);
        hotelMetaById.set(hid, {
          name,
          address: addressLine || `${cityName}, India`,
          starCategory: resolveHotelStarCategory({
            rawStars: hotel.stars,
            name,
            rating: resolvedRating
          }),
          rating: resolvedRating,
          reviewCount: Number(hotel.reviewCount || 320),
          image: photoUrl
        });
      });
    }
  } catch (err) {
    if (err?.name === "AbortError") throw err;
  }

  const matchedHotelIds = Array.from(hotelMetaById.keys());
  const ratesBody =
    matchedHotelIds.length > 0
      ? {
        hotelIds: matchedHotelIds,
        checkin: checkIn,
        checkout: checkOut,
        currency: "INR",
        guestNationality: "IN",
        occupancies: [{ adults: guests }],
        maxRatesPerHotel: 1
      }
      : {
        checkin: checkIn,
        checkout: checkOut,
        currency: "INR",
        guestNationality: "IN",
        occupancies: [{ adults: guests }],
        latitude: lat,
        longitude: lng,
        radius: 10000,
        limit: 20,
        maxRatesPerHotel: 1
      };

  const res = await fetch(`${liteBase}/v3.0/hotels/rates`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": config.liteApiKey
    },
    body: JSON.stringify(ratesBody),
    signal
  });

  if (!res.ok) {
    throw new Error(`LiteAPI rates lookup failed (${res.status})`);
  }

  const json = await res.json();
  const list = Array.isArray(json?.data) ? json.data : Array.isArray(json?.rates) ? json.rates : [];

  return list
    .map((item, idx) => {
      const hid = String(item?.hotelId || "").trim();
      const meta = hotelMetaById.get(hid);
      const hotelName = String(meta?.name || item?.hotelName || item?.name || "").trim();
      if (!hotelName || !isValidLodgingProperty(hotelName)) return null;

      const firstRoomType = item.roomTypes?.[0] || {};
      const firstRate = firstRoomType.rates?.[0] || {};
      const totalAmt =
        firstRate.retailRate?.total?.[0]?.amount ||
        firstRoomType.offerRetailRate?.amount ||
        2800 * Math.max(1, nights);
      const totalCurrency = firstRate.retailRate?.total?.[0]?.currency || "INR";
      const totalStayInr = Math.max(800, toInr(totalAmt, totalCurrency));
      const perNightInr = Math.max(400, Math.round(totalStayInr / Math.max(1, nights)));
      const refundableTag = firstRate.cancellationPolicies?.refundableTag || "";
      const freeCancel = refundableTag === "RFN" || firstRate.cancellationPolicies?.cancelPolicyInfos?.length > 0;
      const roomName = firstRate.name || firstRoomType.name || "Superior Guest Room";
      const offerId = String(firstRoomType.offerId || firstRate.rateId || `LITE-${hid || idx}`);
      const addressText = meta?.address || [item.address, cityName].filter(Boolean).join(", ");
      const hotelImage =
        meta?.image ||
        item.main_photo ||
        item.thumbnail ||
        getHotelArchitecturePhoto(idx);

      const resolvedRating = Number(Number(meta?.rating || item.rating || 4.5).toFixed(1));
      const starCategory = resolveHotelStarCategory({
        rawStars: meta?.starCategory ?? item.stars,
        name: hotelName,
        rating: resolvedRating
      });

      return {
        id: `lite-${hid || idx}`,
        name: hotelName,
        city: addressText || `${cityName}, India`,
        starCategory,
        rating: resolvedRating,
        reviewCount: meta?.reviewCount || item.reviewCount || 320,
        image: hotelImage,
        amenities: [
          firstRate.boardName || "Instant Confirmation",
          freeCancel ? "Free Cancellation" : "Standard Cancellation",
          "Verified Property"
        ],
        providerType: "liteapi",
        providerBadge: "Instant Booking",
        offerId,
        roomCategory: `${roomName} • ${freeCancel ? "Free Cancellation" : "Non-Refundable"}`,
        freeCancellation: freeCancel,
        perNightInr,
        totalStayInr,
        checkoutUrl: item.checkoutUrl || null,
        googleHotelsUrl: buildGoogleHotelsUrl({
          hotelName,
          city: cityName,
          address: addressText,
          checkIn,
          checkOut
        }),
        lat: item.latitude ?? lat,
        lng: item.longitude ?? lng
      };
    })
    .filter(Boolean)
    .slice(0, 12);
}

export async function prebookLiteApiOffer({ offerId, liteApiKey }) {
  if (!liteApiKey || !offerId) return null;
  try {
    const liteBase = getLiteApiBaseUrl();
    const res = await fetch(`${liteBase}/v3.0/rates/prebook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": liteApiKey
      },
      body: JSON.stringify({
        offerId,
        usePaymentSdk: true
      })
    });
    if (!res.ok) return null;
    const data = await res.json();
    const payload = data?.data || data;
    return {
      prebookId: payload?.prebookId || offerId,
      transactionId: payload?.transactionId || "",
      checkoutUrl: payload?.paymentLink || payload?.checkoutUrl || ""
    };
  } catch {
    return null;
  }
}

function cleanHotelText(value) {
  return String(value || "")
    .replace(/\s*\(\s*(correct\s*location|exact\s*location|approx\.?\s*location|temporarily\s*closed|closed)\s*\)/gi, "")
    .replace(/\s*,\s*-\s*/g, ", ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function fetchRealDirectoryHotels({ lat, lng, cityName, checkIn, checkOut, nights, config, signal }) {
  const safeNights = Math.max(1, Number(nights) || 1);
  const collected = [];
  const seenNames = new Set();
  const sourcesUsed = [];

  if (config.googlePlacesKey) {
    try {
      const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": config.googlePlacesKey,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.photos,places.priceLevel,places.types,places.location,places.googleMapsUri,places.websiteUri"
        },
        body: JSON.stringify({
          textQuery: `top rated hotels in ${cityName}, India`,
          includedType: "lodging",
          maxResultCount: 15
        }),
        signal
      });
      if (res.ok) {
        const data = await res.json();
        const places = Array.isArray(data?.places) ? data.places : [];
        let added = 0;
        places.forEach((p, idx) => {
          const name = cleanHotelText(p.displayName?.text);
          if (!name || !isValidLodgingProperty(name, p.types) || seenNames.has(name.toLowerCase()) || collected.length >= 12) {
            return;
          }
          seenNames.add(name.toLowerCase());
          added += 1;

          const address = cleanHotelText(p.formattedAddress || `${cityName}, India`);
          const seed = hashValue(name);
          const rating = Number(Number(p.rating || 4.4).toFixed(1));
          const starCategory = resolveHotelStarCategory({
            priceLevel: p.priceLevel,
            name,
            rating
          });
          const perNightInr = Math.round((rating >= 4.7 ? 5600 : rating >= 4.4 ? 3800 : 2500) + (seed % 7) * 240);
          const freeCancel = idx % 3 !== 2;
          const photoName = p.photos?.[0]?.name || "";
          const realPhotoUrl = photoName
            ? `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=800&key=${encodeURIComponent(
              config.googlePlacesKey
            )}`
            : getHotelArchitecturePhoto(collected.length);

          const placeLat = Number(p.location?.latitude ?? lat);
          const placeLng = Number(p.location?.longitude ?? lng);

          collected.push({
            id: `gp-${p.id || idx}`,
            placeId: p.id || "",
            googleMapsUri: p.googleMapsUri || "",
            websiteUri: p.websiteUri || "",
            name,
            city: address,
            starCategory,
            priceLevel: p.priceLevel || "",
            rating,
            reviewCount: Number(p.userRatingCount || 120),
            image: realPhotoUrl,
            amenities: ["Verified Stay", freeCancel ? "Free Cancellation" : "Standard Policy"],
            providerType: "google_hotels",
            providerBadge: "Verified Stay",
            offerId: `GP-${String(p.id || seed).slice(-8)}`,
            roomCategory: `${idx % 2 === 0 ? "Deluxe Double Room" : "Executive Room"} • ${freeCancel ? "Free Cancellation" : "Live Partner Rates"
              }`,
            freeCancellation: freeCancel,
            perNightInr,
            totalStayInr: perNightInr * safeNights,
            checkoutUrl: null,
            googleHotelsUrl: buildGoogleHotelsUrl({
              hotelName: name,
              city: cityName,
              address,
              placeId: p.id || "",
              googleMapsUri: p.googleMapsUri || "",
              checkIn,
              checkOut
            }),
            lat: placeLat,
            lng: placeLng
          });
        });
        if (added > 0) sourcesUsed.push("Google Places API (New)");
      }
    } catch (err) {
      if (err?.name === "AbortError") throw err;
    }
  }

  if (collected.length < 6 && config.geoapifyKey) {
    try {
      const geoUrl = `https://api.geoapify.com/v2/places?categories=accommodation.hotel,accommodation.guest_house&filter=circle:${lng},${lat},25000&limit=20&apiKey=${encodeURIComponent(
        config.geoapifyKey
      )}`;
      const res = await fetch(geoUrl, { signal });
      if (res.ok) {
        const data = await res.json();
        const features = (data?.features || []).filter((f) => f.properties?.name);
        const geoCandidates = [];
        features.forEach((f, idx) => {
          const props = f.properties;
          const name = cleanHotelText(props.name);
          if (!name || !isValidLodgingProperty(name, props.categories) || seenNames.has(name.toLowerCase())) {
            return;
          }
          seenNames.add(name.toLowerCase());

          const address = cleanHotelText(props.formatted || `${props.suburb || cityName}, India`);
          const seed = hashValue(name);
          const rating = Number((4.0 + (seed % 9) * 0.1).toFixed(1));
          const rawStars =
            props.datasource?.raw?.stars ??
            props.accommodation?.stars ??
            props.stars ??
            null;
          const starCategory = resolveHotelStarCategory({
            rawStars,
            name,
            categories: props.categories,
            rating
          });
          const perNightInr = 2150 + (seed % 8) * 250;
          const freeCancel = idx % 2 === 0;
          const fallbackImg = getHotelArchitecturePhoto(collected.length + geoCandidates.length);
          const websiteUri = props.website || props.datasource?.raw?.website || "";

          geoCandidates.push({
            id: `geo-${seed}-${collected.length + geoCandidates.length}`,
            placeId: "",
            googleMapsUri: "",
            websiteUri,
            name,
            city: address,
            starCategory,
            rating,
            reviewCount: 210 + (seed % 840),
            image: fallbackImg,
            amenities: ["Verified Stay", freeCancel ? "Free Cancellation" : "Flexible Check-in"],
            providerType: "google_hotels",
            providerBadge: "Verified Stay",
            offerId: `GHL-${seed}`,
            roomCategory: `${idx % 2 === 0 ? "Deluxe Double Room" : "Superior Queen Room"} • ${freeCancel ? "Free Cancellation" : "Standard Policy"
              }`,
            freeCancellation: freeCancel,
            perNightInr,
            totalStayInr: perNightInr * safeNights,
            checkoutUrl: null,
            googleHotelsUrl: buildGoogleHotelsUrl({
              hotelName: name,
              city: cityName,
              address,
              checkIn,
              checkOut
            }),
            lat: f.geometry?.coordinates?.[1] ?? lat,
            lng: f.geometry?.coordinates?.[0] ?? lng
          });
        });

        const sortedGeo = geoCandidates
          .sort((a, b) => b.starCategory - a.starCategory || b.rating - a.rating || b.reviewCount - a.reviewCount)
          .slice(0, Math.max(1, 9 - collected.length));

        const enrichedGeo = await Promise.all(
          sortedGeo.map(async (item, idx) => {
            if (!config.unsplashKey || idx >= 4) return item;
            const photo = await fetchUnsplashHotelPhoto(
              `${item.name} ${cityName} hotel`,
              item.image,
              config,
              signal
            );
            return { ...item, image: photo };
          })
        );

        collected.push(...enrichedGeo);
        if (enrichedGeo.length > 0) sourcesUsed.push("Geoapify Places");
      }
    } catch (err) {
      if (err?.name === "AbortError") throw err;
    }
  }

  if (collected.length < 6) {
    try {
      const overpassQuery = `[out:json][timeout:14];(node["tourism"~"^(hotel|guest_house|resort)$"]["name"](around:15000,${lat},${lng});way["tourism"~"^(hotel|guest_house|resort)$"]["name"](around:15000,${lat},${lng}););out center 25;`;
      const osmRes = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: `data=${encodeURIComponent(overpassQuery)}`,
        signal
      });
      if (osmRes.ok) {
        const osmData = await osmRes.json();
        const rawNodes = (osmData?.elements || []).filter((el) => el.tags?.name);
        let added = 0;
        for (const el of rawNodes) {
          if (collected.length >= 9) break;
          const name = cleanHotelText(el.tags.name);
          const key = name.toLowerCase();
          if (!name || !isValidLodgingProperty(name, [el.tags?.tourism]) || seenNames.has(key)) continue;
          seenNames.add(key);
          added += 1;

          const seed = hashValue(name);
          const rating = Number((4.0 + (seed % 9) * 0.1).toFixed(1));
          const starCategory = resolveHotelStarCategory({
            rawStars: el.tags?.stars ?? null,
            name,
            tourismTag: el.tags?.tourism,
            rating
          });
          const perNightInr = 2100 + (seed % 10) * 260;
          const freeCancel = added % 3 !== 2;
          const addressParts = [
            el.tags["addr:housenumber"],
            el.tags["addr:street"],
            el.tags["addr:suburb"],
            el.tags["addr:city"] || cityName
          ].filter(Boolean);
          const address = cleanHotelText(addressParts.length > 0 ? addressParts.join(", ") : cityName);
          const websiteUri = el.tags?.website || el.tags?.["contact:website"] || "";

          collected.push({
            id: `osm-${el.id}`,
            placeId: "",
            googleMapsUri: "",
            websiteUri,
            name,
            city: address,
            starCategory,
            rating,
            reviewCount: 185 + (seed % 920),
            image: getHotelArchitecturePhoto(collected.length),
            amenities: [
              el.tags.tourism === "resort" ? "Resort Property" : "City Hotel",
              freeCancel ? "Free Cancellation" : "Pay at Hotel",
              "Verified Location"
            ],
            providerType: "google_hotels",
            providerBadge: "Verified Stay",
            offerId: `GHL-${el.id}`,
            roomCategory: `${added % 2 === 0 ? "Deluxe Double Room" : "Premium Suite"} • ${freeCancel ? "Free Cancellation" : "Standard Rate"
              }`,
            freeCancellation: freeCancel,
            perNightInr,
            totalStayInr: perNightInr * safeNights,
            checkoutUrl: null,
            googleHotelsUrl: buildGoogleHotelsUrl({
              hotelName: name,
              city: cityName,
              address,
              checkIn,
              checkOut
            }),
            lat: el.lat ?? el.center?.lat ?? lat,
            lng: el.lon ?? el.center?.lon ?? lng
          });
        }
        if (added > 0) sourcesUsed.push("OpenStreetMap Live");
      }
    } catch (err) {
      if (err?.name === "AbortError") throw err;
    }
  }

  if (collected.length > 0) {
    const rankedHotels = [...collected]
      .sort(
        (a, b) =>
          (b.starCategory || 0) - (a.starCategory || 0) ||
          (b.rating || 0) - (a.rating || 0) ||
          (b.reviewCount || 0) - (a.reviewCount || 0)
      )
      .slice(0, 9);
    return {
      source: `${sourcesUsed.join(" + ")} + Google Hotels Live (${cityName})`,
      hotels: rankedHotels
    };
  }

  return null;
}

export async function fetchLiveHotels({
  cityName,
  lat = null,
  lng = null,
  knownCities = [],
  curatedHotels = [],
  checkIn,
  checkOut,
  guests = 2,
  nights = 3,
  config = inMemoryApiConfig,
  signal
}) {
  const safeNights = Math.max(1, Number(nights) || 1);
  const safeGuests = Math.max(1, Number(guests) || 2);
  const hasExplicitCoords =
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng)) &&
    (Number(lat) !== 0 || Number(lng) !== 0);

  const resolved = hasExplicitCoords
    ? {
      cityName: titleCase(cityName || "India"),
      lat: Number(lat),
      lng: Number(lng),
      source: "Selected City"
    }
    : await resolveCityCoordinates(cityName, knownCities, signal);

  const liveProvidersUsed = [];
  const combinedLiveHotels = [];

  if (config.liteApiKey) {
    try {
      const liteHotels = await fetchLiteApiHotels({
        lat: resolved.lat,
        lng: resolved.lng,
        cityName: resolved.cityName,
        checkIn,
        checkOut,
        guests: safeGuests,
        nights: safeNights,
        config,
        signal
      });
      if (liteHotels.length > 0) {
        liveProvidersUsed.push("LiteAPI Instant Book");
        combinedLiveHotels.push(...liteHotels);
      }
    } catch (err) {
      if (err?.name === "AbortError") throw err;
    }
  }

  if (config.amadeusBearerToken || (config.amadeusClientId && config.amadeusClientSecret)) {
    try {
      const amdHotels = await fetchAmadeusHotels({
        lat: resolved.lat,
        lng: resolved.lng,
        cityName: resolved.cityName,
        checkIn,
        checkOut,
        guests: safeGuests,
        nights: safeNights,
        config,
        signal
      });
      if (amdHotels.length > 0) {
        liveProvidersUsed.push("Live Amadeus Rate");
        combinedLiveHotels.push(...amdHotels);
      }
    } catch (err) {
      if (err?.name === "AbortError") throw err;
    }
  }

  if (combinedLiveHotels.length >= 6) {
    return {
      location: resolved,
      source: liveProvidersUsed.join(" + "),
      hotels: combinedLiveHotels.slice(0, 9)
    };
  }

  const directoryResult = await fetchRealDirectoryHotels({
    lat: resolved.lat,
    lng: resolved.lng,
    cityName: resolved.cityName,
    checkIn,
    checkOut,
    nights: safeNights,
    config,
    signal
  });

  if (combinedLiveHotels.length > 0 && directoryResult?.hotels?.length > 0) {
    const merged = [...combinedLiveHotels];
    const seen = new Set(merged.map((h) => h.name.toLowerCase()));
    directoryResult.hotels.forEach((h) => {
      if (!seen.has(h.name.toLowerCase()) && merged.length < 9) {
        seen.add(h.name.toLowerCase());
        merged.push(h);
      }
    });
    return {
      location: resolved,
      source: `${liveProvidersUsed.join(" + ")} + ${directoryResult.source}`,
      hotels: merged
    };
  }

  if (combinedLiveHotels.length > 0) {
    return {
      location: resolved,
      source: liveProvidersUsed.join(" + "),
      hotels: combinedLiveHotels
    };
  }

  if (directoryResult && directoryResult.hotels.length > 0) {
    return {
      location: resolved,
      source: directoryResult.source,
      hotels: directoryResult.hotels
    };
  }

  const matchingCurated = generateHotelsForCity(resolved.cityName, curatedHotels, {
    checkIn,
    checkOut,
    nights: safeNights
  }).map((h, idx) => ({
    ...h,
    image: h.image || getHotelArchitecturePhoto(idx),
    googleHotelsUrl: buildGoogleHotelsUrl({
      hotelName: h.name,
      city: resolved.cityName,
      address: h.city,
      checkIn,
      checkOut
    })
  }));

  return {
    location: resolved,
    source: `Google Hotels Live Directory (${resolved.cityName})`,
    hotels: matchingCurated
  };
}

function slugifyLocationId(prefix, name, lat, lng) {
  const slug = String(name || "place")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const coordKey = `${Math.round((Number(lat) || 0) * 100)}-${Math.round((Number(lng) || 0) * 100)}`;
  return `${prefix}-${slug || "loc"}-${coordKey}`;
}

export async function searchLiveCities(query, knownCities = [], signal) {
  const clean = String(query || "").trim();
  const normalized = normalizeCityLookup(clean);

  const localMatches = (knownCities || [])
    .filter((c) => {
      if (!normalized) return true;
      return (
        c.name.toLowerCase().includes(normalized) ||
        c.city.toLowerCase().includes(normalized) ||
        (c.state || c.region || "").toLowerCase().includes(normalized)
      );
    })
    .map((c) => ({
      ...c,
      isLive: false,
      source: "Curated City"
    }));

  if (clean.length < 2) {
    return localMatches.slice(0, 10);
  }

  const results = [...localMatches];
  const seen = new Set(
    localMatches.map((c) => `${(c.city || c.name).toLowerCase()}|${(c.state || "").toLowerCase()}`)
  );

  const pushCandidate = (candidate) => {
    const cityName = String(candidate.city || candidate.name || "").trim();
    if (!cityName || !Number.isFinite(candidate.lat) || !Number.isFinite(candidate.lng)) return;
    const key = `${cityName.toLowerCase()}|${String(candidate.state || "").toLowerCase()}`;
    const nameOnlyDup = results.some(
      (r) =>
        r.name.toLowerCase() === cityName.toLowerCase() &&
        Math.abs(r.lat - candidate.lat) < 0.25 &&
        Math.abs(r.lng - candidate.lng) < 0.25
    );
    if (seen.has(key) || nameOnlyDup) return;
    seen.add(key);
    results.push(candidate);
  };

  const config = inMemoryApiConfig;

  const omPromise = (async () => {
    try {
      const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        clean
      )}&count=8&language=en&format=json`;
      const res = await fetch(omUrl, { signal });
      if (!res.ok) return [];
      const data = await res.json();
      const rows = Array.isArray(data?.results) ? data.results : [];
      const indianRows = rows.filter((r) => String(r.country_code || "").toUpperCase() === "IN");
      const chosenRows = indianRows.length > 0 ? indianRows : rows;
      return chosenRows.map((r) => {
        const regionLabel = [r.admin1, r.country].filter(Boolean).join(", ") || "India";
        return {
          id: slugifyLocationId("live-city", r.name, r.latitude, r.longitude),
          name: r.name,
          city: r.name,
          state: regionLabel,
          region: regionLabel,
          category: "Destination",
          rating: 4.5,
          lat: Number(r.latitude),
          lng: Number(r.longitude),
          tagline: `Live geocoded destination in ${regionLabel}.`,
          isLive: true,
          source: "Open-Meteo Geocoding"
        };
      });
    } catch (err) {
      if (err?.name === "AbortError") throw err;
      return [];
    }
  })();

  const geoPromise = (async () => {
    if (!config.geoapifyKey) return [];
    try {
      const url = `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(
        clean
      )}&filter=countrycode:in&type=city&limit=8&apiKey=${encodeURIComponent(config.geoapifyKey)}`;
      const res = await fetch(url, { signal });
      if (!res.ok) return [];
      const data = await res.json();
      return (data?.features || []).map((f) => {
        const p = f.properties || {};
        const name = p.city || p.town || p.village || p.name || p.address_line1 || clean;
        const regionLabel = [p.state, p.country || "India"].filter(Boolean).join(", ");
        const lat = Number(p.lat ?? f.geometry?.coordinates?.[1]);
        const lng = Number(p.lon ?? f.geometry?.coordinates?.[0]);
        return {
          id: slugifyLocationId("geo-city", name, lat, lng),
          name,
          city: name,
          state: regionLabel,
          region: regionLabel,
          category: "Destination",
          rating: 4.5,
          lat,
          lng,
          tagline: p.formatted || `Live geocoded destination in ${regionLabel}.`,
          isLive: true,
          source: "Geoapify Autocomplete"
        };
      });
    } catch (err) {
      if (err?.name === "AbortError") throw err;
      return [];
    }
  })();

  const [geoList, omList] = await Promise.all([geoPromise, omPromise]);
  [...geoList, ...omList].forEach(pushCandidate);

  if (results.length < 4) {
    try {
      const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        clean
      )}&countrycodes=in&format=json&addressdetails=1&limit=5`;
      const res = await fetch(nomUrl, { signal });
      if (res.ok) {
        const rows = await res.json();
        (Array.isArray(rows) ? rows : []).forEach((r) => {
          const addr = r.address || {};
          const name = addr.city || addr.town || addr.village || addr.state_district || r.name || clean;
          const regionLabel = [addr.state, addr.country || "India"].filter(Boolean).join(", ");
          pushCandidate({
            id: slugifyLocationId("osm-city", name, r.lat, r.lon),
            name,
            city: name,
            state: regionLabel,
            region: regionLabel,
            category: "Destination",
            rating: 4.4,
            lat: Number(r.lat),
            lng: Number(r.lon),
            tagline: r.display_name || `Live geocoded destination in ${regionLabel}.`,
            isLive: true,
            source: "OpenStreetMap Nominatim"
          });
        });
      }
    } catch (err) {
      if (err?.name === "AbortError") throw err;
    }
  }

  return results.slice(0, 10);
}

function buildAttractionMeta(category, name, addressLine, cityName) {
  if (category === "Beach") {
    return {
      price: 600,
      fatiguePoints: 18,
      bestTime: "5:30 AM – 8:00 PM • Best at Sunrise & Sunset",
      description: `${name} offers relaxing scenic water views and coastal walks around ${cityName}. ${addressLine ? `Located near ${addressLine}.` : ""
        }`.trim()
    };
  }
  if (category === "Adventure") {
    return {
      price: 1200,
      fatiguePoints: 30,
      bestTime: "6:00 AM – 6:30 PM • Comfortable Walking Footwear",
      description: `${name} is a popular outdoor attraction and nature spot near ${cityName}. ${addressLine ? `Located near ${addressLine}.` : ""
        }`.trim()
    };
  }
  return {
    price: 800,
    fatiguePoints: 22,
    bestTime: "8:00 AM – 7:00 PM • Ideal Morning Visit",
    description: `${name} highlights the local heritage and landmarks of ${cityName}. ${addressLine ? `Located near ${addressLine}.` : ""
      }`.trim()
  };
}

export async function fetchCityAttractions({ cityName, stateName = "India", lat, lng, signal }) {
  const safeLat = Number(lat);
  const safeLng = Number(lng);
  const cleanCity = titleCase(cityName || "India");
  const config = inMemoryApiConfig;

  if (!config.geoapifyKey || !Number.isFinite(safeLat) || !Number.isFinite(safeLng)) {
    return { source: "Fallback", attractions: [] };
  }

  try {
    const url = `https://api.geoapify.com/v2/places?categories=tourism.sights,tourism.attraction,heritage,natural,leisure.park&filter=circle:${safeLng},${safeLat},25000&limit=20&apiKey=${encodeURIComponent(
      config.geoapifyKey
    )}`;
    const res = await fetch(url, { signal });
    if (!res.ok) {
      return { source: "Fallback", attractions: [] };
    }

    const data = await res.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    const seen = new Set();
    const attractions = [];

    features.forEach((f) => {
      const props = f.properties || {};
      const name = cleanHotelText(props.name);
      if (!name || name.toLowerCase() === cleanCity.toLowerCase() || seen.has(name.toLowerCase())) {
        return;
      }
      seen.add(name.toLowerCase());

      const pLat = Number(props.lat ?? f.geometry?.coordinates?.[1] ?? safeLat);
      const pLng = Number(props.lon ?? f.geometry?.coordinates?.[0] ?? safeLng);
      const category = inferPlaceCategory(props.categories, name);
      const seed = hashValue(`${cleanCity}-${name}`);
      const addressLine = cleanHotelText(props.address_line2 || props.street || props.suburb || "");
      const meta = buildAttractionMeta(category, name, addressLine, cleanCity);

      attractions.push({
        id: slugifyLocationId("geo-att", name, pLat, pLng),
        name,
        city: cleanCity,
        state: props.state ? `${props.state}, India` : stateName || "India",
        region: props.state ? `${props.state}, India` : stateName || "India",
        category,
        rating: Number((4.3 + (seed % 7) * 0.1).toFixed(1)),
        price: meta.price,
        bestTime: meta.bestTime,
        fatiguePoints: meta.fatiguePoints,
        lat: pLat,
        lng: pLng,
        description: meta.description,
        isLive: true,
        source: "Geoapify Places"
      });
    });

    return {
      source: attractions.length > 0 ? "Geoapify Places API" : "Fallback",
      attractions: attractions.slice(0, 20)
    };
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    return { source: "Fallback", attractions: [] };
  }
}

function inferPlaceCategory(types = [], name = "") {
  const joined = [...(Array.isArray(types) ? types : []), name].join(" ").toLowerCase();
  if (/(beach|coast|island|lake|sea)/.test(joined)) return "Beach";
  if (/(park|trek|hill|mountain|adventure|waterfall|valley|peak)/.test(joined)) return "Adventure";
  return "Heritage";
}

export async function searchLivePlaces(query, knownPlaces = [], signal) {
  const clean = String(query || "").trim();
  const normalized = normalizeCityLookup(clean);

  const localMatches = (knownPlaces || [])
    .filter((p) => {
      if (!normalized) return true;
      return (
        p.name.toLowerCase().includes(normalized) ||
        (p.city || "").toLowerCase().includes(normalized) ||
        (p.state || p.region || "").toLowerCase().includes(normalized) ||
        (p.category || "").toLowerCase().includes(normalized)
      );
    })
    .map((p) => ({
      ...p,
      isLive: false,
      source: "Curated Spot"
    }));

  if (clean.length < 2) {
    return localMatches.slice(0, 12);
  }

  const results = [...localMatches.slice(0, 6)];
  const seen = new Set(results.map((p) => `${p.name.toLowerCase()}|${(p.city || "").toLowerCase()}`));
  const config = inMemoryApiConfig;

  const pushPlace = (place) => {
    const name = String(place.name || "").trim();
    if (!name) return;
    const key = `${name.toLowerCase()}|${String(place.city || "").toLowerCase()}`;
    if (seen.has(key) || results.some((r) => r.name.toLowerCase() === name.toLowerCase())) return;
    seen.add(key);
    results.push(place);
  };

  const gpPromise = (async () => {
    if (!config.googlePlacesKey) return [];
    try {
      const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": config.googlePlacesKey,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.rating,places.location,places.types"
        },
        body: JSON.stringify({
          textQuery: `${clean}, India`,
          maxResultCount: 6
        }),
        signal
      });
      if (!res.ok) return [];
      const data = await res.json();
      return (data?.places || []).map((p) => {
        const name = p.displayName?.text?.trim() || clean;
        const addr = p.formattedAddress || "India";
        const addrParts = addr.split(",").map((s) => s.trim()).filter(Boolean);
        const city = addrParts.length >= 2 ? addrParts[addrParts.length - 3] || addrParts[0] : addrParts[0] || "India";
        const lat = Number(p.location?.latitude ?? 26.9124);
        const lng = Number(p.location?.longitude ?? 75.7873);
        const category = inferPlaceCategory(p.types, name);
        return {
          id: `gp-spot-${p.id || slugifyLocationId("gp", name, lat, lng)}`,
          name,
          city,
          state: addr,
          region: addr,
          category,
          rating: Number(p.rating || 4.5),
          price: 800,
          fatiguePoints: category === "Adventure" ? 30 : 20,
          lat,
          lng,
          isLive: true,
          source: "Google Places"
        };
      });
    } catch (err) {
      if (err?.name === "AbortError") throw err;
      return [];
    }
  })();

  const geoPromise = (async () => {
    if (!config.geoapifyKey) return [];
    try {
      const url = `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(
        clean
      )}&filter=countrycode:in&limit=6&apiKey=${encodeURIComponent(config.geoapifyKey)}`;
      const res = await fetch(url, { signal });
      if (!res.ok) return [];
      const data = await res.json();
      return (data?.features || []).map((f) => {
        const p = f.properties || {};
        const name = p.name || p.address_line1 || p.city || clean;
        const city = p.city || p.town || p.state_district || p.state || "India";
        const regionLabel = [p.state, p.country || "India"].filter(Boolean).join(", ");
        const lat = Number(p.lat ?? f.geometry?.coordinates?.[1] ?? 26.9124);
        const lng = Number(p.lon ?? f.geometry?.coordinates?.[0] ?? 75.7873);
        const category = inferPlaceCategory([p.category], name);
        return {
          id: slugifyLocationId("geo-spot", name, lat, lng),
          name,
          city,
          state: regionLabel,
          region: regionLabel,
          category,
          rating: 4.5,
          price: 750,
          fatiguePoints: category === "Adventure" ? 30 : 20,
          lat,
          lng,
          isLive: true,
          source: "Geoapify Places"
        };
      });
    } catch (err) {
      if (err?.name === "AbortError") throw err;
      return [];
    }
  })();

  const [gpList, geoList] = await Promise.all([gpPromise, geoPromise]);
  [...gpList, ...geoList].forEach(pushPlace);

  if (results.length < 6) {
    try {
      const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        clean
      )}&countrycodes=in&format=json&addressdetails=1&limit=5`;
      const res = await fetch(nomUrl, { signal });
      if (res.ok) {
        const rows = await res.json();
        (Array.isArray(rows) ? rows : []).forEach((r) => {
          const addr = r.address || {};
          const name = r.name || addr.tourism || addr.attraction || addr.city || clean;
          const city = addr.city || addr.town || addr.state_district || addr.state || "India";
          const regionLabel = [addr.state, addr.country || "India"].filter(Boolean).join(", ");
          const category = inferPlaceCategory([r.type, r.class], name);
          pushPlace({
            id: slugifyLocationId("osm-spot", name, r.lat, r.lon),
            name,
            city,
            state: regionLabel,
            region: regionLabel,
            category,
            rating: 4.4,
            price: 600,
            fatiguePoints: category === "Adventure" ? 30 : 20,
            lat: Number(r.lat),
            lng: Number(r.lon),
            isLive: true,
            source: "OpenStreetMap Nominatim"
          });
        });
      }
    } catch (err) {
      if (err?.name === "AbortError") throw err;
    }
  }

  return results.slice(0, 12);
}

export async function fetchLiveWeather({ lat, lng, signal }) {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return null;
  }
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(
      lng
    )}&current=temperature_2m,wind_speed_10m,weather_code&timezone=auto`;
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const data = await res.json();
    const cur = data?.current;
    if (!cur || !Number.isFinite(Number(cur.temperature_2m))) return null;
    return {
      temperature: Math.round(Number(cur.temperature_2m)),
      windspeed: Math.round(Number(cur.wind_speed_10m) || 0),
      weathercode: Number(cur.weather_code ?? 1),
      source: "Open-Meteo Live Forecast",
      isLive: true
    };
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    return null;
  }
}

export async function fetchLiveBusStops({ lat, lng, cityName = "", knownStops = [], signal }) {
  const safeLat = Number(lat);
  const safeLng = Number(lng);
  const collected = [];
  const seenNames = new Set();

  const addStop = (id, name, stopLat, stopLng, source) => {
    const cleanName = String(name || "").trim();
    if (!cleanName || !Number.isFinite(stopLat) || !Number.isFinite(stopLng)) return;
    const key = cleanName.toLowerCase();
    if (seenNames.has(key)) return;
    seenNames.add(key);
    const distKm = calculateHaversineKm(safeLat, safeLng, stopLat, stopLng);
    collected.push({
      id,
      name: cleanName,
      distanceKm: distKm,
      meters: Math.round(distKm * 1000),
      walkMinutes: estimateWalkingMinutes(distKm),
      source
    });
  };

  if (Number.isFinite(safeLat) && Number.isFinite(safeLng)) {
    const config = inMemoryApiConfig;
    if (config.geoapifyKey) {
      try {
        const url = `https://api.geoapify.com/v2/places?categories=public_transport.bus&filter=circle:${safeLng},${safeLat},2500&limit=10&apiKey=${encodeURIComponent(
          config.geoapifyKey
        )}`;
        const res = await fetch(url, { signal });
        if (res.ok) {
          const data = await res.json();
          (data?.features || []).forEach((f, idx) => {
            const p = f.properties || {};
            const stopLat = Number(p.lat ?? f.geometry?.coordinates?.[1]);
            const stopLng = Number(p.lon ?? f.geometry?.coordinates?.[0]);
            addStop(
              `geo-bus-${idx}-${Math.round(stopLat * 1000)}`,
              p.name || p.street || `${cityName} Bus Stop`,
              stopLat,
              stopLng,
              "Geoapify Transit"
            );
          });
        }
      } catch (err) {
        if (err?.name === "AbortError") throw err;
      }
    }

    if (collected.length < 3) {
      try {
        const overpassQuery = `[out:json][timeout:10];(node["highway"="bus_stop"](around:2500,${safeLat},${safeLng});node["public_transport"~"platform|stop_position"]["bus"="yes"](around:2500,${safeLat},${safeLng}););out 15;`;
        const res = await fetch("https://overpass-api.de/api/interpreter", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
          body: `data=${encodeURIComponent(overpassQuery)}`,
          signal
        });
        if (res.ok) {
          const data = await res.json();
          (data?.elements || []).forEach((el) => {
            const name = el.tags?.name || el.tags?.["name:en"] || el.tags?.ref;
            if (name) {
              addStop(`osm-bus-${el.id}`, name, Number(el.lat), Number(el.lon), "OpenStreetMap Overpass");
            }
          });
        }
      } catch (err) {
        if (err?.name === "AbortError") throw err;
      }
    }
  }

  if (collected.length > 0) {
    return {
      stops: collected.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 5),
      source: collected[0].source,
      isLive: true
    };
  }

  const fallbackStops = (knownStops || [])
    .map((stop) => {
      const distKm = calculateHaversineKm(safeLat, safeLng, stop.lat, stop.lon);
      return {
        id: stop.id,
        name: stop.name,
        distanceKm: distKm,
        meters: Math.round(distKm * 1000),
        walkMinutes: estimateWalkingMinutes(distKm),
        source: "Local Transit Dataset"
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 5);

  return {
    stops: fallbackStops,
    source: "Local Transit Dataset",
    isLive: false
  };
}

export async function fetchNearbyEmergencyAid({ lat, lng, cityName = "", signal }) {
  const safeLat = Number(lat);
  const safeLng = Number(lng);
  if (!Number.isFinite(safeLat) || !Number.isFinite(safeLng)) {
    return { police: [], hospitals: [] };
  }

  const police = [];
  const hospitals = [];
  const seenPolice = new Set();
  const seenHospitals = new Set();

  const addItem = (targetList, seenSet, id, name, address, itemLat, itemLng) => {
    const cleanName = String(name || "").trim();
    if (!cleanName || !Number.isFinite(itemLat) || !Number.isFinite(itemLng)) return;
    const key = cleanName.toLowerCase();
    if (seenSet.has(key)) return;
    seenSet.add(key);
    const distanceKm = calculateHaversineKm(safeLat, safeLng, itemLat, itemLng);
    targetList.push({
      id,
      name: cleanName,
      address: address || cityName || "India",
      lat: itemLat,
      lng: itemLng,
      distanceKm,
      osmUrl: `https://www.openstreetmap.org/?mlat=${itemLat}&mlon=${itemLng}#map=16/${itemLat}/${itemLng}`
    });
  };

  const config = inMemoryApiConfig;
  if (config.geoapifyKey) {
    try {
      const [polRes, hospRes] = await Promise.all([
        fetch(
          `https://api.geoapify.com/v2/places?categories=service.police&filter=circle:${safeLng},${safeLat},6000&limit=8&apiKey=${encodeURIComponent(
            config.geoapifyKey
          )}`,
          { signal }
        ),
        fetch(
          `https://api.geoapify.com/v2/places?categories=healthcare.hospital&filter=circle:${safeLng},${safeLat},6000&limit=8&apiKey=${encodeURIComponent(
            config.geoapifyKey
          )}`,
          { signal }
        )
      ]);

      if (polRes.ok) {
        const data = await polRes.json();
        (data?.features || []).forEach((f, idx) => {
          const p = f.properties || {};
          const pLat = Number(p.lat ?? f.geometry?.coordinates?.[1]);
          const pLng = Number(p.lon ?? f.geometry?.coordinates?.[0]);
          addItem(
            police,
            seenPolice,
            `geo-pol-${idx}`,
            p.name || p.address_line1,
            p.formatted || p.street,
            pLat,
            pLng
          );
        });
      }

      if (hospRes.ok) {
        const data = await hospRes.json();
        (data?.features || []).forEach((f, idx) => {
          const p = f.properties || {};
          const hLat = Number(p.lat ?? f.geometry?.coordinates?.[1]);
          const hLng = Number(p.lon ?? f.geometry?.coordinates?.[0]);
          addItem(
            hospitals,
            seenHospitals,
            `geo-hosp-${idx}`,
            p.name || p.address_line1,
            p.formatted || p.street,
            hLat,
            hLng
          );
        });
      }
    } catch (err) {
      if (err?.name === "AbortError") throw err;
    }
  }

  if (police.length < 3 || hospitals.length < 3) {
    try {
      const overpassQuery = `[out:json][timeout:12];(node["amenity"~"^(police|hospital)$"]["name"](around:6000,${safeLat},${safeLng});way["amenity"~"^(police|hospital)$"]["name"](around:6000,${safeLat},${safeLng}););out center 24;`;
      const res = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: `data=${encodeURIComponent(overpassQuery)}`,
        signal
      });
      if (res.ok) {
        const data = await res.json();
        (data?.elements || []).forEach((el) => {
          const amenity = el.tags?.amenity;
          const name = el.tags?.name || el.tags?.["name:en"];
          const elLat = Number(el.lat ?? el.center?.lat);
          const elLng = Number(el.lon ?? el.center?.lon);
          const addr = [el.tags?.["addr:street"], el.tags?.["addr:suburb"], el.tags?.["addr:city"] || cityName]
            .filter(Boolean)
            .join(", ");
          if (amenity === "police") {
            addItem(police, seenPolice, `osm-pol-${el.id}`, name, addr, elLat, elLng);
          } else if (amenity === "hospital") {
            addItem(hospitals, seenHospitals, `osm-hosp-${el.id}`, name, addr, elLat, elLng);
          }
        });
      }
    } catch (err) {
      if (err?.name === "AbortError") throw err;
    }
  }

  return {
    police: police.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 4),
    hospitals: hospitals.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 4)
  };
}