import { useEffect, useRef } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";

const ASPECT = 211 / 174;
const BG = "#0b3017";

type Kind = "wipe" | "wipeV" | "rise" | "pop" | "spin";
type Layer = { src: number; kind: Kind; left: number; top: number; width: number; height: number; delay: number };

// Positions en % du logo, délais en secondes (identiques à l'animation validée).
const LAYERS: Layer[] = [
  { src: require("../assets/logo/layer1.png"), kind: "wipe", left: 6.635, top: 10.92, width: 78.673, height: 13.218, delay: 1.0 },
  { src: require("../assets/logo/layer2.png"), kind: "wipeV", left: 85.782, top: 10.92, width: 9.005, height: 82.184, delay: 1.3 },
  { src: require("../assets/logo/layer3.png"), kind: "rise", left: 6.161, top: 26.437, width: 19.431, height: 66.667, delay: 1.5 },
  { src: require("../assets/logo/layer4.png"), kind: "pop", left: 26.54, top: 26.437, width: 13.744, height: 66.092, delay: 1.9 },
  { src: require("../assets/logo/layer5.png"), kind: "spin", left: 37.441, top: 28.736, width: 26.54, height: 31.609, delay: 2.2 },
  { src: require("../assets/logo/layer6.png"), kind: "pop", left: 40.758, top: 60.92, width: 18.957, height: 31.609, delay: 2.7 },
  { src: require("../assets/logo/layer7.png"), kind: "rise", left: 63.981, top: 39.08, width: 18.957, height: 54.023, delay: 3.0 },
];

function useProgress(delayMs: number, duration: number, easing: (t: number) => number, native: boolean) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration, delay: delayMs, easing, useNativeDriver: native }).start();
  }, [v, delayMs, duration, easing, native]);
  return v;
}

const outCubic = Easing.out(Easing.cubic);
const outBack = Easing.out(Easing.back(1.6));

/** Une couche du logo (lettres, pelle, horloge…) avec son effet d'apparition. */
function LogoLayer({ layer, W, H }: { layer: Layer; W: number; H: number }) {
  const { kind } = layer;
  const left = (layer.left / 100) * W;
  const top = (layer.top / 100) * H;
  const w = (layer.width / 100) * W;
  const h = (layer.height / 100) * H;
  const dynamic = kind === "pop" || kind === "spin";
  const p = useProgress(layer.delay * 1000, kind === "spin" ? 1000 : kind === "rise" ? 900 : 700, dynamic ? outBack : outCubic, dynamic);
  const img = { width: w, height: h };

  if (kind === "wipe") {
    return (
      <Animated.View style={{ position: "absolute", left, top, height: h, overflow: "hidden", width: p.interpolate({ inputRange: [0, 1], outputRange: [0, w] }) }}>
        <Image source={layer.src} style={img} />
      </Animated.View>
    );
  }
  if (kind === "wipeV") {
    return (
      <Animated.View style={{ position: "absolute", left, top, width: w, overflow: "hidden", height: p.interpolate({ inputRange: [0, 1], outputRange: [0, h] }) }}>
        <Image source={layer.src} style={img} />
      </Animated.View>
    );
  }
  if (kind === "rise") {
    return (
      <Animated.View
        style={{
          position: "absolute", left, width: w, overflow: "hidden",
          top: p.interpolate({ inputRange: [0, 1], outputRange: [top + h, top] }),
          height: p.interpolate({ inputRange: [0, 1], outputRange: [0, h] }),
        }}
      >
        <Image source={layer.src} style={[img, { position: "absolute", bottom: 0 }]} />
      </Animated.View>
    );
  }
  const transform =
    kind === "pop"
      ? [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }, { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }]
      : [{ rotate: p.interpolate({ inputRange: [0, 1], outputRange: ["-360deg", "0deg"] }) }, { scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }];
  return (
    <Animated.View style={{ position: "absolute", left, top, width: w, height: h, opacity: p.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }), transform }}>
      <Image source={layer.src} style={img} />
    </Animated.View>
  );
}

