import noDataImg from "@/assets/images/no-data.svg";
import { version } from "@/constants/Version.js";
import { projectState, showCrtModalState } from "@/helpers/atoms.jsx";
import { uniqueID } from "@/helpers/cocktail.js";
import { db } from "@/helpers/db.ts";
import { projectsType } from "@/helpers/jsDocs.js";
import {
  destroyProjectsImagesObserver,
  reInitProjectsImagesObserver,
} from "@/observers/projectsImagesObserver.js";
import { Icons } from "@/components/Icons/Icons.jsx";
import { Loader } from "@/components/Loader.jsx";
import { Button } from "@/components/Protos/Button.jsx";
import { GridComponents } from "@/components/Protos/VirtusoGridComponent.jsx";
import { Project } from "@/components/Workspace/Project";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { useLiveQuery } from "dexie-react-hooks";
import { cloneDeep, random } from "lodash";
import { For } from "million/react";
import React, { memo, useEffect, useRef, useState } from "react";
import { VirtuosoGrid } from "react-virtuoso";
import { useRecoilState, useSetRecoilState } from "recoil";

//million-ignore
export const Projects = () => {
  const setShowCrtModal = useSetRecoilState(showCrtModalState);
  const [showLoader, setShowLoader] = useState(true);
  const [dbProjects, setDbProjects] = useRecoilState(projectState);
  const [animtedRef] = useAutoAnimate();
  const refreshTimer = useRef(null);

  // PERFORMANCE: `useLiveQuery` re-runs its query on EVERY write of the
  // `projects` table. Leaving a big project writes that table (the autosave
  // of the project you just left, the screenshot timestamp, ...), and every
  // re-run read ALL project records - including the big one - and
  // deserialized them on the main thread. That is what made leaving a big
  // project feel slow.
  //
  // The refresh is now debounced: a burst of writes costs ONE read.
  //
  // The cheap `count()` read is what makes this live query work at all:
  // Dexie only re-runs a live query when one of the TABLES it has actually
  // read gets written to. The real read happens inside the debounce timer,
  // outside of the live query scope, so without this tracked read Dexie
  // would never notice a write and the list would stay stale until the
  // workspace was reloaded. `count()` is observed as the FULL range of the
  // primary key, so ANY write to `projects` wakes the query up - including
  // the writes that happen inside the worker (Dexie propagates them between
  // contexts through a BroadcastChannel).
  useLiveQuery(async () => {
    await db.projects.count();

    if (refreshTimer.current) clearTimeout(refreshTimer.current);

    refreshTimer.current = setTimeout(async () => {
      refreshTimer.current = null;

      const res = await db.projects.toArray();

      setShowLoader(false);
      setDbProjects(res);
    }, 350);

    return undefined;
  });

  useEffect(() => {
    reInitProjectsImagesObserver();

    return () => {
      destroyProjectsImagesObserver();

      if (refreshTimer.current) {
        clearTimeout(refreshTimer.current);
        refreshTimer.current = null;
      }
    };
  }, []);

  return (
    // <section className="relative w-full h-full flex flex-col">
    <section
      // ref={animtedRef}
      className={`${dbProjects?.length ? "" : "p-2"
        }  container m-auto gap-3 overflow-hidden h-full bg-surface-main w-full rounded-lg ${!dbProjects?.length && "flex items-center justify-center"
        } animate-go-to`}
    >
      {dbProjects?.length && (
       

        <section className="h-full max-h-full overflow-y-auto hideScrollBar  grid gap-2 p-1 overflow-auto grid-cols-[repeat(auto-fill,minmax(250px,1fr))] auto-rows-[320px]">
          {/* <For each={dbProjects?.filter(pr=>pr.inited)} memo={false}>
            {(project, i) => {
              return <Project key={project.id} project={project} />;
            }}
          </For> */}

          {dbProjects?.filter(pr=>pr.inited)?.map((project, i) => {
            return <Project key={project.id} project={project} />;
          })}

        
        </section>
      )}
    

      {!dbProjects?.length && !showLoader && !dbProjects?.length && (
        <figure className="flex flex-col items-center justify-center gap-2">
          <img
            src={noDataImg}
            className="max-w-[300px] opacity-[.9] ml-[-36px]"
            alt="no data is here"
          // loading="lazy"
          />
          <figcaption className="text-text-primary font-semibold text-2xl ">
            No Projects Yet
          </figcaption>
          <Button
            onClick={(ev) => {
              setShowCrtModal(true);
            }}
          >
            {Icons.plus("white")}
            Add New
          </Button>
        </figure>
      )}

      {showLoader && <Loader />}

      {/* <div className="absolute right-[2%] bottom-[2%] text-slate-600 opacity-[.9] z-40 text-2xl pointer-events-none">
        {version}
      </div> */}
    </section>
    // {/* </section> */}
  );
};
