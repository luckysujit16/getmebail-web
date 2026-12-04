import { Image } from "expo-image";
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

/**
 * The GetMeBail mark with a loading effect: a light arc spinning around it,
 * a soft glow pulsing outwards, and the mark gently "breathing".
 */
export function LogoLoader({ size = 96 }: { size?: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const spinLoop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 1600, easing: Easing.linear, useNativeDriver: true }),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    spinLoop.start();
    pulseLoop.start();
    return () => {
      spinLoop.stop();
      pulseLoop.stop();
    };
  }, [spin, pulse]);

  const ring = size * 1.6;
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const glowScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.15] });
  const glowOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.05] });
  const markScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] });

  return (
    <View style={{ width: ring * 1.2, height: ring * 1.2, alignItems: "center", justifyContent: "center" }}>
      {/* soft glow */}
      <Animated.View
        style={[
          styles.abs,
          { width: ring, height: ring, borderRadius: ring / 2, backgroundColor: "#ffffff", opacity: glowOpacity, transform: [{ scale: glowScale }] },
        ]}
      />
      {/* faint track */}
      <View style={[styles.abs, { width: ring, height: ring, borderRadius: ring / 2, borderWidth: 2, borderColor: "rgba(255,255,255,0.10)", backgroundColor: "#000" }]} />
      {/* spinning arc */}
      <Animated.View
        style={[
          styles.abs,
          {
            width: ring,
            height: ring,
            borderRadius: ring / 2,
            borderWidth: 2,
            borderColor: "transparent",
            borderTopColor: "#ffffff",
            borderRightColor: "rgba(255,255,255,0.35)",
            transform: [{ rotate }],
          },
        ]}
      />
      <Animated.View style={{ transform: [{ scale: markScale }] }}>
        <Image source={require("@/assets/images/logo.svg")} style={{ width: size, height: size }} contentFit="contain" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ abs: { position: "absolute" } });
