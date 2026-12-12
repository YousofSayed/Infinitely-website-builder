import React, {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { SwitchButton } from "@/components/Protos/SwitchButton";
// import { InfAccordion } from "@/components/Protos/InfAccordion";
// import { Accordion, AccordionItem } from "@heroui/accordion";
// import { Select } from "@/Select";
import {
  doInNormal,
  doInNormalAsync,
  doInWordpress,
  doInWordpressAsync,
  downloadFile,
  getGsapCssProperties,
  getProjectData,
  getProjectSettings,
  getWpPageConfig,
  initToolbar,
  isWordpress,
  preventSelectNavigation,
  setAttributesInAllPages,
  store,
  stringifyArrayValues,
  workerCallbackMaker,
} from "@/helpers/functions";
import { Adder } from "@/components/Editor/Protos/Adder";
import { Input } from "@/components/Editor/Protos/Input";
import {
  advancedGsapOptions,
  getGsapAnimationOptions,
  getGsapScrollTriggerOptions,
  getGsapTimelineProps,
  splitTextOptions,
} from "@/constants/motion";
import { SmallButton } from "@/components/Editor/Protos/SmallButton";
import { Icons, mainColor } from "@/components/Icons/Icons";
import { MiniTitle } from "@/components/Editor/Protos/MiniTitle";
import {
  animationsType,
  motionAnimationType,
  motionType,
} from "@/helpers/jsDocs";
import noData from "@/assets/images/no-data.svg";
import { Button } from "@/components/Protos/Button";
import { useEditorMaybe } from "@grapesjs/react";
import {
  add,
  cloneDeep,
  isArray,
  isBoolean,
  isNull,
  isObject,
  isPlainObject,
  isString,
  isUndefined,
  random,
  uniqueId,
} from "lodash";
import {
  addClickClass,
  parseAndReturnInputIfNot,
  stringify,
  uniqueID,
} from "@/helpers/cocktail";
import { useRecoilState } from "recoil";
import {
  currentElState,
  framesStylesState,
  globalUndoAndRedoStates,
  showsState,
  showStylesBuilderForMotionBuilderState,
} from "@/helpers/atoms";
import { infinitelyWorker } from "@/helpers/infinitelyWorker";
import {
  current_page_id,
  current_project_id,
  mainMotionId,
  motionId,
  motionInstanceId,
} from "@/constants/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { runGsapMethod } from "@/helpers/customEvents";
import { FitTitle } from "@/components/Editor/Protos/FitTitle";
import {
  buildGsapMotionsScript,
  deepValues,
  editNestedObject,
  getNestedValue,
  removeNestedKey,
} from "@/helpers/bridge";
import { Tooltip } from "react-tooltip";
import { toast } from "react-toastify";
import { ToastMsgInfo } from "@/components/Editor/Protos/ToastMsgInfo";
import { OptionsButton } from "@/components/Protos/OptionsButton";
import { ScrollableToolbar } from "@/components/Protos/ScrollableToolbar";
import { AccordionItem } from "@/components/Protos/AccordionItem";
import { Accordion } from "@/components/Protos/Accordion";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { Memo } from "@/components/Protos/Memo";
import { UndoRedoContainer } from "@/components/Protos/UndoRedoContainer";
import {
  wp_create_single,
  wp_get,
  wp_get_single,
} from "@/Apps/wordpress/functions";
import { Select } from "@/components/Editor/Protos/Select";
import { ShowIf } from "@/components/ShowIf";
import { useBusyCallback } from "@/hooks/useBusyCallback";

const parseValue = (value) => {
  try {
    return (
      //  new Function(`return (${value})`)();
      JSON.parse(value)
    );
  } catch (error) {
    return value;
  }
};
console.log(/on[A-Z]/gi.test("onUpdate"));

// serializing :  {"callback":() => {
//   "hahaha";
// }}

const cssProps = getGsapCssProperties();
const allGsapOptions = getGsapAnimationOptions();
const timelineOptions = getGsapTimelineProps();
const multiGsapProps = allGsapOptions.arrayProps;
const objectProps = allGsapOptions.objectProps;
const scrollTriggerOptions = getGsapScrollTriggerOptions();
const singleScrollTriggerProps = scrollTriggerOptions.single;
const multiScrollTriggerProps = scrollTriggerOptions.multi;

const AddNestedProps = ({
  destination = [],
  secondDestination = [],
  className,
  motion = motionType,
  setMotion = (motion = motionType) => {},
  animation = motionAnimationType,
  animationIndex = 0,
  keys = [],
  placeholder = "",
}) => {
  const [value, setValue] = useState("");
  const [animatedRef] = useAutoAnimate();
  const [parentAnimatedRef] = useAutoAnimate();
  const addProp = (prop) => {
    const clone = cloneDeep(animation);
    const editeable = editNestedObject(clone, destination.concat(prop), "");
    const secondEditeable = isArray(secondDestination)
      ? editNestedObject(clone, secondDestination.concat(prop), "")
      : {};

    setMotion({
      ...motion,
      animations: motion.animations.map((anim, index) => {
        if (index === animationIndex) {
          return {
            ...anim,
            ...editeable,
            ...secondEditeable,
          };
        }
        return anim;
      }),
    });
  };

  const editeProp = (prop, value) => {
    const clone = cloneDeep(animation);
    const editeable = editNestedObject(clone, destination.concat(prop), value);
    const secondEditeable = isArray(secondDestination)
      ? editNestedObject(
          clone,
          secondDestination.concat(prop),
          parseAndReturnInputIfNot(value),
        )
      : {};

    setMotion({
      ...motion,
      animations: motion.animations.map((anim, index) => {
        if (index === animationIndex) {
          return {
            ...anim,
            ...editeable,
            ...secondEditeable,
          };
        }
        return anim;
      }),
    });
  };

  const removeProp = (prop, objKey) => {
    const clone = cloneDeep(animation);
    const editeable = removeNestedKey(clone, destination.concat(prop));
    const secondEditeable = isArray(secondDestination)
      ? removeNestedKey(clone, secondDestination.concat(prop))
      : {};

    setMotion({
      ...motion,
      animations: motion.animations.map((anim, index) => {
        if (index === animationIndex) {
          return {
            // ...anim,
            ...editeable,
            ...secondEditeable,
          };
        }
        return anim;
      }),
    });
  };

  return (
    <section className="flex flex-col  " ref={parentAnimatedRef}>
      <section
        className={`${className} flex  gap-2  sticky top-0 bg-surface-main ${
          Object.keys(getNestedValue(animation, destination) || {})?.length
            ? "rounded-tl-lg rounded-tr-lg"
            : "rounded-lg"
        }`}
      >
        <Select
          className="p-[unset]"
          inputClassName="bg-surface-tertiary"
          containerClassName="bg-surface-tertiary"
          closeAfterPressEnter={false}
          placeholder={placeholder || "Select Prop"}
          keywords={keys}
          value={value}
          onInput={(value) => setValue(value)}
          onEnterPress={(value) => {
            addProp(value);
          }}
          onItemClicked={(value) => {
            addProp(value);
          }}
        />
        <SmallButton
          className="w-[40px!important] bg-surface-tertiary"
          onClick={() => {
            addProp(value);
          }}
        >
          {Icons.plus("white")}
        </SmallButton>
      </section>

      {!!Object.entries(getNestedValue(animation, destination) || {})
        .length && (
        <section
          ref={animatedRef}
          className=" flex flex-col gap-2 p-1 bg-surface-main rounded-bl-md rounded-br-md"
        >
          {Object.entries(getNestedValue(animation, destination) || {}).map(
            ([key, value], index) => {
              return (
                <section
                  key={index}
                  className="relative flex flex-col gap-2  mt-3"
                >
                  {/* <h1 className="px-2 text-text-primary py-1  bg-brand-primary rounded-lg w-fit">
                    {key}
                  </h1> */}

                  <FitTitle className="capitalize">{key}</FitTitle>

                  <section className="flex  gap-2">
                    <Input
                      placeholder={key}
                      className="bg-surface-tertiary w-full"
                      value={value}
                      onInput={(ev) => {
                        editeProp(key, ev.target.value);
                      }}
                    />
                    <SmallButton
                      onClick={(ev) => {
                        removeProp(key);
                      }}
                    >
                      {Icons.trash("white")}
                    </SmallButton>
                  </section>
                </section>
              );
            },
          )}
        </section>
      )}
    </section>
  );
};

const ObjectComponent = ({
  objectProps = {},
  destination = [],
  secondDestination = [],
  motion = motionType,
  animation = motionAnimationType,
  animationIndex = 0,
  isTimeLine = false,
  isSplitText = false,
  setMotion = (motion = motionType) => {},
}) => {
  const addValue = (value, prop) => {
    if (isTimeLine || isSplitText) {
      const clone = cloneDeep(motion);
      const editeable = editNestedObject(
        clone,
        destination.concat(prop),
        parseValue(value),
      );
      console.log("cloone timeline : ", clone);

      setMotion(clone);
      return;
    }

    console.log("from destoooo : ", destination.concat(prop));
    console.log(
      "from destoooo one and second: ",
      destination.concat(prop),
      secondDestination?.concat?.(prop),
    );

    const clone = cloneDeep(animation);
    const editeable = editNestedObject(
      clone,
      destination.concat(prop),
      parseValue(value),
    );
    const secondEditeable = isArray(secondDestination)
      ? editNestedObject(
          clone,
          secondDestination.concat(prop),
          parseValue(value),
        )
      : {};

    const editableValue = getNestedValue(editeable, destination.concat(prop));
    const secondEditableValue = isArray(secondDestination)
      ? getNestedValue(secondEditeable, secondDestination.concat(prop))
      : null;
    if (
      !editableValue &&
      !isBoolean(editableValue) &&
      (isUndefined(editableValue) ||
        isNull(editableValue) ||
        isNaN(editableValue) ||
        editableValue === "")
    ) {
      removeNestedKey(editeable, destination.concat(prop));
    }

    // console.log("from removing empty obj : " , editableValue ,destination , prop);
    const parentObj = getNestedValue(editeable, destination);
    const secondParentObj = isArray(secondDestination)
      ? getNestedValue(secondEditeable, secondDestination)
      : null;
    if (isPlainObject(parentObj) && !Object.keys(parentObj || {})?.length) {
      removeNestedKey(editeable, destination);
    }

    if (
      isArray(secondDestination) &&
      !secondEditableValue &&
      !isBoolean(secondEditableValue) &&
      (isUndefined(secondEditableValue) ||
        isNull(secondEditableValue) ||
        isNaN(secondEditableValue) ||
        secondEditableValue === "")
    ) {
      removeNestedKey(secondEditeable, secondDestination.concat(prop));
    }
    if (
      isArray(secondDestination) &&
      isPlainObject(secondParentObj) &&
      !Object.keys(secondParentObj || {})?.length
    ) {
      removeNestedKey(secondEditeable, secondDestination);
    }

    console.log(
      "from after set first and second nested : ",
      editeable,
      secondEditeable,
    );

    setMotion({
      ...motion,
      animations: motion.animations.map((anim, index) => {
        if (index === animationIndex) {
          console.log("from setting motions satete : ", {
            ...anim,
            ...editeable,
            ...secondEditeable,
          });

          return {
            ...anim,
            ...editeable,
            ...secondEditeable,
          };
        }
        return anim;
      }),
    });
  };

  // console.log('deeeeeeeeeeepooo : ' , deepValues({
  //   name:'yousef',
  //   ll:{
  //     lol:'lol'
  //   }
  // }));

  return (
    <section className="flex flex-col gap-2 p-1 bg-surface-main rounded-lg">
      {Object.entries(objectProps).map(([key, value], index) => {
        // console.log(Boolean(Object.values(value)?.length),Object.values(isPlainObject(value)?value : {}) , 'deeeeeeeeeeepooo');

        return (
          <section key={index} className="relative flex flex-col gap-2  ">
            <FitTitle
              className={`capitalize font-semibold text-text-primary text-ellipsis overflow-hidden max-w-full`}
            >
              {key}
            </FitTitle>
            {isPlainObject(value) && !value._custom ? (
              <Accordion
              // variant="shadow"
              // itemClasses={{
              //   trigger: "flex items-center justify-between ",
              //   base: "bg-surface-tertiary p-3  rounded-lg text-text-primary font-semibold relative",
              //   content: `bg-surface-secondary p-[unset!important] mt-2 rounded-md`,
              //   title: `capitalize custom-font-size`,
              //   indicator: `text-[18px] transition-all`,
              // }}
              >
                <AccordionItem
                  title={key}
                  notify={Boolean(
                    Object.values(
                      getNestedValue(motion, [...destination, key]) || {},
                    )?.length,
                  )}
                >
                  <ObjectComponent
                    motion={motion}
                    setMotion={setMotion}
                    animation={animation}
                    isTimeLine={isTimeLine}
                    animationIndex={animationIndex}
                    objectProps={value}
                    destination={[...destination, key]}
                    secondDestination={
                      secondDestination && isArray(secondDestination)
                        ? [...secondDestination, key]
                        : null
                    }
                  />
                </AccordionItem>
              </Accordion>
            ) : isPlainObject(value) &&
              value._custom &&
              value._type == "choose" ? (
              <>
                {/* <FitTitle className={`capitalize font-semibold`}>
                  {key}
                </FitTitle> */}
                <AddNestedProps
                  destination={[...destination, key]}
                  secondDestination={
                    isArray(secondDestination)
                      ? [...secondDestination, key]
                      : null
                  }
                  motion={motion}
                  animation={animation}
                  animationIndex={animationIndex}
                  setMotion={setMotion}
                  keys={value._keys}
                />
              </>
            ) : isArray(value) ? (
              <Select
                placeholder={key}
                value={(() => {
                  const val = getNestedValue(isTimeLine ? motion : animation, [
                    ...destination,
                    key,
                  ]);
                  return isString(val) ? val : JSON.stringify(val);
                })()}
                keywords={stringifyArrayValues(value)}
                onAll={(value) => {
                  // console.log(
                  //   "from select : ",
                  //   [...destination, key],
                  //   getNestedValue(isTimeLine ? motion : animation, [
                  //     ...destination,
                  //     key,
                  //   ]),
                  // );

                  addValue(value, key);
                }}
              />
            ) : key.startsWith("on") && /on[A-Z]/gi.test(key) ? (
              <Select
                placeholder={key}
                isCode
                allowCmdsContext
                value={getNestedValue(isTimeLine ? motion : animation, [
                  ...destination,
                  key,
                ])}
                codeProps={{
                  language: "javascript",
                  value: isObject(
                    getNestedValue(isTimeLine ? motion : animation, [
                      ...destination,
                      key,
                    ]),
                  )
                    ? stringify(
                        getNestedValue(isTimeLine ? motion : animation, [
                          ...destination,
                          key,
                        ]),
                      )
                    : getNestedValue(isTimeLine ? motion : animation, [
                        ...destination,
                        key,
                      ]),
                  onChange: (value) => {
                    addValue(value, key);
                  },
                }}
              />
            ) : isString(value) ? (
              <Input
                placeholder={key}
                value={
                  // isPlainObject(
                  //   getNestedValue(isTimeLine ? motion : animation, [
                  //     ...destination,
                  //     key,
                  //   ]),
                  // )
                  //   ? ""
                  //   : getNestedValue(isTimeLine ? motion : animation, [
                  //       ...destination,
                  //       key,
                  //     ])

                  (() => {
                    const val = getNestedValue(
                      isTimeLine ? motion : animation,
                      [...destination, key],
                    );
                    return isString(val) ? val : JSON.stringify(val);
                  })()
                }
                className="bg-surface-secondary w-full border-[4px]  border-[#1e293b!important]"
                onInput={(ev) => {
                  addValue(ev.target.value, key);
                }}
              />
            ) : null}
          </section>
        );
      })}
    </section>
  );
};

const SwitcherSection = ({
  defaultValue,
  title = "",
  onActive = () => {},
  onUnActive = () => {},
  onSwitch = () => {},
}) => {
  return (
    <section className="flex justify-between gap-2 items-center p-2 bg-surface-tertiary rounded-lg">
      <h1 className="text-text-primary custom-font-size font-semibold">
        {title}
      </h1>
      <SwitchButton
        defaultValue={defaultValue}
        onActive={onActive}
        onUnActive={onUnActive}
        onSwitch={onSwitch}
      />
    </section>
  );
};

const ScrollTriggerOptions = ({
  motion = motionType,
  setMotion = (motion = motionType) => {},
  animation = motionAnimationType,
  singleTitle = "",
  multiTitle = "",
  animationIndex = 0,
  main = "",
  secondMain = "",
  isTimeLine = false,
  //   singleTimelineScrollTriggerOptions = {},
  //   multiTimelineScrollTriggerOptions = {},
}) => {
  const setSingleTimelineScrollTriggerOptions = (key, value) => {
    setMotion({
      ...motion,
      timelineScrollTriggerOptions: {
        ...motion.timelineScrollTriggerOptions,
        singleOptions: {
          ...motion.timelineScrollTriggerOptions.singleOptions,
          [key]: value,
        },
      },
    });
  };

  const setMultiTimelineScrollTriggerOptions = (key, value) => {
    setMotion({
      ...motion,
      timelineScrollTriggerOptions: {
        ...motion.timelineScrollTriggerOptions,
        multiOptions: {
          ...motion.timelineScrollTriggerOptions.multiOptions,
          [key]: value,
        },
      },
    });
  };

  const setSingleScrollTriggerOptions = (
    main = "",
    secondMain = "",
    key,
    value,
  ) => {
    setMotion({
      ...motion,
      animations: motion.animations.map((animation, index) => {
        if (index === animationIndex) {
          return {
            ...animation,
            [main]: {
              ...animation[main],
              scrollTriggerOptions: {
                ...animation[main].scrollTriggerOptions,
                singleOptions: {
                  ...animation[main].scrollTriggerOptions.singleOptions,
                  [key]: value,
                },
              },
            },

            ...(secondMain && {
              [secondMain]: {
                ...animation[secondMain],
                scrollTriggerOptions: {
                  ...animation[secondMain].scrollTriggerOptions,
                  singleOptions: {
                    ...animation[secondMain].scrollTriggerOptions.singleOptions,
                    [key]: value,
                  },
                },
              },
            }),
          };
        }
        return animation;
      }),
    });
  };

  const setMultiScrollTriggerOptions = (
    main = "",
    secondMain = "",
    key,
    value,
  ) => {
    setMotion({
      ...motion,
      animations: motion.animations.map((animation, index) => {
        if (index === animationIndex) {
          return {
            ...animation,
            [main]: {
              ...animation[main],
              scrollTriggerOptions: {
                ...animation[main].scrollTriggerOptions,
                multiOptions: {
                  ...animation[main].scrollTriggerOptions.multiOptions,
                  [key]: value,
                },
              },
            },
            ...(secondMain && {
              [secondMain]: {
                ...animation[secondMain],
                scrollTriggerOptions: {
                  ...animation[secondMain].scrollTriggerOptions,
                  multiOptions: {
                    ...animation[secondMain].scrollTriggerOptions.multiOptions,
                    [key]: value,
                  },
                },
              },
            }),
          };
        }
        return animation;
      }),
    });
  };

  return (
    <section className="flex flex-col gap-3">
      <Accordion>
        <AccordionItem title={singleTitle || "ScrollTrigger options"}>
          <section className=" flex flex-col gap-2 p-1">
            {singleScrollTriggerProps.map((item, index) => {
              return (
                <section
                  key={index}
                  className="relative flex flex-col gap-2  mt-3"
                >
                  <h1 className="px-2 py-1  bg-brand-primary rounded-lg w-fit">
                    {item}
                  </h1>
                  <Input
                    placeholder={item}
                    className="bg-surface-tertiary w-full"
                    value={
                      isTimeLine
                        ? motion.timelineScrollTriggerOptions?.singleOptions?.[
                            item
                          ]
                        : animation?.[main]?.scrollTriggerOptions
                            ?.singleOptions?.[item]
                    }
                    onInput={(ev) => {
                      if (isTimeLine) {
                        setSingleTimelineScrollTriggerOptions(
                          item,
                          ev.target.value,
                        );
                      } else {
                        setSingleScrollTriggerOptions(
                          main,
                          secondMain,
                          item,
                          ev.target.value,
                        );
                      }
                    }}
                  />
                </section>
              );
            })}
          </section>
        </AccordionItem>

        <AccordionItem title={multiTitle || "Advanced ScrollTrigger options"}>
          <section className=" flex flex-col gap-2 p-1">
            {Object.entries(multiScrollTriggerProps).map(
              ([key, value], index) => {
                return (
                  <section
                    key={index}
                    className="relative flex flex-col gap-2  mt-3"
                  >
                    <h1 className="px-2 py-1  bg-brand-primary rounded-lg w-fit">
                      {key}
                    </h1>
                    <Select
                      value={
                        isTimeLine
                          ? motion?.timelineScrollTriggerOptions
                              ?.multiOptions?.[key]
                          : animation?.[main]?.scrollTriggerOptions
                              ?.multiOptions?.[key]
                      }
                      placeholder={key}
                      keywords={value}
                      onAll={(value) => {
                        if (isTimeLine) {
                          setMultiTimelineScrollTriggerOptions(key, value);
                        } else {
                          setMultiScrollTriggerOptions(
                            main,
                            secondMain,
                            key,
                            value,
                          );
                        }
                      }}
                    />
                  </section>
                );
              },
            )}
          </section>
        </AccordionItem>
      </Accordion>
    </section>
  );
};

const FromTo = ({
  motion = motionType,
  setMotion = (motion = motionType) => {},
  animation = motionAnimationType,
  animationIndex = 0,
}) => {
  const [showStylesBuilder, setShowStylesBuilder] = useRecoilState(
    showStylesBuilderForMotionBuilderState,
  );
  const [framesStyles, setFramesStyles] = useRecoilState(framesStylesState);

  const setSelector = (value) => {
    setMotion({
      ...motion,
      animations: motion.animations.map((anim, index) => {
        if (index === animationIndex) {
          return { ...anim, selector: value };
        }
        return anim;
      }),
    });
  };

  const setActive = (key) => {
    setMotion({
      ...motion,
      animations: motion.animations.map((anim, index) => {
        if (index === animationIndex) {
          return { ...anim, [key]: true };
        }
        return anim;
      }),
    });
  };

  const setUnActive = (key) => {
    setMotion({
      ...motion,
      animations: motion.animations.map((anim, index) => {
        if (index === animationIndex) {
          return { ...anim, [key]: false };
        }
        return anim;
      }),
    });
  };

  const onSwitch = (value, obj = {}) => {
    // setFramesStyles(obj);
    // setShowStylesBuilder(value);
  };

  return (
    <section className="flex flex-col gap-3">
      {/* <ObjectComponent objectProps={objectProps} /> */}
      <>
        <FitTitle title="Selector" className={"w-fit"}>
          Selector
        </FitTitle>
        <Input
          placeholder="Selector"
          className="bg-surface-tertiary"
          value={animation?.selector}
          onInput={(ev) => {
            setSelector(ev.target.value);
          }}
        />
      </>

      {!motion.isTimeLine && (
        <>
          <FitTitle title="Name" className={"w-fit"}>
            Name
          </FitTitle>
          <Input
            placeholder="Name"
            className="bg-surface-tertiary"
            value={animation?.name}
            onInput={(ev) => {
              setMotion({
                ...motion,
                animations: motion.animations.map((anim, index) => {
                  if (index === animationIndex) {
                    return { ...anim, name: ev.target.value };
                  }
                  return anim;
                }),
              });
            }}
          />
        </>
      )}

      <SwitcherSection
        title="Use Same From Options"
        defaultValue={Boolean(animation?.useSameFromOptions)}
        onActive={() => setActive("useSameFromOptions")}
        onUnActive={() => setUnActive("useSameFromOptions")}
      />

      <SwitcherSection
        title="Use Same To Options"
        defaultValue={Boolean(animation?.useSameToOptions)}
        onActive={() => setActive("useSameToOptions")}
        onUnActive={() => setUnActive("useSameToOptions")}
      />

      {/* <SwitcherSection
        title="Use Same From ScrollTrigger Options"
        onActive={() => setActive("useSameFromScrollTrigger")}
        onUnActive={() => setUnActive("useSameFromScrollTrigger")}
      />

      <SwitcherSection
        title="Use Same To ScrollTrigger Options"
        onActive={() => setActive("useSameToScrollTrigger")}
        onUnActive={() => setUnActive("useSameToScrollTrigger")}
      /> */}

      <Accordion>
        <AccordionItem
          title="From"
          notify={Boolean(Object.values(animation?.from || {})?.length)}
          onSwitch={(value) => {
            onSwitch(value, animation.from);
          }}
        >
          <section className="w-full p-1 bg-surface-main rounded-lg">
            <AddNestedProps
              motion={motion}
              setMotion={setMotion}
              animation={animation}
              animationIndex={animationIndex}
              destination={["from"]}
              keys={cssProps}
            />
          </section>
        </AccordionItem>

        <AccordionItem
          title="From Options"
          notify={Boolean(Object.values(animation?.fromOptions || {})?.length)}
        >
          <ObjectComponent
            motion={motion}
            setMotion={setMotion}
            animationIndex={animationIndex}
            animation={animation}
            destination={["fromOptions"]}
            secondDestination={
              animation.useSameFromOptions ? ["toOptions"] : null
            }
            objectProps={{ ...allGsapOptions.arrayProps, ...objectProps }}
          />
        </AccordionItem>

        <AccordionItem title="Advanced From options">
          <ObjectComponent
            motion={motion}
            setMotion={setMotion}
            animationIndex={animationIndex}
            animation={animation}
            destination={["fromOptions"]}
            secondDestination={
              animation.useSameFromOptions ? ["toOptions"] : null
            }
            objectProps={advancedGsapOptions}
          />
        </AccordionItem>
        {/* notify={Boolean(Object.values(animation?.fromOptions || {})?.length)} */}
      </Accordion>

      <Accordion>
        <AccordionItem
          title="To"
          notify={Boolean(Object.values(animation?.to || {})?.length)}
          onSwitch={(value) => {
            onSwitch(value, animation.to);
          }}
        >
          <section className="w-full p-1 bg-surface-main rounded-lg">
            <AddNestedProps
              motion={motion}
              setMotion={setMotion}
              animation={animation}
              animationIndex={animationIndex}
              destination={["to"]}
              keys={cssProps}
            />
          </section>
        </AccordionItem>

        <AccordionItem
          title="To Options"
          notify={Boolean(Object.values(animation?.toOptions || {})?.length)}
        >
          <ObjectComponent
            motion={motion}
            setMotion={setMotion}
            animationIndex={animationIndex}
            animation={animation}
            destination={["toOptions"]}
            secondDestination={
              animation.useSameToOptions ? ["fromOptions"] : null
            }
            objectProps={{ ...allGsapOptions.arrayProps, ...objectProps }}
          />
        </AccordionItem>

        <AccordionItem title="Advanced To options">
          <ObjectComponent
            motion={motion}
            setMotion={setMotion}
            animationIndex={animationIndex}
            animation={animation}
            destination={["toOptions"]}
            secondDestination={
              animation.useSameToOptions ? ["fromOptions"] : null
            }
            objectProps={advancedGsapOptions}
          />
        </AccordionItem>
        {/* notify={Boolean(Object.values(animation?.from || {})?.length)} */}
      </Accordion>

      {motion.isTimeLine && (
        <>
          <MiniTitle title="Position Parameter" className={"w-fit"}>
            Position Parameter
          </MiniTitle>
          <Input
            placeholder="Position Parameter"
            className="bg-surface-tertiary"
            value={animation.positionParameter}
            onInput={(ev) => {
              setMotion({
                ...motion,
                animations: motion.animations.map((anim, index) => {
                  if (index === animationIndex) {
                    return { ...anim, positionParameter: ev.target.value };
                  }
                  return anim;
                }),
              });
            }}
          />
        </>
      )}
    </section>
  );
};

const Timeline = ({
  motion = motionType,
  setMotion = (motion = motionType) => {},
}) => {
  return (
    <section className="flex flex-col gap-3">
      <section className="flex  gap-2 flex-col ">
        <FitTitle className={`flex justify-center items-center`}>name</FitTitle>
        <Input
          value={motion.timeLineName || ""}
          onInput={(ev) => {
            setMotion({ ...motion, timeLineName: ev.target.value });
          }}
          placeholder="name"
          className="bg-surface-secondary border-[#1e293b!important] w-full"
        />
      </section>
      <Accordion>
        <AccordionItem
          title="Timeline options"
          notify={Boolean(Object.values(motion?.timeline || {})?.length)}
        >
          <section className=" flex flex-col gap-2 p-1">
            <ObjectComponent
              isTimeLine
              motion={motion}
              setMotion={setMotion}
              objectProps={timelineOptions}
              destination={["timeline"]}
            />
          </section>
        </AccordionItem>
      </Accordion>
    </section>
  );
};

const SplitText = ({
  motion = motionType,
  setMotion = (motion = motionType) => {},
}) => {
  return (
    <section className="flex flex-col gap-3">
      <section className="flex  gap-2 flex-col ">
        <FitTitle className={`flex justify-center items-center`}>name</FitTitle>
        <Input
          value={motion.splitTextName || ""}
          onInput={(ev) => {
            setMotion({ ...motion, splitTextName: ev.target.value });
          }}
          placeholder="name"
          className="bg-surface-secondary border-[#1e293b!important] w-full"
        />
      </section>
      <Accordion>
        <AccordionItem
          title="SplitText options"
          notify={Boolean(Object.values(motion?.splitText || {})?.length)}
        >
          <section className=" flex flex-col gap-2 p-1">
            <ObjectComponent
              isTimeLine
              motion={motion}
              setMotion={setMotion}
              objectProps={splitTextOptions}
              destination={["splitText"]}
            />
          </section>
        </AccordionItem>
      </Accordion>
    </section>
  );
};

export const Motion = () => {
  const editor = useEditorMaybe();
  const [timeline, setTimeline] = useState(false);

  /**
   * @type {import('@/helpers/types').MotionType}
   */
  const mType = null;
  const [motion, setMotion] = useState(mType);
  const [globalUndoAndRedo, setGlobalUndoAndRedo] = useRecoilState(
    globalUndoAndRedoStates,
  );
  const [showStylesBuilder, setShowStylesBuilder] = useRecoilState(
    showStylesBuilderForMotionBuilderState,
  );
  const [framesStyles, setFramesStyles] = useRecoilState(framesStylesState);

  const [selectedEl, setSelectedEl] = useRecoilState(currentElState);
  const [selectedElMotionId, setSelectedElMotionId] = useState("");
  const [isPending, setTransition] = useTransition();
  const [motionKeys, setMotionKeys] = useState([]);
  const [isInstance, setIsInstance] = useState(false);
  const [editeAsMain, setEditeAsMain] = useState(true);
  const [loading, setLoading] = useState(false);
  const [mainId, setMainId] = useState("");
  const [instanceId, setInstanceId] = useState("");
  const motionUploader = useRef();
  const [autoAnimateRef] = useAutoAnimate();
  const isStoring = useRef(false);
  const oldMotionIdRef = useRef();
  const projectId = +localStorage.getItem(current_project_id);
  const rId = useRef(null);
  const iconStyle = {
    fill: "white",
    strokeColor: "white",
    width: 15,
    height: 15,
  };
  const controllerIcons = [
    { icon: Icons.play(iconStyle), methods: ["play"], tooltipTitle: "Play" },
    { icon: Icons.pause(iconStyle), methods: ["pause"], tooltipTitle: "Pause" },
    {
      icon: Icons.resume(iconStyle),
      methods: ["resume"],
      tooltipTitle: "Resume",
    },
    {
      icon: Icons.refresh(iconStyle),
      methods: ["restart"],
      tooltipTitle: "Restart",
    },
    // {icon : Icons.trash('white') , method : "remove"},
    {
      icon: Icons.x(iconStyle),
      methods: ["kill", "revert"],
      tooltipTitle: "Kill",
    },
    {
      icon: Icons.reverse(iconStyle),
      methods: ["reverse"],
      tooltipTitle: "Reverse",
    },
  ];

  /**
   * @type {import('@/helpers/types').MotionAnimationType}
   */
  const initialMotionAnimation = {
    from: {},
    to: {},
    useSameFromOptions: false,
    useSameToOptions: false,
    // useSameFromScrollTrigger: false,
    // useSameToScrollTrigger: false,
    positionParameter: "",
    fromOptions: {
      // isScrollTrigger: false,
      // multiOptions: {},
      // singleOptions: {},
      // scrollTriggerOptions: { multiOptions: {}, singleOptions: {} },
    },
    toOptions: {
      // isScrollTrigger: false,
      // multiOptions: {},
      // singleOptions: {},
      // scrollTriggerOptions: { multiOptions: {}, singleOptions: {} },
    },
    // isScrollTrigger: false,
    // scrollTriggerOptions: { multiOptions: {}, singleOptions: {} },
  };

  useLiveQuery(async () => {
    const projectData = await getProjectData();
    const currentMotion = projectData?.motions;
    setMotionKeys(Object.keys(currentMotion || {}));
  });

  useEffect(() => {
    oldMotionIdRef.current = "";
  }, [selectedEl]);

  useEffect(() => {
    return () => {
      setShowStylesBuilder(false);
      setFramesStyles({});
    };
  }, []);

  useEffect(() => {
    if (!editor || !editor?.getSelected?.() || !motion?.animations?.length)
      return;
    // console.log("bonbone");
    (async () => {
      const updateAttributes = async (forceUpdateOlds = false) => {
        let gsap_script_loop = { "v-gsap": "" };
        if (motion?.isLoop) {
          gsap_script_loop["v-gsap"] = buildGsapMotionsScript(
            { [motion.id]: motion },
            false,
            true,
          );
        }

        editor
          .getWrapper()
          .find(`[${motionId}="${oldMotionIdRef.current}"]`)
          .forEach((cmp) => {
            cmp.addAttributes({
              ...(forceUpdateOlds ? { [motionId]: motion.id } : {}),
              // ...(motion?.isLoop ? gsap_script_loop : {})
              ...gsap_script_loop,
            });
          });

        editor
          .getWrapper()
          .find(`[${mainMotionId}="${oldMotionIdRef.current}"]`)
          .forEach((cmp) => {
            cmp.addAttributes({
              ...(forceUpdateOlds ? { [mainMotionId]: motion.id } : {}),
              // ...(motion?.isLoop ? gsap_script_loop : {})
              ...gsap_script_loop,
            });
          });

        console.log(`update motion: before done is loop`);

        await doInNormalAsync(async () => {
          const res = await setAttributesInAllPages({
            selectors: {
              ...(forceUpdateOlds
                ? {
                    [`[${motionId}="${oldMotionIdRef.current}"]`]: {
                      [motionId]: motion.id,
                    },
                    [`[${mainMotionId}="${oldMotionIdRef.current}"]`]: {
                      [mainMotionId]: motion.id,
                    },
                  }
                : {}),
              // ...(motion?.isLoop ? gsap_script_loop : {})
              ...gsap_script_loop,
            },
          });
        });

        console.log(`update motion: after done is loop`);
      };

      console.log("update motion: is loop : ", motion.isLoop);
      await updateAttributes();

      if (
        motion.id &&
        oldMotionIdRef.current &&
        oldMotionIdRef.current !== motion.id
      ) {
        await updateAttributes(true);

        console.log("old mId ref : ", oldMotionIdRef.current, res, motion);
        // store({} , editor)
      }

      oldMotionIdRef.current = motion.id || "";
      motion.id && (await updateDB(motion));
      console.log("motion", motion);
    })();
  }, [motion, editor]);

  useEffect(() => {
    if (!editor || !selectedEl) {
      setMotion({ ...motionType, id: "" });
      return;
    }
    if (!selectedEl.currentEl) return;
    if (isStoring.current) return;
    console.log(selectedEl, "selectedEl");
    const sle = editor.getSelected();
    if (!sle) return;
    const attributes = sle.getAttributes();
    let mId = attributes[motionId] || attributes[mainMotionId],
      instanceId = attributes[motionInstanceId];
    setEditeAsMain(!Boolean(instanceId));
    setIsInstance(Boolean(instanceId));
    setMainId(mId);
    setInstanceId(instanceId);
    console.log("mide : ", mId);

    // console.log(
    //   "Undo motion update → restoring: (stack) : ",
    //   editor.UndoManager.getStack()
    // );

    // instanceId ? setIsInstance(true) : setIsInstance(false);
    // instanceId ? setEditeAsMain(false) : setEditeAsMain(true);
    (async () => {
      await getMotion(mId);
    })();

    // return () => {
    //   editor.off("undo", undoCallback);
    // };
  }, [selectedEl, editor]);

  // useInfinitelyUndoRedo([motion, setMotion]);

  /**
   *
   * @param {import('@/helpers/types').MotionType} newMotion
   * @returns
   */
  const updateDB = async (newMotion, callback = () => {}) => {
    if (!newMotion?.id) return;
    const projectData = await getProjectData();
    const { projectSettings } = getProjectSettings();
    let clone = cloneDeep(newMotion);
    clone.pages = [
      ...new Set([...newMotion.pages, localStorage.getItem(current_page_id)]),
    ];

    doInWordpress(() => {
      ///do not forget to complete is loop in wordpress///
      const wp_post = getWpPageConfig();
      const cloneFromClone = cloneDeep(clone);
      const instancesClone = cloneDeep(cloneFromClone.instances || {});
      cloneFromClone.instances = {};
      cloneFromClone.script_for_wp = buildGsapMotionsScript(
        { [cloneFromClone.id]: cloneFromClone },
        false,
        true,
        // wp_post.slug,
      );
      for (const instanceId in instancesClone) {
        const instance = instancesClone[instanceId];
        const newInstanceMotion = cloneDeep(cloneFromClone);
        newInstanceMotion.id = instanceId;
        newInstanceMotion.instances = {};
        newInstanceMotion.isInstance = true;
        delete newInstanceMotion["excludes"];
        instance.script_for_wp = buildGsapMotionsScript(
          { [instanceId]: newInstanceMotion },
          false,
          true,
        );
      }
      cloneFromClone.instances = instancesClone;
      clone = cloneFromClone;
      console.log("clone from wp: ", clone);
    });

    const newMotions = {
      ...projectData.motions,
      [clone.id]: clone,
    };
    console.log(
      "project settings  ::: ",
      projectSettings.remove_gsap_markers_on_build,
    );
    // editor.UndoManager.s

    console.log("Undo motion update → restoring: (clone) :", clone);

    // editor.UndoManager.
    rId.current && clearTimeout(rId.current);
    rId.current = setTimeout(() => {
      console.log("update from insdie ", newMotion);
      doInNormal(() => {
        workerCallbackMaker(infinitelyWorker, "updateDB", callback);
        infinitelyWorker.postMessage({
          command: "updateDB",
          props: {
            projectId: +localStorage.getItem(current_project_id),
            data: { motions: newMotions },
            updatePreviewPages: projectSettings.enable_auto_save,
            pageName: localStorage.getItem(current_page_id),
            projectSetting: projectSettings,
            // pageUrl: `pages/${localStorage.getItem(current_page_id)}.html`,
          },
        });
      });

      doInWordpress(() => {
        workerCallbackMaker(infinitelyWorker, "updateDB", callback);
        infinitelyWorker.postMessage({
          command: "updateDB",
          props: {
            projectId: +localStorage.getItem(current_project_id),
            data: { motions: newMotions },
            updatePreviewPages: projectSettings.enable_auto_save,
            pageName: localStorage.getItem(current_page_id),
            projectSetting: projectSettings,
            isWordpress: isWordpress(),
            // pageUrl: `pages/${localStorage.getItem(current_page_id)}.html`,
          },
        });
      });
    }, 10);
  };

  const getMotion = async (id) => {
    setLoading(true);
    if (!id) {
      console.log("no id");

      setMotion({ ...cloneDeep(motionType) });
      setLoading(false);
      return;
    }
    const projectData = await getProjectData();
    const currentMotion = projectData?.motions?.[id];
    console.log("current motion : ", currentMotion, projectData.motions, id);

    setMotion(currentMotion ? { ...currentMotion, id } : { ...motionType, id });
    setLoading(false);
  };

  const [deleteMotion, { isLoading: isDeletingMotion }] = useBusyCallback(
    async (id) => {
      const sle = editor.getSelected();
      if (!id || !sle) return;
      const cnfrm = confirm(
        `Are you sure you want to delete those motions? All instances will be removed from all pages, and you won’t be able to undo them on other pages (but you can undo them on the current page; symbols are exceptions)`,
      );
      if (!cnfrm) return;
      const { projectSettings } = getProjectSettings();
      const projectData = await getProjectData();
      editor
        .getWrapper()
        .find(`[${motionId}="${id}"] , [${mainMotionId}="${id}"]`)
        .forEach((cmp) => {
          cmp.removeAttributes([motionId, motionInstanceId, mainMotionId]);
        });
      delete projectData.motions[id];
      infinitelyWorker.postMessage({
        command: "deleteAllMotionsById",
        props: {
          projectId: +localStorage.getItem(current_project_id),
          mId: id,
        },
      });
      /**
       *
       * @param {MessageEvent} ev
       */
      const callback = (ev) => {
        const { command, props } = ev.data;
        if (command == "motion-delete" && props.done) {
          console.log("motion-deleted successfully");

          infinitelyWorker.postMessage({
            command: "updateDB",
            props: {
              projectId: +localStorage.getItem(current_project_id),
              data: { motions: projectData.motions },
              updatePreviewPages: projectSettings.enable_auto_save,
              pageName: localStorage.getItem(current_page_id),
              projectSetting: projectSettings,
            },
          });
        }

        infinitelyWorker.removeEventListener("message", callback);
      };

      infinitelyWorker.addEventListener("message", callback);

      // preventSelectNavigation(editor,sle)
      initToolbar(editor, sle);
      setIsInstance(false);
      setEditeAsMain(true);
      setInstanceId("");
      setMainId("");
      preventSelectNavigation(editor, sle);
      toast.success(<ToastMsgInfo msg={`Motion delete successfully👍`} />);
    },
  );

  const [addAnimation, { isLoading: isAddingAnimation }] = useBusyCallback(
    () => {
      const id = motion?.id ? motion.id : uniqueId(`mt${uniqueID()}`);
      const pageId = localStorage.getItem(current_page_id);
      const sle = editor.getSelected();
      if (!sle) return;
      const attrs = sle.getAttributes();
      let mId = attrs[motionId] || attrs[mainMotionId];
      if (!mId) {
        sle.addAttributes({ [motionId]: id });
        setMainId(id);
      }

      /**
       * @type {import('@/helpers/types').MotionType}
       */
      const newMotion = {
        ...(motion || {}),
        id,
        ...(motion.isTimeLine && { timeLineName: id }),
        pages: [...new Set([...(motion.pages ? motion.pages : []), pageId])],
        animations: [
          ...(motion?.animations || []),
          {
            ...initialMotionAnimation,
            name: uniqueId(`mt${uniqueID()}`),
            ...(!motion?.animations?.length ? { selector: `self` } : {}),
          },
        ],
      };

      setMotion(newMotion);
      initToolbar(editor, sle);
    },
  );

  const [removeAnimation, { loading: isRemoveAnimationLoading }] =
    useBusyCallback((index) => {
      const newAnimations = motion.animations.filter((_, i) => i !== index);

      if (!newAnimations.length && motion.id) {
        // console.log("no length");

        // const sle = editor?.getSelected();
        // if (sle) {
        //   sle.removeAttributes([motionId, mainMotionId]);
        //   // preventSelectNavigation(editor, sle);
        //   initToolbar(editor, sle);
        // }
        const cnfrm = confirm(
          Object.keys(motion.instances || {}).length
            ? `You will remove all instance too , Are you sure ?`
            : `Are you sure to remove motion ?`,
        );
        if (!cnfrm) return;
        deleteMotion(motion.id);
        setMotion({ ...motionType, id: "" });
        setIsInstance(false);
        setEditeAsMain(true);
        setInstanceId("");
        setMainId("");
        preventSelectNavigation(editor, sle);
      } else {
        const newMotion = { ...motion, animations: newAnimations };
        setMotion(newMotion);
      }
    });

  const [removeInstance, { isLoading: isRemovingInstance }] = useBusyCallback(
    async () => {
      const sle = editor.getSelected();
      console.log(isInstance, instanceId, sle, mainId, "midd");

      if (!(isInstance && instanceId && sle && mainId)) return;
      const projectData = await getProjectData();
      sle.removeAttributes([mainMotionId, motionInstanceId, motionId]);
      delete projectData.motions[mainId].instances[instanceId];
      await infinitelyWorker.postMessage({
        command: "updateDB",
        props: {
          projectId: +localStorage.getItem(current_project_id),
          data: { motions: projectData.motions },
        },
      });
      // preventSelectNavigation(editor,sle)
      initToolbar(editor, sle);
      setInstanceId("");
      setIsInstance(false);
      setEditeAsMain(true);
      preventSelectNavigation(editor, sle);
      // const firstMotionCmp = editor
      //   .getWrapper()
      //   .find(`[${motionId}="${mainId}"]`)[0];
      // firstMotionCmp && preventSelectNavigation(editor, firstMotionCmp);
    },
  );

  const copyInstance = async () => {
    await navigator.clipboard.writeText(instanceId);
    toast.success(<ToastMsgInfo msg={`Instance id copied successfully👍`} />);
  };

  const [cloneMotion, { isLoading: isCloningMotion }] = useBusyCallback(
    async (targetId) => {
      const sle = editor?.getSelected?.();
      if (!targetId) {
        toast.warn(<ToastMsgInfo msg={"Selecte Motion To Edite"} />);
        return;
      } else if (!editor || !sle) {
        toast.warn(<ToastMsgInfo msg={"Selecte Element To Edite"} />);
        return;
      }
      const projectData = await getProjectData();
      const motions = projectData.motions;
      const targetMotion = motions[targetId];
      const clone = cloneDeep(targetMotion);
      const newId = uniqueId(`mt${uniqueID()}`);
      clone.id = newId;
      for (const animation of clone.animations) {
        animation.name = uniqueId(`varName_${uniqueID()}${random(99, 999)}`);
      }
      ((clone.instances = {}), (clone.isInstance = false));
      sle.addAttributes({ [motionId]: newId });
      initToolbar(editor, sle);
      await updateDB(clone);
      setMotion(clone);
    },
  );

  const [createInstance, { isLoading: isCreatingInstance }] = useBusyCallback(
    async (targetId) => {
      const tid = toast.loading(<ToastMsgInfo msg="Creating Instance..." />);

      try {
        const sle = editor?.getSelected?.();
        if (!targetId) {
          toast.warn(<ToastMsgInfo msg={"Selecte Motion To Edite"} />);
          return;
        } else if (!editor || !sle) {
          toast.warn(<ToastMsgInfo msg={"Selecte Element To Edite"} />);
          return;
        }
        const projectData = await getProjectData();
        const targetMotion = projectData.motions[targetId];
        const instanceId = uniqueId(`mt${uniqueID()}`);
        targetMotion.instances = {
          ...targetMotion.instances,
          [instanceId]: {
            id: instanceId,
            page: localStorage.getItem(current_page_id),
          },
        };
        console.log("motion instance should created");
        sle.addAttributes({
          [motionInstanceId]: instanceId,
          [mainMotionId]: targetId,
        });

        await updateDB(targetMotion, () => {
          initToolbar(editor, sle);
          preventSelectNavigation(editor, sle);
          toast.done(tid);
          toast.success(<ToastMsgInfo msg="Instance Created Successfully" />);
        });
      } catch (error) {
        toast.dismiss(tid);
        console.error(error);
        toast.error(<ToastMsgError msg={error.message} />);
      }
      // const projectSettings = getProjectSettings();
      // const oldSelectValue =
      //   projectSettings.projectSettings.navigate_to_style_when_Select;
      // projectSettings.set({ navigate_to_style_when_Select: false });

      // setInstanceId(instanceId);
      // editor.select(null);
      // editor.select(sle);
      // projectSettings.set({ navigate_to_style_when_Select: oldSelectValue });
      // setIsInstance(true);
      // setEditeAsMain(false);
      // setMotion(targetMotion);
    },
  );

  const [makeItAsMain, { isLoading: isMakingItAsMain }] = useBusyCallback(
    (targetId) => {
      const sle = editor?.getSelected?.();
      if (!sle) return;

      editor
        .getWrapper()
        .find(`[${motionId}="${targetId}"]`)
        .forEach((cmp) => {
          cmp.removeAttributes([motionId, motionInstanceId, mainMotionId]);
        });
      sle.addAttributes({ [motionId]: targetId });
      preventSelectNavigation(editor, sle);
      console.log("replace main done", targetId);
    },
  );

  const [downloadMotion, { isLoading: isDownloadingMotion }] = useBusyCallback(
    async (targetId) => {
      if (!targetId) return;
      const projectData = await getProjectData();
      const targetMotion = projectData.motions[targetId];
      downloadFile({
        filename: `motion-${targetId}.json`,
        content: JSON.stringify(targetMotion),
        type: "application/json",
      });
    },
  );

  const [uploadMotion, { isLoading: isUploadingMotion }] = useBusyCallback(
    async (ev) => {
      console.log(ev);

      /**
       * @type {File}
       */
      const file = ev.target.files[0];
      if (!file) return;
      /**
       * @type {import('@/helpers/types').MotionType}
       */
      const motionUploaded = JSON.parse(await file.text());
      const sle = editor.getSelected();
      console.log("upload start : ");
      if (!motionUploaded || !sle) return;
      if (!(motionUploaded.id && isArray(motionUploaded.animations))) {
        ev.target.value = "";
        toast.error(<ToastMsgInfo msg={`Motion is not valid 🤨`} />);
        return;
      }
      const projectData = await getProjectData();
      if (projectData.motions[motionUploaded.id]) {
        const cnfrm = confirm(
          `Motion with the same id (${motionUploaded.id}) already exists , Do you want to overwrite it (Id will overwrite too) ?`,
        );
        if (!cnfrm) {
          const newCnfrm = confirm(
            `Do you want to import as a new motion with a new id ?`,
          );
          if (!newCnfrm) {
            ev.target.value = "";
            return;
          }
          motionUploaded.id = uniqueId(`mt${uniqueID()}`);
        }
      } else if (motionUploaded.id != mainId) {
        console.log("elsooooooooooo");

        const newCnfrm = confirm(
          `Do you want to overwrite current motion (Id will overwrite too) ?`,
        );
        if (!newCnfrm) {
          const createNewWithNewId = confirm(
            `Do you want to import as a new motion with a new id ?`,
          );
          if (createNewWithNewId) {
            motionUploaded.id = uniqueId(`mt${uniqueID()}`);
          } else {
            ev.target.value = "";
            return;
          }
        }
      }
      motion.instances && (motionUploaded.instances = motion.instances);
      sle.addAttributes({ [motionId]: motionUploaded.id });
      await updateDB(motionUploaded);
      setMotion(motionUploaded);
      initToolbar(editor, sle);
      ev.target.value = "";
      // reSelect();
      // preventSelectNavigation(editor , sle)
    },
  );

  const onLoop = () => {
    setMotion({ ...motion, isLoop: true });
  };

  const onUnLoop = () => {
    setMotion({ ...motion, isLoop: false });
  };

  const isDisabled =
    isDeletingMotion ||
    isAddingAnimation ||
    isRemoveAnimationLoading ||
    isRemovingInstance ||
    isCloningMotion ||
    isCreatingInstance ||
    isMakingItAsMain ||
    isDownloadingMotion ||
    isUploadingMotion;

  return (
    <Memo className="h-full max-h-full grow-0 flex flex-col w-full">
      <UndoRedoContainer
        defaultValue={mType}
        className="relative h-full max-h-full grow-0 w-full flex flex-col"
        showProp="motionBuilder"
        state={[motion, setMotion]}
      >
        <ShowIf condition={isInstance && !editeAsMain}>
          {() => {
            document.body.click(); // To close any tooltip
            return (
              <section className="absolute left-0 top-[0] w-full  min-h-full backdrop-blur-md z-[999999999] rounded-lg p-2">
                <section className="sticky top-0 flex flex-col gap-3 items-center p-2 py-3 bg-surface-secondary rounded-lg">
                  {Icons.info({
                    fill: "yellow",
                    strokeColor: "yellow",
                    width: 30,
                    height: 30,
                  })}
                  <p className="text-center text-text-primary font-semibold">
                    You can’t edite instance of "{mainId}" motion , If you wanna
                    to edite so you should edite as main
                  </p>
                  <Button
                    onClick={(ev) => {
                      setEditeAsMain(true);
                    }}
                  >
                    Edite As Main
                  </Button>
                </section>
              </section>
            );
          }}
        </ShowIf>

        <section
          // ref={autoAnimateRef}
          className="flex flex-col gap-2 w-full relative animate-go-to auto-animate h-full max-h-full overflow-y-auto hideScrollBar"
        >
          <input
            ref={motionUploader}
            type="file"
            accept=".json"
            hidden
            onChange={uploadMotion}
          />

          <ShowIf condition={!!motion?.animations?.length}>
            {() => (
              <>
                <ScrollableToolbar
                  className="p-2  flex  justify-between rounded-lg bg-surface-tertiary !z-[11140]  sticky top-0 shrink-0 "
                  space={2}
                >
                  {controllerIcons
                    .reverse()
                    .map(({ icon, methods, tooltipTitle }, index) => {
                      return (
                        <button
                          key={index}
                          id={`motion-controller-${index}`}
                          onClick={async (ev) => {
                            addClickClass(
                              ev.currentTarget || ev.target.parentNode,
                              "click",
                            );
                            // console.log('motcheeeeeeeeeee : ' , {
                            //   ...motion,
                            //   isInstance: isInstance,
                            //   id: isInstance ? instanceId : mainId,
                            //   // id:instance
                            // } , methods);

                            runGsapMethod(methods, {
                              ...motion,
                              ...(isInstance
                                ? {
                                    isInstance: isInstance,
                                    id: instanceId,
                                  }
                                : {}),
                              // id:instance
                            });
                          }}
                          className="relative cursor-pointer  p-2 rounded-md bg-surface-secondary transition-all hover:bg-brand-primary "
                        >
                          {icon}
                          <Tooltip
                            anchorSelect={`#motion-controller-${index}`}
                            place={isInstance ? "top-end" : "bottom-end"}
                            // position={{x: 0, y: 0}}

                            positionStrategy="fixed"
                            className=" text-text-primary font-semibold "
                          >
                            {tooltipTitle}
                          </Tooltip>
                        </button>
                      );
                    })}
                </ScrollableToolbar>

                <section className="relative shrink-0 flex gap-2 p-3 justify-between items-center bg-surface-tertiary w-full rounded-md">
                  {/* <FitTitle className="absolute top-[-50%]  left-0">{isInstance ? 'Instance' : 'Main'}</FitTitle> */}
                  <FitTitle className="custom-font-size flex items-center  text-text-primary ">
                    {isInstance ? "Main ID :" : ""} {motion.id}
                  </FitTitle>

                  <OptionsButton positionStrategy="absolute" onClick={()=>document.body.click()}>
                    <section className="flex flex-col items-center gap-5">
                      <button
                        id="mt-copy"
                        onClick={async (ev) => {
                          addClickClass(ev.currentTarget, "click");
                          await navigator.clipboard.writeText(motion.id);
                          toast.success(
                            <ToastMsgInfo
                              msg={`Motion Id Copied Successfully`}
                            />,
                          );
                        }}
                      >
                        {Icons.copy({ fill: "white", height: 18 })}
                      </button>
                      <Tooltip
                        anchorSelect="#mt-copy"
                        opacity={1}
                        place="left-end"
                        className="font-medium"
                      >
                        Copy
                      </Tooltip>

                      <button
                        disabled={isDisabled}
                        id="mt-delete-motion"
                        onClick={async (ev) => {
                          addClickClass(ev.currentTarget, "click");
                          await deleteMotion(motion.id);
                          // editor
                          //   .getSelected()
                          //   .removeAttributes([motionId, motionInstanceId]);
                          // setMotion(cloneDeep(motionType));
                        }}
                      >
                        {Icons.trash("white", undefined, undefined, 18)}
                      </button>
                      <Tooltip
                        anchorSelect="#mt-delete-motion"
                        opacity={1}
                        place="left-end"
                        className="font-medium"
                      >
                        Delete All Motion
                      </Tooltip>

                      <button
                        id="mt-upload-motion"
                        onClick={async (ev) => {
                          addClickClass(ev.currentTarget, "click");
                          motionUploader.current.click();
                        }}
                      >
                        {Icons.upload({
                          height: 18,
                          width: 18,
                          strokeColor: "white",
                          strokeWidth: 2,
                        })}
                      </button>
                      <Tooltip
                        anchorSelect="#mt-upload-motion"
                        opacity={1}
                        place="left-end"
                        className="font-medium"
                      >
                        Upload Motion
                      </Tooltip>

                      <button
                        disabled={isDisabled}
                        id="mt-download-motion"
                        onClick={async (ev) => {
                          downloadMotion(motion.id);
                        }}
                      >
                        {Icons.export("white", 2, 18, 18)}
                      </button>
                      <Tooltip
                        anchorSelect="#mt-download-motion"
                        opacity={1}
                        place="left-end"
                        className="font-medium"
                      >
                        Download Motion
                      </Tooltip>
                    </section>
                  </OptionsButton>
                </section>

                {isInstance && (
                  <section className="relative  flex gap-2 p-3 justify-between bg-surface-tertiary w-full rounded-lg">
                    {/* <FitTitle className="absolute top-[-50%]  left-0">{isInstance ? 'Instance' : 'Main'}</FitTitle> */}
                    <FitTitle className="custom-font-size flex items-center  text-text-primary flex-shrink ">
                      Instance ID : {instanceId}
                    </FitTitle>
                    <OptionsButton onClick={()=>document.body.click()}>
                      <section className="flex flex-col items-center gap-5">
                        <button
                          id="mt-copy"
                          onClick={async (ev) => {
                            await copyInstance();
                          }}
                        >
                          {Icons.copy({ fill: "white", height: 18 })}
                        </button>
                        <Tooltip
                          anchorSelect="#mt-copy"
                          opacity={1}
                          place="left-end"
                          className="font-medium"
                        >
                          Copy Instance ID
                        </Tooltip>

                        <button
                          disabled={isDisabled}
                          id="mt-delete-motion"
                          onClick={async (ev) => {
                            await removeInstance();
                          }}
                        >
                          {Icons.trash("white", undefined, undefined, 18)}
                        </button>
                        <Tooltip
                          anchorSelect="#mt-delete-motion"
                          opacity={1}
                          place="left-end"
                          className="font-medium"
                        >
                          Delete Instance
                        </Tooltip>
                      </section>
                    </OptionsButton>
                  </section>
                )}

                <SwitcherSection
                  title="SpliteText"
                  defaultValue={motion.isSplitText}
                  onActive={() =>
                    setTransition(() =>
                      setMotion({ ...motion, isSplitText: true }),
                    )
                  }
                  onUnActive={() => {
                    runGsapMethod(["revert", "kill"], {
                      ...motion,
                      ...(isInstance
                        ? {
                            isInstance: isInstance,
                            id: instanceId,
                          }
                        : {}),
                      // id:instance
                    });
                    setTransition(() =>
                      setMotion({
                        ...motion,
                        isSplitText: false,
                        splitText: null,
                      }),
                    );
                  }}
                />
                <SwitcherSection
                  title="Loop"
                  defaultValue={Boolean(motion?.isLoop)}
                  onActive={onLoop}
                  onUnActive={onUnLoop}
                />
                {motion.isSplitText && (
                  <>
                    <FitTitle>SplitText selector</FitTitle>
                    <Input
                      value={motion.splitTextSelector || ""}
                      placeholder="SplitText selector"
                      className="bg-surface-secondary border-[#1e293b!important] w-full"
                      onInput={(ev) => {
                        setMotion({
                          ...motion,
                          splitTextSelector: ev.target.value,
                        });
                      }}
                    />
                    <SplitText motion={motion} setMotion={setMotion} />
                  </>
                )}

                <SwitcherSection
                  title="Timeline"
                  defaultValue={motion.isTimeLine}
                  onActive={() =>
                    setTransition(() =>
                      setMotion({ ...motion, isTimeLine: true }),
                    )
                  }
                  onUnActive={() => {
                    runGsapMethod(["revert", "kill"], {
                      ...motion,
                      ...(isInstance
                        ? {
                            isInstance: isInstance,
                            id: instanceId,
                          }
                        : {}),
                      // id:instance
                    });
                    setTransition(() =>
                      setMotion({
                        ...motion,
                        isTimeLine: false,
                        timeline: null,
                      }),
                    );
                  }}
                />

                {motion.isTimeLine && (
                  <Timeline motion={motion} setMotion={setMotion} />
                )}

                <MiniTitle className={"sticky top-0"}>Animations</MiniTitle>
                {motion?.animations?.map?.((animation, index) => {
                  return (
                    <Adder
                      key={index}
                      className={`flex flex-col gap-3 p-2 bg-surface-main rounded-lg minion ${
                        motion.animations.length > 1 && "mb-[30px]"
                      }`}
                      addClassName="bg-surface-tertiary"
                      delClassName="bg-surface-tertiary"
                      onAddClick={() => {
                        addAnimation();
                      }}
                      onDeleteClick={() => {
                        removeAnimation(index);
                      }}
                    >
                      <FromTo
                        motion={motion}
                        setMotion={setMotion}
                        animation={animation}
                        animationIndex={index}
                      />
                    </Adder>
                  );
                })}
              </>
            )}
          </ShowIf>

          <ShowIf condition={!motion?.animations?.length && !loading}>
            {() => (
              <section className=" flex flex-col gap-2 items-center justify-center p-2 bg-surface-tertiary rounded-lg minion">
                <section className="container bg-surface-secondary flex flex-col justify-center p-2 items-center rounded-md gap-2 font-semibold">
                  <FitTitle
                    style={{
                      willChange: "transform, opacity",
                      transform: "translateZ(0)",
                    }}
                    className="animate-bounce text-text-primary font-semibold text-center capitalize"
                  >
                    No animations yet
                  </FitTitle>

                  <figure>
                    <img src={noData} className="max-h-[150px]" />
                  </figure>

                  <p className="text-slate-400 text-sm text-center">
                    Click the add button to add an animation
                  </p>
                  <Button
                    disabled={isDisabled}
                    onClick={() => {
                      addAnimation();
                    }}
                  >
                    Add Animation
                    {Icons.plus("white")}
                  </Button>
                  {/* <h1 className="text-slate-400 text-sm text-center">OR</h1> */}
                  <p className="text-slate-400 text-sm text-center">
                    Or Select One
                  </p>
                  <section className="flex justify-between gap-2   rounded-md">
                    <Select
                      className="p-[unset] bg-[var(--color-surface-tertiary)!important]"
                      containerClassName="bg-surface-tertiary"
                      inputClassName="bg-surface-tertiary"
                      placeholder="Select Animation"
                      keywords={motionKeys}
                      value={selectedElMotionId}
                      onAll={(value) => {
                        // selectNewMotion(value);
                        setSelectedElMotionId(value);
                      }}
                    />

                    <div className="flex-shrink-1">
                      <OptionsButton>
                        <section className="flex flex-col gap-3 items-center">
                          <button
                            disabled={isDisabled}
                            id="mt-clone-btn"
                            onClick={(ev) => {
                              addClickClass(ev.currentTarget, "click");
                              cloneMotion(selectedElMotionId);
                            }}
                          >
                            {Icons.paste({
                              fill: "white",
                              height: 18,
                              strokWidth: 0.9,
                            })}{" "}
                          </button>
                          <Tooltip
                            anchorSelect="#mt-clone-btn"
                            place="left-end"
                            opacity={1}
                            className="font-medium"
                          >
                            Clone
                          </Tooltip>
                          <button
                            disabled={isDisabled}
                            id="mt-instance-btn"
                            onClick={(ev) => {
                              addClickClass(ev.currentTarget, "click");
                              createInstance(selectedElMotionId);
                            }}
                          >
                            {Icons.link({
                              fill: "white",
                              strokWidth: 2.4,
                              height: 19,
                            })}{" "}
                          </button>
                          <Tooltip
                            anchorSelect="#mt-instance-btn"
                            place="left-end"
                            opacity={1}
                            className="font-medium"
                          >
                            Create Instance
                          </Tooltip>

                          <button
                          disabled={isDisabled}
                            id="mt-as-main"
                            onClick={(ev) => {
                              addClickClass(ev.currentTarget, "click");
                              makeItAsMain(selectedElMotionId);
                            }}
                          >
                            {Icons.replaceMotion({
                              fill: "white",
                              strokWidth: 2.4,
                              height: 16.5,
                              width: 16.5,
                            })}{" "}
                          </button>
                          <Tooltip
                            anchorSelect="#mt-as-main"
                            place="left-end"
                            opacity={1}
                            className="font-medium"
                          >
                            Make it as main
                          </Tooltip>

                          <button
                            id="mt-upload-btn"
                            onClick={(ev) => {
                              addClickClass(ev.currentTarget, "click");
                              // console.log(
                              //   "motionUploader",
                              //   motionUploader.current,
                              // );

                              motionUploader.current.click();
                            }}
                          >
                            {Icons.upload({
                              strokeColor: "white",
                              strokWidth: 2.4,
                              width: 18,
                              height: 18,
                            })}{" "}
                          </button>

                          <Tooltip
                            anchorSelect="#mt-upload-btn"
                            place="left-end"
                            opacity={1}
                            className="font-medium"
                          >
                            Upload Motion
                          </Tooltip>
                        </section>
                      </OptionsButton>
                    </div>
                  </section>
                </section>
              </section>
            )}
          </ShowIf>
        </section>
      </UndoRedoContainer>
    </Memo>
  );
};
