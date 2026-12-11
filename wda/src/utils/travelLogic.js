export const WMO_WEATHER_MAP = {
  0: { label: "Clear Sky", icon: "☀️" },
  1: { label: "Mainly Clear", icon: "🌤️" },
  2: { label: "Partly Cloudy", icon: "⛅" },
  3: { label: "Overcast", icon: "☁️" },
  45: { label: "Foggy", icon: "🌫️" },
  48: { label: "Rime Fog", icon: "🌫️" },
  51: { label: "Light Drizzle", icon: "🌦️" },
  61: { label: "Light Rain", icon: "🌧️" },
  63: { label: "Moderate Rain", icon: "🌧️" },
  65: { label: "Heavy Rain", icon: "⛈️" },
  71: { label: "Light Snow", icon: "❄️" },
  80: { label: "Rain Showers", icon: "🌦️" },
  95: { label: "Thunderstorm", icon: "⛈️" }
};

const SEARCH_ALIASES = {
  delhi: "new delhi",
  bangalore: "bengaluru",
  bombay: "mumbai",
  calcutta: "kolkata",
  madras: "chennai",
  cochin: "kochi",
  baroda: "vadodara",
  goa: "south goa"
};

export function normalizeCityLookup(rawQuery) {
  const cleaned = String(rawQuery || "").trim().toLowerCase();
  return SEARCH_ALIASES[cleaned] || cleaned;
}

export function findCityByQuery(cities, rawQuery) {
  const normalized = normalizeCityLookup(rawQuery);
  if (!normalized) return null;

  const exact = cities.find(
    (c) => c.name.toLowerCase() === normalized || c.city.toLowerCase() === normalized
  );
  if (exact) return exact;

  return (
    cities.find(
      (c) =>
        c.name.toLowerCase().includes(normalized) ||
        (c.state || c.region || "").toLowerCase().includes(normalized)
    ) || null
  );
}

export function filterAndSortDestinations(places, { searchText = "", category = "All", maxBudget = Infinity }) {
  const query = normalizeCityLookup(searchText);
  const filtered = places.filter((place) => {
    const stateText = (place.state || place.region || "").toLowerCase();
    const descText = (place.description || place.tagline || "").toLowerCase();
    const matchesSearch =
      !query ||
      place.name.toLowerCase().includes(query) ||
      (place.city || "").toLowerCase().includes(query) ||
      stateText.includes(query) ||
      place.category.toLowerCase().includes(query) ||
      descText.includes(query);

    const matchesCategory = category === "All" || place.category === category;
    const matchesBudget = place.price <= Number(maxBudget);
    return matchesSearch && matchesCategory && matchesBudget;
  });

  return [...filtered].sort((a, b) => b.rating - a.rating);
}

export const MAX_TRIP_DAYS = 20;

export function getItineraryDaysList(itinerary, plannedDays = 1, activeDay = 1) {
  const safePlanned = Math.max(1, Math.min(MAX_TRIP_DAYS, Number(plannedDays) || 1));
  const safeActive = Math.max(1, Math.min(MAX_TRIP_DAYS, Number(activeDay) || 1));
  const daySet = new Set();
  for (let d = 1; d <= safePlanned; d += 1) {
    daySet.add(d);
  }
  daySet.add(safeActive);
  itinerary.forEach((item) => {
    const d = Number(item.day);
    if (d >= 1 && d <= MAX_TRIP_DAYS) daySet.add(d);
  });
  return Array.from(daySet).sort((a, b) => a - b);
}

export function calculateHaversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) *
    Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateWalkingMinutes(distanceKm) {
  return Math.max(1, Math.ceil((distanceKm * 1000) / 80));
}

export function computeDayMetrics(itinerary, activeDay) {
  const totalTripCost = itinerary.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  const dayItems = itinerary.filter((item) => item.day === activeDay);
  const dayCost = dayItems.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  const fatigueScore = dayItems.reduce((sum, item) => sum + (Number(item.fatiguePoints) || 0), 0);

  return {
    dayItems,
    dayCost,
    fatigueScore,
    totalTripCost,
    progressPercent: Math.min(fatigueScore, 100),
    isHighFatigue: fatigueScore > 80,
    isGreenZone: fatigueScore >= 30 && fatigueScore <= 75
  };
}

