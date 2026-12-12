
export const InfinitelyEvents = {
  global: {
    pull_require: `infinitely:project:pull-require`,
  },
  component : {
    update_content:"infinitely:component:update_content"
  },
  pages: {
    select: "infinitely:page:select",
    update: "infinitely:page:update",
    all: "infinitely:page:all",
  },
  editor: {
    reload: "infinitely:editor:reload",
    require: `infinitely:editor:require-reload`,
  },
  blocks: {
    update: "infinitely:blocks:update",
    add: "infinitely:blocks:add",
    remove_wp_symbols: "infinitely:blocks:remove-wp-symbols",
    restore_wp_symbols: "infinitely:blocks:restore-wp-symbols",
    remove_wp_templates: "infinitely:blocks:remove-wp-templates",
    restore_wp_templates: "infinitely:blocks:restore-wp-templates",
    symbols_need_reload: "infinitely:blocks:symbols-need-reload",
  },
  ruleTitle:{
    update:`infinitely:rule-title:update`
  },
  symbols: {
    update: "infinitely:symbol:update",
    select: "infinitely:symbol:select",
    de_select: "infinitely:symbol:deselect",
  },

  traits:{
      start : "infinitely:traits:start",
      end : "infinitely:traits:end",
      update_props : "infinitely:traits:update_props"
  },

  layers: {
    update: "infinitely:layers:update",
  },
  attributes: {
    buildUrl: "infinitely:build-url:update",
  },
  directives: {
    update: "infinitely:directives:update",
  },
  preview: {
    navigate: "infinitely:preview:navigate",
  },
  style: {
    set: "infinitely:style:set",
  },
  keyframe: {
    set: "infinitely:keyframe:style:set",
  },
  editorContainer: {
    update: `infinitely:editor-container:update`,
  },
  devices:{
    update:`infinitely:devices:update`,
    update_zoom:`infinitely:devices:update-zoom`
  },
  storage: {
    storeStart: "infinitely:storage:store:start",
    storeEnd: "infinitely:storage:store:end",
    loadStart: "infinitely:storage:load:start",
    loadEnd: "infinitely:storage:load:end",
    loadFail: "infinitely:storage:load:fail",
    clearSaveTimeout: "infinitely:storage:clear-save-timeout",
    clearLoadTimeout: "infinitely:storage:clear-load-timeout",
  },
  navigator:{
    navigate:'infinitely:navigator:navigate'
  },
  outlines:{
    toggle:'infinitely:outlines:toggle',
  },
  tokens:{
    update:'infinitely:tokens:update'
  },
  electronApp:{
    updateDropBoxSignInState:'infinitely:electron-app:update-dropbox-sign-in-state'
  }
};
