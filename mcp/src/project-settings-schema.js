// Allowlisted ProjectSetting keys from src/helpers/types.ts and
// src/helpers/jsDocs.js. MCP can read and patch these booleans only; it must
// never write wp_meta, tokens, or arbitrary project data through this surface.

export const PROJECT_SETTING_KEYS = Object.freeze([
  "minify_Css",
  "minify_Js",
  "transform_Image_To_Webp",
  "navigate_to_style_when_Select",
  "excute_commands_after_page_load",
  "delete_symbols_after_delete_from_page",
  "grap_all_css_libs_in_single_file",
  "grap_all_header_scripts_in_single_file",
  "grap_all_footer_scripts_in_single_file",
  "is_async_graped_header_script",
  "is_defer_graped_header_script",
  "is_async_graped_footer_script",
  "is_defer_graped_footer_script",
  "disable_petite_vue",
  "disable_gsap_core",
  "disable_gsap_scrollTrigger",
  "disable_gsap_splitText",
  "disable_will_change_in_editor",
  "enable_prettier_for_file_editor",
  "enable_editor_lazy_loading",
  "enable_auto_save",
  "enable_tailwind",
  "enable_spline_viewer",
  "enable_swiperjs",
  "remove_gsap_markers_on_build",
  "stop_all_animation_on_page",
  "include_canvas_styles_in_build_file",
  "optimize_outlines",
  "purge_css",
  "include_symbols_in_export",
  "include_blocks_templates_in_export",
  "include_wp_assets_in_export",
  "include_ai_chats_in_export",
]);

const KEY_SET = new Set(PROJECT_SETTING_KEYS);

export function selectProjectSettingPatch(value) {
  const source = value && typeof value === "object" ? value : {};
  const patch = {};
  for (const [key, item] of Object.entries(source)) {
    if (KEY_SET.has(key) && typeof item === "boolean") patch[key] = item;
  }
  return patch;
}
