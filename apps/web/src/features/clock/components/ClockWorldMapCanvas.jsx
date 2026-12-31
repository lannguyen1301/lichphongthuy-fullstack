"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  WORLD_MAP_HEIGHT,
  WORLD_MAP_URL,
  WORLD_MAP_WIDTH,
  collectCountryAliases,
  projectLatLonToWorldSvg,
} from "../utils/clockUtils.js";

let cachedWorldSvgTextPromise = null;

function fetchWorldSvgText() {
  if (!cachedWorldSvgTextPromise) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 10000) : null;
    cachedWorldSvgTextPromise = fetch(
      WORLD_MAP_URL,
      controller ? { signal: controller.signal } : undefined
    )
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .catch((err) => {
        cachedWorldSvgTextPromise = null;
        throw err;
      })
      .finally(() => {
        if (timer) clearTimeout(timer);
      });
  }
  return cachedWorldSvgTextPromise;
}

/**
 * Bản đồ thế giới SVG động (SimpleMaps Robinson 2000x857):
 * - Chỉ nạp và gắn SVG bên trong `useEffect` sau khi mount để khớp 100% HTML SSR.
 * - Tô sáng quốc gia (`path[data-active="true"]`), pan/zoom mượt né cụm số đồng hồ và ghim chấm đỏ radar.
 */
