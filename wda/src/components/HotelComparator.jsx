import React, { useEffect, useState } from "react";
import {
  analyzeHotelOffers,
  formatStarCategoryLabel,
  resolveHotelBookingUrl,
  sortAndFilterHotels
} from "../utils/travelLogic";
import {
  buildGoogleHotelsUrl,
  fetchLiveHotels,
  getHotelArchitecturePhoto,
  prebookLiteApiOffer
} from "../services/api-service";
import LocationSearchInput from "./LocationSearchInput";

function formatOfferRef(offerId) {
  const raw = String(offerId || "").trim();
  if (!raw) return "N/A";
  return raw.length > 12 ? `${raw.slice(0, 12)}...` : raw;
}

function formatIsoOffsetDays(days) {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

function computeStayNights(checkIn, checkOut) {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
  return Number.isFinite(diff) && diff >= 1 ? diff : 1;
}

export default function HotelComparator({
  hotels = [],
  knownCities = [],
  activeCity = "",
  selectedCity = null,
  onCityChange,
  onSelectGlobalCity,
  apiConfig = {}
}) {
  const [cityInput, setCityInput] = useState(activeCity || "Jaipur");
  const [checkIn, setCheckIn] = useState(() => formatIsoOffsetDays(7));
  const [checkOut, setCheckOut] = useState(() => formatIsoOffsetDays(10));
  const [guests, setGuests] = useState(2);
  const [sortBy, setSortBy] = useState("star-rating-desc");
  const [selectedStar, setSelectedStar] = useState(0);
  const [minRating, setMinRating] = useState(0);

  const [liveHotels, setLiveHotels] = useState([]);
  const [resolvedLocation, setResolvedLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedHotelModal, setSelectedHotelModal] = useState(null);
  const [partnerCheckoutUrl, setPartnerCheckoutUrl] = useState("");

  useEffect(() => {
    if (!selectedHotelModal) return undefined;
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        setSelectedHotelModal(null);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [selectedHotelModal]);

  useEffect(() => {
    if (activeCity && activeCity !== cityInput) {
      setCityInput(activeCity);
    }
  }, [activeCity]);

  const queryCity = cityInput.trim() || "Jaipur";
  const nights = computeStayNights(checkIn, checkOut);

  const matchedSelectedCity =
    selectedCity &&
      (selectedCity.city || selectedCity.name || "").trim().toLowerCase() === queryCity.toLowerCase()
      ? selectedCity
      : null;

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsLoading(true);
      fetchLiveHotels({
        cityName: queryCity,
        lat: matchedSelectedCity?.lat ?? null,
        lng: matchedSelectedCity?.lng ?? null,
        knownCities,
        curatedHotels: hotels,
        checkIn,
        checkOut,
        guests,
        nights,
        config: apiConfig,
        signal: controller.signal
      })
        .then((result) => {
          if (controller.signal.aborted) return;
          setLiveHotels(result.hotels || []);
          setResolvedLocation(result.location || null);
          setIsLoading(false);
        })
        .catch((err) => {
          if (err?.name === "AbortError") return;
          setIsLoading(false);
        });
    }, 240);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    queryCity,
    matchedSelectedCity?.lat,
    matchedSelectedCity?.lng,
    checkIn,
    checkOut,
    guests,
    nights,
    apiConfig.amadeusClientId,
    apiConfig.amadeusClientSecret,
    apiConfig.amadeusBearerToken,
    apiConfig.liteApiKey,
    apiConfig.googlePlacesKey,
    apiConfig.geoapifyKey
  ]);

  const displayedHotels = sortAndFilterHotels(liveHotels, {
    sortBy,
    minRating,
    starCategory: selectedStar
  });

  const handleOpenHotelDetails = (hotel, fallbackPhoto) => {
    setPartnerCheckoutUrl(hotel.checkoutUrl || "");
    setSelectedHotelModal({ hotel, fallbackPhoto });

    if (hotel.providerType === "liteapi" && apiConfig.liteApiKey && !hotel.checkoutUrl) {
      prebookLiteApiOffer({
        offerId: hotel.offerId,
        liteApiKey: apiConfig.liteApiKey
      }).then((prebookData) => {
        if (prebookData?.checkoutUrl) {
          setPartnerCheckoutUrl(prebookData.checkoutUrl);
        }
      });
    }
  };

  return (
    <section id="hotels" className="gt-section">
      <div className="container">
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <span className="gt-section-kicker">Verified Stays &amp; Booking</span>
            <h2 className="fw-bold mb-1">
              {queryCity ? `Hotels in ${resolvedLocation?.cityName || queryCity}` : "Explore Verified Stays"}
            </h2>
            <p className="text-secondary mb-0">
              Browse verified hotels, room categories, amenities, and direct booking options.
            </p>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <span className="badge rounded-pill text-bg-primary px-3 py-2" data-testid="hotel-count-badge">
              {displayedHotels.length} Propert{displayedHotels.length === 1 ? "y" : "ies"}
            </span>
          </div>
        </div>

        <div className="card gt-surface-card p-3 p-md-4 mb-4">
          <div className="row g-3 align-items-end">
            <div className="col-12 col-md-4">
              <label htmlFor="hotel-city-search" className="form-label small fw-semibold mb-1">
                Destination Indian City
              </label>
              <LocationSearchInput
                mode="city"
                size="md"
                inputId="hotel-city-search"
                items={knownCities}
                selectedValue={{ name: cityInput, city: cityInput }}
                onInputChange={(val) => {
                  setCityInput(val);
                  if (onCityChange) onCityChange(val);
                }}
                onSelect={(cityObj) => {
                  const chosenName = cityObj?.city || cityObj?.name || "";
                  setCityInput(chosenName);
                  if (onCityChange) onCityChange(chosenName);
                  if (onSelectGlobalCity && cityObj) onSelectGlobalCity(cityObj);
                }}
                placeholder="Type any Indian city (e.g. Mumbai, Jaipur, Manali)..."
                ariaLabel="Destination Indian City"
              />
            </div>

            <div className="col-6 col-md-2">
              <label htmlFor="hotel-checkin" className="form-label small fw-semibold mb-1">
                Check-In
              </label>
              <input
                id="hotel-checkin"
                type="date"
                className="form-control"
                value={checkIn}
                onChange={(e) => {
                  const nextIn = e.target.value;
                  setCheckIn(nextIn);
                  if (nextIn >= checkOut) {
                    const nextOut = new Date(nextIn);
                    nextOut.setDate(nextOut.getDate() + 1);
                    setCheckOut(nextOut.toISOString().slice(0, 10));
                  }
                }}
              />
            </div>

            <div className="col-6 col-md-2">
              <label htmlFor="hotel-checkout" className="form-label small fw-semibold mb-1">
                Check-Out ({nights}N)
              </label>
              <input
                id="hotel-checkout"
                type="date"
                className="form-control"
                min={checkIn}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
              />
            </div>

            <div className="col-6 col-md-2">
              <label htmlFor="hotel-guests" className="form-label small fw-semibold mb-1">
                Guests
              </label>
              <select
                id="hotel-guests"
                className="form-select"
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value) || 2)}
              >
                <option value={1}>1 Guest</option>
                <option value={2}>2 Guests</option>
                <option value={3}>3 Guests</option>
                <option value={4}>4 Guests</option>
              </select>
            </div>

            <div className="col-6 col-md-2">
              <label htmlFor="hotel-sort-select" className="form-label small fw-semibold mb-1">
                Sort By
              </label>
              <select
                id="hotel-sort-select"
                className="form-select"
                data-testid="hotel-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="star-rating-desc">Star Category &amp; Rating</option>
                <option value="rating-desc">Highest Guest Rating</option>
                <option value="reviews-desc">Most Reviewed</option>
                <option value="refundable">Free Cancellation First</option>
              </select>
            </div>

            <div className="col-12 d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2 border-top">
              <div className="d-flex flex-wrap gap-1 align-items-center" role="group" aria-label="Filter by star category">
                {[
                  { label: "All Stars", value: 0 },
                  { label: "5-Star", value: 5 },
                  { label: "4-Star", value: 4 },
                  { label: "3-Star", value: 3 }
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    className={`btn btn-sm rounded-pill ${selectedStar === opt.value ? "gt-btn-primary" : "btn-outline-secondary"
                      }`}
                    onClick={() => setSelectedStar(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="d-flex flex-wrap gap-1 align-items-center" role="group" aria-label="Filter by guest rating">
                {[
                  { label: "All Ratings", value: 0 },
                  { label: "4.5★+", value: 4.5 },
                  { label: "4.0★+", value: 4.0 }
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    className={`btn btn-sm rounded-pill ${minRating === opt.value ? "gt-btn-primary" : "btn-outline-secondary"
                      }`}
                    onClick={() => setMinRating(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary mb-2" role="status" aria-hidden="true"></div>
            <div className="small text-secondary fw-semibold">
              Querying live hotel rates for {queryCity} ({nights} night{nights > 1 ? "s" : ""})...
            </div>
          </div>
        ) : displayedHotels.length === 0 ? (
          <div className="alert alert-info text-center py-4" role="status" data-testid="no-hotels-msg">
            <div className="mb-2">
              No hotels match the selected criteria in <strong>{queryCity}</strong>.
            </div>
            <div className="d-flex flex-wrap justify-content-center gap-2">
              <button
                type="button"
                className="btn btn-sm gt-btn-primary"
                onClick={() => {
                  setMinRating(0);
                  setSelectedStar(0);
                }}
              >
                Reset Filters
              </button>
              <a
                href={buildGoogleHotelsUrl({
                  hotelName: "hotels",
                  city: queryCity
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-outline-primary"
              >
                Search Stays in {queryCity} ↗
              </a>
            </div>
          </div>
        ) : (
          <div className="row g-4" data-testid="hotels-grid">
            {displayedHotels.map((hotel, idx) => {
              const stats = analyzeHotelOffers(hotel);
              if (!stats.perNightInr) return null;

              const badgeTone =
                hotel.providerType === "amadeus"
                  ? "text-bg-success"
                  : hotel.providerType === "liteapi"
                    ? "text-bg-primary"
                    : "text-bg-info";

              const fallbackPhoto = getHotelArchitecturePhoto(idx);
              const cardPhoto = hotel.image || fallbackPhoto;

              return (
                <div key={hotel.id} className="col-12 col-md-6 col-lg-4">
                  <article className="card h-100 gt-surface-card overflow-hidden" data-testid={`hotel-card-${hotel.id}`}>
                    <img
                      src={cardPhoto}
                      alt={hotel.name}
                      className="card-img-top"
                      style={{ height: "180px", objectFit: "cover" }}
                      loading="lazy"
                      onError={(e) => {
                        if (!e.currentTarget.dataset.fallbackApplied) {
                          e.currentTarget.dataset.fallbackApplied = "1";
                          e.currentTarget.src = fallbackPhoto;
                        }
                      }}
                    />

                    <div className="card-body d-flex flex-column">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                        <div className="d-flex flex-wrap align-items-center gap-1">
                          <span className={`badge ${badgeTone}`} data-testid={`hotel-provider-${hotel.id}`}>
                            {stats.providerBadge}
                          </span>
                          <span className="badge text-bg-secondary" data-testid={`hotel-stars-${hotel.id}`}>
                            {formatStarCategoryLabel(stats.starCategory)}
                          </span>
                        </div>
                        <span className="badge text-bg-warning">
                          ★ {Number(hotel.rating).toFixed(1)} ({hotel.reviewCount})
                        </span>
                      </div>

                      <h5 className="card-title fw-bold mb-1">{hotel.name}</h5>
                      <small className="text-secondary d-block mb-2">{hotel.city}</small>

                      <div
                        className="p-2 rounded border small mb-2"
                        style={{ backgroundColor: "var(--gt-surface-muted)" }}
                      >
                        <div className="fw-semibold">{stats.roomCategory}</div>
                        <div
                          className="text-secondary font-monospace text-truncate"
                          style={{ fontSize: "0.75rem" }}
                          title={String(hotel.offerId || "")}
                          data-testid={`hotel-offer-ref-${hotel.id}`}
                        >
                          Offer Ref: {formatOfferRef(hotel.offerId)}
                        </div>
                      </div>

                      {Array.isArray(hotel.amenities) && hotel.amenities.length > 0 && (
                        <div className="d-flex flex-wrap gap-1 mb-3">
                          {hotel.amenities.map((perk) => (
                            <span key={perk} className="gt-nearby-pill">
                              {perk}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="d-grid gap-2 mt-auto pt-2">
                        <button
                          type="button"
                          className="btn gt-btn-primary w-100"
                          onClick={() => handleOpenHotelDetails(hotel, fallbackPhoto)}
                          data-testid={`book-hotel-${hotel.id}`}
                        >
                          View Details &amp; Book &rarr;
                        </button>
                      </div>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {selectedHotelModal && (() => {
        const { hotel, fallbackPhoto } = selectedHotelModal;
        const stats = analyzeHotelOffers(hotel);
        const modalLat = Number(hotel.lat ?? resolvedLocation?.lat);
        const modalLng = Number(hotel.lng ?? resolvedLocation?.lng);
        const hasCoords = Number.isFinite(modalLat) && Number.isFinite(modalLng);
        const osmUrl = hasCoords
          ? `https://www.openstreetmap.org/?mlat=${modalLat}&mlon=${modalLng}#map=15/${modalLat}/${modalLng}`
          : `https://www.openstreetmap.org/search?query=${encodeURIComponent(`${hotel.name} ${hotel.city}`)}`;
        const externalBookUrl = resolveHotelBookingUrl(hotel, {
          partnerCheckoutUrl,
          cityName: resolvedLocation?.cityName || queryCity
        });

        return (
          <>
            <div
              className="modal fade show d-block"
              id="hotelDetailsModal"
              tabIndex="-1"
              role="dialog"
              aria-modal="true"
              aria-labelledby="hotelDetailsModalLabel"
              onClick={(e) => {
                if (e.target === e.currentTarget) setSelectedHotelModal(null);
              }}
            >
              <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-lg">
                <div className="modal-content gt-surface-card border">
                  <div className="modal-header border-bottom">
                    <div>
                      <div className="d-flex flex-wrap align-items-center gap-1 mb-1">
                        <span className="badge text-bg-primary">{stats.providerBadge}</span>
                        <span className="badge text-bg-secondary">
                          {formatStarCategoryLabel(stats.starCategory)}
                        </span>
                      </div>
                      <h5 className="modal-title fw-bold mb-0" id="hotelDetailsModalLabel">
                        {hotel.name}
                      </h5>
                    </div>
                    <button
                      type="button"
                      className="btn-close"
                      aria-label="Close hotel details"
                      onClick={() => setSelectedHotelModal(null)}
                    ></button>
                  </div>

                  <div className="modal-body d-flex flex-column gap-3">
                    <img
                      src={hotel.image || fallbackPhoto}
                      alt={hotel.name}
                      className="rounded w-100"
                      style={{ height: "200px", objectFit: "cover" }}
                      onError={(e) => {
                        if (!e.currentTarget.dataset.fallbackApplied) {
                          e.currentTarget.dataset.fallbackApplied = "1";
                          e.currentTarget.src = fallbackPhoto;
                        }
                      }}
                    />

                    <div className="row g-3 small">
                      <div className="col-12 col-md-7">
                        <div className="fw-semibold text-secondary">Address</div>
                        <div className="fw-bold">{hotel.city}</div>
                      </div>
                      <div className="col-12 col-md-5 text-md-end">
                        <div className="fw-semibold text-secondary">Guest Rating</div>
                        <span className="badge text-bg-warning fs-6">
                          ★ {Number(hotel.rating || 4.4).toFixed(1)} ({hotel.reviewCount || 120} reviews)
                        </span>
                      </div>
                    </div>

                    <div
                      className="p-3 rounded border small"
                      style={{ backgroundColor: "var(--gt-surface-muted)" }}
                    >
                      <div className="row g-2">
                        <div className="col-12 col-sm-6">
                          <span className="text-secondary d-block">Room Category</span>
                          <strong>{stats.roomCategory}</strong>
                        </div>
                        <div className="col-12 col-sm-6">
                          <span className="text-secondary d-block">Offer Reference ID</span>
                          <strong className="font-monospace d-block text-truncate" title={String(hotel.offerId || "")}>
                            {formatOfferRef(hotel.offerId)}
                          </strong>
                        </div>
                        <div className="col-12 col-sm-6">
                          <span className="text-secondary d-block">Cancellation Policy</span>
                          <strong>
                            {stats.freeCancellation
                              ? "Free Cancellation Available"
                              : "Standard Cancellation Applies"}
                          </strong>
                        </div>
                        <div className="col-12 col-sm-6">
                          <span className="text-secondary d-block">Check-In &amp; Check-Out Policy</span>
                          <strong>Check-in 2:00 PM &bull; Check-out 11:00 AM</strong>
                        </div>
                        <div className="col-6 col-sm-4">
                          <span className="text-secondary d-block">Selected Check-In</span>
                          <strong>{checkIn}</strong>
                        </div>
                        <div className="col-6 col-sm-4">
                          <span className="text-secondary d-block">Selected Check-Out</span>
                          <strong>{checkOut} ({nights}N)</strong>
                        </div>
                        <div className="col-12 col-sm-4">
                          <span className="text-secondary d-block">Guests</span>
                          <strong>{guests} Guest{guests > 1 ? "s" : ""}</strong>
                        </div>
                      </div>
                    </div>

                    {Array.isArray(hotel.amenities) && hotel.amenities.length > 0 && (
                      <div>
                        <div className="small fw-semibold text-secondary mb-1">Property Amenities</div>
                        <div className="d-flex flex-wrap gap-1">
                          {hotel.amenities.map((perk) => (
                            <span key={perk} className="gt-nearby-pill">
                              {perk}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-2 px-3 rounded border small">
                      <div>
                        <span className="text-secondary">Coordinates: </span>
                        <strong>
                          {hasCoords
                            ? `${modalLat.toFixed(4)}°N, ${modalLng.toFixed(4)}°E`
                            : resolvedLocation
                              ? `${resolvedLocation.lat.toFixed(4)}°N, ${resolvedLocation.lng.toFixed(4)}°E`
                              : hotel.city}
                        </strong>
                      </div>
                      <a
                        href={osmUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm btn-outline-primary py-0 px-2"
                      >
                        Open Location Map ↗
                      </a>
                    </div>
                  </div>

                  <div className="modal-footer border-top d-flex flex-wrap justify-content-end gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => setSelectedHotelModal(null)}
                    >
                      Close
                    </button>
                    {hotel.websiteUri && (
                      <a
                        href={hotel.websiteUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm btn-outline-primary"
                      >
                        Official Website ↗
                      </a>
                    )}
                    <a
                      href={externalBookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm gt-btn-primary"
                      data-testid="modal-book-partner-btn"
                    >
                      Book on Partner Site ↗
                    </a>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-backdrop fade show" onClick={() => setSelectedHotelModal(null)}></div>
          </>
        );
      })()}
    </section>
  );
}