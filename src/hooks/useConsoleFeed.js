import { useEffect, useRef } from "react";
import { Decode, Hook, Unhook } from "console-feed";
import { consoleLogs, consoleLogsNotification } from "@/helpers/atoms";
import { appendConsoleLog } from "@/desktop/mcpConsoleRegistry";
import { useRecoilState } from "recoil";
import { getWpMetaConfig, isNormal, isWordpress } from "@/helpers/functions";

export const useConsoleFeed = (target, source, onLog) => {
  const onLogRef = useRef(onLog);
  const [logs, setLogs] = useRecoilState(consoleLogs);
  const [logsNotification, setLogsNotification] = useRecoilState(
    consoleLogsNotification,
  );
  // useEffect(() => {
  //   onLogRef.current = onLog;
  // }, [onLog]);

  useEffect(() => {
    const callback = (event) => {
      // Always validate origin in production
      console.log("all get from preview");

      if (
        event.origin !== window.location.origin &&
        event.origin !== "null" &&
        isNormal()
      )
        return;
      if (isWordpress()) {
        const wp_meta = getWpMetaConfig();

        console.log('event origin :' , event.origin);
        
        if (
          event.origin !== new URL(wp_meta.website_url).origin &&
          event.origin !== window.location.origin &&
          event.origin !== "null"
        )
          return;
      }
      console.log("all get from preview 2");
      if (event.data?.type !== "CONSOLE_LOG") return;

      if (event.data?.type === "CONSOLE_LOG") {
        // The payload from esm.sh is ready to be rendered immediately
        const decoded = Decode(event.data.payload);
        const record = {
          ...decoded,
          source: event.data?.from,
          timestamp: Date.now(),
          id: decoded.id || crypto.randomUUID(),
        };
        appendConsoleLog(record);
        setLogs((prev) => [...prev, record]);

        setLogsNotification(true);
      }
    };

    window.addEventListener("message", callback);

    return () => {
      window.removeEventListener("message", callback);
    };
  }, []);

  useEffect(() => {
    // const win = target?.current?.contentWindow || target?.current || target;
    // if (!win || !win.console) return;

    const win = target;

    if (!win?.console) {
      // alert('no console');
      return;
    }

    // alert('yes console');

    let isHooked = false;

    const hookedConsole = Hook(
      win.console,
      (log) => {
        // log is already serialized by Hook(..., true)
        const decoded = Decode(log);

        setLogsNotification(true);

        const record = {
          ...decoded,
          id: log.id || crypto.randomUUID(),
          source: source,
          timestamp: Date.now(),
        };
        appendConsoleLog(record);
        return setLogs((logs) => [...logs, record]);
      },
      true,
      10000,
    );

    return () => Unhook(hookedConsole);
  }, [target, source]);
};
