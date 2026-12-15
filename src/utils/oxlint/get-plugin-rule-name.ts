// "skapxd/no-else" -> "no-else". Lo que no lleva el namespace se devuelve tal
// cual: no es una regla de este plugin.
export function getPluginRuleName(ruleId: string) {
  return ruleId.replace(/^skapxd\//, "");
}
