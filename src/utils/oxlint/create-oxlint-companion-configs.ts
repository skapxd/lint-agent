import type { OxlintCompanionConfigs, PluginConfigs } from "#/shared/configs";
import { createOxlintCompanionConfig } from "./create-oxlint-companion-config";
import { createOxlintCompanionConfigList } from "./create-oxlint-companion-config-list";

// Un complemento por preset de ESLint, con el mismo nombre que el preset de
// oxlint publicado en dist/oxlint/<preset>.oxlintrc.json.
export function createOxlintCompanionConfigs(
  pluginConfigs: Omit<PluginConfigs, "oxlintCompanion">,
): OxlintCompanionConfigs {
  return {
    astro: createOxlintCompanionConfigList(pluginConfigs.astro),
    backend: createOxlintCompanionConfig(pluginConfigs.backend),
    base: createOxlintCompanionConfig(pluginConfigs.base),
    frontend: createOxlintCompanionConfig(pluginConfigs.frontend),
    nest: createOxlintCompanionConfigList(pluginConfigs.nest),
    next: createOxlintCompanionConfigList(pluginConfigs.next),
    package: createOxlintCompanionConfig(pluginConfigs.package),
  };
}
