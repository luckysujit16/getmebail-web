import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { C, R, S } from "@/constants/theme";
import { errorMessage, useSaveReview, type MyReview } from "@/lib/api";

type Props = { enquiryId: number; lawyerId: string; lawyerName: string; review: MyReview | null };

const starLine = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

/**
 * "Give review" button under a lawyer you unlocked. Opens a popup with 1 to 5 stars and an optional comment.
 * Once saved, the button shows your stars and opens the same popup to edit them.
 */
export function ReviewBox({ enquiryId, lawyerId, lawyerName, review }: Props) {
  const [open, setOpen] = useState(false);
  const first = lawyerName.split(" ")[0];

  return (
    <>
      {review ? (
        <Pressable onPress={() => setOpen(true)} style={({ pressed }) => [styles.done, pressed && { opacity: 0.8 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.doneLabel}>YOUR REVIEW</Text>
            <Text style={styles.doneStars}>{starLine(review.stars)}</Text>
            {review.status === "hidden" && <Text style={styles.note}>Hidden by our team, so it doesn't count.</Text>}
          </View>
          <Text style={styles.link}>Edit</Text>
        </Pressable>
      ) : (
        <Button title={`★  Give review to ${first}`} variant="outline" onPress={() => setOpen(true)} />
      )}
      {open && (
        <ReviewModal
          enquiryId={enquiryId}
          lawyerId={lawyerId}
          lawyerName={lawyerName}
          review={review}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function ReviewModal({ enquiryId, lawyerId, lawyerName, review, onClose }: Props & { onClose: () => void }) {
  const save = useSaveReview(enquiryId);
  const [stars, setStars] = useState(review?.stars ?? 0);
  const [comment, setComment] = useState(review?.comment ?? "");
  const first = lawyerName.split(" ")[0];

  const submit = () => save.mutate({ lawyerId, stars, comment: comment.trim() }, { onSuccess: onClose });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <Text style={styles.eyebrow}>{review ? "EDIT YOUR REVIEW" : "GIVE REVIEW"}</Text>
          <Text style={styles.title}>How was {lawyerName}?</Text>
          <Text style={styles.sub}>Your stars set {first}'s rating that other clients see.</Text>

          <View style={styles.starRow} accessibilityRole="adjustable" accessibilityLabel={`${stars} of 5 stars`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setStars(n)} hitSlop={6} accessibilityLabel={`${n} star${n === 1 ? "" : "s"}`}>
                <Text style={[styles.star, n <= stars && styles.starOn]}>{n <= stars ? "★" : "☆"}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.starHint}>{["Tap a star to rate", "Poor", "Fair", "Good", "Very good", "Excellent"][stars]}</Text>

          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder="Tell others what it was like (optional)"
            placeholderTextColor={C.textFaint}
            multiline
            maxLength={1000}
            style={styles.input}
          />
          {save.error && <Text style={styles.error}>{errorMessage(save.error)}</Text>}
          <View style={styles.actions}>
            <Button title="Cancel" variant="outline" onPress={onClose} style={{ flex: 1 }} />
            <Button
              title={save.isPending ? "Saving…" : review ? "Update" : "Submit"}
              onPress={submit}
              disabled={!stars || save.isPending}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  done: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.cardBorder,
    borderRadius: R.md,
    padding: S.md,
    backgroundColor: C.card,
  },
  doneLabel: { color: C.textDim, fontSize: 11, letterSpacing: 2, fontWeight: "700" },
  doneStars: { color: C.text, fontSize: 18, letterSpacing: 2, marginTop: 2 },
  note: { color: C.textFaint, fontSize: 12, marginTop: 2 },
  link: { color: C.text, fontSize: 14, fontWeight: "700", textDecorationLine: "underline" },
  backdrop: { flex: 1, justifyContent: "center", padding: S.lg, backgroundColor: "rgba(0,0,0,0.8)" },
  sheet: {
    backgroundColor: "#0b0b0d",
    borderColor: C.borderStrong,
    borderWidth: 1,
    borderRadius: R.lg,
    padding: S.xl,
    gap: S.sm,
  },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "700" },
  title: { color: C.text, fontSize: 22, fontWeight: "800" },
  sub: { color: C.textFaint, fontSize: 13 },
  starRow: { flexDirection: "row", justifyContent: "center", gap: S.md, marginTop: S.md },
  star: { fontSize: 40, color: C.textFaint },
  starOn: { color: C.text },
  starHint: { color: C.textDim, fontSize: 13, textAlign: "center", marginBottom: S.sm },
  input: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderColor: C.borderStrong,
    borderWidth: 1,
    borderRadius: R.md,
    color: C.text,
    padding: S.md,
    fontSize: 14,
    minHeight: 90,
    textAlignVertical: "top",
  },
  error: { color: "#f87171", fontSize: 13 },
  actions: { flexDirection: "row", gap: S.md, marginTop: S.sm },
});
