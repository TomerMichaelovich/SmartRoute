import { useLayoutEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector, ScrollView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { he } from "@smartroute/core/i18n/he";
import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";

const CHIP_GAP = 8;
const LONG_PRESS_MS = 300;
const SETTLE_MS = 150;

export interface ReorderableChip {
  id: string;
  label: string;
  selected: boolean;
}

interface ChipLayout {
  x: number;
  w: number;
}

/** +1 when reading order runs left-to-right on screen, -1 in RTL. */
function readingDirection(layouts: ChipLayout[]): number {
  "worklet";
  if (layouts.length < 2) return 1;
  return layouts[1].x < layouts[0].x ? -1 : 1;
}

/** The slot the dragged chip would drop into: how many other chips its center has passed. */
function dropIndex(layouts: ChipLayout[], from: number, dragX: number): number {
  "worklet";
  const dir = readingDirection(layouts);
  const dragged = layouts[from];
  if (!dragged) return from;
  const center = dragged.x + dragged.w / 2 + dragX;
  let before = 0;
  for (let j = 0; j < layouts.length; j++) {
    if (j === from) continue;
    if ((layouts[j].x + layouts[j].w / 2 - center) * dir < 0) before++;
  }
  return before;
}

/** How far the dragged chip moves on screen to sit in slot `to`. */
function slotOffset(layouts: ChipLayout[], from: number, to: number): number {
  "worklet";
  const dir = readingDirection(layouts);
  let distance = 0;
  if (to > from) {
    for (let j = from + 1; j <= to; j++) distance += (layouts[j]?.w ?? 0) + CHIP_GAP;
    return dir * distance;
  }
  for (let j = to; j < from; j++) distance += (layouts[j]?.w ?? 0) + CHIP_GAP;
  return -dir * distance;
}

/**
 * A horizontal row of selectable chips that can be put in any order: a long
 * press lifts a chip, dragging it sideways moves the others out of its way,
 * and letting go reports the new order.
 */
export function ReorderableChips({
  chips,
  onPress,
  onReorder,
}: {
  chips: ReorderableChip[];
  onPress: (id: string) => void;
  onReorder: (ids: string[]) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const layoutById = useRef(new Map<string, ChipLayout>());
  const layouts = useSharedValue<ChipLayout[]>([]);
  const active = useSharedValue(-1);
  const target = useSharedValue(-1);
  const dragX = useSharedValue(0);
  // A long press that turned into a drag must not also select the chip on release.
  const suppressPress = useRef(false);
  const resetAfterReorder = useRef(false);

  const order = chips.map((c) => c.id).join("|");

  function syncLayouts(ids: string[]) {
    layouts.set(ids.map((id) => layoutById.current.get(id) ?? { x: 0, w: 0 }));
  }

  // The new order is on screen - drop the drag offsets in the same frame, so
  // nothing visibly jumps back.
  useLayoutEffect(() => {
    layouts.set((order ? order.split("|") : []).map((id) => layoutById.current.get(id) ?? { x: 0, w: 0 }));
    if (!resetAfterReorder.current) return;
    resetAfterReorder.current = false;
    active.set(-1);
    target.set(-1);
    dragX.set(0);
  }, [order, layouts, active, target, dragX]);

  function handleLayout(id: string, e: LayoutChangeEvent) {
    const { x, width } = e.nativeEvent.layout;
    layoutById.current.set(id, { x, w: width });
    syncLayouts(chips.map((c) => c.id));
  }

  function handleDragStart() {
    setDragging(true);
    suppressPress.current = true;
  }

  function handleDrop(from: number, to: number) {
    setDragging(false);
    setTimeout(() => {
      suppressPress.current = false;
    }, 300);
    if (from === to) {
      active.set(-1);
      target.set(-1);
      dragX.set(0);
      return;
    }
    const ids = chips.map((c) => c.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    resetAfterReorder.current = true;
    onReorder(ids);
  }

  function handlePress(id: string) {
    if (suppressPress.current) return;
    onPress(id);
  }

  return (
    <ScrollView
      horizontal
      scrollEnabled={!dragging}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.scroll}
    >
      {chips.map((chip, index) => (
        <DraggableChip
          key={chip.id}
          chip={chip}
          index={index}
          layouts={layouts}
          active={active}
          target={target}
          dragX={dragX}
          onLayout={(e) => handleLayout(chip.id, e)}
          onPress={() => handlePress(chip.id)}
          onDragStart={handleDragStart}
          onDrop={handleDrop}
        />
      ))}
    </ScrollView>
  );
}

function DraggableChip({
  chip,
  index,
  layouts,
  active,
  target,
  dragX,
  onLayout,
  onPress,
  onDragStart,
  onDrop,
}: {
  chip: ReorderableChip;
  index: number;
  layouts: SharedValue<ChipLayout[]>;
  active: SharedValue<number>;
  target: SharedValue<number>;
  dragX: SharedValue<number>;
  onLayout: (e: LayoutChangeEvent) => void;
  onPress: () => void;
  onDragStart: () => void;
  onDrop: (from: number, to: number) => void;
}) {
  const pan = Gesture.Pan()
    .activateAfterLongPress(LONG_PRESS_MS)
    .onStart(() => {
      active.set(index);
      target.set(index);
      dragX.set(0);
      scheduleOnRN(onDragStart);
    })
    .onUpdate((e) => {
      dragX.set(e.translationX);
      target.set(dropIndex(layouts.get(), index, e.translationX));
    })
    .onEnd((_e, success) => {
      const to = success ? target.get() : index;
      target.set(to);
      dragX.set(withTiming(slotOffset(layouts.get(), index, to), { duration: SETTLE_MS }, () => {
        scheduleOnRN(onDrop, index, to);
      }));
    });

  const animatedStyle = useAnimatedStyle(() => {
    const a = active.get();
    if (a === index) {
      return {
        transform: [{ translateX: dragX.get() }, { scale: withTiming(1.08, { duration: 120 }) }],
        opacity: 0.92,
        zIndex: 10,
      };
    }
    if (a < 0) {
      // Not animated: right after a drop the chips are already in their new places.
      return { transform: [{ translateX: 0 }, { scale: 1 }], opacity: 1, zIndex: 0 };
    }
    const L = layouts.get();
    const t = target.get();
    const room = ((L[a]?.w ?? 0) + CHIP_GAP) * readingDirection(L);
    let shift = 0;
    if (a < index && index <= t) shift = -room;
    else if (t <= index && index < a) shift = room;
    return {
      transform: [{ translateX: withTiming(shift, { duration: SETTLE_MS }) }, { scale: 1 }],
      opacity: 1,
      zIndex: 0,
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.chipHost, animatedStyle]} onLayout={onLayout}>
        <Pressable
          onPress={onPress}
          style={[styles.chip, chip.selected && styles.chipSelected]}
          accessibilityRole="tab"
          accessibilityState={{ selected: chip.selected }}
          accessibilityHint={he.myList.manage.reorderHint}
        >
          <Text style={[styles.chipText, chip.selected && styles.chipTextSelected]} numberOfLines={1}>
            {chip.label}
          </Text>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
  },
  row: {
    gap: CHIP_GAP,
    paddingVertical: 4,
  },
  chipHost: {
    borderRadius: 999,
  },
  chip: {
    maxWidth: 200,
    height: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.neutral200,
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
  },
  chipSelected: {
    backgroundColor: COLORS.cyan600,
    borderColor: COLORS.cyan600,
  },
  chipText: {
    flexShrink: 1,
    fontSize: 14,
    fontFamily: FONTS.semiBold,
    color: COLORS.neutral700,
  },
  chipTextSelected: {
    color: COLORS.white,
  },
});
