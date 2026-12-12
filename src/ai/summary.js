// Builds the compact project overview that goes into the system prompt.
// It is an ALLOW-list: only the fields below are ever sent to a model provider
// (never wp_meta / passwords, chats, Dropbox metadata, assets or file contents).

const cap = (list, max = 40) => {
  const items = list.filter(Boolean);
  return items.length > max ? [...items.slice(0, max), `... +${items.length - max} more`] : items;
};
const values = (value) => (value && typeof value === "object" ? Object.values(value) : []);

export function summarizeProject(projectData = {}, { currentPage = "", selected = null } = {}) {
  const themes = projectData.themes || {};
  const themeNames = (themes.config || []).map((theme) => theme?.name);
  return {
    name: projectData.name || "",
    app_type: projectData.app_type || "normal",
    current_page: currentPage || "",
    selected_component: selected,
    pages: cap(values(projectData.pages).map((page) => page?.name)),
    themes: { names: cap(themeNames), default_theme: themes.default_theme || "", default_mode: themes.default_mode || "" },
    wordpress_queries: cap(values(projectData.queries).map((query) => `${query?.inf_query_name} (${query?.inf_query_id})`)),
    wordpress_conditions: cap(values(projectData.conditions).map((c) => `${c?.inf_condition_name} (${c?.inf_condition_id})`)),
    motions: cap(values(projectData.motions).map((motion) => `${motion?.name || motion?.id} (${motion?.id})`)),
    interaction_groups: Object.keys(projectData.interactions || {}).length,
    rest_api_models: cap((projectData.restAPIModels || []).map((model) => `${model?.name} -> ${model?.varName}`)),
    fonts: cap(values(projectData.fonts).map((font) => font?.name)),
    libraries: {
      css: cap((projectData.cssLibs || []).map((lib) => lib?.name)),
      js_header: cap((projectData.jsHeaderLibs || []).map((lib) => lib?.name)),
      js_footer: cap((projectData.jsFooterLibs || []).map((lib) => lib?.name)),
    },
    symbols: cap(values(projectData.symbols).map((symbol) => symbol?.name)),
    colors: cap(projectData.colors || [], 20),
  };
}
