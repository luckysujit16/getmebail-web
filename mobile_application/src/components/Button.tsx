import { Pressable, StyleSheet, Text, type ViewStyle } from "react-native";

import { C, R } from "@/constants/theme";

type Props = {
  title: string;
  onPress?: () => void;
  variant?: "primary" | "outline";
  disabled?: boolean;
  style?: ViewStyle;
};

export function Button({ title, onPress, variant = "primary", disabled, style }: Props) {
  const primary = variant === "primary";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        primary ? styles.primary : styles.outline,
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.8 },
        style,
      ]}>
      <Text style={[styles.text, { color: primary ? C.onAccent : C.text }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: R.md,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: "center",
    borderWidth: 1,
  },
  primary: { backgroundColor: C.accent, borderColor: C.accent },
  outline: { backgroundColor: "rgba(255,255,255,0.03)", borderColor: C.borderStrong },
  text: { fontSize: 15, fontWeight: "700" },
});