export function getLightRecommendations(places) {
  return places.filter((place) => place.fatiguePoints <= 20);
}

const LUXURY_5_STAR_BRANDS =
  /\b(taj|oberoi|leela|itc|marriott|jw marriott|ritz-carlton|ritz carlton|four seasons|st\.?\s*regis|hyatt|grand hyatt|park hyatt|radisson blu|hilton|conrad|waldorf|intercontinental|westin|sheraton|le meridien|fairmont|sofitel|trident|lalit|rambagh|umaid bhawan|sujan|samode)\b/i;

const UPSCALE_4_STAR_BRANDS =
  /\b(radisson|novotel|vivanta|courtyard|doubletree|holiday inn|crowne plaza|ramada|mercure|lemon tree|fortune|sarovar|royal orchid|club mahindra|sterling|pride|fern|clarks|country inn|hyatt place|aloft|ibis styles)\b/i;

const BUDGET_STAY_KEYWORDS =
  /\b(hostel|dharamshala|dormitory|paying guest|yatri niwas|yatri|b&b|bed and breakfast)\b/i;

const GUEST_HOUSE_KEYWORDS =
  /\b(guest house|guesthouse|lodge|homestay|motel|inn)\b/i;

const UPSCALE_PROPERTY_KEYWORDS =
  /\b(palace|resort|suites|luxury|heritage|regency|haveli|retreat|manor|radisson|taj|marriott|oberoi|novotel|itc)\b/i;

export function resolveHotelStarCategory({
  rawStars = null,
  priceLevel = "",
  name = "",
  categories = [],
  tourismTag = "",
  rating = 0
} = {}) {
  if (rawStars !== null && rawStars !== undefined && String(rawStars).trim() !== "") {
    const parsed = parseFloat(String(rawStars).replace(/[^\d.]/g, ""));
    if (Number.isFinite(parsed) && parsed >= 1) {
      return Math.max(1, Math.min(5, Math.round(parsed)));
    }
  }

  const safeName = String(name || "");
  const numericRating = Number(rating) || 0;
  const catText = Array.isArray(categories) ? categories.join(" ").toLowerCase() : String(categories || "").toLowerCase();
  const safeTourism = String(tourismTag || "").toLowerCase();

  if (LUXURY_5_STAR_BRANDS.test(safeName)) return 5;
  if (UPSCALE_4_STAR_BRANDS.test(safeName)) return 4;

  if (priceLevel === "PRICE_LEVEL_VERY_EXPENSIVE") return 5;
  if (priceLevel === "PRICE_LEVEL_EXPENSIVE") return 4;

  const isBudgetStay =
    BUDGET_STAY_KEYWORDS.test(safeName) ||
    catText.includes("hostel") ||
    safeTourism === "hostel";
  if (isBudgetStay) return 2;

  const isGuestHouse =
    GUEST_HOUSE_KEYWORDS.test(safeName) ||
    catText.includes("guest_house") ||
    catText.includes("motel") ||
    safeTourism === "guest_house" ||
    safeTourism === "motel";
  if (isGuestHouse) {
    return numericRating >= 4.4 || /\binn\b/i.test(safeName) ? 3 : 2;
  }

  if (priceLevel === "PRICE_LEVEL_MODERATE") return 3;
  if (priceLevel === "PRICE_LEVEL_INEXPENSIVE") return 2;

  if (UPSCALE_PROPERTY_KEYWORDS.test(safeName)) {
    return numericRating >= 4.4 ? 4 : 3;
  }

  return numericRating >= 4.6 ? 4 : 3;
}