function Ring({ delay, size, outer }: { delay: number; size: number; outer: { W: number; H: number } }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.sequence([
      Animated.delay(delay),
      Animated.loop(Animated.timing(v, { toValue: 1, duration: 2400, easing: Easing.out(Easing.quad), useNativeDriver: true })),
    ]);
    anim.start();
    return () => anim.stop();
  }, [v, delay]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute", width: size, height: size, borderRadius: size / 2,
        left: (outer.W - size) / 2, top: (outer.H - size) / 2,
        borderWidth: 2, borderColor: "rgba(255,255,255,0.35)",
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.6] }) }],
      }}
    />
  );
}

export function SplashAnimation({ onFinish }: { onFinish: () => void }) {
  const { width } = useWindowDimensions();
  const W = Math.min(260, width * 0.62);
  const H = W / ASPECT;
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onFinish();
  };

  const cardIn = useProgress(200, 900, Easing.out(Easing.back(1.2)), true);
  const frame = useProgress(500, 1100, Easing.inOut(Easing.cubic), false);
  const shine = useProgress(3800, 1000, Easing.inOut(Easing.quad), true);
  const title = useProgress(3300, 800, outCubic, true);
  const bar = useProgress(300, 4200, Easing.bezier(0.5, 0, 0.3, 1), false);

  useEffect(() => {
    const t = setTimeout(finish, 4900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Pressable style={styles.root} onPress={finish} accessibilityLabel="Toucher pour passer l'animation">
      <View style={[styles.glow, { width: width * 1.1, height: width * 1.1, borderRadius: width * 0.55 }]} />

      <View style={{ width: W, height: H }}>
        <Ring delay={200} size={W * 0.75} outer={{ W, H }} />
        <Ring delay={1000} size={W * 0.75} outer={{ W, H }} />

        <Animated.View
          style={[
            styles.card,
            {
              width: W, height: H,
              opacity: cardIn.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
              transform: [
                { scale: cardIn.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                { translateY: cardIn.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) },
              ],
            },
          ]}
        >
          <Animated.View style={{ position: "absolute", left: 0, top: 0, height: H, overflow: "hidden", width: frame.interpolate({ inputRange: [0, 1], outputRange: [0, W] }) }}>
            <Image source={require("../assets/logo/frame.png")} style={{ width: W, height: H }} />
          </Animated.View>

          {LAYERS.map((l) => (
            <LogoLayer key={l.delay} layer={l} W={W} H={H} />
          ))}

          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute", top: 0, height: H, width: W * 0.4,
              backgroundColor: "rgba(255,255,255,0.55)",
              transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-W * 0.6, W * 1.3] }) }, { skewX: "-20deg" }],
            }}
          />
        </Animated.View>
      </View>

      <Animated.View
        style={{
          marginTop: 28, alignItems: "center", opacity: title,
          transform: [{ translateY: title.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
        }}
      >
        <Text style={styles.titleMain}>E.C.A.RT</Text>
        <Text style={styles.titleSub}>TSIHOMBE</Text>
      </Animated.View>

      <View style={styles.barTrack}>
        <Animated.View style={[styles.barFill, { width: bar.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, backgroundColor: BG, alignItems: "center", justifyContent: "center", zIndex: 100 },
  glow: { position: "absolute", backgroundColor: "rgba(31,107,53,0.45)" },
  card: {
    backgroundColor: "#fff", borderRadius: 18, overflow: "hidden",
    shadowColor: "#78ffa0", shadowOpacity: 0.35, shadowRadius: 30, shadowOffset: { width: 0, height: 10 }, elevation: 16,
  },
  titleMain: { color: "#fff", fontSize: 22, fontWeight: "700", letterSpacing: 7 },
  titleSub: { color: "#9fe3b0", fontSize: 11, letterSpacing: 5, marginTop: 4 },
  barTrack: { position: "absolute", bottom: "8%", left: "20%", right: "20%", height: 3, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.18)", overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: "#7dffa0", borderRadius: 3 },
});
