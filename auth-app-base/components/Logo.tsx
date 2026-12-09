import { Image } from "react-native";

const ASPECT = 211 / 174; // largeur / hauteur du logo

export function Logo({ width = 180 }: { width?: number }) {
  return (
    <Image
      source={require("../assets/logo/logo.png")}
      style={{ width, height: width / ASPECT, alignSelf: "center", borderRadius: 12, marginBottom: 8 }}
      resizeMode="contain"
      accessibilityLabel="Logo E.c.a.rT Tsihombe"
    />
  );
}
