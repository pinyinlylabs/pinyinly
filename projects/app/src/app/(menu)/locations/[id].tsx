import { useTRPC } from "@/client/trpc";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { InlineEditableSettingImage } from "@/client/ui/InlineEditableSettingImage";
import { InlineEditableSettingJson } from "@/client/ui/InlineEditableSettingJson";
import { InlineEditableSettingText } from "@/client/ui/InlineEditableSettingText";
import { LibraryTitledBox } from "@/client/ui/LibraryTitledBox";
import { usePinyinSoundLocations } from "@/client/ui/hooks/usePinyinSoundLocations";
import { locationSetKeys } from "@/data/model";
import type { LocationId, LocationSetKey } from "@/data/model";
import {
  getLocationSetName,
  pinyinSoundLocationDescriptionSetting,
  locationIdentityImageSetting,
  pinyinSoundLocationNameSetting,
  locationSpecJsonSetting,
  locationSetDescriptionTextSetting,
  locationSetIdentityImageSetting,
  locationThoughtChainsJsonSetting,
} from "@/data/userSettings";
import { useMutation } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { RectButton } from "@/client/ui/RectButton";

export default function LocationIdPage() {
  const { id: rawId } = useLocalSearchParams<`/locations/[id]`>();
  const locationId = (Array.isArray(rawId) ? rawId[0] : rawId) as LocationId;
  const placeDirectory = usePinyinSoundLocations();
  const trpc = useTRPC();
  const generateLocationSetIdentityImagesMutation = useMutation(
    trpc.ai.enqueueLocationSetIdentityImages.mutationOptions(),
  );

  const place = placeDirectory.locations.find(
    (entry) => entry.locationId === locationId,
  );
  const title =
    place?.name != null && place.name.trim().length > 0 ? place.name : `Place`;

  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/locations">
          Locations
        </HeaderProvider.Breadcrumbs.Item>
        <HeaderProvider.Breadcrumbs.Item>
          {title}
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>

      <HeaderProvider.ScrollTrigger title={title} />

      <View className="w-full gap-6 self-center pb-2">
        <View className="gap-1">
          <View className="w-[260px] overflow-hidden rounded-2xl">
            <InlineEditableSettingImage
              setting={locationIdentityImageSetting}
              settingKey={{ locationId: locationId }}
              enableAiGeneration
              frameShape="rect"
              aspectRatio="1:1"
              previewHeight={260}
              tileSize={64}
            />
          </View>
          <View className="flex-1 gap-0.5">
            <InlineEditableSettingText
              textClassName="font-sans text-3xl/10 font-bold"
              setting={pinyinSoundLocationNameSetting}
              settingKey={{ locationId: locationId }}
              placeholder="Location name"
            />

            <InlineEditableSettingText
              setting={pinyinSoundLocationDescriptionSetting}
              settingKey={{ locationId: locationId }}
              placeholder="Location description"
              multiline
            />
          </View>
        </View>

        <View className="gap-20">
          {locationSetKeys.map((setKey) => {
            return (
              <LocationSetBox
                key={setKey}
                locationId={locationId}
                setKey={setKey}
              />
            );
          })}
        </View>

        <LibraryTitledBox title="Location specification JSON">
          <View className="gap-3 p-4">
            <InlineEditableSettingJson
              setting={locationSpecJsonSetting}
              settingKey={{ locationId: locationId }}
              placeholder='{"location": "Aircraft hangar"}'
            />

            <Pressable
              disabled={generateLocationSetIdentityImagesMutation.isPending}
              onPress={() => {
                generateLocationSetIdentityImagesMutation.mutate({
                  locationId: locationId,
                });
              }}
              className="
                items-center rounded-xl border border-fg/10 bg-fg px-4 py-3

                disabled:opacity-40
              "
            >
              <Text className="pyly-body text-bg">
                {generateLocationSetIdentityImagesMutation.isPending
                  ? `Generating all sets...`
                  : `Generate all sets`}
              </Text>
            </Pressable>
          </View>
        </LibraryTitledBox>

        <LibraryTitledBox
          title="Thought chains"
          bottomCaption="Store candidates by final sound key, for example -ong. The highest score for the current sound is shown in sound location pickers."
        >
          <View className="p-4">
            <InlineEditableSettingJson
              setting={locationThoughtChainsJsonSetting}
              settingKey={{ locationId: locationId }}
              placeholder='{"-ong":[{"path":[{"anchor":"-ong"},{"anchor":"Giant gong","reason":"-ong echoes gong"},{"anchor":"Jungle Temple","reason":"A giant gong fits a temple"}],"score":92,"strengths":["Simple visual route"],"weaknesses":["Approximate vowel"]}]}'
              emptyStateText="No thought chains yet"
              autoResizeMinHeight={180}
            />
          </View>
        </LibraryTitledBox>
      </View>
    </>
  );
}

export function LocationSetBox({
  locationId,
  setKey,
}: {
  locationId: LocationId;
  setKey: LocationSetKey;
}) {
  const [isEditMode, setIsEditMode] = useState(false);
  const trpc = useTRPC();
  const enqueueLocationSetMutation = useMutation(
    trpc.ai.enqueueLocationSet.mutationOptions(),
  );

  return (
    <LibraryTitledBox
      title={getLocationSetName(setKey)}
      onEditingChange={setIsEditMode}
    >
      <InlineEditableSettingImage
        readonly={!isEditMode}
        setting={locationSetIdentityImageSetting}
        settingKey={{ locationId, setKey }}
        enableAiGeneration
        frameShape="rect"
        aspectRatio="5:4"
        previewHeight={200}
        tileSize={56}
      />

      <View className="mx-4 my-2">
        <InlineEditableSettingText
          readonly={!isEditMode}
          setting={locationSetDescriptionTextSetting}
          settingKey={{ locationId, setKey }}
          placeholder="Description"
          textClassName="text-sm text-muted-fg"
          multiline
        />
      </View>
      {isEditMode ? (
        <View className="flex-row items-start gap-4 p-4">
          <RectButton
            variant="bare"
            iconStart="ai"
            iconSize={20}
            className="opacity-80"
            onPress={() => {
              enqueueLocationSetMutation.mutate({
                locationId,
                setKey,
              });
            }}
          >
            Use AI
          </RectButton>
        </View>
      ) : null}
    </LibraryTitledBox>
  );
}
