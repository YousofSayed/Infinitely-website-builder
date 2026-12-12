import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { parse } from "@/helpers/cocktail";
import { assetsWorker, fetcherWorker, keyframesGetterWorker } from "@/helpers/defineWorkers";
import { infinitelyWorker } from "@/helpers/infinitelyWorker";
import { useEffect } from "react";
import { toast } from "react-toastify";

// Worker -> UI toast relay.
//
// This hook is mounted ONCE at the app root (App.jsx), never inside a route
// component. That matters: the builder worker posts the "done"/"dismiss"
// message for a loader toast (for example "Init Project" while a new project
// is created) and that message can arrive AFTER the editor route unmounted -
// for example while the app is switching from the old project to the new one.
// A relay that lives inside the editor would be gone at that moment and the
// loader toast would stay on screen forever.
//
// react-toastify semantics: toast.done(id) only flips a loading toast into its
// "done" visual state; loading toasts have no autoClose timer, so they stay
// visible until dismissed explicitly. done/dismiss are therefore mapped to
// toast.dismiss(id), which removes the toast unconditionally.
export function useWorkerToast() {
  useEffect(() => {
    /**
     *
     * @param {MessageEvent} ev
     */
    const cb = (ev) => {
      const { command, props } = ev.data;
      if (command != "toast") return;
      const { msg, type, isNotMessage, dataProps } = props;
      console.log("from toast : ", msg, type, isNotMessage, dataProps, msg);
      const toastId = dataProps?.toastId ?? null;
      try {
        if (type === "done" || type === "dismiss") {
          // The id is either carried in dataProps.toastId or, for the older
          // worker convention, the message itself (isNotMessage:true).
          const id = toastId ?? (isNotMessage ? parse(msg) || msg : null);
          if (id) {
            toast.dismiss(id);
            return;
          }
        }
        toast[type](
          isNotMessage ? parse(msg) || msg : <ToastMsgInfo msg={msg} />,
          dataProps || {},
        );
      } catch (error) {
        // Never leave a worker loading toast stuck on screen.
        if (toastId) toast.dismiss(toastId);
        else if (isNotMessage && msg) toast.dismiss(parse(msg) || msg);
        else toast.dismiss();
      }
    };
    infinitelyWorker.addEventListener("message", cb);
    assetsWorker.addEventListener("message", cb);
    keyframesGetterWorker.addEventListener("message", cb);
    fetcherWorker.addEventListener("message", cb);

    return () => {
      infinitelyWorker.removeEventListener("message", cb);
      assetsWorker.removeEventListener("message", cb);
      keyframesGetterWorker.removeEventListener("message", cb);
      fetcherWorker.removeEventListener("message", cb);
    };
  }, []);
}
