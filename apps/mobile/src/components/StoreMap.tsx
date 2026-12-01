import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Ellipse, G, Image as SvgImage, Path, Polygon, Rect, Text as SvgText } from "react-native-svg";
import type { MapNode } from "@smartroute/core/domain/entities/map-node";
import type { RouteStop } from "@smartroute/core/domain/entities/route";
import {
  computeFootstepPlacements,
  FOOTPRINT_SOLE_PATH,
  FOOTPRINT_TOES,
  footprintTransform,
  footstepTrailMetrics,
  type FootstepPlacement,
} from "@smartroute/core/map/footstep-trail";
import { MINOR_LABEL_FONT_FRACTION } from "@smartroute/core/map/map-labels";
import { type LabelSide, pointInPolygon, stopMarkerPlacement } from "@smartroute/core/map/stop-marker";
import { he } from "@smartroute/core/i18n/he";
import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";
import { ZoomableView } from "./ZoomableView";

// Heebo Bold averages a bit over half an em per Hebrew letter; SVG text can't
// be measured here, so the label's white box is sized from this estimate.
const CHAR_WIDTH_EM = 0.6;

/**
 * A map label as dark text on a white rounded box, readable over any floor
 * photo. Centered on x; `above` puts the box's bottom edge at y (over a
 * marker), otherwise it's centered on y. Kept inside the map horizontally.
 */
function LabelPill({
  text,
  x,
  y,
  fontSize,
  color,
  mapWidth,
  scale,
  side,
}: {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  mapWidth: number;
  scale: number;
  /**
   * Which side of (x, y) the pill sits on, (x, y) being its nearest edge's middle; centered on
   * (x, y) when not given.
   */
  side?: LabelSide;
}) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;
  const lineHeight = fontSize * 1.2;
  const padX = fontSize * 0.5;
  const padY = fontSize * 0.25;
  const width = Math.max(...lines.map((l) => l.length)) * fontSize * CHAR_WIDTH_EM + padX * 2;
  const height = lines.length * lineHeight + padY * 2;
  const centeredLeft = side === "left" ? x - width : side === "right" ? x : x - width / 2;
  const left = Math.min(Math.max(centeredLeft, 2 * scale), mapWidth - width - 2 * scale);
  const top =
    side === "above" ? Math.max(y - height, 2 * scale) : side === "below" ? y : y - height / 2;
  const centerX = left + width / 2;
  return (
    <G>
      <Rect
        x={left}
        y={top}
        width={width}
        height={height}
        rx={Math.min(height / 2, fontSize * 0.6)}
        fill="#ffffff"
        fillOpacity={0.95}
        stroke="#000000"
        strokeOpacity={0.12}
        strokeWidth={1.5 * scale}
      />
      {lines.map((line, i) => (
        <SvgText
          key={i}
          x={centerX}
          y={top + padY + lineHeight * i + fontSize * 0.95}
          textAnchor="middle"
          fontSize={fontSize}
          fontFamily={FONTS.bold}
          fill={color}
        >
          {line}
        </SvgText>
      ))}
    </G>
  );
}

function ExpandIcon({ expanded }: { expanded: boolean }) {
  // Arrows pointing out of the corners to enlarge, into the center to shrink back.
  const d = expanded
    ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
    : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5";
  return (
    <Svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke={COLORS.neutral900} strokeWidth={2.2}>
      <Path d={d} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Toggles the map's full-screen mode. Sits outside the map so it never covers the floor plan. */
export function MapExpandButton({ expanded, onPress }: { expanded: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.expandButton}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={expanded ? he.route.shrinkMap : he.route.expandMap}
    >
      <ExpandIcon expanded={expanded} />
    </Pressable>
  );
}

function Footprint({ size, ...step }: FootstepPlacement & { size: number }) {
  return (
    <G
      transform={footprintTransform(step, size)}
      fill={COLORS.brand}
      fillOpacity={0.92}
      stroke={COLORS.brandDark}
      strokeWidth={0.45}
      strokeOpacity={0.8}
    >
      <Path d={FOOTPRINT_SOLE_PATH} />
      {FOOTPRINT_TOES.map(([cx, cy, rx, ry], i) => (
        <Ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} />
      ))}
    </G>
  );
}

interface StoreMapProps {
  mapWidth: number;
  mapHeight: number;
  mapImageUrl?: string;
  nodes: MapNode[];
  pathNodeIds: string[];
  stops: RouteStop[];
  checkedStopOrders: Set<number>;
  /** Other areas carrying what the shopper is heading to, marked more quietly than the stop. */
  otherPlaces?: { nodeId: string; label: string }[];
  /** The store's footprint size multiplier (admin setting); 1 when the API predates it. */
  footstepScale?: number;
  /** Full-screen mode: the map fills its parent (flex: 1), zoomed in to cover it and centered
   * on the current stop. Inline, the whole map shows at its own proportions. */
  expanded: boolean;
}

