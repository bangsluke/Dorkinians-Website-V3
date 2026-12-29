"use client";

import { useEffect, useRef, useState } from "react";
import { Loader } from "@googlemaps/js-api-loader";
import { MarkerClusterer } from "@googlemaps/markerclusterer";
import Reveal from "@/components/motion/Reveal";
import RollingNumber from "@/components/motion/RollingNumber";
import { isMotionOn, useMatchday } from "@/lib/motion/preference";
import { MapSkeleton } from "@/components/skeletons";

interface OppositionLocation {
	name: string;
	address: string;
	lat: number;
	lng: number;
	timesPlayed: number;
}

interface OppositionMapProps {
	oppositions: OppositionLocation[];
	isLoading?: boolean;
}

const defaultCenter = {
	lat: 51.5074,
	lng: -0.1278,
};

const defaultZoom = 8;

// Map ID is required for Advanced Markers
// You need to create one in Google Cloud Console: https://console.cloud.google.com/google/maps-apis/studio/maps
const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";

/** A club pin with the number of games on it: the more games, the bigger the pin. Drops in once. */
function clubPin(games: number, most: number, index: number, total: number): HTMLElement {
	const size = Math.round(24 + 22 * Math.sqrt(games / Math.max(1, most)));
	const pin = document.createElement("div");
	pin.className = `sc-pin${isMotionOn() ? " sc-pin-new" : ""}`;
	pin.style.setProperty("--i", String(index));
	pin.style.setProperty("--gap", `${Math.min(140, 1800 / Math.max(1, total))}ms`);
	pin.innerHTML = `<svg width="${size}" height="${Math.round(size * 1.3)}" viewBox="0 0 40 52"><path d="M20 51C6 30 2 26 2 19a18 18 0 0 1 36 0c0 7-4 11-18 32z" fill="${index === 0 ? "#f9ed32" : "#48c95f"}" stroke="#0b2412" stroke-width="2"/><text x="20" y="26" text-anchor="middle" font-size="18" font-weight="900" fill="#0b2412">${Number(games) || 0}</text></svg><i></i>`;
	pin.querySelector("svg")?.addEventListener("animationend", () => pin.classList.remove("sc-pin-new"));
	return pin;
}

/** Nearby pins grouped together, in club colours. */
function clubCluster(markerLibrary: google.maps.MarkerLibrary) {
	return {
		render: ({ count, position }: { count: number; position: google.maps.LatLng }) => {
			const content = document.createElement("div");
			content.style.cssText = "display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:#1c8841;border:3px solid #f9ed32;color:#fff;font:800 15px Inter,sans-serif";
			content.textContent = String(count);
			return new markerLibrary.AdvancedMarkerElement({ position, content, zIndex: 1000 + count });
		},
	};
}

