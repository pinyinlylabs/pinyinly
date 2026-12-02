import { useTRPC } from "@/client/trpc";
import { RectButton } from "@/client/ui/RectButton";
import { View } from "@/client/ui/View";
import { useMutation } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function DevApiPage() {
  const insets = useSafeAreaInsets();
  const trpc = useTRPC();
  const { mutateAsync: anonymousThrowError } = useMutation(
    trpc.debug.anonymousThrowError.mutationOptions(),
  );
  const { mutateAsync: authedThrowError } = useMutation(
    trpc.debug.authedThrowError.mutationOptions(),
  );
  const { mutateAsync: anonymousLogError } = useMutation(
    trpc.debug.anonymousLogError.mutationOptions(),
  );
  const { mutateAsync: authedLogError } = useMutation(
    trpc.debug.authedLogError.mutationOptions(),
  );

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View className="max-w-150"></View>
      <RectButton
        onPress={() => {
          void anonymousThrowError();
        }}
      >
        anonymousThrowError
      </RectButton>
      <RectButton
        onPress={() => {
          void authedThrowError();
        }}
      >
        authedThrowError
      </RectButton>
      <RectButton
        onPress={() => {
          void anonymousLogError();
        }}
      >
        anonymousLogError
      </RectButton>
      <RectButton
        onPress={() => {
          void authedLogError();
        }}
      >
        authedLogError
      </RectButton>
    </View>
  );
}