export function formatStarCategoryLabel(starCategory) {
  const stars = Math.max(1, Math.min(5, Math.round(Number(starCategory) || 3)));
  return stars >= 4 ? `${stars}-Star Hotel` : `${stars}-Star Stay`;
}

export function analyzeHotelOffers(hotel) {
  const perNight = Number(hotel?.perNightInr ?? hotel?.offers?.[0]?.price) || 0;
  const starCategory = resolveHotelStarCategory({
    rawStars: hotel?.starCategory ?? hotel?.stars,
    priceLevel: hotel?.priceLevel,
    name: hotel?.name,
    rating: hotel?.rating
  });
  if (!hotel || perNight <= 0) {
    return {
      perNightInr: null,
      totalStayInr: null,
      roomCategory: "",
      freeCancellation: false,
      providerBadge: "Google Hotels Live",
      starCategory
    };
  }
  return {
    perNightInr: perNight,
    totalStayInr: Number(hotel.totalStayInr) || perNight,
    roomCategory: hotel.roomCategory || "Deluxe Double Room • Standard Policy",
    freeCancellation: Boolean(hotel.freeCancellation),
    providerBadge: hotel.providerBadge || "Google Hotels Live",
    starCategory
  };
}

function deterministicHash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) % 100000;
  }
  return h;
}

const ADMIN_CLUTTER_REGEX =
  /\b(municipal\s+corporation|municipal\s+council|municipality|nagar\s+nigam|nagar\s+palika|mahanagar\s+palika|panchayat)\b/gi;

/**
 * Strips administrative clutter from an address/city string so only meaningful
 * place names remain: "Jaipur Municipal Corporation - 302018, Rajasthan, India"
 * -> ["Jaipur", "Rajasthan"].
 */