export function ClockWorldMapCanvas({ activeCity }) {
  const mapBgRef = useRef(null);
  const canvasRef = useRef(null);
  const svgRef = useRef(null);
  const pinRef = useRef(null);
  const hasInitialFocusedRef = useRef(false);
  const latestCityRef = useRef(activeCity);

  latestCityRef.current = activeCity;

  const highlightCountry = useCallback((city) => {
    const svg = svgRef.current;
    if (!svg || !city) return;

    svg
      .querySelectorAll('path[data-active="true"]')
      .forEach((pathEl) => pathEl.removeAttribute("data-active"));

    const aliases = collectCountryAliases(city);
    if (!aliases.length) return;

    svg.querySelectorAll("path").forEach((pathEl) => {
      const pId = (pathEl.getAttribute("id") || "").trim().toLowerCase();
      const pName = (pathEl.getAttribute("name") || "").trim().toLowerCase();
      const pClass = (pathEl.getAttribute("class") || "").trim().toLowerCase();

      if (aliases.includes(pId) || aliases.includes(pName) || aliases.includes(pClass)) {
        pathEl.setAttribute("data-active", "true");
      }
    });
  }, []);

  const focusMapOnCity = useCallback((city, instant = false) => {
    const mapBg = mapBgRef.current;
    const canvas = canvasRef.current;
    const svg = svgRef.current;
    const pin = pinRef.current;
    if (!mapBg || !canvas || !svg || !pin || !city) return;

    const stageW = mapBg.clientWidth;
    const stageH = mapBg.clientHeight;
    if (!stageW || !stageH) {
      requestAnimationFrame(() => focusMapOnCity(city, instant));
      return;
    }

    const { x, y } = projectLatLonToWorldSvg(city.lat, city.lon);

    const isMobile = stageW < 640;
    const zoom = isMobile ? 1.45 : 1.75;
    const baseScale = Math.max(stageW / WORLD_MAP_WIDTH, stageH / WORLD_MAP_HEIGHT);
    const scale = baseScale * zoom;

    let targetX;
    let targetY;

    if (isMobile) {
      targetX = stageW * 0.5;
      targetY = stageH * 0.22;
    } else {
      const placeOnRight = x >= 1150;
      const edgeRatio = stageW >= 1024 ? 0.14 : 0.17;
      targetX = stageW * (placeOnRight ? 1 - edgeRatio : edgeRatio);
      targetY = stageH * 0.48;
    }

    const scaledW = WORLD_MAP_WIDTH * scale;
    const scaledH = WORLD_MAP_HEIGHT * scale;

    const minTx = Math.min(0, stageW - scaledW);
    const minTy = Math.min(0, stageH - scaledH);

    const tx = Math.min(0, Math.max(minTx, targetX - x * scale));
    const ty = Math.min(0, Math.max(minTy, targetY - y * scale));

    const pinScale = Math.max(0.7, Math.min(1.15, 1 / scale));
    pin.setAttribute(
      "transform",
      `translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${pinScale.toFixed(3)})`
    );
    pin.style.opacity = "1";

    if (instant) {
      canvas.classList.add("is-instant");
    } else {
      canvas.classList.remove("is-instant");
    }

    canvas.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;

    if (instant) {
      requestAnimationFrame(() => {
        canvas.classList.remove("is-instant");
      });
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    fetchWorldSvgText()
      .then((svgText) => {
        if (isCancelled || !canvasRef.current) return;

        const parser = new DOMParser();
        const doc = parser.parseFromString(svgText, "image/svg+xml");
        const svg = doc.querySelector("svg");
        if (!svg) return;

        svg.removeAttribute("viewbox");
        svg.setAttribute("viewBox", `0 0 ${WORLD_MAP_WIDTH} ${WORLD_MAP_HEIGHT}`);
        svg.removeAttribute("width");
        svg.removeAttribute("height");
        svg.removeAttribute("fill");
        svg.removeAttribute("stroke");
        svg.removeAttribute("stroke-width");
        svg.classList.add("clock-hero__world-svg");

        const SVG_NS = "http://www.w3.org/2000/svg";
        const pinGroup = document.createElementNS(SVG_NS, "g");
        pinGroup.setAttribute("class", "clock-hero__world-pin");
        pinGroup.style.opacity = "0";

        const pulse1 = document.createElementNS(SVG_NS, "circle");
        pulse1.setAttribute("class", "clock-hero__pin-pulse");
        pulse1.setAttribute("cx", "0");
        pulse1.setAttribute("cy", "0");
        pulse1.setAttribute("r", "12");

        const pulse2 = document.createElementNS(SVG_NS, "circle");
        pulse2.setAttribute("class", "clock-hero__pin-pulse clock-hero__pin-pulse--delay");
        pulse2.setAttribute("cx", "0");
        pulse2.setAttribute("cy", "0");
        pulse2.setAttribute("r", "12");

        const halo = document.createElementNS(SVG_NS, "circle");
        halo.setAttribute("class", "clock-hero__pin-halo");
        halo.setAttribute("cx", "0");
        halo.setAttribute("cy", "0");
        halo.setAttribute("r", "11");

        const core = document.createElementNS(SVG_NS, "circle");
        core.setAttribute("class", "clock-hero__pin-core");
        core.setAttribute("cx", "0");
        core.setAttribute("cy", "0");
        core.setAttribute("r", "5.5");

        pinGroup.append(pulse1, pulse2, halo, core);
        svg.appendChild(pinGroup);

        canvasRef.current.innerHTML = "";
        canvasRef.current.appendChild(svg);

        svgRef.current = svg;
        pinRef.current = pinGroup;

        if (latestCityRef.current) {
          highlightCountry(latestCityRef.current);
          focusMapOnCity(latestCityRef.current, true);
          hasInitialFocusedRef.current = true;
        }
      })
      .catch(() => {
        // Giữ nền gradient mặc định nếu SVG chưa nạp được
      });

    const handleResize = () => {
      if (latestCityRef.current && svgRef.current) {
        focusMapOnCity(latestCityRef.current, true);
      }
    };

    window.addEventListener("resize", handleResize);
    return () => {
      isCancelled = true;
      window.removeEventListener("resize", handleResize);
    };
  }, [focusMapOnCity, highlightCountry]);

  useEffect(() => {
    if (!activeCity || !svgRef.current) return;
    const instant = !hasInitialFocusedRef.current;
    highlightCountry(activeCity);
    focusMapOnCity(activeCity, instant);
    hasInitialFocusedRef.current = true;
  }, [activeCity, focusMapOnCity, highlightCountry]);

  return (
    <div className="clock-hero__map-bg" id="clock-map-bg" ref={mapBgRef} aria-hidden="true">
      <div className="clock-hero__world-canvas" id="clock-world-canvas" ref={canvasRef} />
    </div>
  );
}

export default ClockWorldMapCanvas;
