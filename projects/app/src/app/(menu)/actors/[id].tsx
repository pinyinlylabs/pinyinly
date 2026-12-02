import { DropdownMenu2 } from "@/client/ui/DropdownMenu2";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { InlineEditableSettingImage } from "@/client/ui/InlineEditableSettingImage";
import { InlineEditableSettingJson } from "@/client/ui/InlineEditableSettingJson";
import { InlineEditableSettingText } from "@/client/ui/InlineEditableSettingText";
import { confirmDiscardChanges } from "@/client/ui/confirmDiscardChanges";
import { useTRPC } from "@/client/trpc";
import { RectButton } from "@/client/ui/RectButton";
import { LibraryTitledBox } from "@/client/ui/LibraryTitledBox";
import { usePinyinSoundActors } from "@/client/ui/hooks/usePinyinSoundActors";
import { useUserSetting } from "@/client/ui/hooks/useUserSetting";
import type { ActorId, PinyinSoundId } from "@/data/model";
import {
  actorDescriptionTextSetting,
  actorIdentityImageSetting,
  actorSpecJsonSetting,
  actorModelSheetImageSetting,
  actorNameTextSetting,
} from "@/data/userSettings";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { useState } from "react";

export default function ActorIdPage() {
  const { id: rawId } = useLocalSearchParams<`/actors/[id]`>();
  const router = useRouter();
  const actorId = rawId as ActorId;
  const actorDirectory = usePinyinSoundActors();
  const [deleteError, setDeleteError] = useState(false);

  const actorNameSettingResult = useUserSetting({
    setting: actorNameTextSetting,
    key: { actorId },
  });
  const actorName = actorNameSettingResult.value?.text;

  const actor = actorDirectory.actors.find(
    (entry) => entry.actorId === actorId,
  );
  const name =
    actorName != null && actorName.trim().length > 0
      ? actorName
      : actor?.name != null && actor.name.trim().length > 0
        ? actor.name
        : null;

  const title = name ?? `Actor`;

  const linkedSoundIds: PinyinSoundId[] = [];
  for (const [
    soundId,
    selectedActorId,
  ] of actorDirectory.soundActorIdBySoundId) {
    if (selectedActorId === actorId) {
      linkedSoundIds.push(soundId);
    }
  }
  linkedSoundIds.sort();

  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/actors">
          Actors
        </HeaderProvider.Breadcrumbs.Item>
        <HeaderProvider.Breadcrumbs.Item>
          {title}
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>

      <HeaderProvider.ActionsPortal>
        <DropdownMenu2>
          <DropdownMenu2.Trigger asChild>
            <RectButton
              variant="bare"
              iconStart="more-horizontal"
              accessibilityLabel="More options"
            />
          </DropdownMenu2.Trigger>
          <DropdownMenu2.Content align="end" sideOffset={4}>
            <DropdownMenu2.Item
              variant="destructive"
              disabled={actorDirectory.isLoading}
              onPress={() => {
                const message = `Delete ${title}? This will also remove it from any sounds that use it.`;
                confirmDiscardChanges({
                  title: `Delete actor?`,
                  message,
                  onDiscard: () => {
                    setDeleteError(false);
                    void actorDirectory
                      .deleteActor(actorId)
                      .then(() => {
                        router.replace(`/actors`);
                      })
                      .catch((error: unknown) => {
                        console.error(
                          `Failed to delete actor "${actorId}":`,
                          error,
                        );
                        setDeleteError(true);
                      });
                  },
                });
              }}
            >
              <Text>Delete</Text>
            </DropdownMenu2.Item>
          </DropdownMenu2.Content>
        </DropdownMenu2>
      </HeaderProvider.ActionsPortal>

      <HeaderProvider.ScrollTrigger title={title} />

      <View className="w-full gap-6 self-center pb-2">
        {deleteError ? (
          <Text
            accessibilityRole="alert"
            className="pyly-body-caption text-destructive-fg"
          >
            Could not delete actor. Please try again.
          </Text>
        ) : null}

        <View className="items-center">
          <InlineEditableSettingImage
            setting={actorIdentityImageSetting}
            settingKey={{ actorId }}
            enableAiGeneration
            frameShape="circle"
            aspectRatio="1:1"
            previewHeight={180}
            tileSize={64}
            className="w-full max-w-[260px]"
          />
        </View>

        <View className="gap-3">
          <View className="flex-row items-center gap-2 self-start">
            <InlineEditableSettingText
              textClassName="pyly-body-title"
              setting={actorNameTextSetting}
              settingKey={{ actorId }}
              placeholder="Actor name"
            />
          </View>

          <InlineEditableSettingText
            setting={actorDescriptionTextSetting}
            settingKey={{ actorId }}
            placeholder="Actor description"
            multiline
          />
        </View>

        <ModelSheetBox actorId={actorId} />

        <MnemonicSpecBox actorId={actorId} name={name} />

        <LibraryTitledBox title="Used by sounds">
          <View className="p-4">
            {linkedSoundIds.length === 0 ? (
              <Text className="pyly-body-caption text-muted-fg">
                Not currently selected by any sound.
              </Text>
            ) : (
              <View className="flex-row flex-wrap gap-2">
                {linkedSoundIds.map((soundId) => (
                  <Link key={soundId} href={`/sounds/${soundId}`} asChild>
                    <RectButton variant="option">{soundId}</RectButton>
                  </Link>
                ))}
              </View>
            )}
          </View>
        </LibraryTitledBox>
      </View>
    </>
  );
}

