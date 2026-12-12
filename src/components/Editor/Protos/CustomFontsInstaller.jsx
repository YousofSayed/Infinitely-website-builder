import {
  wp_update_option,
  wp_upload_multiple_files,
} from "@/Apps/wordpress/functions";
import { InfinitelyEvents } from "@/constants/infinitelyEvents";
import { reloadRequiredInstance } from "@/constants/InfinitelyInstances";
import { current_project_id } from "@/constants/shared";
import { dbAssetsSwState } from "@/helpers/atoms";
import {
  defineRoot,
  fileNameToMediaSlug,
  getFileSize,
  getFonts,
} from "@/helpers/bridge";
import { uniqueID } from "@/helpers/cocktail";
import { db } from "@/helpers/db";
import {
  doInNormalAsync,
  doInWordpressAsync,
  getProjectData,
} from "@/helpers/functions";
import { opfs } from "@/helpers/initOpfs";
import { refType, uploadFontsType } from "@/helpers/jsDocs";
import { Icons } from "@/components/Icons/Icons";
import { Button } from "@/components/Protos/Button";
import { VirtosuoVerticelWrapper } from "@/components/Protos/VirtosuoVerticelWrapper";
import { Input } from "@/components/Editor/Protos/Input";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { useEditorMaybe } from "@grapesjs/react";
import { isPlainObject } from "lodash";
import React, { useLayoutEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { Virtuoso } from "react-virtuoso";
import { useRecoilState } from "recoil";
import { VList } from "virtua";

const CustomScroller = React.forwardRef(({ style, ...props }, ref) => (
  <div
    {...props}
    ref={ref}
    style={{
      ...style,
      padding: "10px", // Space between content and scrollbar
      boxSizing: "border-box",
      // paddingLeft: '10px', // Optional: space on the left
    }}
  />
));

export const CustomFontsInstaller = () => {
  const editor = useEditorMaybe();
  const [fontFiles, setFontFiles] = useState(uploadFontsType);
  const [swDBAssets, setSwDBAssets] = useRecoilState(dbAssetsSwState);
  const inputRef = useRef();

  const openInputFile = () => {
    inputRef.current.click();
  };

  /**
   *
   * @param {InputEvent} ev
   */
  const handleUploadFiles = async (ev) => {
    const mime = (await import("mime")).default;
    /**
     * @type {File[]}
     */
    const files = Array.from(ev.target.files);
    setFontFiles(
      files.map((file) => {
        const fileWithType = new File([file], file.name, {
          type: mime.getType(file.name) || mime.getType(".ttf"),
        });
        const ext = mime.getExtension(fileWithType.name) || "ttf";
        const name = fileWithType.name.replace(`.${ext}`, "");
 
        console.log("file type : ", fileWithType, fileWithType.type , name , ext);
        return {
          file: fileWithType,
          fileName: fileWithType.name,
          ext,
          name,
          id: uniqueID(),
        };
      }),
    );
  };

  const changeFileName = (value, index) => {
    const clone = structuredClone(fontFiles);
    clone[index].name = value;
    setFontFiles(clone);
  };

  const saveFontFilesInDB = async () => {
    const projectData = await getProjectData();
    const projectId = +localStorage.getItem(current_project_id);
    const tid = toast.loading(<ToastMsgInfo msg="Uploading fonts..." />);
    // const newFontsUploaded = {};
    // fontFiles.forEach((file) => {
    //   newFontsUploaded[file.name] = {
    //     path: `fonts/${font.name}`,
    //     isCDN: false,
    //     name: file.name,
    //   };
    // });
    let fullFontFils = fontFiles.map((fileData) => {
      return {
        ...fileData,
        path: `fonts/${fileData.name}`,
        isCDN: false,
        name: fileData.name,
        size: getFileSize(fileData.file).MB,
      };
    });

    await doInNormalAsync(async () => {
      await opfs.writeFiles([
        ...fullFontFils.map((fileData) => {
          return {
            path: defineRoot(fileData.path),
            content: fileData.file,
          };
        }),
      ]);

      const dataToUpdate = {
        fonts: {
          ...projectData.fonts,
          // ...newFontsUploaded,
          ...fullFontFils.reduce((acc, fileData) => {
            delete fileData.file;
            acc[fileData.name] = {
              // path: fileData.path,
              // isCDN: false,
              // name: fileData.name,
              // size: fileData.size,
              ...fileData,
            };
            return acc;
          }, {}),
        },
      };

      await opfs.writeFiles([
        {
          path: defineRoot(`css/fonts.css`),
          content: getFonts(dataToUpdate),
        },
      ]);
      await db.projects.update(projectId, dataToUpdate);
    });

    await doInWordpressAsync(async () => {
      const files = fullFontFils.map((fileData) => fileData.file);
      console.log(files, fullFontFils);
      if (files.some((file) => !(file instanceof File))) {
        throw new Error("All files must be instance of File");
      }

      const wp_upload_res = await wp_upload_multiple_files({
        files,
        projectId,
      });

      if (!wp_upload_res.success) {
        throw new Error(wp_upload_res.message || "Failed to upload files");
      }

      const filesFromResponse = wp_upload_res.files;
      if (!isPlainObject(filesFromResponse)) {
        throw new Error("Failed to upload files");
      }

      fullFontFils = fullFontFils.map((fileData) => {
        return {
          ...fileData,
          ...filesFromResponse[fileNameToMediaSlug(fileData.file.name)],
        };
      });

      //update db
      const dataToUpdate = {
        fonts: {
          ...projectData.fonts,
          // ...newFontsUploaded,
          ...fullFontFils.reduce((acc, fileData) => {
            delete fileData.file;
            acc[fileData.slug] = {
              // path: fileData.path,
              // name: fileData.name,
              // size: getFileSize(fileData.file).MB,
              ...fileData,
              isCDN: false,
            };
            return acc;
          }, {}),
        },
      };

      

      await db.projects.update(projectId, dataToUpdate);
      const newProjectData = await getProjectData();
      const wp_update_option_res = await wp_update_option({
        optionName: "inf_config",
        value: newProjectData,
        projectId,
        merge: true,
      });

      if (!wp_update_option_res.success) {
        throw new Error(
          wp_update_option_res.message || "Failed to update option",
        );
      }
    });

    toast.dismiss(tid);

    // for (const fileData of fontFiles) {
    //   newFontsUploaded[fileData.name] = {
    //     path: `fonts/${fileData.name}`,
    //     isCDN: fileData.isCDN,
    //     name: fileData.name,
    //     size: getFileSize(fileData.file).MB,
    //   };

    //   // const fontsFolder = await opfs.getFolder(await opfs.root , `projects/project-${opfs.id}/fonts`);
    //   await opfs.writeFiles([
    //     {
    //       path: defineRoot(newFontsUploaded[fileData.name].path),
    //       content: fileData.file,
    //     },
    //   ]);
    // }

    // const dataToUpdate = {
    //   fonts: {
    //     ...projectData.fonts,
    //     ...newFontsUploaded,
    //   },
    // };

    // await opfs.writeFiles([
    //   {
    //     path: defineRoot(`css/fonts.css`),
    //     content: getFonts(dataToUpdate),
    //   },
    // ]);
    // await db.projects.update(projectId, dataToUpdate);

    // swDBAssets.postMessage({
    //   command: "setVar",
    //   props: {
    //     obj: {
    //       projectId: +localStorage.getItem(current_project_id),
    //       projectData: {
    //         ...projectData,
    //         fonts: {
    //           ...projectData.fonts,
    //           ...newFontsUploaded,
    //         },
    //       },
    //     },
    //     // value: +localStorage.getItem(current_project_id),
    //   },
    // });

    // editor.load();
    reloadRequiredInstance.emit(InfinitelyEvents.editor.require, {
      state: true,
    });
    toast.success(
      <ToastMsgInfo
        msg={`${fontFiles.length} Font File Installed Successfully`}
      />,
    );
    setFontFiles([]);
  };

  const removeFile = (id = "") => {
    const newArr = fontFiles.filter((file) => file.id != id);
    setFontFiles(newArr);
  };

  return (
    <section className="h-full auto-animate flex flex-col ">
      {!fontFiles.length && (
        <section className="h-full w-full flex  flex-col gap-2 justify-center items-center">
          <figure
            className="cursor-pointer"
            onClick={(ev) => {
              openInputFile();
            }}
          >
            {/* {Icons.upload({ strokeColor:,width: 90, height: 110 })} */}
          </figure>
          <Button
            className="px-[60px] py-[12px] text-xl font-bold"
            onClick={() => {
              openInputFile();
            }}
          >
            {Icons.upload({ strokeColor: "white" })}
            Upload
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept=".ttf,.otf,.woff,.woff2,.eot,.svg"
            multiple
            className="hidden"
            onChange={handleUploadFiles}
          />
        </section>
      )}

      {!!fontFiles.length && (
        <>
          <section className="h-full  flex flex-col gap-2 p-1 pb-2">
            <VList className="hideScrollBar">
              {fontFiles.map((file, i) => {
                return (
                  <section
                    key={i}
                    className={`flex items-center justify-between  gap-2 p-2 bg-surface-tertiary rounded-lg mt-2 animate-go-to`}
                  >
                    <Input
                      placeholder="Font File Name"
                      className="w-full bg-surface-secondary"
                      value={file.name}
                      onInput={(ev) => {
                        changeFileName(ev.target.value, i);
                      }}
                    />
                    <Button
                      keepPadding
                      className="hover:bg-[crimson] transition-all"
                      onClick={(ev) => {
                        removeFile(file.id);
                      }}
                    >
                      {Icons.trash("white")}
                      Delete
                    </Button>
                  </section>
                );
              })}
            </VList>

            {/* <Virtuoso
              // className="h-[100%!important] flex flex-col "
              // style={{
              //   padding: "10px 0",
              // }}
              totalCount={fontFiles.length}
              // useWindowScroll
              style={
                {
                  // paddingRight:'10px'
                }
              }
              components={{ Item: VirtosuoVerticelWrapper }}
              itemContent={(i) => {
                const file = fontFiles[i];
                return (
                  <section
                    key={i}
                    className="flex items-center justify-between  gap-2 p-2 bg-surface-tertiary rounded-lg"
                  >
                    <Input
                      placeholder="Font File Name"
                      className="w-full bg-surface-secondary"
                      value={file.name}
                      onInput={(ev) => {
                        changeFileName(ev.target.value, i);
                      }}
                    />
                    <Button
                      keepPadding
                      className="hover:bg-[crimson] transition-all"
                      onClick={(ev) => {
                        removeFile(file.id);
                      }}
                    >
                      {Icons.trash("white")}
                      Delete
                    </Button>
                  </section>
                );
              }}
            /> */}
          </section>

          <footer className=" flex items-center p-2 border-t-2 border-t-slate-600">
            <Button
              className="shrink-0 px-10 py-2"
              onClick={(ev) => {
                saveFontFilesInDB();
              }}
            >
              {Icons.export("white")}
              Save
            </Button>
          </footer>
        </>
      )}
    </section>
  );
};
