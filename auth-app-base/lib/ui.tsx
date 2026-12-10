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
  screen: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 22, paddingVertical: 30, gap: 15, backgroundColor: "#f7faf7" },
  title: { fontSize: 28, fontWeight: "800", marginBottom: 6, color: "#12351e", textAlign: "center" },
  error: { color: "#b91c1c" },
  input: { borderWidth: 1, borderColor: "#dce8de", borderRadius: 14, paddingHorizontal: 15, paddingVertical: 14, fontSize: 15, backgroundColor: "#fff", color: "#111827", minHeight: 52 },
  btn: { backgroundColor: "#15803d", padding: 15, borderRadius: 14, alignItems: "center", minHeight: 52, justifyContent: "center" },
  btnSecondary: { backgroundColor: "#e8f2e9" },
  btnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