function ModelSheetBox({ actorId }: { actorId: ActorId }) {
  const [isEditMode, setIsEditMode] = useState(false);
  const trpc = useTRPC();
  const useAiMutation = useMutation(
    trpc.ai.enqueueActorModelSheet.mutationOptions(),
  );

  return (
    <LibraryTitledBox title="Model sheet" onEditingChange={setIsEditMode}>
      <View className="gap-3 py-4">
        <View className="px-4">
          <InlineEditableSettingImage
            readonly={!isEditMode}
            setting={actorModelSheetImageSetting}
            settingKey={{ actorId }}
            enableAiGeneration
            frameShape="rect"
            aspectRatio="1:1"
            previewHeight={220}
            className="overflow-hidden rounded-sm"
            tileSize={64}
          />
        </View>
        {isEditMode ? (
          <View className="flex-row items-start gap-4 px-4">
            <RectButton
              variant="bare"
              iconStart="ai"
              iconSize={20}
              className="opacity-80"
              onPress={() => {
                useAiMutation.mutate({
                  actorId,
                });
              }}
            >
              Use AI
            </RectButton>
          </View>
        ) : null}
      </View>
    </LibraryTitledBox>
  );
}

function MnemonicSpecBox({
  actorId,
  name,
}: {
  actorId: ActorId;
  name: string | null;
}) {
  const [isEditMode, setIsEditMode] = useState(false);
  const trpc = useTRPC();
  const generateActorSpecMutation = useMutation(
    trpc.ai.enqueueActorSpec.mutationOptions(),
  );

  return (
    <LibraryTitledBox title="Mnemonic Spec" onEditingChange={setIsEditMode}>
      <View className="gap-3 py-4">
        <View className="px-4">
          <InlineEditableSettingJson
            readonly={!isEditMode}
            setting={actorSpecJsonSetting}
            settingKey={{ actorId }}
            placeholder='{"traits": ["curious"]}'
            autoResizeMinHeight={120}
          />
        </View>
        {isEditMode ? (
          <View className="flex-row items-start gap-4 px-4">
            <RectButton
              variant="bare"
              iconStart="ai"
              iconSize={20}
              className="opacity-80"
              onPress={() => {
                if (name != null) {
                  generateActorSpecMutation.mutate({
                    actorId,
                    actorName: name,
                  });
                }
              }}
            >
              Use AI
            </RectButton>
          </View>
        ) : null}
      </View>
    </LibraryTitledBox>
  );
}