export function cleanLocationParts(raw) {
  const seen = new Set();
  return String(raw || "")
    .split(",")
    .map((part) =>
      part
        .replace(ADMIN_CLUTTER_REGEX, " ")
        .replace(/\b\d{6}\b/g, " ")
        .replace(/\s*[-\u2013\u2014]\s*(?=$|\s)/g, " ")
        .replace(/^[\s\-\u2013\u2014]+|[\s\-\u2013\u2014]+$/g, "")
        .replace(/\s{2,}/g, " ")
        .trim()
    )
    .filter((part) => {
      const key = part.toLowerCase();
      if (!part || key === "india" || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function pickCleanCity(city, address) {
  const cityParts = cleanLocationParts(city);
  if (cityParts.length > 0) return cityParts[0];
  const addrParts = cleanLocationParts(address);
  if (addrParts.length >= 2) return addrParts[addrParts.length - 2];
  return addrParts[0] || "";
}

/**
 * Exact Google Maps place listing for a hotel (never Google Search / Google Travel).
 * Priority: placeId -> googleMapsUri -> "Hotel Name, City" search.
 */
export function buildHotelMapsUrl({
  hotelName = "",
  city = "",
  address = "",
  placeId = "",
  googleMapsUri = ""
} = {}) {
  const name = String(hotelName || "").trim();
  const cleanCity = pickCleanCity(city, address);
  const queryText = [name, cleanCity]
    .filter((part, i, arr) => part && arr.findIndex((x) => x.toLowerCase() === part.toLowerCase()) === i)
    .join(", ");
  const query = encodeURIComponent(queryText);

  if (placeId) {
    return `https://www.google.com/maps/search/?api=1&query=${query}&query_place_id=${encodeURIComponent(placeId)}`;
  }
  if (googleMapsUri) {
    return googleMapsUri;
  }
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

/**
 * Single source of truth for the "Book on Partner Site" button.
 * LiteAPI checkout URL first, otherwise the exact Google Maps listing.
 */
export function resolveHotelBookingUrl(hotel, { partnerCheckoutUrl = "", cityName = "" } = {}) {
  const h = hotel || {};
  const checkout = partnerCheckoutUrl || h.checkoutUrl;
  if (checkout) return checkout;
  return buildHotelMapsUrl({
    hotelName: h.name,
    city: cityName,
    address: h.city,
    placeId: h.placeId,
    googleMapsUri: h.googleMapsUri
  });
}

export function generateHotelsForCity(cityQuery, curatedHotels = [], stayOptions = {}) {
  const normalized = normalizeCityLookup(cityQuery);
  const nights = Math.max(1, Number(stayOptions.nights) || 3);
  const checkIn = stayOptions.checkIn || "";
  const checkOut = stayOptions.checkOut || "";

  const enrichHotel = (h) => {
    const hash = deterministicHash(h.id || h.name);
    const perNightInr = Number(h.perNightInr) || 2850;
    const freeCancellation = h.freeCancellation !== false;
    const starCategory = resolveHotelStarCategory({
      rawStars: h.starCategory ?? h.stars,
      priceLevel: h.priceLevel,
      name: h.name,
      rating: h.rating
    });
    return {
      ...h,
      starCategory,
      reviewCount: h.reviewCount || 240 + (hash % 980),
      amenities: h.amenities || ["Free Breakfast", "Free Wi-Fi", "24/7 Support"],
      providerType: h.providerType || "google_hotels",
      providerBadge: h.providerBadge || "Verified Stay",
      offerId: h.offerId || `GHL-${10000 + (hash % 89999)}`,
      roomCategory:
        h.roomCategory ||
        `Deluxe Double Room • ${freeCancellation ? "Free Cancellation" : "Standard Policy"}`,
      freeCancellation,
      perNightInr,
      totalStayInr: perNightInr * nights,
      checkoutUrl: h.checkoutUrl || null,
      googleHotelsUrl: buildHotelMapsUrl({
        hotelName: h.name,
        city: h.city,
        placeId: h.placeId,
        googleMapsUri: h.googleMapsUri
      })
    };
  };

  if (!normalized || normalized.length < 2) {
    return curatedHotels.map(enrichHotel);
  }

  return curatedHotels
    .filter(
      (h) =>
        h.city.toLowerCase().includes(normalized) ||
        h.name.toLowerCase().includes(normalized)
    )
    .map(enrichHotel);
}

export function sortAndFilterHotels(
  hotels,
  { sortBy = "star-rating-desc", minRating = 0, starCategory = 0 } = {}
) {
  const minVal = Number(minRating) || 0;
  const starFilter = Number(starCategory) || 0;
  const filtered = hotels.filter((h) => {
    const matchesRating = Number(h.rating) >= minVal;
    const hStar = resolveHotelStarCategory({
      rawStars: h?.starCategory ?? h?.stars,
      priceLevel: h?.priceLevel,
      name: h?.name,
      rating: h?.rating
    });
    const matchesStar = !starFilter || hStar === starFilter;
    return matchesRating && matchesStar;
  });

  return [...filtered].sort((a, b) => {
    const aStats = analyzeHotelOffers(a);
    const bStats = analyzeHotelOffers(b);
    const aPrice = aStats.perNightInr ?? Infinity;
    const bPrice = bStats.perNightInr ?? Infinity;
    const aStar = aStats.starCategory;
    const bStar = bStats.starCategory;
    const aRating = Number(a.rating) || 0;
    const bRating = Number(b.rating) || 0;
    const aReviews = Number(a.reviewCount) || 0;
    const bReviews = Number(b.reviewCount) || 0;

    if (sortBy === "rating-desc") {
      return bRating - aRating || bStar - aStar || bReviews - aReviews;
    }
    if (sortBy === "reviews-desc") {
      return bReviews - aReviews || bStar - aStar || bRating - aRating;
    }
    if (sortBy === "price-asc") return aPrice - bPrice;
    if (sortBy === "price-desc") return bPrice - aPrice;
    if (sortBy === "refundable") {
      return (
        Number(bStats.freeCancellation) - Number(aStats.freeCancellation) ||
        bStar - aStar ||
        bRating - aRating ||
        bReviews - aReviews
      );
    }
    return bStar - aStar || bRating - aRating || bReviews - aReviews;
  });
}