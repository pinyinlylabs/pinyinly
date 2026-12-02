import { loadBillOfMaterials } from "@/data/bom";
import { Link } from "expo-router";
import { Fragment, use } from "react";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";

export default function AcknowledgementsPage() {
  const billOfMaterials = use(loadBillOfMaterials());
  const billOfMaterialsEntries = [...billOfMaterials.entries()];

  return (
    <View className="gap-5">
      {/* Header */}
      <View>
        <Text className="pyly-body-title">Acknowledgements</Text>
      </View>

      <View className="gap-2">
        <Text className="pyly-body-subheading">Data sources</Text>
        <Text className="pyly-body">
          Character stroke type classifications include data derived from{` `}
          <Link
            href="https://kanjivg.tagaini.net/"
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="underline"
          >
            KanjiVG
          </Link>
          {` `}
          (Copyright © Ulrich Apel), licensed under{` `}
          <Link
            href="https://creativecommons.org/licenses/by-sa/3.0/"
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="underline"
          >
            CC BY-SA 3.0
          </Link>
          .
        </Text>
      </View>

      <View>
        <Text className="pyly-body">
          These open-source libraries are used to create Pinyinly:
        </Text>
      </View>

      <View className="gap-0.5">
        {billOfMaterialsEntries.map(([license, pkgNames]) => (
          <Fragment key={license}>
            <Text className="pyly-body mt-3">{license} License</Text>
            {pkgNames.map((pkgName, index) => (
              <Text key={index} className="pyly-body-caption text-muted-fg">
                {pkgName}
              </Text>
            ))}
          </Fragment>
        ))}
      </View>
    </View>
  );
}