/**
 * The shopping route's map. Started as a port of apps/web's StoreMap.tsx but now
 * deliberately lighter, so the floor photo stays visible: no department images,
 * only the stop the shopper is heading to (a numbered circle with a white
 * name label), plus small entrance/checkout labels.
 */
export function StoreMap({
  mapWidth,
  mapHeight,
  mapImageUrl,
  nodes,
  pathNodeIds,
  stops,
  checkedStopOrders,
  otherPlaces = [],
  footstepScale,
  expanded,
}: StoreMapProps) {
  // Marker/label sizes are fractions of the map's width, so they read the same on a phone
  // whatever resolution the store's floor photo has.
  const scale = mapWidth / 1000;
  const markerRadius = mapWidth * 0.022;
  const markerFontSize = mapWidth * 0.025;
  const labelFontSize = mapWidth * 0.025;
  const minorLabelFontSize = mapWidth * MINOR_LABEL_FONT_FRACTION;

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const stopByNodeId = new Map(stops.map((s) => [s.nodeId, s]));

  // Only where to go now - every stop at once crowds the map.
  const upcoming = [...stops].sort((a, b) => a.order - b.order).filter((s) => !checkedStopOrders.has(s.order));
  const currentStop = upcoming[0];
  const visibleStopOrders = new Set(upcoming.slice(0, 1).map((s) => s.order));

  const currentNode = currentStop ? nodeById.get(currentStop.nodeId) : undefined;

  // With an outlined area, the trail ends where the stop's marker stands (on the path, just
  // outside the area) instead of walking on into the lit-up shelf.
  let trailNodeIds = pathNodeIds;
  const currentArea = currentNode?.area;
  if (currentArea && currentArea.length >= 3 && pathNodeIds.at(-1) === currentNode?.id) {
    let end = pathNodeIds.length - 1;
    while (end > 0) {
      const position = nodeById.get(pathNodeIds[end - 1])?.position;
      if (!position || !pointInPolygon(position, currentArea)) break;
      end--;
    }
    if (end > 0) trailNodeIds = pathNodeIds.slice(0, end);
  }

  const routePathPoints = trailNodeIds
    .map((id) => nodeById.get(id))
    .filter((n): n is MapNode => Boolean(n))
    .map((n) => ({ x: n.position.x * mapWidth, y: n.position.y * mapHeight }));
  const trail = footstepTrailMetrics(mapWidth, footstepScale);
  const footstepSize = trail.size;
  const footsteps = computeFootstepPlacements(routePathPoints, trail.stepDistance, trail.footOffset);
  // The rest of the stop's shelf, where what's needed here stands too: lit up with it, as one destination.
  const shelfNodes = (currentStop?.shelfNodeIds ?? []).flatMap((id) => nodeById.get(id) ?? []);
  // A label goes in the middle of its area, and only where it can be read: next to the stop's own
  // marker or another label it's left out, and the dashed area says enough.
  const center = (node: MapNode) => {
    const points = node.area && node.area.length >= 3 ? node.area : [node.position];
    return {
      x: (points.reduce((sum, p) => sum + p.x, 0) / points.length) * mapWidth,
      y: (points.reduce((sum, p) => sum + p.y, 0) / points.length) * mapHeight,
    };
  };
  const minLabelGap = minorLabelFontSize * 3.5;
  const taken = currentNode ? [{ x: currentNode.position.x * mapWidth, y: currentNode.position.y * mapHeight }] : [];
  const otherPlaceNodes = otherPlaces.flatMap((place) => {
    const node = nodeById.get(place.nodeId);
    if (!node) return [];
    const at = center(node);
    const readable = taken.every((p) => Math.hypot(p.x - at.x, p.y - at.y) >= minLabelGap);
    if (readable) taken.push(at);
    return [{ ...place, node, at, readable }];
  });

  return (
    <View style={[styles.frame, expanded ? styles.frameExpanded : { aspectRatio: mapWidth / mapHeight }]}>
      <ZoomableView contentAspect={mapWidth / mapHeight} cover={expanded} focus={currentNode?.position}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${mapWidth} ${mapHeight}`}>
          {mapImageUrl && (
            <SvgImage href={mapImageUrl} x={0} y={0} width={mapWidth} height={mapHeight} preserveAspectRatio="xMidYMid slice" />
          )}

          {/* Other areas with the same product: dashed and paler than the stop itself. */}
          {otherPlaceNodes.map(({ node }) =>
            node.area && node.area.length >= 3 ? (
              <Polygon
                key={`other-area-${node.id}`}
                points={node.area.map((p) => `${p.x * mapWidth},${p.y * mapHeight}`).join(" ")}
                fill="#38bdf8"
                fillOpacity={0.14}
                stroke="#0ea5e9"
                strokeWidth={2.5 * scale}
                strokeDasharray={`${10 * scale} ${7 * scale}`}
                strokeLinejoin="round"
              />
            ) : (
              <Circle
                key={`other-area-${node.id}`}
                cx={node.position.x * mapWidth}
                cy={node.position.y * mapHeight}
                r={markerRadius * 0.7}
                fill="#38bdf8"
                fillOpacity={0.25}
                stroke="#0ea5e9"
                strokeWidth={2.5 * scale}
                strokeDasharray={`${6 * scale} ${4 * scale}`}
              />
            ),
          )}

          {shelfNodes.map((node) =>
            node.area && node.area.length >= 3 ? (
              <Polygon
                key={`shelf-${node.id}`}
                points={node.area.map((p) => `${p.x * mapWidth},${p.y * mapHeight}`).join(" ")}
                fill="#38bdf8"
                fillOpacity={0.35}
                stroke="#0ea5e9"
                strokeWidth={3 * scale}
                strokeLinejoin="round"
              />
            ) : null,
          )}

          {/* The department the shopper is heading to, lit up in light blue where the admin outlined it. */}
          {currentNode?.area && currentNode.area.length >= 3 && (
            <Polygon
              points={currentNode.area.map((p) => `${p.x * mapWidth},${p.y * mapHeight}`).join(" ")}
              fill="#38bdf8"
              fillOpacity={0.35}
              stroke="#0ea5e9"
              strokeWidth={3 * scale}
              strokeLinejoin="round"
            />
          )}

          {footsteps.map((step, i) => (
            <Footprint key={i} {...step} size={footstepSize} />
          ))}

          {/* Under the current stop's marker and name, which matter more if they overlap. */}
          {otherPlaceNodes.map(({ node, label, at, readable }) =>
            readable ? (
              <LabelPill
                key={`other-label-${node.id}`}
                text={label}
                x={at.x}
                y={at.y}
                fontSize={minorLabelFontSize}
                color="#0369a1"
                mapWidth={mapWidth}
                scale={scale}
              />
            ) : null,
          )}

          {nodes.map((node) => {
            const cx = node.position.x * mapWidth;
            const cy = node.position.y * mapHeight;

            // Entrance/exit/checkout: a small label for orientation, nothing more. The exit is
            // labelled just like the entrance.
            if (node.type === "entrance" || node.type === "exit" || node.type === "checkout") {
              return (
                <LabelPill
                  key={node.id}
                  text={node.label}
                  x={cx}
                  y={cy}
                  fontSize={minorLabelFontSize}
                  color={node.type === "checkout" ? "#6d28d9" : "#1d4ed8"}
                  mapWidth={mapWidth}
                  scale={scale}
                />
              );
            }

            const stop = stopByNodeId.get(node.id);
            if (!stop || !visibleStopOrders.has(stop.order)) return null;

            const isCurrent = stop.order === currentStop?.order;
            const isChecked = checkedStopOrders.has(stop.order);
            const accent = isChecked ? "#9ca3af" : COLORS.brandDark;
            // With an outlined area, the number goes on the path where it reaches the department
            // and the name faces away, so neither covers the lit-up shelf.
            const placement = stopMarkerPlacement(
              node.id,
              node.position,
              node.area,
              pathNodeIds,
              (id) => nodeById.get(id)?.position,
              mapWidth,
              mapHeight,
            );
            const mx = placement.position.x * mapWidth;
            const my = placement.position.y * mapHeight;
            const gap = markerRadius + 6 * scale;
            const labelAnchor = {
              above: { x: mx, y: my - gap },
              below: { x: mx, y: my + gap },
              left: { x: mx - gap, y: my },
              right: { x: mx + gap, y: my },
            }[placement.labelSide];

            return (
              <G key={node.id}>
                <Circle
                  cx={mx}
                  cy={my}
                  r={markerRadius}
                  fill={isCurrent ? accent : "#ffffff"}
                  stroke={isCurrent ? "#ffffff" : accent}
                  strokeWidth={3 * scale}
                />
                {/* react-native-svg's <Text> has no dominantBaseline; nudge y by ~0.35*fontSize to
                    approximate vertical centering on the default alphabetic baseline. */}
                <SvgText
                  x={mx}
                  y={my + markerFontSize * 0.35}
                  textAnchor="middle"
                  fontSize={markerFontSize}
                  fontFamily={FONTS.bold}
                  fill={isCurrent ? "#ffffff" : accent}
                >
                  {stop.order}
                </SvgText>
                <LabelPill
                  text={stop.label}
                  x={labelAnchor.x}
                  y={labelAnchor.y}
                  fontSize={labelFontSize}
                  color={isCurrent ? COLORS.neutral900 : COLORS.neutral600}
                  mapWidth={mapWidth}
                  scale={scale}
                  side={placement.labelSide}
                />
              </G>
            );
          })}
        </Svg>
      </ZoomableView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#ffffff",
  },
  frameExpanded: {
    flex: 1,
  },
  expandButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.92)",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
});
