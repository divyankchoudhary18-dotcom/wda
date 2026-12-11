# GoTrip (by Smart Travel)

GoTrip is a responsive web app for planning trips across any city or town in India. Built with React 18, Bootstrap 5, Leaflet, and Vite, it brings together city search, real-time tourist attractions, landmark photos, an interactive map, live weather, local bus stops, a 1–20 day itinerary planner, hotel search, a saved wishlist, and one-tap emergency contacts—all with built-in offline fallbacks so the app keeps working even without live API access.

---

## Key Features

### 1. Hero & Navigation 
* **Adaptive Navbar:** Starts transparent over the hero banner and transitions into a frosted glass header as you scroll down.
* **Pan-India Search:** Search any Indian city or town right from the hero section, with quick actions to explore attractions, compare hotels, or build an itinerary.
* **Featured Destinations:** One-click launch cards for popular spots like Jaipur, Manali, and South Goa.
* **Theme & Wishlist Controls:** Switch between Light and Dark modes and open the slide-over Wishlist drawer with a live item counter.

### 2. Destination & Attractions Explorer =
* **Search Any City in India:** Uses Geoapify Autocomplete to find cities and towns across India, falling back smoothly to a curated city list, Open-Meteo, and OpenStreetMap.
* **Curated & Live Attractions:** Combines 21 curated cities and 87 landmarks with up to 20 live attractions per searched city via the Geoapify Places API.
* **Smart Landmark Photos:** Lazy-loads accurate photos as you scroll using a fallback chain: Wikipedia → Wikimedia Commons → Google Places → Unsplash → clean SVG placeholder.
* **Filters & Quick Actions:** Filter by category (*All*, *Beach*, *Heritage*, *Adventure*) or max budget (₹500–₹5,000), browse paginated cards, save to your Wishlist, or add spots directly to Days 1–20.

### 3. Interactive Map & Live Weather
* **Interactive Leaflet Map:** Displays OpenStreetMap tiles, clickable attraction pins, custom popups, live search, coordinates readout, external map links, and one-click **+ Add to Trip** buttons.
* **Live Weather & Climate Guide:** Fetches real-time temperature, wind speed, and weather conditions from Open-Meteo for your selected city, with offline seasonal tips as a backup.

### 4. Local Bus & Commute Finder
* **Bus Terminals & Tips:** Lists main bus terminals with direct OpenStreetMap links and local commute tips for the selected city.
* **Nearby Bus Stops:** Finds nearby public transit stops via OpenStreetMap Overpass, showing walking distance in meters and estimated walk time.

### 5. Fatigue-Aware 1–20 Day Itinerary Builder 
* **Flexible Trip Length:** Plan trips from 1 to 20 days. New day tabs appear automatically as you extend your trip or add activities to later days.
* **Daily Fatigue Meter:** Tracks daily walking intensity (0–100) with a color-coded progress bar:
  * **Light Pace** (less than 30 pts)
  * **Green Zone** (30–75 pts)
  * **High Fatigue Warning** (greater than 80 pts) — suggests low-fatigue, relaxing spots to balance out heavy days.
* **Easy Schedule Editing:** Add places, reorder stops (`↑` / `↓`), remove items (`✕`), track daily and total trip costs (₹), and save progress automatically in `localStorage`.

### 6. Hotel Search & Details 
* **Real Hotel Discovery:** Fetches properties for any searched city using Google Places, Geoapify + Unsplash, and OpenStreetMap Overpass (with optional LiteAPI/Amadeus support and offline data).
* **Smart Star Tiers & Sorting:** Automatically groups stays into 5-Star, 4-Star, 3-Star, and 2-Star tiers using explicit tags, price levels, and major hospitality brand names (Taj, Oberoi, Marriott, ITC, Hyatt, Radisson, Novotel, etc.). Sort by star tier, guest rating, review count, or free cancellation.
* **Filters & Details Modal:** Filter by star rating, guest score (`4.5★+`, `4.0★+`), check-in/out dates, and guest count. Click any hotel to view photos, amenities, policies, map coordinates, and a partner booking link.

### 7. Emergency SOS & Medical Aid 
* **One-Tap Helplines:** Instant `tel:` call buttons for **112** (Police SOS), **108** (Ambulance), and **1363** (Tourist Helpline).
* **Nearby Hospitals & Police:** Finds the closest medical centers and police stations around your selected city with distance in kilometers and OpenStreetMap links.

### 8. Wishlist & Cross-App Sync 
* **Saved Wishlist Drawer:** Review saved attractions in a slide-over panel, move them straight into your active itinerary day, or remove them anytime.
* **Global City Sync:** Selecting a city anywhere in the app instantly updates the map, attractions, weather, bus stops, hotels, and emergency contacts across all sections.

---

## Tech Stack

* **Frontend:** React 18.3.1
* **Styling:** Bootstrap 5.3.3 + custom CSS variables with Light/Dark theme support
* **Maps:** Leaflet 1.9.4 + OpenStreetMap
* **Build Tool:** Vite 5.4.11

---

## External APIs & Offline Fallbacks

| Feature | Primary API | Offline / Static Fallback |
| :--- | :--- | :--- |
| **City Search** | Geoapify Address Autocomplete | 21 curated cities, Open-Meteo, OSM Nominatim |
| **Attractions** | Geoapify Places API (25 km radius) | 87 curated Indian landmarks |
| **Landmark Photos** | Wikipedia → Wikimedia → Google Places → Unsplash | Curated photo URLs & inline SVG fallback |
| **Weather** | Open-Meteo Forecast API | Static seasonal climate guide |
| **Bus Stops & SOS** | OpenStreetMap Overpass API | Curated local stops & OSM links |
| **Hotels & Photos** | Google Places, Geoapify + Unsplash, OSM Overpass | Curated hotel dataset|

---

## Project Structure

```text
wda/wda/
├── index.html
├── package.json
├── vite.config.js
├── public/
│   ├── favicon.svg
│   └── images/
│       ├── gotrip-logo.jpg
│       └── gotrip-logo.svg
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── components/
    │   ├── CommuteAndScamGuard.jsx
    │   ├── DestinationExplorer.jsx
    │   ├── DestinationMap.jsx
    │   ├── HeroSection.jsx
    │   ├── HotelComparator.jsx
    │   ├── ItineraryPlanner.jsx
    │   ├── LocationSearchInput.jsx
    │   ├── Navbar.jsx
    │   ├── SeasonalWeather.jsx
    │   ├── WalletAndSosPass.jsx
    │   └── WishlistOffcanvas.jsx
    ├── data/
    │   ├── destinations.js
    │   ├── hotels.js
    │   ├── tariffs.js
    │   └── weather.js
    ├── services/
    │   └── api-service.js
    ├── styles/
    │   └── theme.css
    └── utils/
        ├── landmarkImages.js
        └── travelLogic.js
```

---

## Getting Started

### Prerequisites
* **Node.js** 18.0.0 or higher
* **npm** 9.0.0 or higher

### Setup & Run
1. Go to the app directory:
   ```bash
   cd wda/wda
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open the localhost link in your browser.

### Build for Production
```bash
npm run build
npm run preview
```

---

## Browser Storage Keys
* `gotrip_wishlist_v2` — Saves your bookmarked Wishlist attractions in `localStorage`.
* `gotrip_itinerary_v2` — Saves your Day 1–20 itinerary schedule in `localStorage`.