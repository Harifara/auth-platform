import { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps } from "react-native";

export function Screen({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const Title = ({ children }: { children: ReactNode }) => <Text style={s.title}>{children}</Text>;
export const ErrorText = ({ children }: { children?: ReactNode }) =>
  children ? <Text style={s.error}>{children}</Text> : null;
export const Input = (p: TextInputProps) => (
  <TextInput placeholderTextColor="#9ca3af" autoCapitalize="none" style={s.input} {...p} />
);

export function Button({ label, onPress, disabled, secondary }: { label: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[s.btn, secondary && s.btnSecondary, disabled && { opacity: 0.6 }]}>
      <Text style={[s.btnText, secondary && { color: "#111827" }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flexGrow: 1, justifyContent: "center", padding: 24, gap: 12 },
  title: { fontSize: 28, fontWeight: "700", marginBottom: 8 },
  error: { color: "#b91c1c" },
  input: { borderWidth: 1, borderColor: "#d1d5db", borderRadius: 10, padding: 12, fontSize: 16, backgroundColor: "#fff", color: "#111827" },
  btn: { backgroundColor: "#2563eb", padding: 14, borderRadius: 10, alignItems: "center" },
  btnSecondary: { backgroundColor: "#e5e7eb" },
  btnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