function OppositionMapComponent({ oppositions, isLoading }: OppositionMapProps) {
	const matchday = useMatchday();
	const [selectedOpposition, setSelectedOpposition] = useState<OppositionLocation | null>(null);
	const [map, setMap] = useState<google.maps.Map | null>(null);
	const [infoWindow, setInfoWindow] = useState<google.maps.InfoWindow | null>(null);
	const [markerLibrary, setMarkerLibrary] = useState<google.maps.MarkerLibrary | null>(null);
	const mapRef = useRef<HTMLDivElement>(null);
	const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
	const clustererRef = useRef<MarkerClusterer | null>(null);
	const loaderRef = useRef<Loader | null>(null);

	useEffect(() => {
		const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
		if (!apiKey || !mapRef.current) return;

		// Initialize loader
		if (!loaderRef.current) {
			loaderRef.current = new Loader({
				apiKey,
				version: "weekly",
				libraries: ["marker"],
			});
		}

		// Load map and marker library
		loaderRef.current.load().then(async () => {
			if (!mapRef.current) return;

			try {
				// Import marker library for AdvancedMarkerElement
				const markerLibrary = await google.maps.importLibrary("marker") as google.maps.MarkerLibrary;
				if (markerLibrary && markerLibrary.AdvancedMarkerElement) {
					setMarkerLibrary(markerLibrary);
				} else {
					console.error("[OppositionMap] Marker library not properly loaded");
					return;
				}
			} catch (error) {
				console.error("[OppositionMap] Error loading marker library:", error);
				return;
			}

			// Validate MAP_ID for Advanced Markers
			const mapId = MAP_ID && MAP_ID !== "DEMO_MAP_ID" ? MAP_ID : undefined;
			
			const mapOptions: google.maps.MapOptions = {
				center: defaultCenter,
				zoom: defaultZoom,
				disableDefaultUI: false,
				zoomControl: true,
				streetViewControl: false,
				fullscreenControl: true,
			};

			// Only add mapId if it's valid (Advanced Markers require a valid map ID)
			// When mapId is present, styles must be controlled via cloud console, not via styles property
			if (mapId) {
				mapOptions.mapId = mapId;
			} else {
				// Only set styles when mapId is not present (styles are controlled via cloud console when mapId exists)
				mapOptions.styles = [
					{
						featureType: "all",
						elementType: "labels.text.fill",
						stylers: [{ color: "#ffffff" }],
					},
					{
						featureType: "all",
						elementType: "labels.text.stroke",
						stylers: [{ color: "#000000" }, { visibility: "on" }],
					},
					{
						featureType: "landscape",
						elementType: "geometry.fill",
						stylers: [{ color: "#1a1a1a" }],
					},
					{
						featureType: "water",
						elementType: "geometry.fill",
						stylers: [{ color: "#2d2d2d" }],
					},
				];
			}

			const newMap = new google.maps.Map(mapRef.current, mapOptions);

			setMap(newMap);
			setInfoWindow(new google.maps.InfoWindow());
		});
	}, []);

	// Pins wait for the map to be on screen before they drop
	useEffect(() => {
		const el = mapRef.current;
		if (!el || typeof IntersectionObserver === "undefined") return;
		const seen = new IntersectionObserver(
			([e]) => {
				if (!e.isIntersecting) return;
				el.classList.add("sc-map-seen");
				seen.disconnect();
			},
			{ threshold: 0.4 },
		);
		seen.observe(el);
		return () => seen.disconnect();
	}, [map]);

	useEffect(() => {
		if (!map || oppositions.length === 0 || !markerLibrary) return;

		// Verify AdvancedMarkerElement is available and is a constructor
		if (!markerLibrary.AdvancedMarkerElement || typeof markerLibrary.AdvancedMarkerElement !== 'function') {
			console.error("[OppositionMap] AdvancedMarkerElement not available or not a constructor in marker library", markerLibrary);
			return;
		}

		// Ensure map is fully initialized
		if (!mapRef.current) {
			console.warn("[OppositionMap] Map not fully initialized");
			return;
		}

		// Check if map has a valid mapId (required for Advanced Markers)
		const mapId = (map as any).mapId;
		if (!mapId || mapId === "DEMO_MAP_ID") {
			console.warn("[OppositionMap] Map does not have a valid mapId, Advanced Markers may not work. Please configure NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID");
			// Continue anyway, but markers might fail
		}

		// Small delay to ensure map is fully ready
		const timeoutId = setTimeout(() => {
			try {
				// Clear existing markers
				markersRef.current.forEach((marker) => {
					if (marker) {
						marker.map = null;
					}
				});
				markersRef.current = [];

				if (clustererRef.current) {
					clustererRef.current.clearMarkers();
				}

				const most = Math.max(...oppositions.map((o) => o.timesPlayed || 0));
				// Create Advanced Markers for each opposition
				const markers = oppositions.map((opposition, index) => {
					try {
						// Validate position values
						if (typeof opposition.lat !== 'number' || typeof opposition.lng !== 'number' || 
							isNaN(opposition.lat) || isNaN(opposition.lng)) {
							console.warn("[OppositionMap] Invalid position for opposition:", opposition);
							return null;
						}

						// Ensure map is ready and marker library is valid
						if (!map || !markerLibrary || !markerLibrary.AdvancedMarkerElement) {
							console.warn("[OppositionMap] Map or marker library not ready");
							return null;
						}

						// Create position object (use plain object for compatibility)
						const position = { lat: opposition.lat, lng: opposition.lng };
						
						// Only create AdvancedMarker if mapId is set, otherwise fallback to regular markers
						const markerOptions: google.maps.AdvancedMarkerElementOptions = {
							position: position,
							map: map,
							title: opposition.name || 'Unknown',
							...(matchday ? { content: clubPin(opposition.timesPlayed, most, index, oppositions.length) } : {}),
						};

						const marker = new markerLibrary.AdvancedMarkerElement(markerOptions);

						if (marker && marker.addListener) {
							marker.addListener("click", () => {
								setSelectedOpposition(opposition);
								if (infoWindow) {
									const content = `
										<div style="padding: 8px; color: #000;">
											<h4 style="font-weight: 600; font-size: 14px; margin-bottom: 4px;">${opposition.name}</h4>
											<p style="font-size: 12px; color: #666; margin-bottom: 4px;">${opposition.address}</p>
											<p style="font-size: 12px; color: #888;">Played ${opposition.timesPlayed} time${opposition.timesPlayed !== 1 ? "s" : ""}</p>
										</div>
									`;
									infoWindow.setContent(content);
									infoWindow.open(map, marker);
								}
							});
						}

						return marker;
					} catch (error) {
						console.error("[OppositionMap] Error creating marker:", error, opposition);
						return null;
					}
				}).filter((marker): marker is google.maps.marker.AdvancedMarkerElement => marker !== null);

				markersRef.current = markers;

				// Create clusterer with Advanced Markers
				if (markers.length > 0) {
					clustererRef.current = new MarkerClusterer({
						map,
						markers,
						...(matchday ? { renderer: clubCluster(markerLibrary) } : {}),
					});
				}

				// Fit bounds to show all markers
				if (markers.length > 0) {
					const bounds = new google.maps.LatLngBounds();
					markers.forEach((marker) => {
						if (marker && marker.position) {
							const pos = marker.position;
							if (pos) {
								bounds.extend(pos);
							}
						}
					});
					map.fitBounds(bounds);
				}
			} catch (error) {
				console.error("[OppositionMap] Error creating markers:", error);
			}
		}, 100); // Small delay to ensure map is ready

		return () => {
			clearTimeout(timeoutId);
		};
	}, [map, oppositions, infoWindow, markerLibrary, matchday]);

	if (isLoading) {
		return (
			<MapSkeleton />
		);
	}

	if (oppositions.length === 0) {
		return null;
	}

	const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

	if (!apiKey) {
		return (
			<div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 md:p-6">
				<h3 className="section-title text-white font-semibold text-sm md:text-base mb-4">Opposition Locations</h3>
				<div className="text-white/60 text-sm">
					Google Maps API key is not configured. Please add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to your environment variables.
				</div>
			</div>
		);
	}

	const topOpponent = oppositions.length > 0 ? oppositions[0] : null;

	return (
		<div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 md:p-6">
			<h3 className="section-title text-white font-semibold text-sm md:text-base mb-4">Opposition Locations</h3>
			{topOpponent && (
				<div className="mb-4">
					<p className="text-white text-sm mb-2">Most played against opposition:</p>
					<p className="text-white/80 text-sm">{topOpponent.name} ({topOpponent.timesPlayed} matches played)</p>
				</div>
			)}
			{matchday ? (
				<Reveal playKey={`opponents:${oppositions.length}`} className="mb-3 text-center text-white">
					<RollingNumber value={oppositions.length} className="sc-big text-2xl text-dorkinians-yellow" /> different {oppositions.length === 1 ? "opponent" : "opponents"}
				</Reveal>
			) : null}
			<div ref={mapRef} style={{ width: "100%", height: "320px" }} className="rounded-lg overflow-hidden" />
		</div>
	);
}

export default OppositionMapComponent;

