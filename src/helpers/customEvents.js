import { InfinitelyEvents } from "@/constants/infinitelyEvents";

/**
 *
 * @param {{selectedEl:HTMLElement}} param0
 */
export const updateSelectedWrapper = ({ selectedEl }) => {
  const ev = new CustomEvent("updateSelectedWrapper", {
    detail: {
      selectedEl,
    },
  });
  window.dispatchEvent(ev);
};

export const ifrmaWindowFocusChange = () => {
  const ev = new CustomEvent("iframeWindowIn");
  window.dispatchEvent(ev);
};

/**
 *
 * @param {HTMLBodyElement} body
 */
export const undoRedoEvent = (body) => {
  const ev = new CustomEvent("undo:redo", {
    detail: {
      bodyInner: body.innerHTML,
    },
  });
  window.dispatchEvent(ev);
};

/**
 *
 * @param {HTMLElement} el
 */
export const dispatchCurrentEl = (el) => {
  window.parent.dispatchEvent(
    new CustomEvent("currentel", {
      detail: {
        currentEl: el,
      },
    })
  );
};

/**
 *
 * @param {HTMLElement} el
 */
export const dispatchVMount = (el) => {
  window.parent.dispatchEvent(
    new CustomEvent("mount:app", {
      detail: {
        el,
      },
    })
  );
};

/**
 *
 * @param {{title:string , JSXModal:import('react').JSX}} param0
 * @returns
 */
export const openCustomModal = ({
  title,
  JSXModal,
  width,
  height,
  mcpId,
  mcpTitle,
  mcpCommand,
}) => {
  return new CustomEvent("open:custom:modal", {
    detail: {
      title,
      JSXModal,
      width,
      height,
      // Stable, serializable metadata only. Never expose JSXModal to MCP.
      mcpId: typeof mcpId === "string" ? mcpId : "",
      mcpTitle: typeof mcpTitle === "string" ? mcpTitle : "",
      mcpCommand: typeof mcpCommand === "string" ? mcpCommand : "",
    },
  });
};

/**
 *
 * @param {{title:string , JSXModal:import('react').JSX}} param0
 * @returns
 */
export const closeCustomModal = ({ title, JSXModal }) => {
  return new CustomEvent("close:custom:modal", {
    detail: {
      title,
      JSXModal,
    },
  });
};

export const changePageName = ({ pageName }) => {
  return new CustomEvent(InfinitelyEvents.pages.all, {
    detail: {
      pageName,
    },
  });
};

export const naviagatePreview = ({ pageName, href }) => {
  return new CustomEvent(InfinitelyEvents.preview.navigate, {
    detail: {
      pageName,
      href,
    },
  });
};

/**
 *
 * @param {HTMLElement} el
 */
export const pvMount = (el) => {
  // const mountBc = new BroadcastChannel(`pv:mount`);
  // mountBc.postMessage({
  //   el,
  // });

  // mountBc.close();
  const pvMountCm = new CustomEvent("pv:mount", {
    detail: {
      el,
    },
  });
  window.dispatchEvent(pvMountCm);
};

/**
 *
 * @param {HTMLElement} el
 */
export const pvUnMount = (el) => {
  // const unMountBc = new BroadcastChannel(`pv:unmount`);
  // unMountBc.postMessage({
  //   el,
  // });

  // unMountBc.close();
  const pvUnMountCm = new CustomEvent("pv:unmount", {
    detail: {
      el,
    },
  });
  window.dispatchEvent(pvUnMountCm);
};

/**
 *
 * @param {string[]} methodName
 * @param {import('@/helpers/types').MotionType} motion
 */
export const runGsapMethod = (methods, motion, props = []) => {
  const runGsapCm = new CustomEvent("gsap:run", {
    detail: {
      methods,
      motion,
      props,
    },
  });
  window.dispatchEvent(runGsapCm);
};

export const runAllGsapMotions = (motions) => {
  window.dispatchEvent(
    new CustomEvent("gsap:all:run", {
      detail: {
        motions,
        methods: [],
        killAllFirst: true,
        props: {},
      },
    })
  );
};

export const killAllGsapMotions = (motions) => {
  window.dispatchEvent(
    new CustomEvent("gsap:all:kill", {
      detail: {
        motions,
        methods: [],
      },
    })
  );
};

export const reloadEditor = () => {
  window.parent.dispatchEvent(
    new CustomEvent(InfinitelyEvents.editor.reload, {
      detail: {},
    })
  );
};

export const navigateFromAnyWhere = (to = "") => {
  window.parent.dispatchEvent(
    new CustomEvent(InfinitelyEvents.navigator.navigate, {
      detail: {
        to,
      },
    })
  );
};
